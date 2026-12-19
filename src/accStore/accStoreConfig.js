// ACC STORE REPORT — the three reports: sidebar keys, approved columns and wording.
// The figures themselves come from the server (lib/accStoreFile.js); nothing here is data.
import { IconBook, IconArrowDownToBox, IconArrowUpFromBox } from "../icons.jsx";

export const ACC_REPORTS = [
  {
    key: "stock",
    nav: "acc-stock",
    label: "Stock Ledger",
    title: "Stock Ledger",
    icon: IconBook,
    columns: ["Category Description", "Closing", "Value"], // the only columns shown / exported
    kpi: { qty: "Total Closing Quantity", amount: "Total Closing Stock Value", count: "Number of Categories" },
    chart: { title: "Category-wise closing stock value", hint: "closing stock value (₹) by category, largest first", series: "Value" },
    color: "#4F46E5",
    tint: "rgba(79,70,229,.12)",
    grad: "var(--grad-primary)",
  },
  {
    key: "receipt",
    nav: "acc-receipt",
    label: "Material Receipt",
    title: "Material Receipt Register",
    icon: IconArrowDownToBox,
    columns: ["Description", "Qty", "Net Amount"],
    kpi: { qty: "Total Received Quantity", amount: "Total Net Receipt Amount", count: "Number of Categories" },
    chart: { title: "Category-wise receipt amount", hint: "net receipt amount (₹) by category, largest first", series: "Net Amount" },
    color: "#16A34A",
    tint: "rgba(22,163,74,.12)",
    grad: "var(--grad-success)",
  },
  {
    key: "consumption",
    nav: "acc-consumption",
    label: "Consumption Register",
    title: "Consumption Register",
    icon: IconArrowUpFromBox,
    columns: ["Description", "Qty", "Net Amount"],
    kpi: { qty: "Total Consumption Quantity", amount: "Total Consumption Amount", count: "Number of Categories" },
    chart: { title: "Category-wise consumption amount", hint: "net consumption amount (₹) by category, largest first", series: "Net Amount" },
    color: "#EA580C",
    tint: "rgba(234,88,12,.12)",
    grad: "linear-gradient(135deg,#FDBA74,#EA580C)",
  },
];

export const ACC_NAV_KEYS = ACC_REPORTS.map((r) => r.nav);
export const accReportByNav = (nav) => ACC_REPORTS.find((r) => r.nav === nav) || null;
