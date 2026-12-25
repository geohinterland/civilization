// The city screen: a docked dashboard (a bottom sheet on phones) with the header (and its city-type badge),
// Citizens (figure rows from citizens.json), Districts (districts.json + military.json), Economy, Workforce,
// Resources and Compare. Plain HTML strings + inline SVG charts; render(el, model, handlers) fills `el`. The
// citizens and districts files load on demand (h.loadData) and fill their sections when they arrive.
import { stZh, stList } from "../../format.js";
import { dollars, esc, int, pct } from "../../format.js";
import { compact, money, popShort, yieldValue } from "./fmt.js";
import { icon, glyph } from "../../ui/icon.js";
import { css } from "../../color.js";
import { isCapital } from "../../world.js";
import { sparkline, meter, bar } from "./charts.js";
import { popSeries, rankCount, resourceValue, LAND } from "./model.js";
import { citizensHtml, mountCitizens } from "./citizens.js";
import { badgeHtml, cityDistricts, districtsHtml } from "./districts.js";

const TABS = [
  ["citizens", "市民", "pop"],
  ["districts", "特區", "l-developed"],
  ["economy", "經濟", "y-gold"],
  ["workforce", "勞動力", "y-production"],
  ["resources", "資源", "resources"],
  ["compare", "比較", "layers"],
];

const signed = (g, d = 1) => (g == null ? "–" : `${g >= 0 ? "+" : "−"}${Math.abs(g * 100).toFixed(d)}%`);
const rankCache = new WeakMap();
function countOf(cities, key) {
  let m = rankCache.get(cities);
  if (!m) rankCache.set(cities, (m = new Map()));
  if (!m.has(key)) m.set(key, rankCount(cities, key));
  return m.get(key);
}

function rankBadge(rank, of, label, tip) {
  if (rank == null) return "";
  const tier = rank <= 10 ? "gold" : rank <= 50 ? "silver" : "bronze";
  return `<div class="cv-rank ${tier}" title="${esc(tip || `${label}：在 ${of} 個地理區中排名第 ${rank}（1 為最高）`)}">
    <span class="cv-medal">#${rank}</span><span class="cv-rank-l">${esc(label)}</span></div>`;
}

function lqBadge(lq) {
  if (lq == null) return "";
  const tip = `區位商數：此占比為全國占比的 ${lq.toFixed(2)} 倍`;
  const cls = lq >= 1.25 ? "hi" : lq <= 0.75 ? "lo" : "mid";
  return `<span class="cv-lq ${cls}" title="${esc(tip)}">×${lq.toFixed(1)}</span>`;
}

function medallion(id, fallback, bg, size = 18) {
  return `<span class="cv-med" style="--bg:${esc(bg)}">${icon(id, fallback, { size })}</span>`;
}

