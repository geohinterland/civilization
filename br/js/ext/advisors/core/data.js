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

const COUNTY_LENS = Object.fromEntries(["density", "growth", "elder", "urban", "race", "brown", "black", "indigenous", "outstate", "foreign_born", "income", "wage", "output", "unemployment", "poverty", "bolsa", "cropv", "price", "rent", "bachelors", "highschool", "illiterate", "students", "net", "homeownership", "apartment", "sewer", "beds", "homicide", "roaddeath", "cars", "motos", "transit", "longcommute", "turnout", "flood", "dry", "faith_tradition", "catholic", "evangelical", "norel", "afro", "forest", "loss", "fire", "tiland", "uc", "cattle", "grassland", "shrub", "wetland", "developed"].map((k) => [k, k]).concat([["median_age", "age"], ["crop", "farmland"]]));
// County measures we can roll up to states and metros as population-weighted means.
const ROLLUP = ["density", "median_age", "elder", "child", "urban", "white", "brown", "black", "indigenous", "asian", "outstate", "northeast", "foreign_born", "poverty", "rich", "bolsa", "homeownership", "renters", "apartment", "sewer", "trash", "bachelors", "highschool", "noqual", "illiterate", "students", "net", "beds", "homicide", "roaddeath", "cars", "motos", "transit", "walk", "longcommute", "turnout", "catholic", "evangelical", "norel", "afro", "spiritist"];
// Shares of land: a town column as is, but a county would need area weights (states.json has its own land mix).
const TOWN_ONLY = ["cropv", "forest", "shrub", "grassland", "crop", "wetland", "developed", "loss", "fire", "tiland", "uc", "cattle", "price", "rent"];
// Rolled-up means that only approximate the area's true value (a median, a mean of rates or of an index).
const APPROX = new Set(["median_age"]);
// (The U.S. original also summed veteran counts; here their shares are averaged by population.)
const SUMS = [];
const LAND_KEYS = ["forest", "crop", "pasture", "grass", "shrub", "wetland", "developed"];
export const LAND_LABEL = {
  forest: "森林", crop: "農田", pasture: "牧草地", grass: "天然草原", shrub: "灌木叢", wetland: "濕地", developed: "建成區",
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
    F("population", "人口", "int", { unit: "人", source: "ibge_pop", group: "人口", description: "2026年7月1日的官方推估人口。", lens: "density" }),
    F("growth", "成長率", "signed", { unit: "人口變化", higher_is: "neutral", source: "censo", group: "人口", description: "2010年與2022年兩次普查之間的人口變化。", lens: "growth" }),
    F("gdp", "GDP", "money", { unit: "里爾／年", source: "pib", description: "2023年國內生產毛額，由官方公布的各市數字加總。" }),
    F("gdp_pc", "人均 GDP", "usd", { unit: "里爾／居民", higher_is: "good", source: "pib", description: "GDP（2023年）÷ 居民人數（2026年）。", lens: "output" }),
    F("median_income", "每人所得", "usd", { unit: "里爾／月，每人平均", higher_is: "good", source: "censo", group: "繁榮", lens: "income",
      description: "每人每月家戶所得的平均值（2022年人口普查）。這是平均數，不是中位數。" }),
    F("home_value", "平均月薪", "usd", { unit: "里爾／月，正式工作", higher_is: "good", source: "cempre", group: "繁榮", description: "登記企業與機構受僱者的平均月薪（2024年），依工作地點計算。", lens: "wage" }),
    F("price_m2", "房價", "usd", { unit: "里爾／平方公尺", source: "fipezap", group: "繁榮", description: "2025年12月售屋廣告的平均開價。只有 56 個城市，空白表示沒有公布；州的數字是州內這些城市的人口加權平均。", lens: "price" }),
    F("median_rent", "房租", "usd", { unit: "50 ㎡住宅的月租", source: "fipezap", group: "繁榮", description: "2025年12月招租廣告的每平方公尺開價乘以 50 平方公尺。只取得 20 個城市，空白表示沒有資料。", lens: "rent" }),
    F("rent_burden", "租金負擔", "pct", { unit: "月租 ÷ 平均月薪", higher_is: "bad", source: "fipezap", group: "繁榮", description: "50 平方公尺住宅的月租（2025年12月開價）÷ 當地正式工作的平均月薪（2024年）。州與全國只計有房租資料的地理區。", derived: true }),
    F("unemployment", "失業率", "pct", { unit: "失業人口 ÷ 勞動力", higher_is: "bad", source: "censo", group: "繁榮", lens: "unemployment", description: "14 歲以上勞動力中失業者的比例（2022年人口普查）。" }),
    F("employed", "有工作的居民", "int", { unit: "人，依居住地", source: "censo", description: "住在當地、有工作的人數（2022年人口普查）。" }),
    ...(nation.yields || []).filter((y) => y.unit !== "usd").map((y) => F(`y_${y.key}`, `${y.label}工作人數`, "int", { unit: "人", source: "censo", group: "產出", description: y.description })),
  ];
  const rollupFields = (town) => (counties ? [...ROLLUP, ...(town ? TOWN_ONLY : [])].map((k) => {
    const f = counties.fields.find((x) => x.key === k);
    if (!f) return null;
    const approx = !town && APPROX.has(k);
    return F(k, f.label + (approx ? " ≈" : ""), f.format, {
      unit: f.unit, higher_is: f.higher_is, source: f.source, group: groupOf(k), lens: COUNTY_LENS[k],
      description: `${f.description || ""}${town || k === "density" ? "" : `州的數字由各地理區以人口加權平均彙整${approx ? "（近似值，不是州本身的公布值）" : ""}。`}`,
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
    price_m2: o.price_m2 ?? null,
    home_value: o.home_value ?? null,
    affordability: fin(o.home_value) ? null : null,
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
  const landFields = LAND_KEYS.map((k) => F(`land_${k}`, LAND_LABEL[k], "pct", { unit: "占土地比例", source: "worldcover", group: "土地", description: `${LAND_LABEL[k].toLowerCase()}占土地的比例（ESA WorldCover，該地區各六角格的平均）。`, lens: k === "forest" ? "forest" : k === "developed" ? "developed" : null }));
  const energyField = F("energy_mw", "發電容量", "mw", { unit: "MW", source: "aneel", group: "能源", description: "州的數字是州內全部營運中的發電容量；地理區只計地圖上標示的大型電廠。" });
  const states_ = makeLevel({
    id: "states", label: "州", noun: "州",
    rows: stateRows,
    fields: [F("name", "州", "text", { group: "名稱" }), ...econFields(false), ...rollupFields(false), F("land_km2", "土地面積", "km2", { unit: "km²", source: "ibge_geo", group: "土地", derived: true }), ...landFields, energyField],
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
    id: "metros", label: "地理區", noun: "地理區",
    rows: metroRows,
    fields: [F("name", "地理區", "text", { group: "名稱" }), F("states", "州", "text", { group: "名稱" }), F("kind", "類型", "text", { group: "名稱", description: "依人口密度粗分：都會型、城市型、城鄉型與鄉村型。這是本站的分類。" }), ...econFields(true), ...rollupFields(true), F("land_km2", "土地面積", "km2", { unit: "km²", source: "ibge_geo", group: "土地", derived: true }), energyField],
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
    const raceName = new Map((app.lensById?.get("race")?.categories || []).map((c) => [c.id, c.name]));
    const countyRows = cRows.map(({ r, i }) => {
      const v = {};
      cols.forEach((k, j) => (v[k] = r[j]));
      v.metro = v.cbsa ? cityName.get(v.cbsa) || null : null;
      if (v.faith_tradition != null) v.faith_tradition = tradName.get(v.faith_tradition) || v.faith_tradition;
      if (v.race != null) v.race = raceName.get(v.race) || v.race;
      return { key: v.geoid, name: shortCounty(v.name), full: v.name, sub: v.state = stZh(v.state), level: "counties", ref: i, v };
    });
    // counties.json rows follow world.json counties; map by geoid anyway in case they ever diverge.
    const worldIdx = new Map((w.raw.counties || []).map((c, k) => [c.geoid, k]));
    for (const row of countyRows) row.ref = worldIdx.get(row.key) ?? row.ref;
    const rowByWorld = new Map(countyRows.map((r) => [r.ref, r]));
    // Counties smaller than a hex own no cell: counties.json `cell` (the hex nearest the county's centre) stands in.
    const cellsOfRow = (r) => countyCells.get(r.ref) || (Number.isInteger(r.v.cell) ? [r.v.cell] : []);
    const fields = counties.fields.filter((f) => f.key !== "cbsa" && f.key !== "geoid" && f.key !== "cell").map((f) => ({
      ...F(f.key, f.key === "name" ? "地理區" : f.label, f.format, { unit: f.unit, higher_is: f.higher_is, source: f.source, description: f.description, lens: COUNTY_LENS[f.key], group: groupOf(f.key) }),
    }));
    counties_ = makeLevel({
      id: "counties", label: "地理區", noun: "地理區",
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
  if (["population", "density", "growth", "median_age", "elder", "child", "urban", "race", "white", "brown", "black", "indigenous", "asian", "outstate", "northeast", "foreign_born"].includes(k)) return "人口";
  if (["income", "wage", "home_value", "output", "unemployment", "poverty", "rich", "bolsa", "bf_n", "cropv", "price", "rent"].includes(k)) return "繁榮";
  if (["bachelors", "highschool", "noqual", "illiterate", "students", "stud_n", "net"].includes(k)) return "知識";
  if (["homeownership", "renters", "apartment", "sewer", "trash", "nfav", "beds", "bed_n", "homicide", "roaddeath", "cars", "motos", "transit", "walk", "longcommute", "turnout", "flood", "dry", "disasters"].includes(k)) return "日常生活";
  if (["faith_tradition", "catholic", "evangelical", "norel", "afro", "spiritist"].includes(k)) return "信仰";
  if (["forest", "shrub", "grassland", "crop", "wetland", "developed", "loss", "fire", "tiland", "uc", "cattle", "cattle_n", "pigs_n", "soy", "cane", "coffee", "land_km2"].includes(k)) return "土地";
  if (["name", "state", "metro"].includes(k)) return "名稱";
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
      if (n === "military") extendMilitary(data, files[n]);
      if (n === "districts") extendDistricts(data, files[n]);
      if (n === "citizens") extendCitizens(data, files[n]);
    } catch (err) {
      console.error(`advisors: could not add the ${n} columns`, err);
    }
  }
  return files;
}

function extendMilitary(data, mil) {
  const { states, metros } = data.levels;
  const count = (k) => { const m = new Map(); for (const it of mil.installations || []) if (it[k]) m.set(it[k], (m.get(it[k]) || 0) + 1); return m; };
  const byState = count("state"), byMetro = count("cbsa");
  const place = new Map((mil.places || []).map((p) => [p.id, p]));
  const fields = () => [
    F4("installations", "標示的基地", "int", { unit: "處", source: "curated", group: "軍事", description: "本站挑選並標示在地圖上的主要基地數，不是完整清單。" }),
  ];
  states.addFields(fields());
  for (const r of states.rows) { const s = mil.states?.[r.key]; Object.assign(r.v, { installations: byState.get(r.key) || 0 }); }
  metros.addFields([...fields(), F4("encampment", "駐軍等級", "text", { source: "curated", group: "軍事", description: mil.rule || "" })]);
  for (const r of metros.rows) {
    const p = place.get(r.key), c = mil.cities?.[r.key];
    Object.assign(r.v, { installations: byMetro.get(r.key) || 0, encampment: c ? (c.tier === "fortress" ? "要塞" : "駐軍城") : null });
  }
}

function extendDistricts(data, d) {
  const { metros } = data.levels;
  const cat = new Map((d.catalog || []).map((c) => [c.id, c]));
  const vint = d.vintage || "";
  metros.addFields([
    F4("city_type", "地方類型", "text", { source: "censo", group: "特區", description: `依比例最突出的特區命名（${vint}）。空白表示沒有特區符合條件。` }),
    F4("districts", "特區", "text", { source: "censo", group: "特區", description: `該地理區符合條件的特區，由強到弱。${d.rule?.text || ""}` }),
    F4("n_districts", "特區數量", "int", { source: "censo", group: "特區", description: "符合規則的特區數量（最多 5 個）。" }),
    F4("jobs_bres", "有工作的居民", "int", { unit: "人", source: "censo", group: "特區", description: `用來計算特區比例的就業數（${vint}）。` }),
    F4("top_industry", "最專精的產業", "text", { source: "censo", group: "特區", description: "區位商數最高且至少有一定規模的細分產業。" }),
    F4("top_lq", "該產業區位商數", "lq", { unit: "× 全國占比", source: "censo", group: "特區", description: "最專精產業占當地就業居民的比例 ÷ 全國比例。" }),
  ]);
  for (const r of metros.rows) {
    const c = d.cities?.[r.key];
    const top = c?.top?.[0];
    Object.assign(r.v, {
      city_type: c?.badge?.label ?? null,
      districts: c ? (c.districts || []).map((x) => cat.get(x.id)?.name || x.id).join("、") || null : null,
      n_districts: c ? (c.districts || []).length : null,
      jobs_bres: c?.emp ?? null,
      top_industry: top ? d.industries?.[top.naics]?.title || top.naics : null,
      top_lq: top?.lq ?? null,
    });
  }
}

// Citizens: a few telling shares of each row (the City View draws the whole mix as person icons).
const CZ = [
  ["workforce", "executive", "公務與專業人員"], ["workforce", "engineer", "資訊與通訊人員"], ["workforce", "healer", "醫療與社工人員"], ["workforce", "service", "餐飲與家事服務人員"],
  ["workforce", "farmer", "農林漁牧人員"], ["workforce", "builder", "營造人員"], ["workforce", "maker", "工礦與運輸人員"],
  ["age", "young", "青年"],
  ["commute", "drove_alone", "汽車通勤"], ["commute", "transit", "大眾運輸通勤"], ["commute", "walk", "步行通勤"], ["commute", "carpool", "機車通勤"],
  ["education", "less_than_hs", "未完成基礎教育"], ["nativity", "born_in_state", "在本州出生"], ["nativity", "other_state", "在其他大區出生"], ["nativity", "foreign_born", "在國外出生"],
];
function extendCitizens(data, cz) {
  const { metros } = data.levels;
  const vint = cz.vintage || "";
  const label = new Map(Object.entries(cz.groups || {}).flatMap(([row, list]) => list.map((g) => [`${row}.${g.key}`, g.label])));
  const rowDesc = cz.rows || {};
  const grp = { workforce: "市民：職業", age: "市民：年齡", commute: "市民：通勤", education: "市民：教育", nativity: "市民：出生地" };
  const src = { workforce: "censo", age: "censo", commute: "censo", education: "censo", nativity: "censo" };
  metros.addFields([
    ...CZ.map(([row, key, lbl]) => F4(`cz_${key}`, lbl, "pct", {
      unit: "占比", source: src[row], group: grp[row],
      description: `${label.get(`${row}.${key}`) || lbl}的占比（分母：${rowDesc[row] || row}；${vint}）。`,
    })),
    F4("cz_specialist", "比例最突出的市民", "text", { source: "censo", group: "市民", description: `與全國占比相比最突出的類別（至少 1.5 倍）。${cz.rule?.text || ""}` }),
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
