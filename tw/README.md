# 臺灣文明：用策略遊戲看真實的臺灣

改作自 Andrej Karpathy 的 [usaciv](https://karpathy.ai/usaciv/)，依 MIT 授權改作，授權全文見 `LICENSE.txt`。非官方作品。

資料來自臺灣政府公開資料，以及 ESA WorldCover、Terrain Tiles 等開放資料。各項資料的年份與來源見網頁右上角的「年鑑」。

## 部署到 GitHub Pages

1. 把這個資料夾**裡面的**所有檔案上傳到儲存庫最上層，讓 `index.html` 直接出現在儲存庫首頁。
2. 到 Settings > Pages，Source 選 Deploy from a branch，Branch 選 `main` 和 `/ (root)`，按 Save。
3. 等一兩分鐘，網址是 `https://你的帳號.github.io/儲存庫名稱/`。

不需要編譯。

## 在自己的電腦上開啟

在此資料夾執行 `python3 -m http.server 8000`，再開啟 http://localhost:8000 。

字型為 Noto Serif TC 的子集（SIL Open Font License 1.1，見 `fonts/OFL.txt`）。
