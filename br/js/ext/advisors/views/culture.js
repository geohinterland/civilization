// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json) and religion (faith.json, 2022 census).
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
const RULE_TITLE = { national_park: "國家公園", national_park_famous: "知名國家公園", unesco: "世界遺產", university: "大學", university_famous: "知名大學", landmark: "地標" };

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  const [won, faith] = await Promise.all([app.loadData("wonders"), app.loadData("faith").catch(() => null)]);
  const { states: stLevel, metros } = data.levels;
  const lensFaith = app.lensById?.get("catholic"), lensTrad = app.lensById?.get("faith_tradition");

  // --- headline -------------------------------------------------------------------------------------------------
  const wonders = (won?.wonders || []).map((w) => ({ ...w, key: w.id }));
  const byKind = (k) => wonders.filter((w) => w.kind === k).length;
  const faithSum = (o) => Object.values(o || {}).reduce((a, v) => a + (v || 0), 0);
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "天主教", value: faith ? pct(faith.national.cat / faithSum(faith.national), 0) : "–", sub: "10 歲以上居民" },
    { label: "福音派", value: faith ? pct(faith.national.eva / faithSum(faith.national), 0) : "–", sub: "泛指各新教教派" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      ...(lensFaith ? [{ value: "cat", label: "天主教", lens: () => "catholic" }, { value: "eva", label: "福音派", lens: () => "evangelical" }, { value: "none", label: "無宗教", lens: () => "norel" }, { value: "afro", label: "非裔巴西宗教", lens: () => "afro" }] : []),
      ...(lensTrad ? [{ value: "trad", label: "最多的信仰", lens: () => "faith_tradition" }] : []),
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
    const wBody = section(el, { title: "奇觀", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依面積排名，世界遺產依登錄年份排列，大學依面授學生人數排列，大學與地標由本站挑選。" });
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
        const val = (w) => (w.kind === "university" ? w.metrics?.students : w.metrics?.area_km2 ?? null);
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
    const fBody = section(el, { title: "宗教信仰", kicker: "人口普查，2022年" });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-note">10 歲以上居民自己填寫的宗教，不含沒有作答的人。「福音派」（evangélica）在巴西的統計中泛指各新教教派，包含路德宗、浸信會與五旬節派。</p>`);
    const types = faith.types;
    fBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">全國人數，依宗教</h4>`);
    shareBar(fBody, {
      parts: types.map((t) => ({ key: t.id, label: t.name, value: faith.national[t.id] || 0, color: t.color, text: `${count3(faith.national[t.id] || 0)}人` })),
      onHover: (p) => {
        if (!p) return link.hover(null);
        const share = (r) => { const o = faith.cities[r.key]; const s = faithSum(o); return s ? (o[p.key] || 0) / s : 0; };
        const rows = [...metros.rows].sort((a, b) => share(b) - share(a)).slice(0, 25);
        link.hover(rowsHighlight(metros, rows, { dim: true, ringMax: 0, label: `${p.label}比例最高的 25 個地理區` }));
      },
      onClick: () => picker.set("trad"),
    });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-note">將游標移到宗教上，可標出比例最高的 25 個地理區。</p>`);
    let level = "states", which = "cat";
    const row = mk("div", "adv-row");
    fBody.appendChild(row);
    segmented(row, { label: "地區", value: level, options: [{ value: "states", label: "州" }, { value: "metros", label: "地理區" }], onChange: (v) => { level = v; drawFaith(); } });
    segmented(fBody, { label: "宗教", value: which, options: types.filter((t) => t.id !== "oth").map((t) => ({ value: t.id, label: t.name })), onChange: (v) => { which = v; drawFaith(); } });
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
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "censo"], [
    "國家公園沒有整理成可以逐一比較的遊客數，因此依面積排列。",
    "宗教比例以有作答者為分母。聖公會、路德宗、浸信會與五旬節派都歸在福音派。",
    "費爾南多迪諾羅尼亞群島的世界遺產位在外海，超出地圖範圍。",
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
  if (w.kind === "university") return fin(m.students) ? `${int(m.students)} 名學生` : "–";
  if (fin(m.area_km2)) return `${m.area_km2 < 10 ? m.area_km2.toFixed(1) : int(m.area_km2)} 平方公里`;
  return fin(m.designated) ? `${m.designated} 年${"登錄"}` : "地標";
}

