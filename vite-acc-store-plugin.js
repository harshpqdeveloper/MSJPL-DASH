// Vite plugin: the ACC STORE REPORT data service — reads the daily Stock Ledger, Material Receipt
// and Consumption Excel reports from the project's "ACC STORE REPORT" folder (lib/accStoreFile.js)
// and serves them as JSON at /api/acc-store/dates and /report, with per-user access and the
// section password at /unlock and /lock (lib/accStoreApi.js).
// Runs inside `npm run dev` and `npm run preview`; no separate service to start.
import { resolveAccStoreDir, createAccStoreLoader } from "./lib/accStoreFile.js";
import { handleAccStoreAction } from "./lib/accStoreApi.js";

const ROUTE = /^\/api\/acc-store\/(dates|report|unlock|lock)\/?$/;

export function accStoreReportPlugin() {
  let loader;
  const middleware = (req, res, next) => {
    const m = ROUTE.exec((req.url || "").split("?")[0]);
    if (!m) return next();
    return handleAccStoreAction(req, res, m[1], loader);
  };
  return {
    name: "acc-store-report",
    configResolved(config) {
      loader = createAccStoreLoader(resolveAccStoreDir(config.root));
    },
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
