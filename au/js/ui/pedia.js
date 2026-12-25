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
  ["地方政府區的 GDP", "澳洲統計局只公布各州的生產毛額（2024–25會計年度，列在州面板），沒有各地方政府區的數字。全圖的「金幣」改用居民的個人總所得，因此礦區等地創造的產值不會顯示在礦場所在地。也沒有各產業的產值。"],
  ["PM2.5 空氣品質", "沒有涵蓋全國各行政區的一致資料，圖層從缺。"],
  ["通勤時間與距離", "人口普查沒有詢問通勤時間，通勤距離也沒有取得。改用大眾運輸通勤比例；通勤工具則有完整資料。"],
  ["以工作地計算的就業人數", "本次取得的是居民的行業（依居住地），不是工作地。上班族集中的市中心會被低估，輪班飛往礦區的工人則算在住家所在地。來源只有 19 個行業大類，沒有更細的產業。"],
  ["2021年普查受疫情影響", "2021年8月普查當時，雪梨、墨爾本與坎培拉正在封鎖，在家工作比例偏高、大眾運輸通勤偏低。"],
  ["貧窮率", "沒有各行政區的貧窮率。改用生活在低所得、仰賴政府津貼家庭的兒童比例。16 歲以下兒童不到 50 人的行政區不列，因為算出的比例不可靠。"],
  ["無健康保險比例", "全民健保（Medicare）涵蓋居民，沒有這個概念。改用有長期病症的比例，並增加心理健康圖層。"],
  ["家戶寬頻普及率", "2021年普查已不再詢問。改用在家工作的比例。"],
  ["各地重大災害與損失金額", "沒有各行政區的災害損失金額。改用2019年7月以來的叢林大火燒燬範圍。各州通報完整程度不同，北領地2021至2024年幾乎沒有資料。"],
  ["房價", "53 個行政區的交易太少，沒有公布獨棟房價中位數。房價為2023–24年度，房租為2021年普查，都比目前的水準低。"],
  ["州與全國的中位數", "個人所得、房價與房租的州與全國數字，是由各行政區中位數依人數、交易量或租屋戶數加權平均，屬於近似值。"],
  ["各軍事基地與各州的駐軍、文職人數", "國防部沒有公布。改用普查時住在當地的現役軍人；人數太少的 144 個行政區留白。沒有歷年數字。"],
  ["保護區比例", "66 個行政區沒有公布數字。"],
  ["礦場產量與油氣田", "只有礦場位置與主要礦產，沒有各礦場產量。海上油氣田位在圖外，沒有收錄。"],
  ["漁港", "沒有取得各漁港的漁獲量。"],
  ["港口進出口拆分", "各港噸數為各港務公司最近一個年度的總吞吐量，沒有進出口之分，年度也不完全相同。墨爾本、波塔尼、肯布拉、阿得雷德、沃爾科特、波特蘭、達爾文、懷阿拉、德文波特與伯尼查不到可比較的公噸數，只標示位置。"],
  ["國際線旅客與航空貨運", "機場只有國內定期航班旅客，沒有國際旅客與貨運量。"],
  ["貿易路線", "沒有地區之間的貨運流向。改用國內航線的旅客人次。"],
  ["大學學生人數", "2024年的分校數字本次無法取得，使用2016年，目前的人數與排名都可能不同。"],
  ["國家公園遊客與大學研發經費", "沒有單一年度可以比較的公開數字。公園改依面積、大學改依學生人數排序。"],
  ["外部領地與外島", "聖誕島、科科斯群島、諾福克島、傑維斯灣與豪勳爵群島沒有畫在圖上。"],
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
      <p>這是真實的澳洲，以策略遊戲的方式呈現。每個地塊、行政區與數字都來自公開資料，列於<i>資料來源</i>。政府沒有公布的項目，以性質相近的資料代替，並列在<i>缺少的資料</i>。</p>
      <h4>製作方式</h4>
      <p>以澳洲阿爾伯斯等積投影（EPSG:3577）切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格寬約 17 公里、面積約 250 平方公里。每個六角格歸給格內土地占比最大的行政區。544 個行政區都在圖上：新南威爾斯 129 個、維多利亞 80 個、昆士蘭 78 個、南澳 71 個、西澳 137 個、塔斯馬尼亞 29 個、北領地 19 個，首都領地沒有地方政府，視為 1 個。這個層級大致相當於美國的郡。</p>
      <p><b>大城市被放大了</b>。澳洲的都會行政區遠小於一個六角格，為了讓每一區都看得到、點得到，每區至少分到一格，因此雪梨、墨爾本、伯斯與阿得雷德一帶會比實際大，部分行政區的位置往外偏移，多數在 45 公里以內。托雷斯海峽群島與伍拉賓達偏移較多（約 100 與 76 公里）。面積與密度仍用官方數字計算。</p>
      <p>行政區採用2021年的界線，讓人口普查與後來的數字可以對照。內陸與部分州沒有設立地方政府的地區，以「未設政府地區」表示。巴布亞紐幾內亞與印尼的海岸只畫出輪廓。</p>
      <p><b>河流</b>取自 Natural Earth，共 79 條主要河流。內陸河流多半只在雨後才有水。</p>
      <p>地圖上每個行政區都有一座城市，標示在其建成區最密集的一格。數字涵蓋整個行政區。雪梨市、墨爾本市、伯斯市、阿得雷德市等首府只包含市中心的市政府轄區，不是整個都會區；布里斯本則涵蓋大半個都會區，因此人口看起來最多。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的行政區 · 點擊面板上的州標籤開啟州 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是住在當地、從事相關行業的居民人數，按居住地而非工作地計算。<b>金幣是居民的個人總所得</b>（2021–22會計年度，不含政府津貼）：澳洲沒有公布地方政府區的生產毛額，所以用所得代替。</p>
      <p>行業別人數取自2021年人口普查。飛往礦區輪班的工人算在住家所在地。各州的生產毛額列在州面板。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（居民總所得）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>個人所得是有所得者的年度總所得中位數（2022–23會計年度，不含政府津貼）。房價是獨棟成屋交易價的中位數（2023–24會計年度），租金是2021年普查的每週租金中位數。租金占所得比例＝週租 × 52 ÷ 個人所得，兩者年度不同，只能粗略參考。</p>`,
    州: () => `
      ${h2("terrain", "🗺️", "州")}
      <p>點擊行政區面板上的州標籤，或直接搜尋州名稱，即可開啟州面板。澳洲有 6 個州，另有北領地與首都領地 2 個領地，本站一併稱為州。</p>
      <p><b>排名</b>（「8 個中第 3 名」）比較 6 個州與 2 個領地，1 為最大。</p>`,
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以行政區為單位，只有土地覆蓋與叢林大火是逐格計算。中灰色代表沒有資料。</p>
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
      <p>資源標示出大型電廠、儲能設施、營運中的礦場與主要農產區。農牧業標示在產量或頭數最多的地區中心。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但澳洲沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
