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
  ["地方 GDP", "國家統計局以資料品質為由，沒有公布其中 51 個行政區的 GDP。全圖改用附加價值毛額（GVA），加上產品稅、減去補貼就是 GDP。康瓦爾、錫利群島、布羅克斯本、史蒂夫尼奇、北艾爾郡、阿蓋爾與比特有部分行業保密。"],
  ["各地重大災害與損失金額", "英國沒有全國一致的地方災害統計，災害風險圖層與災害紀錄整項從缺。"],
  ["心理困擾、孤獨感與宜居度", "四個構成國的調查方式不同，沒有可以直接比較的行政區數字，整項從缺。"],
  ["無健康保險比例", "國民保健署（NHS）涵蓋全體居民，沒有這個概念。改用普查中自認健康不佳的比例。"],
  ["家戶寬頻普及率", "沒有各行政區的家戶訂用率。改用在家工作的比例。"],
  ["平均通勤時間", "普查沒有詢問通勤時間。改用通勤 10 公里以上的比例，通勤工具則有完整資料。"],
  ["貧窮率", "沒有各行政區全年齡的貧窮率。改用生活在低收入家庭的兒童比例（扣除住房費用後）。"],
  ["空屋率", "四個構成國的定義不同，沒有收錄。"],
  ["家戶所得中位數", "沒有各行政區的家戶中位數。改用平均每人可支配所得（2022年），以及全職年薪中位數（2026年）。錫利群島、倫敦市、奧克尼與蒙茅斯郡沒有薪資數字。"],
  ["北愛爾蘭", "普查沒有詢問退伍軍人，也沒有可比較的通勤與在家工作資料，因此留白。租金只有全區平均。各區的細行業就業沒有公布，所以沒有特區，行業別人數為本站推估。"],
  ["蘇格蘭租金", "只公布到 18 個租屋市場區，同一市場區內的行政區數字相同。"],
  ["各軍事基地的人數", "國防部只公布各行政區的派駐人數，不公布各基地人數。沒有完整的基地公開清單，地圖上的 35 處由本站挑選。"],
  ["各地國防支出", "國防部只公布到大區，沒有收錄。"],
  ["礦場、油田與氣田", "沒有取得含產量的公開清單。北海油氣田位在圖外海域。英國最後一座燃煤電廠已在2024年關閉，所以沒有燃煤電廠。改為增加漁港。"],
  ["國家公園遊客與大學研發經費", "沒有單一年度可以比較的公開數字。公園改依面積、大學改依學生人數排序。"],
  ["貿易路線的金額與商品", "運輸部只公布地區間公路貨運的公噸數，沒有金額、商品類別，也不含鐵路與海運。各區的進出口金額則取自海關統計。"],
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
      <p>這是真實的英國，以策略遊戲的方式呈現。每個地塊、行政區與數字都來自公開資料，列於<i>資料來源</i>。少數項目政府沒有公布，本站以推估值補上，並一律標明「推估」。</p>
      <h4>製作方式</h4>
      <p>以英國國家格網（EPSG:27700）投影後，切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格對角寬 ${+(data.world.grid.radius * 2 * (data.world.grid.km_per_unit || 0.06)).toFixed(2)} 公里。每個六角格歸屬其中心所在的行政區，太小而分不到中心點的行政區則取最近的一格。361 個行政區都在圖上：英格蘭 296 個、威爾斯 22 個、蘇格蘭 32 個、北愛爾蘭 11 個。這個層級大致相當於美國的郡。</p>
      <p><b>昔德蘭與奧克尼群島</b>畫在真實位置。曼島與海峽群島是皇家屬地，不屬於英國，因此沒有資料；愛爾蘭與法國海岸只畫出輪廓。</p>
      <p><b>河流</b>由本站依沿途城鎮沿谷地描繪，共 36 條主要河流，只作示意。</p>
      <p>地圖上每個行政區都有一座城市，標示在其建成區最密集的一格。數字涵蓋整個行政區。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的行政區 · 點擊面板上的大區標籤開啟大區 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是在當地場所工作的人數，按工作地而非居住地計算。<b>金幣是附加價值毛額（GVA）</b>：當地產業創造的價值。加上產品稅、減去補貼就是 GDP。國家統計局沒有公布其中 51 區的 GDP，所以全圖使用 GVA。</p>
      <p>行業別人數取自就業調查（BRES，2024年），不含農場。農業改用普查中從事農業的居民；北愛爾蘭各區的行業別人數為本站<b>推估</b>。農業與礦業的 GVA 在地方層級合併公布，由本站拆分。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（GVA）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>薪資是當地居民全職年薪的中位數（ASHE，2026年）。房價是土地註冊局的平均成交價，租金是 ONS 的平均月租。租金占薪資比例＝月租 × 12 ÷ 年薪，只能粗略參考。</p>`,
    大區: () => `
      ${h2("terrain", "🗺️", "大區")}
      <p>點擊行政區面板上的大區標籤，或直接搜尋大區名稱，即可開啟大區面板。大區是英格蘭的 9 個統計區域，加上威爾斯、蘇格蘭與北愛爾蘭。</p>
      <p><b>排名</b>（「12 個中第 3 名」）比較 12 個大區，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以行政區為單位，只有土地覆蓋類是逐格計算；蘇格蘭與北愛爾蘭的租金是較大範圍的平均。中灰色代表沒有資料。</p>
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
      <p>資源標示出大型電廠、儲能設施與主要漁港，畫在實際位置，離岸風電場畫在海上。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但英國沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
