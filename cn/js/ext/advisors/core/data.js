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
  density: "density", median_age: "age", elder: "elder", child: "child", growth: "growth", minority: "minority", migrants: "migrants",
  urban: "urban", sex_ratio: "sex_ratio", cars: "cars", bachelors: "bachelors", schooling: "schooling", illiteracy: "illiteracy",
  homeownership: "homeownership", rent: "rent", area_pc: "area_pc", water: "water",
  forest: "forest", crop: "farmland", grass: "grassland", barren: "barren", developed: "developed",
};
// Census measures that states.json and cities.json carry themselves (computed from the counts, not averaged from
// counties), under `extra`; the key there when it differs from the county column's.
const CENSUS = ["density", "median_age", "elder", "child", "minority", "migrants", "urban", "sex_ratio", "bachelors", "schooling", "illiteracy", "homeownership", "rent", "area_pc", "cars", "water"];
const EXTRA_KEY = { bachelors: "college" };
const LAND_KEYS = ["forest", "crop", "grass", "barren", "shrub", "wetland", "ice", "developed"];
export const LAND_LABEL = {
  forest: "森林", crop: "農田", grass: "草原", barren: "荒漠與裸地", shrub: "灌叢", wetland: "濕地", ice: "冰川積雪", developed: "已開發用地",
};
export const LAND_COLOR = {
  forest: "#3f7a3a", crop: "#d2c457", grass: "#9fb35a", barren: "#c9b08a", shrub: "#a8925a", ice: "#dfe8ee", wetland: "#4f9a86", developed: "#9a8f9e",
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
  const econFields = (src) => [
    F("population", "人口", "int", { unit: "人", source: src, group: "人口", description: "常住人口（2020 年第七次全國人口普查）。", lens: "density" }),
    F("growth", "成長率", "signed", { unit: "人口變化", higher_is: "neutral", source: "census_growth", group: "人口", description: "2010 至 2020 年兩次人口普查之間的人口變化，已調整為相同界線。" }),
    F("gdp", "GDP", "money", { unit: "人民幣元／年", source: "gdp_cities", description: "2024 年地區生產總值，當年人民幣，依生產地計算。" }),
    F("gdp_pc", "人均 GDP", "usd", { unit: "元／居民", higher_is: "good", source: "gdp_cities", description: "2024 年 GDP ÷ 2020 年普查常住人口。", lens: "gdp_pc" }),
    F("income_pc", "可支配所得", "usd", { unit: "人均，元／年", higher_is: "good", source: "income_cities", group: "繁榮", description: "居民人均可支配所得。地級市為 2024 年，只有 219 個單位有數字；省級為 2025 年。", lens: "income" }),
    F("gdp_income", "產出所得比", "ratio", { unit: "人均 GDP ÷ 人均所得", group: "繁榮", description: "人均 GDP ÷ 人均可支配所得。數字越高，表示產出留在居民手上的比例越低，常見於礦業與重工業城市。", derived: true }),
    F("employed", "就業人口", "int", { unit: "就業居民（推估）", source: src, description: "就業居民人數，依居住地計算，由普查長表（10% 抽樣）放大推估。" }),
    ...(nation.yields || []).filter((y) => y.unit !== "usd").map((y) => F(`y_${y.key}`, `${y.label}從業人數`, "int", { unit: "從業人員", source: src, group: "產出", description: y.description })),
  ];
  const rollupFields = () => counties ? CENSUS.map((k) => {
    const f = counties.fields.find((x) => x.key === k);
    return f ? F(k, f.label, f.format, { unit: f.unit, higher_is: f.higher_is, source: f.source, group: groupOf(k), lens: COUNTY_LENS[k], description: f.description || "" }) : null;
  }).filter(Boolean) : [];

  // --- census shares per place -------------------------------------------------------------------------------------
  const cRows = [];
  if (counties) counties.rows.forEach((r, i) => cRows.push({ r, i }));
  const census = (o) => {
    const e = o.extra || {};
    const out = Object.fromEntries(CENSUS.map((k) => [k, e[EXTRA_KEY[k] || k] ?? null]));
    out.land_km2 = o.land_km2 || null;
    out.density = ratio(o.population, o.land_km2);
    return out;
  };

  const econValues = (o) => ({
    population: o.population ?? null,
    growth: o.growth ?? null,
    gdp: o.gdp ?? o.yields?.gold ?? null,
    gdp_pc: ratio(o.gdp ?? o.yields?.gold, o.population),
    income_pc: o.income_pc ?? null,
    gdp_income: ratio(ratio(o.gdp ?? o.yields?.gold, o.population), o.income_pc),
    employed: o.employed || null,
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
      name: s.name, abbr: s.abbr, ...econValues(s), ...census(s),
      ...Object.fromEntries(LAND_KEYS.map((k) => [`land_${k}`, s.land?.[k] ?? null])),
      energy_mw: s.energy ? s.energy.total : null,
      net_migration: fin(s.extra?.net_migration) ? s.extra.net_migration * 1e4 : null,
      net_migration_pct: fin(s.extra?.net_migration) ? (s.extra.net_migration * 1e4) / s.population : null,
      inflow: fin(s.extra?.inflow) ? s.extra.inflow * 1e4 : null, outflow: fin(s.extra?.outflow) ? s.extra.outflow * 1e4 : null,
      birth_rate: s.extra?.birth_rate ?? null, death_rate: s.extra?.death_rate ?? null,
    },
  }));
  const landFields = LAND_KEYS.map((k) => F(`land_${k}`, LAND_LABEL[k], "pct", { unit: "占土地比例", source: "worldcover", group: "土地", description: `${LAND_LABEL[k].toLowerCase()}占土地的比例（ESA WorldCover 2021，各六角格的平均）。`, lens: COUNTY_LENS[k] || null }));
  const energyField = F("energy_mw", "已標示電力", "mw", { unit: "已標示場址的 MW", source: "cn_power_plants", group: "能源", description: "地圖上標示為資源的發電場址容量（各類型皆須超過規模門檻），並非總發電容量。" });
  const flowFields = [
    F("net_migration", "省際淨流入", "int", { unit: "人", source: "nbs_provinces", group: "人口", description: "住在本省、戶口在外省的人數，減去戶口在本省、住在外省的人數（2020 年人口普查）。負值代表淨流出。" }),
    F("net_migration_pct", "淨流入占人口", "signed", { unit: "占常住人口", source: "nbs_provinces", group: "人口", description: "省際淨流入 ÷ 常住人口（2020 年）。" }),
    F("inflow", "外省流入", "int", { unit: "人", source: "nbs_provinces", group: "人口", description: "戶口在外省、住在本省的人數（2020 年）。" }),
    F("outflow", "流出外省", "int", { unit: "人", source: "nbs_provinces", group: "人口", description: "戶口在本省、住在外省的人數（2020 年）。" }),
    F("birth_rate", "出生率", "float", { unit: "‰", source: "nbs_provinces", group: "人口", description: "每千人每年的出生人數（國家統計局分省年度資料）。" }),
    F("death_rate", "死亡率", "float", { unit: "‰", source: "nbs_provinces", group: "人口", description: "每千人每年的死亡人數（國家統計局分省年度資料）。" }),
  ];
  const states_ = makeLevel({
    id: "states", label: "省級", noun: "省級行政區",
    rows: stateRows,
    fields: [F("name", "省級", "text", { group: "名稱" }), ...econFields("census2020"), ...rollupFields(), F("land_km2", "土地面積", "km2", { unit: "km²", source: "amap_boundary", group: "土地", derived: true }), ...landFields, energyField, ...flowFields],
    highlight: (rows) => ({ states: new Set(rows.map((r) => r.ref)) }),
    rowAtCell: (cell, byKey) => (owner[cell] >= 0 ? stateRows[owner[cell]] || null : null),
    focus: (row) => app.selectState(row.ref, { fly: true }),
    cellsOf: (row) => stateCells.get(row.ref) || [],
  });

  // --- metros ---------------------------------------------------------------------------------------------------
  const metroRows = cities.map((c) => ({
    key: c.id, name: c.name, name_en: c.full_en || c.name_en, sub: stList(c.states), level: "metros", ref: c,
    v: {
      name: c.name, states: stList(c.states), kind: c.kind || "地級市",
      ...econValues(c), ...census(c), energy_mw: mwByMetro.get(c.id) ?? 0,
    },
  }));
  const metroByCity = new Map(metroRows.map((r) => [r.ref, r]));
  const metros = makeLevel({
    id: "metros", label: "地級市", noun: "地級單位",
    rows: metroRows,
    fields: [F("name", "地級市", "text", { group: "名稱" }), F("states", "省級", "text", { group: "名稱" }), F("kind", "類型", "text", { group: "名稱", description: "直轄市、地級市、地區、自治州、盟、省直轄縣級單位或特別行政區。" }), ...econFields("census2020"), ...rollupFields(), F("land_km2", "土地面積", "km2", { unit: "km²", source: "amap_boundary", group: "土地", derived: true }), energyField],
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
    const countyRows = cRows.map(({ r, i }) => {
      const v = {};
      cols.forEach((k, j) => (v[k] = r[j]));
      v.metro = v.cbsa ? cityName.get(v.cbsa) || null : null;
      return { key: v.geoid, name: shortCounty(v.name), full: v.name, sub: v.state = stZh(v.state), level: "counties", ref: i, v };
    });
    // counties.json rows follow world.json counties; map by geoid anyway in case they ever diverge.
    const worldIdx = new Map((w.raw.counties || []).map((c, k) => [c.geoid, k]));
    for (const row of countyRows) row.ref = worldIdx.get(row.key) ?? row.ref;
    const rowByWorld = new Map(countyRows.map((r) => [r.ref, r]));
    // Counties smaller than a hex own no cell: counties.json `cell` (the hex nearest the county's centre) stands in.
    const cellsOfRow = (r) => countyCells.get(r.ref) || (Number.isInteger(r.v.cell) ? [r.v.cell] : []);
    const fields = counties.fields.filter((f) => f.key !== "cbsa" && f.key !== "geoid" && f.key !== "cell").map((f) => ({
      ...F(f.key, f.key === "name" ? "縣市區" : f.label, f.key === "growth" ? "signed" : f.format, { unit: f.unit, higher_is: f.higher_is, source: f.source, description: f.description, lens: COUNTY_LENS[f.key], group: groupOf(f.key) }),
    }));
    fields.splice(2, 0, F("metro", "地級市", "text", { group: "名稱", description: "所屬的地級單位。" }));
    counties_ = makeLevel({
      id: "counties", label: "縣級", noun: "縣級單位",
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

/** Name of a county-level unit in tables and chart labels. */
export function shortCounty(name) {
  return String(name || "");
}

function groupOf(k) {
  if (["population", "density", "median_age", "elder", "child", "minority", "migrants", "urban", "sex_ratio", "growth"].includes(k)) return "人口";
  if (["cars"].includes(k)) return "繁榮";
  if (["bachelors", "schooling", "illiteracy"].includes(k)) return "知識";
  if (["homeownership", "rent", "area_pc", "water"].includes(k)) return "住宅";
  if (["forest", "crop", "grass", "barren", "developed", "land_km2"].includes(k)) return "土地";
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
      if (n === "districts") extendDistricts(data, files[n]);
      if (n === "citizens") extendCitizens(data, files[n]);
    } catch (err) {
      console.error(`advisors: could not add the ${n} columns`, err);
    }
  }
  return files;
}

function extendDistricts(data, d) {
  const { metros, counties } = data.levels;
  const cat = new Map((d.catalog || []).map((c) => [c.id, c]));
  const vint = d.vintage || "";
  const lb = (x) => (x?.lower_bound ? "（至少）" : "");
  metros.addFields([
    F4("city_type", "城市類型", "text", { source: "census2020", group: "特區", description: `城市徽章：依最強的特區命名；若有專長產業的就業占比達全國 3 倍以上，則依該專長命名（${vint}）。空白表示沒有特區符合條件（經濟多元）。` }),
    F4("districts", "特區", "text", { source: "census2020", group: "特區", description: `當地符合條件的產業特區，由強到弱。${d.rule?.text || ""}` }),
    F4("n_districts", "特區數量", "int", { source: "census2020", group: "特區", description: "符合規則的特區數量（最多 5 個）。" }),
    F4("top_industry", "最專精的產業", "text", { source: "census2020", group: "特區", description: "19 個行業中，區位商數最高的行業。" }),
    F4("top_lq", "該產業區位商數", "lq", { unit: "× 全國就業占比", source: "census2020", group: "特區", description: "最專精產業的區位商數：占當地就業的比例 ÷ 占全國就業的比例。" }),
  ]);
  for (const r of metros.rows) {
    const c = d.cities?.[r.key];
    const top = c?.top?.[0];
    Object.assign(r.v, {
      city_type: c?.badge?.label ?? null,
      districts: c ? (c.districts || []).map((x) => cat.get(x.id)?.name || x.id).join("、") || null : null,
      n_districts: c ? (c.districts || []).length : null,
      top_industry: top ? `${d.industries?.[top.naics]?.title || top.naics}${lb(top)}` : null,
      top_lq: top?.lq ?? null,
    });
  }
  if (counties && d.counties) {
    counties.addFields([
      F4("districts", "特區", "text", { source: "census2020", group: "特區", description: `當地符合條件的產業特區，由強到弱（${vint}）。${d.rule?.county_note || ""}` })
    ]);
    for (const r of counties.rows) {
      const c = d.counties[r.key];
      r.v.districts = c ? (c.districts || []).map((x) => cat.get(x[0])?.name || x[0]).join("、") || null : null;
    }
  }
}

// Citizens: a few telling shares of each ACS row (the City View draws the whole mix as person icons).
const CZ = [
  ["workforce", "executive", "單位負責人"], ["workforce", "scholar", "專業技術人員"], ["workforce", "clerk", "辦事人員"],
  ["workforce", "service", "商業與服務業人員"], ["workforce", "farmer", "農林牧漁人員"], ["workforce", "maker", "生產製造與營建人員"],
  ["age", "young", "青年（15–34 歲）"],
  ["education", "graduate", "本科以上學歷"],
  ["nativity", "born_in_state", "戶口在本地"], ["nativity", "native_abroad", "來自省內其他縣市"],
];
function extendCitizens(data, cz) {
  const { metros } = data.levels;
  const vint = cz.vintage || "";
  const label = new Map(Object.entries(cz.groups || {}).flatMap(([row, list]) => list.map((g) => [`${row}.${g.key}`, g.label])));
  const rowDesc = cz.rows || {};
  const grp = { workforce: "市民：職業", age: "市民：年齡", education: "市民：教育", nativity: "市民：戶口" };
  metros.addFields([
    ...CZ.map(([row, key, lbl]) => F4(`cz_${key}`, lbl, "pct", {
      unit: `占${(rowDesc[row] || row).toLowerCase()}的比例`, source: "census2020", group: grp[row],
      description: `${label.get(`${row}.${key}`) || lbl}：占${(rowDesc[row] || row).toLowerCase()}的比例（${vint}）。沒有資料時留白。`,
    })),
    F4("cz_specialist", "比例最突出的市民", "text", { source: "census2020", group: "市民", description: `與全國占比相比最突出的類別（至少 1.5 倍）。${cz.rule?.text || ""}` }),
  ]);
  for (const r of metros.rows) {
    const c = cz.cities?.[r.key];
    for (const [row, key] of CZ) r.v[`cz_${key}`] = c?.[row]?.shares?.[key] ?? null;
    const sp = (c?.specialists || []).find((s) => s.ratio >= 1);
    r.v.cz_specialist = sp ? `${label.get(`${sp.row}.${sp.key}`) || sp.key} ×${sp.ratio.toFixed(1)}${c.reliable === false ? "（粗略值）" : ""}` : null;
  }
}

/** The highlight for a set of rows of one level, with defaults (gold outline, other land dimmed when asked). */
export function rowsHighlight(level, rows, opts = {}) {
  if (!level || !rows || !rows.length) return null;
  const one = rows.length === 1 ? rows[0] : null;
  const label = opts.label ?? (one ? (one.level === "states" ? one.name : `${one.sub ? `${one.sub} ` : ""}${one.full || one.name}`) : "");
  return { ...level.highlight(rows, opts), dimOthers: !!opts.dim, color: opts.color, label };
}
