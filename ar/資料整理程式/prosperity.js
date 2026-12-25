// Prosperity & living conditions advisor: wages vs health insurance, poverty, sewers, violent crime and unemployment.
import { esc, fin, colorScale, RAMPS } from "../core/util.js";
import { money, dollars, pct, int, count3, fmtShort } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, lensButton, sourcesHtml, topBy, frameBtn } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";

const BIG_METRO = 100000;

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat;
  const { states, metros, counties } = data.levels;

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "月薪中位數", value: dollars(n.median_income), sub: "正式受僱者，2023年11月" },
    { label: "貧窮率", value: pct(n.poverty), sub: "31 個都會區，2026年上半年" },
    { label: "沒有健康保險", value: pct(n.uninsured), sub: "2022年人口普查" },
  ]));

  // --- wages vs health insurance -----------------------------------------------------------------------------------
  const aBody = section(el, { title: "薪資與健康保險", note: "橫軸是正式受僱者的月薪中位數（2023年11月，披索），縱軸是沒有健康保險的居民比例，顏色是自營工作者比例。在阿根廷，正式工作通常附帶醫療保險，因此非正式就業多的北部沒有保險的人最多；這些居民仍可免費使用公立醫院。拖曳出矩形可選取地區，將游標移到地圖上可在此找到對應地區。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  let level = "metros";
  segmented(aCtl, { label: "地區", value: level, options: [{ value: "metros", label: "司法區" }, { value: "states", label: "自治區" }], onChange: (v) => { level = v; drawAfford(); } });
  for (const [id, label] of [["income", "月薪圖層"], ["uninsured", "健康保險圖層"]]) {
    const b = lensButton(app, id, label);
    if (b) aCtl.appendChild(b);
  }
  const ratioDomain = [0.2, 0.45];
  const ratioColor = colorScale({ type: "seq", domain: ratioDomain, ramp: RAMPS.heat });
  const lv = () => data.levels[level];
  const inc = (r) => r.v.median_income;
  const price = (r) => r.v.uninsured;
  const ratioOf = (r) => r.v.selfemp;
  const scatter = createScatter(aBody, {
    height: 310, points: [],
    x: { label: "月薪中位數（披索）", fmt: count3, log: true },
    y: { label: "沒有健康保險", fmt: (v) => fmtShort("pct", v) },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    color: (c) => ratioColor(c), colorLabel: "自營工作者", colorFmt: (v) => pct(+v),
    onHover: (p) => { link.hover(p ? rowsHighlight(lv(), [p.row]) : null); affTable.setHot(p ? p.key : null, false); },
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      affTable.setSelected(set);
      selInfo.innerHTML = sel.length ? `<b>已選取 ${int(sel.length)}</b> 個${lv().label} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: ratioDomain, fmt: (v) => pct(v, 0), label: "自營工作者占就業者" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); affTable.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  aBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">比較表</h4>`);
  const affTable = createTable(aBody, {
    caption: "薪資與健康保險", rank: true, maxHeight: 260, rows: [], search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "inc", label: "月薪", value: inc, text: (r) => (fin(inc(r)) ? money(inc(r)) : "–") },
      { key: "price", label: "無健保", value: price, text: (r) => pct(price(r)) },
      { key: "ratio", label: "自營", value: (r) => ratioOf(r), html: (r) => fin(ratioOf(r)) ? `<span class="dot" style="background:${ratioColor(ratioOf(r))}"></span>${pct(ratioOf(r))}` : "–" },
    ],
    sort: { key: "price", dir: "desc" },
    onHover: (r) => { link.hover(r ? rowsHighlight(lv(), [r]) : null); scatter.setHot(r ? r.key : null); },
    onClick: (r) => lv().focus(r),
  });
  function drawAfford() {
    clearSel();
    const rows = lv().rows.filter((r) => fin(inc(r)) && fin(price(r)));
    scatter.update({
      points: rows.map((r) => ({ key: r.key, x: inc(r), y: price(r), s: r.v.population, c: ratioOf(r), label: r.name, sub: r.sub, row: r })),
      labels: topBy(rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key),
    });
    affTable.setRows(rows);
  }
  drawAfford();

  // --- poverty --------------------------------------------------------------------------------------------------
  let povHist = null;
  if (counties) {
    const pBody = section(el, { title: "貧窮率", kicker: "2026年上半年", note: "家庭所得買不起基本生活組合的居民比例。官方只調查 31 個都會區，因此只有這些都會區的主要縣有數字，同一都會區各縣數值相同。數字每半年大幅變動，2024年上半年曾超過五成。" });
    const pCtl = document.createElement("div");
    pCtl.className = "adv-row";
    pBody.appendChild(pCtl);
    const lb = lensButton(app, "poverty", "貧窮率圖層");
    if (lb) pCtl.appendChild(lb);
    const pHost = document.createElement("div");
    pBody.appendChild(pHost);
    const usPov = (() => {
      let a = 0, w = 0;
      for (const r of counties.rows) if (fin(r.v.poverty) && fin(r.v.population)) { a += r.v.poverty * r.v.population; w += r.v.population; }
      return w ? a / w : null;
    })();
    povHist = histogram(pHost, {
      values: counties.rows.map((r) => ({ key: r.key, v: r.v.poverty, w: r.v.population })), bins: 24, domain: [0.05, 0.55], height: 120,
      fmt: (v) => fmtShort("pct", v), unitLabel: "個司法區", label: "有調查的縣貧窮率直方圖",
      colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.heat })(t),
      markers: fin(usPov) ? [{ v: app.data.nation.metrics?.poverty ?? usPov, label: `全國 ${pct(n.poverty ?? app.data.nation.metrics?.poverty ?? usPov)}` }] : [],
      onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k)), { dim: true }) : null),
    });
    const povTable = createTable(pBody, {
      caption: "有調查的縣貧窮率", rank: true, maxHeight: 240, rows: counties.rows.filter((r) => fin(r.v.poverty)), search: "搜尋司法區",
      columns: [
        { key: "name", label: "司法區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
        { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
        { key: "poverty", label: "貧窮率", value: (r) => r.v.poverty, text: (r) => pct(r.v.poverty), bar: { max: 0.5, color: "rgba(232,119,74,.4)" } },
        { key: "income", label: "月薪", value: (r) => r.v.income, text: (r) => (fin(r.v.income) ? money(r.v.income) : "–") },
      ],
      sort: { key: "poverty", dir: "desc" },
      onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),
      onClick: (r) => counties.focus(r),
    });
    ctx.cleanup(() => povTable.destroy());
  }

  // --- living conditions: best and worst departments ---------------------------------------------------------------
  const rOpts = { onHover: (r) => link.hover(r ? rowsHighlight(metros, [r.row]) : null), onClick: (r) => metros.focus(r.row) };
  const natM = app.data.nation.metrics || {};
  const per100k = (v) => v.toFixed(1);
  for (const [k, title, kicker, note, fmt, hiT, loT, min] of [
    ["sewer", "廁所有沒有接到下水道", "2022年", `廁所接到公共下水道的家戶比例。全國 ${pct(natM.sewer)}。首都圈外圍的大縣明顯落後，許多家戶使用化糞池或滲井。僅列人口 ${count3(BIG_METRO)}以上的縣。`, (v) => pct(v), "最高", "最低", BIG_METRO],
    ["homicide", "凶殺案", "2023至2025年平均", `每十萬居民每年的蓄意殺人受害者。全國 ${per100k(natM.homicide || 0)}，在拉丁美洲屬於偏低。僅列人口 ${count3(BIG_METRO)}以上的縣。`, per100k, "最高", "最低", BIG_METRO],
    ["robbery", "搶劫", "2025年", `警方登記的搶劫件數，每十萬居民。全國 ${int(natM.robbery)}。報案意願與各省登記方式不同，會影響數字。僅列人口 ${count3(BIG_METRO)}以上的縣。`, int, "最高", "最低", BIG_METRO],
  ]) {
    const b = section(el, { title, kicker, note, open: k !== "robbery" });
    const btn = lensButton(app, k, `${title}圖層`);
    if (btn) b.appendChild(btn);
    const hi = topBy(metros.rows, (r) => r.v[k], { n: 8, min }), lo = topBy(metros.rows, (r) => r.v[k], { n: 8, min, asc: true });
    const max = Math.max(...hi.map((x) => x.v));
    const rows = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: x.r.sub, value: x.v, text: fmt(x.v), row: x.r }));
    b.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">${hiT}</h4>`);
    barList(b, { ...rOpts, rows: rows(hi), max, ariaLabel: `${title}${hiT}` });
    b.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">${loT}</h4>`);
    barList(b, { ...rOpts, rows: rows(lo), max, ariaLabel: `${title}${loT}` });
  }

  // --- unemployment ---------------------------------------------------------------------------------------------
  const uBody = section(el, { title: "失業率", note: `14 歲以上勞動力中失業者的比例（2022年人口普查），全國 ${pct(n.unemployment)}。普查問法較簡略，與新聞常用的勞動力調查不宜直接比較。` });
  const uHost = document.createElement("div");
  let uLevel = "metros";
  segmented(uBody, { label: "地區", value: uLevel, options: [{ value: "metros", label: "司法區" }, { value: "states", label: "自治區" }], onChange: (v) => { uLevel = v; drawU(); } });
  uBody.appendChild(uHost);
  function drawU() {
    uHost.innerHTML = "";
    const lvU = uLevel === "states" ? states : metros;
    const min = uLevel === "states" ? 0 : BIG_METRO;
    const high = topBy(lvU.rows, (r) => r.v.unemployment, { n: 8, min });
    const low = topBy(lvU.rows, (r) => r.v.unemployment, { n: 8, min, asc: true });
    const max = Math.max(...high.map((x) => x.v));
    const mk = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: uLevel === "metros" ? x.r.sub : "", value: x.v, text: pct(x.v), tone: x.v > n.unemployment * 1.03 ? "bad" : x.v < n.unemployment * 0.97 ? "good" : null, row: x.r }));
    const o = { max, onHover: (r) => link.hover(r ? rowsHighlight(lvU, [r.row]) : null), onClick: (r) => lvU.focus(r.row) };
    uHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最高</h4>`);
    barList(uHost, { ...o, rows: mk(high) });
    uHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最低</h4>`);
    barList(uHost, { ...o, rows: mk(low) });
  }
  drawU();

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["cep", "eph", "censo2022", "snic"], [
    "月薪只計有登記的受僱者，約占就業者的一半。2023年11月以後披索大幅貶值、物價上漲數倍，因此只適合比較各地高低。",
    "貧窮率以所得是否買得起基本生活組合計算，是絕對貧窮，與歐洲常用的相對貧窮不能直接比較。",
    "沒有健康保險指沒有職業醫療保險、私人醫療或政府方案。阿根廷的公立醫院對所有人免費。",
    "小縣的凶殺率會因一兩件案子大幅變動，因此只排名人口較多的縣。",
  ]));

  return {
    onMapHover(h) {
      const l = lv();
      const r = h.cell >= 0 ? l.rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      affTable.setHot(r ? r.key : null);
      if (povHist && counties) {
        const c = h.cell >= 0 ? counties.rowAtCell(h.cell) : null;
        povHist.setHot(c ? povHist.binOf(c.v.poverty)?.i ?? null : null);
      }
    },
    onEscape() {
      if (scatter.selected) { clearSel(); return true; }
      return false;
    },
  };
}
