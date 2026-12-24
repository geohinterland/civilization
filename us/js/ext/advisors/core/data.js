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
  density: "density", income: "income", home_value: "home", poverty: "poverty", median_age: "age", foreign_born: "foreign_born",
  bachelors: "bachelors", broadband: "broadband", commute: "commute", homeownership: "homeownership", uninsured: "uninsured",
  forest: "forest", developed: "developed",
  // county lenses: Religion Census, CDC PLACES wellbeing (id amenities), FEMA disasters, ACS veterans
  faith: "faith", faith_tradition: "faith_tradition", amenities: "amenities", disasters: "disasters", veterans_pct: "veterans",
};
// County measures we can roll up to states and metros as population-weighted means.
const ROLLUP = ["density", "poverty", "median_age", "foreign_born", "bachelors", "broadband", "commute", "homeownership", "uninsured", "faith", "amenities"];
// Rolled-up means that only approximate the area's true value (a median, a mean of rates or of an index).
const APPROX = new Set(["median_age", "commute", "faith", "amenities"]);
// County counts summed to states and metros, with their share recomputed from the implied denominators
// (count ÷ share = the county's base population), so the area's share is exact, not a mean of county shares.
const SUMS = [["veterans", "veterans_pct"], ["armed_forces", "armed_forces_pct"]];
const LAND_KEYS = ["forest", "crop", "pasture", "grass", "shrub", "wetland", "developed"];
export const LAND_LABEL = {
  forest: "森林", crop: "農田", pasture: "牧場與乾草地", grass: "草地", shrub: "灌木叢與沙漠", wetland: "濕地", developed: "建成區",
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
  const vintage = nation.vintage || "ACS 1 年期";
  const countyVintage = counties?.vintage || "ACS 5 年期";

  // --- fields ---------------------------------------------------------------------------------------------------
  const F = (key, label, format, o = {}) => ({ key, label, format, unit: o.unit || null, higher_is: o.higher_is || "neutral", source: o.source || "", description: o.description || "", lens: o.lens || null, group: o.group || "經濟", derived: !!o.derived });
  const econFields = (src) => [
    F("population", "人口", "int", { unit: "人", source: src, group: "人口", description: `居民人數（${vintage}，B01003）。`, lens: "density" }),
    F("growth", "成長率", "signed", { unit: "人口變化", higher_is: "neutral", source: "pep_population", group: "人口", description: `${(nat.growth_years || []).join("–")} 年人口變化（人口普查局人口估計，兩年採用相同邊界）。` }),
    F("gdp", "GDP", "money", { unit: "美元／年", source: "bea_gdp", description: `${nation.gdp_vintage || "BEA"}：以當年美元計算的 GDP，按工作地點計算。` }),
    F("gdp_pc", "人均 GDP", "usd", { unit: "美元／居民", higher_is: "good", source: "bea_gdp", description: "GDP ÷ 居民人數（BEA 的 GDP 年份 ÷ ACS 的人口年份）。" }),
    F("median_income", "所得", "usd", { unit: "家戶所得中位數", higher_is: "good", source: src, group: "繁榮", description: `家戶所得中位數（${vintage}）。`, lens: "income" }),
    F("median_rent", "房租", "usd", { unit: "每月總房租中位數", source: src, group: "繁榮", description: `每月總房租中位數（${vintage}）。` }),
    F("home_value", "房價", "usd", { unit: "房價中位數", source: src, group: "繁榮", description: `自有住宅房價中位數（${vintage}）。`, lens: "home" }),
    F("affordability", "房價所得比", "ratio", { unit: "年所得", higher_is: "bad", group: "繁榮", description: "房價中位數 ÷ 家戶所得中位數：一間典型住宅相當於幾年的所得。", derived: true }),
    F("rent_burden", "租金所得比", "pct", { unit: "房租中位數 × 12 ÷ 所得中位數", higher_is: "bad", source: src, group: "繁榮", description: "房租中位數 × 12 ÷ 家戶所得中位數（兩個中位數的比值，並非租金負擔過重的租屋者比例）。" }),
    F("unemployment", "失業率", "pct", { unit: "失業人口 ÷ 勞動力", higher_is: "bad", source: src, group: "繁榮", description: `失業人口 ÷ 民間勞動力（${vintage}，B23025）。` }),
    F("employed", "就業人口", "int", { unit: "就業居民", source: src, description: `就業居民人數，按居住地計算（${vintage}）。` }),
    ...(nation.yields || []).filter((y) => y.unit !== "usd").map((y) => F(`y_${y.key}`, `${y.label}從業人數`, "int", { unit: "從業人員", source: src, group: "產出", description: y.description })),
  ];
  const rollupFields = () => counties ? [...ROLLUP.map((k) => {
    const f = counties.fields.find((x) => x.key === k);
    if (!f) return null;
    const approx = APPROX.has(k);
    return F(k, f.label + (approx ? " ≈" : ""), f.format, {
      unit: f.unit, higher_is: f.higher_is, source: f.source || "acs_5yr", group: groupOf(k), lens: COUNTY_LENS[k],
      description: k === "density" ? `居民人數 ÷ 土地面積，由所屬各郡加總（${countyVintage}）。`
        : `${f.description}由各郡以人口加權平均彙整${approx ? "（近似值，並非該地區本身的數字）" : ""}${f.source === "acs_5yr" || !f.source ? ` (${countyVintage})` : ""}。`,
      derived: true,
    });
  }), ...SUMS.flatMap(([n, p]) => {
    const fn = counties.fields.find((x) => x.key === n), fp = counties.fields.find((x) => x.key === p);
    if (!fn || !fp) return [];
    return [
      F(n, fn.label, fn.format, { unit: fn.unit, source: fn.source, group: groupOf(n), description: `${fn.description}由所屬各郡加總（${countyVintage}）。`, derived: true }),
      F(p, fp.label, fp.format, { unit: fp.unit, source: fp.source, group: groupOf(p), lens: COUNTY_LENS[p], description: `${fp.description}所屬各郡人數加總 ÷ 其基礎人口加總（${countyVintage}）。`, derived: true }),
    ];
  })].filter(Boolean) : [];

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
      for (const k of ROLLUP) {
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
    for (const k of ROLLUP) if (k !== "density") out[k] = a.wt[k] ? a.s[k] / a.wt[k] : null;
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
  const landFields = LAND_KEYS.map((k) => F(`land_${k}`, LAND_LABEL[k], "pct", { unit: "占土地比例", source: "nlcd", group: "土地", description: `${LAND_LABEL[k].toLowerCase()}占土地的比例（NLCD，該地區各六角格的平均）。`, lens: k === "forest" ? "forest" : k === "developed" ? "developed" : null }));
  const energyField = F("energy_mw", "已標示電力", "mw", { unit: "已標示場址的 MW", source: "eia_860m", group: "能源", description: "地圖上標示為資源的發電場址容量（各類型皆須超過規模門檻），並非總發電容量。" });
  const states_ = makeLevel({
    id: "states", label: "州", noun: "州",
    rows: stateRows,
    fields: [F("name", "州", "text", { group: "名稱" }), ...econFields("acs_1yr"), ...rollupFields(), F("land_km2", "土地面積", "km2", { unit: "km²", source: "census_gazetteer", group: "土地", derived: true }), ...landFields, energyField],
    highlight: (rows) => ({ states: new Set(rows.map((r) => r.ref)) }),
    rowAtCell: (cell, byKey) => (owner[cell] >= 0 ? stateRows[owner[cell]] || null : null),
    focus: (row) => app.selectState(row.ref, { fly: true }),
    cellsOf: (row) => stateCells.get(row.ref) || [],
  });

  // --- metros ---------------------------------------------------------------------------------------------------
  const metroRows = cities.map((c) => ({
    key: c.id, name: c.name, name_en: c.full_en || c.name_en, sub: stList(c.states), level: "metros", ref: c,
    v: {
      name: c.name, states: stList(c.states), kind: c.metro === false ? "微型" : "都會區",
      ...econValues(c), ...rolled(roll.metros, c.id), energy_mw: mwByMetro.get(c.id) ?? 0,
    },
  }));
  const metroByCity = new Map(metroRows.map((r) => [r.ref, r]));
  const metros = makeLevel({
    id: "metros", label: "都會區", noun: "都會區",
    rows: metroRows,
    fields: [F("name", "都會區", "text", { group: "名稱" }), F("states", "州", "text", { group: "名稱" }), F("kind", "類型", "text", { group: "名稱", description: "大都會區（都市核心 5 萬人以上）或微型都會區（OMB）。" }), ...econFields("acs_1yr"), ...rollupFields(), F("land_km2", "土地面積", "km2", { unit: "km²", source: "census_gazetteer", group: "土地", derived: true }), energyField],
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
      ...F(f.key, f.key === "name" ? "郡" : f.label, f.format, { unit: f.unit, higher_is: f.higher_is, source: f.source, description: f.description, lens: COUNTY_LENS[f.key], group: groupOf(f.key) }),
    }));
    fields.splice(2, 0, F("metro", "都會區", "text", { group: "名稱", description: "該郡所屬的大都會區或微型都會區（OMB），若有標示於地圖上。" }));
    counties_ = makeLevel({
      id: "counties", label: "郡", noun: "郡",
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
  if (["population", "density", "median_age", "foreign_born", "growth"].includes(k)) return "人口";
  if (["income", "home_value", "poverty", "homeownership", "uninsured"].includes(k)) return "繁榮";
  if (["bachelors", "broadband"].includes(k)) return "知識";
  if (["commute"].includes(k)) return "日常生活";
  if (["forest", "crop", "pasture", "developed", "land_km2"].includes(k)) return "土地";
  if (["name", "state", "metro"].includes(k)) return "名稱";
  if (["faith", "faith_tradition"].includes(k)) return "信仰";
  if (["amenities", "mhlth", "loneliness"].includes(k)) return "福祉";
  if (["disasters"].includes(k)) return "災害";
  if (["veterans", "veterans_pct", "armed_forces", "armed_forces_pct"].includes(k)) return "軍事";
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
// extendData(data, names) loads the named files (military, districts, citizens) through app.loadData and adds their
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
  const v = mil.vintage || {};
  const instBy = (k) => {
    const m = new Map();
    for (const it of mil.installations || []) if (it[k]) m.set(it[k], (m.get(it[k]) || 0) + 1);
    return m;
  };
  const byState = instBy("state"), byMetro = instBy("cbsa");
  const src = { personnel: "dmdc_personnel", spending: "oldcc_spending" };
  states.addFields([
    F4("mil_active", "現役軍人", "int", { unit: "人，按服役所在州", source: src.personnel, group: "軍事", description: `各軍種現役人員（含海岸防衛隊），按服役所在州計算（${v.personnel || "DMDC"}）。不含多數海外部署與臨時派遣人員。` }),
    F4("mil_guard_reserve", "國民兵與後備役", "int", { unit: "人", source: src.personnel, group: "軍事", description: `各州國民兵與後備役人員（${v.personnel || "DMDC"}）。` }),
    F4("mil_civilian", "國防部文職人員", "int", { unit: "人", source: src.personnel, group: "軍事", description: `國防部文職雇員，按服役所在州計算（${v.personnel || "DMDC"}）。` }),
    F4("def_spending", "國防支出", "money", { unit: "美元／年", source: src.spending, group: "軍事", description: `該州的國防合約、補助與薪資（${v.spending || "OLDCC"}）。合約依履約地點計算，而非基地所在地。` }),
    F4("def_per_resident", "人均國防支出", "usd", { unit: "美元／居民", source: src.spending, group: "軍事", description: `國防支出 ÷ 居民人數，由 OLDCC 公布（${v.spending || "OLDCC"}）。` }),
    F4("def_pct_gdp", "國防占 GDP 比例", "pct", { unit: "占州 GDP", source: src.spending, group: "軍事", description: `國防支出 ÷ 州 GDP，由 OLDCC 公布（${v.spending || "OLDCC"}）。` }),
    F4("installations", "軍事設施", "int", { unit: "MIRTA 場址", source: "mirta", group: "軍事", description: `該州現役、半現役與看管狀態的國防部設施（${v.installations || "MIRTA"}），依 MIRTA 登記的州歸類。規模無法互相比較：一處場址可能只是辦公室，也可能是訓練場。` }),
  ]);
  for (const r of states.rows) {
    const s = mil.states?.[r.key];
    const p = s?.personnel, sp = s?.spending;
    Object.assign(r.v, {
      mil_active: p?.active?.total ?? null, mil_guard_reserve: p?.guard_reserve?.total ?? null, mil_civilian: p?.civilian?.total ?? null,
      def_spending: sp?.total ?? null, def_per_resident: sp?.per_resident ?? null, def_pct_gdp: sp?.pct_gdp ?? null,
      installations: s ? byState.get(r.key) || 0 : null,
    });
  }
  metros.addFields([
    F4("encampment", "駐軍城", "text", { source: "mirta", group: "軍事", description: `都會區符合軍營規則時列為要塞或駐軍城，否則留白。${mil.rules?.encampment || mil.rule || ""}` }),
    F4("installations", "軍事設施", "int", { unit: "MIRTA 場址", source: "mirta", group: "軍事", description: `位置落在該都會區所屬各郡內的國防部設施（MIRTA）（${v.installations || "MIRTA"}）。規模無法互相比較。` }),
  ]);
  for (const r of metros.rows) {
    const c = mil.cities?.[r.key];
    r.v.encampment = c ? (c.tier === "fortress" ? "要塞" : "駐軍城") + (c.naval ? "（海軍）" : "") : null;
    r.v.installations = byMetro.get(r.key) || 0;
  }
}

function extendDistricts(data, d) {
  const { metros, counties } = data.levels;
  const cat = new Map((d.catalog || []).map((c) => [c.id, c]));
  const vint = d.vintage || "BLS QCEW";
  const lb = (x) => (x?.lower_bound ? "（至少）" : "");
  metros.addFields([
    F4("city_type", "城市類型", "text", { source: "bls_qcew", group: "特區", description: `城市徽章：依最強的特區命名；若有專長產業的就業占比達全國 3 倍以上，則依該專長命名（${vint}）。空白表示沒有特區符合條件（經濟多元）。` }),
    F4("districts", "特區", "text", { source: "bls_qcew", group: "特區", description: `該都會區符合條件的產業特區，由強到弱。${d.rule?.text || ""}` }),
    F4("n_districts", "特區數量", "int", { source: "bls_qcew", group: "特區", description: "符合規則的特區數量（最多 5 個）。" }),
    F4("qcew_jobs", "工作數（QCEW）", "int", { unit: "投保工作數，按雇主所在地", source: "bls_qcew", group: "特區", description: `年平均投保工作數，含所有所有權類型，由所屬各郡加總（${vint}）。按雇主所在地計算，與 ACS 數字（按居住地）不同。` }),
    F4("qcew_pay", "平均薪資（QCEW）", "usd", { unit: "美元／每份工作／年", source: "bls_qcew", group: "特區", description: `每份投保工作的平均年薪（${vint}）。` }),
    F4("top_industry", "最專精的產業", "text", { source: "bls_qcew", group: "特區", description: "本專案所取得的細分產業中，區位商數最高且至少有 1,000 份工作的產業。" }),
    F4("top_lq", "該產業區位商數", "lq", { unit: "× 全國就業占比", source: "bls_qcew", group: "特區", description: "最專精產業的區位商數：占該都會區工作的比例 ÷ 占全美工作的比例。若 BLS 未公開部分郡的數字，則為下限值。" }),
  ]);
  for (const r of metros.rows) {
    const c = d.cities?.[r.key];
    const top = c?.top?.[0];
    Object.assign(r.v, {
      city_type: c?.badge?.label ?? null,
      districts: c ? (c.districts || []).map((x) => cat.get(x.id)?.name || x.id).join("、") || null : null,
      n_districts: c ? (c.districts || []).length : null,
      qcew_jobs: c?.emp ?? null, qcew_pay: c?.avg_pay ?? null,
      top_industry: top ? `${d.industries?.[top.naics]?.title || top.naics}${lb(top)}` : null,
      top_lq: top?.lq ?? null,
    });
  }
  if (counties && d.counties) {
    counties.addFields([
      F4("districts", "特區", "text", { source: "bls_qcew", group: "特區", description: `該郡符合條件的產業特區，由強到弱（${vint}）。${d.rule?.county_note || ""}` }),
      F4("qcew_jobs", "工作數（QCEW）", "int", { unit: "投保工作數，按雇主所在地", source: "bls_qcew", group: "特區", description: `年平均投保工作數，含所有所有權類型（${vint}）。` }),
    ]);
    for (const r of counties.rows) {
      const c = d.counties[r.key];
      r.v.districts = c ? (c.districts || []).map((x) => cat.get(x[0])?.name || x[0]).join("、") || null : null;
      r.v.qcew_jobs = c?.emp ?? null;
    }
  }
}

// Citizens: a few telling shares of each ACS row (the City View draws the whole mix as person icons).
const CZ = [
  ["workforce", "executive", "高階主管與經理人"], ["workforce", "engineer", "工程師與科學家"], ["workforce", "healer", "醫療人員"],
  ["workforce", "service", "服務業人員"], ["workforce", "farmer", "農林業人員"], ["workforce", "builder", "營建與維修人員"],
  ["workforce", "maker", "工廠與運輸人員"],
  ["age", "child", "兒童"], ["age", "young", "青年"], ["age", "elder", "65 歲以上長者"],
  ["commute", "drove_alone", "獨自開車"], ["commute", "transit", "大眾運輸"], ["commute", "walk", "步行上班"], ["commute", "home", "在家工作"],
  ["education", "graduate", "研究所學位"],
  ["nativity", "born_in_state", "在本州出生"], ["nativity", "foreign_born", "外國出生（1 年期）"],
];
function extendCitizens(data, cz) {
  const { metros } = data.levels;
  const vint = cz.vintage || "ACS 1 年期";
  const label = new Map(Object.entries(cz.groups || {}).flatMap(([row, list]) => list.map((g) => [`${row}.${g.key}`, g.label])));
  const rowDesc = cz.rows || {};
  const grp = { workforce: "市民：職業", age: "市民：年齡", commute: "市民：通勤", education: "市民：教育", nativity: "市民：出生地" };
  metros.addFields([
    ...CZ.map(([row, key, lbl]) => F4(`cz_${key}`, lbl, "pct", {
      unit: `占${(rowDesc[row] || row).toLowerCase()}的比例`, source: "acs_1yr", group: grp[row],
      description: `${label.get(`${row}.${key}`) || lbl}：占${(rowDesc[row] || row).toLowerCase()}的比例（${vint}）。人口普查局未將該地區列入此表時留白。${row === "commute" ? "為占工作者的比例，並非占全體居民。" : ""}`,
    })),
    F4("cz_median_age", "年齡中位數（1 年期）", "years", { unit: "歲", source: "acs_1yr", group: grp.age, description: `居民年齡中位數，ACS B01002（${vint}）：該地區本身的中位數，與各郡彙整值不同。` }),
    F4("cz_degree", "學士以上（1 年期）", "pct", { unit: "占 25 歲以上成人", source: "acs_1yr", group: grp.education, description: `25 歲以上具學士以上學位的成人（${vint}，C15003）。` }),
    F4("cz_specialist", "比例最突出的市民", "text", { source: "acs_1yr", group: "市民", description: `與全國占比相比最突出的類別（至少 1.5 倍）。${cz.rule?.text || ""}` }),
  ]);
  for (const r of metros.rows) {
    const c = cz.cities?.[r.key];
    for (const [row, key] of CZ) r.v[`cz_${key}`] = c?.[row]?.shares?.[key] ?? null;
    r.v.cz_median_age = c?.age?.median ?? null;
    r.v.cz_degree = c?.education?.bachelors_plus ?? null;
    const sp = (c?.specialists || []).find((s) => s.ratio >= 1);
    r.v.cz_specialist = sp ? `${label.get(`${sp.row}.${sp.key}`) || sp.key} ×${sp.ratio.toFixed(1)}${c.reliable === false ? "（微型都會區：粗略值）" : ""}` : null;
  }
}

/** The highlight for a set of rows of one level, with defaults (gold outline, other land dimmed when asked). */
export function rowsHighlight(level, rows, opts = {}) {
  if (!level || !rows || !rows.length) return null;
  const one = rows.length === 1 ? rows[0] : null;
  const label = opts.label ?? (one ? (one.level === "states" ? one.name : `${one.sub ? `${one.sub} ` : ""}${one.full || one.name}`) : "");
  return { ...level.highlight(rows, opts), dimOthers: !!opts.dim, color: opts.color, label };
}
