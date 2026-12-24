# 巨量資料精算部 · 第 8 版

## 開始遊戲

用瀏覽器開啟專案根目錄的 **index.html**。Three.js、圖片和音效程式都已內嵌，離線也能玩，無須安裝 Node.js。

左上角的「中／EN」可隨時切換繁體中文和英文，保留目前的選取與進度。瀏覽器允許儲存時，下次開啟會沿用上次的語言。滑過或點一下 GitHub 圖示即可展開作者小卡，點帳號會另開 [@fabio7621](https://github.com/fabio7621) 的個人頁。

1. 點辦公桌上的電腦開機，翻閱資料夾並選一份工作。
2. 拖曳鍵盤上的黑色軌跡球移動放大鏡，推到邊緣並按住，數字區會跟著移動。放開即停。也可直接用手指或滑鼠拖曳數字區，或用方向鍵。滑鼠滾輪上下捲動，搭配 Shift 鍵可左右移動，觸控板支援雙向捲動。
3. 依照目標順序逐顆點選數字，每一步只能往上、下、左、右相鄰的位置移動。已選的數字保持放大發亮，再點可以退回。「提示」可隨時開關，開啟後可用「定位」找下一顆。
4. 點指定分類箱或按數字鍵 1 到 5。順序和箱號都正確就加 5%。完成 20 組後，最新獎品會自動擺在鍵盤左側。點獎盃可更換展示品。

## 桌面互動

- 進度達到 10% 會得到橡皮擦，25% 會得到編織指套。兩件小物會擺在鍵盤前，切換資料夾或再次挑戰都會保留。
- 回到座位點一下獎品即可近看，再點可讓它輕轉。點「返回座位」回到原本視角。
- 試著點一下筆筒、風景相框或文件盤。桌燈可以開關，桌上的手冊可查閱操作說明。
- 在無法使用 WebGL 2 的瀏覽器，部分桌上物件會改用光影和聲音回應。裝置若啟用減少動態效果，會省略小物動畫。

線上版和離線版的進度各自儲存在瀏覽器，不會自動同步。建議固定使用同一個瀏覽器和檔案位置。移動檔案、使用私密瀏覽或清除瀏覽器資料，都可能讓你讀不到原本的進度。

## 修改與部署

用 VS Code 開啟 `project/` 即可編輯。第 8 版延用第 6 版的數字密度與放大鏡範圍。

```
project/
├── index.html          頁面樣板
├── assets/             圖片
├── src/
│   ├── main.js         程式入口：Three.js 辦公室、視角與場景互動
│   ├── style.css       樣式
│   ├── scene/          辦公室 3D 模型（model.js）
│   ├── desk/           桌面互動與獎品（deskPlay、perkObjects、deskPrizes、awards）
│   ├── refinement/     數字區、移動、放大鏡、軌跡球與工作進度（refinement、fieldMotion、magnifier、trackball、archive）
│   ├── terminal/       電腦終端畫面（console、terminal）
│   └── shared/         繪圖、音效、語言與作者小卡（drawings、audio、i18n、profile）
├── tests/              測試，入口是 test.mjs
└── scripts/            建置腳本（build、build-offline）
```

- `project/dist/` 是已建置的網站。可用 Live Server 開啟其中的 `index.html`，或將整個 `dist/` **裡面的內容**上傳到靜態網站根目錄，保留 `assets/` 的相對位置。

如有修改，請在本說明所在的資料夾開啟終端機，使用 Node.js 和 npm 執行以下指令。首次安裝套件需要網路。本包使用 Node.js 24 測試。

```sh
cd project
npm ci
npm test
npm run build
npm run build:offline
```

`npm run build` 更新網站版的 `dist/`，最後一行會重新產生上一層的 `PLAY.html`。GitHub Pages 使用根目錄的 `index.html`，要更新網站時，請用新建置的 `PLAY.html` 取代這個檔案，保留 `project/index.html` 作為樣板。

壓縮檔附有套件鎖定檔和 Three.js 授權文件，未附 `node_modules/`、Git 歷史、私人主機設定或個人遊戲存檔。
