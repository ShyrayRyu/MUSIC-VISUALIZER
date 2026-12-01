'use strict';
const $ = (id) => document.getElementById(id);
const body = document.body;

/* =================== RÉGLAGES =================== */
const DEFAULTS = {
  mode: 'visualizer',
  // affichage
  halo: true, clock: true, queue: true, controls: true, autoHide: true,
  // fond
  bgMode: 'clip', bgFile: '', bgBlur: 40, bgDim: 55,
  // couleurs
  accentAuto: true, accent1: '#ff5ea8', accent2: '#ffb347', glow: 100,
  // visualiseur
  cover: true, spin: true, vizCaption: false, barStyle: 'bars', bars: 96, sens: 120, vizSize: 60,
  // paroles
  lyricsSize: 56, font: 'Outfit', align: 'left', offset: 0, wordFill: true,
  // divers
  lang: (navigator.language || 'fr').startsWith('fr') ? 'fr' : 'en', askAtStart: true, clock24: true, clockSize: 48, queueCount: 6, onTop: false, fps: 60
};
const SCHEMA = [
  ['Mode', [
    ['lang', 'select', 'Langue / Language', { fr: 'Français', en: 'English' }],
    ['mode', 'select', 'Mode d\'affichage', { visualizer: 'Visualiseur circulaire', lyrics: 'Paroles + clip', vinyl: 'Vinyle & file d\'attente' }]]],
  ['Interface', [
    ['halo', 'toggle', 'Halo lumineux des bords'], ['clock', 'toggle', 'Horloge'], ['clockSize', 'range', 'Taille horloge', [24, 120, 2]],
    ['clock24', 'toggle', 'Format 24 h'], ['queue', 'toggle', 'Pochettes sur le côté (historique)'], ['queueCount', 'range', 'Nombre de pochettes', [2, 10, 1]],
    ['askAtStart', 'toggle', 'Assistant au démarrage'], ['wizard', 'action', 'Ouvrir l\'assistant de configuration'],
    ['controls', 'toggle', 'Barre de contrôle'], ['autoHide', 'toggle', 'Masquer l\'interface au repos'], ['onTop', 'toggle', 'Toujours au premier plan']]],
  ['Fond / clip', [
    ['bgMode', 'select', 'Type de fond', { clip: 'Clip officiel / photo artiste (auto)', cover: 'Pochette floutée', aurora: 'Aurore animée', custom: 'Mon fichier (vidéo / image)', black: 'Noir' }],
    ['bgFile', 'file', 'Fichier (vidéo, gif, image)'], ['bgBlur', 'range', 'Flou', [0, 100, 1]], ['bgDim', 'range', 'Assombrissement', [0, 95, 1]]]],
  ['Couleurs', [
    ['accentAuto', 'toggle', 'Couleurs auto (pochette)'], ['accent1', 'color', 'Couleur 1'], ['accent2', 'color', 'Couleur 2'], ['glow', 'range', 'Intensité lumineuse', [0, 200, 5]]]],
  ['Visualiseur', [
    ['cover', 'toggle', 'Pochette ronde'], ['spin', 'toggle', 'Pochette qui tourne'], ['vizCaption', 'toggle', 'Afficher la ligne de paroles'],
    ['barStyle', 'select', 'Style', { bars: 'Barres', line: 'Courbe', dots: 'Points' }],
    ['bars', 'range', 'Nombre de barres', [32, 200, 4]], ['sens', 'range', 'Sensibilité', [40, 300, 5]], ['vizSize', 'range', 'Taille', [30, 100, 2]]]],
  ['Paroles', [
    ['lyricsSize', 'range', 'Taille du texte', [24, 120, 2]], ['wordFill', 'toggle', 'Remplissage mot par mot'],
    ['align', 'select', 'Alignement', { left: 'Gauche', center: 'Centre', right: 'Droite' }],
    ['font', 'select', 'Police', { 'Outfit': 'Outfit', 'system-ui': 'Système', 'Impact': 'Impact', 'Georgia': 'Georgia', 'monospace': 'Mono' }],
    ['offset', 'range', 'Décalage synchro (ms)', [-3000, 3000, 50]]]],
  ['Performance', [['fps', 'select', 'Images / seconde', { 30: '30', 60: '60', 144: '144' }]]]
];
let S = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('mv-settings') || '{}') };
if (S.bgMode === 'youtube') S.bgMode = 'clip';
if (!['Outfit', 'system-ui', 'Impact', 'Georgia', 'monospace'].includes(S.font)) S.font = 'Outfit';
const save = () => localStorage.setItem('mv-settings', JSON.stringify(S));

/* =================== LANGUE (FR / EN) =================== */
const EN = {
  "Mode": "Mode", "Interface": "Interface", "Fond / clip": "Background / clip", "Couleurs": "Colors", "Visualiseur": "Visualizer", "Paroles": "Lyrics", "Performance": "Performance",
  "Mode d'affichage": "Display mode", "Visualiseur circulaire": "Circular visualizer", "Paroles + clip": "Lyrics + clip",
  "Halo lumineux des bords": "Glowing edge halo", "Horloge": "Clock", "Taille horloge": "Clock size", "Format 24 h": "24-hour format",
  "Pochettes sur le côté (historique)": "Side covers (history)", "Nombre de pochettes": "Number of covers", "Assistant au démarrage": "Setup wizard at startup",
  "Ouvrir l'assistant de configuration": "Open the setup wizard", "Barre de contrôle": "Control bar", "Masquer l'interface au repos": "Hide interface when idle", "Toujours au premier plan": "Always on top",
  "Type de fond": "Background type", "Pochette floutée": "Blurred cover", "Aurore animée": "Animated aurora", "Mon clip / image": "My clip / image", "Noir": "Black",
  "Fichier (vidéo, gif, image)": "File (video, gif, image)", "Flou": "Blur", "Assombrissement": "Dimming",
  "Couleurs auto (pochette)": "Auto colors (from cover)", "Couleur 1": "Color 1", "Couleur 2": "Color 2", "Intensité lumineuse": "Glow intensity",
  "Pochette ronde": "Round cover", "Pochette qui tourne": "Spinning cover", "Afficher la ligne de paroles": "Show current lyric line", "Style": "Style", "Barres": "Bars", "Courbe": "Curve", "Points": "Dots",
  "Nombre de barres": "Number of bars", "Sensibilité": "Sensitivity", "Taille": "Size",
  "Taille du texte": "Text size", "Remplissage mot par mot": "Word-by-word fill", "Alignement": "Alignment", "Gauche": "Left", "Centre": "Center", "Droite": "Right", "Police": "Font", "Décalage synchro (ms)": "Sync offset (ms)",
  "Images / seconde": "Frames per second",
  "Choisir…": "Choose…", "Ouvrir": "Open", "Réinitialiser": "Reset",
  "Recherche des paroles…": "Searching for lyrics…", "Paroles non synchronisées": "Unsynchronized lyrics", "Paroles introuvables pour ce titre": "No lyrics found for this track",
  "Que veux-tu afficher ?": "What do you want to display?", "Choisis ton mode. Tu pourras en changer à tout moment avec la touche M.": "Pick your mode. You can switch anytime with the M key.",
  "Pochette ronde qui tourne, barres audio réactives au son, halo lumineux.": "Spinning round cover, sound-reactive audio bars, glowing halo.",
  "Paroles synchronisées en grand, mot par mot, avec un clip ou une image en fond.": "Large synced lyrics, word by word, with a clip or image behind.",
  "Passer (garder mes réglages)": "Skip (keep my settings)", "Personnalise les fonctions": "Customize features",
  "Active ou désactive ce que tu veux. Tout reste modifiable dans les réglages (touche S).": "Turn on or off whatever you like. Everything stays editable in settings (S key).",
  "Pochettes sur le côté": "Side covers", "Ligne de paroles sous le titre": "Lyric line under the title", "Fond": "Background", "Mon clip / image…": "My clip / image…",
  "← Retour": "← Back", "Commencer": "Start", "Ne plus me demander au démarrage": "Don't ask me again at startup",
  "Lance une musique": "Play some music", "YouTube Music, Deezer, Spotify… dans ton navigateur ou ton app.<br>Elle apparaîtra ici automatiquement.": "YouTube Music, Deezer, Spotify… in your browser or app.<br>It will show up here automatically.",
  "Raccourcis : <b>M</b> mode · <b>Q</b> file/playlists · <b>S</b> réglages · <b>F11</b> plein écran · <b>Espace</b> pause · <b>←/→</b> piste préc./suiv.": "Shortcuts: <b>M</b> mode · <b>Q</b> queue/playlists · <b>S</b> settings · <b>F11</b> fullscreen · <b>Space</b> pause · <b>←/→</b> prev/next track",
  "Linux : installe playerctl →  sudo apt install playerctl": "Linux: install playerctl →  sudo apt install playerctl", "Système non supporté": "Unsupported system",
  "Clip officiel / photo artiste (auto)": "Official clip / artist photo (auto)", "Paroles approximatives (non synchronisées)": "Approximate lyrics (not synced)", "Clip officiel · Apple Music": "Official clip · Apple Music",
  "Vinyle & file d'attente": "Vinyl & Queue", "Disque vinyle 33 tours réaliste, platine animée et pochettes de la file d'attente sur les côtés.": "Realistic 33 RPM vinyl record, animated turntable and queue covers on the sides.",
  "Mon fichier (vidéo / image)": "My file (video / image)", "Mon fichier (vidéo / image)…": "My file (video / image)…",
  "Précédent": "Previous", "Lecture / Pause": "Play / Pause", "Suivant": "Next", "Changer de mode (M)": "Switch mode (M)", "Plein écran (F11)": "Fullscreen (F11)", "Réglages (S)": "Settings (S)",
  "Playlists & File d'attente (Q)": "Playlists & Queue (Q)", "File d'attente": "Queue", "Playlists": "Playlists", "Rechercher": "Search",
  "Écouter juste après": "Play next", "Ajouter à la file d'attente": "Add to queue", "Juste après": "Play next",
  "Suivant": "Next", "Précédent": "Previous", "En cours de lecture": "Now playing", "À écouter juste après": "Playing next",
  "À suivre": "Up next", "Précédents": "Recently played", "Vider": "Clear",
  "Connecter Deezer": "Connect Deezer", "ID profil": "Profile ID", "Déconnecter": "Disconnect", "Fenêtre Deezer": "Deezer window",
  "Mes playlists Deezer": "My Deezer playlists", "Playlists du lecteur connecté": "Connected player playlists", "Playlists populaires": "Featured playlists",
  "Tout lire": "Play all", "Tout ajouter à la file": "Add all to queue", "Chargement…": "Loading…",
  "Ouvrir mes playlists Deezer": "Open my Deezer playlists", "File & Playlists": "Queue & Playlists",
  "Rechercher un titre, artiste ou playlist…": "Search a track, artist or playlist…",
  "Titres": "Tracks", "Aucun résultat": "No results", "File d'attente vide": "Queue is empty",
  "Actualiser": "Refresh", "Privée": "Private", "titres": "tracks"
};
const tr = (s) => (S.lang === 'en' && EN[s]) || s;

