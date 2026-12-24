// People advisor: population, growth, density, age and immigration.
import { esc, fin, colorScale, robustDomain, RAMPS } from "../core/util.js";
import { pct, int, signedPct, count3, fmtShort, fmtValue } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, mapPicker, frameBtn, sourcesHtml, topBy } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { growthLens } from "../core/lenses.js";

const METRO_MIN = 1000000;

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat;
  const { states, metros, counties } = data.levels;
  const yrs = n.growth_years || [];

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "居民", value: count3(n.population), sub: data.vintage },
    { label: `${yrs.join("–")} 年成長率`, value: signedPct(n.growth, 2), sub: "兩次人口普查比較" },
    { label: "地級單位", value: int(metros.rows.length), sub: counties ? `${int(counties.rows.length)} 個縣級單位` : "" },
  ]));

  // --- the map: growth by default, so the map tells the same story as the first chart ---------------------------
  let gLevel = "metros";
  const mapRow = document.createElement("div");
  mapRow.className = "adv-sec adv-mapsec";
  el.appendChild(mapRow);
  const lensOpt = (value, label, id) => ({ value, label, lens: () => id });
  const picker = mapPicker(ctx, mapRow, {
    value: "growth",
    options: [
      { value: "growth", label: "成長率", lens: () => growthLens(data, gLevel) },
      ...(counties ? [lensOpt("density", "人口密度", "density"), lensOpt("age", "年齡", "age"), lensOpt("foreign_born", "省外人口", "migrants"), lensOpt("minority", "民族", "minority"), lensOpt("elder", "高齡", "elder"), lensOpt("urban", "都市化", "urban")] : []),
      { value: "terrain", label: "地形", lens: () => null },
    ],
  });

  // --- growth ---------------------------------------------------------------------------------------------------
  const gBody = section(el, { title: "誰在成長，誰在萎縮", note: `${yrs.join("–")} 年人口變化，取自兩次全國人口普查，已調整為相同界線。僅列人口 ${count3(METRO_MIN)}以上的地級市。` });
  const gHost = document.createElement("div");
  segmented(gBody, { label: "地區", value: gLevel, options: [{ value: "metros", label: "地級市" }, { value: "states", label: "省級" }], onChange: (v) => { gLevel = v; drawGrowth(); if (picker.value === "growth") picker.refresh(); } });
  gBody.appendChild(gHost);
  function drawGrowth() {
    gHost.innerHTML = "";
    const lv = gLevel === "metros" ? metros : states;
    const min = gLevel === "metros" ? METRO_MIN : 0;
    const fast = topBy(lv.rows, (r) => r.v.growth, { n: 8, min });
    const slow = topBy(lv.rows, (r) => r.v.growth, { n: 8, min, asc: true });
    const max = Math.max(...[...fast, ...slow].map((x) => Math.abs(x.v)));
    const mk = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: gLevel === "metros" ? x.r.sub : "", value: x.v, text: signedPct(x.v), tone: x.v >= 0 ? "good" : "bad", row: x.r }));
    const opts = {
      diverging: true, max,
      onHover: (r) => link.hover(r ? rowsHighlight(lv, [r.row]) : null),
      onClick: (r) => lv.focus(r.row),
    };
    gHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">成長最快</h4>`);
    barList(gHost, { ...opts, rows: mk(fast), ariaLabel: "成長最快" });
    gHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">${slow.every((x) => x.v < 0) ? "人口減少" : "成長最慢"}</h4>`);
    barList(gHost, { ...opts, rows: mk(slow), ariaLabel: "成長最慢" });
  }
  drawGrowth();

  if (!counties) {
    el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">尚未建置 counties.json，因此缺少縣級圖表。</p>`);
    el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["census2020", "census_growth"], []));
    return {};
  }

  // --- migration between provinces ------------------------------------------------------------------------------
  const mBody = section(el, { title: "人往哪裡去", note: "住在外省的人口有多少流進、流出各省（2020 年人口普查，以戶口登記地判定）。將游標移到省份上可在地圖標出，點擊可開啟。" });
  const mHost = document.createElement("div");
  let mMode = "net";
  segmented(mBody, { label: "計算方式", value: mMode, options: [{ value: "net", label: "淨流入人數" }, { value: "pct", label: "占當地人口" }], onChange: (v) => { mMode = v; drawMig(); } });
  mBody.appendChild(mHost);
  function drawMig() {
    mHost.innerHTML = "";
    const f = mMode === "net" ? (r) => r.v.net_migration : (r) => r.v.net_migration_pct;
    const inn = topBy(states.rows, f, { n: 8 }), out = topBy(states.rows, f, { n: 8, asc: true });
    const max = Math.max(...[...inn, ...out].map((x) => Math.abs(x.v)));
    const text = (v) => (mMode === "net" ? `${v >= 0 ? "+" : "−"}${count3(Math.abs(v))}` : signedPct(v));
    const mk = (list) => list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `流入 ${count3(x.r.v.inflow)}・流出 ${count3(x.r.v.outflow)}`, value: x.v, text: text(x.v), tone: x.v >= 0 ? "good" : "bad", row: x.r }));
    const opts = { diverging: true, max, onHover: (r) => link.hover(r ? rowsHighlight(states, [r.row]) : null), onClick: (r) => states.focus(r.row) };
    mHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">流入最多</h4>`);
    barList(mHost, { ...opts, rows: mk(inn), ariaLabel: "流入最多的省份" });
    mHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">流出最多</h4>`);
    barList(mHost, { ...opts, rows: mk(out), ariaLabel: "流出最多的省份" });
  }
  drawMig();

  // --- density --------------------------------------------------------------------------------------------------
  const dBody = section(el, { title: "有多擁擠", note: "各縣級單位每平方公里的居民數（對數刻度）。切換到「人口」可依人口加權，看出多數人住在高密度的那一端。將游標移到長條上可看到這些地方，點擊可維持標示。" });
  const dCtl = document.createElement("div");
  dCtl.className = "adv-row";
  dBody.appendChild(dCtl);
  let weighted = false, pinnedBin = null;
  segmented(dCtl, { label: "計算方式", value: "counties", options: [{ value: "counties", label: "縣級單位" }, { value: "people", label: "人口" }], onChange: (v) => { weighted = v === "people"; drawHist(); } });
  const dLens = document.createElement("button");
  dLens.type = "button";
  dLens.className = "adv-mini";
  dLens.textContent = "依人口密度為地圖著色";
  dLens.addEventListener("click", () => picker.set("density"));
  dCtl.appendChild(dLens);
  const histHost = document.createElement("div");
  dBody.appendChild(histHost);
  const binInfo = document.createElement("div");
  binInfo.className = "adv-brushinfo";
  dBody.appendChild(binInfo);
  let hist = null;
  const usDensity = counties.rows.reduce((a, r) => a + (r.v.population || 0), 0) / counties.rows.reduce((a, r) => a + (r.v.land_km2 || 0), 0);
  const cByKey = counties.byKey;
  const densRamp = RAMPS.heat;
  function drawHist() {
    histHost.innerHTML = "";
    const vals = counties.rows.map((r) => ({ key: r.key, v: r.v.density, w: r.v.population }));
    const dom = [0.3, 30000];
    hist = histogram(histHost, {
      values: vals, log: true, bins: 30, domain: dom, weighted, height: 130,
      fmt: (v) => fmtShort("float", v), unitLabel: "個地方", weightFmt: (w) => `${count3(w)}人`,
      label: "縣級人口密度直方圖",
      colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: densRamp })(t),
      markers: [{ v: usDensity, label: "全國平均" }],
      onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => cByKey.get(k)), { dim: true }) : null),
      onClick: (bin) => {
        pinnedBin = pinnedBin === bin.i ? null : bin.i;
        const rows = pinnedBin != null ? bin.keys.map((k) => cByKey.get(k)) : [];
        link.base(rows.length ? rowsHighlight(counties, rows, { dim: true }) : null, { frame: rows.length > 1 });
        binInfo.innerHTML = rows.length ? `<b>每平方公里 ${fmtShort("float", bin.x0)}–${fmtShort("float", bin.x1)} 人的地方共 ${int(rows.length)}</b> 個 · ${count3(rows.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
      },
    });
  }
  binInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) { pinnedBin = null; link.base(null); binInfo.innerHTML = ""; } });
  drawHist();

  // --- age and foreign-born -------------------------------------------------------------------------------------
  const aBody = section(el, { title: "年齡與外來人口", note: "每個點是一個縣級單位：橫軸為年齡中位數，縱軸為戶口在外省的人口占比，大小為人口，顏色為密度。拖曳出矩形可選取，並在地圖上亮起。將游標移到地圖上可在此找到對應的點。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  aCtl.innerHTML = `<span class="adv-note">地圖著色依據</span><button type="button" class="adv-mini" data-map="age">年齡中位數</button><button type="button" class="adv-mini" data-map="migrants">省外人口</button>`;
  aCtl.addEventListener("click", (e) => { const v = e.target.closest("[data-map]")?.dataset.map; if (v) picker.set(v); });
  const dDom = robustDomain(counties.rows.map((r) => r.v.density), 0.02, true) || [1, 2000];
  const dColor = colorScale({ type: "seq", domain: dDom, log: true, ramp: RAMPS.heat });
  const big = topBy(counties.rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key);
  const scatter = createScatter(aBody, {
    height: 310,
    points: counties.rows.map((r) => ({ key: r.key, x: r.v.median_age, y: r.v.migrants, s: r.v.population, c: r.v.density, label: r.name, sub: r.sub, row: r })),
    x: { label: "年齡中位數", fmt: (v) => String(+v.toFixed(0)) },
    y: { label: "省外人口", fmt: (v) => fmtShort("pct", v) },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    color: (c) => dColor(c), colorLabel: "人口密度", colorFmt: (v) => `${fmtValue("float", v)} 人/平方公里`,
    labels: big,
    refX: fin(medianOf(counties.rows, "median_age")) ? [{ v: medianOf(counties.rows, "median_age"), label: "縣級中位數" }] : [],
    onHover: (p) => link.hover(p ? rowsHighlight(counties, [p.row]) : null),
    onClick: (p) => counties.focus(p.row),
    onBrush: (set) => {
      const sel = set ? counties.rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(counties, sel, { dim: true }) : null, { frame: sel.length > 1 });
      selInfo.innerHTML = sel.length ? selSummary(sel) : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: dDom, log: true, fmt: (v) => fmtShort("float", v), label: "每平方公里人數" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  function selSummary(sel) {
    const pop = sel.reduce((a, r) => a + (r.v.population || 0), 0);
    const top = [...sel].sort((a, b) => (b.v.population || 0) - (a.v.population || 0)).slice(0, 5);
    return `<b>${int(sel.length)}</b> 個縣級單位 · ${count3(pop)}人（占全國 ${pct(pop / n.population)}）<br><span class="sub">最大：${top.map((r) => `${esc(r.sub)}${esc(r.name)}`).join(" · ")}</span> ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>`;
  }
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) { scatter.setSelected(null); link.base(null); selInfo.innerHTML = ""; } });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["census2020", "census_growth", "nbs_provinces", "amap_boundary"], [
    "常住人口指在當地住滿半年以上的人，不論戶口在哪裡。",
    "新疆兵團設立的北屯、鐵門關等城市與蕪湖沒有可比的 2010 年數字，成長率留白。香港與澳門也不列入成長排名。",
    "省外人口以戶口登記地判定，不是出生地；已把戶口遷到當地的人不計入。",
    "縣級的點顯示各自的年齡中位數，由五歲一組的年齡人口推算。",
  ]));

  return {
    onMapHover(h) {
      const r = h.cell >= 0 ? counties.rowAtCell(h.cell) : null;
      scatter.setHot(r ? r.key : null);
      hist?.setHot(r ? hist.binOf(r.v.density)?.i ?? null : null);
    },
    onEscape() {
      if (scatter.selected || pinnedBin != null) {
        scatter.setSelected(null); pinnedBin = null; link.base(null); selInfo.innerHTML = ""; binInfo.innerHTML = "";
        return true;
      }
      return false;
    },
  };
}

function medianOf(rows, k) {
  const s = rows.map((r) => r.v[k]).filter(fin).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
}
