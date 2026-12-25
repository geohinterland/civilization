// Hover tooltips for the map-art layers (HTML strings; every data value is escaped). Each says where the number comes
// from and the caveat that matters for it (FAF values are model estimates; bases have no published headcount; the
// trade arc is a drawing aid; curated landmarks are an editorial pick).
import { esc, compact, int, pct, stZh } from "../../format.js";
import { FORT_KINDS, fortKind, WONDER_KINDS } from "../../render/art/sites.js";
import { MODE_STYLE } from "../../render/art/improvements.js";

const muted = (s) => `<span class="muted">${s}</span>`;
const num = (n, d = 1) => (n == null || !Number.isFinite(n) ? "–" : compact(n));
const sign = (x) => (x > 0 ? "+" : x < 0 ? "−" : "±");


const HUB_NAME = { L: "國內年旅客 500 萬人次以上", M: "國內年旅客 100 萬人次以上", S: "國內年旅客 20 萬人次以上", N: "國內年旅客未達 20 萬人次" };
const PORT_TYPE = { coastal: "主要港口" };

export const tips = {
  port(p, m) {
    const yr = p.year ?? "";
    const lines = [
      `<b>${esc(p.name)}</b> ${muted(`${esc(PORT_TYPE[p.type] || "港口")} · ${esc(stZh(p.state))}`)}`,
      p.tons ? `噸數第 ${esc(p.rank)} 名 · <b>${num(p.tons)}</b> 公噸（${esc(yr)}）` : "查不到可比較的公噸數",
    ];
    if (p.imports != null || p.exports != null) lines.push(`進港 ${num(p.imports)} 公噸 · 出港 ${num(p.exports)} 公噸（含國內航線）`);
    lines.push(muted("各港務公司公布的總吞吐量，各港年度不完全相同。標示於港區概略位置。"));
    return lines.join("<br>");
  },
  airport(a) {
    const lines = [`<b>${esc(a.id)} · ${esc(a.name)}</b> ${muted(esc([stZh(a.state), a.city].filter(Boolean).join(" ")))}`];
    lines.push(a.hub ? esc(HUB_NAME[a.hub] || a.hub) : "機場");
    if (a.enplanements != null) {
      let ch = "";
      if (a.enplanements_prev > 0) {
        const r = a.enplanements / a.enplanements_prev - 1;
        ch = ` （較前一年度 ${sign(r)}${Math.abs(r * 100).toFixed(1)}%）`;
      }
      lines.push(`<b>${num(a.enplanements)}</b> 國內旅客人次（2025年7月至2026年6月）${ch}`);
    }
    if (a.cargo_lbs != null) lines.push(`貨運量 ${num(a.cargo_lbs)} 公噸`);
    lines.push(muted("基礎建設運輸研究經濟局（BITRE），只計國內定期航班。"));
    return lines.join("<br>");
  },
  fort(f, m) {
    const comp = m.data.military?.components?.find((c) => c.id === f.component);
    const name = comp?.name || FORT_KINDS[fortKind(f.component)]?.name || "國防場址";
    const tier = { major: "大型基地（所在行政區現役軍人居民 2,000 人以上）", base: "基地", site: "場址" }[f.tier] || "";
    const status = { act: "", semi: " · 半運作", care: " · 看管狀態" }[f.status] ?? "";
    const lines = [
      `<b>${esc(f.name)}</b> ${muted(esc(stZh(f.state)))}`,
      `${esc(name)}${f.joint ? " · 聯合基地" : ""} · ${esc(tier)}${esc(status)}`,
    ];
    if (f.area_km2 != null) lines.push(`邊界內 ${int(f.area_km2)} 平方公里`);
    lines.push(muted("基地由本站挑選，位置為概略點位。國防部沒有公布各基地的人數。"));
    return lines.join("<br>");
  },
  range(r, m) {
    const comp = m.data.military?.components?.find((c) => c.id === r.component);
    return [
      `<b>${esc(r.name)}</b> ${muted(esc(stZh(r.state)))}`,
      `管制區 · ${esc(comp?.name || "")} · ${int(r.area_km2)} 平方公里`,
      muted("面積依公開數字，形狀為示意。"),
    ].join("<br>");
  },
  wonder(x, m) {
    const k = WONDER_KINDS[x.kind]?.name || "奇觀";
    const rule = m.data.wonders?.rules?.find((r) => r.id === x.rule);
    const mt = x.metrics || {};
    const lines = [`<b>${esc(x.name)}</b> ${muted(esc(stZh(x.state)))}`];
    if (x.kind === "university") {
      lines.push(x.curated ? esc(k) : `${esc(k)} · 學生人數第 ${esc(x.rank)} 名`);
      if (mt.enrollment != null) lines.push(`${int(mt.enrollment)} 名學生（${esc(mt.enrollment_year)} 年）`);
    } else if (x.curated) {
      lines.push(`${esc(k)} · 人工挑選（精選，並非依資料排名）`);
      if (mt.designated) lines.push(`${esc(mt.designated)} 年登錄為世界遺產`);
    } else {
      lines.push(x.rule === "national_park" ? `國家公園 · 面積第 ${esc(x.rank)} 大` : "自然類世界遺產");
      if (mt.area_km2 != null) lines.push(`${int(mt.area_km2)} 平方公里`);
      if (mt.designated) lines.push(`${esc(mt.designated)} 年${x.rule === "national_park" ? "指定" : "登錄"}`);
      if (mt.area_km2 != null) lines.push(`${int(mt.area_km2)} 平方公里`);
    }
    if (rule?.text) lines.push(muted(esc(rule.text)));
    return lines.join("<br>");
  },
  route(rt, m) {
    const r = rt.route;
    const t = m.data.trade || {};
    const a = rt.a?.short || rt.a?.name || r.a, b = rt.b?.short || rt.b?.name || r.b;
    const modes = Object.entries(r.modes || {}).filter(([, v]) => v >= 0.05).sort((p, q) => q[1] - p[1])
      .map(([k, v]) => `${esc(MODE_STYLE[k]?.label || k)} ${Math.round(v * 100)}%`).join(" · ");
    const com = t.commodities?.[r.top_commodity];
    const lines = [
      `<b>${esc(a)} ⇄ ${esc(b)}</b> ${muted(`第 ${esc(r.rank)} 大國內航線`)}`,
      `<b>${num(r.tons_k * 1e3)} 人次</b>（2025年7月至2026年6月） · 約 ${int(r.dist_km)} 公里`,
    ];
    if (modes) lines.push(modes);
    if (com) lines.push(`最大宗商品：${esc(com)}`);
    lines.push(muted("兩個方向合計。連線為直線示意，不是實際航路。"));
    return lines.join("<br>");
  },
};
