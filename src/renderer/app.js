import { createControls } from "./controls.js";
import { createMenuPanel } from "./menuPanel.js";
import { createNowPlayingPoller } from "./nowPlayingPoller.js";
import { clearPixelatedCover, drawPixelatedCover } from "./coverPixelate.js";
import { setupSpotifyConnect } from "./spotifyConnect.js";

const dom = {
  albumCanvas: document.getElementById("albumCanvas"),
  connectButton: document.getElementById("connectBtn"),
  connectScreen: document.getElementById("connectScreen"),
  connectStatus: document.getElementById("connectStatus"),
  menuBtn: document.getElementById("menuBtn"),
  menuCloseBtn: document.getElementById("menuCloseBtn"),
  menuOverlay: document.getElementById("menuOverlay"),
  menuStatus: document.getElementById("menuStatus"),
  menuUserAvatar: document.getElementById("menuUserAvatar"),
  menuUserName: document.getElementById("menuUserName"),
  pinBtn: document.getElementById("pinBtn"),
  minimizeBtn: document.getElementById("minimizeBtn"),
  nextBtn: document.getElementById("nextBtn"),
  logoutBtn: document.getElementById("logoutBtn"),
  likedSongsBtn: document.getElementById("likedSongsBtn"),
  playPauseBtn: document.getElementById("playPauseBtn"),
  playlistOptions: document.getElementById("playlistOptions"),
  playlistToggleBtn: document.getElementById("playlistToggleBtn"),
  playerScreen: document.getElementById("playerScreen"),
  playerStatus: document.getElementById("playerStatus"),
  prevBtn: document.getElementById("prevBtn"),
  quitBtn: document.getElementById("quitBtn"),
  searchButton: document.getElementById("trackSearchBtn"),
  searchInput: document.getElementById("trackSearchInput"),
  searchResults: document.getElementById("searchResults"),
  songArtist: document.getElementById("songArtist"),
  songName: document.getElementById("songName"),
};

const marqueeState = {
  artistName: "",
  songName: "Not Playing",
  trackUri: null,
};

function setScreen(screenName) {
  const isPlayer = screenName === "PLAYER";
  dom.connectScreen.classList.toggle("active", screenName === "CONNECT");
  dom.playerScreen.classList.toggle("active", isPlayer);
  dom.menuBtn.disabled = !isPlayer;
  if (!isPlayer) {
    dom.menuOverlay.classList.add("hidden");
  }
}

function getTrackInner(element) {
  return element?.querySelector(".track-text-inner") || null;
}

function applyMarquee(container, text) {
  const inner = getTrackInner(container);
  if (!container || !inner) return;

  inner.classList.remove("is-marquee");
  inner.style.removeProperty("--marquee-distance");
  inner.style.removeProperty("--marquee-duration");
  inner.textContent = text;

  if (!text) {
    return;
  }

  const overflowDistance = Math.max(0, Math.ceil(inner.scrollWidth - container.clientWidth));
  if (overflowDistance <= 0) {
    return;
  }

  const speedPxPerSecond = 20;
  const holdSeconds = 2.0;
  const travelSeconds = overflowDistance / speedPxPerSecond;
  const totalDuration = Math.max(6, holdSeconds + travelSeconds + holdSeconds);

  inner.style.setProperty("--marquee-distance", `${overflowDistance}px`);
  inner.style.setProperty("--marquee-duration", `${totalDuration}s`);
  inner.classList.add("is-marquee");
}

function refreshTrackMarquee() {
  applyMarquee(dom.songName, marqueeState.songName);
  applyMarquee(dom.songArtist, marqueeState.artistName);
}

function setTrackInfo({ songName, artistName, trackUri = null }, options = {}) {
  const nextSongName = songName || "Not Playing";
  const nextArtistName = artistName || "";
  const nextTrackUri = trackUri || null;
  const shouldForce = Boolean(options.force);

  const hasChanged =
    shouldForce ||
    marqueeState.songName !== nextSongName ||
    marqueeState.artistName !== nextArtistName ||
    marqueeState.trackUri !== nextTrackUri;

  if (!hasChanged) {
    return false;
  }

  marqueeState.songName = nextSongName;
  marqueeState.artistName = nextArtistName;
  marqueeState.trackUri = nextTrackUri;
  refreshTrackMarquee();
  return true;
}

function setPlayerStatus(message) {
  dom.playerStatus.textContent = message || "";
}

