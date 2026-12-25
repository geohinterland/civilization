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
  { id: "workforce", title: "勞動力", sub: "在當地工作的人，依行業", noun: ["工作者", "工作者"], n: null },
  { id: "age", title: "世代", sub: "按年齡", noun: ["居民", "居民"], n: null },
  { id: "commute", title: "工作地點", sub: "受僱者在哪裡上班", noun: ["受僱者", "住在當地的受僱者"], n: null },
  { id: "education", title: "教育", sub: "15 歲以上居民的最高職業學歷", noun: ["居民", "15 歲以上居民"], n: 10 },
  { id: "nativity", title: "移民背景", sub: "本人或雙親是否移居德國", noun: ["居民", "居民"], n: 10 },
];

// [singular, plural] verb phrase per category (Chinese uses one form), for "每 7 人約有 1 人…". The keys come from the U.S.
// original so the figure art still matches; the meanings are the UK's (see the labels in citizens.json).
const two = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [v, v]]));
const PHRASE = {
  workforce: two({
    executive: "從事公共行政或國防工作", engineer: "從事運輸、物流或資訊業", scholar: "從事專業、不動產或商業支援服務",
    healer: "從事教育、醫療、社福或文化工作", service: "在商店、旅館或餐廳工作", clerk: "從事金融或保險業",
    farmer: "從事農林漁業", builder: "從事營造業", maker: "在工廠、礦場、能源或水電業工作",
  }),
  age: two({ child: "是兒童（未滿 15 歲）", young: "是青年（15–39 歲）", midlife: "是中年人（40–64 歲）", elder: "年滿 65 歲" }),
  commute: two({ home: "在居住的縣市工作", drove_alone: "到其他縣市上班", carpool: "搭別人的車上班", transit: "搭大眾運輸上班", walk: "走路上班", other: "騎單車或機車上班" }),
  education: two({ less_than_hs: "沒有職業訓練或大學學歷", high_school: "最高學歷為職業訓練（學徒制）", some_college: "具專科、師傅或技術員資格", bachelors: "最高學歷為學士", graduate: "有碩士、大學文憑或博士學位" }),
  nativity: two({ born_in_state: "沒有移民背景", other_state: "雙親之一是移民", foreign_born: "本人是移民", native_abroad: "在德國出生，雙親皆為移民" }),
};

