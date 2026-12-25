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

export const money = (n) => (n == null ? "–" : "₩" + compact(n));
export const dollars = (n) => (n == null ? "–" : "₩" + Math.round(n).toLocaleString("en-US"));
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
  SE: "首爾特別市",
  BS: "釜山廣域市",
  DG: "大邱廣域市",
  IC: "仁川廣域市",
  JG: "全南光州統合特別市",
  DJ: "大田廣域市",
  US: "蔚山廣域市",
  SJ: "世宗特別自治市",
  GG: "京畿道",
  GW: "江原特別自治道",
  CB: "忠清北道",
  CN: "忠清南道",
  JB: "全北特別自治道",
  GB: "慶尚北道",
  GN: "慶尚南道",
  JJ: "濟州特別自治道",
};
export const stZh = (abbr) => STATE_ZH[abbr] || abbr || "";
export const stList = (list) => (list || []).map(stZh).join("、");

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
