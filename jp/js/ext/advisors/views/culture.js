// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json) religious bodies (faith.json)
// and natural disasters by prefecture (disasters.json).
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, money, count3 } from "../core/fmt.js";
import { barList, shareBar } from "../core/charts.js";
import { createTable } from "../core/table.js";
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
  const [won, faith, dis] = await Promise.all([app.loadData("wonders"), app.loadData("faith").catch(() => null), app.loadData("disasters").catch(() => null)]);
  const { states: stLevel } = data.levels;
  const lensFaith = app.lensById?.get("faith"), lensTrad = app.lensById?.get("faith_tradition");

  // --- headline -------------------------------------------------------------------------------------------------
  const wonders = (won?.wonders || []).map((w) => ({ ...w, key: w.id }));
  const byKind = (k) => wonders.filter((w) => w.kind === k).length;
  const faithSum = (o) => Object.values(o || {}).reduce((a, v) => a + (v || 0), 0);
  const bodies = faith ? faithSum(faith.national) : null;
  const disYears = dis?.national || [];
  const disSum = (k) => disYears.reduce((a, y) => a + (y[k] || 0), 0);
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "宗教團體", value: bodies != null ? count3(bodies) : "–", sub: "神社、寺院、教會等，2023年底" },
    { label: "天災死亡", value: disYears.length ? `${int(disSum("dead"))}人` : "–", sub: disYears.length ? `${disYears[0].year}–${disYears[disYears.length - 1].year} 年` : "" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      ...(lensFaith ? [{ value: "faith", label: "宗教團體", lens: () => "faith" }] : []),
      ...(lensTrad ? [{ value: "trad", label: "最多的宗教", lens: () => "faith_tradition" }] : []),
      ...(app.lensById?.get("disasters") ? [{ value: "dis", label: "天然災害", lens: () => "disasters" }] : []),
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
    const wBody = section(el, { title: "奇觀", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依面積排名，世界遺產依登錄年份排列，大學與地標則由本站挑選，不是排名。" });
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
  let faithStates = null, disTable = null;
  if (faith) {
    const fBody = section(el, { title: "神社、寺院與教會", kicker: "文化廳《宗教年鑑》" });
    const bel = faith.believers?.national || {};
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-callout adv-caveat">這裡計算的是宗教團體的數量，不是信仰的人數。各團體自行申報的信徒合計 ${count3(faithSum(bel))}人，超過日本總人口，因為同一個人常同時算作神社的氏子與寺院的檀家，所以不適合用來比較。</p>`);
    const types = faith.types;
    fBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">全國團體數，依宗教</h4>`);
    shareBar(fBody, {
      parts: types.map((t) => ({ key: t.id, label: t.name, value: faith.national[t.id] || 0, color: t.color, text: int(faith.national[t.id] || 0) })),
      onHover: (p) => {
        if (!p) return link.hover(null);
        const rows = stLevel.rows.filter((r) => { const o = faith.states[r.key] || {}; return o[p.key] > 0 && o[p.key] === Math.max(...types.map((t) => o[t.id] || 0)); });
        link.hover(rows.length ? rowsHighlight(stLevel, rows, { dim: true, label: `${p.label}團體最多的都道府縣` }) : null);
      },
      onClick: () => picker.set("trad"),
    });
    let which = "per";
    const sHost = mk("div");
    segmented(fBody, { label: "排序", value: which, options: [{ value: "per", label: "每萬人" }, ...types.filter((t) => t.id !== "other").map((t) => ({ value: t.id, label: t.name }))], onChange: (v) => { which = v; drawFaith(); } });
    fBody.appendChild(sHost);
    function drawFaith() {
      sHost.innerHTML = "";
      const of = (r) => faith.states[r.key] || {};
      const val = (r) => (which === "per" ? (faithSum(of(r)) / r.v.population) * 1e4 : of(r)[which]);
      const list = stLevel.rows.filter((r) => fin(val(r))).sort((a, b) => val(b) - val(a)).slice(0, 15);
      faithStates = barList(sHost, {
        rank: true, compact: true, ariaLabel: "各都道府縣宗教團體",
        rows: list.map((r) => {
          const top = [...types].sort((a, b) => (of(r)[b.id] || 0) - (of(r)[a.id] || 0))[0];
          const t = which === "per" ? top : types.find((x) => x.id === which);
          return { key: r.key, label: r.name, sub: which === "per" ? `${top.name}最多` : "", value: val(r), text: which === "per" ? val(r).toFixed(1) : int(val(r)), color: t.color };
        }),
        onHover: (x) => link.hover(x ? rowsHighlight(stLevel, [stLevel.byKey.get(x.key)], { dim: true }) : null),
        onClick: (x) => stLevel.focus(stLevel.byKey.get(x.key)),
      });
    }
    drawFaith();
  }

  // --- disasters ------------------------------------------------------------------------------------------------
  if (dis) {
    const dBody = section(el, { title: "天然災害", kicker: `${disYears[0].year}–${disYears[disYears.length - 1].year} 年`, note: esc(dis.rule || "") });
    dBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">每年死亡人數</h4>`);
    dBody.appendChild(columnChart(disYears, (y) => y.dead || 0, (y) => `${y.year} 年：死亡 ${int(y.dead || 0)} 人，失蹤 ${int(y.miss || 0)} 人，住宅全毀 ${int(y.full || 0)} 棟，損失 ${money(y.money)}`));
    dBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">各都道府縣七年合計</h4>`);
    const rows = stLevel.rows.map((row) => ({ key: row.key, row, ...(dis.states?.[row.key] || {}) }));
    disTable = createTable(dBody, {
      caption: "各都道府縣天然災害損失", rank: true, maxHeight: 280, search: "搜尋都道府縣",
      searchText: (r) => r.row.name, rows,
      columns: [
        { key: "name", label: "都道府縣", align: "l", width: "minmax(0,1.1fr)", value: (r) => r.row.name },
        { key: "dead", label: "死亡", value: (r) => r.dead, text: (r) => int(r.dead) },
        { key: "full", label: "住宅全毀", value: (r) => r.full, text: (r) => int(r.full) },
        { key: "money", label: "損失金額", value: (r) => r.money, text: (r) => money(r.money), bar: { max: Math.max(...rows.map((r) => r.money || 0), 1), color: "rgba(232,119,74,.3)" } },
      ],
      sort: { key: "money", dir: "desc" },
      onHover: (r) => link.hover(r?.row ? rowsHighlight(stLevel, [r.row], { dim: true }) : null),
      onClick: (r) => { picker.set("dis"); stLevel.focus(r.row); },
    });
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "shukyo", ...(dis?.sources || [])], [
    "國家公園的遊客數與大學的研發經費沒有整理成可以逐一比較的公開表格，因此公園改依面積排序，大學與地標則由本站挑選。",
    "宗教團體與天災損失只公布到都道府縣，沒有市區町村的數字。",
    "日本沒有可以逐一比較市區町村的福祉或宜居度調查，因此從缺。",
  ]));

  const api = {
    onMapHover(h) {
      const owner = h.cell >= 0 ? app.w.raw.owner[h.cell] : -1;
      const sr = owner >= 0 ? stLevel.rows[owner] : null;
      faithStates?.setHot(sr?.key ?? null);
      disTable?.setHot(sr?.key ?? null, false);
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
function columnChart(items, val, label) {
  const W = 400, H = 110, m = { l: 4, r: 4, t: 6, b: 18 };
  const max = Math.max(1, ...items.map(val));
  const bw = (W - m.l - m.r) / items.length;
  const div = document.createElement("div");
  div.className = "adv-hist adv-cols-chart";
  const first = items[0]?.year, last = items[items.length - 1]?.year;
  div.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" role="img" aria-label="每年天然災害死亡人數">
    ${items.map((it, i) => { const h = (val(it) / max) * (H - m.t - m.b); return `<g class="bin"><rect class="hit" x="${(m.l + i * bw).toFixed(2)}" y="${m.t}" width="${bw.toFixed(2)}" height="${H - m.t - m.b}"/><rect class="bar" x="${(m.l + i * bw + 0.4).toFixed(2)}" y="${(H - m.b - h).toFixed(2)}" width="${Math.max(0.5, bw - 0.8).toFixed(2)}" height="${h.toFixed(2)}" fill="#cf6a4a"/><title>${esc(label(it))}</title></g>`; }).join("")}
    <line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b + 0.5}" y2="${H - m.b + 0.5}" class="axis"/>
    <text x="${m.l}" y="${H - 5}" class="tick">${first ?? ""}</text><text x="${W - m.r}" y="${H - 5}" text-anchor="end" class="tick">${last ?? ""}</text>
    <text x="${m.l + 2}" y="${m.t + 9}" class="tick">最多 ${max}</text>
  </svg>`;
  return div;
}

