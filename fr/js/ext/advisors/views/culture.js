// Culture advisor ("Keeper of Wonders"): wonders by published rule (wonders.json), the national religion survey
// and natural-disaster recognitions by region (disasters.json).
import { stZh } from "../../../format.js";
import { esc, fin, el as mk } from "../core/util.js";
import { int, count3 } from "../core/fmt.js";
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
  const [won, dis] = await Promise.all([app.loadData("wonders"), app.loadData("disasters").catch(() => null)]);
  const { states: stLevel } = data.levels;

  // --- headline -------------------------------------------------------------------------------------------------
  const wonders = (won?.wonders || []).map((w) => ({ ...w, key: w.id }));
  const byKind = (k) => wonders.filter((w) => w.kind === k).length;
  const cSum = (k) => { const c = app.data.counties, j = c?.columns.indexOf(k); return c ? c.rows.reduce((a, r) => a + (r[j] || 0), 0) : null; };
  const disYears = dis?.national || [];
  const disSum = (k) => disYears.reduce((a, y) => a + (y[k] || 0), 0);
  const byRule = (id) => wonders.filter((w) => w.rule === id).length;
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "奇觀", value: int(wonders.length), sub: `${byRule("national_park")} 座國家公園 · ${byRule("unesco")} 處世界遺產 · ${byKind("university")} 所大學` },
    { label: "歷史古蹟", value: count3(cSum("mh")), sub: "列為歷史古蹟的建物" },
    { label: "電影院與圖書館", value: count3((cSum("cinema") || 0) + (cSum("library") || 0)), sub: "2025年設施普查" },
  ]));

  // --- map colour -----------------------------------------------------------------------------------------------
  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "terrain",
    options: [
      { value: "terrain", label: "地形", lens: () => null },
      { value: "mon", label: "歷史古蹟", lens: () => "monuments" },
      { value: "rooms", label: "觀光旅館", lens: () => "rooms" },
      ...(app.lensById?.get("disasters") ? [{ value: "dis", label: "天災認定", lens: () => "disasters" }] : []),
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

  // --- religion: national survey only (the census may not ask) -----------------------------------------------------
  const rBody = section(el, { title: "宗教信仰", kicker: "全國調查，2019–2020年", note: "法國的人口普查依法不詢問宗教，因此沒有各地的資料，只有全國抽樣調查。對象是住在法國本土的 18 至 59 歲居民，不含年長者。" });
  barList(rBody, {
    ariaLabel: "全國宗教信仰",
    rows: [["none", "沒有宗教信仰", 51, "#8b8f9a"], ["cath", "天主教", 29, "#c9a43a"], ["islam", "伊斯蘭教", 10, "#3f9c82"], ["chr", "其他基督宗教", 9, "#6fa0d8"], ["bud", "佛教", 1, "#d98a2b"], ["oth", "其他（含猶太教，不到 0.5%）", 1, "#a77bc9"]]
      .map(([key, label, v, color]) => ({ key, label, value: v, text: `${v}%`, color })),
  });

  // --- disasters ------------------------------------------------------------------------------------------------
  let disTable = null;
  if (dis) {
    const dBody = section(el, { title: "天然災害認定", kicker: `${disYears[0].year}–${disYears[disYears.length - 1].year} 年`, note: esc(dis.rule || "") });
    const KINDS = [["flood", "洪水與泥流", "#4f9ad6"], ["drought", "乾旱龜裂", "#d9a457"], ["land", "地層移動", "#a0785a"], ["storm", "氣旋與強風", "#a9b6c6"], ["other", "其他", "#8b8070"]];
    const tot = (y) => KINDS.reduce((acc, [k]) => acc + (y[k] || 0), 0);
    dBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">每年獲認定的市鎮次數</h4>`);
    dBody.appendChild(columnChart(disYears, tot, (y) => `${y.year} 年：${KINDS.filter(([k]) => y[k]).map(([k, l]) => `${l} ${int(y[k])}`).join("、")}`));
    dBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">十年合計，依類型</h4>`);
    shareBar(dBody, { parts: KINDS.map(([key, label, color]) => ({ key, label, color, value: disSum(key), text: int(disSum(key)) })).filter((p) => p.value > 0) });
    dBody.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">各大區十年合計</h4>`);
    const rows = stLevel.rows.map((row) => {
      const o = dis.states?.[row.key] || {}, t = {};
      for (const y of o.by_year || []) for (const [k] of KINDS) t[k] = (t[k] || 0) + (y[k] || 0);
      const all = KINDS.reduce((acc, [k]) => acc + (t[k] || 0), 0);
      return { key: row.key, row, ...t, all, per: o.communes ? all / o.communes : null };
    });
    disTable = createTable(dBody, {
      caption: "各大區天然災害認定次數", rank: true, maxHeight: 280, rows,
      columns: [
        { key: "name", label: "大區", align: "l", width: "minmax(0,1.5fr)", value: (r) => r.row.name },
        { key: "flood", label: "洪水", value: (r) => r.flood || 0, text: (r) => int(r.flood || 0) },
        { key: "drought", label: "乾旱", value: (r) => r.drought || 0, text: (r) => int(r.drought || 0) },
        { key: "per", label: "每市鎮次數", value: (r) => r.per, text: (r) => (fin(r.per) ? r.per.toFixed(1) : "–"), bar: { max: Math.max(...rows.map((r) => r.per || 0), 1), color: "rgba(232,119,74,.3)" } },
      ],
      sort: { key: "per", dir: "desc" },
      onHover: (r) => link.hover(r?.row ? rowsHighlight(stLevel, [r.row], { dim: true }) : null),
      onClick: (r) => { picker.set("dis"); stLevel.focus(r.row); },
    });
  }

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, [...(won?.sources || []), "merimee", "bpe", "teo", "catnat"], [
    "博物館與國家公園的入場人數本次沒有取得可以逐一比較的公開數字，因此公園依面積、大學依學生人數排序。",
    "天然災害的認定以市鎮為單位，由市鎮提出申請、政府公告；沒有申請的災情不會列入。沒有公布各地的損失金額。",
  ]));

  const api = {
    onMapHover(h) {
      const owner = h.cell >= 0 ? app.w.raw.owner[h.cell] : -1;
      const sr = owner >= 0 ? stLevel.rows[owner] : null;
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
  div.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" role="img" aria-label="每年天然災害認定次數">
    ${items.map((it, i) => { const h = (val(it) / max) * (H - m.t - m.b); return `<g class="bin"><rect class="hit" x="${(m.l + i * bw).toFixed(2)}" y="${m.t}" width="${bw.toFixed(2)}" height="${H - m.t - m.b}"/><rect class="bar" x="${(m.l + i * bw + 0.4).toFixed(2)}" y="${(H - m.b - h).toFixed(2)}" width="${Math.max(0.5, bw - 0.8).toFixed(2)}" height="${h.toFixed(2)}" fill="#cf6a4a"/><title>${esc(label(it))}</title></g>`; }).join("")}
    <line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b + 0.5}" y2="${H - m.b + 0.5}" class="axis"/>
    <text x="${m.l}" y="${H - 5}" class="tick">${first ?? ""}</text><text x="${W - m.r}" y="${H - 5}" text-anchor="end" class="tick">${last ?? ""}</text>
    <text x="${m.l + 2}" y="${m.t + 9}" class="tick">最多 ${int(max)}</text>
  </svg>`;
  return div;
}