// --- header --------------------------------------------------------------------------------------------------------
function header(m) {
  const c = m.city, n = m.nation.nation;
  const cities = m.cityList;
  const col = css(m.stateRGB);
  const chips = m.states.map((s) => (s.index >= 0
    ? `<button class="chip" data-state="${s.index}" title="開啟${esc(s.name)}">${esc(s.abbr)}</button>`
    : `<span class="chip">${esc(s.abbr)}</span>`)).join("");
  const g = Number.isFinite(c.growth) ? c.growth : null;
  const yrs = Array.isArray(c.growth_years) ? c.growth_years : null;
  const growth = g == null ? "" : `<span class="cv-growth ${g >= 0 ? "good" : "bad"}" title="2010 至 2022 年人口變化。全國：${signed(n.growth)}">${g >= 0 ? "▲" : "▼"} ${Math.abs(g * 100).toFixed(1)}%${yrs ? ` <small>2010–2022</small>` : ""}</span>`;
  const perCap = c.gdp != null && c.population ? c.gdp / c.population : null;
  const r = c.ranks || {};
  const N = (k) => countOf(cities, k);
  return `
  <div class="sheet-grip cv-grip" aria-hidden="true"></div>
  <header class="cv-head" style="--sc:${col}">
    <div class="cv-ribbon" aria-hidden="true"></div>
    <button class="icon-btn cv-close" data-close aria-label="關閉地方檢視（Esc）" title="回到地圖（Esc）">${icon("close", "✕", { size: 13 })}</button>
    <div class="cv-kind">地方檢視 · ${esc(c.kind || "地理區")}</div>
    <div class="cv-title">
      <div class="cv-crest" aria-hidden="true"><span>${esc(popShort(c.population))}</span></div>
      <div class="cv-tt">
        <h2 class="cv-name" tabindex="-1">${isCapital(c) ? `<span class="cv-cap" title="${c.id === "530001" ? "首都" : "州首府"}">★</span> ` : ""}${esc(c.name)}</h2>
        <div class="cv-full">${esc(c.full || "")}</div>
        <div class="cv-typeslot" data-ctype></div>
        ${chips ? `<div class="chips">${chips}</div>` : ""}
      </div>
    </div>
    <div class="cv-headline">
      <div class="cv-big"><span class="lbl">${icon("pop", "👥", { size: 13 })} 人口</span><b>${int(c.population)}</b>${growth}</div>
      <div class="cv-big"><span class="lbl">${icon("y-gold", "💰", { size: 13 })}GDP 2023</span><b>${money(c.gdp)}</b>${
        perCap != null ? `<span class="cv-sub">人均 ${money(perCap)}</span>` : ""}</div>
    </div>
    <div class="cv-ranks" aria-label="在 ${cities.length} 個地理區中的排名">
      ${rankBadge(r.population, N("population"), "人口")}
      ${rankBadge(r.gdp, N("gdp"), "GDP")}
      ${rankBadge(r.gdp_per_capita, N("gdp_per_capita"), "人均 GDP")}
      ${rankBadge(r.growth, N("growth"), "成長率", r.growth != null ? `成長率：在 ${N("growth")} 個中排名第 ${r.growth}（1 為成長最快）` : "")}
    </div>
  </header>
  <nav class="cv-tabs" aria-label="地方檢視分頁">
    ${TABS.map(([id, label, ic]) => `<button type="button" data-tab="${id}">${icon(ic, "•", { size: 14 })}<span>${label}</span></button>`).join("")}
  </nav>`;
}

// --- citizens ------------------------------------------------------------------------------------------------------
function citizens(m) {
  const c = m.city, n = m.nation.nation;
  const series = popSeries(c);
  const ch = series.length >= 2 ? series.at(-1).value / series[0].value - 1 : null;
  // sub: the small line beside the value; by default the U.S. value, left out when there is none.
  const row = (ic, fb, label, v, us, fmt, better, max, sub = us != null ? `全國 ${fmt(us)}` : "", tick = us) => `
    <div class="cv-stat">
      <div class="cv-stat-top"><span class="sl">${icon(ic, fb, { size: 14 })}${esc(label)}</span>
        <span class="sv"><b>${v == null ? "–" : fmt(v)}</b>${sub ? `<small>${sub}</small>` : ""}</span></div>
      ${meter(v, tick, max ?? Math.max(v || 0, us || 0) * 1.35, better)}
    </div>`;
  // Employed residents: no U.S. figure to set beside a count, so the share of residents (and the U.S. share).
  const empShare = c.employed != null && c.population > 0 ? c.employed / c.population : null;
  const usEmpShare = n.employed != null && n.population > 0 ? n.employed / n.population : null;
  const empSub = empShare == null ? ""
    : `相當於居民的 ${pct(empShare, 0)}${usEmpShare != null ? ` · 全國 ${pct(usEmpShare, 0)}` : ""}`;
  const multi = m.tiles.length > 1;
  const tilesNote = multi
    ? `這個地理區的每個六角格都會顯示<b>≈ 居民數</b>（地理區人口密度 × 六角格面積，為估計值）與<b>主要土地利用</b>（占該格土地的比例）${m.residentsSum > 0
        ? `。依此估計，這 ${m.tiles.length} 個六角格合計約有 ${compact(m.residentsSum)}人` : ""}。`
    : `此地理區在地圖上只占一個六角格（約 ${m.hexArea.toFixed(1)} 平方公里），實際面積可能更小。`;
  return `
  <section class="cv-sec" id="cv-citizens" data-sec="citizens" aria-labelledby="cv-h-citizens">
    <h3 id="cv-h-citizens">${icon("pop", "👥", { size: 15 })}市民</h3>
    <div class="cv-citizens" data-citizens>${citizensHtml(m, undefined)}</div>
    <h4 class="cv-h4">人口</h4>
    <div class="cv-card">
      <div class="cv-card-h"><span>人口 ${series.length > 1 ? `${series[0].year}–${series.at(-1).year}` : ""}</span>${
        ch != null ? `<span class="${ch >= 0 ? "good" : "bad"}">${signed(ch)}</span>` : ""}</div>
      ${sparkline(series, { fmt: (v) => popShort(v), title: `${c.name}歷年人口` })}
      <p class="cv-note">2010年與2022年為人口普查，2026年為官方推估，算法不同。</p>
    </div>
    <div class="cv-stats">
      ${row("pop", "👥", "有工作的居民", c.employed, null, int, null, c.population, empSub, usEmpShare != null ? usEmpShare * c.population : null)}
      ${row("unemployment", "😐", "失業率", c.unemployment, n.unemployment, (x) => pct(x), "low")}
      ${row("l-income", "💵", "每人所得（每月）", c.median_income, n.median_income, dollars, "high")}
      ${row("l-homeownership", "🔑", "50 ㎡住宅月租", c.median_rent, n.median_rent, dollars, null)}
      ${row("l-home", "🏠", "平均月薪", c.home_value, n.home_value, dollars, "high")}
      ${c.price_m2 != null ? row("l-home", "🏠", "每㎡房價", c.price_m2, n.price_m2, dollars, null) : ""}
      ${row(null, "⚖️", "租金負擔（月租 ÷ 平均月薪）", c.rent_burden, n.rent_burden, (x) => pct(x), "low")}
    </div>
    <div class="cv-legend-tiles">${tileLegend(m)}<p>${tilesNote}</p></div>
    <h4 class="cv-h4">更多指標 <span class="muted">在 510 個地理區中的排名</span></h4>
    <div class="cv-counties" data-counties><p class="muted cv-note">正在載入…</p></div>
  </section>`;
}

