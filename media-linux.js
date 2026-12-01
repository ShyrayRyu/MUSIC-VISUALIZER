// Linux (Ubuntu...) : MPRIS via `playerctl` (sudo apt install playerctl)
const { execFile } = require('child_process');
const fs = require('fs');

module.exports = function (onMsg) {
  const FMT = ['{{status}}', '{{title}}', '{{artist}}', '{{album}}', '{{mpris:length}}', '{{position}}', '{{mpris:artUrl}}', '{{playerName}}'].join('\t');
  let stopped = false, busy = false, lastKey = '', lastArt = '', wasActive = null, warned = false;

  const run = (args) => new Promise((res) =>
    execFile('playerctl', args, { timeout: 3000 }, (err, out) => {
      if (err && err.code === 'ENOENT' && !warned) { warned = true; console.error('playerctl introuvable : sudo apt install playerctl'); onMsg({ type: 'error', code: 'playerctl-missing' }); }
      res(err ? null : out.trim());
    }));

  const runBin = (bin, args) => new Promise((res) =>
    execFile(bin, args, { timeout: 3000 }, (err, out) => res(err ? null : out.trim())));

  async function getPlaylists() {
    const listOut = await run(['-l']);
    if (!listOut) return [];
    const players = listOut.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const results = [];
    for (const pl of players) {
      const dest = `org.mpris.MediaPlayer2.${pl}`;
      const raw = await runBin('gdbus', [
        'call', '--session', '--dest', dest, '--object-path', '/org/mpris/MediaPlayer2',
        '--method', 'org.mpris.MediaPlayer2.Playlists.GetPlaylists', '0', '100', 'Alphabetical', 'false'
      ]);
      if (!raw) continue;
      // Format gdbus : ([(objectpath '/...', 'Nom', 'icon'), ...],)
      const re = /\(objectpath\s+'([^']+)',\s*'((?:\\'|[^'])*)',\s*'((?:\\'|[^'])*)'\)/g;
      let m;
      while ((m = re.exec(raw)) !== null) {
        results.push({
          id: `${pl}::${m[1]}`,
          player: pl,
          path: m[1],
          title: m[2].replace(/\\'/g, "'"),
          picture: m[3].replace(/\\'/g, "'"),
          creator: pl.split('.')[0],
          nbTracks: 0,
          source: 'mpris'
        });
      }
    }
    return results;
  }

  async function activatePlaylist(compositeId) {
    const idx = String(compositeId || '').indexOf('::');
    if (idx < 0) return false;
    const pl = compositeId.slice(0, idx);
    const objPath = compositeId.slice(idx + 2);
    const res = await runBin('gdbus', [
      'call', '--session', '--dest', `org.mpris.MediaPlayer2.${pl}`,
      '--object-path', '/org/mpris/MediaPlayer2',
      '--method', 'org.mpris.MediaPlayer2.Playlists.ActivatePlaylist', objPath
    ]);
    return res !== null;
  }

  async function loadArt(url) {
    try {
      if (!url) return null;
      if (url.startsWith('file://')) return fs.readFileSync(decodeURIComponent(new URL(url).pathname)).toString('base64');
      const r = await fetch(url);
      return Buffer.from(await r.arrayBuffer()).toString('base64');
    } catch { return null; }
  }

  async function poll() {
    if (busy || stopped) return;
    busy = true;
    try {
      const out = await run(['metadata', '--format', FMT]);
      const [status, title, artist, album, len, position, art, app] = (out || '').split('\t');
      if (!out || !title) {
        if (wasActive !== false) { onMsg({ type: 'state', active: false }); wasActive = false; }
      } else {
        wasActive = true;
        const key = `${title}|${artist}`;
        onMsg({ type: 'state', active: true, title, artist, album, playing: status === 'Playing',
          pos: Math.round((+position || 0) / 1000), dur: Math.round((+len || 0) / 1000), app, key });
        if (key !== lastKey || art !== lastArt) {
          const data = await loadArt(art);
          lastKey = key;
          if (data) { lastArt = art; onMsg({ type: 'cover', key, data }); } else lastArt = '';
        }
      }
    } finally { busy = false; }
  }
  const timer = setInterval(poll, 500);

  return {
    send: (c) => {
      let m;
      if (c === 'toggle') run(['play-pause']);
      else if (c === 'play') run(['play']);
      else if (c === 'pause') run(['pause']);
      else if (c === 'next') run(['next']);
      else if (c === 'prev') run(['previous']);
      else if ((m = /^seek:(\d+)$/.exec(c))) run(['position', String(+m[1] / 1000)]);
    },
    getPlaylists,
    activatePlaylist,
    stop: () => { stopped = true; clearInterval(timer); }
  };
};
