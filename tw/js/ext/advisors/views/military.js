// Veterans advisor ("General"). The U.S. original covers bases, troops and defence spending; Taiwan publishes none of
// those by place, so this view shows only where veterans live and says plainly what is missing.
import { esc, fin, el as mk } from "../core/util.js";
import { int, pct } from "../core/fmt.js";
import { barList } from "../core/charts.js";
import { section, tiles, mapPicker, sourcesHtml } from "../core/view.js";
import { rowsHighlight } from "../core/data.js";

const COLOR = "#8796ab";
// Two service offices each cover a pair of neighbouring counties, so the pair shares one figure.
const SHARED = { HSZ: "與新竹縣合計", HSQ: "與新竹市合計", CYI: "與嘉義縣合計", CYQ: "與嘉義市合計" };

export async function mount(ctx) {
  const { data, el, link } = ctx;
  const { states } = data.levels;
  const rows = states.rows.filter((r) => fin(r.v.veterans_pct)).sort((a, b) => b.v.veterans_pct - a.v.veterans_pct);
  const count = (r) => data.app.data.states?.[r.ref]?.extra?.veterans ?? null;
  // Shared offices report one figure for two counties: count it once.
  const total = rows.filter((r) => r.key !== "HSQ" && r.key !== "CYQ").reduce((a, r) => a + (count(r) || 0), 0);
  const top = rows[0], low = rows[rows.length - 1];
  el.insertAdjacentHTML("beforeend", tiles([
    { label: "榮民人數", value: int(total), sub: "113年底，不含連江縣" },
    { label: "占比最高", value: top ? pct(top.v.veterans_pct) : "–", sub: top?.name || "" },
    { label: "占比最低", value: low ? pct(low.v.veterans_pct) : "–", sub: low?.name || "" },
  ]) + `<p class="adv-callout">軍事基地清單、各縣市兵力與分區國防支出，臺灣都沒有公開資料。美國版的基地、訓練場、駐軍城與國防經費在此從缺，也不以推估值代替。</p>`);

  const mapRow = mk("div", "adv-sec adv-mapsec");
  el.appendChild(mapRow);
  const picker = mapPicker(ctx, mapRow, {
    value: "veterans",
    options: [{ value: "veterans", label: "榮民", lens: () => "veterans" }, { value: "elder", label: "高齡人口", lens: () => "elder" }, { value: "terrain", label: "地形", lens: () => null }],
  });

  const body = section(el, { title: "榮民住在哪裡", note: "榮民人數（依通訊地）占 18 歲以上人口的比例。將游標移到縣市上可在地圖上找到它，點擊可開啟該縣市。" });
  const bars = barList(body, {
    rank: true, ariaLabel: "各縣市榮民占比",
    rows: rows.map((r) => ({ key: r.key, label: r.name, sub: `${int(count(r))} 人${SHARED[r.key] ? `（${SHARED[r.key]}）` : ""}`, value: r.v.veterans_pct, text: pct(r.v.veterans_pct), color: COLOR })),
    onHover: (x) => link.hover(x ? rowsHighlight(states, [states.byKey.get(x.key)], { dim: true }) : null),
    onClick: (x) => { picker.set("veterans"); states.focus(states.byKey.get(x.key)); },
  });
  const missing = states.rows.filter((r) => !fin(r.v.veterans_pct)).map((r) => r.name);
  if (missing.length) body.insertAdjacentHTML("beforeend", `<p class="adv-note">未單獨公布：${esc(missing.join("、"))}。</p>`);

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["vac_annual", "ris_age"], [
    "榮民是指依法取得榮譽國民身分的退除役官兵，不包含所有服過兵役的人，因此與美國版的退伍軍人（veterans）定義不同，不可互相比較。",
    "人數依各榮民服務處轄區統計。新竹縣市、嘉義縣市各共用一個服務處，以合計人數計算占比。",
  ]));
  return {
    onMapHover(h) {
      const o = h.cell >= 0 ? data.app.w.raw.owner[h.cell] : -1;
      bars.setHot(o >= 0 ? states.rows[o]?.key ?? null : null);
    },
  };
}