function tileLegend(m) {
  const counts = new Map();
  for (const t of m.tiles) if (t.land) counts.set(t.land.key, (counts.get(t.land.key) || 0) + 1);
  return `<div class="cv-tl">${LAND.filter((g) => counts.has(g.key)).map((g) =>
    `<span class="cv-tl-i"><i style="background:${esc(m.landColor(g.key))}"></i>${esc(g.label)} <small>${counts.get(g.key)}</small></span>`).join("")}</div>`;
}

// Measures of this district from counties.json.
const MORE = ["density", "median_age", "elder", "child", "urban", "white", "brown", "black", "indigenous", "asian", "outstate", "northeast", "foreign_born", "poverty", "rich", "bolsa", "cropv", "price", "rent", "homeownership", "renters", "apartment", "sewer", "trash", "nfav", "bachelors", "highschool", "noqual", "illiterate", "students", "net", "beds", "homicide", "roaddeath", "cars", "motos", "transit", "walk", "longcommute", "turnout", "disasters", "flood", "dry", "catholic", "evangelical", "norel", "afro", "spiritist", "forest", "loss", "fire", "tiland", "uc", "grassland", "crop", "wetland", "developed", "cattle_n", "pigs_n", "soy", "cane", "coffee"];
const COUNTY_ONLY = new Set();
export function countiesTable(m, data) {
  if (!data || !Array.isArray(data.rows)) return `<p class="muted cv-note">沒有更多指標。</p>`;
  const col = Object.fromEntries(data.columns.map((k, j) => [k, j]));
  const me = data.rows.find((r) => r[col.geoid] === m.city.id);
  if (!me) return `<p class="muted cv-note">沒有更多指標。</p>`;
  const show = (f, v) => (v == null ? "–" : f.format === "pct" ? pct(v, v < 0.1 ? 1 : 0) : f.format === "usd" ? dollars(v) : f.format === "money" ? money(v) : f.format === "years" ? v.toFixed(1) : f.format === "float" ? (v >= 100 ? int(v) : v.toFixed(1)) : int(v));
  return `<div class="cv-ctable" role="table" aria-label="更多指標">
    <div class="cv-cr cv-cr-h cv-cr3" role="row"><span role="columnheader">指標</span><span role="columnheader">數值</span><span role="columnheader">排名</span></div>
    ${MORE.map((k) => {
      const f = data.fields.find((x) => x.key === k), v = me[col[k]];
      if (!f) return "";
      const rank = COUNTY_ONLY.has(k) || v == null ? null : 1 + data.rows.filter((r) => r[col[k]] != null && r[col[k]] > v).length;
      return `<div class="cv-cr cv-cr3" role="row" title="${esc(f.description || "")}">
        <span role="cell" class="cv-cn">${esc(f.label)} <small>${esc(f.unit || "")}</small></span>
        <span role="cell">${esc(show(f, v))}</span><span role="cell">${rank ? `第 ${rank}` : v == null ? "–" : "州值"}</span></div>`;
    }).join("")}
    <p class="cv-note">排名 1 為數值最高。將游標移到各列可看定義。</p>
  </div>`;
}

