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

export const money = (n) => (n == null ? "–" : "$" + compact(n));
export const dollars = (n) => (n == null ? "–" : "$" + Math.round(n).toLocaleString("en-US"));
export const int = (n) => (n == null ? "–" : Math.round(n).toLocaleString("en-US"));
export const pct = (x, d = 1) => (x == null ? "–" : (x * 100).toFixed(d) + "%");

export function yieldValue(y, v) {
  return y.unit === "usd" ? money(v) : compact(v);
}

export function popShort(n) {
  if (n >= 1e8) return inUnits(n, () => 2);
  return compact(n);
}

/** Short Chinese name of a state from its postal code (data files keep the codes as keys). */
const STATE_ZH = {"AL": "阿拉巴馬", "AZ": "亞利桑那", "AR": "阿肯色", "CA": "加州", "CO": "科羅拉多", "CT": "康乃狄克", "DE": "德拉瓦", "DC": "華府", "FL": "佛羅里達", "GA": "喬治亞", "ID": "愛達荷", "IL": "伊利諾", "IN": "印第安納", "IA": "愛荷華", "KS": "堪薩斯", "KY": "肯塔基", "LA": "路易斯安那", "ME": "緬因", "MD": "馬里蘭", "MA": "麻州", "MI": "密西根", "MN": "明尼蘇達", "MS": "密西西比", "MO": "密蘇里", "MT": "蒙大拿", "NE": "內布拉斯加", "NV": "內華達", "NH": "新罕布夏", "NJ": "紐澤西", "NM": "新墨西哥", "NY": "紐約州", "NC": "北卡", "ND": "北達", "OH": "俄亥俄", "OK": "奧克拉荷馬", "OR": "奧勒岡", "PA": "賓州", "RI": "羅德島", "SC": "南卡", "SD": "南達", "TN": "田納西", "TX": "德州", "UT": "猶他", "VT": "佛蒙特", "VA": "維吉尼亞", "WA": "華盛頓州", "WV": "西維吉尼亞", "WI": "威斯康辛", "WY": "懷俄明", "AK": "阿拉斯加", "HI": "夏威夷", "PR": "波多黎各", "GU": "關島", "VI": "美屬維京群島", "AS": "美屬薩摩亞", "MP": "北馬利安納"};
export const stZh = (abbr) => STATE_ZH[abbr] || abbr || "";
export const stList = (list) => (list || []).map(stZh).join("、");

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
