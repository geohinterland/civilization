// City View "Districts": the metro's real industry specialisation (districts.json, BLS QCEW) as strategy-game
// districts, plus the Encampment tier from military.json (installations + armed-forces residents).
//
//   cityDistricts(ddata, mil, id) → [district]   the metro's districts, strongest first, each with what the dock and
//                                                the map plaques need ({id, name, short, color, icon, lq, emp, …})
//   badgeOf(ddata, id) → {label, text, color, icon, district} | null | undefined   the city-type badge
//   districtsHtml(m, ddata, mil) → HTML          the section body
//   badgeHtml(m, ddata) → HTML                   the header badge
import { esc, int, pct } from "../../format.js";
import { compact, money } from "./fmt.js";
import { icon } from "../../ui/icon.js";
import { hasIcon } from "../../icons.js";

// Icons the district catalog names (d-*) are not drawn yet; until they are, a near icon from the set stands in,
// and canvas plaques without any icon get the letter in `mark`.
const FALLBACK = {
  campus: ["y-science", "🎓"], commercial_hub: ["i-finance", "💰"], industrial_zone: ["i-manufacturing", "🏭"],
  harbor: ["i-transportation", "⚓"], theater_square: ["i-arts", "🎭"], entertainment_complex: ["i-accommodation", "🎡"],
  aerodrome: ["i-transportation", "✈️"], government_plaza: ["i-public_admin", "🏛"], encampment: [null, "⛺"],
  aqueduct: ["i-utilities", "💧"],
};
const SHORT = {
  campus: "學院區", commercial_hub: "商業", industrial_zone: "產業", harbor: "港口", theater_square: "劇院",
  entertainment_complex: "娛樂", aerodrome: "航空站", government_plaza: "政府廣場", encampment: "軍營",
  aqueduct: "水道橋",
};
const TIER = { garrison: "駐軍城", fortress: "要塞" };

const catCache = new WeakMap();
function catalog(ddata) {
  let m = catCache.get(ddata);
  if (!m) catCache.set(ddata, (m = new Map((ddata?.catalog || []).map((c) => [c.id, c]))));
  return m;
}

export function iconFor(id, cat) {
  if (cat?.icon && hasIcon(cat.icon)) return cat.icon;
  const f = FALLBACK[id]?.[0];
  return f && hasIcon(f) ? f : null;
}

const instCache = new WeakMap();
function installationsById(mil) {
  let m = instCache.get(mil);
  if (!m) instCache.set(mil, (m = new Map((mil?.installations || []).map((i) => [i.id, i]))));
  return m;
}

/**
 * The metro's districts: districts.json entries (strongest first), with military.json's Encampment merged in (its
 * tier label; added at the end when only military.json has one).
 */
export function cityDistricts(ddata, mil, id) {
  const cat = catalog(ddata);
  const row = ddata?.cities?.[id] || null;
  const mc = mil?.cities?.[id] || null;
  const out = [];
  for (const d of row?.districts || []) {
    const c = cat.get(d.id) || {};
    const spec = d.via === "specialty" && d.sub;
    out.push({
      ...d, name: c.name || d.id, color: c.color || "#5a6a7a", icon: iconFor(d.id, c), emoji: FALLBACK[d.id]?.[1] || "◆",
      cat: c, subName: d.sub ? c.sub?.[d.sub] || ddata.industries?.[d.sub]?.title || d.sub : null,
      // The map plaque: a speciality-qualified district is labelled by that speciality (its own LQ is the reason).
      short: spec ? c.sub?.[d.sub] || SHORT[d.id] : SHORT[d.id] || c.name || d.id,
      mapLq: spec ? d.sub_lq : d.lq,
      military: d.id === "encampment" ? mc : null,
    });
  }
  if (mc && !out.some((d) => d.id === "encampment")) {
    const c = cat.get("encampment") || {};
    out.push({
      id: "encampment", name: c.name || "軍營", color: c.color || "#8a4a3a", icon: iconFor("encampment", c), emoji: "⛺",
      cat: c, lq: null, emp: null, short: TIER[mc.tier] || "軍營", mapLq: null, military: mc, militaryOnly: true,
    });
  }
  for (const d of out) {
    if (d.military) d.tierLabel = TIER[d.military.tier] || d.military.tier;
  }
  return out;
}

/** The city-type badge; undefined while districts.json is loading, null when there is none. */
export function badgeOf(ddata, id) {
  if (!ddata) return ddata; // undefined (loading) or null (missing)
  const row = ddata.cities?.[id];
  if (!row) return null;
  if (!row.badge) return { label: "綜合型", text: "沒有特區符合規則：各類用地的比例都與全國相近。", color: "#6a7484", icon: null, district: null };
  const c = catalog(ddata).get(row.badge.district) || {};
  return { ...row.badge, color: c.color || "#6a7484", icon: iconFor(row.badge.district, c), emoji: FALLBACK[row.badge.district]?.[1] };
}

