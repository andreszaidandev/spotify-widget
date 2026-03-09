const { ipcMain } = require("electron");

const IPC_CHANNELS = {
  AUTH_CONNECT: "auth:connect",
  AUTH_GET_SESSION: "auth:get-session",
  AUTH_LOGOUT: "auth:logout",
  BROWSE_GET_PLAYLISTS: "browse:get-playlists",
  BROWSE_GET_LIKED_SONGS: "browse:get-liked-songs",
  BROWSE_GET_RECENTLY_PLAYED: "browse:get-recently-played",
  BROWSE_PLAY_LIKED_SONGS: "browse:play-liked-songs",
  BROWSE_PLAY_PLAYLIST: "browse:play-playlist",
  BROWSE_PLAY_TRACK: "browse:play-track",
  BROWSE_SEARCH_TRACKS: "browse:search-tracks",
  PLAYER_GET_NOW_PLAYING: "player:get-now-playing",
  PLAYER_NEXT: "player:next",
  PLAYER_PAUSE: "player:pause",
  PLAYER_PREV: "player:prev",
  PLAYER_TOGGLE: "player:toggle",
};

function toEnvelope(handler) {
  return async (_event, ...args) => {
    try {
      const data = await handler(...args);
      return { ok: true, data };
    } catch (error) {
      return {
        ok: false,
        error: {
          code: error?.code || "UNKNOWN_ERROR",
          message: error?.message || "Unexpected error.",
        },
      };
    }
  };
}

function register(channel, handler) {
  ipcMain.removeHandler(channel);
  ipcMain.handle(channel, toEnvelope(handler));
}

function registerIpcHandlers({ auth, spotifyApi }) {
  register(IPC_CHANNELS.AUTH_GET_SESSION, () => auth.getSession());
  register(IPC_CHANNELS.AUTH_CONNECT, () => auth.connect());
  register(IPC_CHANNELS.AUTH_LOGOUT, () => auth.logout());

  register(IPC_CHANNELS.PLAYER_GET_NOW_PLAYING, () => spotifyApi.getNowPlaying());
  register(IPC_CHANNELS.PLAYER_TOGGLE, () => spotifyApi.togglePlayback());
  register(IPC_CHANNELS.PLAYER_PAUSE, () => spotifyApi.pausePlayback());
  register(IPC_CHANNELS.PLAYER_NEXT, () => spotifyApi.nextTrack());
  register(IPC_CHANNELS.PLAYER_PREV, () => spotifyApi.previousTrack());

  register(IPC_CHANNELS.BROWSE_GET_PLAYLISTS, () => spotifyApi.getPlaylists());
  register(IPC_CHANNELS.BROWSE_GET_LIKED_SONGS, () =>
    spotifyApi.getLikedSongsSummary()
  );
  register(IPC_CHANNELS.BROWSE_GET_RECENTLY_PLAYED, () =>
    spotifyApi.getRecentlyPlayed()
  );
  register(IPC_CHANNELS.BROWSE_PLAY_LIKED_SONGS, () => spotifyApi.playLikedSongs());
  register(IPC_CHANNELS.BROWSE_SEARCH_TRACKS, (query) =>
    spotifyApi.searchTracks(query)
  );
  register(IPC_CHANNELS.BROWSE_PLAY_PLAYLIST, (uri) => spotifyApi.playPlaylist(uri));
  register(IPC_CHANNELS.BROWSE_PLAY_TRACK, (uri) => spotifyApi.playTrack(uri));
}

module.exports = {
  IPC_CHANNELS,
  registerIpcHandlers,
};
