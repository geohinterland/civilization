// The Almanac: what every number means and exactly where it comes from.
import { resolveTables } from "../terrain.js";
import { esc } from "../format.js";
import { parseHex, luminance } from "../color.js";
import { icon, glyph } from "./icon.js";

const COVER_ICON = { barren: "g-land", scrub: "g-land", grassland: "y-food", forest_deciduous: "l-forest", forest_evergreen: "l-forest", forest_mixed: "l-forest", cropland: "l-farmland", pasture: "l-farmland", urban: "l-developed" };
// Glyph colour that reads on a resource medallion (dark on light faces such as nuclear yellow or silver).
const inkOn = (hex) => {
  try { return /^#[0-9a-f]{6}$/i.test(hex || "") && luminance(parseHex(hex)) > 0.4 ? "#1c1710" : "#f8f0d8"; } catch { return "#f8f0d8"; }
};
const CATEGORY = { energy: "能源", mineral: "礦產", agri: "農業" };

// What the U.S. original has and this map cannot: said plainly, with what stands in for it.
const MISSING = [
  ["軍事基地、兵力與國防支出", "沒有公開的基地清單、各地兵力與國防支出，整個項目從缺。"],
  ["縣級 GDP 與所得", "各縣數字散見於地方公報，沒有完整的公開彙整。GDP 與可支配所得改用地級市層級，同一地級市的六角格數字相同。"],
  ["地級市可支配所得", "只有 219 個地級單位找得到整理好的 2024 年數字，其餘留白，包括成都與廣州。省級數字為 2025 年。"],
  ["失業率", "只公布全國數字，沒有各省、各市的完整數字。頂端的失業率改為人均可支配所得。"],
  ["貧窮率與兒童貧窮率", "沒有各地的所得貧窮率。改列人均可支配所得與人均 GDP。"],
  ["房價與房租", "官方只公布 70 個城市的價格指數，沒有價格本身。改用自有住宅、租屋比例與人均居住面積。"],
  ["行業薪資與工作地點的工作數", "沒有地級市層級的完整公開資料。各行業人數由 2020 年普查長表（10% 抽樣）推估，並依居住地計算。"],
  ["通勤時間與通勤工具", "沒有公開的縣級資料。改用有車家戶比例與戶口所在地。"],
  ["無健康保險比例、家用寬頻", "沒有縣級公布值。改用自來水普及率與平均受教育年數。"],
  ["外國出生人口", "普查沒有公布縣級數字。改用省外人口與少數民族比例。"],
  ["心理困擾、孤獨感與宜居度", "沒有各地可比較的公開調查，整個圖層從缺。"],
  ["宗教信徒", "沒有各地的公開統計，整個項目從缺。"],
  ["退伍軍人", "沒有各地的公開統計，整個項目從缺。"],
  ["實際的貨運流量", "沒有公布地區之間的貨運量。貿易路線改用 2020 年省際投入產出表，是模型推估的金額，沒有運輸方式、噸數與分省進口。"],
  ["重大災害宣告與損失", "沒有對應制度。改用學術資料庫 CUFED（城市淹水事件）與 CFDID（災害事件與損失），兩者多依新聞與公報整理。"],
  ["礦場", "沒有列出各礦場產量的公開清單，只標示發電廠與頁岩油氣區。"],
  ["大學研發經費與國家公園遊客", "沒有各校、各園區的開放資料。大學改列九校聯盟，自然與人文景點改列世界遺產。"],
  ["香港與澳門", "不在 2020 年普查長表範圍內，只有人口與 GDP；行業、教育、住宅等項目留白，機場與港口也沒有納入。"],
  ["新疆兵團城市", "北屯、鐵門關等 2010 年後設立的兵團城市沒有單獨公布的 GDP，也無法計算人口成長。"],
  ["臺灣", "不在這張圖的範圍內，已有另一張臺灣地圖。鄰近陸地都以薄霧表示。"]
];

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
      <p>這是真實的中國，以策略遊戲的方式呈現。每個地塊、城市與數字都來自公開資料，列於<i>資料來源</i>。少數項目由本站推估，並一律標明「推估」。本站為個人製作的非官方作品。</p>
      <h4>製作方式</h4>
      <p>以亞爾勃斯等積投影切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 31 公里、面積約 842 平方公里。每個六角格歸屬其中心所在的縣級單位；市區裡面積太小、分不到格子的區，仍計入所屬的地級市。</p>
      <h4>用哪一級行政區</h4>
      <p>美國版用三層：州、都會區、郡。這張地圖用對應的三層：<b>省級</b>（33 個，畫出邊界）、<b>地級</b>（368 個，地圖上的城市）、<b>縣級</b>（2,845 個，圖層的資料單位）。美國約有 3,100 個郡，數量與縣級相當。</p>
      <p>地級包含 4 個直轄市、地級市、地區、自治州、盟，以及直接由省管轄的縣級市與縣。城市標示在已開發用地最密集的一格，數字涵蓋整個轄區，包含所屬的縣與農村。</p>
      <h4>範圍</h4>
      <p>地圖含香港與澳門。臺灣另有一張地圖，因此不在範圍內。邊界採實際控制線，藏南（印度的阿魯納恰爾邦）以薄霧表示；南海島礁與三沙市沒有畫出。這些畫法只反映資料的涵蓋範圍，不代表對主權爭議的立場。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的地級市 · 點擊面板上的省份標籤開啟省級面板 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是從事相關產業的<i>居民</i>（依居住地，而非工作地），由 2020 年人口普查長表的 10% 抽樣放大推估。<b>金幣就是 GDP</b>：2024 年的產值，以人民幣計，依生產地計算。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（GDP）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>人均可支配所得取自國家統計局與各市統計公報。自有住宅、有車、居住面積與受教育年數取自 2020 年人口普查。</p>`,
    行政區: () => `
      ${h2("terrain", "🗺️", "行政區")}
      <p>點擊任何陸地會開啟該處的<b>地級</b>單位；點擊面板上的省份標籤，或直接搜尋省名，即可開啟<b>省級</b>面板。省級數字取自全省的普查與統計局總數，並非各市加總。各市 GDP 加總與全省數字可能略有出入。</p>
      <p><b>排名</b>（「33 個中第 3 名」）比較 33 個省級行政區，1 為最大。</p>
      <p>地級市的範圍很大，例如重慶市面積超過八萬平方公里，因此「城市人口」包含大片農村，不能直接與其他國家的市區人口比較。</p>`,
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
           <table>${t.cover.filter((x) => x.id > 0 && x.rule).map(row).join("")}</table>`
        : `<p class="muted">此資料版本尚無土地覆蓋圖層，陸地依海拔著色。</p>`}
      <h4>地勢</h4>
      <table>${t.relief.map(row).join("")}</table>
      <h4>${icon("r-hydro", "💧", { size: 16 })} 水域</h4>
      <table>${t.water.filter((x) => x.id > 0).map(row).join("")}</table>
      <h4>國界之外</h4>
      <p class="muted">圖上範圍以外的陸地以薄霧表示：僅供參照，未詳細繪製。</p>`;
    },
    圖層: () => `
      ${h2("layers", "▤", "圖層")}
      <p>圖層依單一指標為地圖重新著色，大多數圖層以縣級資料（${esc(data.lenses.vintage)}）製作；人均 GDP、可支配所得與城市淹水只有地級市資料，說明中都有註明。每個六角格取多個取樣點，依各縣涵蓋的比例計算。面積太小而沒有取樣點的市轄區，會併入其中心所在的六角格。</p>
      <p>圖例顯示每個數值範圍有多少六角格。將游標移上去或拖曳，地圖上便只顯示該範圍。</p>
      ${(data.lenses.groups || [{ id: null, name: "" }]).map((g) => {
        const ls = data.lenses.lenses.filter((l) => !g.id || l.group === g.id);
        if (!ls.length) return "";
        return `${g.name ? `<h3 class="grp">${icon(`g-${g.id}`, "", { size: 16 })} ${esc(g.name)}</h3>` : ""}${ls.map((l) => `
          <div class="lens-entry"><div class="le-ic">${glyph(l, 26)}</div><div>
          <h4>${esc(l.name)}</h4><p>${esc(l.description)}<br> <i class="le-ramp" style="background:linear-gradient(90deg, ${(l.ramp || []).map(esc).join(",")})"></i> <span class="muted">刻度：${esc({ log: "對數", linear: "線性", categorical: "分類", category: "分類", quantile: "分位數" }[l.scale] || l.scale)}，${l.domain.map((v) => (l.format === "pct" ? `${+(v * 100).toFixed(1)}%` : v.toLocaleString())).join(" 至 ")} ${esc(l.unit)}${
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
      <p>資源標示出全國最大的發電廠與油氣田所在的地塊。只顯示具規模的場址，各類型的門檻請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
      ${cats.map((c) => `<h4>${esc(CATEGORY[c] || c)}</h4><table class="res-table">
        <tr><th></th><th>類型</th><th>收錄標準</th><th>場址</th></tr>
        ${r.types.filter((t) => (t.category || "other") === c).map((t) => `<tr>
          <td class="ic"><span class="res-ic" style="background:${esc(t.color || "#24384f")};color:${inkOn(t.color)}">${glyph(t, 20)}</span></td>
          <td class="nm"><b>${esc(t.name)}</b>${t.unit ? `<br><span class="muted">單位：${esc(t.unit)}</span>` : ""}</td>
          <td>${esc(t.description || "")}<br><span class="muted">來源：${esc(srcName(t.source))}</span></td>
          <td class="num">${count.get(t.id) || 0}</td></tr>`).join("")}</table>`).join("")}`;
    },
    缺少的資料: () => `
      ${h2("pedia", "📖", "缺少的資料")}
      <p>這張地圖仿照美國版製作。以下是美國版有、但中國沒有公開或沒有同等細緻程度的資料，以及本站的替代做法。</p>
      <table>${MISSING.map(([a, b]) => `<tr><td class="nm"><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join("")}</table>`,
    資料來源: () => `
      ${h2("pedia", "📖", "資料來源")}
      ${data.sources.map((s) => `
        <h4>${esc(s.title)}</h4>
        <p>${esc(s.description)}<br> <span class="muted">${esc(s.publisher)} · ${esc(s.license)}${s.vintage ? " · " + esc(s.vintage) : ""} · <a href="${esc(s.homepage)}" target="_blank" rel="noopener">網站</a></span></p>
        <table>${(s.files || []).map((f) => `<tr><td><code>${esc(f.url)}</code></td><td class="muted" style="white-space:nowrap">${esc((f.retrieved || "").slice(0, 10))}${f.bytes ? `<br>${(f.bytes / 1e6).toFixed(1)} MB` : ""}</td></tr>`).join("")}</table>`).join("")}`,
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
