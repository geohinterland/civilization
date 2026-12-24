// Hover tooltips for the map-art layers (HTML strings; every data value is escaped). Each says where the number comes
// from and the caveat that matters for it (trade values are model estimates; the trade arc is a
// drawing aid; curated landmarks are an editorial pick).
import { esc, compact, int, stZh } from "../../format.js";
import { WONDER_KINDS } from "../../render/art/sites.js";

const muted = (s) => `<span class="muted">${s}</span>`;
const num = (n, d = 1) => (n == null || !Number.isFinite(n) ? "–" : compact(n));
const sign = (x) => (x > 0 ? "+" : x < 0 ? "−" : "±");

const yuan = (n) => (n == null || !Number.isFinite(n) ? "–" : `${compact(n)}元人民幣`);

const HUB_NAME = { L: "年旅客 3,000 萬人次以上", M: "年旅客 1,000 萬人次以上", S: "年旅客 200 萬人次以上", N: "年旅客未達 200 萬人次" };
const PORT_TYPE = { coastal: "沿海港口", inland: "內河港口" };

export const tips = {
  port(p, m) {
    const yr = p.year ?? "";
    const lines = [
      `<b>${esc(p.name)}</b> ${muted(`${esc(PORT_TYPE[p.type] || "港口")} · ${esc(stZh(p.state))}`)}`,
      `噸數第 ${esc(p.rank)} 名 · <b>${num(p.tons)}</b> 公噸（${esc(yr)} 年）`,
    ];
    if (p.foreign) lines.push(`其中外貿貨物 ${num(p.foreign)} 公噸`);
    if (p.containers) lines.push(`貨櫃 ${num(p.containers)} 標準箱（TEU）`);
    lines.push(muted("全年貨物吞吐量，標示於港區代表位置。"));
    return lines.join("<br>");
  },
  airport(a) {
    const lines = [`<b>${esc(a.name)}</b> ${muted(esc([stZh(a.state), a.city].filter(Boolean).join(" ")))}`];
    lines.push(a.hub ? esc(HUB_NAME[a.hub] || a.hub) : "機場");
    if (a.enplanements != null) {
      let ch = "";
      if (a.enplanements_prev > 0) {
        const r = a.enplanements / a.enplanements_prev - 1;
        ch = ` （較 ${a.year - 1} 年 ${sign(r)}${Math.abs(r * 100).toFixed(1)}%）`;
      }
      lines.push(`<b>${num(a.enplanements)}</b> 旅客人次（${esc(a.year)} 年）${ch}`);
    }
    if (a.cargo_lbs != null) lines.push(`貨郵吞吐量 ${num(a.cargo_lbs)} 公噸`);
    lines.push(muted("全年旅客吞吐量，出發與抵達都計入。"));
    return lines.join("<br>");
  },
  wonder(x, m) {
    const k = WONDER_KINDS[x.kind]?.name || "奇觀";
    const rule = m.data.wonders?.rules?.find((r) => r.id === x.rule);
    const mt = x.metrics || {};
    const lines = [`<b>${esc(x.name)}</b> ${muted(esc(stZh(x.state)))}`];
    if (x.kind === "university") {
      lines.push(`${esc(k)} · 九校聯盟（C9）`);
      if (mt.founded) lines.push(`${esc(mt.founded)} 年創校`);
    } else if (x.curated) {
      lines.push(`${esc(k)} · 人工挑選（精選，並非依資料排名）`);
      if (mt.designated) lines.push(`${esc(mt.designated)} 年啟用`);
    } else {
      lines.push(esc(mt.unit_type || k));
      if (mt.designated) lines.push(`${esc(mt.designated)} 年列入世界遺產名錄`);
      if (mt.area_km2 != null) lines.push(`${int(mt.area_km2)} 平方公里`);
    }
    if (rule?.text) lines.push(muted(esc(rule.text)));
    return lines.join("<br>");
  },
  route(rt, m) {
    const r = rt.route;
    const t = m.data.trade || {};
    const a = rt.a?.short || rt.a?.name || r.a, b = rt.b?.short || rt.b?.name || r.b;
    const com = t.commodities?.[r.top_commodity];
    const lines = [
      `<b>${esc(a)} ⇄ ${esc(b)}</b> ${muted(`第 ${esc(r.rank)} 大貿易路線`)}`,
      `<b>每年 ${yuan(r.value_musd * 1e6)}</b>（${esc(t.year ?? "")} 年投入產出表推估）`,
    ];
    if (com) lines.push(`最大宗商品：${esc(com)}`);
    lines.push(muted("雙向合計，含商品與服務。以弧線連接各省最大的城市，並非實際運輸路徑。"));
    return lines.join("<br>");
  },
};
