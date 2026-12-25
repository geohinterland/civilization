// People advisor: population, growth, density, age and immigration.
import { esc, fin, colorScale, robustDomain, RAMPS } from "../core/util.js";
import { pct, int, signedPct, count3, fmtShort, fmtValue } from "../core/fmt.js";
import { barList, histogram, rampLegend } from "../core/charts.js";
import { createScatter } from "../core/scatter.js";
import { section, tiles, segmented, mapPicker, frameBtn, sourcesHtml, topBy } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { growthLens } from "../core/lenses.js";

const METRO_MIN = 50000;

export function mount(ctx) {
  const { app, data, el, link } = ctx;
  const n = data.nat;
  const { states, metros, counties } = data.levels;
  const yrs = n.growth_years || [];

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "居民", value: count3(n.population), sub: "2022年1月1日，不含克里米亞" },
    { label: `2001 年以來的變化`, value: signedPct(n.growth, 2), sub: "2001 至 2022 年，戰爭前" },
    { label: "戰時人口變化", value: signedPct(app.data.nation.metrics?.warpop, 1), sub: "2022 至 2026 年，聯合國估計，不含戰區四州" },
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
      ...(counties ? [lensOpt("density", "人口密度", "density"), lensOpt("age", "年齡", "age"), lensOpt("elder", "高齡人口", "elder"), lensOpt("warpop", "戰時人口變化", "warpop"), lensOpt("idp", "流離失所者", "idp")] : []),
      { value: "terrain", label: "地形", lens: () => null },
    ],
  });

  // --- growth ---------------------------------------------------------------------------------------------------
  const gBody = section(el, { title: "誰在成長，誰在萎縮", note: `2001年人口普查到2022年1月（全面入侵前）的人口變化。頓內次克與盧甘斯克州的登記不完整，不列入。僅列人口 ${count3(METRO_MIN)}以上的區。` });
  const gHost = document.createElement("div");
  segmented(gBody, { label: "地區", value: gLevel, options: [{ value: "metros", label: "區" }, { value: "states", label: "州" }], onChange: (v) => { gLevel = v; drawGrowth(); if (picker.value === "growth") picker.refresh(); } });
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
    el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">尚未建置 counties.json，因此缺少各區圖表。</p>`);
    el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["pop22"], []));
    return {};
  }

  // --- density --------------------------------------------------------------------------------------------------
  const dBody = section(el, { title: "有多擁擠", note: "各區每平方公里居民數（對數刻度）。切換到<i>人口</i>可依人口為各區加權：多數人住在高密度的那一端。將游標移到長條上可看到這些區，點擊可維持標示。" });
  const dCtl = document.createElement("div");
  dCtl.className = "adv-row";
  dBody.appendChild(dCtl);
  let weighted = false, pinnedBin = null;
  segmented(dCtl, { label: "計算方式", value: "counties", options: [{ value: "counties", label: "區" }, { value: "people", label: "人口" }], onChange: (v) => { weighted = v === "people"; drawHist(); } });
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
    const dom = [0.01, 10000];
    hist = histogram(histHost, {
      values: vals, log: true, bins: 30, domain: dom, weighted, height: 130,
      fmt: (v) => fmtShort("float", v), unitLabel: "個區", weightFmt: (w) => `${count3(w)}人`,
      label: "各區人口密度直方圖",
      colorOf: (_, t) => colorScale({ type: "seq", domain: [0, 1], ramp: densRamp })(t),
      markers: [{ v: usDensity, label: "全國平均" }],
      onHover: (bin) => link.hover(bin ? rowsHighlight(counties, bin.keys.map((k) => cByKey.get(k)), { dim: true }) : null),
      onClick: (bin) => {
        pinnedBin = pinnedBin === bin.i ? null : bin.i;
        const rows = pinnedBin != null ? bin.keys.map((k) => cByKey.get(k)) : [];
        link.base(rows.length ? rowsHighlight(counties, rows, { dim: true }) : null, { frame: rows.length > 1 });
        binInfo.innerHTML = rows.length ? `<b>每平方公里 ${fmtShort("float", bin.x0)}–${fmtShort("float", bin.x1)} 人的區共 ${int(rows.length)}</b> 個 · ${count3(rows.reduce((a, r) => a + (r.v.population || 0), 0))}人 ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>` : "";
      },
    });
  }
  binInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) { pinnedBin = null; link.base(null); binInfo.innerHTML = ""; } });
  drawHist();

  // --- age and foreign-born -------------------------------------------------------------------------------------
  const aBody = section(el, { title: "擁擠的地方還在成長嗎", note: "每個點是一個區：橫軸為人口密度（對數刻度），縱軸為2001至2022年的人口變化，大小為人口，顏色為高齡人口比例。大城市及其周邊成長，鄉村普遍萎縮。拖曳出矩形可選取區，並在地圖上亮起。將游標移到地圖上可在此找到對應的區。" });
  const aCtl = document.createElement("div");
  aCtl.className = "adv-row";
  aBody.appendChild(aCtl);
  aCtl.innerHTML = `<span class="adv-note">地圖著色依據</span><button type="button" class="adv-mini" data-map="density">人口密度</button><button type="button" class="adv-mini" data-map="elder">高齡人口</button>`;
  aCtl.addEventListener("click", (e) => { const v = e.target.closest("[data-map]")?.dataset.map; if (v) picker.set(v); });
  const dDom = robustDomain(counties.rows.map((r) => r.v.elder), 0.02) || [0.1, 0.3];
  const dColor = colorScale({ type: "seq", domain: dDom, ramp: RAMPS.heat });
  const big = topBy(counties.rows, (r) => r.v.population, { n: 6 }).map((x) => x.r.key);
  const scatter = createScatter(aBody, {
    height: 310,
    points: counties.rows.filter((r) => fin(r.v.growth)).map((r) => ({ key: r.key, x: r.v.density, y: r.v.growth, s: r.v.population, c: r.v.elder, label: r.name, sub: r.sub, row: r })),
    x: { label: "每平方公里人數", fmt: (v) => fmtShort("float", v), log: true },
    y: { label: "人口變化", fmt: (v) => fmtShort("signed", v) },
    size: { label: "人口", fmt: count3, max: 14, min: 1.4 },
    color: (c) => dColor(c), colorLabel: "高齡人口", colorFmt: (v) => pct(v),
    labels: big,
    refY: [{ v: 0, label: "沒有變化" }],
    onHover: (p) => link.hover(p ? rowsHighlight(counties, [p.row]) : null),
    onClick: (p) => counties.focus(p.row),
    onBrush: (set) => {
      const sel = set ? counties.rows.filter((r) => set.has(r.key)) : [];
      link.base(sel.length ? rowsHighlight(counties, sel, { dim: true }) : null, { frame: sel.length > 1 });
      selInfo.innerHTML = sel.length ? selSummary(sel) : "";
    },
  });
  aBody.insertAdjacentHTML("beforeend", rampLegend({ ramp: RAMPS.heat, domain: dDom, fmt: (v) => pct(v, 0), label: "65 歲以上人口比例" }));
  const selInfo = document.createElement("div");
  selInfo.className = "adv-brushinfo";
  aBody.appendChild(selInfo);
  function selSummary(sel) {
    const pop = sel.reduce((a, r) => a + (r.v.population || 0), 0);
    const top = [...sel].sort((a, b) => (b.v.population || 0) - (a.v.population || 0)).slice(0, 5);
    return `<b>${int(sel.length)}</b> 個區 · ${count3(pop)}人（占全國 ${pct(pop / n.population)}）<br><span class="sub">最大：${top.map((r) => `${esc(r.name)}, ${esc(r.sub)}`).join(" · ")}</span> ${frameBtn()}<button type="button" class="adv-mini" data-clear>清除</button>`;
  }
  selInfo.addEventListener("click", (e) => { if (e.target.closest("[data-clear]")) { scatter.setSelected(null); link.base(null); selInfo.innerHTML = ""; } });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["pop22", "census01", "ps22", "ocha", "iom", "cod"], [
    "各區人口為2022年1月1日的官方估計，全國 4,117 萬人，不含克里米亞。戰爭後有數百萬人離開家園，現在的分布已大不相同。",
    "烏克蘭只在2001年舉辦過人口普查，之後的數字都是依出生、死亡與遷徙登記推算。",
    "2001年的舊行政區依位置重新歸到2020年改制後的區，部分依面積拆分，屬近似值。",
    "年齡只有州的數字，同一州各區相同。",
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
