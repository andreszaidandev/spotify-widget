const { contextBridge, ipcRenderer } = require("electron");

async function invoke(channel, ...args) {
  const response = await ipcRenderer.invoke(channel, ...args);
  if (!response?.ok) {
    const error = new Error(response?.error?.message || "IPC request failed.");
    error.code = response?.error?.code || "IPC_ERROR";
    throw error;
  }
  return response.data;
}

contextBridge.exposeInMainWorld("spotifyWidget", {
  auth: {
    connect: () => invoke("auth:connect"),
    getSession: () => invoke("auth:get-session"),
    logout: () => invoke("auth:logout"),
  },
  browse: {
    getLikedSongs: () => invoke("browse:get-liked-songs"),
    getPlaylists: () => invoke("browse:get-playlists"),
    getRecentlyPlayed: () => invoke("browse:get-recently-played"),
    playLikedSongs: () => invoke("browse:play-liked-songs"),
    playPlaylist: (uri) => invoke("browse:play-playlist", uri),
    playTrack: (uri) => invoke("browse:play-track", uri),
    searchTracks: (query) => invoke("browse:search-tracks", query),
  },
  player: {
    getNowPlaying: () => invoke("player:get-now-playing"),
    next: () => invoke("player:next"),
    pause: () => invoke("player:pause"),
    prev: () => invoke("player:prev"),
    toggle: () => invoke("player:toggle"),
  },
  windowApi: {
    getAlwaysOnTop: () => invoke("window:get-always-on-top"),
    minimize: () => invoke("window:minimize"),
    quit: () => invoke("window:quit"),
    trackChangeAttention: () => invoke("window:track-change-attention"),
    toggleAlwaysOnTop: () => invoke("window:toggle-always-on-top"),
  },
});