async function bootstrap() {
  let controlBusy = false;
  let pinBusy = false;
  let isPinned = false;

  const poller = createNowPlayingPoller({
    intervalMs: 2000,
    onPoll: refreshNowPlaying,
  });

  const menuPanel = createMenuPanel({
    elements: {
      logoutButton: dom.logoutBtn,
      menuOverlay: dom.menuOverlay,
      menuStatus: dom.menuStatus,
      menuUserAvatar: dom.menuUserAvatar,
      menuUserName: dom.menuUserName,
      likedSongsButton: dom.likedSongsBtn,
      playlistOptions: dom.playlistOptions,
      playlistToggleBtn: dom.playlistToggleBtn,
      searchButton: dom.searchButton,
      searchInput: dom.searchInput,
      searchResults: dom.searchResults,
    },
    actions: {
      fetchPlaylists: () => window.spotifyWidget.browse.getPlaylists(),
      onPlayLikedSongs: () => window.spotifyWidget.browse.playLikedSongs(),
      onPlayPlaylist: (uri) => window.spotifyWidget.browse.playPlaylist(uri),
      onPlayTrack: (uri) => window.spotifyWidget.browse.playTrack(uri),
      onPlaybackAction: async () => {
        await poller.refreshNow();
      },
      onLogout: async () => {
        await window.spotifyWidget.auth.logout();
        poller.stop();
        clearPixelatedCover(dom.albumCanvas);
        setTrackInfo({ songName: "Not Playing", artistName: "" });
        setPlayerStatus("");
        dom.connectStatus.textContent = "Disconnected.";
        menuPanel.setUser(null);
        setScreen("CONNECT");
      },
      searchTracks: (query) => window.spotifyWidget.browse.searchTracks(query),
    },
  });

  const controls = createControls({
    elements: {
      menuBtn: dom.menuBtn,
      menuCloseBtn: dom.menuCloseBtn,
      pinBtn: dom.pinBtn,
      minimizeBtn: dom.minimizeBtn,
      nextBtn: dom.nextBtn,
      playPauseBtn: dom.playPauseBtn,
      prevBtn: dom.prevBtn,
      quitBtn: dom.quitBtn,
    },
    actions: {
      onMenuClose: () => menuPanel.close(),
      onMenuToggle: () => menuPanel.toggle(),
      onTogglePin: async () => {
        if (pinBusy) return;
        pinBusy = true;
        try {
          isPinned = await window.spotifyWidget.windowApi.toggleAlwaysOnTop();
          controls.setPinned(isPinned);
        } catch (error) {
          setPlayerStatus(error?.message || "Could not toggle pin.");
        } finally {
          pinBusy = false;
        }
      },
      onMinimize: () => window.spotifyWidget.windowApi.minimize(),
      onNext: () => runControlAction(window.spotifyWidget.player.next),
      onPrev: () => runControlAction(window.spotifyWidget.player.prev),
      onQuit: async () => {
        try {
          await window.spotifyWidget.player.pause();
        } catch {
          // Quit should still proceed even if pause fails (no active device/not connected).
        } finally {
          await window.spotifyWidget.windowApi.quit();
        }
      },
      onTogglePlay: () => runControlAction(window.spotifyWidget.player.toggle),
    },
  });

  setupSpotifyConnect({
    connectButton: dom.connectButton,
    onConnected: async (session) => {
      setScreen("PLAYER");
      menuPanel.setUser(session?.profile || null);
      await poller.refreshNow();
      poller.start();
      dom.connectStatus.textContent = "";
    },
    statusElement: dom.connectStatus,
  });

  async function runControlAction(action) {
    if (controlBusy) return;
    controlBusy = true;
    controls.setBusy(true);
    setPlayerStatus("");

    try {
      await action();
      await poller.refreshNow();
    } catch (error) {
      setPlayerStatus(error?.message || "Playback action failed.");
    } finally {
      controlBusy = false;
      controls.setBusy(false);
    }
  }

  async function refreshNowPlaying() {
    try {
      const nowPlaying = await window.spotifyWidget.player.getNowPlaying();

      if (!nowPlaying?.hasActiveDevice) {
        controls.setPlaying(false);
        setTrackInfo({ songName: "Not Playing", artistName: "", trackUri: null });
        clearPixelatedCover(dom.albumCanvas);
        setPlayerStatus("Open Spotify on an active device.");
        return;
      }

      controls.setPlaying(nowPlaying.isPlaying);
      const previousTrackUri = marqueeState.trackUri;
      const trackChanged = setTrackInfo(nowPlaying);
      const hasTrackUriChange =
        Boolean(nowPlaying.trackUri) &&
        Boolean(previousTrackUri) &&
        nowPlaying.trackUri !== previousTrackUri;

      if (hasTrackUriChange && !isPinned) {
        try {
          await window.spotifyWidget.windowApi.trackChangeAttention();
        } catch {
          // Attention signal failures should not block the player refresh path.
        }
      }

      if (trackChanged) {
        await drawPixelatedCover(dom.albumCanvas, nowPlaying.coverUrl);
      }
      setPlayerStatus("");
    } catch (error) {
      setPlayerStatus(error?.message || "Could not refresh now playing.");
    }
  }

  clearPixelatedCover(dom.albumCanvas);
  setScreen("CONNECT");
  controls.setPinned(false);
  controls.setPlaying(false);
  menuPanel.setUser(null);
  setTrackInfo({ songName: "Not Playing", artistName: "", trackUri: null }, { force: true });
  window.addEventListener("resize", refreshTrackMarquee);

  try {
    isPinned = await window.spotifyWidget.windowApi.getAlwaysOnTop();
    controls.setPinned(isPinned);
  } catch {
    isPinned = false;
    controls.setPinned(false);
  }

  try {
    const session = await window.spotifyWidget.auth.getSession();
    if (session?.connected) {
      setScreen("PLAYER");
      menuPanel.setUser(session.profile || null);
      await poller.refreshNow();
      poller.start();
      return;
    }
  } catch (error) {
    dom.connectStatus.textContent = error?.message || "Session check failed.";
  }

  setScreen("CONNECT");
}

bootstrap().catch((error) => {
  dom.connectStatus.textContent = error?.message || "Startup failed.";
});
