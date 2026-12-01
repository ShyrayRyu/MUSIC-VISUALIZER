const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  onMedia: (cb) => ipcRenderer.on('media', (_e, m) => cb(m)),
  onDeezerStatus: (cb) => ipcRenderer.on('deezer-status', (_e, s) => cb(s)),
  onDeezerEngine: (cb) => ipcRenderer.on('deezer-engine', (_e, s) => cb(s)),
  cmd: (c) => ipcRenderer.send('cmd', c),
  lyrics: (q) => ipcRenderer.invoke('lyrics', q),
  fullscreen: () => ipcRenderer.send('fullscreen'),
  onTop: (v) => ipcRenderer.send('ontop', v),
  visuals: (q) => ipcRenderer.invoke('visuals', q),
  pickFile: () => ipcRenderer.invoke('pickFile'),
  deezer: {
    status: () => ipcRenderer.invoke('deezer:status'),
    connect: () => ipcRenderer.invoke('deezer:connect'),
    connectId: (input) => ipcRenderer.invoke('deezer:connectId', input),
    disconnect: () => ipcRenderer.invoke('deezer:disconnect'),
    showWindow: () => ipcRenderer.invoke('deezer:showWindow'),
    playlists: () => ipcRenderer.invoke('deezer:playlists'),
    playlistTracks: (id) => ipcRenderer.invoke('deezer:playlistTracks', id),
    search: (q) => ipcRenderer.invoke('deezer:search', q),
    hydrateQueue: (info) => ipcRenderer.invoke('deezer:hydrateQueue', info),
    trackPreview: (q) => ipcRenderer.invoke('deezer:trackPreview', q),
    playTrack: (q) => ipcRenderer.invoke('deezer:playTrack', q),
    queueAction: (action, track) => ipcRenderer.invoke('deezer:queueAction', { action, track }),
    cmd: (c) => ipcRenderer.invoke('deezer:cmd', c),
    activateMprisPlaylist: (id) => ipcRenderer.invoke('mpris:activatePlaylist', id)
  }
});
