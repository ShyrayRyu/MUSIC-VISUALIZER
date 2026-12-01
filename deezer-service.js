// Service Deezer : connexion compte (session persistante), profil public, playlists,
// file d'attente, recherche, hydratation d'album et pont vers le lecteur web Deezer.
const { BrowserWindow, session } = require('electron');

const PARTITION = 'persist:deezer';
const CHROME_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const API_UA = { 'User-Agent': 'MusicVisualizer/2.0 (local app)' };

const norm = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const dzCover = (md5, type = 'cover', size = 1920) =>
  md5 ? `https://cdn-images.dzcdn.net/images/${type}/${md5}/${size}x${size}-000000-100-0-0.jpg` : '';
const upgradeDzUrl = (url = '', size = 1920) =>
  url ? url.replace(/\/\d+x\d+-\d+-\d+-\d+-\d+\.jpg$/i, `/${size}x${size}-000000-100-0-0.jpg`) : '';

function normalizeApiTrack(t, fallbackAlbum) {
  if (!t || !t.title) return null;
  const artist = (t.artist && t.artist.name) || '';
  const album = (t.album && t.album.title) || (fallbackAlbum && fallbackAlbum.title) || '';
  const rawCover = (t.album && (t.album.cover_xl || t.album.cover_big || t.album.cover_medium))
    || (fallbackAlbum && (fallbackAlbum.cover_xl || fallbackAlbum.cover_big || fallbackAlbum.cover_medium))
    || dzCover(t.md5_image, 'cover', 1920) || '';
  return {
    key: `${t.title}|${artist}`,
    id: String(t.id || ''),
    title: t.title,
    artist,
    album,
    dur: (t.duration || 0) * 1000,
    cover: upgradeDzUrl(rawCover, 1920),
    preview: t.preview || '',
    source: 'deezer'
  };
}

function normalizeGwSong(s) {
  if (!s || !s.SNG_TITLE) return null;
  const title = s.VERSION ? `${s.SNG_TITLE} ${s.VERSION}`.trim() : s.SNG_TITLE;
  const artist = s.ART_NAME || (Array.isArray(s.ARTISTS) ? s.ARTISTS.map((a) => a.ART_NAME).join(', ') : '');
  const preview = Array.isArray(s.MEDIA) ? ((s.MEDIA.find((m) => m.HREF) || {}).HREF || '') : '';
  return {
    key: `${title}|${artist}`,
    id: String(s.SNG_ID || ''),
    title,
    artist,
    album: s.ALB_TITLE || '',
    dur: (parseInt(s.DURATION, 10) || 0) * 1000,
    cover: dzCover(s.ALB_PICTURE, 'cover', 1920),
    preview,
    source: 'deezer'
  };
}

