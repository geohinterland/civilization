// Knowledge advisor: degrees, broadband and the Science yield.
import { esc, fin, ratio, colorScale, robustDomain, RAMPS } from "../core/util.js";
import { money, pct, int, count3, fmtShort } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, mapPicker, frameBtn, sourcesHtml, topBy } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { scienceLens } from "../core/lenses.js";

const METRO_MIN = 250000;

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat;
  const nation = app.data.nation;
  const { metros, counties } = data.levels;
  const sci = nation.yields?.find((y) => y.key === "science");
  const usSci = n.yields?.science;
  const usShare = ratio(usSci, n.employed);
  const wavg = (k) => {
    if (!counties) return null;
    let a = 0, w = 0;
    for (const r of counties.rows) if (fin(r.v[k]) && fin(r.v.population)) { a += r.v[k] * r.v.population; w += r.v.population; }
    return w ? a / w : null;
  };

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "科技從業人員", value: count3(usSci), sub: `占就業人口 ${pct(usShare)}`, color: sci?.color },
    { label: "具學位者", value: pct(wavg("bachelors")), sub: "25 歲以上成人，學士以上" },
    { label: "寬頻", value: pct(wavg("broadband")), sub: "的家戶有申裝" },
  ]));

  // --- the map: degrees by default (the scatter's x axis), or the Science yield's share by metro ----------------
  const mapRow = document.createElement("div");
  mapRow.className = "adv-sec adv-mapsec";
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: counties ? "bachelors" : "science",
    options: [
      ...(counties ? [{ value: "bachelors", label: "學位", lens: () => "bachelors" }] : []),
      { value: "science", label: "科技工作", lens: () => scienceLens(data) },
      ...(counties ? [{ value: "broadband", label: "寬頻", lens: () => "broadband" }] : []),
      { value: "terrain", label: "地形", lens: () => null },
    ],
  });

  // --- science yield --------------------------------------------------------------------------------------------
  const sBody = section(el, { title: "科技產出", note: `${esc(sci?.description || "從事專業、科學與技術服務業及資訊業的人員。")}占比排名只列人口 ${count3(METRO_MIN)}以上的都會區。` });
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
      rows: list.map((x) => ({ key: x.r.key, label: x.r.name, sub: mode === "abs" ? pct(share(x.r)) : `全美的 ${(share(x.r) / usShare).toFixed(2)} 倍`, value: x.v, text: mode === "abs" ? count3(x.v) : pct(x.v), color: sci?.color, row: x.r })),
      onHover: (r) => link.hover(r ? rowsHighlight(metros, [r.row]) : null),
      onClick: (r) => metros.focus(r.row),
    });
  }
  drawSci();

  if (!counties) {
    el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">尚未建置 counties.json，因此缺少各郡圖表。</p>`);
    el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["acs_1yr"], []));
    return {};
  }

  // --- degrees vs income ----------------------------------------------------------------------------------------
  const dBody = section(el, { title: "學位與所得", note: "具學士以上學位的成人占比與家戶所得中位數的對照；顏色代表寬頻普及率。拖曳可選取，將游標移到地圖上可找到某地。" });
  const dCtl = document.createElement("div");
  dCtl.className = "adv-row";
  dBody.appendChild(dCtl);
  let level = "counties";
  segmented(dCtl, { label: "地區", value: level, options: [{ value: "counties", label: "郡" }, { value: "metros", label: "都會區" }], onChange: (v) => { level = v; drawDeg(); } });
  const lv = () => data.levels[level];
  const inc = (r) => (level === "counties" ? r.v.income : r.v.median_income);
  const bbDom = robustDomain(counties.rows.map((r) => r.v.broadband), 0.02) || [0.7, 0.95];
  const bbColor = colorScale({ type: "seq", domain: bbDom, ramp: RAMPS.seq });
  const scatter = createScatter(dBody, {
    height: 300, points: [],
    x: { label: "具學位的成人", fmt: (v) => fmtShort("pct", v) },
    y: { label: "家戶所得中位數", fmt: money, log: true },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    color: (c) => bbColor(c), colorLabel: "寬頻", colorFmt: (v) => pct(v),
    onHover: (p) => link.hover(p ? rowsHighlight(lv(), [p.row]) : null),
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      selInfo.innerHTML = sel.length ? `<b>${int(sel.length)}</b> 個${level} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  dBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.seq, domain: bbDom, fmt: (v) => fmtShort("pct", v), label: "有寬頻的家戶" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  dBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  function drawDeg() {
    clearSel();
    const rows = lv().rows;
    scatter.update({
      points: rows.map((r) => ({ key: r.key, x: r.v.bachelors, y: inc(r), s: r.v.population, c: r.v.broadband, label: r.name, sub: r.sub, row: r })),
      labels: topBy(rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key),
    });
  }
  drawDeg();

  // --- broadband ------------------------------------------------------------------------------------------------
  const bBody = section(el, { title: "誰沒有網路", note: "各郡有申裝任何寬頻（有線電視、光纖、DSL、衛星或行動數據方案）的家戶占比。將游標移到長條上可標出這些郡。" });
  const bHost = document.createElement("div");
  bBody.appendChild(bHost);
  const bbHist = histogram(bHost, {
    values: counties.rows.map((r) => ({ key: r.key, v: r.v.broadband })), bins: 30, domain: [0.5, 1], height: 120,
    fmt: (v) => fmtShort("pct", v), unitLabel: "個郡", label: "各郡寬頻普及率直方圖",
    colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.seq })(t),
    onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k)), { dim: true }) : null),
  });
  createTable(bBody, {
    caption: "各郡寬頻", rank: true, maxHeight: 240, search: "搜尋郡",
    rows: counties.rows.filter((r) => fin(r.v.broadband)),
    columns: [
      { key: "name", label: "郡", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
      { key: "broadband", label: "寬頻", value: (r) => r.v.broadband, text: (r) => pct(r.v.broadband), bar: { max: 1, color: "rgba(74,134,214,.4)" } },
      { key: "bachelors", label: "學位", value: (r) => r.v.bachelors, text: (r) => pct(r.v.bachelors) },
    ],
    sort: { key: "broadband", dir: "asc" },
    onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),
    onClick: (r) => counties.focus(r),
  });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["acs_1yr", "acs_5yr"], [
    "科技從業人員按居住地（ACS）而非工作地計算，並涵蓋整個產業（律師事務所的接待人員算在內，醫院的研究人員則不算）。",
    `學位與寬頻為 ${esc(data.countyVintage)} 的各郡數字；此處都會區數值為所屬各郡的人口加權彙整。`,
    "科技工作地圖只為大都會區與微型都會區著色（灰色六角格不在其中），因為產出資料來自略過小地區的 ACS 1 年期資料。",
    "寬頻指任何付費訂閱，包括手機數據方案：衡量的是家中能否上網，而非網速。",
    ...(data.countiesOffMap ? [`最小的 ${int(data.countiesOffMap)} 個郡比一個六角格還小，因此選取它們時地圖上不會標出任何範圍。`] : []),
  ]));

  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? lv().rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      const c = h.cell >= 0 ? counties.rowAtCell(h.cell) : null;
      bbHist.setHot(c ? bbHist.binOf(c.v.broadband)?.i ?? null : null);
    },
    onEscape() {
      if (scatter.selected) { clearSel(); return true; }
      return false;
    },
  };
}
