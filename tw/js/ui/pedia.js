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
  ["軍事基地、兵力與國防支出", "基地清單、各縣市兵力與分區國防支出都不公開，整個項目從缺，只保留榮民人數。"],
  ["貿易路線", "沒有公開的國內地區間貨運流量，因此沒有貿易路線，只保留商港與機場。"],
  ["心理困擾、孤獨感與宜居度", "沒有各縣市或鄉鎮市區的調查資料，整個圖層從缺。"],
  ["縣市與鄉鎮市區 GDP", "主計總處不公布。改用工業及服務業普查的全年生產總額（110年）。"],
  ["鄉鎮市區的行業別人數與薪資", "普查只公布到縣市。人數由本站推估，薪資從缺。特區改以土地使用面積判定。"],
  ["無健康保險比例", "全民健保納保率超過 99%，沒有各地統計。改用每萬人醫師數。"],
  ["家戶寬頻普及率", "沒有各縣市公布值。改用每百戶家用電腦臺數。"],
  ["平均通勤時間與通勤工具", "沒有各地公布值。改用跨縣市通勤比例與工作地點（109年普查）。"],
  ["各地信徒人數", "沒有統計。改用登記的寺廟與教會（堂）座數。"],
  ["貧窮率", "沒有以所得計算的地方貧窮率。改用低收入戶與中低收入戶人口比例。"],
  ["各地重大災害宣告與損失金額", "沒有對應制度與地方損失統計。改用各縣市災害救助人數，以及全國歷年災損。"],
  ["國家公園遊客與大學研發經費", "可取得的遊客開放資料只到107年，研發經費沒有各校公開資料集。公園改依面積、大學改依學生人數。"],
  ["金屬與煤礦", "臺灣已無生產中的煤、金、銅、鐵礦，改為標示礦業用地面積。核能電廠已全部停機，因此不在圖上。"],
  ["只有縣市層級的項目", "失業率、自有住宅、低收入戶、家用電腦、醫師、空氣品質、外籍居民、榮民、寺廟教會、災害救助：同一縣市內的鄉鎮市區數字相同。"],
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
      <p>這是真實的臺灣，以策略遊戲的方式呈現。每個地塊、鄉鎮市區與數字都來自公開資料，列於<i>資料來源</i>。少數項目政府沒有公布到鄉鎮市區，本站以推估值補上，並一律標明「推估」。</p>
      <h4>製作方式</h4>
      <p>以 TWD97 二度分帶投影後，切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格對角寬 ${+(data.world.grid.radius * 2 * (data.world.grid.km_per_unit || 0.06)).toFixed(2)} 公里，讓最小的市區也至少有一格。每個六角格歸屬其中心所在的鄉鎮市區，太小而分不到中心點的市區則取最近的一格。368 個鄉鎮市區都在圖上。</p>
      <p><b>金門</b>往東、<b>連江（馬祖）</b>往南移近本島繪製，並非真實位置；兩者的大小與本島比例相同。東沙、南沙與北方三島沒有畫出，中國大陸海岸也未繪製。</p>
      <p><b>河流</b>由地形高程推算，八掌溪、北港溪、朴子溪、急水溪與曾文溪下游在平原上以手繪示意。</p>
      <p>地圖上每個鄉鎮市區都有一座城市，標示在其建成區最密集的一格。數字涵蓋整個鄉鎮市區。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的鄉鎮市區 · 點擊面板上的縣市標籤開啟縣市 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是在當地場所工作的人數，按工作地而非居住地計算。<b>金幣是工業及服務業的全年生產總額</b>。主計總處不公布縣市或鄉鎮市區的 GDP，因此以普查的生產總額代替；它包含中間投入，會大於 GDP，兩者不可直接比較。</p>
      <p>縣市的行業別人數是普查值。鄉鎮市區的普查只公布總人數與總生產額，各行業的分配由本站依縣市行業別總數與各地用地面積<b>推估</b>。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（生產總額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>失業率只有縣市層級，同一縣市的鄉鎮市區數字相同。所得在鄉鎮市區為報稅的納稅單位所得中位數（112年度），在縣市為每戶可支配所得中位數（114年），定義不同。房價與租金為實價登錄中位數。租金所得比＝月租中位數 × 12 ÷ 所得中位數，只能粗略參考。</p>`,
    縣市: () => `
      ${h2("terrain", "🗺️", "縣市")}
      <p>點擊鄉鎮市區面板上的縣市標籤，或直接搜尋縣市名稱，即可開啟縣市面板。縣市的數字取自主計總處縣市重要統計指標、普查與內政部統計。</p>
      <p><b>排名</b>（「22 個中第 3 名」）比較 22 個縣市，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。大多數圖層以鄉鎮市區為單位；只有縣市資料的圖層（例如低收入戶、醫師密度、空氣品質、榮民、外籍居民、寺廟與教會、災害救助）會讓同一縣市呈現相同顏色，說明中都有註明。</p>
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
      <p>資源標示出大型電廠、礦業用地，以及各類農漁畜牧業最密集的鄉鎮市區。電廠畫在實際位置，農漁牧畫在該鄉鎮市區內。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
        <table>${(s.files || []).map((f) => `<tr><td><code>${esc(f.url)}</code></td><td class="muted" style="white-space:nowrap">${esc((f.retrieved || "").slice(0, 10))}<br>${((f.bytes || 0) / 1e6).toFixed(1)} MB</td></tr>`).join("")}</table>`).join("")}`,
    缺少的資料: () => `
      ${h2("pedia", "📖", "缺少的資料")}
      <p>這張地圖仿照美國版製作。以下是美國版有、但臺灣沒有公開或沒有同等細緻程度的資料。</p>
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
