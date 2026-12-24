// The advisors' data model: three "levels" (states, metros, counties) of rows with typed fields, plus the links
// between rows and the hex map (row → highlight, cell → row). Built once from app.data (counties.json optional).
//
//   level = {id, label, noun, rows: [row], fields: [field], field(key), value(row, key),
//            highlight(rows, opts) → app.state.highlight, rowAtCell(cell) → row | null, focus(row), byKey: Map}
//   row   = {key, name, sub, level, ref, v: {fieldKey: value}}
//   field = {key, label, format, unit, higher_is, source, description, lens?, group, derived?}
import { stZh, stList } from "../../../format.js";
import { fin, ratio } from "./util.js";
import { frameBox } from "./frame.js";

const COUNTY_LENS = {
  density: "density", income: "income", home_value: "home", home: "home", rent: "rent", output: "output", poverty: "poverty", median_age: "age",
  elder: "elder", growth: "growth", indigenous: "indigenous", foreign_born: "foreign_born", bachelors: "bachelors", broadband: "broadband",
  commute: "commute", homeownership: "homeownership", vacancy: "vacancy", doctors: "doctors", air: "air", forest: "forest", crop: "farmland",
  developed: "developed", faith: "faith", faith_tradition: "faith_tradition", disasters: "disasters", veterans_pct: "veterans",
};
// County measures we can roll up to states and metros as population-weighted means.
const ROLLUP = ["density", "median_age", "elder", "indigenous", "foreign_born", "veterans_pct", "home", "poverty", "homeownership", "vacancy", "doctors", "air", "bachelors", "broadband", "commute", "faith", "disasters"];
// Shares of land: a town column as is, but a county would need area weights (states.json has its own land mix).
const TOWN_ONLY = ["forest", "crop", "pasture", "developed"];
// Rolled-up means that only approximate the area's true value (a median, a mean of rates or of an index).
const APPROX = new Set(["median_age", "home", "air"]);
// (The U.S. original also summed veterans and armed-forces counts; no such counts exist by town in Taiwan.)
const SUMS = [];
const LAND_KEYS = ["forest", "crop", "pasture", "grass", "shrub", "wetland", "developed"];
export const LAND_LABEL = {
  forest: "森林", crop: "農田", pasture: "牧草地", grass: "草地", shrub: "灌木叢", wetland: "濕地", developed: "建成區",
};
export const LAND_COLOR = {
  forest: "#3f7a3a", crop: "#d2c457", pasture: "#93b852", grass: "#b9b06a", shrub: "#c9a874", wetland: "#4f9a86", developed: "#9a8f9e",
};
export { LAND_KEYS };

