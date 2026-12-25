// Knowledge advisor: degrees, broadband and the Science yield.
import { esc, fin, ratio, colorScale, robustDomain, RAMPS } from "../core/util.js";
import { money, pct, int, count3, fmtShort } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, mapPicker, frameBtn, sourcesHtml, topBy } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { scienceLens } from "../core/lenses.js";

const METRO_MIN = 50000;

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat;
  const nation = app.data.nation;
  const { states, metros, counties } = data.levels;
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
    { label: "科技工作人數", value: count3(usSci), sub: `占全部工作 ${pct(usShare)}`, color: sci?.color },
    { label: "高等教育", value: pct(nation.metrics?.bachelors ?? wavg("bachelors")), sub: "20 歲以上，大專以上" },
    { label: "高中畢業以上", value: pct(nation.metrics?.matric), sub: "20 歲以上，2022年" },
  ]));

  // --- the map: degrees by default (the scatter's x axis), or the Science yield's share by metro ----------------
  const mapRow = document.createElement("div");
  mapRow.className = "adv-sec adv-mapsec";
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: counties ? "bachelors" : "science",
    options: [
      ...(counties ? [{ value: "bachelors", label: "高等教育", lens: () => "bachelors" }] : []),
      { value: "science", label: "科技工作", lens: () => scienceLens(data) },
      ...(counties ? [{ value: "matric", label: "高中畢業", lens: () => "matric" }, { value: "noqual", label: "未受過教育", lens: () => "noqual" }, { value: "nsc", label: "會考及格率", lens: () => "nsc" }, { value: "internet", label: "網路", lens: () => "internet" }] : []),
      { value: "terrain", label: "地形", lens: () => null },
    ],
  });

  // --- science yield --------------------------------------------------------------------------------------------
  const sBody = section(el, { title: "科技產出", note: `${esc(sci?.description || "從事專業、科學與技術服務業及資訊業的人員。")}占比排名只列人口 ${count3(METRO_MIN)}以上的市鎮。` });
  const sHost = document.createElement("div");
  let mode = "share";
  segmented(sBody, { label: "排名依據", value: mode, options: [{ value: "share", label: "工作占比" }, { value: "abs", label: "人數最多" }], onChange: (v) => { mode = v; drawSci(); } });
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
    el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">尚未建置 counties.json，因此缺少各市鎮圖表。</p>`);
    el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["stp"], []));
    return {};
  }

  // --- degrees vs income ----------------------------------------------------------------------------------------
  const dBody = section(el, { title: "學歷與薪水", note: "20 歲以上居民受過高等教育的比例（2022年），與當地正式工作月薪中位數（2024年）的對照；顏色代表未受過教育的比例。礦區與電廠所在地學歷不高、薪水卻高。拖曳可選取，將游標移到地圖上可找到某地。" });
  const dCtl = document.createElement("div");
  dCtl.className = "adv-row";
  dBody.appendChild(dCtl);
  let level = "metros";
  segmented(dCtl, { label: "地區", value: level, options: [{ value: "metros", label: "市鎮" }, { value: "states", label: "省" }], onChange: (v) => { level = v; drawDeg(); } });
  const lv = () => data.levels[level];
  const inc = (r) => r.v.median_income;
  const bbDom = robustDomain(counties.rows.map((r) => r.v.noqual), 0.02) || [0.02, 0.2];
  const bbColor = colorScale({ type: "seq", domain: bbDom, ramp: RAMPS.seq });
  const scatter = createScatter(dBody, {
    height: 300, points: [],
    x: { label: "高等教育", fmt: (v) => fmtShort("pct", v) },
    y: { label: "月薪中位數", fmt: count3, log: true },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    color: (c) => bbColor(c), colorLabel: "未受過教育", colorFmt: (v) => pct(v),
    onHover: (p) => link.hover(p ? rowsHighlight(lv(), [p.row]) : null),
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      selInfo.innerHTML = sel.length ? `<b>${int(sel.length)}</b> 個${lv().label} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  dBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.seq, domain: bbDom, fmt: (v) => fmtShort("pct", v), label: "未受過教育的比例（20 歲以上）" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  dBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  function drawDeg() {
    clearSel();
    const rows = lv().rows;
    scatter.update({
      points: rows.map((r) => ({ key: r.key, x: r.v.bachelors, y: inc(r), s: r.v.population, c: r.v.noqual, label: r.name, sub: r.sub, row: r })),
      labels: topBy(rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key),
    });
  }
  drawDeg();

  // --- students ------------------------------------------------------------------------------------------------
  const bBody = section(el, { title: "高中會考及格率", note: "2025年國家高中會考（NSC）的及格率，依學校所在地計算。全國 88%，但只計算有報考的人：許多學生在十到十一年級就已離開學校。" });
  const bHost = document.createElement("div");
  bBody.appendChild(bHost);
  const bbHist = histogram(bHost, {
    values: counties.rows.filter((r) => fin(r.v.nsc)).map((r) => ({ key: r.key, v: Math.max(r.v.nsc, 0.701), w: r.v.population })), bins: 15, domain: [0.7, 1], height: 120,
    fmt: (v) => fmtShort("pct", v), unitLabel: "個市鎮", label: "各市鎮會考及格率直方圖",
    colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.seq })(t),
    onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k)), { dim: true }) : null),
  });
  createTable(bBody, {
    caption: "各市鎮會考及格率", rank: true, maxHeight: 240, search: "搜尋市鎮",
    rows: counties.rows.filter((r) => fin(r.v.nsc)),
    columns: [
      { key: "name", label: "市鎮", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
      { key: "nsc", label: "及格率", value: (r) => r.v.nsc, text: (r) => pct(r.v.nsc), bar: { max: 1, color: "rgba(74,134,214,.4)" } },
      { key: "bachelors", label: "高等教育", value: (r) => r.v.bachelors, text: (r) => pct(r.v.bachelors) },
    ],
    sort: { key: "nsc", dir: "desc" },
    onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),
    onClick: (r) => counties.focus(r),
  });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["stp", "census22", "nsc", "dhet"], [
    "科技工作指資訊與通訊業，以及專業與技術服務業的正式就業（2024年），依雇主的郵遞區號歸類，總公司所在地可能偏高。",
    "高等教育包含大專文憑、學士與更高學位；普查沒有把它們分開公布到市鎮。",
    "各大學的學生人數標在文化顧問的地圖上。",
  ]));

  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? lv().rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      const c = h.cell >= 0 ? counties.rowAtCell(h.cell) : null;
      bbHist.setHot(c ? bbHist.binOf(c.v.nsc)?.i ?? null : null);
    },
    onEscape() {
      if (scatter.selected) { clearSel(); return true; }
      return false;
    },
  };
}
