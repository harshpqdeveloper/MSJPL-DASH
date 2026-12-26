import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { excelFolderPlugin } from "./vite-excel-plugin.js";
import { analyticsApiPlugin } from "./vite-analytics-plugin.js";
import { authApiPlugin } from "./vite-auth-plugin.js";
import { inventoryReportPlugin } from "./vite-inventory-plugin.js";
import { accStoreReportPlugin } from "./vite-acc-store-plugin.js";
import { parentWiseReportPlugin } from "./vite-parent-wise-plugin.js";

// base: "./" lets the built app be served from any folder/path.
// host: true exposes the dev & preview servers on the local network (0.0.0.0).
export default defineConfig(({ mode }) => {
  // Vite only exposes VITE_-prefixed vars to client code by default; the analytics API
  // plugin runs as plain Node dev-server middleware and needs the *real* env vars
  // (DATABASE_URL, ANALYTICS_ADMIN_PASSWORD, ANALYTICS_SESSION_SECRET) from .env, so pull
  // them into process.env here — mirrors how those vars reach the Vercel functions in prod.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));

  return {
    plugins: [react(), excelFolderPlugin(), analyticsApiPlugin(), authApiPlugin(), inventoryReportPlugin(), accStoreReportPlugin(), parentWiseReportPlugin()],
    base: "./",
    // excel/ and ACC STORE REPORT/ are read directly by their plugins on each request, not via
    // HMR, so they don't need to be watched. Watching them is actively harmful: Excel drops
    // short-lived temp files there while saving (e.g. a random-named lock file with no
    // extension), and an EBUSY error on one of those crashes the whole dev server's file watcher.
    server: { host: true, port: 5173, watch: { ignored: ["**/excel/**", "**/ACC STORE REPORT/**"] } },
    preview: { host: true, port: 8080 },
  };
});
