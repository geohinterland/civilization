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
  "各地的宗教信仰",
  "人口普查依法不詢問宗教，沒有任何地方層級的數字。只在文化顧問列出全國抽樣調查（2019–2020年，18 至 59 歲）。"
 ],
 [
  "種族與族裔",
  "人口普查不調查種族與族裔。改用「移民」：出生時不是法國籍、在外國出生的居民。45 個區的移民出生地沒有公布，以全國組成推估。"
 ],
 [
  "區的 GDP",
  "官方只公布到省（2024年）。本站依各區各行業的就業人數，把省的數字分攤到區，屬推估值。大區與全國為官方數字。"
 ],
 [
  "海外大區的所得與貧窮率",
  "瓜地洛普、馬丁尼克、法屬圭亞那與馬約特的生活水準及貧窮率沒有公布到區，圖層標示為灰色。"
 ],
 [
  "馬約特",
  "馬約特不在這次使用的人口普查結果內，只有人口、年齡、GDP、土地、天災與部分設施的數字；就業、通勤、學歷、住宅與房價都從缺。"
 ],
 [
  "阿爾薩斯與摩澤爾省的房價",
  "當地沿用不同的土地登記制度，不在政府的成交紀錄內。馬約特也沒有。聖羅蘭（圭亞那）成交太少，不列。"
 ],
 [
  "房租",
  "沒有各地實付租金的統計。改用政府委託推估的2025年刊登租金（每平方公尺，含管理費），比現有房客實付的高。"
 ],
 [
  "失業率",
  "各區沒有國際勞工組織定義的失業率。改用2023年人口普查中自認失業者的比例，會高出幾個百分點。"
 ],
 [
  "通勤時間",
  "人口普查沒有詢問。改用大眾運輸、步行與單車、在家工作的比例。"
 ],
 [
  "無健康保險比例",
  "全民健保涵蓋居民，沒有這個概念。改用家庭醫師可近性（醫療沙漠指標）。"
 ],
 [
  "家戶寬頻普及率",
  "沒有整理到區的家戶使用率。本站沒有替代圖層。"
 ],
 [
  "PM2.5 空氣品質",
  "本次沒有取得涵蓋全國的一致資料，圖層從缺。"
 ],
 [
  "天然災害損失金額",
  "沒有公布各地的金額。改用政府認定「天然災害」的市鎮次數；沒有申請的災情不會列入。"
 ],
 [
  "各軍事基地的人數與退伍軍人",
  "國防部只公布全國兵力。基地由本站挑選，位置為概略點位，並非完整清單。"
 ],
 [
  "地區間貨運流向",
  "沒有可直接取得的整理資料。改用國內航線旅客。民航總局不公布航空公司太少的月份，因此年旅客數由已公布的月份推估；公布不到 3 個月的航線不列。"
 ],
 [
  "礦場與油氣田",
  "法國本土已沒有大型金屬礦與煤礦，本站沒有收錄礦場、採石場與小型油田。"
 ],
 [
  "各區的農產量",
  "來源只公布到統計區，多為2016年以前的舊大區。每個圖示代表整個統計區，位置只是示意。"
 ],
 [
  "博物館與國家公園的入場人數",
  "本次無法取得可以逐一比較的公開數字。公園改依面積排序。"
 ],
 [
  "部分公路與鐵路",
  "科西嘉與海外大區的公路，以及科西嘉的鐵路不在官方線形資料內，由本站依主要城鎮連成示意路線。已移交各省管理的舊國道不列。"
 ],
 [
  "海外屬地",
  "新喀里多尼亞、法屬玻里尼西亞、聖馬丁、聖巴泰勒米、聖皮耶與密克隆、瓦利斯與富圖納不是大區，沒有畫在圖上。"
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
      <p>這是真實的法國，以策略遊戲的方式呈現。每個地塊、區與數字都來自公開資料，列於<i>資料來源</i>。政府沒有公布的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>製作方式</h4>
      <p>以法國官方的蘭伯特93投影（EPSG:2154）切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 6 公里、面積約 31 平方公里。每個六角格歸給格內土地占比最大的區。</p>
      <p>地圖的單位是<b>區（arrondissement）</b>，大小介於省與市鎮之間，大致相當於美國的郡。全國共 334 個：法國本土與科西嘉 320 個、海外 13 個，再加上不設區的馬約特，以整個大區計為 1 個。區名多半取自區公所所在的城市，因此「里昂」指的是里昂區，範圍比里昂市大得多。</p>
      <p><b>五個海外大區移位繪製</b>。瓜地洛普、馬丁尼克、法屬圭亞那、留尼旺與馬約特以相同比例尺畫在布列塔尼以西的虛線框內，實際位置遠在加勒比海、南美洲與印度洋。新喀里多尼亞、法屬玻里尼西亞等海外屬地不是大區，沒有收錄。</p>
      <p>巴黎近郊的幾個區面積很小，為了讓每一區都看得到、點得到，會比實際略大。面積與密度仍用官方界線計算。</p>
      <p><b>河流</b>取自 Natural Earth，共 ${data.world.rivers.length} 段主要河流。</p>
      <p>地圖上每個區都有一座城市，標示在其建成區最密集的一格。數字涵蓋整個區。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的區 · 點擊面板上的大區標籤開啟大區 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是位於當地的工作數，依工作地計算（2023年人口普查，含自營業者）。<b>金幣是國內生產毛額</b>（2024年）：官方只公布到省，本站再依各區各行業的就業人數分攤，因此區的數字是推估值；大區與全國為官方數字。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（國內生產毛額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>生活水準是家戶可支配所得依家庭人數調整後的每人每年中位數（2023年），已扣直接稅並計入社會給付。房價是2024至2025年住宅成交價的每平方公尺中位數。租金是2025年刊登租金的推估值，以 50 平方公尺的公寓計算月租；租金占所得比例＝月租 × 12 ÷ 生活水準中位數。</p>`,
    大區: () => `
      ${h2("terrain", "🗺️", "大區")}
      <p>點擊區面板上的大區標籤，或直接搜尋大區名稱，即可開啟大區面板。法國有 18 個大區：本土 12 個、科西嘉，以及 5 個海外大區。</p>
      <p><b>排名</b>（「18 個中第 3 名」）比較全部 18 個大區，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以區為單位，只有土地覆蓋是逐格計算。中灰色代表沒有資料。</p>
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
      <p>資源標示出大型電廠、儲能設施、葡萄酒產區、乳酪與主要農產。農作物與牲畜的圖示代表整個統計區。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但法國沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
