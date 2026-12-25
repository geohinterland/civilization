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
  "各縣市的房價",
  "沒有涵蓋全部縣市的官方成交價統計。改用可立即興建的建地價格（每平方公尺，2022年）；20 個縣市成交太少，沒有公布，標示為灰色。購屋負擔也改以「買一塊 500 平方公尺建地要幾年所得」表示。"
 ],
 [
  "新租約的租金",
  "房租用的是2022年普查的現有租約淨租金，不含水電與管理費，比現在新簽約的行情低。"
 ],
 [
  "貧窮率",
  "官方只公布到較大的統計區。改用領取求職者基本保障（公民金）的居民比例。"
 ],
 [
  "所得中位數",
  "各縣市只有每人可支配所得的平均數（2022年），沒有中位數，因此高所得者多的地方會被拉高。"
 ],
 [
  "通勤方式與通勤時間",
  "2022年普查沒有詢問。改用「到其他縣市上班的比例」、自用車密度與電動車比例。"
 ],
 [
  "在家工作",
  "沒有各縣市的統計，本站沒有替代圖層。"
 ],
 [
  "各縣市的行業細項",
  "歐盟統計局只公布 7 大類就業人數。商業與運輸資訊、金融與商業服務、公務與教育醫療之間的分配，由本站依2022年普查中居民的行業組成推估。特區分類因此比其他版本粗。"
 ],
 [
  "兩大教會以外的宗教",
  "2022年普查只區分天主教、新教（福音教會）與「其他、無宗教或未註明」，沒有伊斯蘭教等其他宗教的各地人數。"
 ],
 [
  "種族與族裔",
  "德國官方不調查種族與族裔。改用移民經歷：本人、雙親或單親是否在1950年後移居德國。"
 ],
 [
  "無健康保險比例",
  "德國實施強制健康保險，沒有對應的地方統計。改用家庭醫師與醫院病床密度。"
 ],
 [
  "天然災害損失",
  "沒有整理到縣市的公開資料，因此沒有災害圖層，文化顧問改放宗教分布。"
 ],
 [
  "PM2.5 空氣品質",
  "本次沒有取得涵蓋全國各縣市的一致資料，圖層從缺。"
 ],
 [
  "各軍事基地的人數與退伍軍人",
  "沒有各基地駐軍人數，也沒有各縣市退伍軍人的資料，只列全國兵力。據點由本站挑選，位置為概略點位，並非完整清單。"
 ],
 [
  "地區間貨運流向",
  "沒有可直接取得的整理資料。改用國內航線的旅客人次（2024年）。"
 ],
 [
  "內河港",
  "港口貨運量只涵蓋海運。杜伊斯堡等內河港沒有列入，只以地標呈現。"
 ],
 [
  "個別風場與太陽能電站",
  "電廠清單只公布各邦合計，因此每個邦用一個圖示代表，位置只是示意。離岸風電則合計為北海與波羅的海兩處。"
 ],
 [
  "各縣市的農產量",
  "歐盟統計局只公布到邦。每個圖示代表整個邦，位置只是示意。葡萄酒產區、啤酒、乳酪與礦場由本站挑選，沒有產量。"
 ],
 [
  "國家公園與博物館的入場人數",
  "沒有可以逐一比較的公開數字。公園改依面積排序。"
 ],
 [
  "哈瑙",
  "哈瑙在2026年脫離美因－金茨希縣，成為獨立城市。目前所有統計仍以舊界線公布，因此本站維持 400 個縣市。"
 ],
 [
  "各黨得票率",
  "資料來源有各黨得票率，本站為避免把地圖變成政治圖而沒有收錄，只列投票率。"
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
      <p>這是真實的德國，以策略遊戲的方式呈現。每個地塊、縣市與數字都來自公開資料，列於<i>資料來源</i>。政府沒有公布的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>製作方式</h4>
      <p>以德國官方使用的 UTM 32N 投影（EPSG:25832）切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 5 公里、面積約 22 平方公里。每個六角格歸給格內土地占比最大的縣市。</p>
      <p>地圖的單位是<b>縣市（Kreis）</b>，介於邦與鄉鎮之間，大致相當於美國的郡。全國共 400 個，分成兩種：不屬於任何縣的<b>獨立城市</b>（例如慕尼黑、萊比錫），名稱直接用城市名；由許多鄉鎮組成的<b>縣</b>，名稱以「縣」結尾，漢諾威、亞琛與薩爾布呂肯則稱為「大區」。有些城市與同名的縣各自獨立，例如「慕尼黑」與包圍它的「慕尼黑縣」。</p>
      <p>獨立城市的面積往往很小，為了讓每一個都看得到、點得到，會比實際略大。面積與密度仍用官方界線計算。哈瑙在2026年脫離美因－金茨希縣，但統計仍依舊界線公布，因此仍算在該縣內。</p>
      <p>縣市界線、公路與鐵路：© <a href="https://www.bkg.bund.de" target="_blank" rel="noopener">BKG</a>（2026）<a href="https://www.govdata.de/dl-de/by-2-0" target="_blank" rel="noopener">dl-de/by-2-0</a>，<a href="https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf" target="_blank" rel="noopener">資料來源</a>。資料經本站修改：對齊六角格並簡化。</p>
      <p><b>河流</b>共 ${data.world.rivers.length} 段，多數取自聯邦製圖與測地局，萊茵河與易北河取自 Natural Earth。</p>
      <p>地圖上每個縣市都有一座城市，標示在其建成區最密集的一格。數字涵蓋整個縣市。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的縣市 · 點擊面板上的邦標籤開啟邦 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食與生產力</b>是農業，以及製造、營造與能源業的就業人數（2023年，依工作地）。<b>科技與文化</b>是資訊科技與自然科學職業，以及創意產業的受僱者人數（2023年），不含自營業者。<b>金幣是國內生產毛額</b>（2023年），各縣市都是官方數字。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（國內生產毛額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>所得是每位居民的平均每年可支配所得（2022年），已扣稅與社會保險。德國沒有涵蓋各地的官方房價，因此改列建地價格（2022年，每平方公尺）。租金是2022年普查的現有租約淨租金，以 50 平方公尺的公寓計算月租；租金占所得比例＝月租 × 12 ÷ 每人可支配所得。</p>`,
    邦: () => `
      ${h2("terrain", "🗺️", "邦")}
      <p>點擊縣市面板上的邦標籤，或直接搜尋邦名稱，即可開啟邦面板。德國是聯邦國家，有 16 個邦。柏林、漢堡與不來梅是城市邦，其中不來梅邦由不來梅與不來梅港兩座城市組成。</p>
      <p><b>排名</b>（「16 個中第 3 名」）比較全部 16 個邦，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以縣市為單位，只有土地覆蓋是逐格計算。中灰色代表沒有資料。</p>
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
      <p>資源標示出大型電廠、儲能設施、褐煤與鹽礦、葡萄酒產區、啤酒名鄉與主要農產。風電、太陽能、農作物與牲畜的圖示代表整個邦。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但德國沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