function applyStatic() {
  document.documentElement.lang = S.lang;
  $('empty').innerHTML = `<div class="pulse"></div><h1>${tr('Lance une musique')}</h1><p>${tr('YouTube Music, Deezer, Spotify… dans ton navigateur ou ton app.<br>Elle apparaîtra ici automatiquement.')}</p><button id="empty-lib-btn" class="wz-btn" type="button" style="margin-top:10px">${tr('Ouvrir mes playlists Deezer')}</button>`;
  const emptyBtn = $('empty-lib-btn');
  if (emptyBtn) emptyBtn.onclick = () => openLibrary('playlists');
  const vOpen = $('v-open-lib');
  if (vOpen) vOpen.textContent = '☰ ' + tr('File & Playlists');
  [['b-prev', 'Précédent'], ['b-play', 'Lecture / Pause'], ['b-next', 'Suivant'], ['b-lib', 'Playlists & File d\'attente (Q)'], ['b-mode', 'Changer de mode (M)'], ['b-fs', 'Plein écran (F11)'], ['b-set', 'Réglages (S)']].forEach(([i, s]) => { if ($(i)) $(i).title = tr(s); });
  const tabs = document.querySelectorAll('.lib-tab');
  if (tabs[0]) tabs[0].childNodes[0].textContent = tr('File d\'attente') + ' ';
  if (tabs[1]) tabs[1].textContent = tr('Playlists');
  if (tabs[2]) tabs[2].textContent = tr('Rechercher');
}

function applySettings() {
  body.className = body.className.split(' ').filter((c) => /^(no-media|paused|idle|settings-open|library-open|plain|wizard-open|has-clip|has-artist|approx)$/.test(c)).join(' ');
  body.classList.add('mode-' + S.mode);
  const flag = (c, on) => body.classList.toggle(c, on);
  flag('no-halo', !S.halo); flag('no-clock', !S.clock); flag('no-queue', !S.queue); flag('no-controls', !S.controls);
  flag('no-cover', !S.cover); flag('spin', S.spin); flag('viz-caption', S.vizCaption); flag('word-fill', S.wordFill);
  body.dataset.align = S.align;
  const r = document.documentElement.style;
  r.setProperty('--lyrics-size', S.lyricsSize + 'px');
  r.setProperty('--font', `'${S.font}', 'Outfit', system-ui, sans-serif`);
  r.setProperty('--bg-blur', S.bgBlur + 'px');
  r.setProperty('--bg-dim', S.bgDim / 100);
  $('clock').style.fontSize = S.clockSize + 'px';
  $('halo').style.filter = `blur(${14 * S.glow / 100}px)`;
  let bg = S.bgMode;
  if (bg === 'custom') {
    if (!S.bgFile) bg = 'cover';
    else {
      const url = 'file:///' + encodeURI(S.bgFile.replace(/\\/g, '/'));
      if (/\.(mp4|webm|mov|m4v)$/i.test(S.bgFile)) { bg = 'custom-video'; if ($('bg-video').dataset.src !== url) { $('bg-video').src = url; $('bg-video').dataset.src = url; $('bg-video').play().catch(() => {}); } }
      else { bg = 'custom-image'; $('bg-image').src = url; }
    }
  }
  body.dataset.bg = bg;
  if (S.bgMode === 'clip') ensureClip(); else if (clipKey) stopClip();
  if (typeof applyColors === 'function') applyColors();
  layout();
  api.onTop(S.onTop);
  tickClock();
  renderQueue();
  renderVinylPeeks();
  save();
}

function buildSettings() {
  const root = $('settings-body');
  root.innerHTML = '';
  for (const [title, items] of SCHEMA) {
    const h = document.createElement('h2'); h.textContent = tr(title); root.appendChild(h);
    for (const [key, type, label, opt] of items) {
      const row = document.createElement('div'); row.className = 'row';
      const lb = document.createElement('label'); lb.textContent = tr(label); row.appendChild(lb);
      let el;
      if (type === 'toggle') { el = document.createElement('input'); el.type = 'checkbox'; el.className = 'sw'; el.checked = !!S[key]; el.onchange = () => { S[key] = el.checked; applySettings(); }; }
      else if (type === 'range') {
        el = document.createElement('input'); el.type = 'range'; [el.min, el.max, el.step] = opt; el.value = S[key];
        const v = document.createElement('span'); v.className = 'val'; v.textContent = S[key];
        el.oninput = () => { S[key] = +el.value; v.textContent = el.value; applySettings(); };
        row.appendChild(v);
      } else if (type === 'select') {
        el = document.createElement('select');
        for (const [k, name] of Object.entries(opt)) { const o = document.createElement('option'); o.value = k; o.textContent = tr(name); el.appendChild(o); }
        el.value = S[key]; el.onchange = () => { S[key] = isNaN(el.value) ? el.value : +el.value; if (key === 'lang') applyStatic(); applySettings(); if (key === 'mode' || key === 'lang') buildSettings(); if (key === 'lang' && body.classList.contains('wizard-open')) wizStep(1); };
      } else if (type === 'color') { el = document.createElement('input'); el.type = 'color'; el.value = S[key]; el.oninput = () => { S[key] = el.value; S.accentAuto = false; applySettings(); }; }
      else if (type === 'action') { el = document.createElement('button'); el.textContent = tr('Ouvrir'); el.onclick = () => { body.classList.remove('settings-open'); openWizard(); }; }
      else if (type === 'file') { el = document.createElement('button'); el.textContent = tr('Choisir…'); el.onclick = async () => { const p = await api.pickFile(); if (p) { S.bgFile = p; S.bgMode = 'custom'; applySettings(); buildSettings(); } }; }
      row.appendChild(el); root.appendChild(row);
    }
  }
  const r = document.createElement('button'); r.textContent = tr('Réinitialiser'); r.style.cssText = 'margin-top:24px;padding:8px 14px;background:#ffffff14;color:#fff;border:1px solid #ffffff22;border-radius:8px;cursor:pointer';
  r.onclick = () => { S = { ...DEFAULTS }; applySettings(); buildSettings(); }; root.appendChild(r);
  const hint = document.createElement('div'); hint.className = 'hint';
  hint.innerHTML = tr('Raccourcis : <b>M</b> mode · <b>Q</b> file/playlists · <b>S</b> réglages · <b>F11</b> plein écran · <b>Espace</b> pause · <b>←/→</b> piste préc./suiv.');
  root.appendChild(hint);
}

/* =================== TOAST =================== */
let toastT = null;
function showToast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 2600);
}

/* =================== ÉTAT MUSIQUE, FILE D'ATTENTE & PRÉCÉDENTS =================== */
let track = null;               // { key, id, title, artist, album, dur, cover, preview, source, playlistId }
let playing = false;
let base = { pos: 0, at: performance.now() };
let coverURL = '';
let activeSource = 'external';  // 'external' | 'deezer' | 'preview'
let externalAppName = '';
let lastExternalKey = '';
let suppressExternalShiftKey = '';

let prevStack = [];             // [0] = précédent -1, [1] = précédent -2, ...
let priorityQueue = [];         // "Écouter juste après"
let userQueue = [];             // "Ajouter à la file d'attente"
let contextQueue = [];          // Pistes restantes de la playlist / album en cours
let activePlaylist = null;      // { id, title, picture }
let hydratedForKey = '';

let deezerStatus = { connected: false, mode: 'guest', user: null, hasEngine: false };
let lyrics = { lines: [], synced: false };

const previewAudio = $('preview-audio');
let previewCtxConnected = false;

const pos = () => {
  if (activeSource === 'preview' && previewAudio) return (previewAudio.currentTime || 0) * 1000 + S.offset;
  return base.pos + (playing ? performance.now() - base.at : 0) + S.offset;
};

function persistStacks() {
  try {
    const cleanList = (arr) => arr.slice(0, 24).map((t) => ({
      key: t.key, id: t.id || '', title: t.title, artist: t.artist, album: t.album || '',
      dur: t.dur || 0, cover: t.cover || '', preview: t.preview || '', source: t.source || 'external',
      playlistId: t.playlistId || ''
    }));
    localStorage.setItem('mv-prev-stack', JSON.stringify(cleanList(prevStack)));
    localStorage.setItem('mv-priority-q', JSON.stringify(cleanList(priorityQueue)));
    localStorage.setItem('mv-user-q', JSON.stringify(cleanList(userQueue)));
  } catch {}
}

function getUpcoming() {
  return [
    ...priorityQueue.map((t, i) => ({ ...t, _bucket: 'priority', _idx: i })),
    ...userQueue.map((t, i) => ({ ...t, _bucket: 'user', _idx: i })),
    ...contextQueue.map((t, i) => ({ ...t, _bucket: 'context', _idx: i }))
  ];
}

function pushToPrev(t) {
  if (!t || !t.title) return;
  const copy = {
    key: t.key, id: t.id || '', title: t.title, artist: t.artist, album: t.album || '',
    dur: t.dur || 0, cover: t.cover || coverURL || '', preview: t.preview || '',
    source: t.source || activeSource, playlistId: t.playlistId || ''
  };
  prevStack = prevStack.filter((x) => x.key !== copy.key);
  prevStack.unshift(copy);
  prevStack = prevStack.slice(0, 30);
}

function removeFromQueuesByKey(key) {
  let idx = priorityQueue.findIndex((t) => t.key === key);
  if (idx >= 0) { priorityQueue.splice(idx, 1); return 'priority'; }
  idx = userQueue.findIndex((t) => t.key === key);
  if (idx >= 0) { userQueue.splice(idx, 1); return 'user'; }
  idx = contextQueue.findIndex((t) => t.key === key);
  if (idx >= 0) { contextQueue.splice(idx, 1); return 'context'; }
  return null;
}

function updateSourceTag() {
  const tag = $('v-source-tag');
  if (!tag) return;
  if (activeSource === 'deezer') tag.textContent = 'DEEZER HI-FI';
  else if (activeSource === 'preview') tag.textContent = deezerStatus.mode === 'deezer-account' ? 'DEEZER STREAM' : 'DEEZER PREVIEW 30S';
  else if (externalAppName) tag.textContent = externalAppName.toUpperCase();
  else tag.textContent = 'ANALOG MASTER';
}

function animateDeckShift(dir) {
  const deck = $('vinyl-deck');
  if (!deck) return;
  const cls = dir === 'left' ? 'deck-shift-left' : 'deck-shift-right';
  deck.classList.remove('deck-shift-left', 'deck-shift-right');
  void deck.offsetWidth;
  deck.classList.add(cls);
  setTimeout(() => deck.classList.remove(cls), 260);
}

function applyTrackUI(t, { resetCover = true } = {}) {
  track = {
    key: t.key || `${t.title}|${t.artist}`,
    id: t.id || '',
    title: t.title || '',
    artist: t.artist || '',
    album: t.album || '',
    dur: t.dur || 0,
    cover: t.cover || '',
    preview: t.preview || '',
    source: t.source || activeSource,
    playlistId: t.playlistId || ''
  };
  body.classList.remove('no-media');
  $('m-title').textContent = $('c-title').textContent = $('np-title').textContent = track.title;
  $('m-artist').textContent = $('c-artist').textContent = $('np-artist').textContent = track.artist;
  if ($('v-title')) $('v-title').textContent = track.title;
  if ($('v-artist')) $('v-artist').textContent = track.artist;
  hasBgPhoto = false;
  coverIsHD = false;
  if (track.cover) setCover(track.cover, /^https?:/.test(track.cover));
  else if (resetCover) { coverURL = ''; setCover(''); }

  updateSourceTag();
  persistStacks();
  renderQueue();
  renderVinylPeeks();
  updateQueueBadges();
  if (body.classList.contains('library-open') && libTab === 'queue') renderLibContent();
  loadLyrics(track);
  ensureClip();
}

async function ensureUpcomingHydrated(t) {
  if (!t || !t.title || hydratedForKey === t.key) return;
  if (getUpcoming().length >= 3) return;
  hydratedForKey = t.key;
  const key = t.key;
  const tracks = await api.deezer.hydrateQueue({ title: t.title, artist: t.artist, album: t.album }).catch(() => []);
  if (!track || track.key !== key || !Array.isArray(tracks) || !tracks.length) return;
  if (contextQueue.length < 3) {
    const existing = new Set([track.key, ...priorityQueue.map((x) => x.key), ...userQueue.map((x) => x.key), ...contextQueue.map((x) => x.key)]);
    for (const item of tracks) {
      if (!existing.has(item.key)) {
        contextQueue.push(item);
        existing.add(item.key);
      }
    }
    renderVinylPeeks();
    updateQueueBadges();
    if (body.classList.contains('library-open') && libTab === 'queue') renderLibContent();
  }
}

