// Knowledge advisor: degrees, broadband and the Science yield.
import { esc, fin, ratio, colorScale, robustDomain, RAMPS } from "../core/util.js";
import { money, pct, int, count3, fmtShort } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, mapPicker, frameBtn, sourcesHtml, topBy } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { scienceLens } from "../core/lenses.js";

const METRO_MIN = 1000000;

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat;
  const nation = app.data.nation;
  const { metros, counties } = data.levels;
  const sci = nation.yields?.find((y) => y.key === "science");
  const usSci = n.yields?.science;
  const usShare = ratio(usSci, n.employed);

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "科技從業人員", value: count3(usSci), sub: `占就業人口 ${pct(usShare)}`, color: sci?.color },
    { label: "大專以上", value: pct(n.extra?.college), sub: "3 歲以上人口" },
    { label: "平均受教育", value: `${n.extra?.schooling?.toFixed(1)} 年`, sub: `文盲率 ${pct(n.extra?.illiteracy)}` },
  ]));

  // --- the map: degrees by default (the scatter's x axis), or the Science yield's share by metro ----------------
  const mapRow = document.createElement("div");
  mapRow.className = "adv-sec adv-mapsec";
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: counties ? "bachelors" : "science",
    options: [
      ...(counties ? [{ value: "bachelors", label: "大專以上", lens: () => "bachelors" }] : []),
      { value: "science", label: "科技工作", lens: () => scienceLens(data) },
      ...(counties ? [{ value: "schooling", label: "受教育年數", lens: () => "schooling" }, { value: "illiteracy", label: "文盲率", lens: () => "illiteracy" }] : []),
      { value: "terrain", label: "地形", lens: () => null },
    ],
  });

  // --- science yield --------------------------------------------------------------------------------------------
  const sBody = section(el, { title: "科技產出", note: `${esc(sci?.description || "從事專業、科學與技術服務業及資訊業的人員。")}占比排名只列人口 ${count3(METRO_MIN)}以上的地級市。` });
  const sHost = document.createElement("div");
  let mode = "share";
  segmented(sBody, { label: "排名依據", value: mode, options: [{ value: "share", label: "就業占比" }, { value: "abs", label: "人數最多" }], onChange: (v) => { mode = v; drawSci(); } });
  const sMap = document.createElement("button");
  sMap.type = "button";
  sMap.className = "adv-mini";
  sMap.textContent = "依科技工作為地圖著色";
  sMap.addEventListener("click", () => picker.set("science"));
  sBody.querySelector(".adv-seg")?.after(sMap);
  sBody.appendChild(sHost);
  const share = (r) => ratio(r.v.y_science, r.v.employed);
  function drawSci() {
    sHost.innerHTML = "";
    const list = mode === "abs" ? topBy(metros.rows, (r) => r.v.y_science, { n: 12 }) : topBy(metros.rows, share, { n: 12, min: METRO_MIN });
    barList(sHost, {
      rank: true, ariaLabel: "科技領先者",
      rows: list.map((x) => ({ key: x.r.key, label: x.r.name, sub: mode === "abs" ? pct(share(x.r)) : `全國的 ${(share(x.r) / usShare).toFixed(2)} 倍`, value: x.v, text: mode === "abs" ? count3(x.v) : pct(x.v), color: sci?.color, row: x.r })),
      onHover: (r) => link.hover(r ? rowsHighlight(metros, [r.row]) : null),
      onClick: (r) => metros.focus(r.row),
    });
  }
  drawSci();

  if (!counties) {
    el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">尚未建置 counties.json，因此缺少縣級圖表。</p>`);
    el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["census2020"], []));
    return {};
  }

  // --- degrees vs income ----------------------------------------------------------------------------------------
  const dBody = section(el, { title: "學歷與產出", note: "橫軸為具大專以上學歷的人口占比，縱軸為人均 GDP，顏色為平均受教育年數。人均 GDP 只有地級市層級。拖曳可選取，將游標移到地圖上可找到某地。" });
  const dCtl = document.createElement("div");
  dCtl.className = "adv-row";
  dBody.appendChild(dCtl);
  let level = "metros";
  segmented(dCtl, { label: "地區", value: level, options: [{ value: "metros", label: "地級市" }, { value: "states", label: "省級" }], onChange: (v) => { level = v; drawDeg(); } });
  const lv = () => data.levels[level];
  const inc = (r) => r.v.gdp_pc;
  const bbDom = robustDomain(metros.rows.map((r) => r.v.schooling), 0.02) || [7, 12];
  const bbColor = colorScale({ type: "seq", domain: bbDom, ramp: RAMPS.seq });
  const scatter = createScatter(dBody, {
    height: 300, points: [],
    x: { label: "大專以上學歷", fmt: (v) => fmtShort("pct", v) },
    y: { label: "人均 GDP", fmt: money, log: true },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    color: (c) => bbColor(c), colorLabel: "平均受教育年數", colorFmt: (v) => `${(+v).toFixed(1)} 年`,
    onHover: (p) => link.hover(p ? rowsHighlight(lv(), [p.row]) : null),
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      selInfo.innerHTML = sel.length ? `<b>${int(sel.length)}</b> 個${lv().noun} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  dBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.seq, domain: bbDom, fmt: (v) => (+v).toFixed(1), label: "平均受教育年數" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  dBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  function drawDeg() {
    clearSel();
    const rows = lv().rows;
    scatter.update({
      points: rows.map((r) => ({ key: r.key, x: r.v.bachelors, y: inc(r), s: r.v.population, c: r.v.schooling, label: r.name, sub: r.sub, row: r })),
      labels: topBy(rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key),
    });
  }
  drawDeg();

  // --- broadband ------------------------------------------------------------------------------------------------
  const bBody = section(el, { title: "誰沒有機會讀書", note: "各縣級單位 15 歲以上人口的文盲率。東部多在 5% 以下，青藏高原與部分山區則超過三成。將游標移到長條上可標出這些地方。" });
  const bHost = document.createElement("div");
  bBody.appendChild(bHost);
  const bbHist = histogram(bHost, {
    values: counties.rows.map((r) => ({ key: r.key, v: r.v.illiteracy })), bins: 30, domain: [0, 0.5], height: 120,
    fmt: (v) => fmtShort("pct", v), unitLabel: "個地方", label: "縣級文盲率直方圖",
    colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.heat })(t),
    onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k)), { dim: true }) : null),
  });
  createTable(bBody, {
    caption: "縣級文盲率", rank: true, maxHeight: 240, search: "搜尋縣市區",
    rows: counties.rows.filter((r) => fin(r.v.illiteracy)),
    columns: [
      { key: "name", label: "縣市區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
      { key: "illiteracy", label: "文盲率", value: (r) => r.v.illiteracy, text: (r) => pct(r.v.illiteracy), bar: { max: 0.6, color: "rgba(74,134,214,.4)" } },
      { key: "bachelors", label: "大專以上", value: (r) => r.v.bachelors, text: (r) => pct(r.v.bachelors) },
    ],
    sort: { key: "illiteracy", dir: "desc" },
    onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),
    onClick: (r) => counties.focus(r),
  });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["census2020", "gdp_cities"], [
    "科技從業人員依居住地計算，並涵蓋整個行業：軟體公司的行政人員算在內，工廠裡的工程師則不算。",
    "大專以上包含大學專科、本科與研究所，以 3 歲以上人口為分母，與美國版以 25 歲以上成人為分母不同。",
    "文盲率與長者比例關係密切，老年人口多的農業縣會偏高。",
    "香港與澳門沒有普查的教育資料，因此不在圖上。",
  ]));

  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? lv().rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      const c = h.cell >= 0 ? counties.rowAtCell(h.cell) : null;
      bbHist.setHot(c ? bbHist.binOf(c.v.illiteracy)?.i ?? null : null);
    },
    onEscape() {
      if (scatter.selected) { clearSel(); return true; }
      return false;
    },
  };
}
