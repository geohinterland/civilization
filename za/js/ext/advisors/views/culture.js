// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), home languages,
// population groups and the largest party in each council.
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, pct } from "../core/fmt.js";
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
    { label: "官方語言", value: "12 種", sub: "包含南非手語" },
    { label: "最多人說的語言", value: "祖魯語", sub: "占居民 24.4%，2022年" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      { value: "lang", label: "主要語言", lens: () => "lang" },
      { value: "party", label: "最大黨", lens: () => "party" },
      { value: "black", label: "非洲黑人", lens: () => "black" }, { value: "coloured", label: "有色人種", lens: () => "coloured" }, { value: "white", label: "白人", lens: () => "white" }, { value: "indian", label: "印度裔與亞裔", lens: () => "indian" },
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
    const wBody = section(el, { title: "奇觀", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依面積排名，世界遺產依登錄年份排列，大學依2024年學生人數排名，地標由本站挑選。" });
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

  // --- home languages and population groups: national totals; the lenses show each municipality -----------------------
  const hBody = section(el, { title: "家裡說什麼語言", kicker: "2022年人口普查", note: "平常在家使用的語言。南非有 12 種官方語言，包含2023年加入的南非手語。多數人會說好幾種；英語是學校與公務的共通語言，但在家使用的人不到一成。" });
  barList(hBody, {
    ariaLabel: "在家使用的語言", rows: [["isiZulu", "祖魯語", 24.4, "#3f7a4a"], ["isiXhosa", "科薩語", 16.3, "#4f8fc4"], ["Afrikaans", "南非語", 10.6, "#e0a030"], ["Sepedi", "佩迪語", 10.0, "#8a5fb0"], ["English", "英語", 8.7, "#7f8fa6"], ["Setswana", "茨瓦納語", 8.3, "#d9824a"], ["Sesotho", "索托語", 7.8, "#5fb0a0"], ["Xitsonga", "宗加語", 4.7, "#c06a9a"], ["siSwati", "史瓦濟語", 2.8, "#6f7fd0"], ["Tshivenda", "文達語", 2.5, "#a08a3a"], ["isiNdebele", "恩德貝萊語", 1.7, "#9ac05a"], ["other", "其他語言（多為紹納語等移民語言）", 2.1, "#6f7585"]]
      .map(([key, label, v, color]) => ({ key, label, value: v, text: `${v}%`, color })),
    onClick: () => picker.set("lang"),
  });
  const rBody = section(el, { title: "人口群體", kicker: "2022年人口普查", note: "官方普查沿用種族隔離時期的四個分類，由受訪者自己認定，用來追蹤隔離制度留下的落差。「有色人種」（Coloured）在南非是正式分類，指多種族群混合形成、多說南非語的群體，與其他國家的用法不同。" });
  barList(rBody, {
    ariaLabel: "人口群體", rows: [["black", "非洲黑人", 81.4, "#8a6a3a"], ["coloured", "有色人種", 8.2, "#c98f5a"], ["white", "白人", 7.3, "#7f9fc4"], ["indian", "印度裔與亞裔", 2.7, "#5fb0a0"], ["other", "其他", 0.4, "#6f7585"]]
      .map(([key, label, v, color]) => ({ key, label, value: v, text: `${v}%`, color })),
    onClick: (r) => { if (["black", "coloured", "white", "indian"].includes(r.key)) picker.set(r.key); },
  });

  // --- the largest party in each municipal council ---------------------------------------------------------------------
  const cty = app.data.counties, li = cty?.columns.indexOf("party") ?? -1;
  if (li >= 0) {
    const cats = app.lensById?.get("party")?.categories || [], sum = {};
    for (const r of cty.rows) sum[r[li]] = (sum[r[li]] || 0) + 1;
    const lBody = section(el, { title: "各市鎮的最大黨", kicker: "2026年地方選舉", note: `以該黨得票最多的市鎮有幾個，不是席次，最大黨也不一定過半。全國投票率 ${pct(app.data.nation.metrics?.turnout)}（占登記選民）。` });
    barList(lBody, {
      ariaLabel: "各市鎮的最大黨",
      rows: cats.filter((c) => sum[c.id]).map((c) => ({ key: c.id, label: c.name, value: sum[c.id], text: `${sum[c.id]} 個市鎮`, color: c.id === "mk" ? "#8b8f9a" : c.color })).sort((a, b) => b.value - a.value),
      onClick: () => picker.set("party"),
    });
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "lang22", "census22", "race", "iec"], [
    "國家公園的面積為約略值，不含省立保護區與民營保護區。",
    "「非洲黑人」等人口群體圖層中，約四成市鎮為2022年普查，其餘為2011年。",
    "2022年普查也詢問了宗教，但本站沒有取得各市鎮的數字，因此沒有列出。",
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