async function fetchJson(url, opts = {}) {
  try {
    const r = await fetch(url, { headers: { ...API_UA, ...(opts.headers || {}) }, ...opts });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

module.exports = function createDeezerService({ onStatus, onEngineState }) {
  let state = {
    connected: false,
    mode: 'guest', // 'deezer-account' | 'deezer-public-id' | 'guest'
    user: null,    // { id, name, picture, lovedId, canStream }
    checkForm: '',
    hasEngine: false
  };
  let engineWin = null;
  let loginWin = null;
  let pollTimer = null;
  let lastEnginePlaying = false;
  let lastEngineKey = '';
  let lastEngineQueueSig = '';

  const getSession = () => session.fromPartition(PARTITION);

  async function getCookieHeader() {
    try {
      const cookies = await getSession().cookies.get({ domain: 'deezer.com' });
      return cookies.map((c) => `${c.name}=${c.value}`).join('; ');
    } catch {
      return '';
    }
  }

  async function gwCall(method, body = null, token = null) {
    const cookie = await getCookieHeader();
    const apiToken = token !== null ? token : (state.checkForm || '');
    const url = `https://www.deezer.com/ajax/gw-light.php?method=${encodeURIComponent(method)}&input=3&api_version=1.0&api_token=${encodeURIComponent(apiToken)}`;
    const opts = {
      method: body ? 'POST' : 'GET',
      headers: {
        'User-Agent': CHROME_UA,
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        'Origin': 'https://www.deezer.com',
        'Referer': 'https://www.deezer.com/',
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    };
    return fetchJson(url, opts);
  }

  function emitStatus() {
    if (onStatus) onStatus(getStatus());
  }

  function getStatus() {
    return {
      connected: state.connected,
      mode: state.mode,
      user: state.user,
      hasEngine: !!(engineWin && !engineWin.isDestroyed())
    };
  }

  async function refreshSessionAuth() {
    const data = await gwCall('deezer.getUserData', null, '');
    const res = data && data.results;
    const u = res && res.USER;
    if (u && u.USER_ID && Number(u.USER_ID) > 0) {
      state.connected = true;
      state.mode = 'deezer-account';
      state.checkForm = res.checkForm || '';
      state.user = {
        id: String(u.USER_ID),
        name: u.BLOG_NAME || u.FIRSTNAME || `Deezer #${u.USER_ID}`,
        picture: u.USER_PICTURE ? dzCover(u.USER_PICTURE, 'user', 250) : '',
        lovedId: u.LOVEDTRACKS_ID ? String(u.LOVEDTRACKS_ID) : '',
        canStream: !!(u.OPTIONS && u.OPTIONS.web_streaming)
      };
      emitStatus();
      return true;
    }
    return false;
  }

  function startEnginePolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      if (!engineWin || engineWin.isDestroyed()) {
        clearInterval(pollTimer);
        pollTimer = null;
        return;
      }
      try {
        const snap = await engineWin.webContents.executeJavaScript(`(() => {
          const p = window.dzPlayer;
          if (!p || typeof p.getCurrentSong !== 'function') return null;
          const cur = p.getCurrentSong();
          if (!cur || !cur.SNG_ID) return null;
          const list = typeof p.getTrackList === 'function' ? (p.getTrackList() || []) : [];
          const idx = typeof p.getIndexSong === 'function' ? p.getIndexSong() : -1;
          return {
            playing: typeof p.isPlaying === 'function' ? !!p.isPlaying() : false,
            pos: typeof p.getPosition === 'function' ? Math.round((p.getPosition() || 0) * 1000) : 0,
            dur: typeof p.getDuration === 'function' ? Math.round((p.getDuration() || 0) * 1000) : ((parseInt(cur.DURATION, 10) || 0) * 1000),
            current: cur,
            index: idx,
            list: list.slice(Math.max(0, idx - 6), Math.max(0, idx) + 25).map((s) => ({
              SNG_ID: s.SNG_ID, SNG_TITLE: s.SNG_TITLE, VERSION: s.VERSION,
              ART_NAME: s.ART_NAME, ALB_TITLE: s.ALB_TITLE, ALB_PICTURE: s.ALB_PICTURE,
              DURATION: s.DURATION, MEDIA: s.MEDIA
            })),
            sliceOffset: Math.max(0, idx - 6)
          };
        })()`, true);

        if (!snap || !snap.current) return;
        const curTrack = normalizeGwSong(snap.current);
        if (!curTrack) return;

        if (snap.playing || lastEnginePlaying) {
          lastEnginePlaying = snap.playing;
          const relIdx = snap.index - snap.sliceOffset;
          const normalized = snap.list.map(normalizeGwSong).filter(Boolean);
          const prev = relIdx > 0 ? normalized.slice(0, relIdx).reverse() : [];
          const next = relIdx >= 0 ? normalized.slice(relIdx + 1) : [];
          const qSig = `${curTrack.id}|${prev.map((x) => x.id).join(',')}|${next.map((x) => x.id).join(',')}`;
          const queueChanged = qSig !== lastEngineQueueSig || curTrack.key !== lastEngineKey;
          lastEngineKey = curTrack.key;
          lastEngineQueueSig = qSig;

          if (onEngineState) {
            onEngineState({
              playing: snap.playing,
              pos: snap.pos,
              dur: snap.dur || curTrack.dur,
              track: curTrack,
              prev: queueChanged ? prev : null,
              next: queueChanged ? next : null
            });
          }
        }
      } catch {
        // page may be navigating
      }
    }, 700);
  }

  async function waitForDzPlayer(w, timeoutMs = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (!w || w.isDestroyed()) return false;
      try {
        const ready = await w.webContents.executeJavaScript(
          'Boolean(window.dzPlayer && (typeof window.dzPlayer.play === "function" || window.dzPlayer.control))',
          true
        );
        if (ready) return true;
      } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  }

  async function ensureEngine(show = false) {
    if (engineWin && !engineWin.isDestroyed()) {
      if (show) { engineWin.show(); engineWin.focus(); }
      await waitForDzPlayer(engineWin, 5000);
      return engineWin;
    }
    engineWin = new BrowserWindow({
      width: 1120,
      height: 760,
      show,
      title: 'Deezer — Music Visualizer',
      autoHideMenuBar: true,
      webPreferences: {
        partition: PARTITION,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false
      }
    });
    engineWin.webContents.setUserAgent(CHROME_UA);
    engineWin.on('close', (e) => {
      if (!engineWin._forceDestroy) {
        e.preventDefault();
        engineWin.hide();
      }
    });
    engineWin.on('closed', () => {
      engineWin = null;
      state.hasEngine = false;
      emitStatus();
    });
    state.hasEngine = true;
    await engineWin.loadURL('https://www.deezer.com/fr/');
    await waitForDzPlayer(engineWin, 8000);
    startEnginePolling();
    emitStatus();
    return engineWin;
  }

  async function connectAccount() {
    if (loginWin && !loginWin.isDestroyed()) {
      loginWin.show();
      loginWin.focus();
      return getStatus();
    }

    // Si déjà authentifié, on ouvre simplement la fenêtre ou on confirme
    if (await refreshSessionAuth()) {
      await ensureEngine(false);
      return getStatus();
    }

    return new Promise((resolve) => {
      let resolved = false;
      const done = (val) => { if (!resolved) { resolved = true; resolve(val); } };

      loginWin = new BrowserWindow({
        width: 1080,
        height: 760,
        show: true,
        title: 'Connexion Deezer — Music Visualizer',
        autoHideMenuBar: true,
        webPreferences: {
          partition: PARTITION,
          contextIsolation: true,
          nodeIntegration: false,
          backgroundThrottling: false
        }
      });
      loginWin.webContents.setUserAgent(CHROME_UA);

      let checkTimer = null;
      const finishLogin = async () => {
        if (checkTimer) { clearInterval(checkTimer); checkTimer = null; }
        if (loginWin && !loginWin.isDestroyed()) {
          // Promouvoir la fenêtre de login en moteur Deezer caché !
          if (engineWin && !engineWin.isDestroyed()) {
            engineWin._forceDestroy = true;
            engineWin.destroy();
          }
          engineWin = loginWin;
          loginWin = null;
          engineWin.hide();
          engineWin.removeAllListeners('close');
          engineWin.on('close', (e) => {
            if (!engineWin._forceDestroy) { e.preventDefault(); engineWin.hide(); }
          });
          engineWin.on('closed', () => {
            engineWin = null;
            state.hasEngine = false;
            emitStatus();
          });
          state.hasEngine = true;
          startEnginePolling();
          emitStatus();
        }
        done(getStatus());
      };

      checkTimer = setInterval(async () => {
        if (!loginWin || loginWin.isDestroyed()) {
          clearInterval(checkTimer);
          done(getStatus());
          return;
        }
        const ok = await refreshSessionAuth();
        if (ok) await finishLogin();
      }, 1500);

      loginWin.on('closed', () => {
        if (checkTimer) { clearInterval(checkTimer); checkTimer = null; }
        loginWin = null;
        done(getStatus());
      });

      loginWin.loadURL('https://www.deezer.com/fr/login');
    });
  }

  async function connectPublicId(rawInput) {
    const raw = String(rawInput || '').trim();
    if (!raw) return { ok: false, error: 'Identifiant vide' };

    let userId = null;
    const urlMatch = raw.match(/profile\/(\d+)/i);
    if (urlMatch) userId = urlMatch[1];
    else if (/^\d+$/.test(raw)) userId = raw;
    else {
      const search = await fetchJson('https://api.deezer.com/search/user?limit=5&q=' + encodeURIComponent(raw));
      const hit = search && search.data && search.data[0];
      if (hit && hit.id) userId = String(hit.id);
    }

    if (!userId) return { ok: false, error: 'Profil Deezer introuvable' };
    const profile = await fetchJson(`https://api.deezer.com/user/${userId}`);
    if (!profile || profile.error || !profile.id) return { ok: false, error: 'Profil Deezer introuvable' };

    state.connected = true;
    state.mode = 'deezer-public-id';
    state.user = {
      id: String(profile.id),
      name: profile.name || `Deezer #${profile.id}`,
      picture: profile.picture_medium || profile.picture || '',
      lovedId: '',
      canStream: false
    };
    emitStatus();
    return { ok: true, status: getStatus() };
  }

  async function disconnect() {
    try {
      await getSession().clearStorageData({ storages: ['cookies', 'localstorage'] });
    } catch {}
    if (engineWin && !engineWin.isDestroyed()) {
      engineWin._forceDestroy = true;
      engineWin.destroy();
      engineWin = null;
    }
    if (loginWin && !loginWin.isDestroyed()) {
      loginWin.destroy();
      loginWin = null;
    }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    state = { connected: false, mode: 'guest', user: null, checkForm: '', hasEngine: false };
    lastEnginePlaying = false;
    lastEngineKey = '';
    lastEngineQueueSig = '';
    emitStatus();
    return getStatus();
  }

  async function showWindow() {
    if (state.mode !== 'deezer-account') return connectAccount();
    await ensureEngine(true);
    return getStatus();
  }

  async function getPlaylists() {
    const userPlaylists = [];
    const seen = new Set();
    const pushPl = (pl) => {
      if (!pl || !pl.id || seen.has(String(pl.id))) return;
      seen.add(String(pl.id));
      userPlaylists.push(pl);
    };

    if (state.mode === 'deezer-account' && state.user) {
      if (!state.checkForm) await refreshSessionAuth();
      // 1. Toutes les playlists privées + publiques + suivies via gw-light
      const gw = await gwCall('deezer.pageProfile', { user_id: Number(state.user.id), tab: 'playlists', nb: 200 });
      const rawList = gw && gw.results && gw.results.TAB && gw.results.TAB.playlists && gw.results.TAB.playlists.data;
      if (Array.isArray(rawList)) {
        for (const p of rawList) {
          const isLoved = String(p.PLAYLIST_ID) === state.user.lovedId || p.TYPE === '4' || p.TYPE === 4;
          pushPl({
            id: String(p.PLAYLIST_ID),
            title: isLoved ? 'Coups de cœur' : (p.TITLE || 'Playlist'),
            nbTracks: Number(p.NB_SONG || 0),
            picture: dzCover(p.PLAYLIST_PICTURE, p.PICTURE_TYPE || 'playlist', 1000),
            creator: p.PARENT_USERNAME || state.user.name,
            isPrivate: Number(p.STATUS) === 1,
            isLoved,
            source: 'deezer'
          });
        }
      }
      // Si les coups de cœur ne sont pas dans la liste, on les ajoute en premier
      if (state.user.lovedId && !seen.has(state.user.lovedId)) {
        userPlaylists.unshift({
          id: state.user.lovedId,
          title: 'Coups de cœur',
          nbTracks: 0,
          picture: '',
          creator: state.user.name,
          isPrivate: true,
          isLoved: true,
          source: 'deezer'
        });
        seen.add(state.user.lovedId);
      }
      // 2. Complément via API publique
      const pub = await fetchJson(`https://api.deezer.com/user/${state.user.id}/playlists?limit=100`);
      for (const p of (pub && pub.data) || []) {
        pushPl({
          id: String(p.id),
          title: p.title,
          nbTracks: p.nb_tracks || 0,
          picture: upgradeDzUrl(p.picture_xl || p.picture_big || p.picture_medium || p.picture || '', 1000),
          creator: (p.creator && p.creator.name) || '',
          isPrivate: !p.public,
          isLoved: !!p.is_loved_track,
          source: 'deezer'
        });
      }
      // Mettre Coups de cœur tout en haut
      userPlaylists.sort((a, b) => (b.isLoved ? 1 : 0) - (a.isLoved ? 1 : 0));
    } else if (state.mode === 'deezer-public-id' && state.user) {
      const pub = await fetchJson(`https://api.deezer.com/user/${state.user.id}/playlists?limit=100`);
      for (const p of (pub && pub.data) || []) {
        pushPl({
          id: String(p.id),
          title: p.title,
          nbTracks: p.nb_tracks || 0,
          picture: upgradeDzUrl(p.picture_xl || p.picture_big || p.picture_medium || p.picture || '', 1000),
          creator: (p.creator && p.creator.name) || state.user.name,
          isPrivate: false,
          isLoved: !!p.is_loved_track,
          source: 'deezer'
        });
      }
    }

    // Playlists populaires / découvertes Deezer (toujours disponibles)
    const chart = await fetchJson('https://api.deezer.com/chart/0/playlists?limit=16');
    const featuredPlaylists = ((chart && chart.data) || []).map((p) => ({
      id: String(p.id),
      title: p.title,
      nbTracks: p.nb_tracks || 0,
      picture: upgradeDzUrl(p.picture_xl || p.picture_big || p.picture_medium || p.picture || '', 1000),
      creator: (p.user && p.user.name) || 'Deezer',
      isPrivate: false,
      isLoved: false,
      source: 'deezer-chart'
    }));

    return { userPlaylists, featuredPlaylists };
  }

  async function getPlaylistTracks(playlistId) {
    const pid = String(playlistId || '');
    if (!pid) return { playlist: null, tracks: [] };

    if (state.mode === 'deezer-account') {
      if (!state.checkForm) await refreshSessionAuth();
      const gw = await gwCall('deezer.pagePlaylist', {
        playlist_id: pid, lang: 'fr', nb: 400, start: 0, tab: 0, tags: true, header: true
      });
      const songs = gw && gw.results && gw.results.SONGS && gw.results.SONGS.data;
      const meta = gw && gw.results && gw.results.DATA;
      if (Array.isArray(songs) && songs.length) {
        return {
          playlist: meta ? {
            id: String(meta.PLAYLIST_ID || pid),
            title: meta.TITLE || 'Playlist',
            picture: dzCover(meta.PLAYLIST_PICTURE, meta.PICTURE_TYPE || 'playlist', 1000),
            nbTracks: Number(meta.NB_SONG || songs.length),
            creator: meta.PARENT_USERNAME || ''
          } : null,
          tracks: songs.map((s) => {
            const tr = normalizeGwSong(s);
            if (tr) tr.playlistId = pid;
            return tr;
          }).filter(Boolean)
        };
      }
    }

    // Repli / mode public via API officielle Deezer
    const pl = await fetchJson(`https://api.deezer.com/playlist/${pid}`);
    const list = (pl && pl.tracks && pl.tracks.data) || [];
    return {
      playlist: pl && pl.id ? {
        id: String(pl.id),
        title: pl.title,
        picture: upgradeDzUrl(pl.picture_xl || pl.picture_big || pl.picture_medium || '', 1000),
        nbTracks: pl.nb_tracks || list.length,
        creator: (pl.creator && pl.creator.name) || ''
      } : null,
      tracks: list.map((t) => {
        const tr = normalizeApiTrack(t);
        if (tr) tr.playlistId = pid;
        return tr;
      }).filter(Boolean)
    };
  }

  async function search(query) {
    const q = String(query || '').trim();
    if (!q) return { tracks: [], playlists: [] };
    const [trRes, plRes] = await Promise.all([
      fetchJson('https://api.deezer.com/search/track?limit=25&q=' + encodeURIComponent(q)),
      fetchJson('https://api.deezer.com/search/playlist?limit=12&q=' + encodeURIComponent(q))
    ]);
    return {
      tracks: ((trRes && trRes.data) || []).map((t) => normalizeApiTrack(t)).filter(Boolean),
      playlists: ((plRes && plRes.data) || []).map((p) => ({
        id: String(p.id),
        title: p.title,
        nbTracks: p.nb_tracks || 0,
        picture: upgradeDzUrl(p.picture_xl || p.picture_big || p.picture_medium || p.picture || '', 1000),
        creator: (p.user && p.user.name) || '',
        isPrivate: false,
        isLoved: false,
        source: 'deezer-search'
      }))
    };
  }

  async function hydrateQueue({ title, artist, album }) {
    const q = `${artist || ''} ${title || ''}`.trim();
    if (!q) return [];
    const res = await fetchJson('https://api.deezer.com/search/track?limit=10&q=' + encodeURIComponent(q));
    const list = (res && res.data) || [];
    if (!list.length) return [];

    const nt = norm(title || ''), na = norm((artist || '').split(/,|&|feat/i)[0]);
    const hit = list.find((x) => norm(x.title).includes(nt) && x.artist && norm(x.artist.name).includes(na))
      || list.find((x) => x.artist && norm(x.artist.name).includes(na))
      || list[0];

    const out = [];
    const seen = new Set([`${hit.title}|${hit.artist ? hit.artist.name : ''}`.toLowerCase(), `${title}|${artist}`.toLowerCase()]);
    const pushTrack = (tr) => {
      if (!tr || !tr.title) return;
      const k = tr.key.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      out.push(tr);
    };

    // 1. Pistes suivantes du même album
    if (hit.album && hit.album.id) {
      const alb = await fetchJson(`https://api.deezer.com/album/${hit.album.id}/tracks?limit=30`);
      const albTracks = ((alb && alb.data) || []).map((t) => normalizeApiTrack(t, hit.album)).filter(Boolean);
      const idx = albTracks.findIndex((t) => t.id === String(hit.id) || norm(t.title) === nt);
      const ordered = idx >= 0 ? [...albTracks.slice(idx + 1), ...albTracks.slice(0, idx)] : albTracks;
      ordered.forEach(pushTrack);
    }

    // 2. Top titres de l'artiste en complément
    if (out.length < 8 && hit.artist && hit.artist.id) {
      const top = await fetchJson(`https://api.deezer.com/artist/${hit.artist.id}/top?limit=15`);
      for (const t of (top && top.data) || []) pushTrack(normalizeApiTrack(t));
    }

    return out.slice(0, 14);
  }

  async function getTrackPreview(trackId, title, artist) {
    if (trackId) {
      const t = await fetchJson(`https://api.deezer.com/track/${trackId}`);
      if (t && t.preview) return normalizeApiTrack(t);
    }
    if (title || artist) {
      const res = await fetchJson('https://api.deezer.com/search/track?limit=3&q=' + encodeURIComponent(`${artist || ''} ${title || ''}`.trim()));
      const hit = res && res.data && res.data[0];
      if (hit) return normalizeApiTrack(hit);
    }
    return null;
  }

  // ---------- Contrôle du lecteur web Deezer embarqué ----------
  async function execInEngine(jsCode) {
    if (state.mode !== 'deezer-account') return { ok: false, reason: 'not-connected' };
    try {
      const w = await ensureEngine(false);
      if (!w || w.isDestroyed()) return { ok: false, reason: 'no-window' };
      const res = await w.webContents.executeJavaScript(jsCode, true);
      return res || { ok: false };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async function enginePlayTrack({ id, playlistId, index, title, artist }) {
    if (state.mode !== 'deezer-account') return { ok: false, reason: 'not-connected' };
    let trackId = String(id || '');
    if (!trackId && (title || artist)) {
      const found = await getTrackPreview('', title, artist);
      if (found && found.id) trackId = found.id;
    }
    if (!trackId && !playlistId) return { ok: false, reason: 'no-id' };

    const pid = String(playlistId || '');
    const idx = Number.isFinite(index) ? index : 0;
    const token = state.checkForm || '';

    return execInEngine(`(async () => {
      const p = window.dzPlayer;
      if (!p) return { ok: false, reason: 'no-dzplayer' };
      const fetchSong = async (sngId) => {
        const tok = (window.__DZR_APP_STATE__ && window.__DZR_APP_STATE__.checkForm) || ${JSON.stringify(token)};
        const r = await fetch('/ajax/gw-light.php?method=song.getListData&input=3&api_version=1.0&api_token=' + encodeURIComponent(tok), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sng_ids: [String(sngId)] })
        });
        const j = await r.json();
        return (j && j.results && j.results.data) || [];
      };
      try {
        // 1. Si le titre est déjà dans la file Deezer active, sauter directement dessus
        const list = typeof p.getTrackList === 'function' ? (p.getTrackList() || []) : [];
        const existingIdx = ${JSON.stringify(trackId)} ? list.findIndex((s) => String(s.SNG_ID) === ${JSON.stringify(trackId)}) : -1;
        if (existingIdx >= 0 && p.control && typeof p.control.playTrackAtIndex === 'function') {
          p.control.playTrackAtIndex(existingIdx);
          if (typeof p.control.play === 'function') p.control.play();
          return { ok: true, via: 'index' };
        }
        // 2. Lecture de playlist complète si playlistId fourni
        if (${JSON.stringify(pid)} && typeof p.play === 'function') {
          p.play({ type: 'playlist', id: ${JSON.stringify(pid)}, index: ${idx}, radio: false, context: { ID: ${JSON.stringify(pid)}, TYPE: 'playlist_page' } });
          return { ok: true, via: 'playlist' };
        }
        // 3. Lecture d'un titre précis : dzPlayer.play puis repli song.getListData + addNextTracks/nextSong
        if (${JSON.stringify(trackId)}) {
          if (typeof p.play === 'function') {
            p.play({ type: 'tracks', id: ${JSON.stringify(trackId)}, index: 0, radio: false });
            await new Promise((r) => setTimeout(r, 350));
            const cur = typeof p.getCurrentSong === 'function' ? p.getCurrentSong() : null;
            if (cur && String(cur.SNG_ID) === ${JSON.stringify(trackId)}) {
              if (p.control && typeof p.control.play === 'function') p.control.play();
              return { ok: true, via: 'play-track' };
            }
          }
          const songs = await fetchSong(${JSON.stringify(trackId)});
          if (songs.length) {
            if (typeof p.addNextTracks === 'function' && p.control && typeof p.control.nextSong === 'function') {
              p.addNextTracks(songs);
              p.control.nextSong();
              if (typeof p.control.play === 'function') p.control.play();
              return { ok: true, via: 'add-next-skip' };
            }
            if (typeof p.addToQueue === 'function' && p.control && typeof p.control.playTrackAtIndex === 'function') {
              const beforeLen = typeof p.getTrackList === 'function' ? (p.getTrackList() || []).length : 0;
              p.addToQueue(songs);
              p.control.playTrackAtIndex(beforeLen);
              if (typeof p.control.play === 'function') p.control.play();
              return { ok: true, via: 'queue-jump' };
            }
          }
        }
        return { ok: false, reason: 'no-method' };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    })()`);
  }

  async function engineQueueAction(action, track) {
    if (state.mode !== 'deezer-account' || !track || !track.id) return { ok: false, reason: 'not-connected' };
    const trackId = String(track.id);
    const token = state.checkForm || '';
    return execInEngine(`(async () => {
      const p = window.dzPlayer;
      if (!p) return { ok: false, reason: 'no-dzplayer' };
      try {
        const tok = (window.__DZR_APP_STATE__ && window.__DZR_APP_STATE__.checkForm) || ${JSON.stringify(token)};
        const r = await fetch('/ajax/gw-light.php?method=song.getListData&input=3&api_version=1.0&api_token=' + encodeURIComponent(tok), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sng_ids: [${JSON.stringify(trackId)}] })
        });
        const j = await r.json();
        const songs = j && j.results && j.results.data;
        if (!Array.isArray(songs) || !songs.length) return { ok: false, reason: 'song-not-found' };
        if (${JSON.stringify(action)} === 'next' && typeof p.addNextTracks === 'function') {
          p.addNextTracks(songs);
          return { ok: true };
        }
        if (${JSON.stringify(action)} === 'queue' && typeof p.addToQueue === 'function') {
          p.addToQueue(songs);
          return { ok: true };
        }
        return { ok: false, reason: 'unsupported' };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    })()`);
  }

  async function engineCommand(cmd) {
    if (!engineWin || engineWin.isDestroyed()) return false;
    const res = await execInEngine(`(() => {
      const p = window.dzPlayer;
      if (!p || !p.control) return { ok: false };
      const c = ${JSON.stringify(cmd)};
      if (c === 'toggle') { p.control.togglePause(); return { ok: true }; }
      if (c === 'play') { p.control.play(); return { ok: true }; }
      if (c === 'pause') { p.control.pause(); return { ok: true }; }
      if (c === 'next') { p.control.nextSong(); return { ok: true }; }
      if (c === 'prev') { p.control.prevSong(); return { ok: true }; }
      const m = /^seek:(\\d+)$/.exec(c);
      if (m) {
        const dur = p.getDuration ? p.getDuration() : 0;
        if (dur > 0) p.control.seek(Math.min(1, Math.max(0, (+m[1] / 1000) / dur)));
        return { ok: true };
      }
      return { ok: false };
    })()`);
    return !!(res && res.ok);
  }

  async function init() {
    const ok = await refreshSessionAuth();
    if (ok) ensureEngine(false).catch(() => {});
  }

  function stop() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (engineWin && !engineWin.isDestroyed()) {
      engineWin._forceDestroy = true;
      engineWin.destroy();
    }
    if (loginWin && !loginWin.isDestroyed()) loginWin.destroy();
  }

  return {
    init,
    stop,
    getStatus,
    connectAccount,
    connectPublicId,
    disconnect,
    showWindow,
    getPlaylists,
    getPlaylistTracks,
    search,
    hydrateQueue,
    getTrackPreview,
    enginePlayTrack,
    engineQueueAction,
    engineCommand
  };
};
