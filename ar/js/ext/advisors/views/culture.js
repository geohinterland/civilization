// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), the national religion survey
// and the indigenous and Afro-Argentine population.
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, count3 } from "../core/fmt.js";
import { barList } from "../core/charts.js";
import { section, tiles, segmented, mapPicker, sourcesHtml } from "../core/view.js";
import { frameBox, focusPoint } from "../core/frame.js";
import { rowsHighlight } from "../core/data.js";

const KIND = {
  natural: { label: "自然", color: "#6aa84f" },
  university: { label: "大學", color: "#4a86d6" },
  landmark: { label: "地標", color: "#e0b54c" },
};
const RULE_TITLE = { national_park: "國家公園", unesco: "世界遺產", university: "大學", landmark: "地標" };

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  const [won] = await Promise.all([app.loadData("wonders")]);

  // --- headline -------------------------------------------------------------------------------------------------
  const wonders = (won?.wonders || []).map((w) => ({ ...w, key: w.id }));
  const byKind = (k) => wonders.filter((w) => w.kind === k).length;
  const cSum = (k) => { const c = app.data.counties, j = c?.columns.indexOf(k), p = c?.columns.indexOf("population"); return c ? c.rows.reduce((a, r) => a + (r[j] || 0) * (r[p] || 0), 0) : null; }; // share × residents
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "原住民", value: `${count3(cSum("indigenous"))}人`, sub: "2022年人口普查，自我認定" },
    { label: "非裔", value: `${count3(cSum("afro"))}人`, sub: "2022年人口普查，自我認定" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      { value: "indigenous", label: "原住民", lens: () => "indigenous" },
      { value: "afro", label: "非裔", lens: () => "afro" },
      { value: "second", label: "度假住宅", lens: () => "second" },
    ],
  });

  // --- wonders --------------------------------------------------------------------------------------------------
  let wonderBars = [];
  const bubbles = ctx.bubbles("wonders", {
    rMax: 9, minR: 9, alpha: 0.28,
    tip: (b) => `<b>${esc(b.it.name)}</b><br>${esc(RULE_TITLE[b.it.rule] || b.it.kind)} · ${esc(metricText(b.it))}${b.it.curated ? `<br><span class="sub">人工挑選，並非依資料排名</span>` : ""}`,
    onHover: (b) => { for (const w of wonderBars) w.setHot(b ? b.key : null); },
    onClick: (b) => flyTo(b.it),
  });
  if (won && wonders.length) {
    const wBody = section(el, { title: "奇觀", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依面積排名，世界遺產依登錄年份排列，大學依學生人數排名，地標由本站挑選。" });
    let kind = "all";
    segmented(wBody, {
      label: "種類", value: kind,
      options: [{ value: "all", label: "全部" }, ...Object.entries(KIND).filter(([k]) => byKind(k)).map(([k, v]) => ({ value: k, label: v.label }))],
      onChange: (v) => { kind = v; drawWonders(); },
    });
    const wHost = mk("div");
    wBody.appendChild(wHost);
    function drawWonders() {
      wHost.innerHTML = "";
      wonderBars = [];
      const vis = wonders.filter((w) => kind === "all" || w.kind === kind);
      for (const rule of won.rules || []) {
        const list = vis.filter((w) => w.rule === rule.id);
        if (!list.length) continue;
        wHost.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">${esc(RULE_TITLE[rule.id] || rule.id)}</h4><p class="adv-note adv-rule">${esc(rule.text)}</p>`);
        const host = mk("div");
        wHost.appendChild(host);
        const val = (w) => (w.kind === "university" ? w.metrics?.enrollment : w.metrics?.area_km2 ?? null);
        wonderBars.push(barList(host, {
          rank: !rule.curated && rule.id !== "unesco", compact: true, ariaLabel: RULE_TITLE[rule.id] || rule.id,
          rows: list.map((w) => ({ key: w.key, label: w.short || w.name, full: w.name, sub: stZh(w.state), value: val(w), text: metricText(w), color: KIND[w.kind]?.color })),
          onHover: (r) => {
            const w = r ? wonders.find((x) => x.key === r.key) : null;
            link.hover(w ? { cells: new Set(w.cells && w.cells.length ? w.cells : w.cell != null ? [w.cell] : []), label: w.short || w.name } : null);
            bubbles.setHot(w ? w.key : null);
          },
          onClick: (r) => flyTo(wonders.find((x) => x.key === r.key)),
        }));
      }
      bubbles.set(vis.filter((w) => fin(w.x) && fin(w.y)).map((w) => ({ key: w.key, x: w.x, y: w.y, value: 1, color: KIND[w.kind]?.color || "#ccc", it: w })), { vMax: 1 });
    }
    drawWonders();
    wBody.insertAdjacentHTML("beforeend", `<p class="adv-note">地圖標記：<i class="dot" style="background:${KIND.natural.color}"></i>自然 · <i class="dot" style="background:${KIND.university.color}"></i>大學 · <i class="dot" style="background:${KIND.landmark.color}"></i>地標。</p>`);
  } else el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">尚未建置 wonders.json。</p>`);
  function flyTo(w) {
    if (!w) return;
    if (w.cells && w.cells.length > 2) {
      const b = app.highlightBounds({ cells: new Set(w.cells) });
      if (b) return frameBox(app, b, { pad: 60, maxScale: 3 });
    }
    focusPoint(app, w.x, w.y, Math.min(app.cam.maxScale, Math.max(app.cam.scale, (app.cam.fitScale || 1) * 3.2)));
  }

  // --- religion: national survey only (the census may not ask) -----------------------------------------------------
  const rBody = section(el, { title: "宗教信仰", kicker: "全國調查，2026年", note: "阿根廷的人口普查不詢問宗教，因此沒有各縣的資料，只有全國調查（布宜諾斯艾利斯大學的宗教與信仰觀測，2026年公布）。憲法規定聯邦政府資助天主教會，但沒有國教。" });
  barList(rBody, {
    ariaLabel: "全國宗教信仰",
    rows: [["cath", "天主教", 57.7, "#e0c36a"], ["evan", "福音派", 17.7, "#c98a5a"], ["spi", "無宗教，但有某種靈性傾向", 13.2, "#a3a8b5"], ["agn", "不可知論", 4.8, "#8b8f9a"], ["ath", "無神論", 4.4, "#6f7585"], ["oth", "其他宗教與未回答", 2.2, "#3f9c82"]]
      .map(([key, label, v, color]) => ({ key, label, value: v, text: `${v}%`, color })),
  });

  // --- indigenous and Afro-Argentine residents by province ---------------------------------------------------------
  const states = data.levels.states, natM = app.data.nation.metrics || {};
  for (const [k, title, kicker, note, color] of [
    ["indigenous", "原住民", "自我認定，2022年", "自認為原住民或原住民族後裔的居民比例。北部的科利亞、威奇、科姆（托巴）與瓜拉尼族，以及巴塔哥尼亞的馬普切族與特維爾切族人數較多。", "#b8743a"],
    ["afro", "非裔阿根廷人", "自我認定，2022年", "自認為非裔後代或有非洲裔祖先的居民比例。各省差距不大。", "#8a5ab0"],
  ]) {
    const b = section(el, { title, kicker, note: `${note}全國 ${((natM[k] || 0) * 100).toFixed(1)}%。以下為比例最高的 10 個省。` });
    const list = states.rows.filter((r) => fin(r.v[k])).sort((a, c) => c.v[k] - a.v[k]).slice(0, 10);
    barList(b, {
      ariaLabel: `${title}比例最高的省`, rank: true,
      rows: list.map((r) => ({ key: r.key, label: r.name, sub: `約 ${count3(r.v[k] * r.v.population)} 人`, value: r.v[k], text: `${(r.v[k] * 100).toFixed(1)}%`, color, row: r })),
      onHover: (r) => link.hover(r ? rowsHighlight(states, [r.row]) : null),
      onClick: () => picker.set(k),
    });
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "censo2022", "religion"], [
    "國家公園的入場人數沒有可以逐一比較的公開數字，因此公園依面積排序。",
    "原住民與非裔都是受訪者的自我認定，不是官方或部落的登記。",
    "度假住宅是普查時登記為度假、週末或第二住宅的比例，不是訂房平臺的民宿。",
  ]));

  const api = {
    onMapHover(h) {
      if (h.item?.kind === "wonder") for (const w of wonderBars) w.setHot(h.item.data?.id ?? null);
    },
    onMapClick(ev) {
      if (ev.item?.kind !== "wonder") return false;
      flyTo(wonders.find((w) => w.id === ev.item.data?.id));
      return true;
    },
  };
  return api;

}

function metricText(w) {
  const m = w.metrics || {};
  if (w.kind === "university") return fin(m.enrollment) ? `${int(m.enrollment)} 名學生` : "–";
  if (fin(m.area_km2)) return `${m.area_km2 < 10 ? m.area_km2.toFixed(1) : int(m.area_km2)} 平方公里`;
  return fin(m.designated) ? `${m.designated} 年${w.rule === "national_park" ? "成立" : "登錄"}` : "地標";
}