/* ---------- Événements lecteur externe (MPRIS / SMTC) ---------- */
api.onMedia((m) => {
  if (m.type === 'error') {
    const msg = m.code === 'playerctl-missing' ? tr('Linux : installe playerctl →  sudo apt install playerctl') : tr('Système non supporté');
    $('empty').querySelector('p').innerHTML = msg;
    if (!track) body.classList.add('no-media');
    return;
  }
  if (m.type === 'cover') {
    if (track && m.key === track.key && !coverIsHD) setCover('data:image/png;base64,' + m.data, false);
    return;
  }
  if (!m.active || !m.title) {
    if (activeSource === 'external' && !track) body.classList.add('no-media');
    return;
  }
  if (m.app) externalAppName = m.app;

  // Si on lit déjà dans le lecteur interne (Deezer ou aperçu), on ignore l'état en pause du lecteur externe
  if (activeSource !== 'external') {
    if (!m.playing) return;
    if (m.key === lastExternalKey) return;
    // L'utilisateur a lancé un nouveau titre sur son lecteur externe : on bascule dessus
    stopInternalPlayback();
    activeSource = 'external';
  }
  lastExternalKey = m.key;

  body.classList.remove('no-media');
  playing = m.playing;
  body.classList.toggle('paused', !playing);

  if (!track || track.key !== m.key) {
    if (track && suppressExternalShiftKey !== m.key) {
      pushToPrev(track);
      removeFromQueuesByKey(m.key);
    }
    suppressExternalShiftKey = '';
    base = { pos: m.pos, at: performance.now() };
    applyTrackUI({ key: m.key, title: m.title, artist: m.artist, album: m.album, dur: m.dur, source: 'external' });
    ensureUpcomingHydrated(track);
  } else {
    track.dur = m.dur;
    if (Math.abs(base.pos + (playing ? performance.now() - base.at : 0) - m.pos) > 350) base = { pos: m.pos, at: performance.now() };
  }
});

/* ---------- Événements lecteur Deezer embarqué ---------- */
api.onDeezerEngine((st) => {
  if (!st || !st.track) return;
  if (st.playing && activeSource !== 'deezer') {
    if (activeSource === 'preview') stopPreviewAudio();
    else if (activeSource === 'external') api.cmd('pause');
    activeSource = 'deezer';
  }
  if (activeSource !== 'deezer') return;

  playing = !!st.playing;
  body.classList.toggle('paused', !playing);
  base = { pos: st.pos || 0, at: performance.now() };

  if (!track || track.key !== st.track.key) {
    if (track && (!st.prev || !st.prev.length)) pushToPrev(track);
    removeFromQueuesByKey(st.track.key);
    applyTrackUI(st.track);
  } else if (st.dur) {
    track.dur = st.dur;
  }

  if (Array.isArray(st.prev) && st.prev.length) {
    // Synchronise les précédents réels de Deezer tout en gardant les covers
    const merged = [...st.prev];
    const seen = new Set(merged.map((x) => x.key));
    for (const old of prevStack) {
      if (!seen.has(old.key) && old.key !== track.key) { merged.push(old); seen.add(old.key); }
    }
    prevStack = merged.slice(0, 30);
  }
  if (Array.isArray(st.next) && st.next.length) {
    const pKeys = new Set([track.key, ...priorityQueue.map((x) => x.key), ...userQueue.map((x) => x.key)]);
    contextQueue = st.next.filter((x) => !pKeys.has(x.key));
  }
  persistStacks();
  renderQueue();
  renderVinylPeeks();
  updateQueueBadges();
  if (body.classList.contains('library-open') && libTab === 'queue') renderLibContent();
});

api.onDeezerStatus((st) => {
  deezerStatus = st || deezerStatus;
  updateSourceTag();
  renderLibHeader();
  if (body.classList.contains('library-open') && libTab === 'playlists') loadPlaylistsView(true);
});

/* ---------- Lecteur interne (Deezer connecté ou aperçu 30s HQ) ---------- */
function stopPreviewAudio() {
  if (!previewAudio) return;
  previewAudio.pause();
  previewAudio.removeAttribute('src');
  previewAudio.load();
}

function stopInternalPlayback() {
  stopPreviewAudio();
  if (activeSource === 'deezer') api.deezer.cmd('pause');
}

function connectPreviewAnalyser() {
  if (previewCtxConnected || audioOK || !previewAudio) return;
  try {
    const ctx = new AudioContext();
    sampleRate = ctx.sampleRate;
    const src = ctx.createMediaElementSource(previewAudio);
    analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = .72;
    src.connect(analyser);
    analyser.connect(ctx.destination);
    freq = new Uint8Array(analyser.frequencyBinCount);
    audioOK = true;
    previewCtxConnected = true;
  } catch {}
}

previewAudio.addEventListener('play', () => {
  if (activeSource !== 'preview') return;
  playing = true;
  body.classList.toggle('paused', false);
  connectPreviewAnalyser();
});
previewAudio.addEventListener('pause', () => {
  if (activeSource !== 'preview') return;
  playing = false;
  body.classList.toggle('paused', true);
});
previewAudio.addEventListener('loadedmetadata', () => {
  if (activeSource === 'preview' && track && Number.isFinite(previewAudio.duration) && previewAudio.duration > 0) {
    track.dur = Math.round(previewAudio.duration * 1000);
  }
});
previewAudio.addEventListener('ended', () => {
  if (activeSource !== 'preview') return;
  if (getUpcoming().length > 0) playFromUpcoming(0);
  else { playing = false; body.classList.add('paused'); }
});

async function startTrackPlayback(target, opts = {}) {
  // 1. Si compte Deezer connecté, lecture complète via le moteur web Deezer
  if (deezerStatus.mode === 'deezer-account') {
    if (activeSource === 'external') api.cmd('pause');
    stopPreviewAudio();
    activeSource = 'deezer';
    applyTrackUI(target);
    playing = true;
    body.classList.remove('paused');
    base = { pos: 0, at: performance.now() };
    const res = await api.deezer.playTrack({
      id: target.id,
      playlistId: opts.playlistId || '',
      index: opts.playlistIndex || 0,
      title: target.title,
      artist: target.artist
    });
    if (res && res.ok) {
      ensureUpcomingHydrated(track);
      return;
    }
    // Si dzPlayer n'a pas encore démarré, repli transparent sur aperçu audio
  }

  // 2. Lecture via aperçu audio Deezer intégré (fonctionne même sans connexion)
  let resolved = target;
  if (!resolved.preview) {
    const fetched = await api.deezer.trackPreview({ id: target.id, title: target.title, artist: target.artist }).catch(() => null);
    if (fetched) {
      resolved = { ...target, ...fetched, cover: target.cover || fetched.cover, preview: fetched.preview };
    }
  }
  if (resolved.preview) {
    if (activeSource === 'external') api.cmd('pause');
    activeSource = 'preview';
    applyTrackUI(resolved);
    previewAudio.src = resolved.preview;
    previewAudio.currentTime = 0;
    previewAudio.play().catch(() => {});
    playing = true;
    body.classList.remove('paused');
    ensureUpcomingHydrated(track);
    if (deezerStatus.mode !== 'deezer-account') {
      showToast(`▶ ${resolved.title} (aperçu 30s · connecte Deezer pour le titre complet)`);
    }
    return;
  }

  // 3. Repli lecteur externe si aucune URL Deezer n'existe
  if (opts.externalSteps) {
    suppressExternalShiftKey = target.key;
    applyTrackUI(target);
    const cmdName = opts.externalSteps < 0 ? 'prev' : 'next';
    const count = Math.abs(opts.externalSteps);
    for (let i = 0; i < count; i++) {
      setTimeout(() => api.cmd(cmdName), i * 180);
    }
  } else {
    showToast(`Connecte ton compte Deezer pour lire "${target.title}"`);
  }
}

/* ---------- Navigation directe par clic sur pochette (Précédents / Suivants) ---------- */
async function playFromPrevious(prevIndex) {
  if (prevIndex < 0 || prevIndex >= prevStack.length) return;
  const target = prevStack[prevIndex];
  const skipped = prevStack.slice(0, prevIndex); // entre le titre actuel et target
  prevStack.splice(0, prevIndex + 1);

  // On remet le titre en cours (et les titres sautés) tout devant la file à suivre pour ne rien perdre
  const toRestore = [];
  for (let i = skipped.length - 1; i >= 0; i--) toRestore.push(skipped[i]);
  if (track) {
    toRestore.push({
      key: track.key, id: track.id || '', title: track.title, artist: track.artist,
      album: track.album || '', dur: track.dur || 0, cover: track.cover || coverURL || '',
      preview: track.preview || '', source: track.source || activeSource, playlistId: track.playlistId || ''
    });
  }
  const restoreKeys = new Set(toRestore.map((x) => x.key));
  contextQueue = [...toRestore, ...contextQueue.filter((x) => !restoreKeys.has(x.key))];

  animateDeckShift('right');
  // Si on est en mode externe pur et le titre vient de l'historique externe, on commande le lecteur externe
  if (activeSource === 'external' && deezerStatus.mode !== 'deezer-account' && target.source === 'external') {
    suppressExternalShiftKey = target.key;
    applyTrackUI(target);
    const steps = prevIndex + 1;
    for (let i = 0; i < steps; i++) setTimeout(() => api.cmd('prev'), i * 200);
    return;
  }
  await startTrackPlayback(target, { externalSteps: -(prevIndex + 1) });
}

async function playFromUpcoming(upIndex) {
  const up = getUpcoming();
  if (upIndex < 0 || upIndex >= up.length) return;
  const target = up[upIndex];

  // Déplacer le titre actuel + les titres sautés dans les précédents (dans l'ordre chronologique)
  if (track) pushToPrev(track);
  for (let i = 0; i < upIndex; i++) {
    const skipped = up[i];
    removeFromQueuesByKey(skipped.key);
    pushToPrev(skipped);
  }
  removeFromQueuesByKey(target.key);

  animateDeckShift('left');
  await startTrackPlayback(target, {
    playlistId: target.playlistId || (activePlaylist ? activePlaylist.id : ''),
    externalSteps: upIndex + 1
  });
}

function addPlayNext(t) {
  if (!t || !t.title) return;
  const clean = {
    key: t.key || `${t.title}|${t.artist}`, id: t.id || '', title: t.title, artist: t.artist || '',
    album: t.album || '', dur: t.dur || 0, cover: t.cover || '', preview: t.preview || '',
    source: t.source || 'deezer', playlistId: t.playlistId || ''
  };
  priorityQueue = priorityQueue.filter((x) => x.key !== clean.key);
  priorityQueue.unshift(clean);
  if (deezerStatus.mode === 'deezer-account' && activeSource === 'deezer') {
    api.deezer.queueAction('next', clean).catch(() => {});
  }
  persistStacks();
  renderVinylPeeks();
  updateQueueBadges();
  if (body.classList.contains('library-open') && libTab === 'queue') renderLibContent();
  showToast(`⏭ "${clean.title}" — ${tr('Écouter juste après')}`);
}

function addToQueue(t) {
  if (!t || !t.title) return;
  const clean = {
    key: t.key || `${t.title}|${t.artist}`, id: t.id || '', title: t.title, artist: t.artist || '',
    album: t.album || '', dur: t.dur || 0, cover: t.cover || '', preview: t.preview || '',
    source: t.source || 'deezer', playlistId: t.playlistId || ''
  };
  userQueue.push(clean);
  if (deezerStatus.mode === 'deezer-account' && activeSource === 'deezer') {
    api.deezer.queueAction('queue', clean).catch(() => {});
  }
  persistStacks();
  renderVinylPeeks();
  updateQueueBadges();
  if (body.classList.contains('library-open') && libTab === 'queue') renderLibContent();
  showToast(`➕ "${clean.title}" — ${tr('Ajouter à la file d\'attente')}`);
}

