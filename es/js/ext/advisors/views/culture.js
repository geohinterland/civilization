// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), the national religion survey
// and the co-official languages.
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, count3 } from "../core/fmt.js";
import { barList } from "../core/charts.js";
import { section, tiles, segmented, mapPicker, sourcesHtml } from "../core/view.js";
import { frameBox, focusPoint } from "../core/frame.js";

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
  const cSum = (k) => { const c = app.data.counties, j = c?.columns.indexOf(k); return c ? c.rows.reduce((a, r) => a + (r[j] || 0), 0) : null; };
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "觀光住宅", value: `${count3(cSum("vut_n"))}戶`, sub: "訂房平臺上的民宿，2026年5月" },
    { label: "官方語言", value: "5 種", sub: "卡斯提亞語與 4 種共同官方語言" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      { value: "lang", label: "官方語言", lens: () => "lang" },
      { value: "vut", label: "觀光住宅", lens: () => "vut" },
      { value: "tour", label: "旅宿夜數", lens: () => "tourism" },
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
    const wBody = section(el, { title: "奇觀", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依面積排名，世界遺產依登錄年份排列，大學與地標由本站挑選。" });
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
  const rBody = section(el, { title: "宗教信仰", kicker: "全國調查，2026年11月", note: "西班牙的人口普查不詢問宗教，因此沒有各司法區的資料，只有全國抽樣調查（社會學研究中心 CIS，8,034 位成年人）。" });
  barList(rBody, {
    ariaLabel: "全國宗教信仰",
    rows: [["cathn", "天主教徒，很少參加宗教活動", 36.6, "#c9a43a"], ["cath", "天主教徒，經常參加宗教活動", 16.8, "#e0c36a"], ["ath", "無神論", 16.5, "#8b8f9a"], ["agn", "不可知論", 13.0, "#a3a8b5"], ["ind", "不在意、不信教", 12.8, "#6f7585"], ["oth", "其他宗教", 2.9, "#3f9c82"], ["na", "未回答", 1.5, "#5a5f6b"]]
      .map(([key, label, v, color]) => ({ key, label, value: v, text: `${v}%`, color })),
  });

  // --- co-official languages: legal status, with the population living where each applies ------------------------------
  const cty = app.data.counties, li = cty?.columns.indexOf("lang") ?? -1;
  if (li >= 0) {
    const cats = app.lensById?.get("lang")?.categories || [], pi = cty.columns.indexOf("population"), sum = {};
    for (const r of cty.rows) sum[r[li]] = (sum[r[li]] || 0) + (r[pi] || 0);
    const lBody = section(el, { title: "共同官方語言", kicker: "法律地位", note: "卡斯提亞語（西班牙語）在全國都是官方語言，六個自治區另有共同官方語言。以下是住在各語言地區的人口，不是會說該語言的人數。" });
    barList(lBody, {
      ariaLabel: "共同官方語言地區的人口",
      rows: cats.map((c) => ({ key: c.id, label: c.name, value: sum[c.id] || 0, text: `${count3(sum[c.id] || 0)}人`, color: c.color })).sort((a, b) => b.value - a.value),
      onClick: () => picker.set("lang"),
    });
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "boe", "vut", "es_tour", "cis"], [
    "博物館與國家公園的入場人數本次沒有取得可以逐一比較的公開數字，因此公園依面積排序。",
    "納瓦拉的巴斯克語只在北部部分市鎮是官方語言，圖上以整個自治區表示。",
    "觀光住宅只計訂房平臺上的刊登，旅館、度假公寓與露營地另見「旅宿夜數」圖層。",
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
