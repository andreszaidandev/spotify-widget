function createMenuItem(label, subtitle, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "menu-item";
  button.title = subtitle ? `${label} - ${subtitle}` : label;

  const title = document.createElement("span");
  title.className = "menu-item-title";
  title.textContent = label;

  button.appendChild(title);

  if (subtitle) {
    const sub = document.createElement("span");
    sub.className = "menu-item-sub";
    sub.textContent = subtitle;
    button.appendChild(sub);
  }

  button.addEventListener("click", onClick);
  return button;
}

function normalizeLabel(value, fallback) {
  const normalized = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return normalized || fallback;
}

function clearContainer(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

export function createMenuPanel({ elements, actions }) {
  const {
    likedSongsButton,
    logoutButton,
    menuOverlay,
    menuStatus,
    menuUserAvatar,
    menuUserName,
    playlistOptions,
    playlistToggleBtn,
    searchButton,
    searchInput,
    searchResults,
  } = elements;

  let isOpen = false;
  let loadingPlaylists = false;
  let loadingSearch = false;
  let loggingOut = false;
  let startingLikedSongs = false;
  let selectingPlaylist = false;
  let isPlaylistDropdownOpen = false;

  function setStatus(message) {
    menuStatus.textContent = message || "";
  }

  function setPlaylistDropdownOpen(isOpenValue) {
    isPlaylistDropdownOpen = isOpenValue;
    playlistOptions.classList.toggle("hidden", !isOpenValue);
  }

  function renderPlaylists(playlists) {
    clearContainer(playlistOptions);

    if (!playlists.length) {
      const empty = document.createElement("p");
      empty.className = "menu-empty";
      empty.textContent = "No playlists available.";
      playlistOptions.appendChild(empty);
      playlistToggleBtn.disabled = true;
      playlistToggleBtn.textContent = "No playlists available";
      return;
    }

    playlistToggleBtn.disabled = false;
    playlistToggleBtn.textContent = "Select playlist";

    playlists.forEach((playlist) => {
      const playlistName = normalizeLabel(playlist.name, "Untitled playlist");
      const item = createMenuItem(
        playlistName,
        `${playlist.trackCount} tracks`,
        async () => {
          if (selectingPlaylist) return;
          selectingPlaylist = true;
          setStatus("Starting playlist...");

          try {
            await actions.onPlayPlaylist(playlist.uri);
            setPlaylistDropdownOpen(false);
            close();
            await actions.onPlaybackAction?.();
          } catch (error) {
            setStatus(error?.message || "Could not play playlist.");
          } finally {
            selectingPlaylist = false;
          }
        }
      );
      playlistOptions.appendChild(item);
    });
  }

  function renderTracks(tracks) {
    clearContainer(searchResults);

    if (!tracks.length) {
      const empty = document.createElement("p");
      empty.className = "menu-empty";
      empty.textContent = "No matching tracks.";
      searchResults.appendChild(empty);
      return;
    }

    tracks.forEach((track) => {
      const trackName = normalizeLabel(track.name, "Unknown track");
      const artistName = normalizeLabel(track.artistName, "Unknown artist");
      const item = createMenuItem(trackName, artistName, async () => {
        try {
          await actions.onPlayTrack(track.uri);
          close();
          await actions.onPlaybackAction?.();
        } catch (error) {
          setStatus(error?.message || "Could not play track.");
        }
      });
      searchResults.appendChild(item);
    });
  }

  async function loadPlaylists() {
    if (loadingPlaylists) return;
    loadingPlaylists = true;

    try {
      const playlists = await actions.fetchPlaylists();
      renderPlaylists(playlists);
    } catch (error) {
      setStatus(error?.message || "Could not load playlists.");
    } finally {
      loadingPlaylists = false;
    }
  }

  async function searchTracks() {
    if (loadingSearch) return;
    const query = searchInput.value.trim();
    if (!query) {
      clearContainer(searchResults);
      setStatus("Type a song name to search.");
      return;
    }

    loadingSearch = true;
    setStatus("Searching...");

    try {
      const tracks = await actions.searchTracks(query);
      renderTracks(tracks);
      setStatus("");
    } catch (error) {
      setStatus(error?.message || "Search failed.");
    } finally {
      loadingSearch = false;
    }
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    menuOverlay.classList.remove("hidden");
    setPlaylistDropdownOpen(false);
    setStatus("Loading menu...");
    Promise.all([loadPlaylists()]).finally(() => {
      if (isOpen && !loadingPlaylists && !loadingSearch) {
        setStatus("");
      }
    });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    menuOverlay.classList.add("hidden");
    setPlaylistDropdownOpen(false);
    setStatus("");
  }

  function toggle() {
    if (isOpen) {
      close();
      return;
    }
    open();
  }

  function setUser(profile) {
    const displayName = profile?.displayName || profile?.id || "Connected";
    const imageUrl = profile?.imageUrl || "";

    menuUserName.textContent = profile ? displayName : "Not connected";
    if (imageUrl) {
      menuUserAvatar.src = imageUrl;
      menuUserAvatar.classList.remove("is-empty");
    } else {
      menuUserAvatar.removeAttribute("src");
      menuUserAvatar.classList.add("is-empty");
    }
  }

  searchButton?.addEventListener("click", () => {
    searchTracks();
  });

  searchInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      searchTracks();
    }
  });

  playlistToggleBtn?.addEventListener("click", () => {
    if (playlistToggleBtn.disabled) return;
    setPlaylistDropdownOpen(!isPlaylistDropdownOpen);
  });

  likedSongsButton?.addEventListener("click", async () => {
    if (startingLikedSongs) return;
    startingLikedSongs = true;
    likedSongsButton.disabled = true;
    setStatus("Starting liked songs...");

    try {
      await actions.onPlayLikedSongs?.();
      close();
      await actions.onPlaybackAction?.();
    } catch (error) {
      setStatus(error?.message || "Could not play liked songs.");
    } finally {
      startingLikedSongs = false;
      likedSongsButton.disabled = false;
    }
  });

  logoutButton?.addEventListener("click", async () => {
    if (loggingOut) return;
    loggingOut = true;
    logoutButton.disabled = true;
    setStatus("Disconnecting...");

    try {
      await actions.onLogout?.();
      close();
      setStatus("");
    } catch (error) {
      setStatus(error?.message || "Could not log out.");
    } finally {
      loggingOut = false;
      logoutButton.disabled = false;
    }
  });

  return {
    close,
    open,
    setUser,
    toggle,
  };
}
