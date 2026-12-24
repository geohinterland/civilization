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
    { label: "所得中位數", value: dollars(n.median_income), sub: "每個納稅單位，112年度" },
    { label: "房價中位數", value: money(n.home_value), sub: `所得的 ${(n.home_value / n.median_income).toFixed(1)} 倍` },
    { label: "失業率", value: pct(n.unemployment), sub: "114年平均" },
  ]));

  // --- income vs home value -------------------------------------------------------------------------------------
  const aBody = section(el, { title: "一間房子要多少錢", note: "房價中位數與所得中位數的對照。虛線分別代表 10、20、30 年的所得：越往上，房子越難負擔。拖曳出矩形可選取地區，將游標移到地圖上可在此找到對應地區。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  let level = "metros";
  segmented(aCtl, { label: "地區", value: level, options: [{ value: "metros", label: "鄉鎮市區" }, { value: "states", label: "縣市" }], onChange: (v) => { level = v; drawAfford(); } });
  for (const [id, label] of [["income", "所得圖層"], ["home", "房價圖層"]]) {
    const b = lensButton(app, id, label);
    if (b) aCtl.appendChild(b);
  }
  const ratioDomain = [8, 35];
  const ratioColor = colorScale({ type: "seq", domain: ratioDomain, ramp: RAMPS.heat });
  const lv = () => data.levels[level];
  const inc = (r) => r.v.median_income;
  const ratioOf = (r) => (fin(r.v.home_value) && fin(inc(r)) && inc(r) > 0 ? r.v.home_value / inc(r) : null);
  const scatter = createScatter(aBody, {
    height: 310, points: [],
    x: { label: "所得中位數", fmt: count3, log: true },
    y: { label: "房價中位數", fmt: count3, log: true },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    refLines: [{ k: 10, label: "10×" }, { k: 20, label: "20×" }, { k: 30, label: "30×" }],
    color: (c) => ratioColor(c), colorLabel: "房價所得比", colorFmt: (v) => `×${(+v).toFixed(1)}`,
    onHover: (p) => { link.hover(p ? rowsHighlight(lv(), [p.row]) : null); affTable.setHot(p ? p.key : null, false); },
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      affTable.setSelected(set);
      selInfo.innerHTML = sel.length ? `<b>已選取 ${int(sel.length)}</b> 個${lv().label} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: ratioDomain, fmt: (v) => `×${v}`, label: "房價所得比" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); affTable.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  aBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">住房負擔表</h4>`);
  const affTable = createTable(aBody, {
    caption: "房價與所得", rank: true, maxHeight: 260, rows: [], search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "inc", label: "所得", value: inc, text: (r) => money(inc(r)) },
      { key: "home", label: "房價", value: (r) => r.v.home_value, text: (r) => money(r.v.home_value) },
      { key: "ratio", label: "比值", value: (r) => ratioOf(r), html: (r) => fin(ratioOf(r)) ? `<span class="dot" style="background:${ratioColor(ratioOf(r))}"></span>×${ratioOf(r).toFixed(1)}` : "–" },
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
  if (states) {
    const pBody = section(el, { title: "低收入戶與中低收入戶", note: "列冊低收與中低收入戶人口占總人口的比例（114年底）。只有縣市層級資料。這是福利資格認定，不是所得貧窮率。" });
    const pCtl = document.createElement("div");
    pCtl.className = "adv-row";
    pBody.appendChild(pCtl);
    const lb = lensButton(app, "poverty", "低收比例圖層");
    if (lb) pCtl.appendChild(lb);
    const pHost = document.createElement("div");
    pBody.appendChild(pHost);
    const usPov = (() => {
      let a = 0, w = 0;
      for (const r of states.rows) if (fin(r.v.poverty) && fin(r.v.population)) { a += r.v.poverty * r.v.population; w += r.v.population; }
      return w ? a / w : null;
    })();
    povHist = histogram(pHost, {
      values: states.rows.map((r) => ({ key: r.key, v: r.v.poverty, w: r.v.population })), bins: 24, domain: [0, 0.12], height: 120,
      fmt: (v) => fmtShort("pct", v), unitLabel: "個縣市", label: "各縣市低收比例直方圖",
      colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.heat })(t),
      markers: fin(usPov) ? [{ v: usPov, label: `全臺 ${pct(usPov)}` }] : [],
      onHover: (bin) => link.hover(bin ? rowsHighlight(states, bin.keys.map((k) => states.byKey.get(k)), { dim: true }) : null),
    });
    const povTable = createTable(pBody, {
      caption: "各縣市低收比例", rank: true, maxHeight: 240, rows: states.rows.filter((r) => fin(r.v.poverty)), search: "搜尋縣市",
      columns: [
        { key: "name", label: "縣市", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
        { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
        { key: "poverty", label: "低收比例", value: (r) => r.v.poverty, text: (r) => pct(r.v.poverty), bar: { max: 0.12, color: "rgba(232,119,74,.4)" } },
        { key: "median_income", label: "所得", value: (r) => r.v.median_income, text: (r) => money(r.v.median_income) },
      ],
      sort: { key: "poverty", dir: "desc" },
      onHover: (r) => link.hover(r ? rowsHighlight(states, [r]) : null),
      onClick: (r) => states.focus(r),
    });
    ctx.cleanup(() => povTable.destroy());
  }

  // --- rent -----------------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "各鄉鎮市區租金負擔", note: `實價登錄租金中位數 × 12 ÷ 納稅單位所得中位數，僅列人口 ${count3(METRO_MIN)}以上的鄉鎮市區。這是兩個中位數的比值：租屋者的所得通常低於家戶中位數，因此實際負擔更重。` });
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
  const uBody = section(el, { title: "失業率", note: `失業人口 ÷ 勞動力（主計總處，114年）。只公布到縣市。` });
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

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["fia_income", "lvr", "dgbas_county"], [
    "鄉鎮市區的所得是報稅資料的納稅單位中位數（112年度），未申報者不在內；縣市的所得是家庭收支調查的每戶可支配所得中位數（114年）。兩者定義不同，不可互相比較。",
    "房價與租金為實價登錄成交案件的中位數（114年第4季至115年第3季），反映有成交的物件，不是所有住宅的價值；成交不到 5 件的地方留白。新竹市與嘉義市的登錄資料不分區，各區使用全市數值。",
    "租金所得比是比較兩群不同的人的中位數，僅供粗略參考，並非租屋者的實際負擔。",
    "低收與中低收入戶的認定標準各縣市不同，跨縣市比較時請留意。",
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
