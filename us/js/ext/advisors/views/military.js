// Military advisor ("General"): DoD installations and ranges (MIRTA), troops by state (DMDC), defense dollars by state
// (OLDCC), garrison metros, and veterans and armed-forces residents by county (ACS, counties.json).
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, pct, money, count3, dollars } from "../core/fmt.js";
import { stackedBars, sizeLegend, swatchLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { section, tiles, chips, segmented, mapPicker, sourcesHtml } from "../core/view.js";
import { rowsHighlight, extendData } from "../core/data.js";
import { countyLens, stateLens } from "../core/lenses.js";
import { frameBox, focusPoint } from "../core/frame.js";

// Original colours per component (branch hues; reserve = lighter, Guard = gold tones).
const COMP_COLOR = {
  army: "#7d9a46", navy: "#3f6fc2", air_force: "#6fb3e0", marines: "#c24a3e",
  army_reserve: "#a8bd78", navy_reserve: "#8aa6db", air_force_reserve: "#a9d3ee", marine_reserve: "#e08f86",
  army_guard: "#d6b04a", air_guard: "#e6cf86", other: "#9a9aa8",
};
const COMP_SHORT = {
  army: "陸軍", navy: "海軍", air_force: "空軍", marines: "陸戰隊", army_reserve: "陸軍後備", navy_reserve: "海軍後備",
  air_force_reserve: "空軍後備", marine_reserve: "陸戰隊後備", army_guard: "陸軍國民兵", air_guard: "空軍國民兵", other: "其他國防部",
};
const COMP_GROUPS = [
  { id: "active", label: "現役", ids: ["army", "navy", "air_force", "marines"] },
  { id: "reserve", label: "後備役", ids: ["army_reserve", "navy_reserve", "air_force_reserve", "marine_reserve"] },
  { id: "guard", label: "國民兵", ids: ["army_guard", "air_guard"] },
  { id: "other", label: "其他", ids: ["other"] },
];
const TIER_LABEL = { major: "大型", base: "基地", site: "場址" };
const AREA_CAP = 3000; // km²: circles stop growing here (a few ranges are 10,000 km²+)
const STEEL_RAMP = ["#eef4f8", "#aec6d8", "#7798b3", "#4f6c89", "#32455f", "#1c2635"];
const SPEND_RAMP = ["#f8e2a6", "#ddac61", "#b37d3d", "#84562b", "#573921", "#322218"];

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  await extendData(data, ["military"]);
  const mil = app.data.military;
  if (!mil) {
    el.innerHTML = `<p class="adv-empty pad">尚未建置 military.json，因此將軍沒有可報告的內容。</p>`;
    return {};
  }
  const { states: stLevel, metros, counties } = data.levels;
  const comps = (mil.components || []).map((c) => ({ ...c, color: COMP_COLOR[c.id] || "#9a9aa8", short: COMP_SHORT[c.id] || c.name }));
  const compById = new Map(comps.map((c) => [c.id, c]));
  const insts = (mil.installations || []).map((it, i) => ({ ...it, key: it.id || String(i) }));
  const instByKey = new Map(insts.map((it) => [it.key, it]));
  const nat = mil.national || {};
  const vint = mil.vintage || {};
  const stateIdx = (abbr) => stLevel.byKey.get(abbr)?.ref ?? null;
  const stateName = (abbr) => stLevel.byKey.get(abbr)?.name || STATE_NAMES[abbr] || abbr;
  const instCells = (it) => (it.cells && it.cells.length ? it.cells : it.cell != null ? [it.cell] : []);
  // cell → the installation boundaries covering it (largest first), for map → dashboard.
  const cellInst = new Map();
  for (const it of insts) for (const c of it.cells || []) if (!cellInst.has(c)) cellInst.set(c, it);
  const cellRange = new Map();
  for (const r of mil.ranges || []) for (const c of r.cells || []) if (!cellRange.has(c)) cellRange.set(c, r);

  const st = { comps: new Set(comps.map((c) => c.id)), tier: "big", state: null };

  // --- headline -------------------------------------------------------------------------------------------------
  const P = nat.personnel || {}, S = nat.spending || {};
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "現役", value: count3(P.active?.total), sub: `另有 ${count3(P.guard_reserve?.total)}名國民兵與後備役`, color: "#a9c3d6" },
    { label: "國防支出", value: money(S.total), sub: `占 GDP ${pct(S.pct_gdp)} · ${esc(vint.spending || "")}` },
    { label: "退伍軍人", value: count3(nat.veterans), sub: "18 歲以上平民（ACS）" },
  ]) + `<p class="adv-callout">各基地並未公布人數，因此地圖依其邊界內的土地面積決定大小。下方軍力數字以州為單位。</p>`);

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const afLens = () => countyLens(data, "armed_forces_pct", {
    name: "軍人居民", emoji: "🎖️", ramp: STEEL_RAMP,
    description: "16 歲以上居民中的現役軍人，以郡為單位，按居住地計算（ACS 5 年期 B23025）。每個六角格採用其中心所在的郡。",
  });
  const perResLens = () => stateLens(data, "def-per-resident", (abbr) => mil.states?.[abbr]?.spending?.per_resident ?? null, {
    name: "人均國防支出", emoji: "💵", format: "usd", unit: "美元／居民", ramp: SPEND_RAMP, source: "oldcc_spending",
    description: `各州人均國防合約、補助與薪資（${vint.spending || "OLDCC"}）。合約依履約地點計算。`,
  });
  mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      ...(app.lensById?.get("veterans") ? [{ value: "veterans", label: "退伍軍人", lens: () => "veterans" }] : []),
      ...(counties ? [{ value: "af", label: "軍人居住地", lens: afLens }] : []),
      { value: "dollars", label: "美元／居民", lens: perResLens },
    ],
  });

  // --- installations --------------------------------------------------------------------------------------------
  const iBody = section(el, {
    title: "軍事設施", kicker: esc(vint.installations || "DoD MIRTA"),
    note: `本土 48 州所有運作中的國防部場址：圓圈面積依邊界內土地而定（上限 ${int(AREA_CAP)} 平方公里；沒有邊界資料的場址以點表示）。${esc(mil.rules?.tier || "")}`,
  });
  const counts = new Map();
  for (const it of insts) counts.set(it.component, (counts.get(it.component) || 0) + 1);
  const compChips = chips(iBody, {
    label: "軍種",
    items: comps.filter((c) => counts.get(c.id)).map((c) => ({ key: c.id, label: c.short, color: c.color, count: counts.get(c.id) })),
    onChange: (on) => { st.comps = on; apply(); },
  });
  const qRow = mk("div", "adv-row");
  qRow.innerHTML = COMP_GROUPS.map((g) => `<button type="button" class="adv-mini" data-g="${g.id}">${esc(g.label)}</button>`).join("") + `<button type="button" class="adv-mini" data-g="all">全部</button>`;
  iBody.appendChild(qRow);
  qRow.addEventListener("click", (e) => {
    const g = e.target.closest("[data-g]")?.dataset.g;
    if (!g) return;
    st.comps = g === "all" ? new Set(comps.map((c) => c.id)) : new Set(COMP_GROUPS.find((x) => x.id === g).ids);
    compChips.set(st.comps);
    apply();
  });
  const tRow = mk("div", "adv-row");
  iBody.appendChild(tRow);
  segmented(tRow, {
    label: "規模", value: st.tier,
    options: [{ value: "major", label: "大型" }, { value: "big", label: "大型與基地" }, { value: "all", label: "所有場址" }],
    onChange: (v) => { st.tier = v; apply(); },
  });
  const stateChip = mk("div", "adv-row adv-filterbar");
  iBody.appendChild(stateChip);
  stateChip.addEventListener("click", (e) => { if (e.target.closest("[data-clear-state]")) setState(null); });
  const legend = mk("div");
  legend.innerHTML = sizeLegend([100, 1000, AREA_CAP], (v) => 14 * Math.sqrt(v / AREA_CAP), (v) => `${int(v)} km²`, "圓圈面積＝邊界內的土地");
  iBody.appendChild(legend);
  const instTable = createTable(iBody, {
    caption: "國防部設施", search: "搜尋設施、州", rank: true, maxHeight: 280,
    searchText: (r) => `${r.name} ${r.name_en || ""} ${r.state} ${stZh(r.state)} ${compById.get(r.component)?.name || ""}`,
    columns: [
      { key: "name", label: "設施", align: "l", width: "minmax(0,1.9fr)", value: (r) => r.name, html: (r) => `<i class="dot" style="background:${esc(compById.get(r.component)?.color || "#999")}"></i>${esc(r.name)}${r.joint ? ` <span class="sub">聯合</span>` : ""}`, tip: (r) => `${r.name} · ${compById.get(r.component)?.name || r.component}${r.status !== "act" ? ` · ${STATUS[r.status] || r.status}` : ""}` },
      { key: "component", label: "軍種", align: "l", width: "minmax(0,.9fr)", hideBelow: 400, value: (r) => compById.get(r.component)?.short, text: (r) => compById.get(r.component)?.short || r.component },
      { key: "tier", label: "等級", align: "l", width: "46px", value: (r) => ({ major: 0, base: 1, site: 2 })[r.tier], text: (r) => TIER_LABEL[r.tier] || r.tier },
      { key: "state", label: "州", align: "l", width: "68px", value: (r) => stZh(r.state), text: (r) => stZh(r.state) || "–" },
      { key: "area", label: "面積", width: "minmax(0,.8fr)", value: (r) => r.area_km2, text: (r) => (fin(r.area_km2) ? `${count3(r.area_km2)} km²` : "–"), title: "邊界內的土地（空白：未公布邊界）" },
    ],
    rows: [], sort: { key: "area", dir: "desc" },
    onHover: (r) => {
      link.hover(r ? { cells: new Set(instCells(r)), label: r.name } : null);
      bubbles.setHot(r ? r.key : null);
    },
    onClick: (r) => flyTo(r),
  });
  function flyTo(r) {
    if (r.cells && r.cells.length > 2) {
      const b = app.highlightBounds({ cells: new Set(r.cells) });
      if (b) return frameBox(app, b, { pad: 60, maxScale: 3 });
    }
    focusPoint(app, r.x, r.y, Math.min(app.cam.maxScale, Math.max(app.cam.scale, (app.cam.fitScale || 1) * 3)));
  }

  // --- by state -------------------------------------------------------------------------------------------------
  const sBody = section(el, {
    title: "各州軍力與經費",
    note: `人員按服役所在州計算（${esc(vint.personnel || "DMDC")}），支出按履約地點計算（${esc(vint.spending || "OLDCC")}）。點擊某州可查看詳情，並只列出該州的基地。`,
  });
  const sCtl = mk("div", "adv-row");
  sBody.appendChild(sCtl);
  let metric = "troops", showAll = false;
  segmented(sCtl, {
    label: "指標", value: metric,
    options: [{ value: "troops", label: "軍力" }, { value: "dollars", label: "經費" }, { value: "perres", label: "人均" }, { value: "gdp", label: "占 GDP" }],
    onChange: (v) => { metric = v; drawStates(); },
  });
  const allBtn = mk("button", "adv-mini");
  allBtn.type = "button";
  sCtl.appendChild(allBtn);
  allBtn.addEventListener("click", () => { showAll = !showAll; drawStates(); });
  const sHost = mk("div");
  sBody.appendChild(sHost);
  const sLegend = mk("div");
  sBody.appendChild(sLegend);
  const detail = mk("div", "adv-detail");
  sBody.appendChild(detail);
  let stacks = null;
  const METRICS = {
    troops: {
      keys: [{ key: "active", label: "現役", color: "#6f91ad" }, { key: "guard", label: "國民兵與後備役", color: "#d6b04a" }, { key: "civ", label: "國防部文職人員", color: "#9a9aa8" }],
      parts: (s) => ({ active: s.personnel?.active?.total, guard: s.personnel?.guard_reserve?.total, civ: s.personnel?.civilian?.total }),
      total: (s) => s.personnel?.total, fmt: count3,
    },
    dollars: {
      keys: [{ key: "contracts", label: "合約", color: "#d9a457" }, { key: "payroll", label: "薪資", color: "#6f91ad" }, { key: "grants", label: "補助", color: "#8fcbb8" }],
      parts: (s) => ({ contracts: s.spending?.contracts, payroll: s.spending?.payroll, grants: s.spending?.grants }),
      total: (s) => s.spending?.total, fmt: money,
    },
    perres: { keys: [{ key: "v", label: "美元／居民", color: "#d9a457" }], parts: (s) => ({ v: s.spending?.per_resident }), total: (s) => s.spending?.per_resident, fmt: dollars },
    gdp: { keys: [{ key: "v", label: "占州 GDP 比例", color: "#c46a4f" }], parts: (s) => ({ v: s.spending?.pct_gdp }), total: (s) => s.spending?.pct_gdp, fmt: (v) => pct(v) },
  };
  const milStates = Object.entries(mil.states || {}).filter(([, s]) => s);
  function drawStates() {
    const M = METRICS[metric];
    const rows = milStates
      .map(([abbr, s]) => ({ key: abbr, label: stateName(abbr), sub: stateIdx(abbr) == null ? "不在地圖上" : "", parts: M.parts(s), total: M.total(s), text: M.fmt(M.total(s)) }))
      .filter((r) => fin(r.total))
      .sort((a, b) => b.total - a.total);
    const shown = showAll ? rows : rows.slice(0, 15);
    allBtn.textContent = showAll ? "前 15 名" : `全部 ${rows.length} 個`;
    sHost.innerHTML = "";
    stacks = stackedBars(sHost, {
      rows: shown, keys: M.keys, fmt: (v) => M.fmt(v), ariaLabel: "各州國防",
      onHover: (x) => {
        if (!x) return link.hover(null);
        const i = stateIdx(x.row.key);
        link.hover(i != null ? { states: new Set([i]), dimOthers: true, label: x.row.label } : null);
      },
      onClick: (x) => setState(st.state === x.row.key ? null : x.row.key, true),
    });
    if (st.state) stacks.setSelected(st.state);
    sLegend.innerHTML = M.keys.length > 1 ? swatchLegend(M.keys) : "";
  }

  function drawDetail() {
    const abbr = st.state;
    const s = abbr ? mil.states?.[abbr] : null;
    if (!abbr) { detail.innerHTML = ""; return; }
    if (!s) { detail.innerHTML = `<p class="adv-empty">沒有${esc(stateName(abbr))}的國防數字。</p>`; return; }
    const p = s.personnel, sp = s.spending;
    const branch = p ? [["陸軍", p.active?.army], ["海軍", p.active?.navy], ["海軍陸戰隊", p.active?.marines], ["空軍", p.active?.air_force], ["太空軍", p.active?.space_force], ["海岸防衛隊", p.active?.coast_guard]] : [];
    const nInst = insts.filter((it) => it.state === abbr).length;
    detail.innerHTML = `<div class="adv-card-detail">
      <h4 class="adv-h4">${esc(stateName(abbr))}</h4>
      ${tiles([
        { label: "現役", value: p ? int(p.active?.total) : "–", sub: p ? `${int(p.guard_reserve?.total)} 名國民兵與後備役` : "沒有 DMDC 數字" },
        { label: "國防經費", value: sp ? money(sp.total) : "–", sub: sp ? `占 GDP ${pct(sp.pct_gdp)} · 每位居民 ${dollars(sp.per_resident)}` : "沒有 OLDCC 數字" },
        { label: "軍事設施", value: int(nInst), sub: "登記於此的 MIRTA 場址" },
      ])}
      ${p ? `<p class="adv-note"><b>各軍種現役人數：</b> ${branch.filter(([, v]) => fin(v) && v > 0).map(([k, v]) => `${esc(k)} ${int(v)}`).join(" · ")}。國防部文職人員：${int(p.civilian?.total)}。</p>` : ""}
      ${sp ? `<p class="adv-note"><b>經費流向：</b> 合約 ${money(sp.contracts)}、薪資 ${money(sp.payroll)}、補助 ${money(sp.grants)}。</p>` : ""}
      ${sp?.top_vendors?.length ? `<p class="adv-note"><b>最大承包商：</b> ${sp.top_vendors.map((v) => `${esc(v.name)} ${money(v.contracts)}`).join(" · ")}</p>` : ""}
      ${sp?.top_counties?.length ? `<h4 class="adv-h4">各郡合約金額</h4><div class="adv-chiplist">${sp.top_counties.map((c, i) => `<button type="button" class="adv-mini" data-county="${i}"${c.county ? "" : " disabled title=\"此郡不在地圖上（康乃狄克州舊郡、阿拉斯加、夏威夷）\""}>${esc(c.name)} <b>${money(c.contracts)}</b></button>`).join("")}</div>` : ""}
    </div>`;
    detail.querySelectorAll("[data-county]").forEach((b) => {
      const c = sp.top_counties[+b.dataset.county];
      const row = c.county ? counties?.byKey.get(c.county) : null;
      if (!row) return;
      b.addEventListener("pointerenter", () => link.hover(rowsHighlight(counties, [row])));
      b.addEventListener("pointerleave", () => link.hover(null));
      b.addEventListener("click", () => counties.focus(row));
    });
  }

  // --- garrisons ------------------------------------------------------------------------------------------------
  const gBody = section(el, {
    title: "駐軍城市",
    note: `${esc(mil.rules?.encampment || mil.rule || "")}`,
  });
  const garrisons = Object.entries(mil.cities || {}).map(([id, c]) => ({ ...c, key: id, row: metros.byKey.get(id) })).filter((g) => g.row);
  const gTable = createTable(gBody, {
    caption: "駐軍城市", rank: true, maxHeight: 250, search: "搜尋都會區",
    searchText: (g) => g.row.name,
    columns: [
      { key: "name", label: "都會區", align: "l", width: "minmax(0,1.8fr)", value: (g) => g.row.name, html: (g) => `${esc(g.row.name)} <span class="sub">${esc(g.row.sub)}</span>`, tip: (g) => `${g.row.name}：${(g.installations || []).map((id) => instByKey.get(id)?.name || id).join("、")}` },
      { key: "tier", label: "等級", align: "l", width: "minmax(0,.8fr)", value: (g) => (g.tier === "fortress" ? 0 : 1), text: (g) => `${g.tier === "fortress" ? "要塞" : "駐軍城"}${g.naval ? " ⚓" : ""}` },
      { key: "af", label: "現役軍人", value: (g) => g.armed_forces, text: (g) => count3(g.armed_forces), title: "16 歲以上軍人居民（ACS 5 年期，按居住地）" },
      { key: "share", label: "占比", value: (g) => g.share, text: (g) => pct(g.share), title: "16 歲以上居民中現役軍人的比例", bar: { max: Math.max(...garrisons.map((g) => g.share || 0), 0.01), color: "rgba(135,150,171,.35)" } },
    ],
    rows: garrisons, sort: { key: "share", dir: "desc" },
    onHover: (g) => link.hover(g ? rowsHighlight(metros, [g.row]) : null),
    onClick: (g) => metros.focus(g.row),
  });
  gBody.insertAdjacentHTML("beforeend", `<p class="adv-note">⚓ 海軍：該都會區符合條件的海軍與陸戰隊設施比重高於陸軍與空軍設施（大型設施計 4 分，基地計 1 分）。大型都會區若僅憑人數入選，須有至少 2,000 名居民服役，且占 16 歲以上居民的 0.3%：請一併參考占比欄。</p>`);

  // --- ranges ---------------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "訓練場與管制區", note: esc(mil.rules?.ranges || "") });
  const ranges = (mil.ranges || []).map((r) => ({ ...r, key: r.id }));
  const rTable = createTable(rBody, {
    caption: "最大的軍事訓練場", rank: true, maxHeight: 240,
    columns: [
      { key: "name", label: "訓練場", align: "l", width: "minmax(0,2fr)", value: (r) => r.name, html: (r) => `<i class="dot" style="background:${esc(compById.get(r.component)?.color || "#999")}"></i>${esc(r.name)}` },
      { key: "state", label: "州", align: "l", width: "68px", value: (r) => stZh(r.state), text: (r) => stZh(r.state) || "–" },
      { key: "area", label: "面積", width: "minmax(0,.9fr)", value: (r) => r.area_km2, text: (r) => `${count3(r.area_km2)} km²`, bar: { max: Math.max(...ranges.map((r) => r.area_km2 || 0), 1), color: "rgba(194,74,62,.3)" } },
    ],
    rows: ranges, sort: { key: "area", dir: "desc" },
    onHover: (r) => link.hover(r ? { cells: new Set(r.cells || []), dimOthers: true, color: "#f09a7f", label: r.name } : null),
    onClick: (r) => { const b = app.highlightBounds({ cells: new Set(r.cells || []) }); if (b) frameBox(app, b, { pad: 60, maxScale: 2.6 }); },
  });

  // --- veterans -------------------------------------------------------------------------------------------------
  const vBody = section(el, {
    title: "退伍軍人與軍人居住地",
    note: `18 歲以上平民退伍軍人與 16 歲以上現役居民，按居住地計算（${esc(vint.acs || data.countyVintage)}）。州與都會區的占比為各郡人數加總 ÷ 基礎人口加總。`,
  });
  let vLevel = "states";
  const vCtl = mk("div", "adv-row");
  vBody.appendChild(vCtl);
  segmented(vCtl, {
    label: "地區", value: vLevel,
    options: [{ value: "states", label: "州" }, { value: "metros", label: "都會區" }, ...(counties ? [{ value: "counties", label: "郡" }] : [])],
    onChange: (v) => { vLevel = v; vTable.setRows(vRows()); },
  });
  const vRows = () => data.levels[vLevel].rows.filter((r) => fin(r.v.veterans_pct) && (vLevel !== "counties" || (r.v.population || 0) >= 10000));
  const vTable = createTable(vBody, {
    caption: "退伍軍人與軍人", rank: true, maxHeight: 260, search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", width: "minmax(0,1.7fr)", value: (r) => r.name, html: (r) => `${esc(r.name)}${r.level !== "states" && r.sub ? ` <span class="sub">${esc(r.sub)}</span>` : ""}` },
      { key: "veterans", label: "退伍軍人", value: (r) => r.v.veterans, text: (r) => count3(r.v.veterans) },
      { key: "veterans_pct", label: "占比", value: (r) => r.v.veterans_pct, text: (r) => pct(r.v.veterans_pct), bar: { max: 0.2, color: "rgba(135,150,171,.35)" }, title: "退伍軍人占 18 歲以上平民的比例" },
      { key: "armed_forces_pct", label: "現役軍人", value: (r) => r.v.armed_forces_pct, text: (r) => pct(r.v.armed_forces_pct), title: "現役軍人占 16 歲以上居民的比例" },
    ],
    rows: vRows(), sort: { key: "veterans_pct", dir: "desc" },
    onHover: (r) => link.hover(r ? rowsHighlight(data.levels[vLevel], [r]) : null),
    onClick: (r) => data.levels[vLevel].focus(r),
  });
  vBody.insertAdjacentHTML("beforeend", `<p class="adv-note">僅列人口 1 萬以上的郡（小郡的估計值誤差較大）。</p>`);

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, mil.sources || ["mirta", "dmdc_personnel", "oldcc_spending", "acs_5yr"], [
    esc(mil.caveats || ""),
    `人員資料為 ${esc(vint.personnel || "DMDC")}，支出資料為 ${esc(vint.spending || "OLDCC")}，皆為最新公布版本，但年份不同。`,
    "設施等級依邊界面積與軍種劃分，與人數無關：「大型」訓練場可能人很少，小型總部則可能人很多。",
    "MIRTA 將少數場址登記在令人意外的州（猶他測試與訓練場登記在內華達州）：表格沿用 MIRTA 的州，訓練場則採用涵蓋其最多六角格的州。",
    "阿拉斯加、夏威夷與波多黎各列於各州圖表中，但不在地圖上。",
  ].filter(Boolean)));

  // --- map ------------------------------------------------------------------------------------------------------
  const bubbles = ctx.bubbles("bases", {
    rMax: 14, minR: 2.6, alpha: 0.6,
    tip: (b) => {
      const it = b.it, c = compById.get(it.component);
      return `<b>${esc(it.name)}</b><br>${esc(c?.name || it.component)} · ${esc(TIER_LABEL[it.tier] || it.tier)}${fin(it.area_km2) ? ` · ${count3(it.area_km2)} 平方公里` : ""}${it.state ? ` · ${esc(stZh(it.state))}` : ""}${it.status !== "act" ? `<br><span class="sub">${esc(STATUS[it.status] || it.status)}</span>` : ""}`;
    },
    onHover: (b) => {
      instTable.setHot(b ? b.key : null);
      link.hover(b && b.it.cells?.length ? { cells: new Set(b.it.cells), noBeacon: true } : null);
    },
    onClick: (b) => { instTable.setHot(b.key); flyTo(b.it); },
  });

  function visible() {
    return insts.filter((it) => st.comps.has(it.component) && (st.tier === "all" || it.tier === "major" || (st.tier === "big" && it.tier === "base")) && (!st.state || it.state === st.state));
  }
  function setState(abbr, fly = false) {
    st.state = abbr;
    stacks?.setSelected(abbr);
    if (!abbr) stacks?.setSelected(null);
    apply();
    drawDetail();
    const i = abbr ? stateIdx(abbr) : null;
    if (i != null && fly) {
      const b = app.highlightBounds({ states: new Set([i]) });
      if (b) frameBox(app, b, { pad: 30, maxScale: 2.6 });
    }
  }
  function apply() {
    const vis = visible();
    instTable.setRows(vis);
    bubbles.set(vis.map((it) => ({ key: it.key, x: it.x, y: it.y, value: fin(it.area_km2) ? Math.min(AREA_CAP, it.area_km2) : 0, color: compById.get(it.component)?.color || "#999", it })), { vMax: AREA_CAP });
    const i = st.state ? stateIdx(st.state) : null;
    link.base(i != null ? { states: new Set([i]), dimOthers: true } : null);
    stateChip.innerHTML = st.state
      ? `<span class="adv-fchip">州：<b>${esc(stateName(st.state))}</b> · ${int(vis.length)} 處場址<button type="button" data-clear-state aria-label="清除州篩選">✕</button></span>`
      : "";
  }
  drawStates();
  apply();

  return {
    onMapHover(h) {
      const owner = h.cell >= 0 ? app.w.raw.owner[h.cell] : -1;
      const abbr = owner >= 0 ? stLevel.rows[owner]?.key : null;
      stacks?.setHot(abbr || null);
      const r = h.cell >= 0 ? cellRange.get(h.cell) : null;
      rTable.setHot(r ? r.id : null, !!r);
      // A fort or range drawn by the map-art layer names its record; otherwise the boundary under the pointer.
      const inst = h.item?.kind === "fort" ? instByKey.get(h.item.data?.id) : h.cell >= 0 ? cellInst.get(h.cell) : null;
      if (inst) instTable.setHot(inst.key);
      if (h.item?.kind === "range") rTable.setHot(h.item.data?.id ?? null);
      const m = h.cell >= 0 ? metros.rowAtCell(h.cell) : null;
      gTable.setHot(m && mil.cities?.[m.key] ? m.key : null, false);
      const vr = h.cell >= 0 ? data.levels[vLevel]?.rowAtCell(h.cell) : null;
      vTable.setHot(vr ? vr.key : null, false);
    },
    onMapClick(ev) {
      const fort = ev.item?.kind === "fort" ? instByKey.get(ev.item.data?.id) : null;
      if (fort) { instTable.setHot(fort.key); flyTo(fort); return true; }
      // A click on a state (not a city) filters the General's view to it; a second click clears it.
      if (ev.city || ev.state == null) return false;
      const abbr = stLevel.rows[ev.state]?.key;
      if (!abbr) return false;
      setState(st.state === abbr ? null : abbr);
      return true;
    },
    onEscape() {
      if (st.state) { setState(null); return true; }
      return false;
    },
  };
}

const STATUS = { act: "運作中", semi: "半運作", care: "看管狀態" };
const STATE_NAMES = { AK: "阿拉斯加州", HI: "夏威夷州", PR: "波多黎各" };

