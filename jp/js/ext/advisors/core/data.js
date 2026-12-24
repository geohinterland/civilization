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
  density: "density", income: "income", home_value: "home", home: "home", rent: "rent", output: "output", unemployment: "unemployment", poverty: "poverty", median_age: "age",
  elder: "elder", growth: "growth", foreign_born: "foreign_born", bachelors: "bachelors", wfh: "wfh", commute: "commute", drive: "drive", transit: "transit", vacancy: "vacancy", fiscal: "fiscal", disasters: "disasters", homeownership: "homeownership",
  health: "health", air: "air", forest: "forest", grassland: "grassland", crop: "farmland", developed: "developed", faith: "faith", faith_tradition: "faith_tradition",
};
// County measures we can roll up to states and metros as population-weighted means.
const ROLLUP = ["density", "median_age", "elder", "child", "foreign_born", "income", "poverty", "fiscal", "homeownership", "vacancy", "health", "air", "bachelors", "noqual", "wfh", "commute", "drive", "transit", "rail", "bike", "walk", "outflow", "disasters"];
// Shares of land: a town column as is, but a county would need area weights (states.json has its own land mix).
const TOWN_ONLY = ["forest", "grassland", "crop", "developed", "business", "shops", "eats", "faith"];
// Rolled-up means that only approximate the area's true value (a median, a mean of rates or of an index).
const APPROX = new Set(["median_age", "air", "commute", "fiscal", "vacancy"]);
// (The U.S. original also summed veteran counts; here their shares are averaged by population.)
const SUMS = [];
const LAND_KEYS = ["forest", "crop", "pasture", "grass", "shrub", "wetland", "developed"];
export const LAND_LABEL = {
  forest: "森林", crop: "農田", pasture: "草地與牧場", grass: "高地草原", shrub: "灌木叢", wetland: "濕地", developed: "建成區",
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
    F("population", "人口", "int", { unit: "人", source: "census25", group: "人口", description: "2025 年 10 月 1 日國勢調查人口。", lens: "density" }),
    F("growth", "成長率", "signed", { unit: "人口變化", higher_is: "neutral", source: "census25", group: "人口", description: "2015 至 2025 年國勢調查的人口變化。福島縣 6 個町村因核災撤離，2015 年人口趨近於零，不計算。", lens: "growth" }),
    F("gdp", "產值", "money", { unit: "日圓／年", source: "econ21", description: "2020 年純附加價值（經濟普查），按事業所所在地計算，不含政府機關與個人農家。日本沒有公布市區町村的 GDP。" }),
    F("gdp_pc", "人均產值", "usd", { unit: "日圓／居民", higher_is: "good", source: "econ21", description: "純附加價值（2020年）÷ 居民人數（2025年）。居民少而公司多的地方會非常高，例如千代田區。", lens: "output" }),
    F("median_income", "課稅所得", "usd", { unit: "日圓，每位納稅人", higher_is: "good", source: "mic_tax", group: "繁榮", lens: "income",
      description: "每位納稅義務人的平均課稅所得（總務省，2024年度）。是平均值，不是中位數。" }),
    F("median_rent", "房租", "usd", { unit: "平均月租金", source: "housing23", group: "繁榮", description: "租屋家戶的平均月租金（2023年住宅土地統計調查）。人口較少的町村沒有公布。", lens: "rent" }),
    F("home_value", "住宅地價", "usd", { unit: "日圓／平方公尺", source: "landprice", group: "繁榮", description: "住宅用地每平方公尺的平均價格（2026年地價公示與都道府縣地價調查）。", lens: "home" }),
    F("affordability", "買地年數", "ratio", { unit: "年", higher_is: "bad", group: "繁榮", description: "住宅地價 × 100 平方公尺 ÷ 平均課稅所得：買下 100 平方公尺（約 30 坪）住宅用地，相當於幾年的課稅所得。不含房屋。", derived: true }),
    F("rent_burden", "房租負擔", "pct", { unit: "平均月租 × 12 ÷ 課稅所得", higher_is: "bad", source: "housing23", group: "繁榮", description: "平均月租金 × 12 ÷ 每位納稅人平均課稅所得。兩個數字來自不同的人群，只能粗略參考。" }),
    F("unemployment", "失業率", "pct", { unit: "失業人口 ÷ 勞動力", higher_is: "bad", source: "census20", group: "繁榮", lens: "unemployment", description: "完全失業者 ÷ 勞動力（2020年國勢調查）。" }),
    F("employed", "在地工作者", "int", { unit: "人，依工作地", source: "econ21", description: "在當地工作的人數（2021年經濟普查），加上國勢調查中的農林漁業就業者。按工作地計算，不是居民就業人數。" }),
    ...(nation.yields || []).filter((y) => y.unit !== "usd").map((y) => F(`y_${y.key}`, `${y.label}工作人數`, "int", { unit: "人", source: y.key === "food" ? "census20" : "econ21", group: "產出", description: y.description })),
  ];
  const rollupFields = (town) => (counties ? [...ROLLUP, ...(town ? TOWN_ONLY : [])].map((k) => {
    const f = counties.fields.find((x) => x.key === k);
    if (!f) return null;
    const approx = !town && APPROX.has(k);
    return F(k, f.label + (approx ? " ≈" : ""), f.format, {
      unit: f.unit, higher_is: f.higher_is, source: f.source, group: groupOf(k), lens: COUNTY_LENS[k],
      description: `${f.description || ""}${town || k === "density" ? "" : `都道府縣數字由各市區町村以人口加權平均彙整${approx ? "（近似值，不是都道府縣本身的公布值）" : ""}。`}`,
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
    affordability: fin(o.home_value) ? ratio(o.home_value * 100, o.median_income) : null,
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
  const energyField = F("energy_mw", "已標示電力", "mw", { unit: "已標示場址的 MW", source: "thermal", group: "能源", description: "地圖上標示為資源的發電場址容量（各類型皆須超過規模門檻），並非總發電容量。" });
  const states_ = makeLevel({
    id: "states", label: "都道府縣", noun: "都道府縣",
    rows: stateRows,
    fields: [F("name", "都道府縣", "text", { group: "名稱" }), ...econFields(false), ...rollupFields(false), F("land_km2", "土地面積", "km2", { unit: "km²", source: "ksj_n03", group: "土地", derived: true }), ...landFields, energyField],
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
    id: "metros", label: "市區町村", noun: "市區町村",
    rows: metroRows,
    fields: [F("name", "市區町村", "text", { group: "名稱" }), F("states", "都道府縣", "text", { group: "名稱" }), F("kind", "類型", "text", { group: "名稱", description: "市區町村的種類：政令指定都市、中核市、施行時特例市、市、特別區、町、村。" }), ...econFields(true), ...rollupFields(true), F("land_km2", "土地面積", "km2", { unit: "km²", source: "ksj_n03", group: "土地", derived: true }), energyField],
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
      ...F(f.key, f.key === "name" ? "市區町村" : f.label, f.format, { unit: f.unit, higher_is: f.higher_is, source: f.source, description: f.description, lens: COUNTY_LENS[f.key], group: groupOf(f.key) }),
    }));
    counties_ = makeLevel({
      id: "counties", label: "市區町村", noun: "市區町村",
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
  if (["population", "density", "median_age", "elder", "foreign_born", "growth", "child"].includes(k)) return "人口";
  if (["income", "pay", "home_value", "home", "rent", "poverty", "homeownership", "unemployment", "output", "business", "shops", "eats", "fiscal", "vacancy"].includes(k)) return "繁榮";
  if (["bachelors", "noqual"].includes(k)) return "知識";
  if (["wfh", "commute", "transit", "drive", "rail", "bike", "walk", "outflow", "health", "air"].includes(k)) return "日常生活";
  if (["forest", "grassland", "crop", "developed", "land_km2"].includes(k)) return "土地";
  if (["name", "state", "metro"].includes(k)) return "名稱";
  if (["faith", "faith_tradition", "christian", "muslim"].includes(k)) return "信仰";
  if (["veterans_pct", "armed"].includes(k)) return "軍事";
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
    F4("installations", "標示的據點", "int", { unit: "處", source: "bases", group: "軍事", description: "本站挑選並標示在地圖上的主要據點數，不是完整清單。" }),
  ];
  states.addFields(fields());
  for (const r of states.rows) { Object.assign(r.v, { installations: byState.get(r.key) || 0 }); }
  metros.addFields([...fields(), F4("encampment", "駐軍等級", "text", { source: "bases", group: "軍事", description: mil.rule || "" })]);
  for (const r of metros.rows) {
    const c = mil.cities?.[r.key];
    Object.assign(r.v, { installations: byMetro.get(r.key) || 0, encampment: c ? (c.tier === "fortress" ? "要塞" : "駐軍城") : null });
  }
}

function extendDistricts(data, d) {
  const { metros } = data.levels;
  const cat = new Map((d.catalog || []).map((c) => [c.id, c]));
  const vint = d.vintage || "";
  metros.addFields([
    F4("city_type", "地方類型", "text", { source: "econ21", group: "特區", description: `依比例最突出的特區命名（${vint}）。空白表示沒有特區符合條件。` }),
    F4("districts", "特區", "text", { source: "econ21", group: "特區", description: `該市區町村符合條件的特區，由強到弱。${d.rule?.text || ""}` }),
    F4("n_districts", "特區數量", "int", { source: "econ21", group: "特區", description: "符合規則的特區數量（最多 5 個）。" }),
    F4("jobs_bres", "從業者（經濟普查）", "int", { unit: "份", source: "econ21", group: "特區", description: `用來計算特區比例的就業數（${vint}）。` }),
    F4("top_industry", "最專精的產業", "text", { source: "econ21", group: "特區", description: "區位商數最高且至少有一定規模的細分產業。" }),
    F4("top_lq", "該產業區位商數", "lq", { unit: "× 全國占比", source: "econ21", group: "特區", description: "最專精產業占當地工作的比例 ÷ 占全國工作的比例。" }),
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
  ["workforce", "executive", "公務人員"], ["workforce", "engineer", "資訊與專業人員"], ["workforce", "healer", "醫療與照護人員"], ["workforce", "service", "餐旅與支援服務人員"],
  ["workforce", "farmer", "農林漁業人員"], ["workforce", "builder", "營造人員"], ["workforce", "maker", "工廠、運輸與能源人員"],
  ["age", "child", "兒童"], ["age", "young", "青年"],
  ["commute", "home", "在家工作"], ["commute", "drove_alone", "只開自用車"], ["commute", "transit", "鐵路通勤"], ["commute", "walk", "只有步行"],
  ["education", "less_than_hs", "國中以下學歷"], ["nativity", "other_state", "韓國與中國籍"], ["nativity", "foreign_born", "東南亞與南亞籍"],
];
function extendCitizens(data, cz) {
  const { metros } = data.levels;
  const vint = cz.vintage || "";
  const label = new Map(Object.entries(cz.groups || {}).flatMap(([row, list]) => list.map((g) => [`${row}.${g.key}`, g.label])));
  const rowDesc = cz.rows || {};
  const grp = { workforce: "市民：職業", age: "市民：年齡", commute: "市民：通勤", education: "市民：教育", nativity: "市民：國籍" };
  const src = { workforce: "econ21", age: "census25", commute: "census20", education: "census20", nativity: "census25" };
  metros.addFields([
    ...CZ.map(([row, key, lbl]) => F4(`cz_${key}`, lbl, "pct", {
      unit: "占比", source: src[row], group: grp[row],
      description: `${label.get(`${row}.${key}`) || lbl}的占比（分母：${rowDesc[row] || row}；${vint}）。`,
    })),
    F4("cz_specialist", "比例最突出的市民", "text", { source: "econ21", group: "市民", description: `與全國占比相比最突出的類別（至少 1.5 倍）。${cz.rule?.text || ""}` }),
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