async function playTrackDirect(t, playlistMeta = null, playlistTracks = null, indexInPl = 0) {
  if (!t || !t.title) return;
  if (track && track.key !== t.key) pushToPrev(track);
  removeFromQueuesByKey(t.key);

  if (playlistMeta && Array.isArray(playlistTracks)) {
    activePlaylist = playlistMeta;
    // Les titres avant indexInPl peuvent enrichir les précédents si la pile est légère
    const before = playlistTracks.slice(Math.max(0, indexInPl - 2), indexInPl);
    if (prevStack.length < 2 && before.length) {
      before.forEach((b) => { if (!prevStack.some((x) => x.key === b.key)) prevStack.push(b); });
    }
    contextQueue = playlistTracks.slice(indexInPl + 1);
  }

  animateDeckShift('left');
  await startTrackPlayback(t, {
    playlistId: playlistMeta ? playlistMeta.id : '',
    playlistIndex: indexInPl
  });
}

/* ----- extraction couleurs néon (pochette + photo de fond) ----- */
let coverHue = 330, bgHue = 35;
let autoCover = 'hsl(330 100% 60%)', autoBg = 'hsl(35 100% 60%)';
let hasBgPhoto = false;

function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s, l];
}

function getDominantHues(d) {
  const buckets = Array.from({ length: 24 }, () => ({ s: 0, n: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    const [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
    if (s < 0.16 || l < 0.12 || l > 0.94) continue;
    const b = Math.floor(h / 15) % 24;
    buckets[b].s += Math.pow(s, 2) * (1 - Math.abs(l - 0.52));
    buckets[b].n++;
  }
  return buckets.map((b, i) => ({ hue: i * 15 + 7.5, sc: b.s })).sort((a, b) => b.sc - a.sc);
}

function extractCoverColors(d) {
  const ranked = getDominantHues(d);
  if (ranked[0] && ranked[0].sc > 0) {
    coverHue = Math.round(ranked[0].hue);
    autoCover = `hsl(${coverHue} 100% 60%)`;
    if (!hasBgPhoto) {
      const second = ranked.find((r) => r.sc > 0 && Math.min(Math.abs(r.hue - coverHue), 360 - Math.abs(r.hue - coverHue)) > 45);
      bgHue = second ? Math.round(second.hue) : (coverHue + 45) % 360;
      autoBg = `hsl(${bgHue} 100% 60%)`;
    }
    applyColors();
  }
}

function extractBgColors(img) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 36;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 36, 36);
    const d = x.getImageData(0, 0, 36, 36).data;
    const ranked = getDominantHues(d);
    if (ranked[0] && ranked[0].sc > 0) {
      hasBgPhoto = true;
      let h = Math.round(ranked[0].hue);
      const diff = Math.min(Math.abs(h - coverHue), 360 - Math.abs(h - coverHue));
      if (diff < 30) {
        const alt = ranked.find((r) => r.sc > 0 && Math.min(Math.abs(r.hue - coverHue), 360 - Math.abs(r.hue - coverHue)) >= 30);
        if (alt) h = Math.round(alt.hue);
        else h = (coverHue + 45) % 360;
      }
      bgHue = h;
      autoBg = `hsl(${bgHue} 100% 60%)`;
      applyColors();
    }
  } catch {}
}

function applyColors() {
  const r = document.documentElement.style;
  const c1 = S.accentAuto ? autoCover : S.accent1;
  const c2 = S.accentAuto ? autoBg : S.accent2;
  r.setProperty('--c1', c1);
  r.setProperty('--c2', c2);
  r.setProperty('--neon-glow', `color-mix(in srgb, ${c1} 50%, ${c2})`);
  if (typeof pal !== 'undefined') pal.key = '';
}

let coverIsHD = false;
function setCover(url, isHD = false) {
  if (!isHD && coverIsHD && url) return;
  if (isHD && url) coverIsHD = true;
  coverURL = url;
  $('cover').src = url || ''; $('c-cover').src = url || ''; $('np-cover').src = url || '';
  if ($('v-sleeve-img')) $('v-sleeve-img').src = url || '';
  if ($('v-label-img')) $('v-label-img').src = url || '';
  $('bg-cover').style.backgroundImage = url ? `url(${url})` : '';
  if (track && url) track.cover = url;
  if (!url) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 36;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 36, 36);
      extractCoverColors(x.getImageData(0, 0, 36, 36).data);
      if (track && !/^https?:/.test(url)) {
        const sz = Math.min(512, Math.max(img.naturalWidth || 512, 320));
        const t = document.createElement('canvas'); t.width = t.height = sz;
        t.getContext('2d').drawImage(img, 0, 0, sz, sz);
        track.cover = t.toDataURL('image/jpeg', .92);
      }
      renderQueue();
      renderVinylPeeks();
      persistStacks();
    } catch {}
  };
  img.src = url;
}

/* ----- file latérale classique (modes Visualiseur / Paroles) ----- */
function renderQueue() {
  const q = $('queue'); q.innerHTML = '';
  const list = [];
  if (track) list.push({ item: track, kind: 'now', idx: 0 });
  const up = getUpcoming();
  up.slice(0, Math.max(1, Math.floor((S.queueCount - 1) / 2))).forEach((u, i) => list.push({ item: u, kind: 'next', idx: i }));
  const remain = S.queueCount - list.length;
  prevStack.slice(0, Math.max(0, remain)).forEach((p, i) => list.push({ item: p, kind: 'prev', idx: i }));

  list.forEach(({ item, kind, idx }) => {
    const d = document.createElement('div');
    d.className = 'q' + (kind === 'now' ? ' now' : '');
    if (item.cover) d.style.backgroundImage = `url(${item.cover})`;
    else d.style.background = 'linear-gradient(135deg,#333,#111)';
    d.title = `${item.title} — ${item.artist}`;
    if (kind === 'next') d.onclick = () => playFromUpcoming(idx);
    else if (kind === 'prev') d.onclick = () => playFromPrevious(idx);
    q.appendChild(d);
  });
}

/* ----- Mode Vinyle : 2 pochettes précédentes (gauche) & 2 suivantes (droite) qui dépassent ----- */
let lastPeeksSig = '';
function makePeekCard(item, posClass, badgeText, isPriority, onClick) {
  const slot = document.createElement('div');
  slot.className = `peek-slot ${posClass}`;
  slot.title = `${item.title} — ${item.artist}`;

  const visual = document.createElement('div');
  visual.className = 'peek-visual' + (item.cover ? '' : ' no-img');

  const img = document.createElement('img');
  if (item.cover) img.src = item.cover;
  img.alt = item.title;

  const ov = document.createElement('div');
  ov.className = 'peek-overlay';

  const pill = document.createElement('span');
  pill.className = 'peek-pill' + (isPriority ? ' priority' : '');
  pill.textContent = badgeText;

  const playIco = document.createElement('div');
  playIco.className = 'peek-play-ico';
  playIco.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>';

  const meta = document.createElement('div');
  meta.className = 'peek-meta';
  const ti = document.createElement('div'); ti.className = 'peek-title'; ti.textContent = item.title;
  const ar = document.createElement('div'); ar.className = 'peek-artist'; ar.textContent = item.artist;
  meta.append(ti, ar);

  ov.append(pill, playIco, meta);
  visual.append(img, ov);
  slot.appendChild(visual);
  slot.onclick = onClick;
  return slot;
}

function renderVinylPeeks() {
  const left = $('vinyl-prev-stack'), right = $('vinyl-next-stack');
  if (!left || !right) return;

  const up = getUpcoming();
  const sig = [
    S.lang,
    prevStack[1] ? `${prevStack[1].key}|${prevStack[1].cover || ''}` : '',
    prevStack[0] ? `${prevStack[0].key}|${prevStack[0].cover || ''}` : '',
    up[0] ? `${up[0].key}|${up[0].cover || ''}|${up[0]._bucket}` : '',
    up[1] ? `${up[1].key}|${up[1].cover || ''}|${up[1]._bucket}` : ''
  ].join('##');
  if (sig === lastPeeksSig) return;
  lastPeeksSig = sig;

  left.innerHTML = '';
  right.innerHTML = '';

  // Gauche : les 2 précédents (prevStack[1] en bas-gauche qui dépasse, prevStack[0] en haut-gauche)
  if (prevStack[1]) {
    left.appendChild(makePeekCard(prevStack[1], 'peek-outer', `${tr('Précédent')} -2`, false, () => playFromPrevious(1)));
  }
  if (prevStack[0]) {
    left.appendChild(makePeekCard(prevStack[0], 'peek-inner', `${tr('Précédent')} -1`, false, () => playFromPrevious(0)));
  }

  // Droite : les 2 suivants de la file d'attente (up[1] en bas-droite qui dépasse, up[0] en haut-droite)
  if (up[1]) {
    const isPrio = up[1]._bucket === 'priority';
    const label = isPrio ? `⚡ ${tr('Juste après')}` : `${tr('Suivant')} +2`;
    right.appendChild(makePeekCard(up[1], 'peek-outer', label, isPrio, () => playFromUpcoming(1)));
  }
  if (up[0]) {
    const isPrio = up[0]._bucket === 'priority';
    const label = isPrio ? `⚡ ${tr('Juste après')}` : `${tr('Suivant')} +1`;
    right.appendChild(makePeekCard(up[0], 'peek-inner', label, isPrio, () => playFromUpcoming(0)));
  }
}

function updateQueueBadges() {
  const userCount = priorityQueue.length + userQueue.length;
  const totalUp = getUpcoming().length;
  const b = $('lib-badge');
  if (b) {
    b.textContent = userCount > 0 ? String(userCount) : '';
    b.classList.toggle('show', userCount > 0);
  }
  const tp = $('tab-q-count');
  if (tp) tp.textContent = totalUp > 0 ? String(totalUp) : '';
}

/* =================== TIROIR BIBLIOTHÈQUE : FILE D'ATTENTE, PLAYLISTS & RECHERCHE =================== */
let libTab = 'queue';           // 'queue' | 'playlists' | 'search'
let playlistsData = null;       // { userPlaylists, mprisPlaylists, featuredPlaylists }
let openedPlaylist = null;      // { meta, tracks }
let searchQuery = '';
let searchResults = null;
let searchDebounce = null;

function openLibrary(tab) {
  if (tab) setLibTab(tab);
  body.classList.add('library-open');
  body.classList.remove('settings-open');
  renderLibHeader();
  renderLibContent();
}

function closeLibrary() {
  body.classList.remove('library-open');
}

function toggleLibrary(tab) {
  if (body.classList.contains('library-open') && (!tab || tab === libTab)) closeLibrary();
  else openLibrary(tab || libTab);
}