// --- districts -----------------------------------------------------------------------------------------------------
function districts(m) {
  return `
  <section class="cv-sec" id="cv-districts" data-sec="districts" aria-labelledby="cv-h-districts">
    <h3 id="cv-h-districts">${icon("l-developed", "🏙", { size: 15 })}特區</h3>
    <div data-districts>${districtsHtml(m, undefined, null)}</div>
  </section>`;
}

// --- economy -------------------------------------------------------------------------------------------------------
function economy(m) {
  const c = m.city, nat = m.nation, n = nat.nation;
  const r = c.ranks || {};
  const cities = m.cityList;
  const perCap = c.gdp != null && c.population ? c.gdp / c.population : null;
  const usPerCap = n.gdp && n.population ? n.gdp / n.population : null;
  const yields = nat.yields.map((y) => {
    const v = c.yields?.[y.key];
    const rk = r[y.key];
    return `<div class="cv-yield" style="--yc:${esc(y.color)}" title="${esc(y.label)}：${esc(y.description || "")}">
      <div class="ico">${glyph(y, 20)}</div><div class="val">${yieldValue(y, v)}</div>
      <div class="lbl">${esc(y.key === "gold" ? "GDP" : y.label)}</div>
      ${rk != null ? `<div class="rk">第 ${rk} 名 <small>／${countOf(cities, y.key)}</small></div>` : ""}</div>`;
  }).join("");
  const gi = m.gdpInds;
  const maxShare = gi.length ? Math.max(...gi.map((d) => Math.max(d.share, d.natShare))) : 1;
  const gdpRow = (d) => d.undisclosed
    ? `<div class="cv-ind und" title="部分產業沒有公布：${esc(d.missing.map((k) => nat.industries?.[k] || k).join("、") || "數個產業")}。此數字為該地理區 GDP扣除所有已公開產業。">
      <span class="cv-ind-ic" style="--bg:${esc(d.color)}">${icon(d.icon, "?", { size: 13 })}</span>
      <span class="cv-ind-n">${esc(d.short)}</span>
      <span class="cv-ind-v">${money(d.value)} <small>${pct(d.share, 0)}</small></span>
      ${bar(d.share / maxShare, "#7c8494", 0)}
    </div>`
    : `<div class="cv-ind" title="${esc(d.label)}：${money(d.value)}（占地理區 GDP ${pct(d.share)}，全國 ${pct(d.natShare)}）${d.estimated ? "。本站推估值。" : ""}">
      <span class="cv-ind-ic" style="--bg:${esc(d.color)}">${icon(d.icon, "•", { size: 13 })}</span>
      <span class="cv-ind-n">${esc(d.short)}${lqBadge(d.lq)}</span>
      <span class="cv-ind-v">${d.estimated ? "≈" : ""}${money(d.value)} <small>${pct(d.share, 0)}</small></span>
      ${bar(d.share / maxShare, d.lq != null && d.lq >= 1.25 ? "#9fd76a" : "#c9a45c", d.natShare / maxShare)}
    </div>`;
  return `
  <section class="cv-sec" id="cv-economy" data-sec="economy" aria-labelledby="cv-h-economy">
    <h3 id="cv-h-economy">${icon("y-gold", "💰", { size: 15 })}經濟</h3>
    <div class="cv-gdp">
      <div><span class="lbl">GDP（2023）</span><b>${money(c.gdp)}</b>${r.gdp != null ? `<small>第 ${r.gdp} 名／${countOf(cities, "gdp")}</small>` : ""}</div>
      <div><span class="lbl">人均 GDP</span><b>${money(perCap)}</b>${
        usPerCap ? `<small class="${perCap >= usPerCap ? "good" : "bad"}">全國 ${money(usPerCap)}</small>` : ""}</div>
      <div><span class="lbl">占全國GDP</span><b>${c.gdp != null && n.gdp ? pct(c.gdp / n.gdp, 2) : "–"}</b><small>占人口 ${pct(c.population / n.population, 2)}</small></div>
    </div>
    ${gi.length ? `<h4 class="cv-h4">各產業 GDP <span class="muted">長條上的刻度為全國占比</span></h4><div class="cv-inds">${gi.map(gdpRow).join("")}</div>` : ""}
    <h4 class="cv-h4">產出 <span class="muted">地理區排名</span></h4>
    <div class="cv-yields">${yields}</div>
    <p class="cv-note">2023年國內生產毛額，由官方公布的各市數字加總。產業的比例取自2021年，屬推估值。有大型礦場、油田或電廠的地方，人均數字會偏高。</p>
  </section>`;
}