export function buildData(app) {
  const { cities = [], states = [], nation = {}, counties, resources, sources = [] } = app.data;
  const w = app.w;
  const grid = w.grid;
  const owner = w.raw.owner;
  const countyOf = w.raw.county || [];
  const n = grid.size;

  // --- cell indexes ---------------------------------------------------------------------------------------------
  const stateCells = new Map();
  const countyCells = new Map();
  for (let i = 0; i < n; i++) {
    const o = owner[i];
    if (!(o >= 0)) continue;
    if (!stateCells.has(o)) stateCells.set(o, []);
    stateCells.get(o).push(i);
    const c = countyOf[i];
    if (c >= 0) {
      if (!countyCells.has(c)) countyCells.set(c, []);
      countyCells.get(c).push(i);
    }
  }
  // cell → metro: footprints, smaller metros first so a bigger metro's majority wins; then every city's own cell.
  const cellMetro = new Map();
  for (let k = cities.length - 1; k >= 0; k--) for (const cell of cities[k].footprint || []) cellMetro.set(cell, cities[k]);
  for (const c of cities) if (c.cell != null) cellMetro.set(c.cell, c);

  const srcTitle = new Map(sources.map((s) => [s.id, s]));
  const nat = nation.nation || {};
  const vintage = nation.vintage || "";
  const countyVintage = counties?.vintage || "";

  // --- fields ---------------------------------------------------------------------------------------------------
  const F = (key, label, format, o = {}) => ({ key, label, format, unit: o.unit || null, higher_is: o.higher_is || "neutral", source: o.source || "", description: o.description || "", lens: o.lens || null, group: o.group || "經濟", derived: !!o.derived });
  // `town` is true for the 368 towns, false for the 22 counties: a few measures are defined differently at each level.
  const econFields = (town) => [
    F("population", "人口", "int", { unit: "人", source: "ris_age", group: "人口", description: "戶籍登記人口（內政部，115年11月）。", lens: "density" }),
    F("growth", "成長率", "signed", { unit: "人口變化", higher_is: "neutral", source: "ris_series", group: "人口", description: "109年底至115年11月的戶籍人口變化。", lens: "growth" }),
    F("gdp", "生產總額", "money", { unit: "元／年", source: "ics2021", description: "工業及服務業場所的全年生產總額，依場所所在地計算（110年普查）。含中間投入，不是 GDP。" }),
    F("gdp_pc", "人均生產總額", "usd", { unit: "元／居民", higher_is: "good", source: "ics2021", description: "生產總額（110年）÷ 戶籍人口（115年）。居民少而工廠或公司多的地方會非常高。", lens: "output" }),
    F("median_income", "所得", "usd", { unit: town ? "每個納稅單位" : "每戶", higher_is: "good", source: town ? "fia_income" : "dgbas_county", group: "繁榮", lens: "income",
      description: town ? "綜合所得稅納稅單位的所得中位數（112年度）。只含有申報的所得，未達申報標準者不在內。" : "家庭每戶可支配所得中位數（主計總處，114年）。與鄉鎮市區採用的報稅所得定義不同，兩層級不可互相比較。" }),
    F("median_rent", "房租", "usd", { unit: "每月租金中位數", source: "lvr", group: "繁榮", description: "實價登錄住宅租賃的每月租金中位數（114年第4季至115年第3季）。成交不到 5 件的地方留白。", lens: "rent" }),
    F("home_value", "房價", "usd", { unit: "住宅總價中位數", source: "lvr", group: "繁榮", description: "實價登錄住宅買賣總價中位數（114年第4季至115年第3季）。成交不到 5 件的地方留白。", lens: "home" }),
    F("affordability", "房價所得比", "ratio", { unit: "年所得", higher_is: "bad", group: "繁榮", description: `住宅總價中位數 ÷ ${town ? "納稅單位所得" : "每戶可支配所得"}中位數：一間典型住宅相當於幾年的所得。與內政部公布的房價所得比算法不同。`, derived: true }),
    F("rent_burden", "租金所得比", "pct", { unit: "租金中位數 × 12 ÷ 所得中位數", higher_is: "bad", source: "lvr", group: "繁榮", description: "每月租金中位數 × 12 ÷ 所得中位數。兩個中位數來自不同的人群，只能粗略參考。" }),
    F("unemployment", "失業率", "pct", { unit: "失業人口 ÷ 勞動力", higher_is: "bad", source: "dgbas_county", group: "繁榮", description: town ? "所屬縣市的失業率（114年）。主計總處沒有鄉鎮市區的失業率，因此同一縣市的數字都相同。" : "失業人口 ÷ 勞動力（主計總處，114年）。" }),
    F("employed", "在地工作者", "int", { unit: "人，依工作地", source: "ics2021", description: "在當地工業及服務業場所工作的人數（110年普查），加上自家農牧業工作者（109年普查）。依工作地點計算，不是居民就業人數。" }),
    ...(nation.yields || []).filter((y) => y.unit !== "usd").map((y) => F(`y_${y.key}`, `${y.label}工作人數`, "int", { unit: "人", source: y.key === "food" ? "agri2020" : "ics2021", group: "產出", description: y.description })),
  ];
  const rollupFields = (town) => (counties ? [...ROLLUP, ...(town ? TOWN_ONLY : [])].map((k) => {
    const f = counties.fields.find((x) => x.key === k);
    if (!f) return null;
    const approx = !town && APPROX.has(k);
    return F(k, f.label + (approx ? " ≈" : ""), f.format, {
      unit: f.unit, higher_is: f.higher_is, source: f.source, group: groupOf(k), lens: COUNTY_LENS[k],
      description: `${f.description || ""}${town || k === "density" ? "" : `縣市數字由各鄉鎮市區以人口加權平均彙整${approx ? "（近似值，不是縣市本身的公布值）" : ""}。`}`,
      derived: !town,
    });
  }).filter(Boolean) : []);

  // --- roll-ups from counties -------------------------------------------------------------------------------------
  const roll = { states: new Map(), metros: new Map() };
  const cRows = [];
  if (counties) {
    const col = Object.fromEntries(counties.columns.map((k, j) => [k, j]));
    counties.rows.forEach((r, i) => cRows.push({ r, i }));
    const add = (map, key, r) => {
      if (key == null) return;
      let a = map.get(key);
      if (!a) map.set(key, (a = { pop: 0, land: 0, s: {}, wt: {}, n: {}, d: {}, dn: {}, dp: {}, zp: {} }));
      const pop = r[col.population];
      if (fin(pop)) a.pop += pop;
      if (fin(r[col.land_km2])) a.land += r[col.land_km2];
      for (const k of [...ROLLUP, ...TOWN_ONLY]) {
        if (k === "density") continue;
        const v = r[col[k]];
        if (fin(v) && fin(pop) && pop > 0) {
          a.s[k] = (a.s[k] || 0) + v * pop;
          a.wt[k] = (a.wt[k] || 0) + pop;
        }
      }
      for (const [n, p] of SUMS) {
        if (col[n] == null) continue;
        const c = r[col[n]], s = col[p] != null ? r[col[p]] : null;
        if (!fin(c)) continue;
        a.n[n] = (a.n[n] || 0) + c;
        // A county with a zero count (share 0) has no implied base: it is estimated from its population at the
        // base-to-population ratio of the other counties (if every county is zero the share stays null, not 0).
        if (fin(s) && s > 0) {
          a.d[n] = (a.d[n] || 0) + c / s;
          a.dn[n] = (a.dn[n] || 0) + c;
          if (fin(pop)) a.dp[n] = (a.dp[n] || 0) + pop;
        } else if (c === 0 && fin(pop)) a.zp[n] = (a.zp[n] || 0) + pop;
      }
    };
    for (const { r } of cRows) {
      add(roll.states, r[col.state], r);
      add(roll.metros, r[col.cbsa], r);
    }
  }
  const rolled = (map, key) => {
    const a = map.get(key);
    const out = {};
    if (!a) return out;
    out.density = a.land > 0 ? a.pop / a.land : null;
    out.land_km2 = a.land || null;
    for (const k of [...ROLLUP, ...TOWN_ONLY]) if (k !== "density") out[k] = a.wt[k] ? a.s[k] / a.wt[k] : null;
    for (const [n, p] of SUMS) {
      out[n] = a.n[n] ?? null;
      const zeroBase = a.zp[n] && a.dp[n] ? (a.zp[n] * a.d[n]) / a.dp[n] : 0;
      out[p] = a.d[n] > 0 ? a.dn[n] / (a.d[n] + zeroBase) : null;
    }
    return out;
  };

  const econValues = (o) => ({
    population: o.population ?? null,
    growth: o.growth ?? null,
    gdp: o.gdp ?? o.yields?.gold ?? null,
    gdp_pc: ratio(o.gdp ?? o.yields?.gold, o.population),
    median_income: o.median_income ?? null,
    median_rent: o.median_rent ?? null,
    home_value: o.home_value ?? null,
    affordability: ratio(o.home_value, o.median_income),
    rent_burden: o.rent_burden ?? null,
    unemployment: o.unemployment ?? null,
    employed: o.employed ?? null,
    ...Object.fromEntries((nation.yields || []).filter((y) => y.unit !== "usd").map((y) => [`y_${y.key}`, o.yields?.[y.key] ?? null])),
  });

  // --- resources by place ---------------------------------------------------------------------------------------
  const items = resources?.items || [];
  const typeById = new Map((resources?.types || []).map((t) => [t.id, t]));
  const mwByMetro = new Map();
  items.forEach((it) => {
    if (typeById.get(it.type)?.unit !== "MW" || !fin(it.value) || !it.cbsa) return;
    mwByMetro.set(it.cbsa, (mwByMetro.get(it.cbsa) || 0) + it.value);
  });

  // --- states ---------------------------------------------------------------------------------------------------
  const stateRows = (Array.isArray(states) ? states : []).map((s, idx) => ({
    key: s.abbr, name: s.name, sub: "", name_en: s.name_en, level: "states", ref: idx,
    v: {
      name: s.name, abbr: s.abbr, ...econValues(s), ...rolled(roll.states, s.abbr),
      ...Object.fromEntries(LAND_KEYS.map((k) => [`land_${k}`, s.land?.[k] ?? null])),
      energy_mw: s.energy ? s.energy.total : null,
    },
  }));
  const landFields = LAND_KEYS.map((k) => F(`land_${k}`, LAND_LABEL[k], "pct", { unit: "占土地比例", source: "worldcover", group: "土地", description: `${LAND_LABEL[k].toLowerCase()}占土地的比例（ESA WorldCover 與國土利用調查，該地區各六角格的平均）。`, lens: k === "forest" ? "forest" : k === "developed" ? "developed" : null }));
  const energyField = F("energy_mw", "已標示電力", "mw", { unit: "已標示場址的 MW", source: "taipower_units", group: "能源", description: "地圖上標示為資源的發電場址容量（各類型皆須超過規模門檻），並非總發電容量。" });
  const states_ = makeLevel({
    id: "states", label: "縣市", noun: "縣市",
    rows: stateRows,
    fields: [F("name", "縣市", "text", { group: "名稱" }), ...econFields(false), ...rollupFields(false), F("land_km2", "土地面積", "km2", { unit: "km²", source: "moi_boundary", group: "土地", derived: true }), ...landFields, energyField],
    highlight: (rows) => ({ states: new Set(rows.map((r) => r.ref)) }),
    rowAtCell: (cell, byKey) => (owner[cell] >= 0 ? stateRows[owner[cell]] || null : null),
    focus: (row) => app.selectState(row.ref, { fly: true }),
    cellsOf: (row) => stateCells.get(row.ref) || [],
  });

  // --- metros ---------------------------------------------------------------------------------------------------
  const metroRows = cities.map((c) => ({
    key: c.id, name: c.name, name_en: c.full_en || c.name_en, sub: stList(c.states), level: "metros", ref: c,
    v: {
      name: c.name, states: stList(c.states), kind: c.kind || "",
      ...econValues(c), ...rolled(roll.metros, c.id), energy_mw: mwByMetro.get(c.id) ?? 0,
    },
  }));
  const metroByCity = new Map(metroRows.map((r) => [r.ref, r]));
  const metros = makeLevel({
    id: "metros", label: "鄉鎮市區", noun: "鄉鎮市區",
    rows: metroRows,
    fields: [F("name", "鄉鎮市區", "text", { group: "名稱" }), F("states", "縣市", "text", { group: "名稱" }), F("kind", "類型", "text", { group: "名稱", description: "市轄區（六都與省轄市的區）、縣轄市、鎮、鄉。" }), ...econFields(true), ...rollupFields(true), F("land_km2", "土地面積", "km2", { unit: "km²", source: "moi_boundary", group: "土地", derived: true }), energyField],
    highlight: (rows, o = {}) => {
      const cells = new Set();
      for (const r of rows) for (const c of r.ref.footprint || [r.ref.cell]) cells.add(c);
      return { cells, cities: rows.length <= (o.ringMax ?? 30) ? new Set(rows.map((r) => r.key)) : undefined };
    },
    rowAtCell: (cell) => { const c = cellMetro.get(cell); return c ? metroByCity.get(c) : null; },
    focus: (row) => app.selectCity(row.ref, { fly: true }),
    cellsOf: (row) => row.ref.footprint || [row.ref.cell],
  });

  // --- counties ---------------------------------------------------------------------------------------------------
  let counties_ = null;
  if (counties) {
    const cols = counties.columns;
    const cityName = new Map(cities.map((c) => [c.id, c.name]));
    // counties.json carries the faith_tradition category id; tables and filters read better with its name.
    const tradName = new Map((app.lensById?.get("faith_tradition")?.categories || []).map((c) => [c.id, c.name]));
    const countyRows = cRows.map(({ r, i }) => {
      const v = {};
      cols.forEach((k, j) => (v[k] = r[j]));
      v.metro = v.cbsa ? cityName.get(v.cbsa) || null : null;
      if (v.faith_tradition != null) v.faith_tradition = tradName.get(v.faith_tradition) || v.faith_tradition;
      return { key: v.geoid, name: shortCounty(v.name), full: v.name, sub: v.state = stZh(v.state), level: "counties", ref: i, v };
    });
    // counties.json rows follow world.json counties; map by geoid anyway in case they ever diverge.
    const worldIdx = new Map((w.raw.counties || []).map((c, k) => [c.geoid, k]));
    for (const row of countyRows) row.ref = worldIdx.get(row.key) ?? row.ref;
    const rowByWorld = new Map(countyRows.map((r) => [r.ref, r]));
    // Counties smaller than a hex own no cell: counties.json `cell` (the hex nearest the county's centre) stands in.
    const cellsOfRow = (r) => countyCells.get(r.ref) || (Number.isInteger(r.v.cell) ? [r.v.cell] : []);
    const fields = counties.fields.filter((f) => f.key !== "cbsa" && f.key !== "geoid" && f.key !== "cell").map((f) => ({
      ...F(f.key, f.key === "name" ? "鄉鎮市區" : f.label, f.format, { unit: f.unit, higher_is: f.higher_is, source: f.source, description: f.description, lens: COUNTY_LENS[f.key], group: groupOf(f.key) }),
    }));
    counties_ = makeLevel({
      id: "counties", label: "鄉鎮市區", noun: "鄉鎮市區",
      rows: countyRows, fields,
      highlight: (rows) => {
        const cells = new Set();
        for (const r of rows) for (const c of cellsOfRow(r)) cells.add(c);
        return { cells };
      },
      rowAtCell: (cell) => (countyOf[cell] >= 0 ? rowByWorld.get(countyOf[cell]) || null : null),
      focus: (row) => {
        let cells = cellsOfRow(row);
        // A county smaller than a hex owns no cell: frame its metro instead, or open its state.
        if (!cells.length && row.v.cbsa) cells = cities.find((c) => c.id === row.v.cbsa)?.footprint || [];
        if (!cells.length) return app.selectState(String(row.v.geoid).slice(0, 2), { fly: true });
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const c of cells) {
          const x = grid.cx(c), y = grid.cy(c);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        const R = grid.R * 6;
        frameBox(app, { x0: x0 - R, y0: y0 - R, x1: x1 + R, y1: y1 + R }, { pad: 24, maxScale: 2.4 });
      },
      cellsOf: (row) => cellsOfRow(row),
    });
  }

  const countiesOffMap = counties_ ? counties_.rows.filter((r) => !counties_.cellsOf(r).length).length : 0; // no hex, not even a stand-in
  return {
    app, nation, nat, vintage, countyVintage, countiesOffMap,
    levels: { states: states_, metros, counties: counties_ },
    stateCells, countyCells, cellMetro, metroByCity,
    items, typeById,
    source: (id) => srcTitle.get(id) || null,
  };
}

