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
  "KOSIS（國家統計入口網站）的資料",
  "KOSIS 不接受程式自動下載，因此本站改用政府的公共資料入口網站（data.go.kr）。學歷、通勤方式、家戶組成、自有住宅與所得等只在 KOSIS 提供的統計，這一版沒有收錄。"
 ],
 [
  "居民所得",
  "沒有取得各市郡區的居民所得。改用當地受僱者的平均年薪，依公司所在地計算，不是居民的收入。國民年金的申報有上限（每月 659 萬韓元），因此首爾江南、蔚山等高薪地區會低估。"
 ],
 [
  "房屋成交價與租金",
  "沒有取得各地的成交價、全稅（전세）與月租。改用課稅用的公告價格，低於市價，近年約為七成。"
 ],
 [
  "失業率",
  "官方的失業率在人口較少的郡並不公布。改用經濟活動參與率。"
 ],
 [
  "貧窮率",
  "沒有各市郡區的貧窮率。改用領取國民基礎生活保障的居民比例，反映的是政府補助的涵蓋範圍。"
 ],
 [
  "公務員、教師、軍人與自營業者",
  "國民年金的事業單位資料不含這些人（公務員、教師與軍人有各自的年金），因此世宗、雞龍等公務或軍事城市的就業人數會低估很多。投保不到 3 人的公司也不在內。"
 ],
 [
  "各產業的 GDP",
  "GDP 只有各市郡區的總額，沒有整理到產業別。經濟顧問改以就業人數呈現產業結構。"
 ],
 [
  "漁民人數",
  "漁業經營體只有全國合計，因此沿海地區的「糧食」偏低。"
 ],
 [
  "學歷",
  "沒有各市郡區的資料，圖層從缺。知識顧問改看科技工作、補習班與圖書館。"
 ],
 [
  "通勤方式",
  "沒有各市郡區的資料。市民畫面改放受僱者的公司規模與公司平均月薪。"
 ],
 [
  "家戶組成與自有住宅",
  "沒有收錄。改用屋齡 30 年以上的住宅比例。"
 ],
 [
  "各地的宗教",
  "2025年普查的宗教項目只有全國與部分市道的數字，因此放在文化顧問，沒有圖層。"
 ],
 [
  "更早的人口",
  "開放下載的檔案最早只到2022年2月，因此人口成長只涵蓋不到五年，比其他版本的十年短。"
 ],
 [
  "仁川的新行政區",
  "仁川在2026年7月改制為濟物浦區、永宗區、西海區與黔丹區。因為多數統計仍用舊區，地圖沿用中區、東區與西區，2026年的數字由本站換算回去。"
 ],
 [
  "外國人",
  "戶籍人口不含外國人。外國人比例另以2024年的登記人數計算；市民畫面的國籍資料為2023年，而且不含以居留申報方式居住的外國籍韓裔。"
 ],
 [
  "天然災害與犯罪",
  "沒有整理到市郡區的一致資料，圖層從缺。空氣品質只有污染物排放量，不是濃度。"
 ],
 [
  "太陽能與風電",
  "能逐一市道取得的最新容量是2022年底，之後增加很多。個別電站沒有標示，每個市道用一個圖示代表。"
 ],
 [
  "鐵路的精確線形",
  "KTX 與其他鐵路都是本站依車站位置連成的示意線，不是實際路線。"
 ],
 [
  "部分國內航線",
  "只取得 7 條航線的2025年旅客數，約占國內線的九成。"
 ],
 [
  "小型港口",
  "統營、西歸浦、束草等港口沒有單獨公布在這份統計中，因此沒有標示。港口也沒有進出口的分別。"
 ],
 [
  "地區間貨運流向",
  "沒有可直接取得的整理資料。改用國內航線的旅客人次。"
 ],
 [
  "各軍事基地的人數",
  "只有全國與部分軍種的約略人數。據點由本站挑選，位置為概略點位，並非完整清單。"
 ],
 [
  "北韓",
  "地圖以灰色輪廓表示，沒有收錄資料。"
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
      <p>這是真實的南韓（大韓民國），以策略遊戲的方式呈現。每個地塊、市郡區與數字都來自公開資料，列於<i>資料來源</i>。沒有取得的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>製作方式</h4>
      <p>以韓國官方使用的 UTM-K 投影（EPSG:5179）切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 3.2 公里、面積約 8.9 平方公里。每個六角格歸給格內土地占比最大的市郡區。</p>
      <p>地圖的單位是<b>市郡區（시군구）</b>，也就是都會區裡的自治區，以及一般的市與郡，大致相當於臺灣的鄉鎮市區到縣市之間，共 229 個。水原、城南等大城市底下的行政區沒有自己的議會，因此合併成一個市。濟州的兩個行政市與世宗也各算一個。</p>
      <p>第一級行政區稱為<b>市道（시도）</b>，共 16 個。光州與全羅南道在2026年7月1日合併為全南光州統合特別市，地圖已經合併。</p>
      <p>仁川在同一天改制：中區與東區重組為濟物浦區與永宗區，西區分出黔丹區並改名西海區。因為多數統計仍使用舊的分區，地圖沿用<b>中區、東區與西區</b>。</p>
      <p><b>獨島（日本稱竹島）</b>由南韓實際管轄，行政上屬於慶尚北道鬱陵郡，因此畫在鬱陵島東南東方約 87 公里的實際位置，占一個六角格。日本也主張擁有這座島的主權，本地圖只反映目前的行政管轄，不代表對主權爭議的立場。獨島面積只有 0.19 平方公里，圖上的六角格遠大於實際大小。</p>
      <p>首爾各區與釜山、大邱的舊市區面積很小，為了讓每個市郡區都看得到、點得到，會比實際略大。面積與密度仍用官方界線計算。北韓以灰色輪廓表示，沒有資料。</p>
      <p>行政區界線：統計廳 SGIS，由 vuski/admdongkor 整理，<a href="https://creativecommons.org/licenses/by/4.0/deed.zh_TW" target="_blank" rel="noopener">CC BY 4.0</a>，資料經本站合併、對齊六角格並簡化。中文地名依韓國的漢字名稱整理，沒有漢字的「首爾」與「世宗」等採通行譯名。</p>
      <p><b>河流</b>由本站從 ESA WorldCover 的水面資料整理，共 ${data.world.rivers.length} 段主要河流。</p>
      <p>地圖上每個市郡區都有一座城市，標示在公所附近的六角格。數字涵蓋整個市郡區。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的市郡區 · 點擊面板上的市道標籤開啟市道 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食</b>計算登記的農家與農林漁業受僱者，<b>生產力、科技與文化</b>計算國民年金投保的受僱者（2026年11月，依公司所在地）。<b>金幣是國內生產毛額</b>（2022年），各市郡區與市道都是官方數字，不是推估值。公務員、教師、軍人與自營業者不在受僱者資料內。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（國內生產毛額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>平均年薪是在當地上班的受僱者平均申報月薪乘以 12（2026年11月），不是居民的所得；申報有每月 659 萬韓元的上限。房價是公寓、連棟與多世代住宅的公告價格中位數（2026年1月1日），用於課稅，低於市價。老房子是屋齡 30 年以上住宅的比例。經濟活動參與率是 15 歲以上人口中正在工作或找工作的比例。金額都以韓元表示，以近年匯率概算，新臺幣 1 元約為 45 韓元左右。</p>`,
    市道: () => `
      ${h2("terrain", "🗺️", "市道")}
      <p>點擊市郡區面板上的市道標籤，或直接搜尋市道名稱，即可開啟市道面板。南韓有 16 個市道：首爾特別市、5 個廣域市、全南光州統合特別市、世宗特別自治市，以及 8 個道與特別自治道。</p>
      <p><b>排名</b>（「16 個中第 3 名」）比較全部 16 個市道，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以市郡區為單位，只有土地覆蓋是逐格計算。中灰色代表沒有資料。</p>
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
      <p>資源標示出大型電廠、抽蓄水力、礦場與鹽田，以及人蔘、茶、海產等名產的產地。風電、太陽能、稻米與牲畜的圖示代表整個市道。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但這次沒有取得，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
