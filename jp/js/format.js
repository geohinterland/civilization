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

export const money = (n) => (n == null ? "–" : "¥" + compact(n));
export const dollars = (n) => (n == null ? "–" : "¥" + Math.round(n).toLocaleString("en-US"));
export const int = (n) => (n == null ? "–" : Math.round(n).toLocaleString("en-US"));
export const pct = (x, d = 1) => (x == null ? "–" : (x * 100).toFixed(d) + "%");

export function yieldValue(y, v) {
  return y.unit === "usd" ? money(v) : compact(v);
}

export function popShort(n) {
  if (n >= 1e8) return inUnits(n, () => 2);
  return compact(n);
}

/** Chinese name of a prefecture from its code (data files keep the codes as keys). */
const STATE_ZH = {
  HKD: "北海道", AOM: "青森縣", IWT: "岩手縣", MYG: "宮城縣", AKT: "秋田縣", YGT: "山形縣",
  FKS: "福島縣", IBR: "茨城縣", TCG: "栃木縣", GNM: "群馬縣", STM: "埼玉縣", CHB: "千葉縣",
  TKY: "東京都", KNG: "神奈川縣", NGT: "新潟縣", TYM: "富山縣", ISK: "石川縣", FKI: "福井縣",
  YMN: "山梨縣", NGN: "長野縣", GIF: "岐阜縣", SZO: "靜岡縣", AIC: "愛知縣", MIE: "三重縣",
  SIG: "滋賀縣", KYT: "京都府", OSK: "大阪府", HYG: "兵庫縣", NAR: "奈良縣", WKY: "和歌山縣",
  TTR: "鳥取縣", SMN: "島根縣", OKY: "岡山縣", HRS: "廣島縣", YGC: "山口縣", TKS: "德島縣",
  KGW: "香川縣", EHM: "愛媛縣", KOC: "高知縣", FKO: "福岡縣", SAG: "佐賀縣", NGS: "長崎縣",
  KMM: "熊本縣", OIT: "大分縣", MYZ: "宮崎縣", KGS: "鹿兒島縣", OKN: "沖繩縣",
};
export const stZh = (abbr) => STATE_ZH[abbr] || abbr || "";
export const stList = (list) => (list || []).map(stZh).join("、");

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
