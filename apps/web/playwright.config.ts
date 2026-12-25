import { defineConfig } from "@playwright/test";

const PORT = 3210;

/** End-to-end tests against a production build with an in-memory database and the local fake AI provider: no key or network needed. */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  workers: 2,
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/en`,
    timeout: 180_000,
    env: { PROOFLY_E2E_FIXTURE_AI: "1", DATABASE_URL: "", GEMINI_API_KEY: "" },
  },
});
