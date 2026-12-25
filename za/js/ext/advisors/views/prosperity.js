// Prosperity & Housing advisor: jobs vs poverty, informal dwellings, electricity bills, house prices and unemployment.
import { esc, fin, colorScale, RAMPS } from "../core/util.js";
import { money, dollars, pct, int, count3, fmtShort } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, lensButton, sourcesHtml, topBy, frameBtn } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";

const METRO_MIN = 50000;

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat;
  const { states, metros, counties } = data.levels;

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "正式工作月薪", value: dollars(n.median_income), sub: "中位數，2024年，蘭特" },
        { label: "失業率", value: pct(n.unemployment), sub: "2026年第3季" },
    { label: "薪資吉尼係數", value: (app.data.nation.metrics?.gini ?? 0).toFixed(2), sub: "正式工作，1 為最不平均" },
  ]));

  // --- income vs home value -------------------------------------------------------------------------------------
  const aBody = section(el, { title: "工作在哪裡，貧困在哪裡", note: "橫軸是正式工作機會（每千名 15 至 64 歲居民，2024年），縱軸是就讀免學費學校的學生比例（2025年），後者可粗略代表貧困程度；顏色是正式工作的月薪。左上角多是種族隔離時期劃為「黑人家園」的鄉村：工作極少，幾乎所有學生都讀免學費學校。拖曳出矩形可選取地區，將游標移到地圖上可在此找到對應地區。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  let level = "metros";
  segmented(aCtl, { label: "地區", value: level, options: [{ value: "metros", label: "市鎮" }, { value: "states", label: "省" }], onChange: (v) => { level = v; drawAfford(); } });
  for (const [id, label] of [["jobs1000", "工作機會圖層"], ["nofee", "免學費學校圖層"], ["income", "月薪圖層"]]) {
    const b = lensButton(app, id, label);
    if (b) aCtl.appendChild(b);
  }
  const ratioDomain = [6000, 16000];
  const ratioColor = colorScale({ type: "seq", domain: ratioDomain, ramp: RAMPS.gold });
  const lv = () => data.levels[level];
  const inc = (r) => r.v.jobs1000;
  const price = (r) => r.v.nofee;
  const ratioOf = (r) => (fin(price(r)) && fin(inc(r)) && inc(r) > 0 ? r.v.median_income : null);
  const scatter = createScatter(aBody, {
    height: 310, points: [],
    x: { label: "每千人正式工作", fmt: (v) => String(Math.round(v)), log: true },
    y: { label: "免學費學校學生", fmt: (v) => fmtShort("pct", v) },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    color: (c) => ratioColor(c), colorLabel: "月薪中位數", colorFmt: (v) => dollars(+v),
    onHover: (p) => { link.hover(p ? rowsHighlight(lv(), [p.row]) : null); affTable.setHot(p ? p.key : null, false); },
    onClick: (p) => lv().focus(p.row),
    onBrush: (set) => {
      const sel = set ? lv().rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(lv(), sel, { dim: true }) : null, { frame: sel.length > 1 });
      affTable.setSelected(set);
      selInfo.innerHTML = sel.length ? `<b>已選取 ${int(sel.length)}</b> 個${lv().label} · ${count3(sel.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.gold, domain: ratioDomain, fmt: (v) => dollars(v), label: "正式工作月薪中位數" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  const clearSel = () => { scatter.setSelected(null); affTable.setSelected(null); link.base(null); selInfo.innerHTML = ""; };
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) clearSel(); });
  aBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">工作與貧困</h4>`);
  const affTable = createTable(aBody, {
    caption: "工作與貧困", rank: true, maxHeight: 260, rows: [], search: "搜尋地區",
    columns: [
      { key: "name", label: "地區", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
      { key: "inc", label: "每千人工作", value: inc, text: (r) => int(inc(r)) },
      { key: "home", label: "免學費學校", value: (r) => r.v.nofee, text: (r) => pct(r.v.nofee, 0) },
      { key: "ratio", label: "月薪", value: (r) => ratioOf(r), html: (r) => fin(ratioOf(r)) ? `<span class="dot" style="background:${ratioColor(ratioOf(r))}"></span>${dollars(ratioOf(r))}` : "–" },
    ],
    sort: { key: "inc", dir: "asc" },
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
    const pBody = section(el, { title: "住在鐵皮屋的家戶", note: "住在非正式住屋的家戶比例（2022年人口普查）。這類住屋多在有工作的城市與礦區周邊，不在最窮的鄉村；鄉村常見的是傳統泥屋。" });
    const pCtl = document.createElement("div");
    pCtl.className = "adv-row";
    pBody.appendChild(pCtl);
    const lb = lensButton(app, "informal", "非正式住屋圖層");
    if (lb) pCtl.appendChild(lb);
    const pHost = document.createElement("div");
    pBody.appendChild(pHost);
    const usPov = (() => {
      let a = 0, w = 0;
      for (const r of counties.rows) if (fin(r.v.informal) && fin(r.v.population)) { a += r.v.informal * r.v.population; w += r.v.population; }
      return w ? a / w : null;
    })();
    povHist = histogram(pHost, {
      values: counties.rows.map((r) => ({ key: r.key, v: fin(r.v.informal) ? Math.min(r.v.informal, 0.2999) : null, w: r.v.population })), bins: 20, domain: [0, 0.3], height: 120,
      fmt: (v) => fmtShort("pct", v), unitLabel: "個市鎮", label: "各市鎮非正式住屋比例直方圖",
      colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: RAMPS.heat })(t),
      markers: fin(usPov) ? [{ v: app.data.nation.metrics?.informal ?? usPov, label: `全國 ${pct(n.informal ?? app.data.nation.metrics?.informal ?? usPov)}` }] : [],
      onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => counties.byKey.get(k)), { dim: true }) : null),
    });
    const povTable = createTable(pBody, {
      caption: "各市鎮非正式住屋比例", rank: true, maxHeight: 240, rows: counties.rows.filter((r) => fin(r.v.informal)), search: "搜尋市鎮",
      columns: [
        { key: "name", label: "市鎮", align: "l", value: (r) => r.name, html: (r) => `${esc(r.name)} <span class="sub">${esc(r.sub)}</span>` },
        { key: "population", label: "人口", value: (r) => r.v.population, text: (r) => count3(r.v.population) },
        { key: "informal", label: "非正式住屋", value: (r) => r.v.informal, text: (r) => pct(r.v.informal), bar: { max: 0.4, color: "rgba(232,119,74,.4)" } },
        { key: "piped", label: "室內自來水", value: (r) => r.v.piped, text: (r) => pct(r.v.piped, 0) },
      ],
      sort: { key: "informal", dir: "desc" },
      onHover: (r) => link.hover(r ? rowsHighlight(counties, [r]) : null),
      onClick: (r) => counties.focus(r),
    });
    ctx.cleanup(() => povTable.destroy());
  }

  // --- rent -----------------------------------------------------------------------------------------------------
  const rBody = section(el, { title: "電費有多重", note: `每月 500 度電的帳單 ÷ 正式工作的月薪中位數，僅列人口 ${count3(METRO_MIN)}以上的市鎮。電費為2026／27年度，薪資為2024年。沒有正式工作的人負擔更重；符合條件的低收入戶每月有 50 度免費用電。` });
  const rentRows = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `350 度 ${dollars(x.r.v.median_rent)}`, value: x.v, text: pct(x.v), row: x.r }));
  const rOpts = { onHover: (r) => link.hover(r ? rowsHighlight(metros, [r.row]) : null), onClick: (r) => metros.focus(r.row) };
  const hi = topBy(metros.rows, (r) => r.v.rent_burden, { n: 10, min: METRO_MIN });
  const lo = topBy(metros.rows, (r) => r.v.rent_burden, { n: 5, min: METRO_MIN, asc: true });
  const rmax = Math.max(...hi.map((x) => x.v));
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最重</h4>`);
  barList(rBody, { ...rOpts, rows: rentRows(hi), max: rmax, ariaLabel: "電費負擔最重" });
  rBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最輕</h4>`);
  barList(rBody, { ...rOpts, rows: rentRows(lo), max: rmax, ariaLabel: "電費負擔最輕" });

  // --- house price index: the eight metros only ---
  const vBody = section(el, { title: "房價漲了多少", kicker: "2025年7月至2026年7月", note: "住宅價格指數的一年漲幅，未扣除物價。官方只公布 8 個都會，也沒有公布房價金額。" });
  const pb = lensButton(app, "price", "房價漲幅圖層");
  if (pb) vBody.appendChild(pb);
  const pRows = topBy(metros.rows, (r) => r.v.price, { n: 8 });
  barList(vBody, { ...rOpts, diverging: true, max: Math.max(...pRows.map((x) => Math.abs(x.v))), ariaLabel: "房價漲幅",
    rows: pRows.map((x) => ({ key: x.r.key, label: x.r.name, sub: x.r.sub, value: x.v, text: `${x.v >= 0 ? "+" : ""}${pct(x.v)}`, tone: x.v >= 0 ? "good" : "bad", row: x.r })) });

  // --- unemployment ---------------------------------------------------------------------------------------------
  const uBody = section(el, { title: "失業率", note: `15 至 64 歲勞動力中失業者的比例。季度調查只公布省與 8 個都會；要看各市鎮，只有2011年人口普查的數字。` });
  const uHost = document.createElement("div");
  let uLevel = "states";
  segmented(uBody, { label: "地區", value: uLevel, options: [{ value: "states", label: "省" }, { value: "metros", label: "8 個都會" }, { value: "old", label: "市鎮（2011年）" }], onChange: (v) => { uLevel = v; drawU(); } });
  uBody.appendChild(uHost);
  function drawU() {
    uHost.innerHTML = "";
    const lvU = uLevel === "states" ? states : metros;
    const old = uLevel === "old", pool = uLevel === "metros" ? metros.rows.filter((r) => r.ref.kind === "大都會") : lvU.rows;
    const min = old ? METRO_MIN : 0, get = (r) => (old ? r.v.unemp11 : r.v.unemployment), us = old ? app.data.nation.metrics?.unemp11 : n.unemployment, k = old ? 8 : 4;
    const high = topBy(pool, get, { n: k, min });
    const low = topBy(pool, get, { n: k, min, asc: true });
    const max = Math.max(...high.map((x) => x.v));
    const mk = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: uLevel !== "states" ? x.r.sub : "", value: x.v, text: pct(x.v), tone: x.v > us * 1.03 ? "bad" : x.v < us * 0.97 ? "good" : null, row: x.r }));
    const o = { max, onHover: (r) => link.hover(r ? rowsHighlight(lvU, [r.row]) : null), onClick: (r) => lvU.focus(r.row) };
    uHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最高</h4>`);
    barList(uHost, { ...o, rows: mk(high) });
    uHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">最低</h4>`);
    barList(uHost, { ...o, rows: mk(low) });
  }
  drawU();

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["stp", "sars", "schools", "census22", "nersa", "rppi", "qlfs", "census11"], [
    "薪資只計有報稅的正式工作，依雇主的郵遞區號歸類，總公司所在地可能偏高。約 350 萬名非正式就業者不在內。",
    "2022年普查沒有公布所得，各市鎮也沒有最新的貧窮率，因此以工作機會、免學費學校與住屋代替。",
    "南非另有「擴大定義」的失業率，把放棄找工作的人也算進去，數字更高；這裡用的是官方定義。",
    "有 18 個市鎮因2016年合併改界，沒有2011年的失業率。",
  ]));

  return {
    onMapHover(h) {
      const l = lv();
      const r = h.cell >= 0 ? l.rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      affTable.setHot(r ? r.key : null);
      if (povHist && counties) {
        const c = h.cell >= 0 ? counties.rowAtCell(h.cell) : null;
        povHist.setHot(c ? povHist.binOf(c.v.informal)?.i ?? null : null);
      }
    },
    onEscape() {
      if (scatter.selected) { clearSel(); return true; }
      return false;
    },
  };
}