/** "Los Angeles County" → "Los Angeles Co.", "Orleans Parish" → "Orleans Par." (tables and chart labels). */
export function shortCounty(name) {
  return String(name || "");
}

function groupOf(k) {
  if (["population", "density", "median_age", "elder", "indigenous", "foreign_born", "growth", "veterans_pct"].includes(k)) return "人口";
  if (["income", "home_value", "home", "rent", "poverty", "homeownership", "vacancy", "output"].includes(k)) return "繁榮";
  if (["bachelors", "broadband"].includes(k)) return "知識";
  if (["commute", "doctors", "air"].includes(k)) return "日常生活";
  if (["forest", "crop", "pasture", "developed", "land_km2"].includes(k)) return "土地";
  if (["name", "state", "metro"].includes(k)) return "名稱";
  if (["faith", "faith_tradition"].includes(k)) return "信仰";
  if (["disasters"].includes(k)) return "災害";
  return "其他";
}

function makeLevel(def) {
  const fieldByKey = new Map(def.fields.map((f) => [f.key, f]));
  const byKey = new Map(def.rows.map((r) => [r.key, r]));
  return {
    ...def,
    byKey,
    field: (k) => fieldByKey.get(k) || null,
    value: (row, k) => row.v[k] ?? null,
    numericFields: () => def.fields.filter((f) => f.format !== "text"),
    /** Add fields after the fact (optional files that load on demand); a key already present is skipped. */
    addFields(list) {
      for (const f of list) {
        if (fieldByKey.has(f.key)) continue;
        def.fields.push(f);
        fieldByKey.set(f.key, f);
      }
    },
  };
}

