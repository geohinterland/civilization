import { stZh } from "../format.js";
import { css } from "../color.js";
import { esc } from "../format.js";
import { isCapital } from "../world.js";
import { yieldGrid, amenities, industries, gdpRow, popLine, growthSpan, showPanel, hidePanel } from "./infoPanel.js";

/**
 * ctx: {w, nation, onClose, onPedia, onState(stateIndex)}
 */
export function openCityPanel(city, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const owner = city.cell != null ? w.raw.owner[city.cell] : -1;
  const col = css(w.stateColor[owner] || [190, 190, 190]);

  // The city's states as links to their state panels.
  const states = (city.states || [])
    .map((abbr) => ({ abbr, i: w.raw.states.findIndex((s) => s.abbr === abbr) }))
    .map(({ abbr, i }) => (i >= 0 && ctx.onState
      ? `<button class="chip" data-state="${i}" title="開啟${esc(w.raw.states[i].name)}">${esc(stZh(abbr))}</button>`
      : `<span class="chip">${esc(stZh(abbr))}</span>`))
    .join("");

  const growth = growthSpan(city, n);

  showPanel({
    kind: "city",
    stripe: col,
    title: city.name,
    titleHtml: `${isCapital(city) ? `<span class="cap" title="${city.id === "11140" ? "首都（首爾市政府所在地）" : "市道政府所在地"}">★</span> ` : ""}${esc(city.name)}`,
    sub: `${esc(city.full || "")}${states ? `<div class="chips">${states}</div>` : ""}`,
    headExtra: popLine(city, growth),
    sections: [
      { title: "產出", html: `<div class="yield-grid">${yieldGrid(nation, city.yields)}</div>` },
      { title: "生活與住宅", html: amenities(city, n) + gdpRow(city) },
      { title: "主要產業 · 人們在這裡做什麼", html: industries(city, nation) },
    ],
    foot: `資料來源：行政安全部戶籍人口（2026年11月），國民年金公團投保人數與薪資（2026年11月），國土交通部公告房價（2026年），地方時代委員會彙整的 GDP（2022年）、老屋比例（2023年）與參與率（2024年）。產業依公司所在地計算，農業為登記農家。綠色 ×N＝該產業占比為全國占比的 N 倍。`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => ctx.onState(+b.dataset.state)));
    },
  });
}

export const closeCityPanel = hidePanel;