// --- workforce -----------------------------------------------------------------------------------------------------
function workforce(m) {
  const cards = m.inds.map((d) => {
    const spec = d.lq != null && d.lq >= 1.25;
    return `<div class="cv-bld${spec ? " spec" : ""}" title="${esc(d.label)}：${int(d.jobs)} 人從事此產業（${pct(d.share)}，全國 ${pct(d.natShare)}）">
      ${medallion(d.icon, "•", d.color, 17)}
      <div class="cv-bld-t"><span class="cv-bld-n">${esc(d.short)}</span>
        <span class="cv-bld-v">${compact(d.jobs)} <small>${pct(d.share, 1)}</small></span></div>
      ${lqBadge(d.lq)}
    </div>`;
  }).join("");
  return `
  <section class="cv-sec" id="cv-workforce" data-sec="workforce" aria-labelledby="cv-h-workforce">
    <h3 id="cv-h-workforce">${icon("y-production", "⚙️", { size: 15 })}勞動力</h3>
    <p class="cv-lead">住在該地理區、有工作的 ${int(m.city.employed)} 人從事的產業。<span class="cv-lq hi">×N</span> 為該產業占比相對於全國占比。</p>
    <div class="cv-blds">${cards || `<p class="muted cv-note">沒有產業資料。</p>`}</div>
    <p class="cv-note">依居住地計算（2022年人口普查）。</p>
  </section>`;
}

// --- resources -----------------------------------------------------------------------------------------------------
function resources(m) {
  const list = m.sites.map((s, k) => {
    const t = s.type;
    const val = resourceValue(s.item, t, compact);
    return `<button type="button" class="cv-site" data-site="${k}" title="飛往${esc(s.item.name)}">
      <span class="cv-med" style="--bg:${esc(t?.color || "#3a4a5e")}">${glyph(t, 16)}</span>
      <span class="cv-site-t"><b>${esc(s.item.name)}</b><small>${esc(t?.name || s.item.type)}${s.item.state ? ` · ${esc(stZh(s.item.state))}` : ""}</small>
        ${s.item.detail ? `<small class="cv-site-d">${esc(s.item.detail)}</small>` : ""}</span>
      <span class="cv-site-v">${esc(val)}<i aria-hidden="true">›</i></span>
    </button>`;
  }).join("");
  const cats = {};
  for (const s of m.sites) cats[s.type?.category || "other"] = (cats[s.type?.category || "other"] || 0) + 1;
  const mw = m.sites.filter((s) => s.type?.unit === "MW").reduce((a, s) => a + (s.item.value || 0), 0);
  const summary = m.sites.length
    ? `<p class="cv-lead">${m.sites.length} 處已標示場址${
      mw ? ` · 已標示發電容量 ${mw >= 1000 ? `${(mw / 1000).toFixed(1)} GW` : `${Math.round(mw)} MW`}` : ""}。點擊即可飛往該處。</p>`
    : `<p class="muted cv-note">此地理區沒有已標示的資源場址。僅標示大型場址（各類型有規模門檻）。</p>`;
  return `
  <section class="cv-sec" id="cv-resources" data-sec="resources" aria-labelledby="cv-h-resources">
    <h3 id="cv-h-resources">${icon("resources", "⛏️", { size: 15 })}資源</h3>
    ${summary}
    <div class="cv-sites">${list}</div>
    ${m.sites.length ? `<p class="cv-note">位在該地理區內的場址。僅含已標示場址，並非該地理區的全部容量。</p>` : ""}
  </section>`;
}

