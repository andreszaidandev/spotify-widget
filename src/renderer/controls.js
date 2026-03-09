function addPressFeedback(button) {
  if (!button) return;

  const clearDownState = () => button.classList.remove("is-down");

  button.addEventListener("pointerdown", () => button.classList.add("is-down"));
  button.addEventListener("pointerup", clearDownState);
  button.addEventListener("pointerleave", clearDownState);
  button.addEventListener("blur", clearDownState);
}

export function createControls({ elements, actions }) {
  const {
    menuBtn,
    menuCloseBtn,
    pinBtn,
    minimizeBtn,
    nextBtn,
    playPauseBtn,
    prevBtn,
    quitBtn,
  } = elements;

  [menuBtn, menuCloseBtn, pinBtn, minimizeBtn, nextBtn, playPauseBtn, prevBtn, quitBtn].forEach(
    addPressFeedback
  );

  pinBtn?.addEventListener("click", () => {
    actions.onTogglePin?.();
  });

  minimizeBtn?.addEventListener("click", () => {
    actions.onMinimize?.();
  });

  quitBtn?.addEventListener("click", () => {
    actions.onQuit?.();
  });

  menuBtn?.addEventListener("click", () => {
    actions.onMenuToggle?.();
  });

  menuCloseBtn?.addEventListener("click", () => {
    actions.onMenuClose?.();
  });

  prevBtn?.addEventListener("click", () => {
    actions.onPrev?.();
  });

  playPauseBtn?.addEventListener("click", () => {
    actions.onTogglePlay?.();
  });

  nextBtn?.addEventListener("click", () => {
    actions.onNext?.();
  });

  return {
    setBusy(isBusy) {
      [prevBtn, playPauseBtn, nextBtn, menuBtn].forEach((button) => {
        if (button) button.disabled = Boolean(isBusy);
      });
    },
    setPinned(isPinned) {
      if (!pinBtn) return;
      const pinned = Boolean(isPinned);
      pinBtn.classList.toggle("is-pinned", pinned);
      pinBtn.setAttribute("aria-label", pinned ? "Unpin window from top" : "Pin window on top");
    },
    setPlaying(isPlaying) {
      if (!playPauseBtn) return;
      playPauseBtn.classList.toggle("is-playing", Boolean(isPlaying));
      playPauseBtn.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
    },
  };
}
