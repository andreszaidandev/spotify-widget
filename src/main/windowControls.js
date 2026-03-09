const { app, ipcMain } = require("electron");

const WINDOW_CHANNELS = {
  MINIMIZE: "window:minimize",
  QUIT: "window:quit",
  TRACK_CHANGE_ATTENTION: "window:track-change-attention",
  GET_ALWAYS_ON_TOP: "window:get-always-on-top",
  TOGGLE_ALWAYS_ON_TOP: "window:toggle-always-on-top",
};

const ATTENTION_DURATION_MS = 5000;
const ATTENTION_COOLDOWN_MS = 5000;

function withWindow(getWindow, callback) {
  const win = getWindow();
  if (win && !win.isDestroyed()) {
    callback(win);
  }
}

function withWindowValue(getWindow, callback, fallbackValue = null) {
  const win = getWindow();
  if (win && !win.isDestroyed()) {
    return callback(win);
  }
  return fallbackValue;
}

function registerWindowControls(getWindow) {
  let restoreTimerId = null;
  let lastAttentionAt = 0;
  let pinnedState = withWindowValue(getWindow, (win) => win.isAlwaysOnTop(), false);

  function clearRestoreTimer() {
    if (!restoreTimerId) return;
    clearTimeout(restoreTimerId);
    restoreTimerId = null;
  }

  function scheduleAttentionRestore(win) {
    clearRestoreTimer();
    restoreTimerId = setTimeout(() => {
      restoreTimerId = null;
      if (!win || win.isDestroyed()) {
        return;
      }

      win.setAlwaysOnTop(pinnedState);
      if (win.isFocused()) {
        win.blur();
      }
    }, ATTENTION_DURATION_MS);
  }

  function bringToFrontTemporarily(win) {
    if (!win || win.isDestroyed() || win.isMinimized()) {
      return false;
    }

    const now = Date.now();
    if (now - lastAttentionAt < ATTENTION_COOLDOWN_MS) {
      return false;
    }
    lastAttentionAt = now;

    win.setAlwaysOnTop(true, "screen-saver");
    win.showInactive();
    win.moveTop();
    if (win.isFocused()) {
      win.blur();
    }

    scheduleAttentionRestore(win);
    return true;
  }

  ipcMain.removeHandler(WINDOW_CHANNELS.MINIMIZE);
  ipcMain.removeHandler(WINDOW_CHANNELS.QUIT);
  ipcMain.removeHandler(WINDOW_CHANNELS.TRACK_CHANGE_ATTENTION);
  ipcMain.removeHandler(WINDOW_CHANNELS.GET_ALWAYS_ON_TOP);
  ipcMain.removeHandler(WINDOW_CHANNELS.TOGGLE_ALWAYS_ON_TOP);

  ipcMain.handle(WINDOW_CHANNELS.MINIMIZE, async () => {
    withWindow(getWindow, (win) => win.minimize());
    return { ok: true, data: true };
  });

  ipcMain.handle(WINDOW_CHANNELS.QUIT, async () => {
    withWindow(getWindow, () => {
      app.quit();
    });
    return { ok: true, data: true };
  });

  ipcMain.handle(WINDOW_CHANNELS.TRACK_CHANGE_ATTENTION, async () => {
    const win = getWindow();
    const didShow = bringToFrontTemporarily(win);
    return { ok: true, data: didShow };
  });

  ipcMain.handle(WINDOW_CHANNELS.GET_ALWAYS_ON_TOP, async () => {
    return { ok: true, data: pinnedState };
  });

  ipcMain.handle(WINDOW_CHANNELS.TOGGLE_ALWAYS_ON_TOP, async () => {
    const isPinned = withWindowValue(
      getWindow,
      (win) => {
        clearRestoreTimer();
        pinnedState = !pinnedState;
        win.setAlwaysOnTop(pinnedState);
        return pinnedState;
      },
      pinnedState
    );
    return { ok: true, data: isPinned };
  });
}

module.exports = {
  registerWindowControls,
  WINDOW_CHANNELS,
};