// --- compare -------------------------------------------------------------------------------------------------------
const COMPARE = {
  size: [
    ["人口", (c) => c.population, (v) => popShort(v)],
    ["人均 GDP", (c) => (c.gdp != null && c.population ? c.gdp / c.population : null), money],
    ["每人所得", (c) => c.median_income, money],
    ["成長率", (c) => (Number.isFinite(c.growth) ? c.growth : null), (v) => signed(v)],
  ],
  housing: [
    ["平均月薪", (c) => c.home_value, dollars],
    ["每㎡房價", (c) => c.price_m2, (v) => (v == null ? "–" : "R$" + int(v))],
    ["月租", (c) => c.median_rent, (v) => (v == null ? "–" : "R$" + int(v))],
    ["租金負擔", (c) => c.rent_burden, (v) => pct(v, 0)],
    ["失業率", (c) => c.unemployment, (v) => pct(v)],
  ],
};

export function compareTable(m, set = "size") {
  const rows = [m.city, ...m.peers];
  const cols = COMPARE[set] || COMPARE.size;
  const max = cols.map(([, f]) => Math.max(...rows.map((c) => Math.abs(f(c) ?? 0))) || 1);
  return `<div class="cv-cmp" role="table" aria-label="${esc(m.city.name)}與人口相近的地理區">
    <div class="cv-cmp-r cv-cmp-h" role="row"><span role="columnheader">地理區</span>${cols.map(([l]) => `<span role="columnheader">${esc(l)}</span>`).join("")}</div>
    ${rows.map((c, k) => `<div class="cv-cmp-r${k === 0 ? " me" : ""}" role="row">
      <span role="cell">${k === 0 ? `<b class="cv-cmp-n">${esc(c.name)}</b>` : `<button type="button" class="cv-cmp-n" data-peer="${esc(c.id)}" title="在地方檢視中開啟${esc(c.full || c.name)}">${esc(c.name)}</button>`}<small>${esc(stList(c.states))}</small></span>
      ${cols.map(([, f, fmt], j) => {
        const v = f(c);
        const col = v != null && v < 0 ? "#f08a6a" : k === 0 ? "#ecd08e" : "#8fa6bd";
        return `<span role="cell"><em>${v == null ? "–" : esc(fmt(v))}</em>${bar(v == null ? 0 : Math.abs(v) / max[j], col)}</span>`;
      }).join("")}
    </div>`).join("")}
  </div>`;
}

function compare(m) {
  return `
  <section class="cv-sec" id="cv-compare" data-sec="compare" aria-labelledby="cv-h-compare">
    <h3 id="cv-h-compare">${icon("layers", "⚖️", { size: 15 })}比較</h3>
    <p class="cv-lead">人口最接近的 ${m.peers.length} 個地理區。點擊即可開啟。</p>
    <div class="cv-seg" role="group" aria-label="指標">
      <button type="button" data-set="size" aria-pressed="true">規模與財富</button> <button type="button" data-set="housing" aria-pressed="false">住宅與就業</button>
    </div>
    <div data-compare>${compareTable(m, "size")}</div>
  </section>`;
}

function footer(m) {
  const nat = m.nation;
  return `<div class="cv-foot">資料來源：國家地理統計局與各部會等公開資料。排名以地圖上全部 ${m.cityList.length} 個地理區為範圍。<a href="#" data-pedia>年鑑 ›</a></div>`;
}

/**
 * Fill the dock. handlers: {onClose, onState(idx), onPeer(id), onSite(site), onSiteHover(site|null), onPedia,
 * loadCounties() → Promise<counties.json|null>, loadData(name) → Promise<data|null>, onDistricts(list)} (the
 * metro's districts once districts.json is in, for the map plaques).
 */
/**
 * Scrolls the dock to a section (its tab id, e.g. "districts"). Citizens and districts arrive later and change the
 * heights above, so the section is re-aligned as they do, for up to 4 s or until the user scrolls themselves.
 */