// --- fields from files that load on demand ------------------------------------------------------------------------
// extendData(data, names) loads the named files (districts, citizens) through app.loadData and adds their
// columns to the levels once per data model. Missing files (null) add nothing. Returns the loaded files by name.
const F4 = (key, label, format, o = {}) => ({ key, label, format, unit: o.unit || null, higher_is: o.higher_is || "neutral", source: o.source || "", description: o.description || "", lens: o.lens || null, group: o.group || "其他", derived: !!o.derived });

export async function extendData(data, names) {
  const app = data.app;
  const files = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await app.loadData(n).catch(() => null)])));
  data.extended ??= new Set();
  for (const n of names) {
    if (data.extended.has(n) || !files[n]) continue;
    data.extended.add(n);
    try {
      if (n === "districts") extendDistricts(data, files[n]);
      if (n === "citizens") extendCitizens(data, files[n]);
    } catch (err) {
      console.error(`advisors: could not add the ${n} columns`, err);
    }
  }
  return files;
}

function extendDistricts(data, d) {
  const { metros } = data.levels;
  const cat = new Map((d.catalog || []).map((c) => [c.id, c]));
  const vint = d.vintage || "";
  metros.addFields([
    F4("city_type", "地方類型", "text", { source: "nlsc_landuse", group: "特區", description: `依比例最突出的特區用地命名（${vint}）。空白表示沒有特區符合條件。` }),
    F4("districts", "特區", "text", { source: "nlsc_landuse", group: "特區", description: `該鄉鎮市區符合條件的特區，由強到弱。${d.rule?.text || ""}` }),
    F4("n_districts", "特區數量", "int", { source: "nlsc_landuse", group: "特區", description: "符合規則的特區數量（最多 5 個）。" }),
    F4("built_ha", "建成區面積", "int", { unit: "公頃", source: "nlsc_landuse", group: "特區", description: `用來計算特區比例的建成區面積（${vint}）。` }),
    F4("top_use", "最突出的用地", "text", { source: "nlsc_landuse", group: "特區", description: "占建成區的比例相對於全國最突出的用地類別。" }),
    F4("top_lq", "該用地集中度", "lq", { unit: "× 全國占比", source: "nlsc_landuse", group: "特區", description: "最突出用地占當地建成區的比例 ÷ 同類用地占全國建成區的比例。" }),
  ]);
  for (const r of metros.rows) {
    const c = d.cities?.[r.key];
    const top = c?.top?.[0];
    Object.assign(r.v, {
      city_type: c?.badge?.label ?? null,
      districts: c ? (c.districts || []).map((x) => cat.get(x.id)?.name || x.id).join("、") || null : null,
      n_districts: c ? (c.districts || []).length : null,
      built_ha: c?.emp ?? null,
      top_use: top ? d.industries?.[top.naics]?.title || top.naics : null,
      top_lq: top?.lq ?? null,
    });
  }
}