function setLibTab(tab) {
  libTab = tab;
  document.querySelectorAll('.lib-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'playlists' && !playlistsData) loadPlaylistsView(false);
  renderLibContent();
}

function renderLibHeader() {
  const box = $('lib-account');
  if (!box) return;
  box.innerHTML = '';

  if (deezerStatus.connected && deezerStatus.user) {
    const u = deezerStatus.user;
    if (u.picture) {
      const av = document.createElement('img'); av.className = 'lib-avatar'; av.src = u.picture; av.alt = u.name;
      box.appendChild(av);
    }
    const info = document.createElement('div'); info.className = 'lib-user-info';
    const nm = document.createElement('div'); nm.className = 'lib-user-name'; nm.textContent = u.name;
    const sub = document.createElement('div'); sub.className = 'lib-user-sub';
    const modeLbl = deezerStatus.mode === 'deezer-account' ? 'Deezer connecté' : 'Profil public Deezer';
    sub.innerHTML = `<span class="lib-dot"></span><span>${modeLbl}</span>`;
    info.append(nm, sub);
    box.appendChild(info);

    if (deezerStatus.mode === 'deezer-account') {
      const wBtn = document.createElement('button'); wBtn.className = 'lib-btn small'; wBtn.textContent = tr('Fenêtre Deezer');
      wBtn.onclick = () => api.deezer.showWindow();
      box.appendChild(wBtn);
    } else {
      const cBtn = document.createElement('button'); cBtn.className = 'lib-btn primary small'; cBtn.textContent = tr('Connecter Deezer');
      cBtn.onclick = async () => { await api.deezer.connect(); await loadPlaylistsView(true); };
      box.appendChild(cBtn);
    }
    const dBtn = document.createElement('button'); dBtn.className = 'lib-btn small'; dBtn.textContent = tr('Déconnecter');
    dBtn.onclick = async () => {
      try { localStorage.removeItem('mv-dz-public-id'); } catch {}
      await api.deezer.disconnect();
      playlistsData = null; openedPlaylist = null;
      renderLibHeader();
      if (libTab === 'playlists') loadPlaylistsView(true);
    };
    box.appendChild(dBtn);
  } else {
    const info = document.createElement('div'); info.className = 'lib-user-info';
    const nm = document.createElement('div'); nm.className = 'lib-user-name';
    nm.textContent = externalAppName ? `Connecté : ${externalAppName}` : 'Deezer / Lecteur';
    const sub = document.createElement('div'); sub.className = 'lib-user-sub';
    sub.innerHTML = `<span class="lib-dot guest"></span><span>Connecte Deezer pour toutes tes playlists</span>`;
    info.append(nm, sub);

    const cBtn = document.createElement('button'); cBtn.className = 'lib-btn primary small'; cBtn.textContent = tr('Connecter Deezer');
    cBtn.onclick = async () => {
      cBtn.disabled = true; cBtn.textContent = tr('Chargement…');
      const st = await api.deezer.connect();
      deezerStatus = st || deezerStatus;
      renderLibHeader();
      if (deezerStatus.connected) {
        showToast(`🎵 Deezer connecté : ${deezerStatus.user.name}`);
        await loadPlaylistsView(true);
      }
    };

    const idBtn = document.createElement('button'); idBtn.className = 'lib-btn small'; idBtn.textContent = tr('ID profil');
    idBtn.onclick = () => {
      $('lib-id-bar').classList.toggle('hidden');
      if (!$('lib-id-bar').classList.contains('hidden')) $('lib-id-input').focus();
    };

    box.append(info, cBtn, idBtn);
  }
}

async function loadPlaylistsView(force = false) {
  if (playlistsData && !force) { renderLibContent(); return; }
  const root = $('lib-content');
  if (libTab === 'playlists' && root) root.innerHTML = `<div class="lib-empty">${tr('Chargement…')}</div>`;
  playlistsData = await api.deezer.playlists().catch(() => ({ userPlaylists: [], mprisPlaylists: [], featuredPlaylists: [] }));
  if (libTab === 'playlists') renderLibContent();
}

async function openPlaylistDetail(pl) {
  if (pl.source === 'mpris') {
    const ok = await api.deezer.activateMprisPlaylist(pl.id);
    if (ok) showToast(`▶ Playlist "${pl.title}" lancée sur ${pl.creator}`);
    return;
  }
  const root = $('lib-content');
  root.innerHTML = `<div class="lib-empty">${tr('Chargement…')}</div>`;
  const res = await api.deezer.playlistTracks(pl.id).catch(() => ({ playlist: pl, tracks: [] }));
  openedPlaylist = { meta: res.playlist || pl, tracks: res.tracks || [] };
  renderLibContent();
}

function makeTrackRow(item, opts = {}) {
  const row = document.createElement('div');
  row.className = 'track-row' + (opts.isNow ? ' is-now' : '') + (opts.isPriority ? ' is-priority' : '');

  const thumb = document.createElement('div'); thumb.className = 'track-thumb';
  if (item.cover) {
    const im = document.createElement('img'); im.src = item.cover; im.alt = item.title;
    thumb.appendChild(im);
  }
  const ov = document.createElement('div'); ov.className = 'track-thumb-play'; ov.textContent = '▶';
  thumb.appendChild(ov);

  const meta = document.createElement('div'); meta.className = 'track-meta';
  const name = document.createElement('div'); name.className = 'track-name'; name.textContent = item.title;
  const sub = document.createElement('div'); sub.className = 'track-sub';
  const durTxt = item.dur ? ' · ' + fmt(item.dur) : '';
  sub.textContent = (item.artist || '') + durTxt;
  meta.append(name, sub);

  const acts = document.createElement('div'); acts.className = 'track-actions';

  if (opts.allowPlayNext !== false) {
    const bNext = document.createElement('button');
    bNext.className = 't-act'; bNext.type = 'button'; bNext.title = tr('Écouter juste après');
    bNext.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>';
    bNext.onclick = (e) => { e.stopPropagation(); addPlayNext(item); };
    acts.appendChild(bNext);
  }

  if (opts.allowAddQueue !== false) {
    const bQ = document.createElement('button');
    bQ.className = 't-act'; bQ.type = 'button'; bQ.title = tr('Ajouter à la file d\'attente');
    bQ.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
    bQ.onclick = (e) => { e.stopPropagation(); addToQueue(item); };
    acts.appendChild(bQ);
  }

  if (opts.onRemove) {
    const bRm = document.createElement('button');
    bRm.className = 't-act danger'; bRm.type = 'button'; bRm.title = 'Retirer'; bRm.textContent = '✕';
    bRm.onclick = (e) => { e.stopPropagation(); opts.onRemove(); };
    acts.appendChild(bRm);
  }

  row.append(thumb, meta, acts);
  if (opts.onPlay) row.onclick = opts.onPlay;
  return row;
}

function makePlaylistCard(pl) {
  const card = document.createElement('div'); card.className = 'pl-card';
  const cov = document.createElement('div'); cov.className = 'pl-cover' + (pl.isLoved && !pl.picture ? ' loved' : '');
  if (pl.picture) cov.style.backgroundImage = `url(${pl.picture})`;
  else if (pl.isLoved) cov.textContent = '♥';
  if (pl.isPrivate) {
    const tg = document.createElement('span'); tg.className = 'pl-tag'; tg.textContent = tr('Privée'); cov.appendChild(tg);
  } else if (pl.source === 'mpris') {
    const tg = document.createElement('span'); tg.className = 'pl-tag'; tg.textContent = pl.creator; cov.appendChild(tg);
  }
  const inf = document.createElement('div'); inf.className = 'pl-info';
  const ti = document.createElement('div'); ti.className = 'pl-title'; ti.textContent = pl.title;
  const sub = document.createElement('div'); sub.className = 'pl-sub';
  sub.textContent = pl.nbTracks ? `${pl.nbTracks} ${tr('titres')}` : (pl.creator || '');
  inf.append(ti, sub);
  card.append(cov, inf);
  card.onclick = () => openPlaylistDetail(pl);
  return card;
}

function renderLibContent() {
  const root = $('lib-content');
  if (!root) return;
  root.innerHTML = '';

  /* ----- ONGLET 1 : FILE D'ATTENTE ACTUELLE ----- */
  if (libTab === 'queue') {
    if (track) {
      const h = document.createElement('div'); h.className = 'lib-section-head'; h.textContent = tr('En cours de lecture');
      root.appendChild(h);
      root.appendChild(makeTrackRow(track, { isNow: true, allowPlayNext: false, allowAddQueue: false }));
    }

    if (priorityQueue.length) {
      const h = document.createElement('div'); h.className = 'lib-section-head sec-c2';
      h.innerHTML = `<span>⚡ ${tr('À écouter juste après')} (${priorityQueue.length})</span>`;
      const clr = document.createElement('button'); clr.className = 'lib-clear-btn'; clr.textContent = tr('Vider');
      clr.onclick = () => { priorityQueue = []; persistStacks(); renderVinylPeeks(); updateQueueBadges(); renderLibContent(); };
      h.appendChild(clr);
      root.appendChild(h);
      priorityQueue.forEach((item, i) => {
        root.appendChild(makeTrackRow(item, {
          isPriority: true,
          allowPlayNext: false,
          onPlay: () => playFromUpcoming(i),
          onRemove: () => { priorityQueue.splice(i, 1); persistStacks(); renderVinylPeeks(); updateQueueBadges(); renderLibContent(); }
        }));
      });
    }

    if (userQueue.length) {
      const h = document.createElement('div'); h.className = 'lib-section-head';
      h.innerHTML = `<span>${tr('File d\'attente')} (${userQueue.length})</span>`;
      const clr = document.createElement('button'); clr.className = 'lib-clear-btn'; clr.textContent = tr('Vider');
      clr.onclick = () => { userQueue = []; persistStacks(); renderVinylPeeks(); updateQueueBadges(); renderLibContent(); };
      h.appendChild(clr);
      root.appendChild(h);
      userQueue.forEach((item, i) => {
        const globalUpIdx = priorityQueue.length + i;
        root.appendChild(makeTrackRow(item, {
          onPlay: () => playFromUpcoming(globalUpIdx),
          onRemove: () => { userQueue.splice(i, 1); persistStacks(); renderVinylPeeks(); updateQueueBadges(); renderLibContent(); }
        }));
      });
    }

    const ctxLabel = activePlaylist ? `${tr('À suivre')} · ${activePlaylist.title}` : tr('À suivre');
    if (contextQueue.length) {
      const h = document.createElement('div'); h.className = 'lib-section-head sec-muted'; h.textContent = `${ctxLabel} (${contextQueue.length})`;
      root.appendChild(h);
      contextQueue.slice(0, 30).forEach((item, i) => {
        const globalUpIdx = priorityQueue.length + userQueue.length + i;
        root.appendChild(makeTrackRow(item, {
          onPlay: () => playFromUpcoming(globalUpIdx)
        }));
      });
    } else if (!priorityQueue.length && !userQueue.length) {
      const emp = document.createElement('div'); emp.className = 'lib-empty';
      emp.textContent = tr('File d\'attente vide');
      root.appendChild(emp);
    }

    if (prevStack.length) {
      const h = document.createElement('div'); h.className = 'lib-section-head sec-muted';
      h.textContent = `${tr('Précédents')} (${prevStack.length})`;
      root.appendChild(h);
      prevStack.slice(0, 15).forEach((item, i) => {
        root.appendChild(makeTrackRow(item, {
          onPlay: () => playFromPrevious(i)
        }));
      });
    }
    return;
  }

  /* ----- ONGLET 2 : PLAYLISTS ----- */
  if (libTab === 'playlists') {
    if (openedPlaylist) {
      const backBtn = document.createElement('button');
      backBtn.className = 'lib-btn small'; backBtn.textContent = tr('← Retour');
      backBtn.onclick = () => { openedPlaylist = null; renderLibContent(); };
      root.appendChild(backBtn);

      const m = openedPlaylist.meta;
      const head = document.createElement('div'); head.className = 'pl-detail-head';
      const cov = document.createElement('img'); cov.className = 'pl-detail-cover';
      if (m.picture) cov.src = m.picture;
      const dm = document.createElement('div'); dm.className = 'pl-detail-meta';
      const h3 = document.createElement('h3'); h3.textContent = m.title;
      const p = document.createElement('p'); p.textContent = `${openedPlaylist.tracks.length} ${tr('titres')}${m.creator ? ' · ' + m.creator : ''}`;
      const btns = document.createElement('div'); btns.className = 'pl-detail-btns';

      const bAll = document.createElement('button'); bAll.className = 'lib-btn primary small'; bAll.textContent = '▶ ' + tr('Tout lire');
      bAll.onclick = () => { if (openedPlaylist.tracks.length) playTrackDirect(openedPlaylist.tracks[0], m, openedPlaylist.tracks, 0); };
      const bAddAll = document.createElement('button'); bAddAll.className = 'lib-btn small'; bAddAll.textContent = '+ ' + tr('Tout ajouter à la file');
      bAddAll.onclick = () => {
        openedPlaylist.tracks.forEach((t) => userQueue.push({ ...t }));
        persistStacks(); renderVinylPeeks(); updateQueueBadges();
        showToast(`➕ ${openedPlaylist.tracks.length} ${tr('titres')} ajoutés à la file`);
      };
      btns.append(bAll, bAddAll);
      dm.append(h3, p, btns);
      head.append(cov, dm);
      root.appendChild(head);

      openedPlaylist.tracks.forEach((item, i) => {
        root.appendChild(makeTrackRow(item, {
          isNow: track && track.key === item.key,
          onPlay: () => playTrackDirect(item, m, openedPlaylist.tracks, i)
        }));
      });
      return;
    }

    if (!playlistsData) {
      loadPlaylistsView(false);
      return;
    }

    const { userPlaylists = [], mprisPlaylists = [], featuredPlaylists = [] } = playlistsData;

    if (userPlaylists.length) {
      const h = document.createElement('div'); h.className = 'lib-section-head';
      h.innerHTML = `<span>${tr('Mes playlists Deezer')} (${userPlaylists.length})</span>`;
      const ref = document.createElement('button'); ref.className = 'lib-clear-btn'; ref.textContent = tr('Actualiser');
      ref.onclick = () => loadPlaylistsView(true);
      h.appendChild(ref);
      root.appendChild(h);
      const grid = document.createElement('div'); grid.className = 'pl-grid';
      userPlaylists.forEach((pl) => grid.appendChild(makePlaylistCard(pl)));
      root.appendChild(grid);
    }

    if (mprisPlaylists.length) {
      const h = document.createElement('div'); h.className = 'lib-section-head sec-c2';
      h.textContent = `${tr('Playlists du lecteur connecté')} (${mprisPlaylists.length})`;
      root.appendChild(h);
      const grid = document.createElement('div'); grid.className = 'pl-grid';
      mprisPlaylists.forEach((pl) => grid.appendChild(makePlaylistCard(pl)));
      root.appendChild(grid);
    }

    if (featuredPlaylists.length) {
      const h = document.createElement('div'); h.className = 'lib-section-head sec-muted';
      h.innerHTML = `<span>${tr('Playlists populaires')}</span>`;
      if (!userPlaylists.length) {
        const ref = document.createElement('button'); ref.className = 'lib-clear-btn'; ref.textContent = tr('Actualiser');
        ref.onclick = () => loadPlaylistsView(true);
        h.appendChild(ref);
      }
      root.appendChild(h);
      const grid = document.createElement('div'); grid.className = 'pl-grid';
      featuredPlaylists.forEach((pl) => grid.appendChild(makePlaylistCard(pl)));
      root.appendChild(grid);
    }
    return;
  }

  /* ----- ONGLET 3 : RECHERCHE DEEZER ----- */
  if (libTab === 'search') {
    const box = document.createElement('div'); box.className = 'lib-search-box';
    const inp = document.createElement('input');
    inp.type = 'search'; inp.value = searchQuery; inp.placeholder = tr('Rechercher un titre, artiste ou playlist…');
    inp.oninput = () => {
      searchQuery = inp.value;
      clearTimeout(searchDebounce);
      if (!searchQuery.trim()) { searchResults = null; renderSearchResults(); return; }
      searchDebounce = setTimeout(async () => {
        const q = searchQuery.trim();
        searchResults = await api.deezer.search(q).catch(() => ({ tracks: [], playlists: [] }));
        if (libTab === 'search' && searchQuery.trim() === q) renderSearchResults();
      }, 300);
    };
    box.appendChild(inp);
    root.appendChild(box);

    const resBox = document.createElement('div'); resBox.id = 'lib-search-results';
    root.appendChild(resBox);
    renderSearchResults();
    setTimeout(() => inp.focus(), 40);
  }
}

function renderSearchResults() {
  const resBox = $('lib-search-results');
  if (!resBox) return;
  resBox.innerHTML = '';
  if (!searchQuery.trim()) {
    resBox.innerHTML = `<div class="lib-empty">Tape un artiste, un titre ou une playlist Deezer pour l'ajouter à la file d'attente ou l'écouter juste après.</div>`;
    return;
  }
  if (!searchResults) {
    resBox.innerHTML = `<div class="lib-empty">${tr('Chargement…')}</div>`;
    return;
  }
  const { tracks = [], playlists = [] } = searchResults;
  if (!tracks.length && !playlists.length) {
    resBox.innerHTML = `<div class="lib-empty">${tr('Aucun résultat')}</div>`;
    return;
  }
  if (tracks.length) {
    const h = document.createElement('div'); h.className = 'lib-section-head'; h.textContent = tr('Titres');
    resBox.appendChild(h);
    tracks.forEach((item) => {
      resBox.appendChild(makeTrackRow(item, {
        isNow: track && track.key === item.key,
        onPlay: () => playTrackDirect(item)
      }));
    });
  }
  if (playlists.length) {
    const h = document.createElement('div'); h.className = 'lib-section-head sec-c2'; h.textContent = tr('Playlists');
    resBox.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'pl-grid';
    playlists.forEach((pl) => {
      const card = makePlaylistCard(pl);
      card.onclick = () => { libTab = 'playlists'; document.querySelectorAll('.lib-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'playlists')); openPlaylistDetail(pl); };
      grid.appendChild(card);
    });
    resBox.appendChild(grid);
  }
}

/* =================== CLIP OFFICIEL (Apple Music) + PHOTO ARTISTE (Deezer) =================== */
let clipKey = '';
const clipEl = $('bg-clip'), artistEl = $('bg-artist');
clipEl.addEventListener('playing', () => { if (clipEl.getAttribute('src')) { body.classList.add('has-clip'); $('np-badge').textContent = tr('Clip officiel · Apple Music'); } });
clipEl.addEventListener('error', () => { body.classList.remove('has-clip'); $('np-badge').textContent = ''; });
function stopClip() {
  clipKey = ''; clipEl.pause(); clipEl.removeAttribute('src'); clipEl.load();
  artistEl.style.backgroundImage = ''; body.classList.remove('has-clip', 'has-artist'); $('np-badge').textContent = '';
}
async function ensureClip() {
  if (!track || clipKey === track.key) return;
  stopClip();
  const key = clipKey = track.key;
  const v = await api.visuals({ key, title: track.title, artist: track.artist, duration: track.dur });
  if (clipKey !== key || !v) return;
  // Toujours passer la pochette en qualité master HD (Apple Music 2000px ou Deezer 1920px qualité 100)
  if (v.cover) setCover(v.cover, true);
  if (S.bgMode !== 'clip') { clipKey = ''; return; }

  const setBgPhoto = (url, fallback) => {
    if (!url) return;
    const im = new Image();
    im.onload = () => {
      if (clipKey === key) {
        artistEl.style.backgroundImage = `url(${url})`;
        body.classList.add('has-artist');
      }
    };
    im.onerror = () => {
      if (fallback && fallback !== url && clipKey === key) setBgPhoto(fallback, '');
    };
    im.src = url;
  };
  if (v.artist) setBgPhoto(v.artist, v.artistFallback || '');

  // Extraction des néons de la photo de fond via une URL compatible CORS
  const sampleUrl = v.artistSample || v.artistFallback || '';
  if (sampleUrl) {
    const sim = new Image();
    sim.crossOrigin = 'anonymous';
    sim.onload = () => { if (clipKey === key) extractBgColors(sim); };
    sim.src = sampleUrl;
  }

  if (v.clip) { clipEl.src = v.clip; clipEl.play().catch(() => {}); }
}
setInterval(() => {
  if (!clipEl.getAttribute('src')) return;
  if (playing && clipEl.paused) clipEl.play().catch(() => {});
  else if (!playing && !clipEl.paused) clipEl.pause();
}, 1000);

/* =================== PAROLES =================== */
let lineEls = [], words = [], curIdx = -2;
function parseLRC(txt) {
  const out = [];
  for (const raw of txt.split(/\r?\n/)) {
    const tags = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!tags.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const t of tags) out.push({ t: (+t[1] * 60 + +t[2]) * 1000, text });
  }
  return out.sort((a, b) => a.t - b.t);
}
async function loadLyrics(m) {
  const key = m.key;
  setLyrics([], false, tr('Recherche des paroles…'));
  const r = await api.lyrics({ title: m.title, artist: m.artist, album: m.album, duration: m.dur });
  if (!track || track.key !== key) return;
  if (r && r.synced) setLyrics(parseLRC(r.synced), true, '');
  else if (r && r.plain) {
    const txt = r.plain.split(/\r?\n/).map((t) => t.trim()).filter(Boolean);
    const total = m.dur || 180000, w = txt.map((t) => t.length + 14), sum = w.reduce((a, b) => a + b, 0);
    let acc = total * .05;
    setLyrics(txt.map((text, i) => { const o = { t: acc, text }; acc += (total * .88) * w[i] / sum; return o; }), true, tr('Paroles approximatives (non synchronisées)'), true);
  }
  else setLyrics([], false, tr('Paroles introuvables pour ce titre'));
}
function setLyrics(lines, synced, status, approx = false) {
  lyrics = { lines, synced, approx };
  body.classList.toggle('plain', !synced); body.classList.toggle('approx', approx);
  $('lyrics-status').textContent = status;
  $('m-caption').textContent = '';
  const box = $('lyrics'); box.innerHTML = ''; lineEls = []; words = []; curIdx = -2;
  lines.forEach((l) => {
    const d = document.createElement('div'); d.className = 'ln' + (l.text ? '' : ' mute');
    const ws = (l.text || '♪').split(/\s+/).map((w) => { const s = document.createElement('span'); s.className = 'w'; s.textContent = w; d.appendChild(s); return s; });
    box.appendChild(d); lineEls.push(d); words.push(ws);
  });
  box.style.transform = 'translateY(0)';
  if (!synced) lineEls.forEach((e) => { e.style.opacity = .9; e.style.transform = 'scale(1)'; });
}
function updateLyrics() {
  if (!lyrics.synced || !lyrics.lines.length) return;
  const p = pos(), L = lyrics.lines;
  let lo = 0, hi = L.length - 1, idx = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (L[mid].t <= p) { idx = mid; lo = mid + 1; } else hi = mid - 1; }
  if (idx !== curIdx) {
    curIdx = idx;
    lineEls.forEach((e, i) => {
      const d = Math.abs(i - idx);
      e.classList.toggle('active', i === idx);
      e.style.opacity = i === idx ? 1 : Math.max(.08, .5 - d * .12);
      e.style.filter = d > 1 && i !== idx ? `blur(${Math.min(d - 1, 4)}px)` : 'none';
      if (i < idx) words[i].forEach((w) => w.classList.add('on'));
      else if (i !== idx) words[i].forEach((w) => w.classList.remove('on'));
    });
    const el = lineEls[Math.max(idx, 0)];
    if (el) $('lyrics').style.transform = `translateY(${$('lyrics-mask').clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2)}px)`;
    $('m-caption').textContent = idx >= 0 ? L[idx].text : '';
  }
  if (idx >= 0 && !lyrics.approx) {
    const next = L[idx + 1] ? L[idx + 1].t : L[idx].t + 4000;
    const text = L[idx].text || '♪';
    const span = Math.min(next - L[idx].t, text.length * 110 + 700);
    const prog = Math.min(1, Math.max(0, (p - L[idx].t) / span));
    const n = words[idx].length;
    words[idx].forEach((w, i) => {
      const wp = Math.min(1, Math.max(0, prog * n - i));
      w.style.setProperty('--p', wp.toFixed(3));
      w.classList.toggle('on', wp >= 1);
    });
  }
}

/* =================== AUDIO (son système) =================== */
let analyser = null, freq = null, audioOK = false, sampleRate = 48000;
async function initAudio() {
  try {
    let tracks = null;
    if (/Linux/.test(navigator.userAgent)) {
      try {
        await (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop());
        const dev = (await navigator.mediaDevices.enumerateDevices()).find((d) => d.kind === 'audioinput' && /monitor/i.test(d.label));
        if (dev) tracks = (await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: dev.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } })).getAudioTracks();
      } catch (e) { console.warn('monitor Linux indisponible', e); }
    }
    if (!tracks) {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      stream.getVideoTracks().forEach((t) => t.stop());
      tracks = stream.getAudioTracks();
    }
    if (!tracks.length) throw new Error('no audio');
    const ctx = new AudioContext(); sampleRate = ctx.sampleRate;
    const src = ctx.createMediaStreamSource(new MediaStream(tracks));
    analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = .72;
    src.connect(analyser); freq = new Uint8Array(analyser.frequencyBinCount); audioOK = true;
  } catch (e) { audioOK = false; console.warn('Capture audio indisponible, animation simulée', e); }
}

