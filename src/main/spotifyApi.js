const SPOTIFY_API_BASE = "https://api.spotify.com/v1";

function createApiError(message, status, code = "SPOTIFY_API_ERROR") {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function mapErrorCode(status, message) {
  const lowered = (message || "").toLowerCase();
  if (status === 401) return "AUTH_REQUIRED";
  if (status === 404 && lowered.includes("active device")) return "NO_ACTIVE_DEVICE";
  if (status === 403 && lowered.includes("restriction")) return "PLAYBACK_RESTRICTED";
  return "SPOTIFY_API_ERROR";
}

async function parseResponseBody(response) {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function findAlbumImage(item) {
  if (!item?.album?.images?.length) return null;
  return item.album.images[item.album.images.length - 1]?.url || item.album.images[0]?.url;
}

function normalizePlayback(state) {
  if (!state || !state.item) {
    return {
      hasActiveDevice: false,
      isPlaying: false,
      songName: "Not Playing",
      artistName: "",
      coverUrl: null,
    };
  }

  return {
    hasActiveDevice: true,
    isPlaying: Boolean(state.is_playing),
    songName: state.item.name || "Unknown Song",
    artistName: (state.item.artists || []).map((artist) => artist.name).join(", "),
    coverUrl: findAlbumImage(state.item),
    trackUri: state.item.uri || null,
  };
}

function createSpotifyApi({ auth }) {
  async function spotifyRequest({
    path,
    method = "GET",
    query = null,
    body,
    retryOnAuth = true,
  }) {
    const accessToken = await auth.ensureAccessToken();
    const url = new URL(`${SPOTIFY_API_BASE}${path}`);

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const headers = {
      Authorization: `Bearer ${accessToken}`,
    };

    const requestInit = { method, headers };

    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      requestInit.body = JSON.stringify(body);
    }

    const response = await fetch(url, requestInit);

    if (response.status === 401 && retryOnAuth) {
      await auth.refreshAccessToken();
      return spotifyRequest({ path, method, query, body, retryOnAuth: false });
    }

    if (response.status === 204) {
      return null;
    }

    const payload = await parseResponseBody(response);
    if (!response.ok) {
      const message =
        payload?.error?.message ||
        payload?.error_description ||
        payload?.message ||
        `Spotify request failed (${response.status}).`;
      throw createApiError(message, response.status, mapErrorCode(response.status, message));
    }

    return payload;
  }

  async function requirePlaybackState() {
    const playback = await spotifyRequest({ path: "/me/player" });
    if (!playback) {
      throw createApiError("No active Spotify device found.", 404, "NO_ACTIVE_DEVICE");
    }
    return playback;
  }

  async function getNowPlaying() {
    const playback = await spotifyRequest({ path: "/me/player" });
    return normalizePlayback(playback);
  }

  async function togglePlayback() {
    const playback = await requirePlaybackState();
    if (playback.is_playing) {
      await spotifyRequest({ path: "/me/player/pause", method: "PUT" });
      return { isPlaying: false };
    }

    await spotifyRequest({ path: "/me/player/play", method: "PUT" });
    return { isPlaying: true };
  }

  async function pausePlayback() {
    await requirePlaybackState();
    await spotifyRequest({ path: "/me/player/pause", method: "PUT" });
    return { isPlaying: false };
  }

  async function nextTrack() {
    await requirePlaybackState();
    await spotifyRequest({ path: "/me/player/next", method: "POST" });
    return true;
  }

  async function previousTrack() {
    await requirePlaybackState();
    await spotifyRequest({ path: "/me/player/previous", method: "POST" });
    return true;
  }

  async function getPlaylists() {
    const payload = await spotifyRequest({
      path: "/me/playlists",
      query: { limit: 50 },
    });

    return (payload?.items || []).map((playlist) => ({
      id: playlist.id,
      name: playlist.name,
      uri: playlist.uri,
      trackCount: playlist.tracks?.total || 0,
    }));
  }

  async function getRecentlyPlayed() {
    const payload = await spotifyRequest({
      path: "/me/player/recently-played",
      query: { limit: 8 },
    });

    return (payload?.items || []).map((entry) => {
      const track = entry?.track || {};
      return {
        id: track.id || entry?.played_at || Math.random().toString(36).slice(2),
        name: track.name || "Unknown Track",
        uri: track.uri || null,
        artistName: (track.artists || []).map((artist) => artist.name).join(", "),
        coverUrl: findAlbumImage(track),
        playedAt: entry?.played_at || null,
      };
    });
  }

  async function getLikedSongsSummary() {
    const payload = await spotifyRequest({
      path: "/me/tracks",
      query: { limit: 1 },
    });

    return {
      id: "liked-songs",
      isLikedSongs: true,
      name: "Liked Songs",
      artistName: `${payload?.total ?? 0} saved`,
      uri: "liked-songs",
    };
  }

  async function searchTracks(query) {
    const normalized = String(query || "").trim();
    if (!normalized) {
      return [];
    }

    const payload = await spotifyRequest({
      path: "/search",
      query: {
        q: normalized,
        type: "track",
        limit: 10,
      },
    });

    return (payload?.tracks?.items || []).map((track) => ({
      id: track.id,
      name: track.name,
      uri: track.uri,
      artistName: (track.artists || []).map((artist) => artist.name).join(", "),
      coverUrl: findAlbumImage(track),
    }));
  }

  async function playPlaylist(uri) {
    if (!uri) {
      throw createApiError("Playlist URI is required.", 400, "INVALID_INPUT");
    }

    await requirePlaybackState();
    await spotifyRequest({
      path: "/me/player/play",
      method: "PUT",
      body: { context_uri: uri },
    });
    return true;
  }

  async function playTrack(uri) {
    if (!uri) {
      throw createApiError("Track URI is required.", 400, "INVALID_INPUT");
    }

    await requirePlaybackState();
    await spotifyRequest({
      path: "/me/player/play",
      method: "PUT",
      body: { uris: [uri] },
    });
    return true;
  }

  async function playLikedSongs() {
    const payload = await spotifyRequest({
      path: "/me/tracks",
      query: { limit: 50 },
    });

    const uris = (payload?.items || [])
      .map((item) => item?.track?.uri)
      .filter(Boolean);

    if (!uris.length) {
      throw createApiError("No liked songs found.", 404, "NO_LIKED_SONGS");
    }

    await requirePlaybackState();
    await spotifyRequest({
      path: "/me/player/play",
      method: "PUT",
      body: { uris },
    });
    return true;
  }

  return {
    getNowPlaying,
    getLikedSongsSummary,
    getPlaylists,
    getRecentlyPlayed,
    nextTrack,
    pausePlayback,
    playPlaylist,
    playTrack,
    playLikedSongs,
    previousTrack,
    searchTracks,
    togglePlayback,
  };
}

module.exports = {
  createSpotifyApi,
};