// Citizens: a few telling shares of each row (the City View draws the whole mix as person icons).
const CZ = [
  ["workforce", "engineer", "工程師與專業技術人員"], ["workforce", "healer", "醫療照護人員"], ["workforce", "service", "餐飲、住宿與生活服務人員"],
  ["workforce", "farmer", "農牧業人員"], ["workforce", "builder", "營造人員"], ["workforce", "maker", "工廠、運輸與水電人員"],
  ["age", "child", "兒童"], ["age", "young", "青年"],
  ["commute", "walk", "在本鄉鎮市區工作"], ["commute", "transit", "在同縣市其他鄉鎮市區工作"],
  ["education", "graduate", "研究所學位"],
];
function extendCitizens(data, cz) {
  const { metros } = data.levels;
  const vint = cz.vintage || "";
  const label = new Map(Object.entries(cz.groups || {}).flatMap(([row, list]) => list.map((g) => [`${row}.${g.key}`, g.label])));
  const rowDesc = cz.rows || {};
  const grp = { workforce: "市民：職業", age: "市民：年齡", commute: "市民：通勤", education: "市民：教育" };
  const src = { workforce: "ics2021", age: "ris_age", commute: "census2020", education: "ris_edu" };
  metros.addFields([
    ...CZ.map(([row, key, lbl]) => F4(`cz_${key}`, lbl, "pct", {
      unit: "占比", source: src[row], group: grp[row],
      description: `${label.get(`${row}.${key}`) || lbl}的占比（分母：${rowDesc[row] || row}；${vint}）。${row === "workforce" ? "鄉鎮市區的行業別為本站推估值。" : ""}`,
    })),
    F4("cz_specialist", "比例最突出的市民", "text", { source: "ics2021", group: "市民", description: `與全國占比相比最突出的類別（至少 1.5 倍）。${cz.rule?.text || ""}` }),
  ]);
  for (const r of metros.rows) {
    const c = cz.cities?.[r.key];
    for (const [row, key] of CZ) r.v[`cz_${key}`] = c?.[row]?.shares?.[key] ?? null;
    const sp = (c?.specialists || []).find((s) => s.ratio >= 1);
    r.v.cz_specialist = sp ? `${label.get(`${sp.row}.${sp.key}`) || sp.key} ×${sp.ratio.toFixed(1)}${c.reliable === false ? "（人口少，粗略值）" : ""}` : null;
  }
}

/** The highlight for a set of rows of one level, with defaults (gold outline, other land dimmed when asked). */
export function rowsHighlight(level, rows, opts = {}) {
  if (!level || !rows || !rows.length) return null;
  const one = rows.length === 1 ? rows[0] : null;
  const label = opts.label ?? (one ? (one.level === "states" ? one.name : `${one.sub ? `${one.sub} ` : ""}${one.full || one.name}`) : "");
  return { ...level.highlight(rows, opts), dimOthers: !!opts.dim, color: opts.color, label };
}
