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
  "鄉村地區的房價",
  "官方只公布人口約 2.5 萬以上市鎮的住宅估價，因此約半數司法區標示為灰色，但全國大多數人口住在有資料的司法區。數字是估價，不是成交價。"
 ],
 [
  "新租約的租金",
  "房租是2022年向國稅局申報的現有租約中位數，比現在新簽約的行情低很多。巴斯克與納瓦拉的稅制獨立，沒有資料；租約不到 20 件的司法區也標示為灰色。"
 ],
 [
  "各司法區的 GDP 與行業就業",
  "官方只公布到省與島嶼。本站依各行業的企業家數與就業居民分攤，屬推估值；總部登記多的城市會偏高。自治區與全國合計為官方數字。"
 ],
 [
  "薪資",
  "沒有各市鎮的薪資統計，改用每人與每戶的淨所得（稅務資料）。"
 ],
 [
  "貧窮率的定義",
  "使用「所得低於全國中位數六成」的居民比例，由市鎮數字加權。這是相對貧窮，不代表生活必需品匱乏。"
 ],
 [
  "通勤方式與在家工作",
  "沒有涵蓋所有市鎮的一致資料。市民畫面改放就業狀況：就業、失業、學生、領年金與其他。"
 ],
 [
  "宗教",
  "西班牙的普查不詢問宗教。只有全國抽樣調查，放在文化顧問。"
 ],
 [
  "語言的實際使用人數",
  "各自治區的調查方法不同，無法合併，因此只標示法律上的官方語言。納瓦拉的巴斯克語區只涵蓋北部，本圖以整個自治區表示。"
 ],
 [
  "種族與族裔",
  "官方不調查種族與族裔，改用出生地。"
 ],
 [
  "旅宿夜數",
  "只公布到省與島嶼，同一省內數值相同。各市鎮的觀光程度改看「觀光住宅」圖層。"
 ],
 [
  "犯罪",
  "本次沒有取得可以對齊到司法區的資料，圖層從缺。"
 ],
 [
  "天然災害與空氣品質",
  "沒有整理到司法區的一致資料，圖層從缺。"
 ],
 [
  "無健康保險比例",
  "西班牙實施全民公共醫療，沒有對應的統計。改用醫院病床密度。"
 ],
 [
  "大學的學生人數",
  "沒有取得各校的最新人數，因此大學只標位置，不排名。「大學生」圖層依學生的居住地計算。"
 ],
 [
  "個別風場與太陽能電站",
  "只有各自治區合計，因此每個自治區用一個圖示代表，位置只是示意。"
 ],
 [
  "燃煤與電池儲能",
  "燃煤電廠幾乎已全部關閉，只剩少數機組留作備援，沒有列入。大型電池儲能也沒有列入。"
 ],
 [
  "各司法區的農產量",
  "歐盟統計局只公布到自治區。橄欖、葡萄、柑橘與蔬菜只有面積，沒有各自治區的產量。"
 ],
 [
  "高速鐵路的精確線形",
  "公開圖資沒有收錄高速鐵路。本站依車站位置連成示意線；一般鐵路取自 Natural Earth，部分支線可能已停駛。"
 ],
 [
  "各軍事基地的人數與退伍軍人",
  "只列全國兵力。據點由本站挑選，位置為概略點位，並非完整清單。"
 ],
 [
  "地區間貨運流向",
  "沒有可直接取得的整理資料。改用國內航線的旅客人次（2024年）。"
 ],
 [
  "國家公園與博物館的入場人數",
  "沒有可以逐一比較的公開數字。公園改依面積排序。"
 ],
 [
  "極小的市鎮",
  "人口不到 50 人的市鎮因保護個資，部分統計沒有公布，已從加總中略過，影響極小。"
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
      <p>這是真實的西班牙，以策略遊戲的方式呈現。每個地塊、司法區與數字都來自公開資料，列於<i>資料來源</i>。政府沒有公布的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>製作方式</h4>
      <p>以西班牙官方使用的 UTM 30N 投影（EPSG:25830）切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 5 公里、面積約 22 平方公里。每個六角格歸給格內土地占比最大的司法區。</p>
      <p>地圖的單位是<b>司法區（partido judicial）</b>，由相鄰的市鎮組成，大小介於省與市鎮之間，大致相當於美國的郡。西班牙的 50 個省太大，8,132 個市鎮又太小，司法區是全國唯一有統一界線的中間層級，共 431 個。名稱取自區公所所在的市鎮，因此「馬拉加」指的是馬拉加司法區，範圍比馬拉加市略大。司法區原本是劃分法院管轄的單位，沒有自己的議會與政府，多數數字由本站從市鎮資料加總或加權平均。</p>
      <p><b>加那利群島移位繪製</b>。群島以相同比例尺畫在加的斯西南方的虛線框內，實際位置在更西南方約 1,000 公里、非洲西岸外的大西洋。休達與美利亞是北非沿岸的兩個自治市，畫在實際位置。</p>
      <p>休達、美利亞與大城市近郊的司法區面積很小，為了讓每個司法區都看得到、點得到，會比實際略大。面積與密度仍用官方數字計算。直布羅陀是英國領地，不列入。</p>
      <p>司法區資料：Fuente: Ministerio de Justicia, Censo Judicial。市鎮界線：© Instituto Geográfico Nacional，<a href="https://creativecommons.org/licenses/by/4.0/deed.zh_TW" target="_blank" rel="noopener">CC BY 4.0</a>。統計資料：Fuente: INE, www.ine.es。資料經本站加總、對齊六角格並簡化。</p>
      <p><b>河流</b>取自 Natural Earth，共 ${data.world.rivers.length} 段主要河流。</p>
      <p>地圖上每個司法區都有一座城市，標示在首府所在的六角格。數字涵蓋整個司法區。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的司法區 · 點擊面板上的自治區標籤開啟自治區 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是位於當地的工作數（2023年，依工作地），<b>金幣是國內生產毛額</b>（2023年）。官方只公布到省與島嶼，本站再依各司法區各行業的企業家數與就業居民分攤，因此司法區的數字是推估值；自治區與全國為官方數字。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（國內生產毛額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>所得是稅務資料中每人與每戶的平均每年淨所得（2024年），已扣所得稅與社會保險。租金是2022年向國稅局申報的現有租約中位數，以 70 平方公尺的住宅計算月租；租金負擔＝月租 × 12 ÷ 每戶淨所得。房價是2026年第2季一般住宅每平方公尺的平均估價，官方只公布人口約 2.5 萬以上的市鎮。</p>`,
    自治區: () => `
      ${h2("terrain", "🗺️", "自治區")}
      <p>點擊司法區面板上的自治區標籤，或直接搜尋自治區名稱，即可開啟自治區面板。西班牙有 17 個自治區，以及北非沿岸的休達與美利亞兩個自治市。各自治區有自己的議會與政府，權限不盡相同。加那利群島有兩座輪值首府：拉斯帕爾馬斯與聖克魯斯。</p>
      <p><b>排名</b>（「19 個中第 3 名」）比較全部 19 個自治區與自治市，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以司法區為單位，只有土地覆蓋是逐格計算。中灰色代表沒有資料。</p>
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
      <p>資源標示出大型電廠、抽蓄水力、礦場與鹽田，以及葡萄酒、橄欖油、火腿、乳酪等名產的產地。風電、太陽能、農作物與牲畜的圖示代表整個自治區。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但西班牙沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
