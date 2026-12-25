// Energy & Resources advisor: the mapped power sites, mines and oil & gas plays.
import { stZh } from "../../../format.js";
import { esc, fin } from "../core/util.js";
import { mw, int, count3, pct } from "../core/fmt.js";
import { barList, shareBar, stackedBars, sizeLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { section, tiles, chips, sourcesHtml } from "../core/view.js";
import { frameBox, focusPoint } from "../core/frame.js";
import { glyph } from "../../../ui/icon.js";

const GROUPS = [
  { id: "nuclear", label: "核能", types: ["nuclear"] },
  { id: "thermal", label: "火力", types: ["gas_plant", "coal_plant", "biomass"] },
  { id: "water", label: "水力", types: ["hydro"] },
  { id: "renew", label: "風能與太陽能", types: ["wind", "solar"] },
  { id: "mines", label: "礦場與煉油廠", types: ["iron", "copper", "gold", "uranium", "coal_mine", "mine", "refinery"] },
  { id: "crops", label: "農作物", types: ["soy", "corn", "cane", "coffee", "orange", "cocoa", "acai", "cotton", "rice", "wheat", "tobacco", "grape", "mango", "cassava", "banana"] },
  { id: "farms", label: "畜牧業", types: ["cattle", "hog", "poultry", "sheep", "goat", "milk"] },
];

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const res = app.data.resources;
  if (!res) {
    el.innerHTML = `<p class="adv-empty pad">尚未建置 resources.json，因此沒有內容可顯示。</p>`;
    return {};
  }
  const types = res.types;
  const typeById = new Map(types.map((t) => [t.id, t]));
  const items = res.items.map((it, i) => ({ ...it, idx: i, key: String(i) }));
  const nat = res.summary?.national || {};
  const isMW = (t) => typeById.get(t)?.unit === "MW";
  const mwTypes = types.filter((t) => t.unit === "MW");
  const states = app.data.states || [];
  const stateIdx = new Map(states.map((s, i) => [s.abbr, i]));
  // Draw groups in GROUPS order, plus any type the groups do not list.
  const listed = new Set(GROUPS.flatMap((g) => g.types));
  const groups = GROUPS.map((g) => ({ ...g, types: g.types.filter((t) => typeById.has(t)) })).filter((g) => g.types.length);
  const extra = types.filter((t) => !listed.has(t.id)).map((t) => t.id);
  if (extra.length) groups.push({ id: "other", label: "其他", types: extra });

  const st = { on: new Set(types.map((t) => t.id)), min: 0, state: null };
  ctx.setShowResources(true);

  // --- headline -------------------------------------------------------------------------------------------------
  const totalMW = mwTypes.reduce((a, t) => a + (nat[t.id]?.value || 0), 0);
  const sites = mwTypes.reduce((a, t) => a + (nat[t.id]?.count || 0), 0);
  const top = el.appendChild(document.createElement("div"));
  top.innerHTML = tiles([
    { label: "發電容量", value: mw(totalMW), sub: `全國合計，地圖標示 ${int(sites)} 處` },
    { label: "水力", value: mw(nat.hydro?.value || 0), sub: `占 ${pct((nat.hydro?.value || 0) / totalMW, 0)}` },
    { label: "風電與太陽能", value: mw((nat.wind?.value || 0) + (nat.solar?.value || 0)), sub: "大型電廠，不含屋頂太陽能" },
  ]) + `<p class="adv-callout">${esc(res.summary?.note || "僅為已標示場址的總計。")}</p>`;

  // --- national mix ---------------------------------------------------------------------------------------------
  const mixBody = section(el, { title: "全國電力結構", kicker: "全國合計", note: "全國營運中的發電容量，按類型區分（2026年12月）。右側的場址數是地圖上標示的數量，只有大型電廠或電廠集中的地理區。燃油電廠（約 6,800 MW）沒有標示。" });
  const mixParts = mwTypes.map((t) => ({ key: t.id, label: t.name, value: nat[t.id]?.value || 0, color: t.color, text: mw(nat[t.id]?.value), icon: glyph(t, 14) })).sort((a, b) => b.value - a.value);
  const mixHover = (p) => {
    if (!p) { link.hover(null); bubbles.setSelected(null); return; }
    const set = new Set(visible().filter((it) => it.type === p.key).map((it) => it.idx));
    link.hover({ resources: set, dimOthers: true });
    bubbles.setSelected(new Set(visible().filter((it) => it.type === p.key).map((it) => it.key)));
  };
  const solo = (typeId) => {
    const only = st.on.size === 1 && st.on.has(typeId);
    st.on = only ? new Set(types.map((t) => t.id)) : new Set([typeId]);
    typeChips.set(st.on);
    apply();
  };
  shareBar(mixBody, { parts: mixParts, legend: false, onHover: mixHover, onClick: (p) => solo(p.key) });
  const mixBars = barList(mixBody, {
    rows: mixParts.map((p) => ({ ...p, sub: `${int(nat[p.key]?.count || 0)} 處場址` })),
    onHover: mixHover, onClick: (p) => solo(p.key), ariaLabel: "各類型已標示容量",
  });

  // --- filters --------------------------------------------------------------------------------------------------
  const fBody = section(el, { title: "篩選地圖", note: "切換類型（按住 Alt 點擊可只顯示單一類型）。地圖會調暗地形，並以圓圈標示各發電場址，大小代表容量。" });
  const typeChips = chips(fBody, {
    label: "資源類型",
    items: groups.flatMap((g) => g.types.map((t) => {
      const ty = typeById.get(t);
      return { key: t, label: ty.name, color: ty.color, icon: glyph(ty, 13), count: nat[t]?.count ?? null };
    })),
    onChange: (on) => { st.on = on; apply(); },
  });
  const quick = document.createElement("div");
  quick.className = "adv-row";
  quick.innerHTML = groups.map((g) => `<button type="button" class="adv-mini" data-g="${g.id}">${esc(g.label)}</button>`).join("") +
    `<button type="button" class="adv-mini" data-g="all">全部</button><button type="button" class="adv-mini" data-g="none">全不選</button>`;
  fBody.appendChild(quick);
  quick.addEventListener("click", (e) => {
    const g = e.target.closest("[data-g]")?.dataset.g;
    if (!g) return;
    st.on = g === "all" ? new Set(types.map((t) => t.id)) : g === "none" ? new Set() : new Set(groups.find((x) => x.id === g).types);
    typeChips.set(st.on);
    apply();
  });
  const slider = document.createElement("div");
  slider.className = "adv-slider";
  slider.innerHTML = `<label><span>最小規模</span><input type="range" min="0" max="3000" step="50" value="0" aria-label="發電場址最小容量（MW）"><b>不限規模</b></label>
    <p class="adv-note adv-min-note" hidden>設定最小值時，農業圖示會隱藏，因為它們不以 MW 計算。</p>`;
  fBody.appendChild(slider);
  const range = slider.querySelector("input");
  range.addEventListener("input", () => {
    st.min = +range.value;
    slider.querySelector("b").textContent = st.min ? `≥ ${int(st.min)} MW` : "不限規模";
    slider.querySelector(".adv-min-note").hidden = !st.min;
    apply();
  });
  const stateChip = document.createElement("div");
  stateChip.className = "adv-row adv-filterbar";
  fBody.appendChild(stateChip);
  stateChip.addEventListener("click", (e) => { if (e.target.closest("[data-clear-state]")) setState(null); });
  const legendBox = document.createElement("div");
  fBody.appendChild(legendBox);

  // --- top sites ------------------------------------------------------------------------------------------------
  const tBody = section(el, { title: "場址", note: "所有符合篩選條件的已標示場址。將游標移上去可在地圖上找到它，點擊可飛往該處。" });
  const sizeSort = (r) => (isMW(r.type) && fin(r.value) ? r.value : null);
  const table = createTable(tBody, {
    caption: "已標示的資源場址",
    search: "搜尋場址、州",
    searchText: (r) => `${r.name} ${r.name_en || ""} ${r.state || ""} ${stZh(r.state)} ${r.detail || ""} ${typeById.get(r.type)?.name || ""}`,
    rank: true,
    columns: [
      { key: "name", label: "場址", align: "l", width: "minmax(0,1.7fr)", value: (r) => r.name, html: (r) => `<span class="ic">${glyph(typeById.get(r.type), 13)}</span>${esc(r.name)}` },
      { key: "type", label: "類型", align: "l", width: "minmax(0,1fr)", value: (r) => typeById.get(r.type)?.name, text: (r) => typeById.get(r.type)?.name || r.type },
      { key: "state", label: "州", align: "l", width: "92px", value: (r) => stZh(r.state), text: (r) => stZh(r.state) || "–" },
      { key: "value", label: "規模", width: "minmax(0,.95fr)", value: sizeSort, text: (r) => sizeText(r), title: "依容量排序（MW；其他單位排在最後）" },
    ],
    rows: [],
    sort: { key: "value", dir: "desc" },
    maxHeight: 300,
    onHover: (r) => {
      link.hover(r ? { resources: new Set([r.idx]), dimOthers: true, label: r.name } : null);
      bubbles.setHot(r ? r.key : null);
    },
    onClick: (r) => flyTo(r),
  });
  function sizeText(r) {
    const t = typeById.get(r.type);
    if (!fin(r.value)) return "–";
    if (t?.unit === "MW") return mw(r.value);
    return `${int(r.value)} ${t?.unit || ""}`;
  }
  function flyTo(r) {
    focusPoint(app, r.x, r.y, Math.min(app.cam.maxScale, Math.max(app.cam.scale, (app.cam.fitScale || 1) * 3.2)));
  }

  // --- per state ------------------------------------------------------------------------------------------------
  const sBody = section(el, { title: "各州電力", note: "各州全部營運中的發電容量，按類型區分。點擊某州可只看該州，再點一次即可清除。" });
  const stateRows = states
    .map((s, i) => ({ key: s.abbr, label: s.name, idx: i, parts: s.energy?.by_type || {}, total: s.energy?.total || 0, text: mw(s.energy?.total) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);
  const stacks = stackedBars(sBody, {
    rows: stateRows, keys: mwTypes.map((t) => ({ key: t.id, label: t.name, color: t.color })), fmt: (v) => mw(v),
    ariaLabel: "各州發電容量",
    onHover: (x) => {
      if (!x) return link.hover(null);
      const sIdx = x.row.idx;
      const set = x.part ? new Set(items.filter((it) => it.state === x.row.key && it.type === x.part).map((it) => it.idx)) : undefined;
      link.hover({ states: new Set([sIdx]), resources: set, dimOthers: true, label: x.part ? `${x.row.label}：${typeById.get(x.part)?.name || x.part}` : x.row.label });
    },
    onClick: (x) => setState(st.state === x.row.key ? null : x.row.key, true),
  });
  const noPower = states.filter((s) => !(s.energy?.total > 0)).map((s) => stZh(s.abbr));
  if (noPower.length) sBody.insertAdjacentHTML("beforeend", `<p class="adv-note">沒有發電容量資料的州：${esc(noPower.join("、"))}。</p>`);

  // --- explainer ------------------------------------------------------------------------------------------------
  const eBody = section(el, { title: "圖示說明", note: "各資源類型、場址須達到的標示門檻，以及資料來源。" });
  eBody.innerHTML = groups.map((g) => `<h4 class="adv-h4">${esc(g.label)}</h4>${g.types.map((t) => {
    const ty = typeById.get(t);
    const s = nat[t] || {};
    const src = data.source(ty.source);
    const total = fin(s.value) ? (ty.unit === "MW" ? mw(s.value) : `${count3(s.value)} ${ty.unit}`) : "";
    return `<div class="adv-explain" style="--cc:${esc(ty.color)}"><span class="ic">${glyph(ty, 22)}</span><div>
      <b>${esc(ty.name)}</b> <span class="sub">標示 ${int(s.count || 0)} 處${total ? ` · ${ty.id === "refinery" ? "合計" : "全國"} ${esc(total)}` : ""} · 計量單位：${esc(ty.unit)}</span>
      <p>${esc(ty.description)}</p><span class="src">來源：${esc(src ? `${src.title}（${src.vintage || src.publisher}）` : ty.source)}</span></div></div>`;
  }).join("")}`).join("");

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["aneel", "pam", "ppm", "curated"], [
    "電廠容量取自電力監管局的登記資料。伊泰普水力電廠與巴拉圭共有，只計巴西的一半。",
    "容量不是發電量：1,000 MW 的太陽能一年的發電量，遠低於 1,000 MW 的核電廠；水力的發電量則隨雨量變動。",
    "風電、太陽能與生質能以地理區為單位加總，圖示放在區內電廠的平均位置附近。",
    "農作物與牲畜的圖示代表整個地理區，只標產量最大的幾處，位置只是示意。",
    "礦場與煉油廠由本站挑選，不是完整清單；礦場沒有產量。",
  ]));

  // --- map ------------------------------------------------------------------------------------------------------
  const bubbles = ctx.bubbles("sites", {
    rMax: 24,
    tip: (b) => {
      const it = b.it, t = typeById.get(it.type);
      return `<b>${esc(it.name)}</b><br>${esc(t.name)} · <b>${esc(mw(it.value))}</b>${it.state ? ` · ${esc(stZh(it.state))}` : ""}${it.detail ? `<br><span class="sub">${esc(it.detail)}</span>` : ""}`;
    },
    onHover: (b) => table.setHot(b ? b.key : null),
    onClick: (b) => { table.setHot(b.key); flyTo(b.it); },
  });

  function visible() {
    return items.filter((it) => st.on.has(it.type) && (!st.min || (isMW(it.type) && fin(it.value) && it.value >= st.min)) && (!st.state || it.state === st.state));
  }

  function setState(abbr, fly = false) {
    st.state = abbr;
    stacks.setSelected(abbr);
    apply();
    if (abbr && fly) {
      const b = app.highlightBounds({ states: new Set([stateIdx.get(abbr)]) });
      if (b) frameBox(app, b, { pad: 30, maxScale: 2.6 });
    }
  }

  function apply() {
    const typesOn = st.min ? new Set([...st.on].filter(isMW)) : st.on;
    const all = typesOn.size === types.length && !st.min;
    ctx.setResourceFilter(all ? null : { types: new Set(typesOn), minValue: st.min || undefined });
    const vis = visible();
    table.setRows(vis);
    const mwVis = vis.filter((it) => isMW(it.type) && fin(it.value));
    const vMax = Math.max(1, ...items.filter((it) => isMW(it.type) && fin(it.value)).map((it) => it.value));
    bubbles.set(mwVis.map((it) => ({ key: it.key, x: it.x, y: it.y, value: it.value, color: typeById.get(it.type).color, it })), { vMax });
    const sIdx = st.state ? stateIdx.get(st.state) : null;
    link.base({ dimOthers: true, states: sIdx != null ? new Set([sIdx]) : undefined });
    stateChip.innerHTML = st.state
      ? `<span class="adv-fchip">州：<b>${esc(states[sIdx]?.name || st.state)}</b> · ${int(vis.length)} 處場址<button type="button" data-clear-state aria-label="清除州篩選">✕</button></span>`
      : "";
    const r = (v) => 24 * Math.sqrt(v / vMax);
    legendBox.innerHTML = sizeLegend([100, 1000, 4000].filter((v) => v <= vMax * 1.2), r, (v) => `${int(v)} MW`, "圓圈面積＝容量");
    mixBars.setSelected(st.on.size === 1 ? [...st.on][0] : null);
  }
  apply();

  return {
    onMapHover(h) {
      if (h.resource) {
        const it = items[res.items.indexOf(h.resource)];
        if (it) table.setHot(it.key);
      }
    },
    onEscape() {
      if (st.state) { setState(null); return true; }
      return false;
    },
    destroy() {},
  };
}
