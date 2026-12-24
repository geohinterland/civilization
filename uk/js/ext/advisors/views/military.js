// Military advisor ("General"): curated bases and training areas, regular forces by where they are stationed (MOD),
// garrison districts, and veterans (census).
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, pct, count3, signedPct } from "../core/fmt.js";
import { stackedBars, swatchLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { section, tiles, chips, segmented, mapPicker, sourcesHtml } from "../core/view.js";
import { rowsHighlight, extendData } from "../core/data.js";
import { countyLens } from "../core/lenses.js";
import { frameBox, focusPoint } from "../core/frame.js";

// Original colours per component (branch hues; reserve = lighter, Guard = gold tones).
const COMP_COLOR = { army: "#7d9a46", navy: "#3f6fc2", air_force: "#6fb3e0", joint: "#d6b04a", other: "#9a9aa8" };
const COMP_SHORT = { army: "陸軍", navy: "海軍", air_force: "空軍", joint: "聯合", other: "駐英美軍" };
const TIER_LABEL = { major: "大型", base: "基地", site: "場址" };
const STEEL_RAMP = ["#eef4f8", "#aec6d8", "#7798b3", "#4f6c89", "#32455f", "#1c2635"];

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
  const first = Object.keys(nat.series?.regular || {})[0];
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "正規軍人", value: count3(nat.regular), sub: "派駐英國本土，2026年4月", color: "#a9c3d6" },
    { label: "國防部文職", value: count3(nat.civil), sub: first ? `正規軍人自 ${first} 年${signedPct(nat.regular / nat.series.regular[first] - 1)}` : "" },
    { label: "退伍軍人", value: count3(nat.veterans), sub: "普查，不含北愛爾蘭" },
  ]) + `<p class="adv-callout">國防部公布各行政區的派駐人數，但不公布各基地的人數。地圖上的基地由本站挑選，位置為概略點位。</p>`);

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const afLens = () => countyLens(data, "armed", {
    name: "駐軍占比", emoji: "🎖️", ramp: STEEL_RAMP,
    description: "駐在當地的正規軍人，相當於 16 歲以上居民的比例（國防部，2026年4月）。灰色表示人數極少而未公布。",
  });
  mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      ...(app.lensById?.get("veterans") ? [{ value: "veterans", label: "退伍軍人", lens: () => "veterans" }] : []),
      ...(counties ? [{ value: "af", label: "駐軍占比", lens: afLens }] : []),
    ],
  });

  // --- installations --------------------------------------------------------------------------------------------
  const iBody = section(el, {
    title: "主要基地", kicker: esc(vint.installations || "本站挑選"),
    note: `不是完整清單。顏色代表軍種，圓圈較大者為大型基地。${esc(mil.rules?.tier || "")}`,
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
    caption: "主要基地", search: "搜尋基地、大區", rank: true, maxHeight: 280,
    searchText: (r) => `${r.name} ${r.name_en || ""} ${r.state} ${stZh(r.state)} ${compById.get(r.component)?.name || ""}`,
    columns: [
      { key: "name", label: "基地", align: "l", width: "minmax(0,1.9fr)", value: (r) => r.name, html: (r) => `<i class="dot" style="background:${esc(compById.get(r.component)?.color || "#999")}"></i>${esc(r.name)}${r.joint ? ` <span class="sub">聯合</span>` : ""}`, tip: (r) => `${r.name} · ${compById.get(r.component)?.name || r.component}${r.status !== "act" ? ` · ${STATUS[r.status] || r.status}` : ""}` },
      { key: "component", label: "軍種", align: "l", width: "minmax(0,.9fr)", hideBelow: 400, value: (r) => compById.get(r.component)?.short, text: (r) => compById.get(r.component)?.short || r.component },
      { key: "tier", label: "等級", align: "l", width: "46px", value: (r) => ({ major: 0, base: 1, site: 2 })[r.tier], text: (r) => TIER_LABEL[r.tier] || r.tier },
      { key: "state", label: "大區", align: "l", width: "68px", value: (r) => stZh(r.state), text: (r) => stZh(r.state) || "–" },
      { key: "city", label: "行政區", align: "l", width: "minmax(0,1fr)", value: (r) => metros.byKey.get(r.cbsa)?.name || "", text: (r) => metros.byKey.get(r.cbsa)?.name || "–" },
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
    title: "各大區駐軍",
    note: `按派駐地點計算（${esc(vint.personnel || "")}），不含後備部隊與海外駐軍。點擊某大區可查看歷年變化，並只列出該區的基地。`,
  });
  const sCtl = mk("div", "adv-row");
  sBody.appendChild(sCtl);
  let metric = "troops", showAll = false;
  segmented(sCtl, {
    label: "指標", value: metric,
    options: [{ value: "troops", label: "人數" }, { value: "per", label: "每萬名居民" }],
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
  const popOf = (abbr) => stLevel.byKey.get(abbr)?.v.population;
  const METRICS = {
    troops: {
      keys: [{ key: "ranks", label: "士官兵", color: "#6f91ad" }, { key: "officers", label: "軍官", color: "#d6b04a" }, { key: "civ", label: "文職人員", color: "#9a9aa8" }],
      parts: (s) => ({ ranks: (s.regular || 0) - (s.officers || 0), officers: s.officers, civ: s.civil }),
      total: (s) => (s.regular || 0) + (s.civil || 0), fmt: count3,
    },
    per: { keys: [{ key: "v", label: "每萬名居民的正規軍人", color: "#6f91ad" }], parts: (s, a) => ({ v: (s.regular / popOf(a)) * 1e4 }), total: (s, a) => (s.regular / popOf(a)) * 1e4, fmt: (v) => v.toFixed(1) },
  };
  const milStates = Object.entries(mil.states || {}).filter(([, s]) => s);
  function drawStates() {
    const M = METRICS[metric];
    const rows = milStates
      .map(([abbr, s]) => ({ key: abbr, label: stateName(abbr), sub: stateIdx(abbr) == null ? "不在地圖上" : "", parts: M.parts(s, abbr), total: M.total(s, abbr), text: M.fmt(M.total(s, abbr)) }))
      .filter((r) => fin(r.total))
      .sort((a, b) => b.total - a.total);
    const shown = showAll ? rows : rows.slice(0, 15);
    allBtn.textContent = showAll ? "前 15 名" : `全部 ${rows.length} 個`;
    sHost.innerHTML = "";
    stacks = stackedBars(sHost, {
      rows: shown, keys: M.keys, fmt: (v) => M.fmt(v), ariaLabel: "各大區駐軍",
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
    const ser = Object.entries(s.series?.regular || {}).map(([year, v]) => ({ year, v }));
    const f = ser[0];
    detail.innerHTML = `<div class="adv-card-detail">
      <h4 class="adv-h4">${esc(stateName(abbr))}</h4>
      ${tiles([
        { label: "正規軍人", value: int(s.regular), sub: `其中軍官 ${int(s.officers)} 人` },
        { label: "文職人員", value: int(s.civil), sub: "國防部" },
        { label: `自 ${f?.year || ""} 年`, value: f ? signedPct(s.regular / f.v - 1) : "–", sub: "正規軍人變化" },
      ])}</div>`;
    if (ser.length > 1) detail.querySelector(".adv-card-detail").appendChild(columnChart(ser, (x) => x.v, (x) => `${x.year} 年：${int(x.v)} 人`, `${stateName(abbr)}歷年正規軍人`));
  }

  // --- garrisons ------------------------------------------------------------------------------------------------
  const gBody = section(el, {
    title: "駐軍城鎮",
    note: `${esc(mil.rule || "")}`,
  });
  const garrisons = Object.entries(mil.cities || {}).map(([id, c]) => ({ ...c, key: id, row: metros.byKey.get(id) })).filter((g) => g.row);
  const gTable = createTable(gBody, {
    caption: "駐軍城市", rank: true, maxHeight: 250, search: "搜尋行政區",
    searchText: (g) => g.row.name,
    columns: [
      { key: "name", label: "行政區", align: "l", width: "minmax(0,1.8fr)", value: (g) => g.row.name, html: (g) => `${esc(g.row.name)} <span class="sub">${esc(g.row.sub)}</span>`, tip: (g) => `${g.row.name}：${(g.installations || []).map((id) => instByKey.get(id)?.name || id).join("、")}` },
      { key: "tier", label: "等級", align: "l", width: "minmax(0,.8fr)", value: (g) => (g.tier === "fortress" ? 0 : 1), text: (g) => `${g.tier === "fortress" ? "要塞" : "駐軍城"}${g.naval ? " ⚓" : ""}` },
      { key: "af", label: "正規軍人", value: (g) => g.armed_forces, text: (g) => count3(g.armed_forces), title: "派駐當地的正規軍人" },
      { key: "share", label: "占比", value: (g) => g.share, text: (g) => pct(g.share), title: "相當於 16 歲以上居民的比例", bar: { max: Math.max(...garrisons.map((g) => g.share || 0), 0.01), color: "rgba(135,150,171,.35)" } },
    ],
    rows: garrisons, sort: { key: "share", dir: "desc" },
    onHover: (g) => link.hover(g ? rowsHighlight(metros, [g.row]) : null),
    onClick: (g) => metros.focus(g.row),
  });

  // --- ranges ---------------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "陸軍訓練區", note: esc(mil.rules?.ranges || "") });
  const ranges = (mil.ranges || []).map((r) => ({ ...r, key: r.id }));
  const rTable = createTable(rBody, {
    caption: "最大的陸軍訓練區", rank: true, maxHeight: 240,
    columns: [
      { key: "name", label: "訓練區", align: "l", width: "minmax(0,2fr)", value: (r) => r.name, html: (r) => `<i class="dot" style="background:${esc(compById.get(r.component)?.color || "#999")}"></i>${esc(r.name)}` },
      { key: "state", label: "大區", align: "l", width: "68px", value: (r) => stZh(r.state), text: (r) => stZh(r.state) || "–" },
      { key: "area", label: "面積", width: "minmax(0,.9fr)", value: (r) => r.area_km2, text: (r) => `${count3(r.area_km2)} km²`, bar: { max: Math.max(...ranges.map((r) => r.area_km2 || 0), 1), color: "rgba(194,74,62,.3)" } },
    ],
    rows: ranges, sort: { key: "area", dir: "desc" },
    onHover: (r) => link.hover(r ? { cells: new Set(r.cells || []), dimOthers: true, color: "#f09a7f", label: r.name } : null),
    onClick: (r) => { const b = app.highlightBounds({ cells: new Set(r.cells || []) }); if (b) frameBox(app, b, { pad: 60, maxScale: 2.6 }); },
  });

  // --- veterans -------------------------------------------------------------------------------------------------
  const vBody = section(el, {
    title: "退伍軍人住在哪裡",
    note: "曾在英國正規或後備部隊服役的 16 歲以上居民（2021年普查，蘇格蘭2022年）。北愛爾蘭沒有同一口徑的資料。",
  });
  let vLevel = "states";
  const vCtl = mk("div", "adv-row");
  vBody.appendChild(vCtl);
  segmented(vCtl, {
    label: "地區", value: vLevel,
    options: [{ value: "states", label: "大區" }, { value: "metros", label: "行政區" }],
    onChange: (v) => { vLevel = v; vTable.setRows(vRows()); },
  });
  const vRows = () => data.levels[vLevel].rows.filter((r) => fin(r.v.veterans_pct) && (vLevel !== "counties" || (r.v.population || 0) >= 10000));
  const vTable = createTable(vBody, {
    caption: "退伍軍人與駐軍", rank: true, maxHeight: 260, search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", width: "minmax(0,1.7fr)", value: (r) => r.name, html: (r) => `${esc(r.name)}${r.level !== "states" && r.sub ? ` <span class="sub">${esc(r.sub)}</span>` : ""}` },
      { key: "veterans_pct", label: "占比", value: (r) => r.v.veterans_pct, text: (r) => pct(r.v.veterans_pct), bar: { max: 0.12, color: "rgba(135,150,171,.35)" }, title: "退伍軍人占 16 歲以上居民的比例" },
      { key: "mil_regular", label: "正規軍人", value: (r) => r.v.mil_regular, text: (r) => (fin(r.v.mil_regular) ? int(r.v.mil_regular) : "–"), title: "派駐當地的正規軍人" },
    ],
    rows: vRows(), sort: { key: "veterans_pct", dir: "desc" },
    onHover: (r) => link.hover(r ? rowsHighlight(data.levels[vLevel], [r]) : null),
    onClick: (r) => data.levels[vLevel].focus(r),
  });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, mil.sources || ["mod", "census"], [
    esc(mil.caveats || ""),
    "基地與訓練區由本站挑選，名稱為本站翻譯；公開的派駐統計只到行政區。",
    "國防支出只公布到大區，因此沒有收錄。",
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
    bubbles.set(vis.map((it) => ({ key: it.key, x: it.x, y: it.y, value: it.tier === "major" ? 1 : 0, color: compById.get(it.component)?.color || "#999", it })), { vMax: 1 });
    const i = st.state ? stateIdx(st.state) : null;
    link.base(i != null ? { states: new Set([i]), dimOthers: true } : null);
    stateChip.innerHTML = st.state
      ? `<span class="adv-fchip">大區：<b>${esc(stateName(st.state))}</b> · ${int(vis.length)} 處場址<button type="button" data-clear-state aria-label="清除大區篩選">✕</button></span>`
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
const STATE_NAMES = {};

/** A small SVG column chart (one column per item). */
function columnChart(items, val, label, title) {
  const W = 400, H = 110, m = { l: 4, r: 4, t: 6, b: 18 };
  const max = Math.max(1, ...items.map(val));
  const bw = (W - m.l - m.r) / items.length;
  const div = document.createElement("div");
  div.className = "adv-hist adv-cols-chart";
  const first = items[0]?.year, last = items[items.length - 1]?.year;
  div.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" role="img" aria-label="${esc(title)}">
    ${items.map((it, i) => { const h = (val(it) / max) * (H - m.t - m.b); return `<g class="bin"><rect class="hit" x="${(m.l + i * bw).toFixed(2)}" y="${m.t}" width="${bw.toFixed(2)}" height="${H - m.t - m.b}"/><rect class="bar" x="${(m.l + i * bw + 0.4).toFixed(2)}" y="${(H - m.b - h).toFixed(2)}" width="${Math.max(0.5, bw - 0.8).toFixed(2)}" height="${h.toFixed(2)}" fill="#cf6a4a"/><title>${esc(label(it))}</title></g>`; }).join("")}
    <line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b + 0.5}" y2="${H - m.b + 0.5}" class="axis"/>
    <text x="${m.l}" y="${H - 5}" class="tick">${first ?? ""}</text><text x="${W - m.r}" y="${H - 5}" text-anchor="end" class="tick">${last ?? ""}</text>
    <text x="${m.l + 2}" y="${m.t + 9}" class="tick">最多 ${max}</text>
  </svg>`;
  return div;
}


