// Military advisor ("General"): curated bases, the prefectures and towns they are in, and training areas.
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, count3 } from "../core/fmt.js";
import { stackedBars, swatchLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { section, tiles, chips, segmented, sourcesHtml } from "../core/view.js";
import { rowsHighlight, extendData } from "../core/data.js";
import { frameBox, focusPoint } from "../core/frame.js";

// Original colours per component (branch hues; reserve = lighter, Guard = gold tones).
const COMP_COLOR = { army: "#7d9a46", navy: "#3f6fc2", air_force: "#6fb3e0", joint: "#d6b04a", other: "#9a9aa8" };
const COMP_SHORT = { army: "陸自", navy: "海自", air_force: "空自", joint: "日美共用", other: "駐日美軍" };
const TIER_LABEL = { major: "大型", base: "據點", site: "場址" };

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  await extendData(data, ["military"]);
  const mil = app.data.military;
  if (!mil) {
    el.innerHTML = `<p class="adv-empty pad">尚未建置 military.json，因此將軍沒有可報告的內容。</p>`;
    return {};
  }
  const { states: stLevel, metros } = data.levels;
  const comps = (mil.components || []).map((c) => ({ ...c, color: COMP_COLOR[c.id] || "#9a9aa8", short: COMP_SHORT[c.id] || c.name }));
  const compById = new Map(comps.map((c) => [c.id, c]));
  const insts = (mil.installations || []).map((it, i) => ({ ...it, key: it.id || String(i) }));
  const instByKey = new Map(insts.map((it) => [it.key, it]));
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
  const sdf = insts.filter((it) => ["army", "navy", "air_force"].includes(it.component)).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "自衛隊據點", value: int(sdf), sub: "陸上、海上與航空自衛隊", color: "#a9c3d6" },
    { label: "美軍與共用設施", value: int(insts.length - sdf), sub: "駐日美軍與日美共用" },
    { label: "有據點的市區町村", value: int(Object.keys(mil.cities || {}).length), sub: `分布在 ${int(Object.keys(mil.counts || {}).length)} 個都道府縣` },
  ]) + `<p class="adv-callout">防衛省沒有公布各地或各基地的駐留人數，因此這裡只有據點，沒有人數。據點由本站依公開資料挑選，位置為概略點位。</p>`);

  // --- installations --------------------------------------------------------------------------------------------
  const iBody = section(el, {
    title: "主要據點", kicker: esc(vint.installations || "本站挑選"),
    note: `不是完整清單。顏色代表軍種，圓圈較大者為大型據點。${esc(mil.rules?.tier || "")}`,
  });
  const counts = new Map();
  for (const it of insts) counts.set(it.component, (counts.get(it.component) || 0) + 1);
  const compChips = chips(iBody, {
    label: "軍種",
    items: comps.filter((c) => counts.get(c.id)).map((c) => ({ key: c.id, label: c.short, color: c.color, count: counts.get(c.id) })),
    onChange: (on) => { st.comps = on; apply(); },
  });
  const tRow = mk("div", "adv-row");
  iBody.appendChild(tRow);
  segmented(tRow, {
    label: "規模", value: st.tier,
    options: [{ value: "major", label: "大型" }, { value: "big", label: "全部" }],
    onChange: (v) => { st.tier = v; apply(); },
  });
  const stateChip = mk("div", "adv-row adv-filterbar");
  iBody.appendChild(stateChip);
  stateChip.addEventListener("click", (e) => { if (e.target.closest("[data-clear-state]")) setState(null); });
  const instTable = createTable(iBody, {
    caption: "主要據點", search: "搜尋據點、都道府縣", rank: true, maxHeight: 280,
    searchText: (r) => `${r.name} ${r.name_en || ""} ${r.state} ${stZh(r.state)} ${compById.get(r.component)?.name || ""}`,
    columns: [
      { key: "name", label: "據點", align: "l", width: "minmax(0,1.9fr)", value: (r) => r.name, html: (r) => `<i class="dot" style="background:${esc(compById.get(r.component)?.color || "#999")}"></i>${esc(r.name)}${r.joint ? ` <span class="sub">聯合</span>` : ""}`, tip: (r) => `${r.name} · ${compById.get(r.component)?.name || r.component}${r.status !== "act" ? ` · ${STATUS[r.status] || r.status}` : ""}` },
      { key: "component", label: "軍種", align: "l", width: "minmax(0,.9fr)", hideBelow: 400, value: (r) => compById.get(r.component)?.short, text: (r) => compById.get(r.component)?.short || r.component },
      { key: "tier", label: "等級", align: "l", width: "46px", value: (r) => ({ major: 0, base: 1, site: 2 })[r.tier], text: (r) => TIER_LABEL[r.tier] || r.tier },
      { key: "state", label: "都道府縣", align: "l", width: "68px", value: (r) => stZh(r.state), text: (r) => stZh(r.state) || "–" },
      { key: "city", label: "市區町村", align: "l", width: "minmax(0,1fr)", value: (r) => metros.byKey.get(r.cbsa)?.name || "", text: (r) => metros.byKey.get(r.cbsa)?.name || "–" },
    ],
    rows: [], sort: { key: "tier", dir: "asc" },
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
    title: "各都道府縣的據點",
    note: "本站所列主要據點的數量，依軍種區分。點擊某都道府縣，可在上方只列出該地的據點。",
  });
  const sRows = Object.entries(mil.counts || {})
    .map(([abbr, c]) => { const total = Object.values(c).reduce((a, v) => a + v, 0); return { key: abbr, label: stateName(abbr), parts: c, total, text: `${total} 處` }; })
    .sort((a, b) => b.total - a.total);
  const sKeys = comps.map((c) => ({ key: c.id, label: c.short, color: c.color }));
  const stacks = stackedBars(sBody, {
    rows: sRows, keys: sKeys, fmt: (v) => `${int(v)} 處`, ariaLabel: "各都道府縣的主要據點",
    onHover: (x) => {
      const i = x ? stateIdx(x.row.key) : null;
      link.hover(i != null ? { states: new Set([i]), dimOthers: true, label: x.row.label } : null);
    },
    onClick: (x) => setState(st.state === x.row.key ? null : x.row.key, true),
  });
  sBody.insertAdjacentHTML("beforeend", swatchLegend(sKeys));

  // --- garrisons ------------------------------------------------------------------------------------------------
  const gBody = section(el, {
    title: "駐軍城鎮",
    note: `${esc(mil.rule || "")}`,
  });
  const garrisons = Object.entries(mil.cities || {}).map(([id, c]) => ({ ...c, key: id, row: metros.byKey.get(id) })).filter((g) => g.row);
  const gTable = createTable(gBody, {
    caption: "駐軍城市", rank: true, maxHeight: 250, search: "搜尋市區町村",
    searchText: (g) => g.row.name,
    columns: [
      { key: "name", label: "市區町村", align: "l", width: "minmax(0,1.8fr)", value: (g) => g.row.name, html: (g) => `${esc(g.row.name)} <span class="sub">${esc(g.row.sub)}</span>`, tip: (g) => `${g.row.name}：${(g.installations || []).map((id) => instByKey.get(id)?.name || id).join("、")}` },
      { key: "tier", label: "等級", align: "l", width: "minmax(0,.8fr)", value: (g) => (g.tier === "fortress" ? 0 : 1), text: (g) => `${g.tier === "fortress" ? "要塞" : "駐軍城"}${g.naval ? " ⚓" : ""}` },
      { key: "n", label: "據點數", value: (g) => g.installation_count, text: (g) => int(g.installation_count) },
    ],
    rows: garrisons, sort: { key: "n", dir: "desc" },
    onHover: (g) => link.hover(g ? rowsHighlight(metros, [g.row]) : null),
    onClick: (g) => metros.focus(g.row),
  });

  // --- ranges ---------------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "陸上自衛隊演習場", note: esc(mil.rules?.ranges || "") });
  const ranges = (mil.ranges || []).map((r) => ({ ...r, key: r.id }));
  const rTable = createTable(rBody, {
    caption: "最大的陸上自衛隊演習場", rank: true, maxHeight: 240,
    columns: [
      { key: "name", label: "演習場", align: "l", width: "minmax(0,2fr)", value: (r) => r.name, html: (r) => `<i class="dot" style="background:${esc(compById.get(r.component)?.color || "#999")}"></i>${esc(r.name)}` },
      { key: "state", label: "都道府縣", align: "l", width: "68px", value: (r) => stZh(r.state), text: (r) => stZh(r.state) || "–" },
      { key: "area", label: "面積", width: "minmax(0,.9fr)", value: (r) => r.area_km2, text: (r) => `${count3(r.area_km2)} km²`, bar: { max: Math.max(...ranges.map((r) => r.area_km2 || 0), 1), color: "rgba(194,74,62,.3)" } },
    ],
    rows: ranges, sort: { key: "area", dir: "desc" },
    onHover: (r) => link.hover(r ? { cells: new Set(r.cells || []), dimOthers: true, color: "#f09a7f", label: r.name } : null),
    onClick: (r) => { const b = app.highlightBounds({ cells: new Set(r.cells || []) }); if (b) frameBox(app, b, { pad: 60, maxScale: 2.6 }); },
  });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, mil.sources || ["bases"], [
    esc(mil.caveats || ""),
    "據點與演習場由本站挑選，並非完整清單。",
    "日本沒有公布各地退伍自衛隊員人數，因此沒有收錄。",
  ].filter(Boolean)));

  // --- map ------------------------------------------------------------------------------------------------------
  const bubbles = ctx.bubbles("bases", {
    rMax: 11, minR: 5, alpha: 0.6,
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
    stacks.setSelected(abbr);
    if (!abbr) stacks.setSelected(null);
    apply();
    const i = abbr ? stateIdx(abbr) : null;
    if (i != null && fly) {
      const b = app.highlightBounds({ states: new Set([i]) });
      if (b) frameBox(app, b, { pad: 30, maxScale: 2.6 });
    }
  }
  function apply() {
    const vis = visible();
    instTable.setRows(vis);
    bubbles.set(vis.map((it) => ({ key: it.key, x: it.x, y: it.y, value: it.tier === "major" ? 1 : 0, color: compById.get(it.component)?.color || "#999", it })), { vMax: 1 });
    const i = st.state ? stateIdx(st.state) : null;
    link.base(i != null ? { states: new Set([i]), dimOthers: true } : null);
    stateChip.innerHTML = st.state
      ? `<span class="adv-fchip">都道府縣：<b>${esc(stateName(st.state))}</b> · ${int(vis.length)} 處場址<button type="button" data-clear-state aria-label="清除都道府縣篩選">✕</button></span>`
      : "";
  }
  apply();

  return {
    onMapHover(h) {
      const owner = h.cell >= 0 ? app.w.raw.owner[h.cell] : -1;
      const abbr = owner >= 0 ? stLevel.rows[owner]?.key : null;
      stacks.setHot(abbr || null);
      const r = h.cell >= 0 ? cellRange.get(h.cell) : null;
      rTable.setHot(r ? r.id : null, !!r);
      // A fort or range drawn by the map-art layer names its record; otherwise the boundary under the pointer.
      const inst = h.item?.kind === "fort" ? instByKey.get(h.item.data?.id) : h.cell >= 0 ? cellInst.get(h.cell) : null;
      if (inst) instTable.setHot(inst.key);
      if (h.item?.kind === "range") rTable.setHot(h.item.data?.id ?? null);
      const m = h.cell >= 0 ? metros.rowAtCell(h.cell) : null;
      gTable.setHot(m && mil.cities?.[m.key] ? m.key : null, false);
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
const STATE_NAMES = {};
