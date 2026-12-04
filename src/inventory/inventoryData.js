// ---------------------------------------------------------------------------
// Diamond & LGD Inventory — data layer (plain JS: no React, no styling).
//
// The whole inventory page is driven by ONE object with this shape:
//
//   {
//     source: "excel" | "sample",   // "sample" shows the "not connected" notice
//     reportTitle: string | null,   // e.g. "MSJ Diamond & LGD Inventory Report as on 03rd Dec 2026"
//     diamond: {
//       wipBagStudded: { weight, value, lines },   // weight in carats (cts), value in US$,
//       wipLoose:      { weight, value, lines },   // lines = stone / invoice lines counted
//       advanceExport: { weight, value, lines },
//     },
//     lgd: { ...same three buckets... },
//     iut: [{ code, name, diamond, lgd }],          // IUT unit stock, weight in cts
//   }
//
// In the app it comes from the daily "DIA & LGD STOCK SUMMARY" report, read on the server
// by lib/inventoryFile.js and fetched from /api/inventory/summary (useInventoryReport.js).
// Every card, table row, total, chart bar and summary figure is computed from that object
// by buildInventoryModel() below. No component types in its own numbers and no total is
// stored, so the page can never disagree with itself.
// ---------------------------------------------------------------------------

// Stone types, in display order (Diamond first, then LGD, everywhere on the page).
// `short` is the word used inside row labels ("WIP Loose Dia Stock", "Dia").
export const STONES = [
  { key: "diamond", label: "Diamond", short: "Dia" },
  { key: "lgd", label: "LGD", short: "LGD" },
];

// Stock groups — each becomes one section of side-by-side Diamond / LGD tables.
// `lineWord` names what a counted line is in that group.
export const GROUPS = [
  { key: "wip", label: "WIP Stone Stock", hint: "work in progress · bag studded and loose stones", lineWord: "stone line" },
  { key: "advanceExport", label: "Advance Export Stock", hint: "stones held against advance export invoices", lineWord: "invoice line" },
];

// Stock buckets (the leaf level of the data). `name` is the label used on chart axes;
// `rowLabel` builds the table row text for a given stone (same wording as the report).
export const BUCKETS = [
  { key: "wipBagStudded", group: "wip", name: "WIP Bag Studded", rowLabel: (s) => `WIP In Bag Studded ${s.short} Stock` },
  { key: "wipLoose", group: "wip", name: "WIP Loose", rowLabel: (s) => `WIP Loose ${s.short} Stock` },
  { key: "advanceExport", group: "advanceExport", name: "Advance Export", rowLabel: (s) => s.short },
];

// The four headline cards: one per stone within each group.
export const CARDS = [
  { key: "diamondWip", label: "Diamond WIP 1", stone: "diamond", group: "wip", caption: "Bag studded + loose" },
  { key: "lgdWip", label: "LGD WIP", stone: "lgd", group: "wip", caption: "Bag studded + loose" },
  { key: "advanceExportDia", label: "Advance Export Dia", stone: "diamond", group: "advanceExport", caption: "Advance export stock" },
  { key: "advanceExportLgd", label: "Advance Export LGD", stone: "lgd", group: "advanceExport", caption: "Advance export stock" },
];

// ---- SAMPLE DATA ----------------------------------------------------------
// All-zero placeholder, used only for previews (pass it as <InventoryDashboard data={...} />).
export const SAMPLE_INVENTORY = {
  source: "sample",
  reportTitle: null,
  diamond: {
    wipBagStudded: { weight: 0, value: 0 },
    wipLoose: { weight: 0, value: 0 },
    advanceExport: { weight: 0, value: 0 },
  },
  lgd: {
    wipBagStudded: { weight: 0, value: 0 },
    wipLoose: { weight: 0, value: 0 },
    advanceExport: { weight: 0, value: 0 },
  },
  iut: [],
};
// ---------------------------------------------------------------------------

// Turns anything a spreadsheet cell might hold into a finite number: numbers pass
// through, "1,234.50" / "$1,234.50" strings are parsed, and blanks, text or NaN become 0.
export function toAmount(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string") {
    const n = Number(v.replace(/[$,\s]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

const sum = (items, key) => items.reduce((s, x) => s + x[key], 0);

// Fills in every stone × bucket so later steps never meet a missing field.
export function normalizeInventory(raw) {
  const src = raw || {};
  const out = { source: src.source || "sample", reportTitle: src.reportTitle || null };
  STONES.forEach((s) => {
    out[s.key] = {};
    BUCKETS.forEach((b) => {
      const cell = (src[s.key] && src[s.key][b.key]) || {};
      out[s.key][b.key] = { weight: toAmount(cell.weight), value: toAmount(cell.value), lines: toAmount(cell.lines) };
    });
  });
  out.iut = (Array.isArray(src.iut) ? src.iut : []).map((u) => ({
    code: String(u.code ?? ""), name: String(u.name ?? ""), diamond: toAmount(u.diamond), lgd: toAmount(u.lgd),
  }));
  return out;
}

// Everything the page shows, derived from one inventory object.
export function buildInventoryModel(raw) {
  const inv = normalizeInventory(raw);

  // sections[g].byStone[stone] = { rows: [{ key, label, weight, value, lines }], total: { weight, value } }
  const sections = GROUPS.map((g) => {
    const byStone = {};
    STONES.forEach((s) => {
      const rows = BUCKETS.filter((b) => b.group === g.key)
        .map((b) => ({ key: b.key, label: b.rowLabel(s), ...inv[s.key][b.key] }));
      byStone[s.key] = { rows, total: { weight: sum(rows, "weight"), value: sum(rows, "value") } };
    });
    return { ...g, byStone };
  });
  const sectionOf = (key) => sections.find((x) => x.key === key);

  const cards = CARDS.map((c) => ({ ...c, ...sectionOf(c.group).byStone[c.stone].total }));

  // One row per bucket, one property per stone — the shape a grouped bar chart wants.
  const chartRows = (measure) => BUCKETS.map((b) => {
    const row = { key: b.key, name: b.name };
    STONES.forEach((s) => { row[s.key] = inv[s.key][b.key][measure]; });
    return row;
  });

  // Stone totals across every bucket (WIP bag studded + WIP loose + advance export).
  const totals = {};
  STONES.forEach((s) => {
    const cells = BUCKETS.map((b) => inv[s.key][b.key]);
    totals[s.key] = { weight: sum(cells, "weight"), value: sum(cells, "value") };
  });
  const grandTotalValue = STONES.reduce((acc, s) => acc + totals[s.key].value, 0);

  // IUT unit stock — weight only, per stone, listed separately from the totals above.
  const iut = {};
  STONES.forEach((s) => {
    const rows = inv.iut.map((u) => ({ code: u.code, name: u.name, weight: u[s.key] }));
    iut[s.key] = { rows, total: sum(rows, "weight") };
  });

  const isEmpty = STONES.every((s) => BUCKETS.every((b) => !inv[s.key][b.key].weight && !inv[s.key][b.key].value));

  return {
    source: inv.source,
    reportTitle: inv.reportTitle,
    isSample: inv.source === "sample",
    isEmpty,
    cards,
    sections,
    charts: { weight: chartRows("weight"), value: chartRows("value") },
    summary: { totals, grandTotalValue },
    iut: { hasUnits: inv.iut.length > 0, byStone: iut },
  };
}