export function goToSection(el, id) {
  const sec = el?.querySelector(`[data-sec="${id}"]`);
  if (!sec) return false;
  const align = () => {
    const nav = el.querySelector(".cv-tabs");
    el.scrollTop = Math.max(0, sec.offsetTop - (nav?.offsetHeight || 0) - 4);
    el.onscroll?.(); // the tab spy (a scroll event is not always sent for a programmatic jump)
  };
  align();
  let ro = null;
  const stop = () => {
    ro?.disconnect();
    ro = null;
    for (const t of ["wheel", "touchstart", "keydown", "pointerdown"]) el.removeEventListener(t, stop);
  };
  for (const t of ["wheel", "touchstart", "keydown", "pointerdown"]) el.addEventListener(t, stop, { passive: true });
  if (typeof ResizeObserver === "function") {
    ro = new ResizeObserver(() => { if (sec.isConnected) align(); else stop(); });
    for (const c of el.children) ro.observe(c);
  }
  setTimeout(stop, 4000);
  return true;
}

export function render(el, m, h) {
  el.classList.add("cv-dock");
  el.style.setProperty("--sc", css(m.stateRGB));
  el.innerHTML = header(m) + citizens(m) + districts(m) + economy(m) + workforce(m) + resources(m) + compare(m) + footer(m);
  el.scrollTop = 0;

  el.querySelector("[data-close]").onclick = () => h.onClose();
  el.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => h.onState(+b.dataset.state)));
  el.querySelector("[data-pedia]").onclick = (e) => { e.preventDefault(); h.onPedia(); };

  // Sites: hover lights the hex on the map, click flies there.
  el.querySelectorAll("[data-site]").forEach((b) => {
    const s = m.sites[+b.dataset.site];
    b.onclick = () => h.onSite(s);
    b.onmouseenter = b.onfocus = () => h.onSiteHover(s);
    b.onmouseleave = b.onblur = () => h.onSiteHover(null);
  });

  // Compare: metric sets and peer links (delegated, the table is re-rendered).
  const cmp = el.querySelector("[data-compare]");
  el.querySelectorAll("[data-set]").forEach((b) => (b.onclick = () => {
    el.querySelectorAll("[data-set]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    cmp.innerHTML = compareTable(m, b.dataset.set);
  }));
  cmp.addEventListener("click", (e) => {
    const b = e.target.closest("[data-peer]");
    if (b) h.onPeer(b.dataset.peer);
  });

  // Tabs scroll to their section; the active tab follows the scroll position.
  const nav = el.querySelector(".cv-tabs");
  const tabs = [...el.querySelectorAll("[data-tab]")];
  const secs = tabs.map((t) => el.querySelector(`[data-sec="${t.dataset.tab}"]`));
  tabs.forEach((t, k) => (t.onclick = () => {
    const top = secs[k].offsetTop - nav.offsetHeight - 4;
    el.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }));
  const spy = () => {
    const y = el.scrollTop + nav.offsetHeight + 24;
    let k = 0;
    secs.forEach((s, j) => { if (s.offsetTop <= y) k = j; });
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) k = secs.length - 1;
    tabs.forEach((t, j) => t.classList.toggle("on", j === k));
  };
  el.onscroll = spy;
  spy();

  // Citizens and districts arrive with their files (each loaded once, on demand).
  const czHost = el.querySelector("[data-citizens]");
  Promise.resolve(h.loadData?.("citizens")).then((data) => {
    if (!czHost.isConnected) return;
    czHost.innerHTML = citizensHtml(m, data ?? null);
    mountCitizens(czHost, m, data);
  }, () => { if (czHost.isConnected) czHost.innerHTML = citizensHtml(m, null); });
  const dHost = el.querySelector("[data-districts]");
  const typeSlot = el.querySelector("[data-ctype]");
  Promise.all([h.loadData?.("districts"), h.loadData?.("military")]).then(([dd, mil]) => {
    if (!dHost.isConnected) return;
    dHost.innerHTML = districtsHtml(m, dd ?? null, mil ?? null);
    typeSlot.innerHTML = badgeHtml(m, dd ?? null);
    h.onDistricts?.(dd ? cityDistricts(dd, mil, m.city.id) : []);
  }, () => { if (dHost.isConnected) dHost.innerHTML = districtsHtml(m, null, null); });

  // Member counties arrive with counties.json (loaded once, on demand).
  const host = el.querySelector("[data-counties]");
  Promise.resolve(h.loadCounties()).then((data) => {
    if (host.isConnected) host.innerHTML = countiesTable(m, data);
  }, () => { if (host.isConnected) host.innerHTML = `<p class="muted cv-note">沒有各地理區表格。</p>`; });
}
