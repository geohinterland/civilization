// Keyboard & mouse cheat-sheet.
import { icon } from "../ui/icon.js";

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const MOD = isMac ? "⌘" : "Ctrl";

const ROWS = [
  ["移動", [
    [["拖曳", "←↑→↓", "WASD"], "平移地圖"],
    [["滾輪", "+", "–"], "放大與縮小"],
    [["雙擊"], "放大該處"],
    [["雙指"], "捏合縮放、拖曳平移（觸控）"],
    [["小地圖"], "點擊或拖曳以跳至該處"],
  ]],
  ["探索", [
    [["點擊陸地"], "開啟該處的市區町村"],
    [["面板上的都道府縣標籤"], "開啟所屬都道府縣"],
    [["/", `${MOD} K`], "搜尋都道府縣與市區町村"],
    [["L", "Shift L"], "下一個／上一個圖層"],
    [["圖例"], "將游標移到色階上或拖曳，只顯示該範圍"],
    [["R"], "顯示或隱藏資源"],
  ]],
  ["面板", [
    [["?"], "本說明"],
    [["Esc"], "依序關閉說明、搜尋、年鑑與面板"],
  ]],
];

export function initHelp() {
  const modal = document.getElementById("help");
  if (!modal) return { open() {}, close() {}, get isOpen() { return false; } };
  const card = modal.querySelector(".help-card");
  let restore = null;
  card.innerHTML = `
    <button class="icon-btn help-close" data-close aria-label="關閉說明">${icon("close", "✕", { size: 13 })}</button>
    <h2 id="help-title">${icon("help", "?", { size: 22 })}<span>操作方式</span></h2>
    <div class="help-cols">${ROWS.map(([title, rows]) => `
      <section><h3>${title}</h3>${rows.map(([keys, what]) => `
        <div class="help-row"><span class="keys">${keys.map((k) => `<kbd>${k}</kbd>`).join("")}</span><span>${what}</span></div>`).join("")}
      </section>`).join("")}</div>
    <p class="help-foot">每個數字都可追溯到公開資料，來源請見<b>年鑑</b>。本頁為 Andrej Karpathy 的 usaciv（MIT 授權）日本版，非官方作品，原作與原始碼：<a href="https://karpathy.ai/usaciv/" target="_blank" rel="noopener">karpathy.ai/usaciv</a>。</p>`;

  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    if (restore && document.contains(restore)) restore.focus();
    restore = null;
  };
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) close();
  });
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault(); // the only focusable control is the close button
    card.querySelector("[data-close]").focus();
  });

  return {
    open() {
      if (!modal.hidden) return;
      restore = document.activeElement;
      modal.hidden = false;
      card.querySelector("[data-close]").focus();
    },
    close,
    toggle() { modal.hidden ? this.open() : close(); },
    get isOpen() { return !modal.hidden; },
  };
}