/* =================== VISUALISEUR =================== */
const cv = $('canvas'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, R = 100, CX = 0, CY = 0;
let vals = new Float32Array(256), bass = 0, rot = 0;
function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  const D = Math.min(W, H) * 0.34 * (S.vizSize / 60);
  R = D / 2; CX = W / 2; CY = H * 0.46;
  const cw = $('cover-wrap'); cw.style.width = cw.style.height = D + 'px'; cw.style.top = CY + 'px';
  $('meta').style.top = (CY + R + Math.min(W, H) * 0.2 * (S.vizSize / 60) + 10) + 'px';
}
addEventListener('resize', layout);

function spectrum(n, t) {
  const half = Math.ceil(n / 2);
  if (audioOK) {
    analyser.getByteFrequencyData(freq);
    const binHz = sampleRate / analyser.fftSize;
    for (let i = 0; i < half; i++) {
      const f = 45 * Math.pow(13000 / 45, i / half), b = Math.min(freq.length - 1, Math.round(f / binHz));
      const b2 = Math.min(freq.length - 1, Math.round(45 * Math.pow(13000 / 45, (i + 1) / half) / binHz));
      let m = 0; for (let k = b; k <= Math.max(b, b2); k++) m = Math.max(m, freq[k]);
      let v = Math.pow(m / 255, 1.6) * (1 + i / half * .9) * (S.sens / 100);
      vals[i] = v > vals[i] ? v : vals[i] * .88 + v * .12;
    }
    let bs = 0; for (let k = 1; k < 8; k++) bs += freq[k]; bass = bass * .6 + (bs / 7 / 255) * .4;
  } else {
    for (let i = 0; i < half; i++) vals[i] = playing ? (.25 + .2 * Math.sin(t * 2 + i * .35) + .15 * Math.sin(t * 3.3 + i * .9)) * (S.sens / 100) : 0;
    bass = playing ? .3 + .2 * Math.sin(t * 4) : 0;
  }
}

