// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), registered temples and churches
// (faith.json), and disasters (disasters.json: national losses by year, relief recipients by county).
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, money, count3 } from "../core/fmt.js";
import { barList, shareBar } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { section, tiles, segmented, mapPicker, sourcesHtml } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";
import { frameBox, focusPoint } from "../core/frame.js";

const KIND = {
  natural: { label: "公園與風景區", color: "#6aa84f" },
  university: { label: "大學", color: "#4a86d6" },
  landmark: { label: "地標", color: "#e0b54c" },
};
const RULE_TITLE = { national_park: "國家公園", scenic_area: "國家風景區", university: "學生最多的大學", landmark: "地標與古蹟" };
const DIS_COLOR = { typhoon: "#4f9ad6", flood: "#2fa4b8", quake: "#cf6a4a", other: "#9a9aa8" };

export async function mount(ctx) {
  const { app, data, el, link } = ctx;
  const disastersP = app.loadData("disasters").catch(() => null); // lazy: only this advisor needs it
  const [won, faith] = await Promise.all([app.loadData("wonders"), app.loadData("faith").catch(() => null)]);
  const { states: stLevel } = data.levels;
  const lensFaith = app.lensById?.get("faith"), lensTrad = app.lensById?.get("faith_tradition");
  const lensDis = app.lensById?.get("disasters");

  // --- headline -------------------------------------------------------------------------------------------------
  const wonders = (won?.wonders || []).map((w) => ({ ...w, key: w.id }));
  const byKind = (k) => wonders.filter((w) => w.kind === k).length;
  const faithSum = (o) => Object.values(o || {}).reduce((a, v) => a + (v || 0), 0);
  const places = faith ? Object.values(faith.states).reduce((a, o) => a + faithSum(o), 0) : null;
  const tileEl = mk("div");
  el.appendChild(tileEl);
  const drawTiles = (dis) => {
    tileEl.innerHTML = tiles([
      { label: "奇觀", value: int(wonders.length), sub: `${byKind("natural")} 處公園與風景區 · ${byKind("university")} 所大學 · ${byKind("landmark")} 處地標` },
      { label: "寺廟與教會", value: places != null ? int(places) : "–", sub: "已登記座數" },
      (() => {
        const y = (dis?.national || []).filter((x) => fin(x.events?.total));
        const n = y.reduce((acc, x) => acc + x.events.total, 0);
        return { label: "天然災害", value: y.length ? `${int(n)} 次` : "–", sub: y.length ? `${y[0].year}–${y[y.length - 1].year} 年` : "" };
      })(),
    ]);
  };
  drawTiles(null);

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      ...(lensFaith ? [{ value: "faith", label: "寺廟教會", lens: () => "faith" }] : []),
      ...(lensTrad ? [{ value: "trad", label: "最多的宗教", lens: () => "faith_tradition" }] : []),
      ...(lensDis ? [{ value: "dis", label: "災害", lens: () => "disasters" }] : []),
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
    const wBody = section(el, { title: "奇觀", kicker: "每一處都依公開規則選出", note: "將游標移到奇觀上可在地圖上找到它，點擊可飛往該處。國家公園依陸域面積排名，大學依學生人數排名，地標則為人工挑選。" });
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
          rank: !rule.curated && rule.id !== "scenic_area", compact: true, ariaLabel: RULE_TITLE[rule.id] || rule.id,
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
    wBody.insertAdjacentHTML("beforeend", `<p class="adv-note">地圖標記：<i class="dot" style="background:${KIND.natural.color}"></i>公園與風景區 · <i class="dot" style="background:${KIND.university.color}"></i>大學 · <i class="dot" style="background:${KIND.landmark.color}"></i>地標。</p>`);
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
    const fBody = section(el, { title: "寺廟與教會", kicker: "內政部宗教統計" });
    fBody.insertAdjacentHTML("beforeend", `<p class="adv-callout adv-caveat">臺灣沒有各地信徒人數的統計，因此這裡計算的是登記的寺廟（114年底）與教會、堂（106年底），是場所的數量，不是信仰的人數。</p>`);
    const types = faith.types;
    const total = Object.fromEntries(types.map((t) => [t.id, stLevel.rows.reduce((a, r) => a + (faith.states[r.key]?.[t.id] || 0), 0)]));
    fBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">全臺座數，依宗教</h4>`);
    shareBar(fBody, {
      parts: types.map((t) => ({ key: t.id, label: t.name, value: total[t.id], color: t.color, text: int(total[t.id]) })),
      onHover: (p) => {
        if (!p) return link.hover(null);
        const rows = stLevel.rows.filter((r) => { const o = faith.states[r.key] || {}; return o[p.key] > 0 && o[p.key] === Math.max(...types.map((t) => o[t.id] || 0)); });
        link.hover(rows.length ? rowsHighlight(stLevel, rows, { dim: true, label: `${p.label}場所最多的縣市` }) : null);
      },
      onClick: () => picker.set("trad"),
    });
    let order = "faith";
    const sHost = mk("div");
    segmented(fBody, { label: "排序", value: order, options: [{ value: "faith", label: "每萬人座數" }, { value: "count", label: "總座數" }], onChange: (v) => { order = v; drawFaith(); } });
    fBody.appendChild(sHost);
    const count = (r) => faithSum(faith.states[r.key]);
    function drawFaith() {
      sHost.innerHTML = "";
      const val = (r) => (order === "faith" ? r.v.faith : count(r));
      const list = stLevel.rows.filter((r) => fin(val(r))).sort((a, b) => val(b) - val(a));
      faithStates = barList(sHost, {
        rank: true, compact: true, ariaLabel: "各縣市寺廟與教會",
        rows: list.map((r) => {
          const o = faith.states[r.key] || {};
          const top = [...types].sort((a, b) => (o[b.id] || 0) - (o[a.id] || 0))[0];
          return { key: r.key, label: r.name, sub: `${top.name}最多`, value: val(r), text: order === "faith" ? r.v.faith.toFixed(1) : int(count(r)), color: top.color };
        }),
        onHover: (x) => link.hover(x ? rowsHighlight(stLevel, [stLevel.byKey.get(x.key)], { dim: true }) : null),
        onClick: (x) => { picker.set("faith"); stLevel.focus(stLevel.byKey.get(x.key)); },
      });
    }
    drawFaith();
  }

  // --- disasters (lazy) -----------------------------------------------------------------------------------------
  const dSec = section(el, { title: "災害", kicker: "內政部災害損失 · 縣市災害救助" });
  dSec.innerHTML = `<p class="adv-loading">正在讀取災害紀錄…</p>`;
  const srcEl = mk("div");
  el.appendChild(srcEl);
  const drawSources = (dis) => {
    srcEl.innerHTML = sourcesHtml(data, [...(won?.sources || []), "moi_religion", ...(dis?.sources || ["moi_disaster", "dgbas_county"])], [
      "國家公園沒有依遊客人次排名，因為可取得的遊客開放資料只到107年。大學沒有公開的各校研發經費資料集，因此改依學生人數。",
      "寺廟只計算有登記者；許多民間信仰宮廟登記為道教，也有未登記的宮壇不在其中。教會、堂的分縣市資料為106年底。",
      "臺灣沒有美國的重大災害宣告制度，也沒有各縣市的災損金額統計。各縣市的數字是地方政府實際核發救助的受災人數，未申請或不符資格者不在內。",
      "113、114年的全國災害次數與傷亡在原始資料中不完整，空白不代表零。",
    ]);
  };
  drawSources(null);
  let dState = null;
  // The disaster records arrive after the rest of the dashboard is up (the view may be gone by then).
  disastersP.then((dis) => {
    if (!active()) return;
    if (!dis) dSec.innerHTML = `<p class="adv-empty">尚未建置 disasters.json。</p>`;
    else drawDisasters(dis);
    drawTiles(dis);
    drawSources(dis);
  });

  function drawDisasters(D) {
    dSec.innerHTML = "";
    const years = (D.national || []).filter((y) => fin(y.events?.total));
    const sum = (f) => years.reduce((a, y) => a + (f(y) || 0), 0);
    const span = years.length ? `${years[0].year}–${years[years.length - 1].year} 年` : "";
    dSec.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">${span}天然災害 ${int(sum((y) => y.events.total))} 次，依類型</h4>`);
    shareBar(dSec, { parts: D.types.map((t) => ({ key: t.id, label: t.name, value: sum((y) => y.events[t.id]), color: DIS_COLOR[t.id] || "#999", text: `${int(sum((y) => y.events[t.id]))} 次` })) });
    dSec.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">每年死亡人數</h4>`);
    dSec.appendChild(columnChart(years, (y) => y.deaths?.total || 0, (y) => `${y.year} 年：死亡 ${int(y.deaths?.total || 0)} 人，失蹤 ${int(y.missing || 0)} 人，災害 ${y.events.total} 次`));
    const worst = [...years].sort((a, b) => (b.deaths?.total || 0) - (a.deaths?.total || 0)).slice(0, 5);
    dSec.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">死亡最多的年份</h4><ol class="adv-olist">${worst.map((y) => `<li><b>${y.year} 年</b> <span class="sub">死亡 ${int(y.deaths?.total || 0)} 人，失蹤 ${int(y.missing || 0)} 人；房屋全倒 ${int(y.collapsed || 0)} 戶</span></li>`).join("")}</ol>`);

    const sRows = stLevel.rows.map((row) => ({ key: row.key, name: row.name, row, ...(D.states?.[row.key] || {}) }));
    dSec.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">各縣市災害救助，105–114年</h4>`);
    dState = createTable(dSec, {
      caption: "各縣市災害救助", rank: true, maxHeight: 260, search: "搜尋縣市",
      rows: sRows,
      columns: [
        { key: "name", label: "縣市", align: "l", width: "minmax(0,1.2fr)", value: (r) => r.name },
        { key: "people", label: "救助人數", value: (r) => r.people, text: (r) => (fin(r.people) ? int(r.people) : "–") },
        { key: "per10k", label: "每萬人", value: (r) => r.per10k, text: (r) => (fin(r.per10k) ? r.per10k.toFixed(1) : "–"), bar: { max: Math.max(...sRows.map((r) => r.per10k || 0), 1), color: "rgba(232,119,74,.3)" } },
        { key: "money", label: "救助金額", value: (r) => r.money, text: (r) => money(r.money), hideBelow: 340 },
      ],
      sort: { key: "per10k", dir: "desc" },
      onHover: (r) => link.hover(r?.row ? rowsHighlight(stLevel, [r.row], { dim: true }) : null),
      onClick: (r) => { picker.set("dis"); stLevel.focus(r.row); },
    });
    dSec.insertAdjacentHTML("beforeend", `<p class="adv-note">${esc(D.rule || "")}</p>`);
  }

  const api = {
    onMapHover(h) {
      const owner = h.cell >= 0 ? app.w.raw.owner[h.cell] : -1;
      const sr = owner >= 0 ? stLevel.rows[owner] : null;
      faithStates?.setHot(sr ? sr.key : null);
      dState?.setHot(sr ? sr.key : null, false);
      if (h.item?.kind === "wonder") for (const w of wonderBars) w.setHot(h.item.data?.id ?? null);
    },
    onMapClick(ev) {
      if (ev.item?.kind !== "wonder") return false;
      flyTo(wonders.find((w) => w.id === ev.item.data?.id));
      return true;
    },
  };
  return api;

  function active() { return el.isConnected; }
}

function metricText(w) {
  const m = w.metrics || {};
  if (w.kind === "university") return fin(m.enrollment) ? `${int(m.enrollment)} 名學生` : "–";
  if (fin(m.area_km2)) return `${m.area_km2 < 10 ? m.area_km2.toFixed(1) : int(m.area_km2)} 平方公里`;
  return fin(m.designated) ? `${m.designated} 年${w.kind === "natural" ? "成立" : m.unit_type === "國定古蹟" ? "指定" : "啟用"}` : "地標";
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

