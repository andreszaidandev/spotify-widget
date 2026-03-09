const fs = require("node:fs/promises");
const path = require("node:path");

function createTokenStore({ app }) {
  const tokenPath = path.join(app.getPath("userData"), "spotify_tokens.json");

  async function loadTokens() {
    try {
      const raw = await fs.readFile(tokenPath, "utf8");
      const parsed = JSON.parse(raw);

      if (!parsed?.accessToken && !parsed?.refreshToken) {
        return null;
      }

      return parsed;
    } catch (error) {
      if (error.code === "ENOENT") {
        return null;
      }
      throw error;
    }
  }

  async function saveTokens(tokens) {
    await fs.mkdir(path.dirname(tokenPath), { recursive: true });
    await fs.writeFile(tokenPath, JSON.stringify(tokens, null, 2), "utf8");
  }

  async function clearTokens() {
    try {
      await fs.unlink(tokenPath);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  return {
    clearTokens,
    loadTokens,
    saveTokens,
    tokenPath,
  };
}

module.exports = {
  createTokenStore,
};