const TAU = Math.PI * 2, px = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
let pal = { key: '', a: [255, 94, 168], b: [255, 179, 71], cols: [] };
const toRGB = (c) => { px.clearRect(0, 0, 1, 1); px.fillStyle = '#000'; px.fillStyle = c; px.fillRect(0, 0, 1, 1); const d = px.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function palette(n) {
  const cs = getComputedStyle(document.documentElement), c1 = cs.getPropertyValue('--c1').trim(), c2 = cs.getPropertyValue('--c2').trim();
  const key = c1 + '|' + c2 + '|' + n;
  if (pal.key === key) return;
  pal.key = key; pal.a = toRGB(c1); pal.b = toRGB(c2); pal.cols = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, k = t < .5 ? t * 2 : (1 - t) * 2;
    pal.cols.push([pal.a[0] + (pal.b[0] - pal.a[0]) * k, pal.a[1] + (pal.b[1] - pal.a[1]) * k, pal.a[2] + (pal.b[2] - pal.a[2]) * k]);
  }
}
const parts = Array.from({ length: 80 }, () => ({ life: 0, a: 0, r: 0, v: 0, s: 1 }));
let partIdx = 0;

/* ----- mode visualiseur : « Aura » ----- */
function draw(t) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
  const n = S.bars, half = Math.ceil(n / 2); palette(n);
  spectrum(n, t / 1000);
  const glow = S.glow / 100, gap = 22 + bass * 14, maxLen = R * 0.85, A = pal.a, B = pal.b;
  g.save(); g.translate(CX, CY);
  g.globalCompositeOperation = 'lighter';
  const ar = R * (2.2 + bass * 1);
  const grd = g.createRadialGradient(0, 0, R * .7, 0, 0, ar);
  grd.addColorStop(0, rgba(A, Math.min(.5, .26 * glow * (.6 + bass)))); grd.addColorStop(.55, rgba(B, .09 * glow)); grd.addColorStop(1, rgba(B, 0));
  g.fillStyle = grd; g.beginPath(); g.arc(0, 0, ar, 0, TAU); g.fill();
  g.lineWidth = 1.5; g.strokeStyle = rgba(A, .4); g.beginPath(); g.arc(0, 0, R + 10, 0, TAU); g.stroke();
  g.save(); g.rotate(-rot * 1.6); g.setLineDash([1.5, 13]); g.lineCap = 'round'; g.lineWidth = 3; g.strokeStyle = rgba(B, .55);
  g.beginPath(); g.arc(0, 0, R + gap + maxLen + 30, 0, TAU); g.stroke(); g.restore();
  g.save(); g.rotate(-rot * .5);
  const bp = [];
  for (let i = 0; i < 64; i++) { const idx = Math.min(half - 1, Math.floor((i < 32 ? i : 63 - i) / 32 * half)); const a = i / 64 * TAU; const rr = R + 10 + Math.min(1.2, vals[idx]) * 16; bp.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  g.beginPath(); g.moveTo((bp[63][0] + bp[0][0]) / 2, (bp[63][1] + bp[0][1]) / 2);
  for (let i = 0; i < 64; i++) { const p = bp[i], q = bp[(i + 1) % 64]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  g.closePath(); g.fillStyle = rgba(A, .07 * glow + .02); g.fill(); g.lineWidth = 2; g.strokeStyle = rgba(B, .7); g.stroke(); g.restore();
  g.save(); g.rotate(rot); rot += 0.0008 + bass * 0.004; g.lineCap = 'round';
  const bw = Math.max(2, (TAU * (R + gap)) / n * .5), pts = [];
  for (let i = 0; i < n; i++) {
    const idx = i < half ? i : n - 1 - i;
    const a = (i / n) * TAU - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
    const v = Math.min(1.3, vals[idx]), len = 4 + v * maxLen, c = pal.cols[i];
    const x0 = ca * (R + gap), y0 = sa * (R + gap), x1 = ca * (R + gap + len), y1 = sa * (R + gap + len);
    if (S.barStyle === 'bars') {
      if (glow > .05) { g.strokeStyle = rgba(c, .13 * glow); g.lineWidth = bw * 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
      g.strokeStyle = rgba(c, .55 + v * .45); g.lineWidth = bw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    } else if (S.barStyle === 'dots') {
      if (glow > .05) { g.fillStyle = rgba(c, .15 * glow); g.beginPath(); g.arc(x1, y1, 7 + v * 10, 0, TAU); g.fill(); }
      g.fillStyle = rgba(c, .95); g.beginPath(); g.arc(x1, y1, 2 + v * 5, 0, TAU); g.fill();
    } else pts.push([x1, y1]);
    if (v > .55 && bass > .3 && Math.random() < .06) { const p = parts[partIdx++ % parts.length]; p.life = 1; p.a = a + rot; p.r = R + gap + len; p.v = .6 + Math.random() * 1.6; p.s = 1 + Math.random() * 2.2; p.c = c; }
  }
  if (S.barStyle === 'line' && pts.length) {
    g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
    if (glow > .05) { g.strokeStyle = rgba(A, .2 * glow); g.lineWidth = 10; g.stroke(); }
    const gr = g.createLinearGradient(-R, 0, R, 0); gr.addColorStop(0, rgba(A, 1)); gr.addColorStop(.5, rgba(B, 1)); gr.addColorStop(1, rgba(A, 1));
    g.strokeStyle = gr; g.lineWidth = 3; g.stroke();
  }
  g.restore();
  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= .014; p.r += p.v * (1 + bass * 3);
    g.fillStyle = rgba(p.c, Math.max(0, p.life) * .8);
    g.beginPath(); g.arc(Math.cos(p.a) * p.r, Math.sin(p.a) * p.r, p.s, 0, TAU); g.fill();
  }
  g.restore();
  const sc = 1 + bass * 0.06 * (S.sens / 100);
  $('cover-wrap').style.transform = `translate(-50%,-50%) scale(${sc})`;
  $('halo').style.opacity = Math.min(1, (.25 + bass * .8) * glow);
}

/* ----- mode vinyle : pulsation néon sous la platine et bras vibrant ----- */
function drawVinylFx(t) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
  if (audioOK) {
    analyser.getByteFrequencyData(freq);
    let bs = 0; for (let k = 1; k < 8; k++) bs += freq[k];
    bass = bass * .6 + (bs / 7 / 255) * .4;
  } else {
    bass = playing ? .3 + .2 * Math.sin(t * 4 / 1000) : 0;
  }
  const glow = S.glow / 100;
  const vGlow = $('vinyl-platter-glow');
  if (vGlow) {
    const sc = 1 + bass * 0.16 * (S.sens / 100);
    const op = Math.min(1, (.55 + bass * .7) * glow);
    vGlow.style.transform = `translate(-50%, -50%) scale(${sc})`;
    vGlow.style.opacity = op;
  }
  $('halo').style.opacity = Math.min(1, (.35 + bass * .85) * glow);
  const vArm = $('vinyl-arm');
  if (vArm) {
    const jitter = playing ? (Math.sin(t * 0.012) * bass * 1.4).toFixed(2) : '0';
    vArm.style.setProperty('--arm-jitter', `${jitter}deg`);
  }
}

/* ----- mode paroles : spectre discret en bas d'écran ----- */
function drawLyricsFx(t) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
  if (!audioOK && !playing) return;
  const n = 72, half = Math.ceil(n / 2), glow = S.glow / 100; palette(n);
  spectrum(n, t / 1000);
  g.globalCompositeOperation = 'lighter';
  const bw = W / n;
  for (let i = 0; i < n; i++) {
    const idx = Math.min(half - 1, Math.floor(Math.abs(i - (n - 1) / 2)));
    const h = 3 + Math.min(1.3, vals[idx]) * H * .13, c = pal.cols[i];
    g.fillStyle = rgba(c, .16 + .3 * glow); g.fillRect(i * bw + bw * .2, H - h, bw * .6, h);
    g.fillStyle = rgba(c, .5 * glow + .1); g.fillRect(i * bw + bw * .2, H - h, bw * .6, 2);
  }
  $('np-cover-wrap').style.transform = `scale(${1 + bass * .035})`;
  $('halo').style.opacity = Math.min(1, (.25 + bass * .8) * glow);
}

/* =================== BOUCLE PRINCIPALE =================== */
let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden || body.classList.contains('no-media')) return;
  if (t - last < 1000 / S.fps - 1) return; last = t;
  if (S.mode === 'visualizer') draw(t);
  else if (S.mode === 'lyrics') drawLyricsFx(t);
  else if (S.mode === 'vinyl') drawVinylFx(t);
  updateLyrics();
  if (track && track.dur) {
    const p = Math.min(track.dur, Math.max(0, pos() - S.offset));
    $('bar-fill').style.width = (p / track.dur * 100) + '%';
    $('c-time').textContent = fmt(p); $('c-dur').textContent = fmt(track.dur);
  }
}
const fmt = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function tickClock() {
  const d = new Date();
  $('clock').textContent = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: !S.clock24 });
}
setInterval(tickClock, 1000);

