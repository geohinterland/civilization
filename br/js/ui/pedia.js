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
  "多數地區的房價與房租",
  "官方沒有全國性的房價統計。改用 FipeZap 的廣告開價：售價只有 56 個城市（35 個地理區），房租只取得租金最高的 20 個城市（19 個地理區）。其餘標示為灰色。開價通常比成交價高。"
 ],
 [
  "所得中位數",
  "普查沒有公布市級的所得中位數，改用每人每月家戶所得的平均數。貧富差距大的城市，平均數會明顯高於一般人的所得。"
 ],
 [
  "失業率的年份",
  "按季發布的勞動力調查只到州。改用2022年人口普查，算法不同，也不是最新狀況。"
 ],
 [
  "行業與就業依工作地計算",
  "普查的就業資料依居住地計算，因此大城市周邊的通勤族算在住處。糧食、生產力、科技與文化都是這種算法。"
 ],
 [
  "2023年各市的產業產值",
  "官方目前只公布2023年各市的 GDP 總額。各產業的金額是用2021年的比例推估。"
 ],
 [
  "各市的進出口",
  "外貿統計網站的安全憑證不完整，無法安全下載，因此從缺。"
 ],
 [
  "礦產的產量",
  "礦業局的網站無法穩定連線。礦場由本站挑選，只標位置，沒有產量。"
 ],
 [
  "外海油田",
  "巴西的石油九成以上產自外海，但地圖以陸地為單位，因此沒有標出油田，只標主要煉油廠。"
 ],
 [
  "費爾南多迪諾羅尼亞群島等外海島嶼",
  "位在大西洋上，距離本土 350 公里以上，超出地圖範圍。當地約 3 千位居民計入勒西菲地理區；機場與世界遺產沒有標出。"
 ],
 [
  "前 15 大以外的港口",
  "只取得貨運量前 15 大港口與碼頭的噸數，因此瑪瑙斯、聖塔倫、薩爾瓦多與伊塔雅伊等港沒有標出，也沒有各港的進出口噸數。"
 ],
 [
  "地區間貨運流向",
  "沒有可直接取得的整理資料，改用2025年國內航線的旅客人次。"
 ],
 [
  "屋頂太陽能",
  "住家與商店的自用太陽能不屬於發電廠登記，沒有計入，全國容量比大型太陽能電廠更大。"
 ],
 [
  "官方毀林面積",
  "亞馬遜與塞拉多的官方毀林監測採用不同方法，無法涵蓋全國。改用衛星判斷的樹木覆蓋流失，包含人工林砍伐與火災。"
 ],
 [
  "保護區的完整範圍",
  "取自小比例尺底圖，收錄約 105 萬平方公里，比官方總數少，缺少部分較小或管制較寬鬆的保護區。"
 ],
 [
  "原住民人口",
  "本圖只計在「膚色或種族」一題自認為原住民的人（約 123 萬）。官方另外計入住在原住民地的其他認同者，總數約 169 萬。"
 ],
 [
  "貧民窟居民比例",
  "只整理到貧民窟與都市社區的數量，列在地方檢視的「更多指標」，沒有做成圖層。"
 ],
 [
  "各軍事基地的人數與退伍軍人",
  "沒有公開資料。只列全國兵力；據點由本站挑選，不是完整清單。"
 ],
 [
  "國家公園與博物館的入場人數",
  "沒有整理成可以逐一比較的數字。公園改依面積排序。"
 ],
 [
  "在家工作的比例",
  "普查的通勤題只問外出工作的人，因此沒有這項圖層。"
 ],
 [
  "人口少的地區",
  "普查的抽樣問卷在人口少的地理區誤差較大。暴力致死率與道路死亡率每年波動也大，不宜只看一年的排名。"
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
      <p>這是真實的巴西，以策略遊戲的方式呈現。每個地塊、地理區與數字都來自公開資料，列於<i>資料來源</i>。政府沒有公布的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>製作方式</h4>
      <p>以亞伯斯等面積投影切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 17 公里、面積約 250 平方公里。每個六角格歸給格內土地占比最大的地理區。巴西的面積約為臺灣的 235 倍，因此格子比臺灣版大得多。</p>
      <p>地圖的單位是<b>直接地理區（região geográfica imediata）</b>，共 510 個，由國家地理統計局在2017年劃定：以一座提供購物、就業、醫療與行政服務的城市為中心，加上往來密切的鄰近各市。大小介於州與市之間，大致相當於美國的郡。巴西的 5,571 個市大小懸殊，無法在同一張地圖上逐一看清。地理區以中心城市命名，因此「聖保羅」指的是聖保羅地理區，包含周邊的瓜魯柳斯、奧薩斯庫等市，人口比聖保羅市多。地理區只是統計單位，沒有自己的議會與政府；數字由本站從各市的官方資料加總或加權平均。</p>
      <p>州是巴西的一級行政區，共 26 個州，加上首都巴西利亞所在的聯邦區。</p>
      <p>大城市近郊的地理區面積較小，為了讓每個地理區都看得到、點得到，可能比實際略大。面積與密度仍用官方數字計算。費爾南多迪諾羅尼亞等外海島嶼超出地圖範圍，沒有畫出。</p>
      <p>地名多為本站依葡萄牙語發音或意義翻譯，有通行譯名者從通行譯名。同名的地理區在括號內標出所屬的州。</p>
      <p><b>河流</b>取自巴西國家地理統計局的底圖與 Natural Earth，共 ${data.world.rivers.length} 段主要河流。</p>
      <p>地圖上每個地理區都有一座城市，標示在中心城市所在的六角格。數字涵蓋整個地理區。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的地理區 · 點擊面板上的州標籤開啟州 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是住在當地、從事相關行業的人數（2022年人口普查），<b>金幣是國內生產毛額</b>（2023年）。人數依居住地計算，因此大城市周邊的通勤族算在住處。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（國內生產毛額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>每人所得是普查中每人每月家戶所得的平均數（2022年）。平均月薪是登記企業與機構受僱者的月薪（2024年），不含非正式就業。房價與房租是 FipeZap 的廣告開價（2025年12月）：房價只有 56 個城市，房租只取得 20 個城市，以 50 平方公尺的住宅計算月租；租金負擔＝月租 ÷ 平均月薪。金額單位都是巴西里爾（R$）。</p>`,
    州: () => `
      ${h2("terrain", "🗺️", "州")}
      <p>點擊地理區面板上的州標籤，或直接搜尋州名稱，即可開啟州面板。巴西有 26 個州與 1 個聯邦區，習慣上再分為北部、東北部、東南部、南部與中西部五個大區。各州有自己的州長、議會與憲兵。</p>
      <p><b>排名</b>（「27 個中第 3 名」）比較全部 26 個州與聯邦區，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。多數圖層以地理區為單位；土地覆蓋、樹木流失、火點、原住民地與保護區是逐格計算。中灰色代表沒有資料。</p>
      <p>圖例顯示每個數值範圍有多少六角格。將游標移上去或拖曳，地圖上便只顯示該範圍。</p>
      ${(data.lenses.groups || [{ id: null, name: "" }]).map((g) => {
        const ls = data.lenses.lenses.filter((l) => !g.id || l.group === g.id);
        if (!ls.length) return "";
        return `${g.name ? `<h3 class="grp">${icon(`g-${g.id}`, "", { size: 16 })} ${esc(g.name)}</h3>` : ""}${ls.map((l) => `
          <div class="lens-entry"><div class="le-ic">${glyph(l, 26)}</div><div>
          <h4>${esc(l.name)}</h4><p>${esc(l.description)}<br> <i class="le-ramp" style="background:linear-gradient(90deg, ${(l.ramp || []).map(esc).join(",")})"></i> <span class="muted">刻度：${esc({ log: "對數", linear: "線性", categorical: "分類", category: "分類", quantile: "分位數" }[l.scale] || l.scale)}${l.categories ? "" : `，${l.domain[0].toLocaleString()}–${l.domain[1].toLocaleString()}`} ${esc(l.unit)}${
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
      <p>資源標示出大型電廠、煉油廠、礦場，以及大豆、咖啡、甘蔗、牛隻等農牧產品的主要產地。風電、太陽能、生質能、農作物與牲畜的圖示代表整個地理區。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但巴西沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
