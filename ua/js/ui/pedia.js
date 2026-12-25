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
  "戰後的各區人口",
  "烏克蘭只舉辦過一次人口普查（2001年），2022年後各地人口也停止公布。各區人口用2022年1月1日的官方估計，也就是全面入侵前的狀況；2026年的人口只有聯合國的各州估計，見「戰時人口變化」圖層。"
 ],
 [
  "克里米亞與2014年起遭占領的地區",
  "2014年後沒有烏克蘭官方統計。這些地方畫在地圖上，並有人口（克里米亞為2017年資料）、土地與戰爭圖層，但沒有 GDP、就業、薪資等數字，也不計入全國合計。"
 ],
 [
  "戰後的 GDP 與就業",
  "各州 GDP 最新只到2021年，勞動力調查在2022年後停辦，因此產出、行業、失業率與學歷都是戰前狀況。"
 ],
 [
  "各區的數字",
  "多數統計只公布到州。薪資、房租、失業率、學歷、醫療、犯罪等圖層，同一州內各區數值相同。GDP 與行業由本站依人口與農地分攤到區，屬推估值。"
 ],
 [
  "房價",
  "只有基輔與 20 個州首府的二手一房公寓平均開價（2026年11月），其他地方為灰色。沒有自有住宅比例，因此以「住宅造價」與「房租」補充。"
 ],
 [
  "所得中位數",
  "沒有各州的家戶所得中位數，改用全職員工的平均月薪（稅前）。"
 ],
 [
  "貧窮率",
  "戰時沒有各州的最新數字，圖層從缺。改用房租占月薪的比例。"
 ],
 [
  "戰區各州的每人比率",
  "頓內次克、盧甘斯克與赫爾松州多數居民已流離，以每位居民計算的比率會失真，標示為灰色；這三州與札波羅熱州也沒有流離失所者與戰時人口變化的數字。"
 ],
 [
  "領土控制與戰爭事件",
  "占領範圍是整理當日的狀況，戰況每天變動。事件數來自公開報導，占領區的紀錄較不完整；也沒有各地可靠的傷亡人數，因此不列。"
 ],
 [
  "軍隊的部署與軍種人數",
  "戰時不公布。只列總統公開的總人數與公開的軍事院校；本站不標示基地、部隊位置或防禦設施。"
 ],
 [
  "目前的電力容量",
  "戰時不公布。地圖上是戰前的裝置容量，並註明已遭摧毀或占領的電廠。風電與戰前新建的大型太陽能電站沒有列入。"
 ],
 [
  "機場與航線",
  "2022年2月24日起領空對民航關閉，沒有任何客運航班。機場用2019年的旅客人次，航線用2022年1月的每週航班數。各機場的貨運量沒有收錄。"
 ],
 [
  "港口的官方噸數",
  "各港口改用國際貨幣基金依船舶訊號估計的數字，低於官方統計，也不分進出口。"
 ],
 [
  "地區間貨運流向",
  "沒有可取得的資料，改用戰前的國內航線。"
 ],
 [
  "2024年以後的各州出口",
  "各州數字暫停公布，因此用2023年。"
 ],
 [
  "語言的現況",
  "各地的母語只有2001年普查的數字，現在說烏克蘭語的人多得多。全國的最新狀況見文化顧問的抽樣調查。"
 ],
 [
  "宗教",
  "沒有各地信徒人數的統計，只有全國抽樣調查。"
 ],
 [
  "族裔",
  "能取得的2001年各區族裔資料不完整，因此不列，改用母語。"
 ],
 [
  "通勤方式與在家工作",
  "沒有統計。市民畫面改放就業狀況：就業、失業、學生、退休與其他。"
 ],
 [
  "投票率",
  "戒嚴期間不舉行選舉，圖層從缺。"
 ],
 [
  "天然災害與空氣品質",
  "沒有整理到區的一致資料，圖層從缺。"
 ],
 [
  "各大學的學生人數",
  "沒有取得各校最新人數，改用2026年學士班的報名件數。"
 ],
 [
  "各區的農產量與礦產量",
  "農業只公布到州，圖示代表整個州。礦場、油氣田與名產由本站挑選，沒有產量。"
 ],
 [
  "卡霍夫卡水庫",
  "2023年6月水壩遭摧毀後水庫已消失，因此畫成陸地。土地覆蓋資料是2021年的，當時仍是水面。"
 ],
 [
  "戰時的公路與鐵路狀況",
  "線形取自 Natural Earth 的戰前路網，沒有反映損毀、封閉與前線中斷。"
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
      <p>這是真實的烏克蘭，以策略遊戲的方式呈現。每個地塊、區與數字都來自公開資料，列於<i>資料來源</i>。政府沒有公布的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>年份與戰爭</h4>
      <p>2022年2月24日俄羅斯全面入侵後，許多統計停擺。因此<b>人口是2022年1月、GDP 與就業是2021年</b>，也就是戰前的樣貌；薪資、房租、房價、醫療、教育與農業則是2025至2026年的最新數字，只含烏克蘭控制區。每個圖層都標明年份，請勿把不同年份的數字直接相比。</p>
      <h4>國界與占領區</h4>
      <p>本站採用<b>國際公認的烏克蘭疆界</b>，包含克里米亞與塞瓦斯托波爾。目前遭俄羅斯占領的範圍（約占全國土地的 19%，2026年12月24日）只以「領土控制狀況」圖層呈現，並不改變任何界線。克里米亞與2014年起遭占領的地區沒有烏克蘭官方統計，許多欄位因此空白，也不計入全國合計。</p>
      <h4>製作方式</h4>
      <p>以亞爾伯斯等積圓錐投影切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 5 公里、面積約 22 平方公里。每個六角格歸給格內土地占比最大的區。</p>
      <p>地圖的單位是<b>區（raion，район）</b>，是州與市鎮之間的行政層級，大致相當於美國的郡。2020年行政區改革後，全國由 490 個區合併為 136 個（含克里米亞 10 個），再加上直轄的基輔與塞瓦斯托波爾兩市，本圖共 ${data.world.counties.length} 個。名稱取自區的行政中心，因此「利維夫」指的是利維夫區，範圍比利維夫市大。車諾比隔離區沒有常住人口，併入所屬的維什霍羅德區。</p>
      <p>州與區界線：聯合國人道事務協調廳（OCHA）COD-AB，<a href="https://creativecommons.org/licenses/by/3.0/igo/deed.zh-hant" target="_blank" rel="noopener">CC BY-IGO</a>。資料經本站對齊六角格並簡化。</p>
      <p><b>河流</b>取自 Natural Earth，共 ${data.world.rivers.length} 段主要河流。卡霍夫卡水庫在2023年6月水壩遭摧毀後已消失，因此畫成陸地。</p>
      <p>地圖上每個區都有一座城市，標示在行政中心所在的六角格。數字涵蓋整個區。地名採臺灣常用譯名，其餘依烏克蘭語音譯。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的區 · 點擊面板上的州標籤開啟州 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是工作數（2021年），<b>金幣是地區生產毛額</b>（2021年，格里夫納）。兩者都是戰前的數字，也是官方最新的各州資料。官方只公布到州，本站再依都市與鄉村人口、農地與各行業就業分攤到區，因此區的數字是推估值；州與全國為官方數字。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（國內生產毛額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>月薪是全職員工的平均名目薪資（2025年，稅前）。租金是一房公寓的平均月租（2026年11月）；租金負擔＝月租 ÷ 月薪。房價是二手一房公寓的平均開價（2026年11月），只有基輔與 20 個州首府有數字。金額都以格里夫納（₴）表示，2026年11月時 1 美元約為 45 格里夫納。</p>`,
    州: () => `
      ${h2("terrain", "🗺️", "州")}
      <p>點擊區面板上的州標籤，或直接搜尋州名稱，即可開啟州面板。烏克蘭有 24 個州（oblast）、克里米亞自治共和國，以及基輔與塞瓦斯托波爾兩個直轄市，共 27 個州級行政區。多數州以首府命名。</p>
      <p><b>排名</b>（「27 個中第 3 名」）比較全部 27 個州級行政區，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以區為單位，只有土地覆蓋與領土控制狀況是逐格計算；許多統計只公布到州，同一州各區的數值相同。中灰色代表沒有資料。</p>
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
      <p>資源標示出主要電廠、油氣田、礦場與鹽礦，以及農作物、牲畜與特色農產。電廠是戰前的裝置容量，許多已遭摧毀或占領，點選可看狀態。農作物與牲畜的圖示代表整個州。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但烏克蘭沒有公布，或因戰爭停止更新的資料，以及本站的替代做法。</p>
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