/* =================== COMMANDES DE LECTURE UNIFIÉES =================== */
function sendTransport(cmd) {
  if (cmd === 'next') {
    if (priorityQueue.length > 0 || userQueue.length > 0 || activeSource === 'preview' || (activeSource === 'deezer' && getUpcoming().length > 0)) {
      playFromUpcoming(0);
      return;
    }
    if (activeSource === 'deezer') { api.deezer.cmd('next'); return; }
    api.cmd('next');
    return;
  }
  if (cmd === 'prev') {
    if (activeSource === 'preview') {
      if (previewAudio.currentTime > 3) { previewAudio.currentTime = 0; return; }
      if (prevStack.length) { playFromPrevious(0); return; }
    }
    if (activeSource === 'deezer') {
      if (prevStack.length) { playFromPrevious(0); return; }
      api.deezer.cmd('prev');
      return;
    }
    api.cmd('prev');
    return;
  }
  if (cmd === 'toggle') {
    if (activeSource === 'preview') {
      if (previewAudio.paused) previewAudio.play().catch(() => {});
      else previewAudio.pause();
      return;
    }
    if (activeSource === 'deezer') { api.deezer.cmd('toggle'); return; }
    api.cmd('toggle');
    return;
  }
  if (cmd.startsWith('seek:')) {
    const ms = +cmd.slice(5);
    if (activeSource === 'preview') { previewAudio.currentTime = ms / 1000; return; }
    if (activeSource === 'deezer') { api.deezer.cmd(cmd); return; }
    api.cmd(cmd);
  }
}

/* =================== INTERACTIONS =================== */
const toggleSettings = () => { body.classList.toggle('settings-open'); if (body.classList.contains('settings-open')) closeLibrary(); };
const toggleMode = () => {
  const modes = ['visualizer', 'lyrics', 'vinyl'];
  const nextIdx = (modes.indexOf(S.mode) + 1) % modes.length;
  S.mode = modes[nextIdx];
  applySettings();
  buildSettings();
  curIdx = -2;
};

$('b-prev').onclick = () => sendTransport('prev');
$('b-next').onclick = () => sendTransport('next');
$('b-play').onclick = () => sendTransport('toggle');
$('b-lib').onclick = () => toggleLibrary();
$('b-mode').onclick = toggleMode;
$('b-fs').onclick = () => api.fullscreen();
$('b-set').onclick = toggleSettings;
$('v-open-lib').onclick = () => openLibrary('queue');
$('lib-close').onclick = closeLibrary;

document.querySelectorAll('.lib-tab').forEach((btn) => {
  btn.onclick = () => setLibTab(btn.dataset.tab);
});

$('lib-id-submit').onclick = async () => {
  const val = $('lib-id-input').value.trim();
  if (!val) return;
  const res = await api.deezer.connectId(val);
  if (res && res.ok) {
    deezerStatus = res.status;
    $('lib-id-bar').classList.add('hidden');
    $('lib-id-input').value = '';
    try { localStorage.setItem('mv-dz-public-id', deezerStatus.user.id); } catch {}
    renderLibHeader();
    showToast(`🎵 Profil Deezer chargé : ${deezerStatus.user.name}`);
    setLibTab('playlists');
    await loadPlaylistsView(true);
  } else {
    showToast((res && res.error) || 'Profil Deezer introuvable');
  }
};
$('lib-id-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('lib-id-submit').click(); });

$('bar').onclick = (e) => {
  if (!track || !track.dur) return;
  const r = $('bar').getBoundingClientRect();
  sendTransport('seek:' + Math.round((e.clientX - r.left) / r.width * track.dur));
};

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') {
    if (e.key === 'Escape') { e.target.blur(); closeLibrary(); }
    return;
  }
  if (e.key === 'Escape') { closeLibrary(); body.classList.remove('settings-open'); }
  else if (e.key === 'F11') { e.preventDefault(); api.fullscreen(); }
  else if (e.key.toLowerCase() === 'm') toggleMode();
  else if (e.key.toLowerCase() === 'q') toggleLibrary('queue');
  else if (e.key.toLowerCase() === 'p') toggleLibrary('playlists');
  else if (e.key.toLowerCase() === 's') toggleSettings();
  else if (e.key === ' ') { e.preventDefault(); sendTransport('toggle'); }
  else if (e.key === 'ArrowRight') sendTransport('next');
  else if (e.key === 'ArrowLeft') sendTransport('prev');
});

let idleT;
function wake() {
  body.classList.remove('idle');
  clearTimeout(idleT);
  if (S.autoHide) {
    idleT = setTimeout(() => {
      if (!body.classList.contains('settings-open') && !body.classList.contains('library-open')) {
        body.classList.add('idle');
      }
    }, 3000);
  }
}
addEventListener('mousemove', wake);
addEventListener('mousedown', wake);

/* =================== ASSISTANT DE DÉMARRAGE =================== */
function openWizard() { body.classList.add('wizard-open'); wizStep(1); }
function closeWizard() { body.classList.remove('wizard-open'); applySettings(); buildSettings(); wake(); }
function wizStep(n) {
  const box = $('wz-box'); box.innerHTML = '';
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; box.appendChild(e); return e; };
  if (n === 1) {
    const lg = h('div', 'wz-actions'); lg.style.marginBottom = '18px';
    [['fr', 'Français'], ['en', 'English']].forEach(([k, name]) => { const b = document.createElement('button'); b.className = 'wz-btn' + (S.lang === k ? '' : ' ghost'); b.style.padding = '6px 20px'; b.textContent = name; b.onclick = () => { S.lang = k; applyStatic(); applySettings(); buildSettings(); wizStep(1); }; lg.appendChild(b); });
    h('h1', '', tr('Que veux-tu afficher ?'));
    h('div', 'sub', tr('Choisis ton mode. Tu pourras en changer à tout moment avec la touche M.'));
    const cards = h('div', 'wz-cards');
    [['visualizer', '🎵', 'Visualiseur circulaire', 'Pochette ronde qui tourne, barres audio réactives au son, halo lumineux.'],
     ['lyrics', '🎤', 'Paroles + clip', 'Paroles synchronisées en grand, mot par mot, avec un clip ou une image en fond.'],
     ['vinyl', '💿', 'Vinyle & file d\'attente', 'Disque vinyle 33 tours réaliste, platine animée et pochettes de la file d\'attente sur les côtés.']].forEach(([k, ic, t, d]) => {
      const c = document.createElement('div'); c.className = 'wz-card' + (S.mode === k ? ' sel' : '');
      c.innerHTML = `<div class="ic">${ic}</div><h3>${tr(t)}</h3><p>${tr(d)}</p>`;
      c.onclick = () => { S.mode = k; if (k === 'lyrics' && S.bgMode === 'cover') S.bgMode = 'clip'; wizStep(2); };
      cards.appendChild(c);
    });
    const a = h('div', 'wz-actions'); const sk = document.createElement('button'); sk.className = 'wz-btn ghost'; sk.textContent = tr('Passer (garder mes réglages)'); sk.onclick = closeWizard; a.appendChild(sk);
  } else {
    h('h1', '', tr('Personnalise les fonctions'));
    h('div', 'sub', tr('Active ou désactive ce que tu veux. Tout reste modifiable dans les réglages (touche S).'));
    const grid = h('div', 'wz-grid');
    const items = [['halo', 'Halo lumineux des bords'], ['clock', 'Horloge'], ['queue', 'Pochettes sur le côté'], ['controls', 'Barre de contrôle'], ['autoHide', 'Masquer l\'interface au repos'], ['accentAuto', 'Couleurs auto (pochette)']]
      .concat(S.mode === 'visualizer' ? [['cover', 'Pochette ronde'], ['spin', 'Pochette qui tourne'], ['vizCaption', 'Ligne de paroles sous le titre']] : [['wordFill', 'Remplissage mot par mot']]);
    items.forEach(([k, label]) => {
      const r = document.createElement('div'); r.className = 'row'; r.innerHTML = `<label>${tr(label)}</label>`;
      const i = document.createElement('input'); i.type = 'checkbox'; i.className = 'sw'; i.checked = !!S[k]; i.onchange = () => { S[k] = i.checked; };
      r.appendChild(i); grid.appendChild(r);
    });
    const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<label>' + tr('Fond') + '</label>';
    const sel = document.createElement('select');
    for (const [k, t] of Object.entries({ clip: 'Clip officiel / photo artiste (auto)', cover: 'Pochette floutée', aurora: 'Aurore animée', custom: 'Mon fichier (vidéo / image)…', black: 'Noir' })) { const o = document.createElement('option'); o.value = k; o.textContent = tr(t); sel.appendChild(o); }
    sel.value = S.bgMode;
    sel.onchange = async () => { S.bgMode = sel.value; if (sel.value === 'custom') { const p = await api.pickFile(); if (p) S.bgFile = p; else { S.bgMode = 'cover'; sel.value = 'cover'; } } };
    r.appendChild(sel); grid.appendChild(r);
    const a = h('div', 'wz-actions');
    const back = document.createElement('button'); back.className = 'wz-btn ghost'; back.textContent = tr('← Retour'); back.onclick = () => wizStep(1);
    const go = document.createElement('button'); go.className = 'wz-btn'; go.textContent = tr('Commencer'); go.onclick = closeWizard;
    a.append(back, go);
    const ask = h('label', 'wz-ask'); const c = document.createElement('input'); c.type = 'checkbox'; c.className = 'sw'; c.checked = !S.askAtStart; c.onchange = () => { S.askAtStart = !c.checked; };
    ask.append(c, document.createTextNode(tr('Ne plus me demander au démarrage')));
  }
}

/* =================== TEXTURE (grain de film, statique = gratuit pour le GPU) =================== */
(() => {
  const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); $('bg-grain').style.backgroundImage = `url(${c.toDataURL()})`;
})();

/* =================== DÉMARRAGE =================== */
try {
  const upgradeSaved = (arr) => arr.map((t) => (t && t.cover ? { ...t, cover: t.cover.replace(/\/\d+x\d+-\d+-\d+-\d+-\d+\.jpg$/i, '/1920x1920-000000-100-0-0.jpg') } : t));
  const savedPrev = JSON.parse(localStorage.getItem('mv-prev-stack') || localStorage.getItem('mv-history') || '[]');
  if (Array.isArray(savedPrev) && savedPrev.length) prevStack = upgradeSaved(savedPrev);
  const savedPrio = JSON.parse(localStorage.getItem('mv-priority-q') || '[]');
  if (Array.isArray(savedPrio)) priorityQueue = upgradeSaved(savedPrio);
  const savedUser = JSON.parse(localStorage.getItem('mv-user-q') || '[]');
  if (Array.isArray(savedUser)) userQueue = upgradeSaved(savedUser);
} catch {}

body.classList.add('no-media');
applyStatic(); buildSettings(); applySettings(); updateQueueBadges(); wake();
if (S.askAtStart) openWizard();
initAudio();

// Récupère l'état Deezer (auto-reconnexion session persistante ou ID public sauvegardé)
(async () => {
  deezerStatus = await api.deezer.status().catch(() => deezerStatus);
  if (!deezerStatus.connected) {
    const savedId = localStorage.getItem('mv-dz-public-id');
    if (savedId) {
      const res = await api.deezer.connectId(savedId).catch(() => null);
      if (res && res.ok) deezerStatus = res.status;
    }
  }
  renderLibHeader();
  updateSourceTag();
})();

requestAnimationFrame(frame);
