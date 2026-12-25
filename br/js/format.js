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

export const money = (n) => (n == null ? "–" : "R$" + compact(n));
export const dollars = (n) => (n == null ? "–" : "R$" + Math.round(n).toLocaleString("en-US"));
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
  RO: "朗多尼亞州",
  AC: "阿克雷州",
  AM: "亞馬遜州",
  RR: "羅賴馬州",
  PA: "帕拉州",
  AP: "阿馬帕州",
  TO: "托坎廷斯州",
  MA: "馬拉尼昂州",
  PI: "皮奧伊州",
  CE: "塞阿臘州",
  RN: "北里約格朗德州",
  PB: "帕拉伊巴州",
  PE: "伯南布哥州",
  AL: "阿拉戈斯州",
  SE: "塞爾希培州",
  BA: "巴伊亞州",
  MG: "米納斯吉拉斯州",
  ES: "聖埃斯皮里圖州",
  RJ: "里約熱內盧州",
  SP: "聖保羅州",
  PR: "巴拉那州",
  SC: "聖卡塔琳娜州",
  RS: "南里約格朗德州",
  MS: "南馬托格羅索州",
  MT: "馬托格羅索州",
  GO: "戈亞斯州",
  DF: "聯邦區",
};
export const stZh = (abbr) => STATE_ZH[abbr] || abbr || "";
export const stList = (list) => (list || []).map(stZh).join("、");

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
