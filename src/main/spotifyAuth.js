const crypto = require("node:crypto");
const http = require("node:http");
const { URL } = require("node:url");
const { shell } = require("electron");

const SPOTIFY_ACCOUNTS_BASE = "https://accounts.spotify.com";
const SPOTIFY_API_BASE = "https://api.spotify.com/v1";

const AUTH_SCOPES = [
  "user-read-playback-state",
  "user-read-currently-playing",
  "user-read-recently-played",
  "user-library-read",
  "user-modify-playback-state",
  "playlist-read-private",
  "playlist-read-collaborative",
  "user-read-private",
];

function createAuthError(message, code = "AUTH_ERROR") {
  const error = new Error(message);
  error.code = code;
  return error;
}

function randomBase64Url(size = 32) {
  return crypto.randomBytes(size).toString("base64url");
}

function createCodeChallenge(verifier) {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

function createExpiresAt(expiresInSeconds) {
  return Date.now() + Number(expiresInSeconds || 0) * 1000;
}

async function requestSpotifyToken(params) {
  const response = await fetch(`${SPOTIFY_ACCOUNTS_BASE}/api/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params).toString(),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload?.error_description ||
      payload?.error ||
      `Spotify token request failed (${response.status}).`;
    throw createAuthError(message, "TOKEN_REQUEST_FAILED");
  }

  return payload;
}

function waitForAuthorizationCode({ redirectUri, expectedState, timeoutMs }) {
  const redirectUrl = new URL(redirectUri);
  const port = Number(redirectUrl.port);

  if (!port) {
    throw createAuthError(
      "Redirect URI must include an explicit port.",
      "BAD_REDIRECT_URI"
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let server;

    const finish = (handler) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (server) {
        server.close(() => handler());
      } else {
        handler();
      }
    };

    const timer = setTimeout(() => {
      finish(() => reject(createAuthError("Spotify login timed out.", "TIMEOUT")));
    }, timeoutMs);

    server = http.createServer((req, res) => {
      const requestUrl = new URL(req.url, redirectUri);

      if (requestUrl.pathname !== redirectUrl.pathname) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }

      const error = requestUrl.searchParams.get("error");
      const code = requestUrl.searchParams.get("code");
      const state = requestUrl.searchParams.get("state");

      if (error) {
        res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<h3>Spotify connection failed. You can close this window.</h3>");
        finish(() =>
          reject(createAuthError(`Spotify authorization failed: ${error}`, "AUTH_DENIED"))
        );
        return;
      }

      if (state !== expectedState) {
        res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<h3>State mismatch. You can close this window.</h3>");
        finish(() =>
          reject(createAuthError("OAuth state verification failed.", "STATE_MISMATCH"))
        );
        return;
      }

      if (!code) {
        res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<h3>Missing code. You can close this window.</h3>");
        finish(() => reject(createAuthError("Authorization code missing.", "MISSING_CODE")));
        return;
      }

      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end("<h3>Spotify connected. You can close this window.</h3>");
      finish(() => resolve(code));
    });

    server.on("error", (error) => {
      finish(() =>
        reject(
          createAuthError(
            `Could not start OAuth callback server: ${error.message}`,
            "CALLBACK_SERVER_ERROR"
          )
        )
      );
    });

    server.listen(port, redirectUrl.hostname);
  });
}

function normalizeTokens(payload, existingTokens) {
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token || existingTokens?.refreshToken || null,
    tokenType: payload.token_type || "Bearer",
    scope: payload.scope || existingTokens?.scope || "",
    expiresAt: createExpiresAt(payload.expires_in),
  };
}

function createSpotifyAuth({ clientId, redirectUri, tokenStore }) {
  let tokens = null;
  let profile = null;
  let connectPromise = null;

  async function clearSession() {
    tokens = null;
    profile = null;
    await tokenStore.clearTokens();
  }

  async function persistTokens(payload) {
    tokens = normalizeTokens(payload, tokens);
    await tokenStore.saveTokens(tokens);
  }

  async function refreshAccessToken() {
    if (!tokens?.refreshToken) {
      throw createAuthError(
        "Spotify session missing refresh token. Connect again.",
        "NO_REFRESH_TOKEN"
      );
    }

    const payload = await requestSpotifyToken({
      client_id: clientId,
      grant_type: "refresh_token",
      refresh_token: tokens.refreshToken,
    });

    await persistTokens(payload);
    return tokens.accessToken;
  }

  async function ensureAccessToken() {
    if (!tokens) {
      throw createAuthError("Connect Spotify first.", "NOT_CONNECTED");
    }

    const expiresSoon = !tokens.expiresAt || Date.now() > tokens.expiresAt - 60_000;
    if (!expiresSoon && tokens.accessToken) {
      return tokens.accessToken;
    }

    return refreshAccessToken();
  }

  async function fetchProfile() {
    const accessToken = await ensureAccessToken();
    const response = await fetch(`${SPOTIFY_API_BASE}/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        payload?.error?.message ||
        payload?.error ||
        `Failed to load Spotify profile (${response.status}).`;
      throw createAuthError(message, "PROFILE_FAILED");
    }

    return {
      id: payload?.id || "",
      displayName: payload?.display_name || "",
      imageUrl: payload?.images?.[0]?.url || null,
    };
  }

  async function fetchProfileSafe() {
    try {
      return await fetchProfile();
    } catch {
      return null;
    }
  }

  async function getSession() {
    if (!tokens) {
      return { connected: false, profile: null };
    }

    try {
      await ensureAccessToken();
      if (!profile) {
        profile = await fetchProfileSafe();
      }
      return { connected: true, profile };
    } catch {
      await clearSession();
      return { connected: false, profile: null };
    }
  }

  async function restoreSession() {
    tokens = await tokenStore.loadTokens();
    if (!tokens) {
      return { connected: false, profile: null };
    }
    return getSession();
  }

  async function performConnect() {
    const state = randomBase64Url(16);
    const codeVerifier = randomBase64Url(64);
    const codeChallenge = createCodeChallenge(codeVerifier);

    const authorizeUrl = new URL(`${SPOTIFY_ACCOUNTS_BASE}/authorize`);
    authorizeUrl.searchParams.set("response_type", "code");
    authorizeUrl.searchParams.set("client_id", clientId);
    authorizeUrl.searchParams.set("redirect_uri", redirectUri);
    authorizeUrl.searchParams.set("scope", AUTH_SCOPES.join(" "));
    authorizeUrl.searchParams.set("state", state);
    authorizeUrl.searchParams.set("code_challenge_method", "S256");
    authorizeUrl.searchParams.set("code_challenge", codeChallenge);

    const codePromise = waitForAuthorizationCode({
      redirectUri,
      expectedState: state,
      timeoutMs: 180_000,
    });

    await shell.openExternal(authorizeUrl.toString());
    const code = await codePromise;

    const payload = await requestSpotifyToken({
      client_id: clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });

    await persistTokens(payload);
    profile = await fetchProfileSafe();
    return { connected: true, profile };
  }

  async function connect() {
    if (connectPromise) {
      return connectPromise;
    }

    connectPromise = performConnect().finally(() => {
      connectPromise = null;
    });

    return connectPromise;
  }

  async function logout() {
    await clearSession();
    return { connected: false, profile: null };
  }

  return {
    clearSession,
    connect,
    ensureAccessToken,
    getSession,
    logout,
    refreshAccessToken,
    restoreSession,
  };
}

module.exports = {
  createSpotifyAuth,
};
