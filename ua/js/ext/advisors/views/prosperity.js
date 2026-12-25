// Prosperity & Housing advisor: wages vs rents, flat prices and unemployment.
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
    { label: "平均月薪", value: dollars(n.median_income), sub: "稅前，2025年，格里夫納" },
    { label: "一房公寓月租", value: dollars(n.median_rent), sub: "2026年11月，格里夫納" },
    { label: "失業率", value: pct(n.unemployment), sub: "2021年，戰前" },
  ]));

  // --- income vs home value -------------------------------------------------------------------------------------
  const aBody = section(el, { title: "房租占多少月薪", note: "一房公寓的平均月租（2026年11月）與平均月薪（2025年，稅前）的對照。虛線分別代表月薪的 25%、50%、75%：越往上，負擔越重。西部各州遠離前線，湧入許多民眾，房租反而最高。拖曳出矩形可選取地區，將游標移到地圖上可在此找到對應地區。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  let level = "states";
    for (const [id, label] of [["income", "月薪圖層"], ["rent", "房租圖層"], ["rentload", "租金負擔圖層"]]) {
    const b = lensButton(app, id, label);
    if (b) aCtl.appendChild(b);
  }
  const ratioDomain = [0.15, 0.8];
  const ratioColor = colorScale({ type: "seq", domain: ratioDomain, ramp: RAMPS.heat });
  const lv = () => data.levels[level];
  const inc = (r) => r.v.median_income;
  const price = (r) => (fin(r.v.median_rent) ? r.v.median_rent : null);
  const ratioOf = (r) => (fin(price(r)) && fin(inc(r)) && inc(r) > 0 ? price(r) / inc(r) : null);
  const scatter = createScatter(aBody, {
    height: 310, points: [],
    x: { label: "平均月薪", fmt: count3, log: true },
    y: { label: "一房公寓月租", fmt: count3, log: true },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    refLines: [{ k: 0.25, label: "25%" }, { k: 0.5, label: "50%" }, { k: 0.75, label: "75%" }],
    color: (c) => ratioColor(c), colorLabel: "租金占月薪", colorFmt: (v) => pct(+v),
    onHover: (p) => { link.hover(p ? rowsHighlight(lv(), [p.row]) : null); affTable.setHot(p ? p.key : null, false); },
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      affTable.setSelected(set);
      selInfo.innerHTML = sel.length ? `<b>已選取 ${int(sel.length)}</b> 個${lv().label} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: ratioDomain, fmt: (v) => pct(v, 0), label: "租金占月薪" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); affTable.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  aBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">租金負擔表</h4>`);
  const affTable = createTable(aBody, {
    caption: "房租與月薪", rank: true, maxHeight: 260, rows: [], search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "inc", label: "平均月薪", value: inc, text: (r) => money(inc(r)) },
      { key: "home", label: "月租", value: (r) => r.v.median_rent, text: (r) => dollars(r.v.median_rent) },
      { key: "ratio", label: "占月薪", value: (r) => ratioOf(r), html: (r) => fin(ratioOf(r)) ? `<span class="dot" style="background:${ratioColor(ratioOf(r))}"></span>${pct(ratioOf(r))}` : "–" },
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
    const pBody = section(el, { title: "房價", note: "二手一房公寓的平均開價（2026年11月），以當月匯率換算成格里夫納。只有基輔與 20 個州首府有數字，數字代表城市，不是整個區。遠離前線的西部城市與基輔最貴。" });
    const pCtl = document.createElement("div");
    pCtl.className = "adv-row";
    pBody.appendChild(pCtl);
    const lb = lensButton(app, "flat", "房價圖層");
    if (lb) pCtl.appendChild(lb);
    const pHost = document.createElement("div");
    pBody.appendChild(pHost);
    povHist = histogram(pHost, {
      values: counties.rows.filter((r) => fin(r.v.flat)).map((r) => ({ key: r.key, v: r.v.flat, w: r.v.population })), bins: 16, domain: [5e5, 4e6], height: 120,
      fmt: (v) => money(v), unitLabel: "個城市", label: "各城市房價直方圖",
      colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.heat })(t),
      markers: [],
      onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k)), { dim: true }) : null),
    });
    const povTable = createTable(pBody, {
      caption: "各城市房價", rank: true, maxHeight: 240, rows: counties.rows.filter((r) => fin(r.v.flat)), search: "搜尋城市",
      columns: [
        { key: "name", label: "城市", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
        { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
        { key: "flat", label: "一房公寓", value: (r) => r.v.flat, text: (r) => money(r.v.flat), bar: { max: 4e6, color: "rgba(232,119,74,.4)" } },
        { key: "yrs", label: "幾年薪水", value: (r) => (fin(r.v.income) ? r.v.flat / r.v.income / 12 : null), text: (r) => (fin(r.v.income) ? (r.v.flat / r.v.income / 12).toFixed(1) : "–") },
      ],
      sort: { key: "flat", dir: "desc" },
      onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),
      onClick: (r) => counties.focus(r),
    });
    ctx.cleanup(() => povTable.destroy());
  }

  // --- rent -----------------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "各州租金負擔", note: `一房公寓月租 ÷ 平均月薪。月薪是2025年的平均，房租是2026年11月，因此會略為偏高。` });
  const rentRows = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `每月 ${dollars(x.r.v.median_rent)}`, value: x.v, text: pct(x.v), row: x.r }));
  const rOpts = { onHover: (r) => link.hover(r ? rowsHighlight(states, [r.row]) : null), onClick: (r) => states.focus(r.row) };
  const hi = topBy(states.rows, (r) => r.v.rent_burden, { n: 10 });
  const lo = topBy(states.rows, (r) => r.v.rent_burden, { n: 5, asc: true });
  const rmax = Math.max(...hi.map((x) => x.v));
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最重</h4>`);
  barList(rBody, { ...rOpts, rows: rentRows(hi), max: rmax, ariaLabel: "租金負擔最重" });
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最輕</h4>`);
  barList(rBody, { ...rOpts, rows: rentRows(lo), max: rmax, ariaLabel: "租金負擔最輕" });

  // --- unemployment ---------------------------------------------------------------------------------------------
  const uBody = section(el, { title: "失業率", note: `15 至 70 歲勞動力中失業者的比例（2021年，戰前）。勞動力調查在2022年後停辦，因此沒有各地的最新數字。` });
  const uHost = document.createElement("div");
  let uLevel = "states";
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

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["yearbook", "rent", "flat", "cost", "lfs"], [
    "月薪只調查 10 人以上的企業與機構，是平均數而非中位數，不含軍人。",
    "房租取自國家統計局的物價調查，房價取自房地產平臺 LUN 的平均開價，兩者來源不同。",
    "薪資、房租與失業率都只有州的數字，因此這裡以州比較。",
    "克里米亞、頓內次克與盧甘斯克州沒有房租資料。",
  ]));

  return {
    onMapHover(h) {
      const l = lv();
      const r = h.cell >= 0 ? l.rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      affTable.setHot(r ? r.key : null);
      if (povHist && counties) {
        const c = h.cell >= 0 ? counties.rowAtCell(h.cell) : null;
        povHist.setHot(c ? povHist.binOf(c.v.flat)?.i ?? null : null);
      }
    },
    onEscape() {
      if (scatter.selected) { clearSel(); return true; }
      return false;
    },
  };
}
