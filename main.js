const path = require("node:path");
const { app, BrowserWindow } = require("electron");
const dotenv = require("dotenv");

const { createTokenStore } = require("./src/main/tokenStore");
const { createSpotifyAuth } = require("./src/main/spotifyAuth");
const { createSpotifyApi } = require("./src/main/spotifyApi");
const { registerWindowControls } = require("./src/main/windowControls");
const { registerIpcHandlers } = require("./src/main/ipcHandlers");

dotenv.config({ path: path.join(__dirname, ".env") });

function validateEnv() {
  const required = ["SPOTIFY_CLIENT_ID", "SPOTIFY_REDIRECT_URI"];
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 180,
    height: 240,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    frame: false,
    transparent: false,
    roundedCorners: false,
    thickFrame: false,
    hasShadow: false,
    backgroundColor: "#06345f",
    icon: path.join(__dirname, "assets", "spotify.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.removeMenu();
  win.loadFile(path.join(__dirname, "index.html"));

  return win;
}

async function buildApp() {
  validateEnv();

  const tokenStore = createTokenStore({ app });
  const auth = createSpotifyAuth({
    clientId: process.env.SPOTIFY_CLIENT_ID,
    redirectUri: process.env.SPOTIFY_REDIRECT_URI,
    tokenStore,
  });
  const spotifyApi = createSpotifyApi({ auth });

  try {
    await auth.restoreSession();
  } catch (error) {
    console.error("Failed to restore Spotify session:", error.message);
  }

  const win = createWindow();
  registerWindowControls(() => win);
  registerIpcHandlers({ auth, spotifyApi });
}

app.whenReady().then(buildApp).catch((error) => {
  console.error(error);
  app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    buildApp().catch((error) => {
      console.error(error);
      app.quit();
    });
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
