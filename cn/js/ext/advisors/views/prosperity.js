// Prosperity & Housing advisor: household income vs GDP per person, then the census housing table (owning, renting,
// floor space, cars and running water).
import { esc, fin, colorScale, RAMPS } from "../core/util.js";
import { money, dollars, pct, int, count3, fmtShort } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, selectBox, lensButton, sourcesHtml, topBy, frameBtn } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";

const METRO_MIN = 1000000;
const m2 = (v) => (fin(v) ? `${v.toFixed(1)} m²` : "–");
// Census household measures: key → label, map lens, number format and histogram domain.
const MEASURES = [
  { key: "homeownership", label: "自有住宅", fmt: pct, domain: [0, 1], unit: "住在自有住宅的家戶" },
  { key: "rent", label: "租屋", fmt: pct, domain: [0, 0.9], unit: "租屋居住的家戶" },
  { key: "area_pc", label: "人均居住面積", fmt: m2, domain: [10, 75], unit: "每人平均住房面積" },
  { key: "cars", label: "有車家戶", fmt: pct, domain: [0, 0.9], unit: "擁有汽車的家戶" },
  { key: "water", label: "自來水", fmt: pct, domain: [0, 1], unit: "住房內有自來水的家戶" },
];

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat, ne = n.extra || {};
  const { states, metros, counties } = data.levels;
  const natRatio = n.gdp / n.population / n.income_pc;

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "人均可支配所得", value: dollars(n.income_pc), sub: "2024 年全國平均" },
    { label: "自有住宅", value: pct(ne.homeownership), sub: "占家庭戶，含農村自建房" },
    { label: "有車家戶", value: pct(ne.cars), sub: "占家庭戶" },
  ]));

  // --- output vs income -------------------------------------------------------------------------------------------
  const aBody = section(el, { title: "生產得多，不等於賺得多", note: "橫軸為居民人均可支配所得，縱軸為人均 GDP。虛線代表 GDP 是所得的 1.5、2.5、4 倍：越往上，產出留在居民手上的比例越低，常見於礦業與重工業城市。拖曳出矩形可選取，將游標移到地圖上可在此找到對應城市。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  let level = "metros";
  segmented(aCtl, { label: "地區", value: level, options: [{ value: "metros", label: "地級市" }, { value: "states", label: "省級" }], onChange: (v) => { level = v; drawIncome(); } });
  for (const [id, label] of [["income", "所得圖層"], ["gdp_pc", "人均 GDP 圖層"]]) {
    const b = lensButton(app, id, label);
    if (b) aCtl.appendChild(b);
  }
  const ratioDomain = [1.2, 5];
  const ratioColor = colorScale({ type: "seq", domain: ratioDomain, ramp: RAMPS.heat });
  const lv = () => data.levels[level];
  const scatter = createScatter(aBody, {
    height: 310, points: [],
    x: { label: "人均可支配所得", fmt: money, log: true },
    y: { label: "人均 GDP", fmt: money, log: true },
    size: { label: "人口", fmt: count3, max: 14, min: 2 },
    refLines: [{ k: 1.5, label: "1.5×" }, { k: 2.5, label: "2.5×" }, { k: 4, label: "4×" }],
    color: (c) => ratioColor(c), colorLabel: "GDP ÷ 所得", colorFmt: (v) => `×${(+v).toFixed(1)}`,
    onHover: (p) => { link.hover(p ? rowsHighlight(lv(), [p.row]) : null); incTable.setHot(p ? p.key : null, false); },
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      incTable.setSelected(set);
      selInfo.innerHTML = sel.length ? `<b>已選取 ${int(sel.length)}</b> 個${lv().noun} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: ratioDomain, fmt: (v) => `×${v}`, label: `人均 GDP ÷ 人均所得（全國 ×${natRatio.toFixed(1)}）` }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); incTable.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  aBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">所得排名</h4>`);
  const incTable = createTable(aBody, {
    caption: "可支配所得與人均 GDP", rank: true, maxHeight: 280, rows: [], search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "inc", label: "所得", value: (r) => r.v.income_pc, text: (r) => money(r.v.income_pc) },
      { key: "gdp", label: "人均 GDP", value: (r) => r.v.gdp_pc, text: (r) => money(r.v.gdp_pc) },
      { key: "ratio", label: "比值", value: (r) => r.v.gdp_income, html: (r) => (fin(r.v.gdp_income) ? `<span class="dot" style="background:${ratioColor(r.v.gdp_income)}"></span>×${r.v.gdp_income.toFixed(1)}` : "–") },
    ],
    sort: { key: "inc", dir: "desc" },
    onHover: (r) => { link.hover(r ? rowsHighlight(lv(), [r]) : null); scatter.setHot(r ? r.key : null); },
    onClick: (r) => lv().focus(r),
  });
  function drawIncome() {
    clearSel();
    const rows = lv().rows.filter((r) => fin(r.v.income_pc));
    scatter.update({
      points: rows.filter((r) => fin(r.v.gdp_pc)).map((r) => ({ key: r.key, x: r.v.income_pc, y: r.v.gdp_pc, s: r.v.population, c: r.v.gdp_income, label: r.name, sub: r.sub, row: r })),
      labels: topBy(rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key),
    });
    incTable.setRows(rows);
  }
  drawIncome();

  // --- homes and households, by county ----------------------------------------------------------------------------
  let hist = null, measure = MEASURES[1];
  if (counties) {
    const hBody = section(el, { title: "住宅與家戶", note: "2020 年人口普查長表（10% 抽樣）的家戶資料，以縣級單位統計。將游標移到長條上可在地圖標出這些地方，表格則列出全部。" });
    const ctl = document.createElement("div");
    ctl.className = "adv-row";
    hBody.appendChild(ctl);
    const lensSlot = document.createElement("span");
    selectBox(ctl, { label: "項目", value: measure.key, options: MEASURES.map((m) => ({ value: m.key, label: m.label })), onChange: (v) => { measure = MEASURES.find((m) => m.key === v); drawHomes(); } });
    ctl.appendChild(lensSlot);
    const hHost = document.createElement("div");
    hBody.appendChild(hHost);
    const cols = () => [
      { key: "name", label: "縣市區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
      { key: measure.key, label: measure.label, value: (r) => r.v[measure.key], text: (r) => measure.fmt(r.v[measure.key]), bar: { max: measure.domain[1], color: "rgba(63,156,130,.45)" } },
    ];
    const table = createTable(hBody, {
      caption: "縣級住宅與家戶", rank: true, maxHeight: 260, rows: [], search: "搜尋縣市區", columns: cols(), sort: { key: measure.key, dir: "desc" },
      onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),
      onClick: (r) => counties.focus(r),
    });
    const drawHomes = () => {
      hHost.innerHTML = "";
      lensSlot.replaceChildren(...[lensButton(app, measure.key, `${measure.label}圖層`)].filter(Boolean));
      const rows = counties.rows.filter((r) => fin(r.v[measure.key]));
      const us = ne[measure.key];
      hist = histogram(hHost, {
        values: rows.map((r) => ({ key: r.key, v: r.v[measure.key], w: r.v.population })), bins: 30, domain: measure.domain, height: 120,
        fmt: (v) => (measure.key === "area_pc" ? String(+v.toFixed(0)) : fmtShort("pct", v)), unitLabel: "個地方", label: `縣級${measure.label}直方圖`,
        colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.heat })(t),
        markers: fin(us) ? [{ v: us, label: `全國 ${measure.fmt(us)}` }] : [],
        onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k)), { dim: true }) : null),
      });
      table.setRows(rows);
      table.setColumns(cols(), { key: measure.key, dir: "desc" });
    };
    drawHomes();
    ctx.cleanup(() => table.destroy());
  }

  // --- renters by city --------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "哪裡的人在租房子", note: `租屋居住的家戶比例，僅列人口 ${count3(METRO_MIN)}以上的地級市。外來人口多的製造業城市最高，農業地區多為自建房而偏低。` });
  const rOpts = { onHover: (r) => link.hover(r ? rowsHighlight(metros, [r.row]) : null), onClick: (r) => metros.focus(r.row) };
  const mk = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `省外人口 ${pct(x.r.v.migrants, 0)}`, value: x.v, text: pct(x.v), row: x.r }));
  const hi = topBy(metros.rows, (r) => r.v.rent, { n: 10, min: METRO_MIN });
  const lo = topBy(metros.rows, (r) => r.v.rent, { n: 5, min: METRO_MIN, asc: true });
  const rmax = Math.max(...hi.map((x) => x.v));
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最高</h4>`);
  barList(rBody, { ...rOpts, rows: mk(hi), max: rmax, ariaLabel: "租屋比例最高" });
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最低</h4>`);
  barList(rBody, { ...rOpts, rows: mk(lo), max: rmax, ariaLabel: "租屋比例最低" });

  // --- income by province -----------------------------------------------------------------------------------------
  const uBody = section(el, { title: "各省所得", note: "2025 年居民人均可支配所得。這一年比地級市與全國平均的數字晚一年。" });
  const iv = topBy(states.rows, (r) => r.v.income_pc, { n: 40 });
  const uOpts = { max: iv[0]?.v || 1, onHover: (r) => link.hover(r ? rowsHighlight(states, [r.row]) : null), onClick: (r) => states.focus(r.row) };
  const mkS = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, value: x.v, text: dollars(x.v), row: x.r }));
  uBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最高</h4>`);
  barList(uBody, { ...uOpts, rows: mkS(iv.slice(0, 8)), ariaLabel: "所得最高的省份" });
  uBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最低</h4>`);
  barList(uBody, { ...uOpts, rows: mkS(iv.slice(-8).reverse()), ariaLabel: "所得最低的省份" });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["income_cities", "nbs_provinces", "gdp_cities", "census2020"], [
    `地級市的可支配所得只有 ${int(metros.rows.filter((r) => fin(r.v.income_pc)).length)} 個單位找得到公開整理值，其餘不在圖表中。`,
    "可支配所得是全體居民的平均數，不是中位數，高所得者會把平均拉高。",
    "人均 GDP 以 2024 年 GDP 除以 2020 年普查人口，所得則由各地統計局抽樣調查，兩者來源不同，比值只能粗略參考。",
    "自有住宅包含自建、購買與繼承；農村多為自建房，因此比例高不代表房價便宜。官方沒有公布各地的房價與租金。",
  ]));

  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? lv().rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      incTable.setHot(r ? r.key : null);
      if (hist && counties) {
        const c = h.cell >= 0 ? counties.rowAtCell(h.cell) : null;
        hist.setHot(c && fin(c.v[measure.key]) ? hist.binOf(c.v[measure.key])?.i ?? null : null);
      }
    },
    onEscape() {
      if (scatter.selected) { clearSel(); return true; }
      return false;
    },
  };
}
