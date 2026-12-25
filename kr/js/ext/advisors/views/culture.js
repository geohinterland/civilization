// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), the national census question on religion
// and everyday shops per head.
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, count3 } from "../core/fmt.js";
import { barList } from "../core/charts.js";
import { section, tiles, segmented, mapPicker, sourcesHtml } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { frameBox, focusPoint } from "../core/frame.js";

const KIND = {
  natural: { label: "自然", color: "#6aa84f" },
  university: { label: "大學", color: "#4a86d6" },
  landmark: { label: "地標", color: "#e0b54c" },
};
const RULE_TITLE = { national_park: "國立公園", unesco: "世界遺產", university: "大學", landmark: "地標" };

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  const [won] = await Promise.all([app.loadData("wonders")]);

  // --- headline -------------------------------------------------------------------------------------------------
  const wonders = (won?.wonders || []).map((w) => ({ ...w, key: w.id }));
  const byKind = (k) => wonders.filter((w) => w.kind === k).length;
  const cSum = (k) => { const c = app.data.counties, j = c?.columns.indexOf(k); return c ? c.rows.reduce((a, r) => a + (r[j] || 0), 0) : null; };
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國立公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "咖啡店", value: `${count3(cSum("cafes"))}家`, sub: "登記營業，2026年9月" },
    { label: "沒有宗教信仰", value: "65.2%", sub: "2025年人口住宅總調查" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      { value: "cafe", label: "咖啡店", lens: () => "cafe" }, { value: "karaoke", label: "練歌房", lens: () => "karaoke" },
      { value: "bath", label: "澡堂", lens: () => "bath" },
      { value: "stay", label: "民宿", lens: () => "stay" },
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
    const wBody = section(el, { title: "奇觀", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國立公園依面積排名，世界遺產依登錄年份排列，大學依學生人數排名，地標則由本站挑選。" });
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
  const rBody = section(el, { title: "宗教信仰", kicker: "2025年11月1日", note: "人口住宅總調查每十年詢問一次宗教，這次抽查全國 20% 的家戶。有宗教信仰的比例從2015年的 43.9% 降到 34.8%。首爾最高（37.2%），光州最低（30.7%）。媒體報導只列出部分市道，因此沒有製作圖層。" });
  barList(rBody, {
    ariaLabel: "全國宗教信仰",
    rows: [["none", "沒有宗教信仰", 65.2, "#8b8f9a"], ["chr", "基督新教", 17.1, "#6fa0d8"], ["bud", "佛教", 10.5, "#d98a2b"], ["cath", "天主教", 6.7, "#c9a43a"]]
      .map(([key, label, v, color]) => ({ key, label, value: v, text: `${v}%`, color })),
  });

  // --- everyday life: shops per head, by first-level division ------------------------------------------------------
  const lBody = section(el, { title: "街頭日常", kicker: "2026年9月", note: "依國稅局登記的營業商家計算，各市道的數字由所屬市郡區依人口加權平均。點擊長條可開啟該市道。" });
  const KIND_LIFE = { cafe: ["咖啡店", "每萬居民"], karaoke: ["練歌房", "每萬居民"], bath: ["澡堂與汗蒸幕", "每十萬居民"], stay: ["民宿", "每萬居民"] };
  const lHost = mk("div");
  const drawLife = (k) => {
    lHost.innerHTML = "";
    const rows = data.levels.states.rows.filter((r) => fin(r.v[k])).sort((a, b) => b.v[k] - a.v[k]);
    barList(lHost, {
      rank: true, compact: true, ariaLabel: KIND_LIFE[k][0],
      rows: rows.map((r) => ({ key: r.key, label: r.name, value: r.v[k], text: `${r.v[k].toFixed(1)} 家`, sub: KIND_LIFE[k][1], row: r })),
      onHover: (r) => link.hover(r ? rowsHighlight(data.levels.states, [r.row], { dim: true }) : null),
      onClick: (r) => data.levels.states.focus(r.row),
    });
  };
  segmented(lBody, { label: "種類", value: "cafe", options: Object.entries(KIND_LIFE).map(([value, [label]]) => ({ value, label })), onChange: (v) => { drawLife(v); picker.set(v); } });
  lBody.appendChild(lHost);
  drawLife("cafe");

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "census_rel", "shops"], [
    "博物館與國立公園的入場人數這次沒有取得可以逐一比較的公開數字，因此公園依面積、大學依學生人數排序。",
    "獨島由南韓實際管轄，行政上屬於鬱陵郡；日本稱為竹島，也主張擁有主權。",
    "佛教與天主教的比例取自媒體報導的約略值，其他宗教不到 1%，沒有列出。",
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
