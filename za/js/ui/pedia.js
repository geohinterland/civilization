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
  "各市鎮的 GDP",
  "官方只公布到省。市鎮的數字由本站把2024年各省各行業的產值，依正式就業與人口分攤而來，屬推估值，不能當成官方統計引用。"
 ],
 [
  "家戶所得與貧窮率",
  "2022年人口普查沒有公布所得，各市鎮也沒有最新的貧窮率。改用正式工作的月薪、納稅人的課稅所得、非正式住屋與免學費學校學生比例。"
 ],
 [
  "非正式就業",
  "約 350 萬人從事非正式工作（占就業的兩成），沒有各市鎮的數字。因此各地的行業與工作人數只計有報稅的正式就業。"
 ],
 [
  "各市鎮目前的失業率",
  "季度調查只公布省與 8 個都會。「失業率」圖層中，其他市鎮顯示所屬省份的數字；「失業率（2011年）」才有各市鎮自己的數字，但年代已久，並有 18 個市鎮從缺。"
 ],
 [
  "房價與房租",
  "沒有各市鎮的房價金額或房租。只有 8 個都會的房價指數漲幅，其他市鎮為灰色。"
 ],
 [
  "2022年普查的品質",
  "普查時有三成多的人漏計，靠事後抽查校正。部分市鎮的人口增減、語言與出生地可能失真，學界對此仍有爭論。"
 ],
 [
  "人口群體的年份不一",
  "能取得的各市鎮資料中，82 個市鎮為2022年普查，130 個為2011年普查；馬拉穆萊萊（柯林斯・沙巴內市鎮）沒有資料，為灰色。"
 ],
 [
  "宗教",
  "2022年普查有詢問宗教，但沒有取得各市鎮的數字，因此沒有宗教圖層。"
 ],
 [
  "通勤方式",
  "沒有各市鎮的統計。市民畫面改放住屋類型：正式住宅、鐵皮屋等非正式住屋、傳統住屋與其他。"
 ],
 [
  "醫師、病床與愛滋病毒",
  "只公布到區（由數個市鎮組成），因此同一區各市鎮數值相同；只計公立醫療，不含私人醫師與醫院。阿平頓一帶沒有醫師數字。"
 ],
 [
  "流失的自來水",
  "約三分之一的市鎮沒有可用的數字，為灰色。"
 ],
 [
  "犯罪",
  "依警察局位置歸到市鎮，轄區可能跨越界線；沒有報案的案件不在內。"
 ],
 [
  "農作物與牲畜",
  "最近一次完整的商業農業普查是2017年，只公布到省的主要品項。圖示代表整個省。自給農戶（約 246 萬戶）的產量不在內。"
 ],
 [
  "礦產量",
  "沒有各礦的產量。礦場數取自2012年的清單，之後沒有開放的更新版本，部分礦場可能已關閉，也缺少新礦。"
 ],
 [
  "港口的進出口分項",
  "只有總噸數。"
 ],
 [
  "民營機場",
  "只收錄南非機場公司經營的 9 座。蘭塞里亞、克魯格姆普馬蘭加、理查茲灣等機場沒有一致的旅客統計。各機場的貨運量也沒有收錄。"
 ],
 [
  "地區間貨運流向",
  "沒有可取得的資料，貿易大師改放2022年普查的跨省遷徙。"
 ],
 [
  "實際可用的發電量",
  "地圖上是裝置容量。老舊燃煤機組常因故障與檢修停機，實際可用的容量低得多。"
 ],
 [
  "各基地的駐軍人數",
  "沒有公開的整理資料。只列國防部各計畫的員額。"
 ],
 [
  "愛德華王子群島",
  "南非在南冰洋的馬里恩島與愛德華王子島距離本土約 1,800 公里，沒有常住居民，沒有畫在地圖上。"
 ],
 [
  "賴索托與史瓦帝尼",
  "兩國是獨立國家，畫成鄰國，沒有資料。"
 ],
 [
  "天然災害",
  "沒有整理到市鎮的水災、乾旱紀錄。野火以衛星火點代替。"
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
      <p>這是真實的南非，以策略遊戲的方式呈現。每個地塊、市鎮與數字都來自公開資料，列於<i>資料來源</i>。政府沒有公布的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>製作方式</h4>
      <p>以亞爾伯斯等積圓錐投影切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 6.5 公里、面積約 37 平方公里。每個六角格歸給格內土地占比最大的市鎮。</p>
      <p>地圖的單位是<b>市鎮（municipality）</b>，共 ${data.world.counties.length} 個：8 個大都會（如約翰尼斯堡、開普敦），以及 205 個地方市鎮。市鎮有自己的議會，負責供水、供電與道路，面積通常很大，包含城鎮、農場與荒野，大致相當於美國的郡。本站用市鎮的主要城鎮當作名稱，因此「波羅克瓦尼」指的是整個波羅克瓦尼市鎮。</p>
      <p><b>三個首都</b>：行政首都普利托利亞（茨瓦尼大都會）、立法首都開普敦、司法首都布隆方丹（曼岡大都會）。最大的城市約翰尼斯堡不是首都，是豪登省的省會。</p>
      <p><b>賴索托</b>完全被南非包圍，<b>史瓦帝尼</b>位在東北邊境。兩國都是獨立國家，畫成鄰國，沒有資料。愛德華王子群島在南方約 1,800 公里外的海上，沒有畫出。</p>
      <p>2022年普查漏計了三成多的人，是歷年最高，官方以事後抽查校正。全國總數較可靠，個別市鎮的增減與組成則可能失真。</p>
      <p>省與市鎮界線：南非市鎮劃界委員會2018年劃界，經聯合國人道事務協調廳（OCHA）COD-AB 整理，<a href="https://creativecommons.org/licenses/by/3.0/igo/deed.zh-hant" target="_blank" rel="noopener">CC BY-IGO</a>。資料經本站對齊六角格並簡化。</p>
      <p><b>河流</b>取自 Natural Earth，共 ${data.world.rivers.length} 段主要河流。</p>
      <p>地圖上每個市鎮都有一座城市，標示在主要城鎮所在的六角格。數字涵蓋整個市鎮。地名採臺灣常用譯名，其餘依原文音譯。</p>
      <h4>族群用語</h4>
      <p>南非的官方統計分為非洲黑人、有色人種（Coloured）、印度裔與亞裔、白人四個群體，由受訪者自己認定。這套分類源自種族隔離時期，1994年民主化後保留下來，用來追蹤與改善不平等。本站照官方用語翻譯。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的市鎮 · 點擊面板上的省標籤開啟省 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是位於當地的正式工作數（2024年，稅務資料，換算為全職），<b>金幣是生產毛額</b>（2024年，蘭特）。GDP 官方只公布到省，本站再依各市鎮各行業的正式就業與人口分攤，因此市鎮的數字是推估值；省與全國為官方數字。約 350 萬名非正式就業者沒有各市鎮的數字，不在內。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（國內生產毛額）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>月薪是當地正式工作的中位數（2024年，依工作地）。納稅人所得是平均課稅所得（2025稅務年度，依居住地），只有約一成四的居民是納稅人。南非沒有各市鎮的房租與房價，因此以<b>電費</b>代替：一般家庭每月用 350 度電的帳單（2026／27年度）；負擔比例則以 500 度電費 ÷ 月薪計算。金額都以蘭特（R）表示。</p>`,
    省: () => `
      ${h2("terrain", "🗺️", "省")}
      <p>點擊市鎮面板上的省標籤，或直接搜尋省名稱，即可開啟省面板。南非有 9 個省，1994年由原本的 4 個省與 10 個「黑人家園」重劃而成。各省有民選議會，主要負責教育與醫療。人口最多的豪登省面積最小；面積最大的北開普省人口最少。東開普省的省會比紹位在東倫敦所屬的水牛城大都會內，因此省會標在東倫敦。</p>
      <p><b>排名</b>（「9 個中第 3 名」）比較全部 9 個省，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以市鎮為單位，只有樹林、灌木叢、草地、農田、裸地與建成區是逐格計算；醫師、病床與愛滋病毒只公布到區，同一區各市鎮相同。中灰色代表沒有資料。</p>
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
      <p>資源標示出大型電廠、儲能設施與礦區，以及葡萄酒、博士茶、柑橘等名產的產地。礦區把相鄰的同類礦場合成一個圖示。農作物與牲畜的圖示代表整個省。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但南非沒有公布，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
