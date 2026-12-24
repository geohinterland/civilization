import { stList } from "../format.js";
import { css } from "../color.js";
import { compact, esc, popShort } from "../format.js";
import { isCapital } from "../world.js";
import { yieldGrid, amenities, industries, gdpRow, popLine, growthSpan, showPanel } from "./infoPanel.js";

// Migration between provinces (2020 census, 10,000 people): people registered elsewhere, and people registered here who live elsewhere.
function migrationRows(st) {
  const e = st.extra;
  const row = (label, v, cls = "") => `<div class="stat-row"><span class="sl">${esc(label)}</span><span><b class="${cls}">${v}</b></span></div>`;
  const wan = (x) => compact(x * 1e4) + "人";
  const net = e.net_migration;
  return row("外省戶籍、住在這裡", wan(e.inflow)) + row("戶籍在這裡、住在外省", wan(e.outflow)) + row("淨流入", (net >= 0 ? "+" : "−") + wan(Math.abs(net)), net >= 0 ? "good" : "bad");
}

/**
 * Opens the panel for state `idx` (index into world.json states / states.json).
 * ctx: {w, nation, states (states.json or null), cities, onClose, onPedia, onCity(city)}
 */
export function openStatePanel(idx, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const geo = w.raw.states[idx] || {};
  // states.json is in the same order as world.json states; fall back to matching by fips.
  let st = ctx.states?.[idx];
  if (st && geo.fips && st.fips && st.fips !== geo.fips) st = ctx.states.find((s) => s.fips === geo.fips);
  st = st || { ...geo };
  const name = st.name || geo.name || "省";
  const abbr = st.abbr || geo.abbr || "";
  const count = ctx.states?.length || w.raw.states.length;

  const cities = (ctx.cities || []).filter((c) => (c.states || []).includes(abbr)).slice(0, 8);
  const cityRows = cities.length
    ? `<div class="city-list">${cities
        .map((c) => {
          const multi = (c.states || []).length > 1 ? `<span class="muted"> · ${esc(stList(c.states))}</span>` : "";
          return `<button class="city-row" data-city="${esc(c.id)}" title="${esc(c.full || c.name)}">
            <span class="cr-name">${isCapital(c) ? "★ " : ""}${esc(c.name)}${multi}</span>
            <span class="cr-pop">${popShort(c.population)}</span><span class="cr-go" aria-hidden="true">›</span></button>`;
        })
        .join("")}</div>`
    : `<p class="muted">沒有地級市資料。</p>`;

  const hasEcon = st.population != null || st.yields;
  showPanel({
    kind: "state", kindLabel: "省級行政區",
    stripe: css(w.stateColor[idx] || [190, 190, 190]),
    title: name,
    sub: `${st.extra?.units ? `${st.extra.units} 個地級單位 · ${st.extra.counties} 個縣級單位` : "特別行政區"}${geo.fips ? ` · 行政區劃代碼 ${esc(geo.fips)}` : ""}`,
    headExtra: hasEcon ? popLine(st, growthSpan(st, n)) : "",
    sections: [
      st.yields && { title: "產出 · 各省排名", html: `<div class="yield-grid">${yieldGrid(nation, st.yields, st.ranks, count)}</div>` },
      st.extra?.net_migration != null && { title: "人口流動", html: migrationRows(st) },
      hasEcon && { title: "生活與住宅", html: amenities(st, n) + gdpRow(st) },
      st.jobs && { title: "主要產業 · 人們從事什麼工作", html: industries(st, nation, 8) },
      { title: "人口最多的地級市", html: cityRows },
      !hasEcon && { title: "資料", html: `<p class="muted">此資料版本沒有各省統計（缺少 states.json）。</p>` },
    ],
    foot: `資料來源：國家統計局 2020 年人口普查、2024 年 GDP 與 2025 年人均可支配所得。各產業就業人數由普查長表推估，依居住地計算。排名以地圖上 ${count} 個省級行政區為範圍（1 為最大）。`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-city]").forEach((b) => {
        b.onclick = () => {
          const c = ctx.cities.find((x) => x.id === b.dataset.city);
          if (c) ctx.onCity(c);
        };
      });
    },
  });
}
