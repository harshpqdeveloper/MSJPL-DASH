// Vite plugin: serves the Diamond & LGD Inventory figures from the daily
// "DIA & LGD STOCK SUMMARY" report on the Auto_Report share (see lib/inventoryFile.js).
// Runs inside `npm run dev` and `npm run preview`, alongside (and independent of) the
// production Excel plugin.
//
//   GET /api/inventory/summary -> { found, reportDate, fileName, mtimeMs, data } | { found: false, error }
import { resolveInventoryDir, createInventoryLoader, handleInventorySummary } from "./lib/inventoryFile.js";

export function inventoryReportPlugin() {
  let load;
  const middleware = (req, res, next) => {
    if ((req.url || "").split("?")[0] === "/api/inventory/summary") return handleInventorySummary(req, res, load);
    next();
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
