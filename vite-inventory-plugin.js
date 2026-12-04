// Vite plugin: serves the Diamond & LGD Inventory figures from the daily
// "DIA & LGD STOCK SUMMARY" report on the Auto_Report share (see lib/inventoryFile.js).
// Runs inside `npm run dev` and `npm run preview`, alongside (and independent of) the
// production Excel plugin. On Vercel the same URL is api/inventory/summary.js.
//
//   GET /api/inventory/summary -> { found, reportDate, fileName, mtimeMs, data } | { found: false, error }
//   GET /api/inventory/file    -> the report's Excel file (download)
import { resolveInventoryDir, createInventoryLoader } from "./lib/inventoryFile.js";
import { handleInventorySummary, handleLocalInventoryFile } from "./lib/inventoryApi.js";

export function inventoryReportPlugin() {
  let load;
  const middleware = (req, res, next) => {
    const url = (req.url || "").split("?")[0];
    if (url === "/api/inventory/summary") return handleInventorySummary(req, res, load);
    if (url === "/api/inventory/file") return handleLocalInventoryFile(req, res, load);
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
