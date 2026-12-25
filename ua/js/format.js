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

export const money = (n) => (n == null ? "–" : "₴" + compact(n));
export const dollars = (n) => (n == null ? "–" : "₴" + Math.round(n).toLocaleString("en-US"));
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
  KR: "克里米亞自治共和國",
  VI: "文尼察州",
  VO: "沃林州",
  DP: "聶伯羅彼得羅夫斯克州",
  DN: "頓內次克州",
  ZT: "日托米爾州",
  ZK: "外喀爾巴阡州",
  ZP: "札波羅熱州",
  IF: "伊萬諾－弗蘭基夫斯克州",
  KV: "基輔州",
  KD: "基洛沃格勒州",
  LH: "盧甘斯克州",
  LV: "利維夫州",
  MK: "米科拉伊夫州",
  OD: "敖德薩州",
  PL: "波爾塔瓦州",
  RV: "里夫內州",
  SM: "蘇米州",
  TP: "捷爾諾波爾州",
  KH: "哈爾科夫州",
  KS: "赫爾松州",
  KM: "赫梅爾尼茨基州",
  CK: "切爾卡瑟州",
  CV: "切爾尼夫齊州",
  CH: "切爾尼戈夫州",
  KY: "基輔市",
  SV: "塞瓦斯托波爾市",
};
export const stZh = (abbr) => STATE_ZH[abbr] || abbr || "";
export const stList = (list) => (list || []).map(stZh).join("、");

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
