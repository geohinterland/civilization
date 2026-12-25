// Large numbers follow Chinese practice: 萬 (1e4), 億 (1e8), 兆 (1e12). A value that would round up to 10000 of one
// unit moves to the next (99,999,600 reads 1億, not 10000萬).
const UNITS = [[1e4, "萬"], [1e8, "億"], [1e12, "兆"]];
function inUnits(n, digits) {
  const a = Math.abs(n);
  let u = a >= 1e12 ? 2 : a >= 1e8 ? 1 : 0;
  let x = a / UNITS[u][0], d = digits(x, UNITS[u][1]);
  if (u < 2 && +x.toFixed(d) >= 1e4) {
    u++;
    x = a / UNITS[u][0];
    d = digits(x, UNITS[u][1]);
  }
  return (n < 0 ? "-" : "") + (+x.toFixed(d)).toLocaleString("en-US", { useGrouping: false }) + UNITS[u][1];
}

export function compact(n) {
  if (n == null || Number.isNaN(n)) return "–";
  if (Math.abs(n) < 9999.5) return Math.round(n).toLocaleString("en-US");
  return inUnits(n, (x, u) => (u === "兆" && x < 10 ? 2 : x >= 100 ? 0 : 1));
}

/** Three significant figures (112萬 rather than 112.3萬; 1.12億). */
export function compact3(n) {
  if (n == null || !Number.isFinite(n)) return "–";
  if (Math.abs(n) < 9999.5) return Math.round(n).toLocaleString("en-US");
  return inUnits(n, (x) => (x >= 100 ? 0 : x >= 10 ? 1 : 2));
}

export const money = (n) => (n == null ? "–" : "€" + compact(n));
export const dollars = (n) => (n == null ? "–" : "€" + Math.round(n).toLocaleString("en-US"));
export const int = (n) => (n == null ? "–" : Math.round(n).toLocaleString("en-US"));
export const pct = (x, d = 1) => (x == null ? "–" : (x * 100).toFixed(d) + "%");

export function yieldValue(y, v) {
  return y.unit === "usd" ? money(v) : compact(v);
}

export function popShort(n) {
  if (n >= 1e8) return inUnits(n, () => 2);
  return compact(n);
}

/** Chinese name of a region or nation from its code (data files keep the codes as keys). */
const STATE_ZH = {
  SH: "什列斯威－霍爾斯坦",
  HH: "漢堡",
  NI: "下薩克森",
  HB: "不來梅",
  NW: "北萊茵－西發利亞",
  HE: "黑森",
  RP: "萊茵蘭－普法茲",
  BW: "巴登－符騰堡",
  BY: "巴伐利亞",
  SL: "薩爾",
  BE: "柏林",
  BB: "布蘭登堡",
  MV: "梅克倫堡－前波美拉尼亞",
  SN: "薩克森",
  ST: "薩克森－安哈特",
  TH: "圖林根",
};
export const stZh = (abbr) => STATE_ZH[abbr] || abbr || "";
export const stList = (list) => (list || []).map(stZh).join("、");

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
