# 營業稅工作台 v2.39.0 候選版

本次修訂以 [PR #8](https://github.com/yung13yubabie/offline-html-tools/pull/8) 的 784f8c4 為基底。原候選版和主分支都標為 v2.38.0。使用 30 位合成客戶在候選版的緊湊模式重現了帳務清單重疊。第一列只有 34 px 高，內容需要 59 px。

## 操作與資料

| 位置 | 行為 | 檢查方式 |
| --- | --- | --- |
| 帳務處理 | 每列按內容決定高度，名稱和代號分欄，待補、待歸與延續標籤另起一列。 | 在緊湊、標準與舒適模式檢查長名稱和多枚標籤。 |
| 客戶庫 | 新增選填的申報方式，沿用原客戶備註並支援多行。「其他」可以填自訂值。未填的舊資料不推定申報方式。 | 手動編輯、重新開啟、貼上匯入並讀回完整備份。 |
| 本期工作、前期寄送 | 以客戶 ID 顯示最新資料，包括舊期別。清空客戶庫的值也會反映在畫面上。只有原客戶不存在時才讀取建立期別或加入客戶當下的快照。 | 核對清單、明細、搜尋、篩選與獨立備註。未回寫舊快照或變更寄送紀錄。 |
| 案件明細 | 依日期排序，同日依輸入順序排列。寬畫面上 2 至 4 筆橫向排列，其餘直向排列。數字表示紀錄順序，最新紀錄不代表結案。 | 檢查同日排序、最新節點、長說明及空白案件。 |
| 相關作業 | 初始化跨頁選單前先建立合約頁標題，讓同一客戶可沿工作、案件、合約等頁面往返。 | 跨頁定位、保留未儲存草稿與重新選擇目的地。 |

申報方式供辨識、搜尋和篩選使用，未更動稅額與費用公式。匯入客戶資料時，「備註」也可作為「客戶備註」的欄名。批量覆蓋遇到空白欄位會保留原值，要清空請從客戶庫編輯。客戶備註不會自動填入寄送備註或通知內容。

## 參考的公開專案

| 來源 | 採用的做法 |
| --- | --- |
| [Split.js](https://github.com/nathancahill/split/blob/master/packages/splitjs/README.md) | 為左右分欄保留合理的最小寬度，畫面不足時將清單改到明細上方。 |
| [Tablesaw](https://github.com/filamentgroup/tablesaw#stack-mode) | 窄螢幕將表格按客戶堆疊，欄名跟著內容顯示。 |
| [Redux](https://github.com/reduxjs/redux/blob/master/docs/usage/structuring-reducers/NormalizingStateShape.md) | 依客戶 ID 讀取客戶庫，保留既有期別資料。 |
| [TanStack Table](https://github.com/TanStack/table) | 將欄位篩選和全表搜尋套用到同一份資料，維持原本排序與篩選交集。 |
| [Ant Design](https://github.com/ant-design/ant-design/blob/master/components/timeline/index.en-US.md)、[MUI](https://github.com/mui/material-ui/blob/master/docs/data/material/components/timeline/timeline.md)、[Primer](https://github.com/primer/react/blob/main/packages/react/src/Timeline/Timeline.tsx) | 以有序清單、連線、節點和階段卡片呈現時間軸，最新階段同時使用文字與色彩標示。 |

以上做法以原生 HTML、CSS 和 JavaScript 實作。沒有載入遠端程式碼、字型或額外套件。

## 驗證入口

執行 `python3 tools/embed-vat.py --check` 確認來源與離線檔一致。專案瀏覽器測試入口為 `node tests/browser-smoke.cjs`，本次涉及 `vat-client-profile.browser.js`、`vat-samples.browser.js`、`vat-cases.browser.js` 及 `vat-workspace-system.browser.js`。畫面檢查使用隔離的合成樣本。

本機以 Playwright 1.62.1 的 Chromium 直接開啟離線檔。分組執行營業稅相關瀏覽器測試，修正後重跑失敗項目，合計 67 項通過。另用 41 位合成客戶、三種密度及 320、390、768、1024、1041、1280、1366、1920 px 八種寬度檢查列高與標籤邊界，24 組皆通過。未驗證真實客戶資料或實體手機。

跨頁檢查另修正了捨棄工作草稿後仍會重新帶入舊值的情況。測試在下載備份後會回到原頁繼續操作，也會核對租約通知實際使用的負號與儲存提示。未修改租約金額或通知計算。
