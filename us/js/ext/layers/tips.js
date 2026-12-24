// Hover tooltips for the map-art layers (HTML strings; every data value is escaped). Each says where the number comes
// from and the caveat that matters for it (FAF values are model estimates; bases have no published headcount; the
// trade arc is a drawing aid; curated landmarks are an editorial pick).
import { esc, compact, int, pct, stZh } from "../../format.js";
import { FORT_KINDS, fortKind, WONDER_KINDS } from "../../render/art/sites.js";
import { MODE_STYLE } from "../../render/art/improvements.js";

const muted = (s) => `<span class="muted">${s}</span>`;
const num = (n, d = 1) => (n == null || !Number.isFinite(n) ? "–" : compact(n));
const sign = (x) => (x > 0 ? "+" : x < 0 ? "−" : "±");

function usd(n) {
  if (n == null || !Number.isFinite(n)) return "–";
  const a = Math.abs(n);
  if (a >= 1e12) return `${(n / 1e12).toFixed(2)} 兆美元`;
  if (a >= 1e8) return `${+(n / 1e8).toFixed(a >= 1e10 ? 0 : a >= 1e9 ? 1 : 2)} 億美元`;
  if (a >= 1e4) return `${+(n / 1e4).toFixed(a >= 1e6 ? 0 : 1)} 萬美元`;
  return `${int(n)} 美元`;
}

const HUB_NAME = { L: "大型樞紐", M: "中型樞紐", S: "小型樞紐", N: "非樞紐主要機場" };
const PORT_TYPE = { coastal: "沿海港口", great_lakes: "五大湖港口", inland: "內河港口" };

export const tips = {
  port(p, m) {
    const yr = p.year ?? "";
    const lines = [
      `<b>${esc(p.name)}</b> ${muted(`${esc(PORT_TYPE[p.type] || "港口")} · ${esc(stZh(p.state))}`)}`,
      `噸數第 ${esc(p.rank)} 名 · <b>${num(p.tons)}</b> 短噸（${esc(yr)} 年）`,
    ];
    if (p.foreign != null || p.domestic != null) lines.push(`對外 ${num(p.foreign)} · 國內 ${num(p.domestic)}`);
    if (p.imports != null || p.exports != null) lines.push(`進口 ${num(p.imports)} · 出口 ${num(p.exports)}`);
    lines.push(muted("USACE 主要港口，標示於港區中心（狹長的河港僅為近似位置）。"));
    return lines.join("<br>");
  },
  airport(a) {
    const lines = [`<b>${esc(a.id)} · ${esc(a.name)}</b> ${muted(esc([stZh(a.state), a.city].filter(Boolean).join(" ")))}`];
    lines.push(a.hub ? esc(HUB_NAME[a.hub] || a.hub) : "全貨運機場（非主要客運機場）");
    if (a.enplanements != null) {
      let ch = "";
      if (a.enplanements_prev > 0) {
        const r = a.enplanements / a.enplanements_prev - 1;
        ch = ` （較 ${a.year - 1} 年 ${sign(r)}${Math.abs(r * 100).toFixed(1)}%）`;
      }
      lines.push(`<b>${num(a.enplanements)}</b> 登機人次（${esc(a.year)} 年）${ch}`);
    }
    if (a.cargo_lbs != null) lines.push(`全貨機降落重量 ${num(a.cargo_lbs)} 磅`);
    lines.push(muted("FAA 曆年登機人次與全貨運資料。"));
    return lines.join("<br>");
  },
  fort(f, m) {
    const comp = m.data.military?.components?.find((c) => c.id === f.component);
    const name = comp?.name || FORT_KINDS[fortKind(f.component)]?.name || "國防場址";
    const tier = { major: "大型設施", base: "基地", site: "場址" }[f.tier] || "";
    const status = { act: "", semi: " · 半運作", care: " · 看管狀態" }[f.status] ?? "";
    const lines = [
      `<b>${esc(f.name)}</b> ${muted(esc(stZh(f.state)))}`,
      `${esc(name)}${f.joint ? " · 聯合基地" : ""} · ${esc(tier)}${esc(status)}`,
    ];
    if (f.area_km2 != null) lines.push(`邊界內 ${int(f.area_km2)} 平方公里`);
    lines.push(muted("國防部 MIRTA。依邊界面積決定大小：各基地人數並未公布。"));
    return lines.join("<br>");
  },
  range(r, m) {
    const comp = m.data.military?.components?.find((c) => c.id === r.component);
    return [
      `<b>${esc(r.name)}</b> ${muted(esc(stZh(r.state)))}`,
      `管制區 · ${esc(comp?.name || "")} · ${int(r.area_km2)} 平方公里`,
      muted("國防部 30 個最大邊界範圍之一（MIRTA），畫在其涵蓋的六角格上。"),
    ].join("<br>");
  },
  wonder(x, m) {
    const k = WONDER_KINDS[x.kind]?.name || "奇觀";
    const rule = m.data.wonders?.rules?.find((r) => r.id === x.rule);
    const mt = x.metrics || {};
    const lines = [`<b>${esc(x.name)}</b> ${muted(esc(stZh(x.state)))}`];
    if (x.kind === "university") {
      lines.push(`${esc(k)} · 研究經費第 ${esc(x.rank)} 名`);
      if (mt.rd_usd != null) lines.push(`研發經費 ${usd(mt.rd_usd)}（${esc(mt.year)} 會計年度）${mt.federal_usd != null ? `，其中聯邦占 ${pct(mt.federal_usd / mt.rd_usd, 0)}` : ""}`);
      if (mt.enrollment != null) lines.push(`${int(mt.enrollment)} 名學生（12 個月人數，${esc(mt.enrollment_year)}）`);
    } else if (x.curated) {
      lines.push(`${esc(k)} · 人工挑選（精選，並非依資料排名）`);
      if (mt.visits != null) lines.push(`${num(mt.visits)} 遊憩人次（${esc(mt.year)} 年）`);
      if (mt.designated) lines.push(`${esc(mt.designated)} 年列為國家歷史地標`);
    } else {
      lines.push(`${esc(k)} · 遊客數第 ${esc(x.rank)} 名${mt.unit_type ? ` （於${esc(mt.unit_type === "國家公園" ? "國家公園" : "其他國家公園系統單位")}中）` : ""}`);
      if (mt.visits != null) lines.push(`<b>${num(mt.visits)}</b> 遊憩人次（${esc(mt.year)} 年）${mt.visits_of ? ` ${muted(`（${esc(mt.visits_of)}）`)}` : ""}`);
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
      `<b>${esc(a)} ⇄ ${esc(b)}</b> ${muted(`第 ${esc(r.rank)} 大貿易路線`)}`,
      `<b>每年貨運 ${usd(r.value_musd * 1e6)}</b>，${num(r.tons_k * 1e3)} 短噸（FAF ${esc(t.year ?? "")} 年估計）`,
    ];
    if (modes) lines.push(modes);
    if (com) lines.push(`最大宗商品：${esc(com)}`);
    lines.push(muted("雙向合計。以弧線連接各分區的最大城市：FAF 只記錄貨物的起點與終點，不記錄路徑。"));
    return lines.join("<br>");
  },
};