export function badgeHtml(m, ddata) {
  const b = badgeOf(ddata, m.city.id);
  if (!b) return "";
  return `<span class="cv-type${b.district ? "" : " plain"}" style="--tc:${esc(b.color)}" title="地方類型：${esc(b.text || b.label)}（國土利用現況調查）">
    <span class="cv-type-ic">${icon(b.icon, b.emoji || "◆", { size: 13 })}</span>${esc(b.label)}</span>`;
}

const ge = (lb) => (lb ? "≥" : "");
const signed = (x) => (x == null ? "–" : `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(1)}%`);

function lqTag(lq, lb, tip) {
  if (lq == null) return "";
  const cls = lq >= 1.25 ? "hi" : lq <= 0.75 ? "lo" : "mid";
  return `<span class="cv-lq ${cls}" title="${esc(tip || `集中度：全國用地占比的 ${lq.toFixed(2)} 倍`)}">×${ge(lb)}${lq.toFixed(1)}</span>`;
}

function districtCard(d) {
  const c = d.cat || {};
  const facts = [];
  if (d.emp != null) facts.push(`<div><span>用地面積</span><b>${compact(d.emp)}</b><small>公頃</small></div>`);
  if (d.share != null) facts.push(`<div><span>占建成區</span><b>${pct(d.share, 1)}</b><small>當地建成區</small></div>`);
  const spec = d.sub && d.subName
    ? `<p class="cv-dc-sub">主要用地：<b>${esc(d.subName)}</b> ${lqTag(d.sub_lq, false)}${d.sub_emp != null ? ` <small>${compact(d.sub_emp)} 公頃</small>` : ""}</p>` : "";
  const caveat = c.caveat ? `<p class="cv-dc-cav">${esc(c.caveat)}</p>` : "";
  return `<div class="cv-dc" style="--dc:${esc(d.color)}" title="${esc(c.description || "")}">
    <div class="cv-dc-h"><span class="cv-dc-hex">${icon(d.icon, d.emoji, { size: 18 })}</span>
      <div class="cv-dc-t"><b>${esc(d.name)}</b><small>${esc(c.description || "")}</small></div>
      ${d.lq != null ? lqTag(d.lq, false) : ""}</div>
    ${facts.length ? `<div class="cv-dc-f">${facts.join("")}</div>` : ""}
    ${spec}${caveat}
  </div>`;
}

function topTable(row, ddata) {
  const top = row?.top || [];
  if (!top.length) return "";
  const max = Math.max(...top.map((t) => t.lq || 0), 1);
  return `<h4 class="cv-h4">最突出的用地 <span class="muted">依集中度</span></h4>
  <div class="cv-top" role="table" aria-label="最突出的用地">
    <div class="cv-top-r cv-top-hd" role="row"><span role="columnheader">用地</span><span role="columnheader">公頃</span><span role="columnheader">×全臺</span></div>
    ${top.map((t) => {
      const title = ddata.industries?.[t.naics]?.title || t.naics;
      return `<div class="cv-top-r" role="row" title="${esc(title)}">
        <span role="cell" class="cv-top-n">${esc(title)}<i style="width:${((Math.log(1 + (t.lq || 0)) / Math.log(1 + max)) * 100).toFixed(1)}%"></i></span>
        <span role="cell">${compact(t.emp)}</span>
        <span role="cell"><b>${t.lq != null ? t.lq.toFixed(1) : "–"}</b></span></div>`;
    }).join("")}
  </div>`;
}

/** The Districts section body. ddata: districts.json (undefined while loading, null when missing). */
export function districtsHtml(m, ddata) {
  if (ddata === undefined) return `<p class="muted cv-note">正在載入特區…</p>`;
  if (!ddata) return `<p class="muted cv-note">沒有特區資料。</p>`;
  const id = m.city.id;
  const row = ddata.cities?.[id] || null;
  const list = cityDistricts(ddata, null, id);
  const b = badgeOf(ddata, id);
  const lead = !row ? `<p class="cv-lead">${esc(m.city.name)}沒有土地利用資料。</p>`
    : `<p class="cv-lead">${b?.district ? `<b class="cv-type-l" style="--tc:${esc(b.color)}">${esc(b.label)}</b> · ${esc(b.text || "")}。` : ""}計算範圍為 ${int(row.emp)} 公頃的建成區。</p>`;
  const cards = list.length ? `<div class="cv-dcs">${list.map((d) => districtCard(d)).join("")}</div>`
    : row ? `<p class="muted cv-note">這裡沒有特區符合規則：各類用地的比例與全國相近。</p>` : "";
  return `${lead}
    ${cards}
    ${topTable(row, ddata)}
    <div class="cv-schematic">
      <p><b>◆ 在地圖上</b>，每個特區以一面牌匾立在城市附近的六角格上。位置僅為示意，並非該用地的實際所在。</p>
    </div>
    <details class="cv-more cv-rule"><summary>特區如何選出</summary>
      <p>${esc(ddata.rule?.text || "")}</p>
      <p>美國版以各產業的工作數與薪資判定特區。臺灣沒有公布到鄉鎮市區的產業薪資與詳細行業人數，因此改用土地利用面積。</p>
    </details>
    <p class="cv-note">${esc(ddata.vintage || "")}。×N＝該用地占當地建成區的比例，是全國占比的 N 倍。</p>`;
}
