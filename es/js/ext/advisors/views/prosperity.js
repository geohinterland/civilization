// Prosperity & Housing advisor: income vs home values, poverty, rents and unemployment.
import { esc, fin, colorScale, RAMPS } from "../core/util.js";
import { money, dollars, pct, int, count3, fmtShort } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, lensButton, sourcesHtml, topBy, frameBtn } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";

const METRO_MIN = 50000;
const BIG_METRO = 100000;

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat;
  const { states, metros, counties } = data.levels;

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "每人淨所得", value: dollars(n.median_income), sub: "每年平均，2024年" },
    { label: "每戶淨所得", value: dollars(n.home_value), sub: "每年平均，2024年" },
    { label: "失業率", value: pct(n.unemployment), sub: "行政登記資料，2024年底" },
  ]));

  // --- income vs home value -------------------------------------------------------------------------------------
  const aBody = section(el, { title: "房租占多少所得", note: "70 平方公尺住宅的年租金與每戶平均淨所得的對照。虛線分別代表所得的 10%、15%、20%：越往上，負擔越重。租金是2022年的現有租約，現在新租的人要付得更多。拖曳出矩形可選取地區，將游標移到地圖上可在此找到對應地區。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  let level = "metros";
  segmented(aCtl, { label: "地區", value: level, options: [{ value: "metros", label: "司法區" }, { value: "states", label: "自治區" }], onChange: (v) => { level = v; drawAfford(); } });
  for (const [id, label] of [["hog", "每戶所得圖層"], ["rent", "房租圖層"]]) {
    const b = lensButton(app, id, label);
    if (b) aCtl.appendChild(b);
  }
  const ratioDomain = [0.08, 0.2];
  const ratioColor = colorScale({ type: "seq", domain: ratioDomain, ramp: RAMPS.heat });
  const lv = () => data.levels[level];
  const inc = (r) => r.v.home_value;
  const price = (r) => (fin(r.v.median_rent) ? r.v.median_rent * 12 : null);
  const ratioOf = (r) => (fin(price(r)) && fin(inc(r)) && inc(r) > 0 ? price(r) / inc(r) : null);
  const scatter = createScatter(aBody, {
    height: 310, points: [],
    x: { label: "每戶淨所得", fmt: count3, log: true },
    y: { label: "70 ㎡住宅年租金", fmt: count3, log: true },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    refLines: [{ k: 0.1, label: "10%" }, { k: 0.15, label: "15%" }, { k: 0.2, label: "20%" }],
    color: (c) => ratioColor(c), colorLabel: "租金占所得", colorFmt: (v) => pct(+v),
    onHover: (p) => { link.hover(p ? rowsHighlight(lv(), [p.row]) : null); affTable.setHot(p ? p.key : null, false); },
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      affTable.setSelected(set);
      selInfo.innerHTML = sel.length ? `<b>已選取 ${int(sel.length)}</b> 個${lv().label} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: ratioDomain, fmt: (v) => pct(v, 0), label: "租金占所得" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); affTable.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  aBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">租金負擔表</h4>`);
  const affTable = createTable(aBody, {
    caption: "房租與所得", rank: true, maxHeight: 260, rows: [], search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "inc", label: "每戶所得", value: inc, text: (r) => money(inc(r)) },
      { key: "home", label: "月租", value: (r) => r.v.median_rent, text: (r) => dollars(r.v.median_rent) },
      { key: "ratio", label: "占所得", value: (r) => ratioOf(r), html: (r) => fin(ratioOf(r)) ? `<span class="dot" style="background:${ratioColor(ratioOf(r))}"></span>${pct(ratioOf(r))}` : "–" },
    ],
    sort: { key: "ratio", dir: "desc" },
    onHover: (r) => { link.hover(r ? rowsHighlight(lv(), [r]) : null); scatter.setHot(r ? r.key : null); },
    onClick: (r) => lv().focus(r),
  });
  function drawAfford() {
    clearSel();
    const rows = lv().rows.filter((r) => fin(ratioOf(r)));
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
    const pBody = section(el, { title: "低所得人口", note: "依家庭人數調整後的所得，低於全國中位數六成的居民比例（2024年），也就是歐盟所說的「貧窮風險」。安達魯西亞、埃斯特雷馬杜拉與加那利群島較高。" });
    const pCtl = document.createElement("div");
    pCtl.className = "adv-row";
    pBody.appendChild(pCtl);
    const lb = lensButton(app, "poverty", "低所得比例圖層");
    if (lb) pCtl.appendChild(lb);
    const pHost = document.createElement("div");
    pBody.appendChild(pHost);
    const usPov = (() => {
      let a = 0, w = 0;
      for (const r of counties.rows) if (fin(r.v.poverty) && fin(r.v.population)) { a += r.v.poverty * r.v.population; w += r.v.population; }
      return w ? a / w : null;
    })();
    povHist = histogram(pHost, {
      values: counties.rows.map((r) => ({ key: r.key, v: r.v.poverty, w: r.v.population })), bins: 24, domain: [0, 0.45], height: 120,
      fmt: (v) => fmtShort("pct", v), unitLabel: "個司法區", label: "各司法區低所得比例直方圖",
      colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.heat })(t),
      markers: fin(usPov) ? [{ v: app.data.nation.metrics?.poverty ?? usPov, label: `全國 ${pct(n.poverty ?? app.data.nation.metrics?.poverty ?? usPov)}` }] : [],
      onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k)), { dim: true }) : null),
    });
    const povTable = createTable(pBody, {
      caption: "各司法區低所得比例", rank: true, maxHeight: 240, rows: counties.rows.filter((r) => fin(r.v.poverty)), search: "搜尋司法區",
      columns: [
        { key: "name", label: "司法區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
        { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
        { key: "poverty", label: "低所得比例", value: (r) => r.v.poverty, text: (r) => pct(r.v.poverty), bar: { max: 0.4, color: "rgba(232,119,74,.4)" } },
        { key: "income", label: "每人所得", value: (r) => r.v.income, text: (r) => money(r.v.income) },
      ],
      sort: { key: "poverty", dir: "desc" },
      onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),
      onClick: (r) => counties.focus(r),
    });
    ctx.cleanup(() => povTable.destroy());
  }

  // --- rent -----------------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "各司法區租金負擔", note: `70 平方公尺住宅的年租金 ÷ 每戶平均淨所得，僅列人口 ${count3(METRO_MIN)}以上的司法區。租金為2022年申報的現有租約，不含巴斯克與納瓦拉。` });
  const rentRows = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `每月 ${dollars(x.r.v.median_rent)}`, value: x.v, text: pct(x.v), row: x.r }));
  const rOpts = { onHover: (r) => link.hover(r ? rowsHighlight(metros, [r.row]) : null), onClick: (r) => metros.focus(r.row) };
  const hi = topBy(metros.rows, (r) => r.v.rent_burden, { n: 10, min: METRO_MIN });
  const lo = topBy(metros.rows, (r) => r.v.rent_burden, { n: 5, min: METRO_MIN, asc: true });
  const rmax = Math.max(...hi.map((x) => x.v));
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最重</h4>`);
  barList(rBody, { ...rOpts, rows: rentRows(hi), max: rmax, ariaLabel: "租金負擔最重" });
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最輕</h4>`);
  barList(rBody, { ...rOpts, rows: rentRows(lo), max: rmax, ariaLabel: "租金負擔最輕" });

  // --- appraised value: large municipalities only ---
  const vBody = section(el, { title: "買一間房子要多少錢", kicker: "2026年第2季", note: `一般住宅每平方公尺的平均估價，僅列人口 ${count3(METRO_MIN)}以上、且官方有公布房價的司法區。地名旁的年數是 70 平方公尺住宅的價格，相當於幾年的每戶淨所得。全國平均每平方公尺 ${dollars(n.price_m2)}。` });
  const pb = lensButton(app, "price", "房價圖層");
  if (pb) vBody.appendChild(pb);
  const priceRows = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `約 ${((x.v * 70) / x.r.v.home_value).toFixed(1)} 年所得`, value: x.v, text: dollars(x.v), row: x.r }));
  const pHi = topBy(metros.rows, (r) => r.v.price_m2, { n: 10, min: METRO_MIN });
  const pLo = topBy(metros.rows, (r) => r.v.price_m2, { n: 5, min: METRO_MIN, asc: true });
  const pMax = Math.max(...pHi.map((x) => x.v));
  vBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最貴</h4>`);
  barList(vBody, { ...rOpts, rows: priceRows(pHi), max: pMax, ariaLabel: "房價最高" });
  vBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最便宜</h4>`);
  barList(vBody, { ...rOpts, rows: priceRows(pLo), max: pMax, ariaLabel: "房價最低" });

  // --- unemployment ---------------------------------------------------------------------------------------------
  const uBody = section(el, { title: "失業率", note: `16 歲以上勞動力中失業者的比例（2024年底）。統計局依行政登記資料判定，與新聞常用的勞動力調查算法不同，兩者不宜直接比較。` });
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

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["renta", "tasado", "serpavi", "censo_anual"], [
    "所得取自稅務資料，是平均數而非中位數，已扣所得稅與社會保險。高所得者多的地方會被拉高。",
    "房價是銀行貸款時的估價，不是成交價。官方只公布人口約 2.5 萬以上的市鎮，因此約半數司法區沒有數字；有數字的司法區也只代表其中較大的市鎮。",
    "租金由各市鎮的中位數依租約件數加權，屬近似值。巴斯克與納瓦拉的稅制獨立，沒有資料。",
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
