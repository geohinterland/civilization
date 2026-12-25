// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), national surveys of religion
// and language, and the mother tongue recorded in 2001.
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
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "瀕危世界遺產", value: `${wonders.filter((w) => w.metrics?.in_danger).length} 處`, sub: "基輔、利維夫、敖德薩與克森尼索" },
    { label: "在家說烏克蘭語", value: "63%", sub: "2025年調查，2020年為 52%" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      { value: "lang", label: "主要母語", lens: () => "lang" },
      { value: "uk", label: "烏克蘭語", lens: () => "uk" },
      { value: "ru", label: "俄語", lens: () => "ru" },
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
    const wBody = section(el, { title: "奇觀", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依面積排名，世界遺產依登錄年份排列，大學依2026年報名件數排名，地標由本站挑選。" });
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

  // --- religion and language spoken at home: national surveys only ----------------------------------------------------
  const rBody = section(el, { title: "宗教信仰", kicker: "全國調查，2025年9至10月", note: "沒有各地信徒人數的統計，只有全國抽樣調查（基輔國際社會學研究所 KIIS，2,015 位成年人，只含烏克蘭控制區）。各項四捨五入，合計不等於 100%。不同調查的問法不同，結果會有差距。" });
  barList(rBody, {
    ariaLabel: "全國宗教信仰",
    rows: [["ocu", "烏克蘭東正教會", 50, "#c9a43a"], ["ath", "無神論", 16, "#8b8f9a"], ["orth", "東正教徒，未指明教會", 9, "#e0c36a"], ["ugcc", "烏克蘭希臘禮天主教會", 6, "#4a86d6"], ["mp", "烏克蘭正教會（莫斯科宗主教聖統）", 3, "#a5649c"], ["prot", "新教", 2, "#6aa84f"], ["ochr", "其他基督教會", 2, "#8fcbb8"], ["rc", "羅馬天主教", 1, "#d9503a"], ["jew", "猶太教", 1, "#3f9c82"], ["oth", "其他", 4, "#6f7585"], ["na", "很難說", 4, "#5a5f6b"]]
      .map(([key, label, v, color]) => ({ key, label, value: v, text: `${v}%`, color })),
  });
  const hBody = section(el, { title: "家裡說什麼語言", kicker: "全國調查，2025年2至3月", note: "平常在家使用的語言（KIIS，1,029 位成年人，只含烏克蘭控制區）。2020年時，在家說烏克蘭語的占 52%、說俄語的占 25%。" });
  barList(hBody, {
    ariaLabel: "在家使用的語言",
    rows: [["uk", "烏克蘭語", 63, "#3f7fc4"], ["both", "兩種都說", 19, "#8fcbb8"], ["ru", "俄語", 13, "#c8604a"], ["oth", "其他回答", 5, "#6f7585"]].map(([key, label, v, color]) => ({ key, label, value: v, text: `${v}%`, color })),
  });

  // --- mother tongue in 2001: population living where each is the most common ------------------------------------------
  const cty = app.data.counties, li = cty?.columns.indexOf("lang") ?? -1;
  if (li >= 0) {
    const cats = app.lensById?.get("lang")?.categories || [], sum = {};
    for (const r of cty.rows) sum[r[li]] = (sum[r[li]] || 0) + 1;
    const lBody = section(el, { title: "各區的主要母語", kicker: "2001年人口普查", note: "以該語言為最多人母語的區有幾個。這是二十多年前的普查，之後沒有再舉辦，不代表現況，也不等於國家認同。" });
    barList(lBody, {
      ariaLabel: "各區的主要母語",
      rows: cats.filter((c) => sum[c.id]).map((c) => ({ key: c.id, label: c.name, value: sum[c.id], text: `${sum[c.id]} 個區`, color: c.color })).sort((a, b) => b.value - a.value),
      onClick: () => picker.set("lang"),
    });
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "lang01", "kiis"], [
    "國家公園的面積為約略值，只列面積較大的，全國約有 56 座。",
    "部分國家公園、遺產與地標位於占領區或前線附近，有些已在戰爭中受損。",
    "調查與2001年普查的問法不同（在家使用的語言與母語），兩者不能直接比較。",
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
  if (w.kind === "university") return fin(m.enrollment) ? `${int(m.enrollment)} 件報名` : "–";
  if (fin(m.area_km2)) return `${m.area_km2 < 10 ? m.area_km2.toFixed(1) : int(m.area_km2)} 平方公里`;
  return fin(m.designated) ? `${m.designated} 年${w.rule === "national_park" ? "成立" : "登錄"}${m.in_danger ? `，${m.in_danger} 年列為瀕危` : ""}` : "地標";
}
