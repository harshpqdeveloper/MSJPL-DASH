// Vite plugin: serves the Diamond & LGD Inventory figures from the daily
// "DIA & LGD STOCK SUMMARY" report on the Auto_Report share (see lib/inventoryFile.js).
// Runs inside `npm run dev` and `npm run preview`, alongside (and independent of) the
// production Excel plugin. On Vercel the same URLs are api/inventory/[action].js.
//
//   GET  /api/inventory/summary -> { found, reportDate, fileName, mtimeMs, data } | 403 { locked } | { found: false, error }
//   GET  /api/inventory/file    -> the report's Excel file (download)
//   POST /api/inventory/unlock  { password } -> unlocks the page (lib/inventoryLock.js)
//   POST /api/inventory/lock    -> locks it again
import { resolveInventoryDir, createInventoryLoader } from "./lib/inventoryFile.js";
import { handleInventoryAction, handleLocalInventoryFile } from "./lib/inventoryApi.js";

const ROUTE = /^\/api\/inventory\/(summary|file|unlock|lock)\/?$/;

export function inventoryReportPlugin() {
  let load;
  const middleware = (req, res, next) => {
    const m = ROUTE.exec((req.url || "").split("?")[0]);
    if (!m) return next();
    return handleInventoryAction(req, res, m[1], { load, sendFile: handleLocalInventoryFile });
  };
  return {
    name: "inventory-report",
    configResolved(config) {
      load = createInventoryLoader(resolveInventoryDir(config.root));
    },
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
