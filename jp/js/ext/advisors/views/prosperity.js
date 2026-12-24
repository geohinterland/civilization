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
    { label: "平均課稅所得", value: dollars(n.median_income), sub: "每位納稅人，2024年度" },
    { label: "住宅地價", value: dollars(n.home_value), sub: "每平方公尺，2026年" },
    { label: "失業率", value: pct(n.unemployment), sub: "2020年國勢調查" },
  ]));

  // --- income vs home value -------------------------------------------------------------------------------------
  const aBody = section(el, { title: "一塊地要多少錢", note: "住宅地價與平均課稅所得的對照。日本沒有公布各地的房價，因此以地價代替。虛線代表買下 100 平方公尺（約 30 坪）住宅用地需要 2、5、10 年的所得，不含房屋。拖曳出矩形可選取地區，將游標移到地圖上可在此找到對應地區。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  let level = "metros";
  segmented(aCtl, { label: "地區", value: level, options: [{ value: "metros", label: "市區町村" }, { value: "states", label: "都道府縣" }], onChange: (v) => { level = v; drawAfford(); } });
  for (const [id, label] of [["income", "所得圖層"], ["home", "地價圖層"]]) {
    const b = lensButton(app, id, label);
    if (b) aCtl.appendChild(b);
  }
  const ratioDomain = [0.5, 10];
  const ratioColor = colorScale({ type: "seq", domain: ratioDomain, ramp: RAMPS.heat });
  const lv = () => data.levels[level];
  const inc = (r) => r.v.median_income;
  const ratioOf = (r) => (fin(r.v.home_value) && fin(inc(r)) && inc(r) > 0 ? (r.v.home_value * 100) / inc(r) : null);
  const scatter = createScatter(aBody, {
    height: 310, points: [],
    x: { label: "平均課稅所得", fmt: count3, log: true },
    y: { label: "住宅地價（每㎡）", fmt: count3, log: true },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    refLines: [{ k: 0.02, label: "2 年" }, { k: 0.05, label: "5 年" }, { k: 0.1, label: "10 年" }],
    color: (c) => ratioColor(c), colorLabel: "買 100㎡ 土地", colorFmt: (v) => `${(+v).toFixed(1)} 年所得`,
    onHover: (p) => { link.hover(p ? rowsHighlight(lv(), [p.row]) : null); affTable.setHot(p ? p.key : null, false); },
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      affTable.setSelected(set);
      selInfo.innerHTML = sel.length ? `<b>已選取 ${int(sel.length)}</b> 個${lv().label} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: ratioDomain, fmt: (v) => `${v} 年`, label: "買 100㎡ 住宅地所需的所得年數" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); affTable.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  aBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">土地負擔表</h4>`);
  const affTable = createTable(aBody, {
    caption: "地價與所得", rank: true, maxHeight: 260, rows: [], search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "inc", label: "所得", value: inc, text: (r) => money(inc(r)) },
      { key: "home", label: "地價／㎡", value: (r) => r.v.home_value, text: (r) => money(r.v.home_value) },
      { key: "ratio", label: "年數", value: (r) => ratioOf(r), html: (r) => fin(ratioOf(r)) ? `<span class="dot" style="background:${ratioColor(ratioOf(r))}"></span>${ratioOf(r).toFixed(1)} 年` : "–" },
    ],
    sort: { key: "ratio", dir: "desc" },
    onHover: (r) => { link.hover(r ? rowsHighlight(lv(), [r]) : null); scatter.setHot(r ? r.key : null); },
    onClick: (r) => lv().focus(r),
  });
  function drawAfford() {
    clearSel();
    const rows = lv().rows.filter((r) => fin(ratioOf(r)));
    scatter.update({
      points: rows.map((r) => ({ key: r.key, x: inc(r), y: r.v.home_value, s: r.v.population, c: ratioOf(r), label: r.name, sub: r.sub, row: r })),
      labels: topBy(rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key),
    });
    affTable.setRows(rows);
  }
  drawAfford();

  // --- poverty --------------------------------------------------------------------------------------------------
  let povHist = null;
  if (counties) {
    const pBody = section(el, { title: "生活保護", note: "領取生活保護（公共救助）的人口比例，2024年度每月平均。日本沒有公布市區町村的貧窮率，因此以此代替，而且這項資料只公布到都道府縣；領取者少不代表貧窮人口少。" });
    const pCtl = document.createElement("div");
    pCtl.className = "adv-row";
    pBody.appendChild(pCtl);
    const lb = lensButton(app, "poverty", "生活保護圖層");
    if (lb) pCtl.appendChild(lb);
    const pHost = document.createElement("div");
    pBody.appendChild(pHost);
    const usPov = (() => {
      let a = 0, w = 0;
      for (const r of counties.rows) if (fin(r.v.poverty) && fin(r.v.population)) { a += r.v.poverty * r.v.population; w += r.v.population; }
      return w ? a / w : null;
    })();
    povHist = histogram(pHost, {
      values: states.rows.map((r) => ({ key: r.key, v: r.v.poverty, w: r.v.population })), bins: 15, domain: [0, 0.03], height: 120,
      fmt: (v) => fmtShort("pct", v), unitLabel: "個都道府縣", label: "各都道府縣生活保護比例直方圖",
      colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.heat })(t),
      markers: fin(usPov) ? [{ v: usPov, label: `全國 ${pct(usPov)}` }] : [],
      onHover: (bin) => link.hover(bin ? rowsHighlight(states, bin.keys.map((k) => states.byKey.get(k)), { dim: true }) : null),
    });
    const povTable = createTable(pBody, {
      caption: "各都道府縣生活保護比例", rank: true, maxHeight: 240, rows: states.rows.filter((r) => fin(r.v.poverty)), search: "搜尋都道府縣",
      columns: [
        { key: "name", label: "都道府縣", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)}` },
        { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
        { key: "poverty", label: "生活保護", value: (r) => r.v.poverty, text: (r) => pct(r.v.poverty), bar: { max: 0.03, color: "rgba(232,119,74,.4)" } },
        { key: "income", label: "課稅所得", value: (r) => r.v.median_income, text: (r) => money(r.v.median_income) },
      ],
      sort: { key: "poverty", dir: "desc" },
      onHover: (r) => link.hover(r ? rowsHighlight(states, [r]) : null),
      onClick: (r) => states.focus(r),
    });
    ctx.cleanup(() => povTable.destroy());
  }

  // --- rent -----------------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "各市區町村房租負擔", note: `平均月租金 × 12 ÷ 平均課稅所得，僅列人口 ${count3(METRO_MIN)}以上的市區町村。這是一人獨自負擔整戶房租的比值，雙薪家庭較輕；只有人口較多的市區町村有房租資料。` });
  const rentRows = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `每月 ${dollars(x.r.v.median_rent)}`, value: x.v, text: pct(x.v), row: x.r }));
  const rOpts = { onHover: (r) => link.hover(r ? rowsHighlight(metros, [r.row]) : null), onClick: (r) => metros.focus(r.row) };
  const hi = topBy(metros.rows, (r) => r.v.rent_burden, { n: 10, min: METRO_MIN });
  const lo = topBy(metros.rows, (r) => r.v.rent_burden, { n: 5, min: METRO_MIN, asc: true });
  const rmax = Math.max(...hi.map((x) => x.v));
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最重</h4>`);
  barList(rBody, { ...rOpts, rows: rentRows(hi), max: rmax, ariaLabel: "租金負擔最重" });
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最輕</h4>`);
  barList(rBody, { ...rOpts, rows: rentRows(lo), max: rmax, ariaLabel: "租金負擔最輕" });

  // --- unemployment ---------------------------------------------------------------------------------------------
  const uBody = section(el, { title: "失業率", note: `完全失業者 ÷ 勞動力（2020年國勢調查，當時正值疫情）。` });
  const uHost = document.createElement("div");
  let uLevel = "metros";
  segmented(uBody, { label: "地區", value: uLevel, options: [{ value: "metros", label: "市區町村" }, { value: "states", label: "都道府縣" }], onChange: (v) => { uLevel = v; drawU(); } });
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

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["mic_tax", "landprice", "housing23", "welfare", "census20"], [
    "課稅所得是每位納稅義務人的平均值，已減去薪資所得扣除等項目，少數高所得者會拉高平均。",
    "地價是調查地點的平均值，不是成交價，也不含建物。4 個町村沒有調查點，682 個町村沒有房租資料。",
    "日本沒有公布市區町村的貧窮率與家戶所得中位數。",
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
