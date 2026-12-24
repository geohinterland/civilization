// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json) and religion (faith.json, census).
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, pct, count3 } from "../core/fmt.js";
import { barList, shareBar } from "../core/charts.js";
import { section, tiles, segmented, mapPicker, sourcesHtml } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { frameBox, focusPoint } from "../core/frame.js";

const KIND = {
  natural: { label: "自然", color: "#6aa84f" },
  university: { label: "大學", color: "#4a86d6" },
  landmark: { label: "地標", color: "#e0b54c" },
};
const RULE_TITLE = { national_park: "國家公園", unesco: "世界遺產", university: "學生最多的大學", university_famous: "知名大學", landmark: "地標" };

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  const [won, faith] = await Promise.all([app.loadData("wonders"), app.loadData("faith").catch(() => null)]);
  const { states: stLevel, metros } = data.levels;
  const lensFaith = app.lensById?.get("faith"), lensTrad = app.lensById?.get("faith_tradition");

  // --- headline -------------------------------------------------------------------------------------------------
  const wonders = (won?.wonders || []).map((w) => ({ ...w, key: w.id }));
  const byKind = (k) => wonders.filter((w) => w.kind === k).length;
  const faithSum = (o) => Object.values(o || {}).reduce((a, v) => a + (v || 0), 0);
  const believers = faith ? faithSum(faith.national) - (faith.national.none || 0) : null;
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "有宗教信仰", value: believers != null ? pct(believers / faithSum(faith.national), 0) : "–", sub: "有作答的居民" },
    { label: "基督宗教", value: faith ? count3(faith.national.christian) : "–", sub: "各教派合計" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      ...(lensFaith ? [{ value: "faith", label: "有宗教信仰", lens: () => "faith" }] : []),
      ...(lensTrad ? [{ value: "trad", label: "最多的宗教", lens: () => "faith_tradition" }] : []),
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
    const wBody = section(el, { title: "奇觀", kicker: "每一處都依公開規則選出", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依面積排名，世界遺產依登錄年份排列，大學依學生人數排名，地標則為人工挑選。" });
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

  // --- faith ----------------------------------------------------------------------------------------------------
  let faithStates = null;
  if (faith) {
    const fBody = section(el, { title: "宗教信仰", kicker: "人口普查，2021／2022年" });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-note">居民自己填寫的宗教，不含沒有作答的人。各構成國的題目不同：蘇格蘭與北愛爾蘭另外區分教派，北愛爾蘭詢問的是目前的宗教。</p>`);
    const types = faith.types;
    fBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">全國人數，依宗教</h4>`);
    shareBar(fBody, {
      parts: types.map((t) => ({ key: t.id, label: t.name, value: faith.national[t.id] || 0, color: t.color, text: `${count3(faith.national[t.id] || 0)}人` })),
      onHover: (p) => {
        if (!p) return link.hover(null);
        const share = (r) => { const o = faith.cities[r.key]; const s = faithSum(o); return s ? (o[p.key] || 0) / s : 0; };
        const rows = [...metros.rows].sort((a, b) => share(b) - share(a)).slice(0, 25);
        link.hover(rowsHighlight(metros, rows, { dim: true, ringMax: 0, label: `${p.label}比例最高的 25 個行政區` }));
      },
      onClick: () => picker.set("trad"),
    });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-note">將游標移到宗教上，可標出比例最高的 25 個行政區。</p>`);
    let level = "states", which = "christian";
    const row = mk("div", "adv-row");
    fBody.appendChild(row);
    segmented(row, { label: "地區", value: level, options: [{ value: "states", label: "大區" }, { value: "metros", label: "行政區" }], onChange: (v) => { level = v; drawFaith(); } });
    segmented(fBody, { label: "宗教", value: which, options: types.filter((t) => t.id !== "other").map((t) => ({ value: t.id, label: t.name })), onChange: (v) => { which = v; drawFaith(); } });
    const sHost = mk("div");
    fBody.appendChild(sHost);
    function drawFaith() {
      sHost.innerHTML = "";
      const lv = level === "states" ? stLevel : metros, src = faith[level === "states" ? "states" : "cities"];
      const t = types.find((x) => x.id === which);
      const list = lv.rows.map((r) => ({ r, o: src[r.key], s: faithSum(src[r.key]) })).filter((x) => x.s > 0).map((x) => ({ ...x, v: (x.o[which] || 0) / x.s })).sort((a, b) => b.v - a.v).slice(0, 12);
      faithStates = barList(sHost, {
        rank: true, compact: true, ariaLabel: `${t.name}比例`,
        rows: list.map((x) => ({ key: x.r.key, label: x.r.name, sub: `${count3(x.o[which] || 0)}人`, value: x.v, text: pct(x.v), color: t.color })),
        onHover: (x) => link.hover(x ? rowsHighlight(lv, [lv.byKey.get(x.key)], { dim: level === "states" }) : null),
        onClick: (x) => lv.focus(lv.byKey.get(x.key)),
      });
    }
    drawFaith();
    const d = faith.detail || {};
    if (d.SCO && d.NIR) fBody.insertAdjacentHTML("beforeend", `<p class="adv-note"><b>教派</b>：蘇格蘭有 ${count3(d.SCO.cos)}人屬於蘇格蘭教會，${count3(d.SCO.catholic)}人屬於天主教。北愛爾蘭有 ${count3(d.NIR.catholic)}人屬於天主教。</p>`);
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "census"], [
    "國家公園沒有單一年度可以比較的遊客數，大學研發經費也沒有可用的公開表格，因此分別改依面積與學生人數排序。",
    "英格蘭與威爾斯有約 6% 的人沒有回答宗教題，比例以有作答者為分母。北愛爾蘭歸入其他宗教的人數不再細分。",
    "英國沒有全國一致的地方災害統計，也沒有可跨構成國比較的福祉調查，因此這兩項從缺。",
  ]));

  const api = {
    onMapHover(h) {
      const owner = h.cell >= 0 ? app.w.raw.owner[h.cell] : -1;
      const sr = owner >= 0 ? stLevel.rows[owner] : null, mr = h.cell >= 0 ? metros.rowAtCell(h.cell) : null;
      faithStates?.setHot(mr?.key ?? null);
      if (sr) faithStates?.setHot(sr.key);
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
  return fin(m.designated) ? `${m.designated} 年${"登錄"}` : "地標";
}

