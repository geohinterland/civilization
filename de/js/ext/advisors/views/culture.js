// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), religion (faith.json,
// the 2022 census).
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
const RULE_TITLE = { national_park: "國家公園", unesco: "世界遺產", university: "大學", landmark: "地標" };

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  const [won, faith] = await Promise.all([app.loadData("wonders"), app.loadData("faith").catch(() => null)]);
  const { states: stLevel, metros } = data.levels;

  // --- headline -------------------------------------------------------------------------------------------------
  const wonders = (won?.wonders || []).map((w) => ({ ...w, key: w.id }));
  const byKind = (k) => wonders.filter((w) => w.kind === k).length;
  const faithSum = (o) => Object.values(o || {}).reduce((a, v) => a + (v || 0), 0);
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "天主教徒", value: faith ? pct(faith.national.catholic / faithSum(faith.national), 0) : "–", sub: faith ? `${count3(faith.national.catholic)}人` : "" },
    { label: "新教徒", value: faith ? pct(faith.national.protestant / faithSum(faith.national), 0) : "–", sub: faith ? `${count3(faith.national.protestant)}人` : "" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      { value: "trad", label: "兩大教會", lens: () => "faith_tradition" },
      { value: "tour", label: "觀光住宿", lens: () => "tourism" },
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
    const wBody = section(el, { title: "奇觀", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依面積排名，世界遺產依登錄年份排列，大學依學生人數排名，地標則由本站挑選。" });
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
    const fBody = section(el, { title: "宗教信仰", kicker: "人口普查，2022年5月" });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-note">依居民登記的教會成員身分。德國的教會由國家代收教會稅，因此有登記可查。普查沒有詢問其他宗教，「其他、無宗教或未註明」包含穆斯林、東正教徒、猶太教徒與沒有信仰的人。</p>`);
    const types = faith.types;
    fBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">全國人數，依宗教</h4>`);
    shareBar(fBody, {
      parts: types.map((t) => ({ key: t.id, label: t.name, value: faith.national[t.id] || 0, color: t.color, text: `${count3(faith.national[t.id] || 0)}人` })),
      onHover: (p) => {
        if (!p) return link.hover(null);
        const share = (r) => { const o = faith.cities[r.key]; const s = faithSum(o); return s ? (o[p.key] || 0) / s : 0; };
        const rows = [...metros.rows].sort((a, b) => share(b) - share(a)).slice(0, 25);
        link.hover(rowsHighlight(metros, rows, { dim: true, ringMax: 0, label: `${p.label}比例最高的 25 個縣市` }));
      },
      onClick: () => picker.set("trad"),
    });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-note">將游標移到宗教上，可標出比例最高的 25 個縣市。</p>`);
    let level = "states", which = "catholic";
    const row = mk("div", "adv-row");
    fBody.appendChild(row);
    segmented(row, { label: "地區", value: level, options: [{ value: "states", label: "邦" }, { value: "metros", label: "縣市" }], onChange: (v) => { level = v; drawFaith(); } });
    segmented(fBody, { label: "宗教", value: which, options: types.map((t) => ({ value: t.id, label: t.name })), onChange: (v) => { which = v; drawFaith(); } });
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

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "zensus"], [
    "博物館與國家公園的入場人數沒有可以逐一比較的公開數字，因此公園依面積、大學依學生人數排序。",
    "宗教以縣市為單位，由各鄉鎮的普查結果加總。普查為保護個資會微調小數字，因此加總與全國數字有極小的差距。",
  ]));

  const api = {
    onMapHover(h) {
      const owner = h.cell >= 0 ? app.w.raw.owner[h.cell] : -1;
      const sr = owner >= 0 ? stLevel.rows[owner] : null;
      faithStates?.setHot(sr?.key ?? null);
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

/** A small SVG column chart (one column per item). */
