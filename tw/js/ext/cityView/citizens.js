// City View "Citizens" rows: the metro's people as rows of small figures (citizens.json, ACS 1-year).
//
//   citizensHtml(m, data) → HTML      the rows (placeholders for the figure canvases)
//   mountCitizens(host, m, data)       paints the figures and wires the hover / focus read-out
//
// Each row: N figures (workforce 20, ages 10, commute 10 from the file; education and origins 10, rounded here with
// the same largest-remainder method), a caption ("each figure ≈ 72K workers"), a read-out line that a hovered or
// focused figure fills ("1 in 7 workers in San Jose is an engineer, coder or scientist (US: 1 in 14)"), and a thin
// U.S. bar for comparison. A row Census left out is said so, never drawn as zeros.
import { esc, int, pct } from "../../format.js";
import { compact } from "./fmt.js";
import { CATEGORY_COLOR, figureCanvas, loadPainter } from "./figures.js";

const ROWS = [
  { id: "workforce", title: "勞動力", sub: "在當地工作的人，依行業推估", noun: ["工作者", "在地工作者"], n: null },
  { id: "age", title: "世代", sub: "按年齡", noun: ["居民", "居民"], n: null },
  { id: "commute", title: "通勤", sub: "有工作的居民在哪裡上班", noun: ["工作者", "有工作的居民"], n: null },
  { id: "education", title: "教育", sub: "25 歲以上成人", noun: ["成人", "25 歲以上成人"], n: 10 },
  { id: "nativity", title: "原住民身分", sub: "戶籍人口", noun: ["居民", "居民"], n: 10 },
];

// [singular, plural] verb phrase per category (Chinese uses one form), for "每 7 人約有 1 人…". The keys come from the U.S.
// original so the figure art still matches; the meanings are Taiwan's (see the labels in citizens.json).
const PHRASE = {
  workforce: {
    engineer: ["從事資通訊、專業或科學技術服務", "從事資通訊、專業或科學技術服務"],
    scholar: ["從事補教、學前教育、藝術或運動休閒工作", "從事補教、學前教育、藝術或運動休閒工作"],
    healer: ["從事醫療照護或社會工作", "從事醫療照護或社會工作"],
    service: ["從事餐飲、住宿、支援或其他生活服務", "從事餐飲、住宿、支援或其他生活服務"],
    clerk: ["從事批發零售、金融或不動產工作", "從事批發零售、金融或不動產工作"],
    farmer: ["從事自家農牧業工作", "從事自家農牧業工作"],
    builder: ["從事營建工程", "從事營建工程"],
    maker: ["在工廠、運輸、倉儲或水電燃氣業工作", "在工廠、運輸、倉儲或水電燃氣業工作"],
  },
  age: {
    child: ["是兒童或少年（未滿 18 歲）", "是兒童或少年（未滿 18 歲）"],
    young: ["是青年（18–34 歲）", "是青年（18–34 歲）"],
    midlife: ["是中年人（35–64 歲）", "是中年人（35–64 歲）"],
    elder: ["年滿 65 歲", "年滿 65 歲"],
  },
  commute: {
    walk: ["在本鄉鎮市區工作", "在本鄉鎮市區工作"],
    transit: ["到同縣市的其他鄉鎮市區工作", "到同縣市的其他鄉鎮市區工作"],
    drove_alone: ["到其他縣市或國外工作", "到其他縣市或國外工作"],
  },
  education: {
    less_than_hs: ["最高學歷為國中以下", "最高學歷為國中以下"],
    high_school: ["最高學歷為高中職", "最高學歷為高中職"],
    some_college: ["最高學歷為專科", "最高學歷為專科"],
    bachelors: ["最高學歷為大學", "最高學歷為大學"],
    graduate: ["有碩士或博士學位", "有碩士或博士學位"],
  },
  nativity: {
    born_in_state: ["不具原住民身分", "不具原住民身分"],
    other_state: ["是平地原住民", "是平地原住民"],
    foreign_born: ["是山地原住民", "是山地原住民"],
    native_abroad: ["具平埔原住民身分", "具平埔原住民身分"],
  },
};

// Short legend labels (the file's labels are long).
const SHORT = {
  workforce: { engineer: "工程與專業", scholar: "補教與藝文", healer: "醫療", service: "餐旅服務", clerk: "買賣與金融", farmer: "農牧", builder: "營造", maker: "製造與運輸" },
  age: { child: "未滿 18 歲", young: "18–34", midlife: "35–64", elder: "65+" },
  commute: { walk: "本鄉鎮市區", transit: "同縣市他區", drove_alone: "外縣市" },
  education: { less_than_hs: "國中以下", high_school: "高中職", some_college: "專科", bachelors: "大學", graduate: "碩博士" },
  nativity: { born_in_state: "非原住民", other_state: "平地原住民", foreign_born: "山地原住民", native_abroad: "平埔原住民" },
};