// Short legend labels (the file's labels are long).
const SHORT = {
  workforce: { executive: "公務與國防", engineer: "運輸與資訊", scholar: "專業與不動產", healer: "教育、醫療與文化", service: "商店與餐旅", clerk: "金融保險", farmer: "農漁", builder: "營造", maker: "工廠與能源" },
  age: { child: "未滿 15 歲", young: "15–39", midlife: "40–64", elder: "65+" },
  commute: { home: "在居住地工作", drove_alone: "跨縣市上班", carpool: "共乘", transit: "大眾運輸", walk: "步行", other: "單車與機車" },
  education: { less_than_hs: "無職業學歷", high_school: "職業訓練", some_college: "專科與師傅", bachelors: "學士", graduate: "碩士與博士" },
  nativity: { born_in_state: "無移民背景", other_state: "雙親之一為移民", foreign_born: "移民", native_abroad: "移民後代" },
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
  return `${cityName}的${noun[1]}中，${lead}${a.plural ? ph[1] : ph[0]}${us ? ` （全國：${us.text}）` : ""}`;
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
  const fb = row0.nativity?.foreign_born;
  const usFb = nat.nativity?.foreign_born;
  const chip = (v, us, fmt, lbl, tip) => (v == null ? "" : `<div class="cv-cz-chip" title="${esc(tip)}"><b>${fmt(v)}</b><span>${esc(lbl)}</span>${us != null ? `<small>全國 ${fmt(us)}</small>` : ""}</div>`);
  const top = (row0.specialists || []).find((s) => s.ratio >= (data.rule?.specialist_high ?? 1.5));
  const topRow = ROWS.find((r) => r.id === top?.row);
  const great = top && topRow ? `<div class="cv-great" style="--fc:${esc(CATEGORY_COLOR[top.row]?.[top.key] || "#c9a45c")}">
      <span class="cv-great-fig" data-great="${esc(top.row)}|${esc(top.key)}" aria-hidden="true"></span>
      <div><small>最突出的市民</small><b>${esc(label[top.row]?.[top.key] || top.key)}</b> <span>占本地${esc(topRow.noun[1])} ${pct(top.share, 1)}，全國為 ${pct(top.national, 1)}：是全國占比的 ${top.ratio.toFixed(1)} 倍。</span></div></div>` : "";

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
      const chev = sp ? `<em class="${sp.ratio >= 1 ? "up" : "down"}" title="全國占比的 ${sp.ratio.toFixed(1)} 倍">${sp.ratio >= 1 ? "▲" : "▼"}</em>` : "";
      return `<span class="cv-cz-k${figs[k] ? "" : " zero"}" data-k="${esc(k)}" title="${esc(label[rd.id]?.[k] || k)}：${sh != null ? pct(sh, 1) : "–"}${us != null ? ` （全國 ${pct(us, 1)}）` : ""}${figs[k] ? "" : "。四捨五入後不足一個人偶。"}"><i style="background:${esc(CATEGORY_COLOR[rd.id]?.[k] || "#888")}"></i>${esc(SHORT[rd.id]?.[k] || k)} <small>${sh != null ? pct(sh, 0) : "–"}</small>${chev}</span>`;
    }).join("");
    // U.S. comparison bar (shares), aligned with the figures' order.
    const usBar = nat[rd.id]?.shares ? `<div class="cv-cz-us" title="全國組成，順序相同"><span>全國</span><div>${keys.map((k) => {
      const s = nat[rd.id].shares[k] || 0;
      return s > 0 ? `<i style="flex:${s};background:${esc(CATEGORY_COLOR[rd.id]?.[k] || "#888")}" title="${esc(SHORT[rd.id]?.[k] || k)}：全國 ${pct(s, 1)}"></i>` : "";
    }).join("")}</div></div>` : "";
    const cap = `每個人偶 ≈ ${compact(per)}名${rd.noun[1]} · 共 ${compact(row.total)}人${rd.n && !row.figures ? " · 此處為四捨五入" : ""}`;
    const extra = rd.id === "age" && med != null ? ` · 年齡中位數 ${med.toFixed(1)}${usMed != null ? ` （全國 ${usMed.toFixed(1)}）` : ""}` : "";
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
      ${chip(med, usMed, (v) => v.toFixed(1), "年齡中位數", "年齡中位數（2025年1月）")}
      ${chip(ba, usBa, (v) => pct(v, 0), "大學學歷", "15 歲以上居民中，學士以上學歷的比例（2022年普查）")}
      ${chip(fb, usFb, (v) => pct(v, 1), "移民", "本人在1950年後移居德國的居民（2022年普查）")}
    </div>
    ${great}
    ${unreliable}
    <div class="cv-cz${row0.reliable === false ? " unreliable" : ""}">${rows}</div>
    <p class="cv-note">${esc(data.vintage || "")}。「勞動力」依工作地計算，其他各列依居住地計算。「在居住地工作」表示在同一個縣市內上班，不代表在家工作。數字經四捨五入（最大餘數法），使每列加總正確；將游標移到或點按人偶可看占比。▲▼＝至少為全國占比的 1.5 倍，或至多 0.67 倍。</p>`;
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
      out.innerHTML = `${esc(sentence(rid, k, sh, us, m.city.name, rd.noun))}<small>本地 ${sh != null ? pct(sh, 1) : "–"}${us != null ? ` · 全國 ${pct(us, 1)}` : ""}${row.counts?.[k] != null ? ` · ≈${compact(row.counts[k])}人` : ""}</small>`;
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
