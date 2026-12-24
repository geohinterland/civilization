// Hover tooltips for the map-art layers (HTML strings; every data value is escaped). Each says where the number comes
// from and the caveat that matters for it (curated landmarks are an editorial pick).
import { esc, compact, int, pct, stZh } from "../../format.js";
import { WONDER_KINDS } from "../../render/art/sites.js";

const muted = (s) => `<span class="muted">${s}</span>`;
const num = (n, d = 1) => (n == null || !Number.isFinite(n) ? "–" : compact(n));
const sign = (x) => (x > 0 ? "+" : x < 0 ? "−" : "±");


const HUB_NAME = { L: "年旅客 1,000 萬人次以上", M: "年旅客 200 萬人次以上", S: "年旅客 20 萬人次以上", N: "年旅客未達 20 萬人次" };
const PORT_TYPE = { coastal: "國際商港" };

export const tips = {
  port(p, m) {
    const yr = p.year ?? "";
    const lines = [
      `<b>${esc(p.name)}</b> ${muted(`${esc(PORT_TYPE[p.type] || "港口")} · ${esc(stZh(p.state))}`)}`,
      `噸數第 ${esc(p.rank)} 名 · <b>${num(p.tons)}</b> 計費噸（${esc(yr)} 年）`,
    ];
    if (p.imports != null || p.exports != null) lines.push(`進港貨物 ${num(p.imports)} 噸 · 出港貨物 ${num(p.exports)} 噸`);
    lines.push(muted("交通部航港局。裝卸量以計費噸計算，包含貨櫃換算，因此大於進出港貨物的重量。"));
    return lines.join("<br>");
  },
  airport(a) {
    const lines = [`<b>${esc(a.id)} · ${esc(a.name)}</b> ${muted(esc([stZh(a.state), a.city].filter(Boolean).join(" ")))}`];
    lines.push(a.hub ? esc(HUB_NAME[a.hub] || a.hub) : "機場");
    if (a.enplanements != null) {
      let ch = "";
      if (a.enplanements_prev > 0) {
        const r = a.enplanements / a.enplanements_prev - 1;
        ch = ` （較 ${a.year - 1} 年 ${sign(r)}${Math.abs(r * 100).toFixed(1)}%）`;
      }
      lines.push(`<b>${num(a.enplanements)}</b> 旅客人次（${esc(a.year)} 年）${ch}`);
    }
    if (a.cargo_lbs != null) lines.push(`貨運量 ${num(a.cargo_lbs)} 公噸`);
    lines.push(muted("交通部民用航空局，旅客人次含過境與轉機。"));
    return lines.join("<br>");
  },
  wonder(x, m) {
    const k = WONDER_KINDS[x.kind]?.name || "奇觀";
    const rule = m.data.wonders?.rules?.find((r) => r.id === x.rule);
    const mt = x.metrics || {};
    const lines = [`<b>${esc(x.name)}</b> ${muted(esc(stZh(x.state)))}`];
    if (x.kind === "university") {
      lines.push(`${esc(k)} · 學生人數第 ${esc(x.rank)} 名`);
      if (mt.enrollment != null) lines.push(`${int(mt.enrollment)} 名學生（${esc(mt.enrollment_year - 1911)}學年度）`);
    } else if (x.curated) {
      lines.push(`${esc(k)} · 人工挑選（精選，並非依資料排名）`);
      if (mt.designated) lines.push(`${esc(mt.designated)}${mt.unit_type === "國定古蹟" ? " 年指定為國定古蹟" : " 年啟用"}`);
    } else {
      lines.push(x.rule === "national_park" ? `${esc(mt.unit_type || k)} · 陸域面積第 ${esc(x.rank)} 大` : `${esc(k)}${mt.unit_type && mt.unit_type !== k ? ` · ${esc(mt.unit_type)}` : ""}`);
      if (mt.designated) lines.push(`${esc(mt.designated)} 年成立`);
      if (mt.area_km2 != null) lines.push(`${int(mt.area_km2)} 平方公里`);
    }
    if (rule?.text) lines.push(muted(esc(rule.text)));
    return lines.join("<br>");
  },
};
