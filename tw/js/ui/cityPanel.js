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
    titleHtml: `${isCapital(city) ? `<span class="cap" title="首都">★</span> ` : ""}${esc(city.name)}`,
    sub: `${esc(city.full || "")}${states ? `<div class="chips">${states}</div>` : ""}`,
    headExtra: popLine(city, growth),
    sections: [
      { title: "產出", html: `<div class="yield-grid">${yieldGrid(nation, city.yields)}</div>` },
      { title: "生活與住宅", html: amenities(city, n) + gdpRow(city) },
      { title: "主要產業 · 人們在這裡做什麼", html: industries(city, nation) },
    ],
    foot: `資料來源：內政部戶籍人口（115年11月）與實價登錄（114年第4季至115年第3季，成交不到 5 件者留白）、財政部所得統計（112年度）、主計總處普查（109、110年）。鄉鎮市區的行業別人數為本站推估；失業率為所屬縣市的數字。綠色 ×N＝該產業占比為全臺占比的 N 倍。`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => ctx.onState(+b.dataset.state)));
    },
  });
}

export const closeCityPanel = hidePanel;