/** Largest-remainder rounding of counts into n figures (the pipeline's method, for rows without figures). */
export function largestRemainder(counts, keys, n) {
  const tot = keys.reduce((a, k) => a + (counts[k] || 0), 0);
  if (!(tot > 0)) return null;
  const raw = keys.map((k) => ((counts[k] || 0) / tot) * n);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, v) => a + v, 0);
  const order = raw.map((v, j) => [v - Math.floor(v), j]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; k < left; k++) out[order[k][1]]++;
  return Object.fromEntries(keys.map((k, j) => [k, out[j]]));
}

/** "1 in 7", "3 in 10", "fewer than 1 in 1,000". */
export function oneIn(share) {
  if (share == null || !Number.isFinite(share)) return null;
  if (share <= 0) return { text: "沒有人", plural: true };
  if (share < 0.001) return { text: "每 1,000 人中不到 1 人", plural: false };
  if (share >= 0.3) {
    const k = Math.round(share * 10);
    return k >= 10 ? { text: "幾乎所有人都", plural: true } : { text: `每 10 人約有 ${k} 人`, plural: k !== 1 };
  }
  const n = Math.round(1 / share);
  return { text: `每 ${int(n)} 人約有 1 人`, plural: false };
}

function sentence(rowId, key, share, natShare, cityName, noun) {
  const a = oneIn(share);
  if (!a) return "";
  const ph = PHRASE[rowId]?.[key] || ["屬於此類別", "屬於此類別"];
  const us = oneIn(natShare);
  const lead = a.text.charAt(0).toUpperCase() + a.text.slice(1);
  return `${cityName}的${noun[1]}中，${lead}${a.plural ? ph[1] : ph[0]}${us ? ` （全臺：${us.text}）` : ""}`;
}

function rowModel(rowDef, row, nat, groups, figuresN) {
  const keys = (groups[rowDef.id] || []).map((g) => g.key);
  const n = figuresN[rowDef.id] ?? rowDef.n ?? 10;
  const figs = row.figures || largestRemainder(row.counts || {}, keys, n);
  const natFigs = nat?.figures || (nat ? largestRemainder(nat.counts || {}, keys, n) : null);
  return { keys, n, figs, natFigs };
}

// Specialists by row/key from the file (ratios from unrounded shares).
function specMap(city) {
  const m = new Map();
  for (const s of city?.specialists || []) m.set(`${s.row}|${s.key}`, s);
  return m;
}

