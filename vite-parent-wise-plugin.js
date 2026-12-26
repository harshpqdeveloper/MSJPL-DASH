// Vite plugin: the Parent Wise data service — reads the daily "InventoryParentwise <date>.xlsx"
// reports from the Auto_Report share (lib/parentWiseFile.js) and serves their Summary sheet as JSON
// at /api/inventory/parent-wise-dates and -report, with per-user access and the section password at
// -unlock and -lock (lib/parentWiseApi.js). On Vercel the same URLs are api/inventory/[action].js.
// Runs inside `npm run dev` and `npm run preview`; no separate service to start.
import { resolveParentWiseDir, createParentWiseLoader } from "./lib/parentWiseFile.js";
import { handleParentWiseAction } from "./lib/parentWiseApi.js";

const ROUTE = /^\/api\/inventory\/parent-wise-(dates|report|unlock|lock)\/?$/;

export function parentWiseReportPlugin() {
  let loader;
  const middleware = (req, res, next) => {
    const m = ROUTE.exec((req.url || "").split("?")[0]);
    if (!m) return next();
    return handleParentWiseAction(req, res, m[1], loader);
  };
  return {
    name: "parent-wise-report",
    configResolved(config) {
      loader = createParentWiseLoader(resolveParentWiseDir(config.root));
    },
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
