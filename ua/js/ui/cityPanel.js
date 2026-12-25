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
    titleHtml: `${isCapital(city) ? `<span class="cap" title="${city.id === "UA8000" ? "首都" : "州首府"}">★</span> ` : ""}${esc(city.name)}`,
    sub: `${esc(city.full || "")}${states ? `<div class="chips">${states}</div>` : ""}`,
    headExtra: popLine(city, growth),
    sections: [
      { title: "產出", html: `<div class="yield-grid">${yieldGrid(nation, city.yields)}</div>` },
      { title: "生活與住宅", html: amenities(city, n) + gdpRow(city) },
      { title: "主要產業 · 人們在這裡做什麼", html: industries(city, nation) },
    ],
    foot: `資料來源：國家統計局人口（2022年1月）；月薪（2025年）、房租（2026年11月）與失業率（2021年）為所屬州的數字；房價（2026年11月）只有州首府。GDP 與行業（2021年）由州的官方數字分攤，屬推估值。綠色 ×N＝該產業占比為全國占比的 N 倍。`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => ctx.onState(+b.dataset.state)));
    },
  });
}

export const closeCityPanel = hidePanel;
