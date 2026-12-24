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
  ["市區町村的 GDP", "日本只公布到都道府縣（縣民經濟計算）。改用經濟普查的 2020 年純附加價值，不含政府機關與個人農家，全國合計約 336 兆日圓。東京都港區高達 54.8 兆日圓，其中 40 兆屬於醫療與社會福利業，很可能是總部在當地的年金管理機構把 2020 年度的投資收益計入，不代表當地的醫療活動；全國的醫療業產值也因此偏高。"],
  ["退伍軍人", "沒有各地退職自衛隊員的統計，整項從缺。"],
  ["駐留人數與國防支出", "防衛省沒有公布各地或各基地的人數與支出。地圖只標示由本站挑選的 67 處主要據點與 6 處演習場，並非完整清單。"],
  ["家戶寬頻普及率", "沒有市區町村的數字。改用在家工作的比例。"],
  ["無健康保險比例", "日本全民都有健康保險，沒有這個概念。改用每 10 萬人的醫師數。"],
  ["心理困擾、孤獨感與宜居度", "沒有可以逐一比較市區町村的調查，整項從缺。"],
  ["貧窮率", "沒有市區町村的貧窮率。改用領取生活保護的人口比例，而且只公布到都道府縣，同一都道府縣數值相同。"],
  ["家戶所得中位數", "沒有市區町村的中位數。改用總務省的平均課稅所得（每位納稅義務人，2024年度）。"],
  ["房價", "沒有市區町村的平均房價。改用住宅用地每平方公尺的平均地價，不含房屋。4 個町村沒有調查點。"],
  ["682 個人口較少的町村", "住宅土地統計調查不公布這些地方的房租、通勤時間與空屋率，因此留白，全都是人口較少的町村。"],
  ["各地的宗教信仰", "宗教團體數只公布到都道府縣；申報的信徒數重複計算嚴重，合計超過總人口，因此改以團體數比較。"],
  ["各地的天災損失", "消防廳只公布到都道府縣，收錄 2018 至 2024 年。日本沒有美國那種「重大災害宣告」次數。"],
  ["財政力指數", "東京 23 個特別區由都統籌財政，沒有各區可比較的指數，因此留白。"],
  ["福島縣的 6 個町村", "2015 年國勢調查時因核災撤離而幾乎沒有居民，無法計算十年成長率。"],
  ["細懸浮微粒", "測站沒有設在每個市區町村，沒有測站的地方由鄰近測站推估；12 個離島太遠，留白。"],
  ["礦場、油田與氣田", "沒有收錄含產量的公開清單。日本的產量很小，改為增加稻米、蔬菜、水果、茶、花卉與畜牧等農業圖示。"],
  ["發電廠", "沒有單一且完整的名單。2013 年以後啟用的陸上風場收錄不完整，生質能電廠與電池沒有收錄。核能與火力包含停機中但尚未廢止的機組。"],
  ["大學研發經費與國家公園遊客", "沒有整理成可以逐一比較的公開表格。公園改依面積排序，大學由本站挑選 15 所，不是排名。"],
  ["貿易路線的金額", "國土交通省只公布都道府縣之間的公噸數（2021年度），沒有金額，也沒有市區町村之間的數字。"],
  ["漁港", "各漁港的卸魚量沒有收錄。"],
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
      <p>這是真實的日本，以策略遊戲的方式呈現。每個地塊、市區町村與數字都來自公開資料，列於<i>資料來源</i>。少數項目政府沒有公布，本站以推估值補上，並一律標明「推估」。</p>
      <h4>製作方式</h4>
      <p>以蘭伯特正形圓錐投影繪製，切割成 ${data.world.grid.cols}×${data.world.grid.rows} 個六角格，每格對角寬 ${+(data.world.grid.radius * 2 * (data.world.km_per_unit || 0.1055)).toFixed(2)} 公里。每個六角格歸屬其中心所在的市區町村，太小而分不到中心點的則取最近的一格。1,741 個市區町村都在圖上，包含東京的 23 個特別區；政令指定都市（例如橫濱、大阪）以整個市計算，不再細分行政區。這個層級大致相當於美國的郡。</p>
      <p><b>南方島嶼移近繪製</b>：奄美、沖繩、先島、大東與小笠原離本土很遠，因此移到虛線框內，框內的大小與本土相同，但位置不是真實位置。硫磺島、南鳥島等沒有一般居民的遠方島嶼沒有畫出。</p>
      <p><b>領土爭議</b>：擇捉島、國後島、色丹島與齒舞群島由日本主張、俄羅斯實際管轄，沒有日本的統計資料，因此只畫出輪廓。竹島（獨島）與尖閣諸島（釣魚臺列嶼）面積太小、沒有一般居民，沒有畫出。這些畫法只反映有沒有資料，不代表任何立場。</p>
      <p><b>河流</b>依國土數值情報的河道繪製，共 34 條主要河流。</p>
      <p>地圖上每個市區町村都有一座城市，標示在其建成區最密集的一格。數字涵蓋整個市區町村。</p>
      <h4>操作方式</h4>
      <p>拖曳或用方向鍵／WASD 平移 · 滾輪、+/– 或雙擊縮放 · 點擊任何陸地開啟該處的市區町村 · 點擊面板上的都道府縣標籤開啟都道府縣 · 按 / 或 ⌘K 搜尋 · 按 L 切換圖層 · 按 R 顯示或隱藏資源 · 按 ? 查看所有快速鍵 · 按 Esc 關閉。</p>
      <p>網址會隨時記錄你目前看到的內容（圖層、選取項目與視角）；使用<i>分享</i>可複製連結或下載圖片。</p>`,
    產出: () => `
      ${h2("y-production", "⚙️", "產出")}
      <p>把《文明帝國》式的產出對應到真實指標。<b>糧食、生產力、科技與文化</b>計算的是在當地場所工作的人數，按工作地而非居住地計算。<b>金幣是純附加價值</b>：當地民間事業所在 2020 年創造的價值，不含政府機關與個人農家。日本沒有公布市區町村的 GDP。</p>
      <p>行業別人數取自經濟普查（2021年6月），農林漁業改用國勢調查。少數市區町村的部分行業因保密而沒有數字。</p>
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? "（純附加價值）" : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>生活與住宅</h4>
      <p>課稅所得是每位納稅義務人的平均值（總務省，2024年度）。地價是住宅用地每平方公尺的平均價格（2026年），租金是租屋家戶的平均月租（2023年）。房租占所得比例＝月租 × 12 ÷ 課稅所得，只能粗略參考。</p>`,
    都道府縣: () => `
      ${h2("terrain", "🗺️", "都道府縣")}
      <p>點擊市區町村面板上的都道府縣標籤，或直接搜尋都道府縣名稱，即可開啟都道府縣面板。全國分為 1 都（東京）、1 道（北海道）、2 府（京都、大阪）與 43 縣。</p>
      <p><b>排名</b>（「47 個中第 3 名」）比較 47 個都道府縣，1 為最大。</p>`,
    地形: () => {
      const t = data.w?.tables || resolveTables(data.world.tables);
      const hasCover = Array.isArray(data.world.cover);
      const row = (x) => `<tr><td class="nm">${x.color ? `<span class="swatch" style="background:${esc(x.color)}"></span>` : ""}${
        COVER_ICON[x.key] ? icon(COVER_ICON[x.key], "", { size: 15 }) + " " : ""}<b>${esc(x.name)}</b></td><td>${esc(x.rule || "")}</td></tr>`;
      return `
      ${h2("terrain", "🗺️", "地形")}
      <p>每個六角格取其內部海拔取樣（Copernicus DEM）的平均值。地勢依這些取樣的平均海拔與崎嶇度（標準差）判定，陰影則依與相鄰六角格的海拔差計算，光線來自西北方。</p>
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
      <p>圖層依單一指標為地圖重新著色。所有圖層都以市區町村為單位，只有土地覆蓋類是逐格計算；生活保護、宗教團體與天然災害只有都道府縣的數字，同一都道府縣顏色相同。中灰色代表沒有資料。</p>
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
      <p>資源標示出大型電廠，以及稻米、蔬菜、水果、畜牧等產值最高的市區町村。電廠畫在實際位置，離岸風電場畫在海上。各類型的收錄標準請見其說明。縮小時，六角格只顯示排名最高的資源；放大可看到更多。按 <b>R</b> 可顯示或隱藏。</p>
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
      <p>這張地圖仿照美國版製作。以下是美國版有、但日本沒有公開，或沒有同等細緻程度的資料，以及本站的替代做法。</p>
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
