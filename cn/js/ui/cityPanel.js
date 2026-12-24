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
    kind: "city", kindLabel: city.kind,
    stripe: col,
    title: city.name,
    titleHtml: `${isCapital(city) ? `<span class="cap" title="首都">★</span> ` : ""}${esc(city.name)}`,
    sub: `${esc(city.full || "")}${states ? `<div class="chips">${states}</div>` : ""}`,
    headExtra: popLine(city, growth),
    sections: [
      { title: "產出", html: `<div class="yield-grid">${yieldGrid(nation, city.yields)}</div>` },
      { title: "生活與住宅", html: amenities(city, n) + gdpRow(city) },
      { title: "主要產業 · 人們從事什麼工作", html: industries(city, nation) },
    ],
    foot: `資料來源：國家統計局 2020 年人口普查、各地統計公報（2024 年 GDP 與人均可支配所得）。各產業就業人數由普查長表推估，依居住地計算。人均可支配所得只有 219 個地級單位有公開整理值，其餘留白。綠色 ×N＝該產業就業占比為全國占比的 N 倍。`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => ctx.onState(+b.dataset.state)));
    },
  });
}

export const closeCityPanel = hidePanel;
