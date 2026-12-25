// The Almanac: what every number means and exactly where it comes from.
import { resolveTables } from "../terrain.js";
import { esc } from "../format.js";
import { parseHex, luminance } from "../color.js";
import { icon, glyph } from "./icon.js";

const COVER_ICON = { forest_deciduous: "l-forest", forest_evergreen: "l-forest", forest_mixed: "l-forest", cropland: "l-farmland", pasture: "l-farmland", urban: "l-developed" };
// Glyph colour that reads on a resource medallion (dark on light faces such as nuclear yellow or silver).
const inkOn = (hex) => {
  try { return /^#[0-9a-f]{6}$/i.test(hex || "") && luminance(parseHex(hex)) > 0.4 ? "#1c1710" : "#f8f0d8"; } catch { return "#f8f0d8"; }
};
// What the U.S. original has and this map cannot: said plainly, with what stands in for it.
const MISSING = [
 [
  "較新的薪資",
  "有登記受僱者的各縣薪資只公布到2023年11月。之後披索大幅貶值、物價上漲數倍，因此只適合比較各地高低。"
 ],
 [
  "非正式就業與自營者的收入",
  "薪資只計有登記的受僱者，約占就業者的一半。沒有各縣的全部所得資料。"
 ],
 [
  "多數縣的貧窮率",
  "官方只調查 31 個都會區，涵蓋約六成人口。本站標在各都會區的主要縣，其他縣標示為灰色；同一都會區各縣數值相同。"
 ],
 [
  "各省與各縣的 GDP",
  "官方只公布全國。本站依聯合國拉美經委會估計的各省行業比重推估到省，再依就業居民與薪資分到縣。這是本圖最粗略的數字。"
 ],
 [
  "就業者的行業",
  "2022年普查約有 23% 的就業者行業不明，本站依當地已知行業的比例分攤。行業依居住地計算，不是工作地。"
 ],
 [
  "房價與房租",
  "沒有涵蓋各縣的官方統計，民間網站只涵蓋首都圈與少數大城市，因此沒有這兩個圖層。改看自有住宅、租屋家戶與公寓比例。"
 ],
 [
  "通勤方式與在家工作",
  "2022年普查沒有公布各縣的通勤資料。市民畫面改放工作身分：受僱、自營、家事勞工、雇主與無酬家屬。"
 ],
 [
  "各縣的商品出口",
  "官方只公布到省，同一省各縣數值相同。"
 ],
 [
  "宗教",
  "普查不詢問宗教。只有全國調查，放在文化顧問。"
 ],
 [
  "原住民族的語言人數",
  "普查有詢問，但本次沒有整理到各縣，因此只列原住民人口比例。"
 ],
 [
  "犯罪的登記落差",
  "凶殺與搶劫取自警方登記，報案意願與各省登記方式不同。少數縣沒有搶劫資料，標示為灰色。"
 ],
 [
  "投票率",
  "採用2025年10月國會選舉的初步計票，與最終計票略有差異。"
 ],
 [
  "空氣品質",
  "沒有涵蓋各縣的公開監測資料，圖層從缺。天然災害只有洪水風險，為模型估計，沒有考慮堤防。"
 ],
 [
  "港口噸數",
  "沒有統一的全國港口統計。本站採用各港務機構與媒體公布的2025年數字，定義不完全相同；布宜諾斯艾利斯港等 8 座找不到可比較的噸數。"
 ],
 [
  "機場貨運量",
  "國家民航局的公開航班紀錄沒有貨物噸數。"
 ],
 [
  "個別電廠",
  "只標主要電廠與本站挑選的風場、太陽能電站，不是完整清單，容量也可能已經調整。"
 ],
 [
  "鋰、銅與金的產量",
  "沒有各礦場的公開產量整理，因此只標位置。"
 ],
 [
  "各縣的牛隻與油氣產量",
  "本次只整理到省。省的牛隻數字部分由媒體報導的增減比例推算。"
 ],
 [
  "各軍事基地的人數與退伍軍人",
  "只列全國兵力。據點由本站挑選，位置為概略點位，並非完整清單。"
 ],
 [
  "省際貨運流向",
  "沒有可直接取得的整理資料。改用國內航線的旅客人次（2025年）。"
 ],
 [
  "鐵路的營運狀況",
  "開放街圖沒有完整標示哪些路線仍在營運。圖上的鐵路多數只有貨運，部分可能已停駛。"
 ],
 [
  "國家公園與博物館的入場人數",
  "沒有可以逐一比較的公開數字。公園改依面積排序。"
 ],
 [
  "福克蘭群島（馬爾維納斯群島）與南極",
  "福克蘭群島只畫出位置，沒有資料，也不歸入任何一方。南喬治亞、南桑威奇群島與南極在地圖範圍以外。"
 ]
];
const CATEGORY = { energy: "能源", mineral: "礦產", agri: "農業" };

export function initPedia(data) {
  const modal = document.getElementById("pedia");
  const card = modal.querySelector(".modal-card");
  const nav = document.getElementById("pedia-nav");
  const body = document.getElementById("pedia-body");
  const srcName = (id) => data.sources?.find((s) => s.id === id)?.title || id || "";
  let restoreFocus = null;

  const h2 = (ic, fb, text) => `<h2>${icon(ic, fb, { size: 24 })}<span>${esc(text)}</span></h2>`;

  const pages = {
    "關於這張地圖": () => `
      ${h2("pedia", "📖", "關於這張地圖")}
      <p>這是真實的阿根廷，以策略遊戲的方式呈現。每個地塊、縣與數字都來自公開資料，列於<i>資料來源</i>。政府沒有公布的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>製作方式</h4>
      <p>以中央經線西經 64 度的橫麥卡托投影切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 8.5 公里、面積約 63 平方公里。每個六角格歸給格內土地占比最大的縣。</p>
      <p>地圖的單位是<b>縣</b>，也就是各省的 departamento，在布宜諾斯艾利斯省稱為 partido（市鎮）。全國共 511 個，加上首都布宜諾斯艾利斯市，合計 512 個。首都市區內的 15 個行政區（comuna）太小，合併成一個單位。大約一半的縣以人名、日期或聖人命名，不同省常有同名的縣，例如「聖馬丁」與「七月九日」，請看面板上的省名分辨。中文名稱為本站翻譯；少數縣直接用主要城市的名稱，例如「羅薩里奧」。</p>
      <p><b>福克蘭群島（馬爾維納斯群島）</b>：由英國治理，阿根廷主張主權，1982年曾爆發戰爭。本圖畫出島嶼的位置，但不歸入任何一方，也沒有資料。南喬治亞與南桑威奇群島情形相同，位置在地圖範圍以外。</p>
      <p><b>南極</b>：阿根廷主張西經 25 至 74 度之間的扇形區域，與英國及智利的主張重疊。依《南極條約》，各國的領土主張都已凍結。本圖沒有畫出南極，也不計入普查時住在南極的 81 人。</p>
      <p>首都圈與部分省會的縣面積很小，為了讓每個縣都看得到、點得到，會比實際略大。面積與密度仍用官方數字計算。</p>
      <p>縣界：聯合國人道事務協調廳（OCHA）共用地理資料庫，原始資料來自阿根廷國家地理院（IGN）。統計資料：INDEC，2022年全國人口、家戶與住宅普查。資料經本站加總、對齊六角格並簡化。道路與鐵路：© 開放街圖貢獻者。</p>
      <p><b>河流</b>取自 Natural Earth，共 ${data.world.rivers.length} 段主要河流。</p>
      <p>地圖上每個縣都有一座城市，標示在主要城市所在的六角格。數字涵蓋整個縣。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的縣 · 點擊面板上的省標籤開啟省 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是住在當地的就業者人數（2022年人口普查，依居住地），<b>金幣是國內生產毛額</b>（2024年，披索）。官方只公布全國的 GDP，本站先依聯合國拉美經委會估計的各省行業比重分到省，再依就業居民與正式薪資分到縣，因此省與縣的數字都是推估值。2024年平均匯率約為 1 美元兌 915 披索。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（國內生產毛額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>月薪是有登記的正式受僱者稅前月薪中位數（2023年11月）。當月之後披索大幅貶值、物價上漲數倍，因此只適合比較各地高低。貧窮率是2026年上半年的官方數字，只涵蓋 31 個都會區。沒有健康保險的居民仍可免費使用公立醫院。</p>`,
    省: () => `
      ${h2("terrain", "🗺️", "省")}
      <p>點擊縣面板上的省標籤，或直接搜尋省名稱，即可開啟省面板。阿根廷是聯邦國家，有 23 個省與自治的首都布宜諾斯艾利斯市。各省有自己的憲法、省長與議會，天然資源也歸各省所有。首都不屬於布宜諾斯艾利斯省，該省的省會是拉普拉塔。</p>
      <p>有趣的是，北部有一個<b>福爾摩沙省</b>，名稱來自西班牙文的「美麗」，而且位置接近臺灣在地球另一端的對蹠點。</p>
      <p><b>排名</b>（「24 個中第 3 名」）比較 23 個省與布宜諾斯艾利斯市，1 為最大。</p>`,
    地形: () => {
      const t = data.w?.tables || resolveTables(data.world.tables);
      const hasCover = Array.isArray(data.world.cover);
      const row = (x) => `<tr><td class="nm">${x.color ? `<span class="swatch" style="background:${esc(x.color)}"></span>` : ""}${
        COVER_ICON[x.key] ? icon(COVER_ICON[x.key], "", { size: 15 }) + " " : ""}<b>${esc(x.name)}</b></td><td>${esc(x.rule || "")}</td></tr>`;
      return `
      ${h2("terrain", "🗺️", "地形")}
      <p>每個六角格取其內部海拔取樣（Terrain Tiles）的平均值。地勢依這些取樣的平均海拔與崎嶇度（標準差）判定，陰影則依與相鄰六角格的海拔差計算，光線來自西北方。</p>
      <h4>${icon("l-forest", "🌲", { size: 16 })} 土地覆蓋</h4>
      ${hasCover
        ? `<p>每個六角格的底色為其主要土地覆蓋類別，即格內陸地取樣中最多的一類。小圖案則呈現組成：樹木多寡隨森林占比變化，田地、蘆葦、灌木與草叢分別代表農地、濕地、灌木叢與草地。</p>
           <table>${t.cover.filter((x) => x.id > 0).map(row).join("")}</table>`
        : `<p class="muted">此資料版本尚無土地覆蓋圖層，陸地依海拔著色。</p>`}
      <h4>地勢</h4>
      <table>${t.relief.map(row).join("")}</table>
      <h4>${icon("r-hydro", "💧", { size: 16 })} 水域</h4>
      <table>${t.water.filter((x) => x.id > 0).map(row).join("")}</table>
      `;
    },
    圖層: () => `
      ${h2("layers", "▤", "圖層")}
      <p>圖層依單一指標為地圖重新著色。多數圖層以縣為單位，只有土地覆蓋是逐格計算。中灰色代表沒有資料。</p>
      <p>圖例顯示每個數值範圍有多少六角格。將游標移上去或拖曳，地圖上便只顯示該範圍。</p>
      ${(data.lenses.groups || [{ id: null, name: "" }]).map((g) => {
        const ls = data.lenses.lenses.filter((l) => !g.id || l.group === g.id);
        if (!ls.length) return "";
        return `${g.name ? `<h3 class="grp">${icon(`g-${g.id}`, "", { size: 16 })} ${esc(g.name)}</h3>` : ""}${ls.map((l) => `
          <div class="lens-entry"><div class="le-ic">${glyph(l, 26)}</div><div>
          <h4>${esc(l.name)}</h4><p>${esc(l.description)}<br> <i class="le-ramp" style="background:linear-gradient(90deg, ${(l.ramp || []).map(esc).join(",")})"></i> <span class="muted">刻度：${esc({ log: "對數", linear: "線性", categorical: "分類", category: "分類", quantile: "分位數" }[l.scale] || l.scale)}，${l.domain[0].toLocaleString()}–${l.domain[1].toLocaleString()} ${esc(l.unit)}${
            l.higher_is === "good" ? " · 越高越好" : l.higher_is === "bad" ? " · 越高越差" : ""}${l.source ? " · " + esc(srcName(l.source)) : ""}</span></p></div></div>`).join("")}`;
      }).join("")}`,
    資源: () => {
      const r = data.resources;
      if (!r?.types?.length) return `${h2("resources", "⛏️", "資源")}<p class="muted">此資料版本沒有資源圖層。</p>`;
      const count = new Map();
      for (const it of r.items || []) count.set(it.type, (count.get(it.type) || 0) + 1);
      const cats = [...new Set(r.types.map((t) => t.category || "other"))];
      return `
      ${h2("resources", "⛏️", "資源")}
      <p>資源標示出主要電廠、各省油氣產量、鋰鹽湖與礦場，以及大豆、玉米、小麥、瑪黛茶與葡萄園等農產最多的縣。油氣與牛隻的圖示代表整個省。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
      ${cats.map((c) => `<h4>${esc(CATEGORY[c] || c)}</h4><table class="res-table">
        <tr><th></th><th>類型</th><th>收錄標準</th><th>場址</th></tr>
        ${r.types.filter((t) => (t.category || "other") === c).map((t) => `<tr>
          <td class="ic"><span class="res-ic" style="background:${esc(t.color || "#24384f")};color:${inkOn(t.color)}">${glyph(t, 20)}</span></td>
          <td class="nm"><b>${esc(t.name)}</b>${t.unit ? `<br><span class="muted">單位：${esc(t.unit)}</span>` : ""}</td>
          <td>${esc(t.description || "")}<br><span class="muted">來源：${esc(srcName(t.source))}</span></td>
          <td class="num">${count.get(t.id) || 0}</td></tr>`).join("")}</table>`).join("")}`;
    },
    資料來源: () => `
      ${h2("pedia", "📖", "資料來源")}
      ${data.sources.map((s) => `
        <h4>${esc(s.title)}</h4>
        <p>${esc(s.description)}<br> <span class="muted">${esc(s.publisher)} · ${esc(s.license)}${s.vintage ? " · " + esc(s.vintage) : ""} · <a href="${esc(s.homepage)}" target="_blank" rel="noopener">官方網站</a></span></p>
        <table>${(s.files || []).map((f) => `<tr><td><code>${esc(f.url)}</code></td><td class="muted" style="white-space:nowrap">${esc((f.retrieved || "").slice(0, 10))}</td></tr>`).join("")}</table>`).join("")}`,
    缺少的資料: () => `
      ${h2("pedia", "📖", "缺少的資料")}
      <p>這張地圖仿照美國版製作。以下是美國版有、但阿根廷沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
      <table>${MISSING.map(([a, b]) => `<tr><td class="nm"><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join("")}</table>`,
  };

  const show = (name) => {
    if (!pages[name]) name = "關於這張地圖";
    body.innerHTML = pages[name]();
    body.scrollTop = 0;
    nav.querySelectorAll("button").forEach((b) => {
      const on = b.dataset.page === name;
      b.classList.toggle("active", on);
      b.setAttribute("aria-current", on ? "page" : "false");
    });
  };
  nav.innerHTML = `<div class="hd">年鑑</div>` + Object.keys(pages).map((p) => `<button data-page="${esc(p)}">${esc(p)}</button>`).join("");
  nav.onclick = (e) => {
    const b = e.target.closest("button[data-page]");
    if (b) show(b.dataset.page);
  };
  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    if (restoreFocus && document.contains(restoreFocus)) restoreFocus.focus();
    restoreFocus = null;
  };
  modal.onclick = (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) close();
  };
  // Keep Tab inside the dialog.
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = [...card.querySelectorAll("button, a[href], [tabindex]:not([tabindex='-1'])")].filter((x) => x.offsetParent);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  return {
    open(page = "關於這張地圖") {
      if (modal.hidden) restoreFocus = document.activeElement;
      show(page);
      modal.hidden = false;
      (nav.querySelector("button.active") || card.querySelector("[data-close]"))?.focus();
    },
    close,
    get isOpen() {
      return !modal.hidden;
    },
  };
}