/** The Citizens rows. data = citizens.json (or null / undefined while loading). */
export function citizensHtml(m, data) {
  const c = m.city;
  if (data === undefined) return `<p class="muted cv-note">正在載入市民組成…</p>`;
  if (!data || !data.cities) return `<p class="muted cv-note">沒有市民組成資料。</p>`;
  const row0 = data.cities[c.id];
  if (!row0) {
    return `<p class="muted cv-note">${esc(c.name)}沒有市民組成資料。</p>`;
  }
  const nat = data.national || {};
  const groups = data.groups || {};
  const specs = specMap(row0);
  const label = Object.fromEntries(Object.entries(groups).map(([r, gs]) => [r, Object.fromEntries(gs.map((g) => [g.key, g.label]))]));

  // Headline: median age, degrees, Indigenous residents, and the "great person" call-out (the strongest specialist).
  const med = row0.age?.median, usMed = nat.age?.median;
  const ba = row0.education?.bachelors_plus, usBa = nat.education?.bachelors_plus;
  const fb = row0.nativity?.indigenous;
  const usFb = nat.nativity?.indigenous;
  const chip = (v, us, fmt, lbl, tip) => (v == null ? "" : `<div class="cv-cz-chip" title="${esc(tip)}"><b>${fmt(v)}</b><span>${esc(lbl)}</span>${us != null ? `<small>全臺 ${fmt(us)}</small>` : ""}</div>`);
  const top = (row0.specialists || []).find((s) => s.ratio >= (data.rule?.specialist_high ?? 1.5));
  const topRow = ROWS.find((r) => r.id === top?.row);
  const great = top && topRow ? `<div class="cv-great" style="--fc:${esc(CATEGORY_COLOR[top.row]?.[top.key] || "#c9a45c")}">
      <span class="cv-great-fig" data-great="${esc(top.row)}|${esc(top.key)}" aria-hidden="true"></span>
      <div><small>最突出的市民</small><b>${esc(label[top.row]?.[top.key] || top.key)}</b> <span>占本地${esc(topRow.noun[1])} ${pct(top.share, 1)}，全國為 ${pct(top.national, 1)}：是全臺占比的 ${top.ratio.toFixed(1)} 倍。</span></div></div>` : "";

  const rows = ROWS.map((rd) => {
    const row = row0[rd.id];
    const head = `<div class="cv-cz-h"><b>${esc(rd.title)}</b><span>${esc(rd.sub)}</span></div>`;
    if (!row) {
      return `<div class="cv-cz-row missing" data-row="${rd.id}">${head}
        <p class="muted cv-note">${esc(c.name)}沒有這項資料，因此略過這一列。</p></div>`;
    }
    const { keys, n, figs, natFigs } = rowModel(rd, row, nat[rd.id], groups, data.figures || {});
    if (!figs) return `<div class="cv-cz-row missing" data-row="${rd.id}">${head}<p class="muted cv-note">這一列沒有人數資料。</p></div>`;
    const per = row.total / n;
    const cells = [];
    for (const k of keys) {
      for (let j = 0; j < (figs[k] || 0); j++) {
        const sp = specs.get(`${rd.id}|${k}`);
        const mark = sp ? (sp.ratio >= 1 ? "up" : "down") : "";
        // One tab stop per category (its first figure), not one per figure.
        cells.push(`<span class="cv-fig${mark ? ` ${mark}` : ""}" tabindex="${j ? -1 : 0}" role="img" data-k="${esc(k)}" aria-label="${esc(label[rd.id]?.[k] || k)}"></span>`);
      }
    }
    // Legend: every category, with its share, the U.S. share and a chevron for specialists. Categories that
    // round to no figure are still listed (greyed), so nothing silently disappears.
    const legend = keys.map((k) => {
      const sh = row.shares?.[k], us = nat[rd.id]?.shares?.[k];
      const sp = specs.get(`${rd.id}|${k}`);
      const chev = sp ? `<em class="${sp.ratio >= 1 ? "up" : "down"}" title="全臺占比的 ${sp.ratio.toFixed(1)} 倍">${sp.ratio >= 1 ? "▲" : "▼"}</em>` : "";
      return `<span class="cv-cz-k${figs[k] ? "" : " zero"}" data-k="${esc(k)}" title="${esc(label[rd.id]?.[k] || k)}：${sh != null ? pct(sh, 1) : "–"}${us != null ? ` （全臺 ${pct(us, 1)}）` : ""}${figs[k] ? "" : "。四捨五入後不足一個人偶。"}"><i style="background:${esc(CATEGORY_COLOR[rd.id]?.[k] || "#888")}"></i>${esc(SHORT[rd.id]?.[k] || k)} <small>${sh != null ? pct(sh, 0) : "–"}</small>${chev}</span>`;
    }).join("");
    // U.S. comparison bar (shares), aligned with the figures' order.
    const usBar = nat[rd.id]?.shares ? `<div class="cv-cz-us" title="全臺組成，順序相同"><span>全臺</span><div>${keys.map((k) => {
      const s = nat[rd.id].shares[k] || 0;
      return s > 0 ? `<i style="flex:${s};background:${esc(CATEGORY_COLOR[rd.id]?.[k] || "#888")}" title="${esc(SHORT[rd.id]?.[k] || k)}：全臺 ${pct(s, 1)}"></i>` : "";
    }).join("")}</div></div>` : "";
    const cap = `每個人偶 ≈ ${compact(per)}名${rd.noun[1]} · 共 ${compact(row.total)}人${rd.n && !row.figures ? " · 此處為四捨五入" : ""}`;
    const extra = rd.id === "age" && med != null ? ` · 年齡中位數 ${med.toFixed(1)}${usMed != null ? ` （全臺 ${usMed.toFixed(1)}）` : ""}` : "";
    return `<div class="cv-cz-row" data-row="${rd.id}" style="--n:${n}">${head}
      <div class="cv-figs" role="group" aria-label="${esc(rd.title)}：${keys.filter((k) => figs[k]).map((k) => `${n} 個中有 ${figs[k]} 個${SHORT[rd.id]?.[k] || k}`).join("、")}">${cells.join("")}</div>
      ${usBar}
      <div class="cv-cz-out" aria-live="polite" data-default="${esc(cap + extra)}">${esc(cap + extra)}</div>
      <div class="cv-cz-legend">${legend}</div>
    </div>`;
  }).join("");

  const unreliable = row0.reliable === false
    ? `<p class="cv-warn">這裡的居民不到 3,000 人，少數幾個人就會讓比例大幅變動，請將這些數字視為粗略值。</p>` : "";
  return `
    <div class="cv-cz-top">
      ${chip(med, usMed, (v) => v.toFixed(1), "年齡中位數", "戶籍人口的年齡中位數（內政部，115年11月）")}
      ${chip(ba, usBa, (v) => pct(v, 0), "大學以上學歷", "25 歲以上戶籍人口中，大學以上畢業者（內政部，114年底）")}
      ${chip(fb, usFb, (v) => pct(v, 1), "原住民", "具原住民身分的戶籍人口（內政部，115年11月）")}
    </div>
    ${great}
    ${unreliable}
    <div class="cv-cz${row0.reliable === false ? " unreliable" : ""}">${rows}</div>
    <p class="cv-note">${esc(data.vintage || "")}。勞動力計算在當地工作的人，行業別為本站推估；其他各列計算居民，通勤為109年普查。數字經四捨五入（最大餘數法），使每列加總正確；將游標移到或點按人偶可看占比。▲▼＝至少為全臺占比的 1.5 倍，或至多 0.67 倍。</p>`;
}

/** Paint the figure canvases and wire the read-outs. */
export function mountCitizens(host, m, data) {
  if (!host || !data?.cities?.[m.city.id]) return;
  const row0 = data.cities[m.city.id];
  const nat = data.national || {};
  const dpr = Math.min(3, Math.max(1, Math.round((devicePixelRatio || 1) * 2) / 2));
  const paintAll = () => {
    host.querySelectorAll(".cv-cz-row[data-row]").forEach((rowEl) => {
      const rid = rowEl.dataset.row;
      rowEl.querySelectorAll(".cv-fig").forEach((el) => {
        const src = figureCanvas(rid, el.dataset.k, 36, dpr);
        const cv = document.createElement("canvas");
        cv.width = src.width;
        cv.height = src.height;
        cv.getContext("2d").drawImage(src, 0, 0);
        el.replaceChildren(cv);
      });
    });
    const g = host.querySelector("[data-great]");
    if (g) {
      const [rid, k] = g.dataset.great.split("|");
      const src = figureCanvas(rid, k, 36, dpr);
      const cv = document.createElement("canvas");
      cv.width = src.width;
      cv.height = src.height;
      cv.getContext("2d").drawImage(src, 0, 0);
      g.replaceChildren(cv);
    }
  };
  paintAll();
  // Once the citizen painter (render/art/people.js) loads, repaint the figures.
  loadPainter().then(() => { if (host.isConnected) paintAll(); });

  host.querySelectorAll(".cv-cz-row[data-row]").forEach((rowEl) => {
    const rid = rowEl.dataset.row;
    const rd = ROWS.find((r) => r.id === rid);
    const row = row0[rid];
    const out = rowEl.querySelector(".cv-cz-out");
    if (!row || !out) return;
    const show = (k) => {
      rowEl.querySelectorAll("[data-k]").forEach((el) => el.classList.toggle("lit", el.dataset.k === k));
      rowEl.classList.toggle("focus", !!k);
      if (!k) {
        out.textContent = out.dataset.default;
        out.classList.remove("on");
        return;
      }
      const sh = row.shares?.[k], us = nat[rid]?.shares?.[k];
      out.innerHTML = `${esc(sentence(rid, k, sh, us, m.city.name, rd.noun))}<small>本地 ${sh != null ? pct(sh, 1) : "–"}${us != null ? ` · 全臺 ${pct(us, 1)}` : ""}${row.counts?.[k] != null ? ` · ≈${compact(row.counts[k])}人` : ""}</small>`;
      out.classList.add("on");
    };
    let pinned = null;
    rowEl.addEventListener("pointerover", (e) => {
      const el = e.target.closest("[data-k]");
      if (el && rowEl.contains(el)) show(el.dataset.k);
    });
    rowEl.addEventListener("pointerleave", () => show(pinned));
    rowEl.addEventListener("focusin", (e) => {
      const el = e.target.closest("[data-k]");
      if (el) show(el.dataset.k);
    });
    rowEl.addEventListener("focusout", () => show(pinned));
    // A tap pins the category (phones have no hover); another tap on it lets go.
    rowEl.addEventListener("click", (e) => {
      const el = e.target.closest("[data-k]");
      if (!el) return;
      pinned = pinned === el.dataset.k ? null : el.dataset.k;
      show(pinned);
    });
  });
}
