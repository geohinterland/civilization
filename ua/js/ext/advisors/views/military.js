// Military advisor ("General"): the war as published figures show it (occupied land, recorded events, displacement),
// the size of the armed forces, and the public military schools. No bases, units or defences are marked.
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, pct, count3 } from "../core/fmt.js";
import { barList } from "../core/charts.js";
import { section, tiles, segmented, mapPicker, sourcesHtml } from "../core/view.js";
import { rowsHighlight, extendData } from "../core/data.js";
import { focusPoint } from "../core/frame.js";

const COMP_COLOR = { army: "#7d9a46", navy: "#3f6fc2", air_force: "#6fb3e0", joint: "#d6b04a" };
const RED = "#c2463d", ORANGE = "#e08a4a", BLUE = "#4f9ad6", GREEN = "#6aa84f";

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  await extendData(data, ["military"]);
  const mil = app.data.military;
  const { states, counties } = data.levels;
  const m = app.data.nation?.metrics || {};
  const cty = app.data.counties;
  const j = (k) => cty.columns.indexOf(k);

  // Land-weighted occupation and summed events per region, from the districts.
  const agg = new Map();
  for (const r of cty?.rows || []) {
    const a = agg.get(r[j("state")]) || { land: 0, occ: 0, ev: 0 };
    a.land += r[j("land_km2")] || 0;
    a.occ += (r[j("occupied")] || 0) * (r[j("land_km2")] || 0);
    a.ev += r[j("ev")] || 0;
    agg.set(r[j("state")], a);
  }
  const tot = [...agg.values()].reduce((s, a) => ({ occ: s.occ + a.occ, ev: s.ev + a.ev }), { occ: 0, ev: 0 });

  el.insertAdjacentHTML("beforeend", tiles([
    { label: "遭占領的土地", value: pct(m.occupied, 0), sub: `約 ${count3(tot.occ)} 平方公里，2026年12月24日`, color: RED },
    { label: "戰爭與暴力事件", value: count3(tot.ev), sub: "2025年12月至2026年11月", color: ORANGE },
    { label: "武裝部隊人數", value: `約 ${count3(mil?.personnel?.total)}`, sub: "2025年1月，總統公開的概數", color: "#a9c3d6" },
  ]) + `<p class="adv-callout">本站的國界與行政界線採國際公認的烏克蘭疆界，包含克里米亞；占領範圍只是一個資料圖層。戰況每天變動，這裡是整理當日的狀況。本站不標示基地、部隊位置或防禦設施。</p>`);

  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const opt = (value, label) => ({ value, label, lens: () => value });
  mapPicker(ctx, mapRow, {
    value: "occupied",
    options: [opt("occupied", "領土控制"), opt("events", "戰爭事件"), opt("civ", "針對平民"), opt("idp", "流離失所者"), opt("warpop", "戰時人口"), { value: "terrain", label: "地形", lens: () => null }],
  });

  const hover = (r) => link.hover(r ? rowsHighlight(states, [states.byKey.get(r.key)]) : null);
  const click = (r) => states.focus(states.byKey.get(r.key));
  const bars = (body, list, o) => barList(body, { onHover: hover, onClick: click, ...o, rows: list.map((x) => ({ key: x.key, label: stZh(x.key), color: o.color, ...x })) });

  // --- occupation -----------------------------------------------------------------------------------------------
  const oBody = section(el, { title: "各州遭占領的土地", kicker: "2026年12月24日", note: "遭俄羅斯占領的土地占該州面積的比例，依六角格彙整。克里米亞、塞瓦斯托波爾與頓巴斯部分地區自2014年起遭占領，其餘自2022年起。" });
  bars(oBody, [...agg].map(([key, a]) => ({ key, value: a.occ / a.land, text: pct(a.occ / a.land), sub: `${count3(a.occ)} 平方公里` })).filter((x) => x.value > 0.002).sort((a, b) => b.value - a.value), { color: RED, max: 1, ariaLabel: "各州遭占領的土地比例" });

  // --- events ---------------------------------------------------------------------------------------------------
  const eBody = section(el, { title: "各州的戰爭與暴力事件", kicker: "2025年12月至2026年11月", note: "交戰、砲擊、空襲與無人機攻擊等事件數（ACLED）。這是事件數，不是傷亡人數。占領區的紀錄較不完整。" });
  bars(eBody, [...agg].map(([key, a]) => ({ key, value: a.ev, text: int(a.ev) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 12), { color: ORANGE, ariaLabel: "事件最多的州" });

  // --- displacement ---------------------------------------------------------------------------------------------
  const dBody = section(el, { title: "流離失所與返鄉", kicker: "2026年6月", note: "每千名居民中，因戰爭離開原居地、目前住在當地的人數，以及離家後又返回的人數（國際移民組織抽樣估計）。戰區與占領區的四個州沒有公布。" });
  let mode = "idp";
  const dHost = mk("div");
  segmented(dBody, { label: "項目", value: mode, options: [{ value: "idp", label: "流離失所者" }, { value: "returnees", label: "返鄉者" }], onChange: (v) => { mode = v; draw(); } });
  dBody.appendChild(dHost);
  function draw() {
    dHost.innerHTML = "";
    bars(dHost, states.rows.filter((r) => fin(r.v[mode])).sort((a, b) => b.v[mode] - a.v[mode]).slice(0, 12).map((r) => ({ key: r.key, value: r.v[mode], text: `${int(r.v[mode])} 人` })), { color: mode === "idp" ? BLUE : GREEN, ariaLabel: mode === "idp" ? "流離失所者比例最高的州" : "返鄉者比例最高的州" });
  }
  draw();

  // --- public military schools ----------------------------------------------------------------------------------
  const comps = new Map((mil?.components || []).map((c) => [c.id, c.name]));
  const insts = (mil?.installations || []).map((it) => ({ ...it, key: it.id }));
  const fly = (it) => it && focusPoint(app, it.x, it.y, Math.min(app.cam.maxScale, Math.max(app.cam.scale, (app.cam.fitScale || 1) * 3)));
  const sBody = section(el, { title: "軍事院校", note: esc(mil?.rules?.installations || "") });
  const schools = barList(sBody, {
    compact: true, ariaLabel: "軍事院校",
    rows: insts.map((it) => ({ key: it.key, label: it.name, value: null, text: comps.get(it.component) || "", color: COMP_COLOR[it.component] })),
    onHover: (r) => { const it = r ? insts.find((x) => x.key === r.key) : null; link.hover(it ? { cells: new Set(it.cells), label: it.name } : null); },
    onClick: (r) => fly(insts.find((x) => x.key === r.key)),
  });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["deepstate", "acled", "iom", "ocha", ...(mil?.sources || [])], [
    esc(mil?.caveats || ""),
    "占領範圍依 DeepState 的每日圖資判讀，與其他機構的地圖可能略有出入。",
    "戰時人口變化是聯合國人道機構的估計，不是人口普查。",
  ].filter(Boolean)));

  return {
    onMapHover(h) { schools.setHot(h.item?.kind === "fort" ? h.item.data?.id ?? null : null); },
  };
}
