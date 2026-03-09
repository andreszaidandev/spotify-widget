export function setupSpotifyConnect({ connectButton, statusElement, onConnected }) {
  let connecting = false;

  const setStatus = (message) => {
    statusElement.textContent = message || "";
  };

  connectButton?.addEventListener("click", async () => {
    if (connecting) return;

    connecting = true;
    connectButton.disabled = true;
    setStatus("Opening Spotify login...");

    try {
      const session = await window.spotifyWidget.auth.connect();
      setStatus("Connected.");
      await onConnected?.(session);
    } catch (error) {
      setStatus(error?.message || "Connection failed.");
    } finally {
      connecting = false;
      connectButton.disabled = false;
    }
  });

  return {
    setStatus,
  };
}
