# 營業稅工作台設計規則

目前 v2.17 的全域規則與紙張編輯設計見 [MASTER.md](vat-2.17/MASTER.md)，[互動線框](vat-2.17/wireframes.html) 可離線開啟。下方保留 v2.14 設計來源紀錄。

本輪使用 [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)；工作區安裝於 `/workspace/.agents/skills/ui-ux-pro-max`，上游提交 `6ae86f61f520d6ca229d2f40e070410638c908c5`。參照 `SKILL.md` 的設計系統、可讀字級、表單標籤、對比、鍵盤及減少動態規則。

設計系統查詢為 `financial admin dashboard`，設定 variance 3、motion 2、density 7。採用已核對符合工具情境的 Minimalism & Swiss Style：以格線、字級、留白和資料標籤建立層級。搜尋同時產出的行銷 Landing 版型不適合本工具，不採用；工作流程仍依實際帳務操作設計。

- 使用裝置內建中文字型與等寬數字，不新增網路字體或套件執行依賴。
- 淺色以白色、灰藍表面及深藍文字為主；深色獨立定義表面、文字與邊線對比，狀態使用文字和顏色共同表示。
- 主要內容以 16px 為基準；客戶摘要保留可讀的地址、聯絡人、聯絡方式與金額，標籤與資料分開，不再壓成細小的連續句子。
- 客戶庫記帳費標明為基本資料參考，本期收入和本期費用分別標示，避免誤認當期金額。
- 同一套間距、輸入框、按鈕、狀態與卡片規則套用今日、日曆、客戶、本期、帳務、通知、匯出、備份與設定頁。
- 使用短暫的顏色與透明度過渡；動態不承載必要資訊，支援減少動態。
- 表單錯誤留在畫面，保留已填內容。換期、切換客戶及開啟會重載的管理操作遵守未儲存提示。
- 列印與 PDF 版面使用原本的獨立樣式，螢幕樣式不得污染紙張輸出。

來源檔為 `vat/workbench.css`、`vat/workbench-ui.js`；透過 `python3 tools/embed-vat.py` 內嵌到成品。實際驗證範圍另記於 TEST_REPORT.md。

## 2026-12-13 候選版（未驗收）
- 緊湊、標準、舒適三種螢幕密度；列印獨立。原生 CSS / JavaScript，無執行期依賴。
- 待辦可調寬、最大化，保留原生模態與未儲存保護；日曆橫向操作；案件進度說明獨占一行，外部明細分欄。
- 本期工作四步驟移至母頁籤下方，保留原控制項及草稿。候選分支需通過純回歸、Chromium 及人工驗收，不得直接合併 main。

- 個人房東：年度、雙月、單月篩選，契約預計租金與實際給付分開；批次只在確認實際扣取後補實扣空欄，不新增付款或表示已繳納。
- 租約總表新增租賃地址及出租方欄位；案件、租約新增獨立完整明細報表，沿用原列印欄位設定。長明細分行；仍需實際 PDF 驗證。

- 案件已存進度收合、新增／編輯展開；同一案件進度與備註同層分欄。密度在窄螢幕可由設定頁切換，桌面保留頂欄入口。
- 明細項目可依資料群組選擇；客戶與出租方聯絡資料預設不列印。保留既有版面欄位設定，所有選取僅影響輸出。

## 2026-12-13 第二輪｜依實際區域重新設計（候選）
- [PatternFly primary-detail](https://www.patternfly.org/patterns/primary-detail/design-guidelines/)：個人租約使用主從式期間導覽，桌面窄期別欄及寬核對區；容器不足時改為上方期別列。客戶清單使用主從式選取而非等寬卡片。
- [PatternFly data list](https://www.patternfly.org/components/data-list/design-guidelines/)：一致的緊湊資料列、獨立名稱整行、代號與不換行狀態、財務數字另列，選取色與鍵盤焦點明確。以客戶欄容器而非全視窗決定重排，依實際頂部位置測量清單可用高度。
- [Carbon data table specifications](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/specifications)：表頭與資料欄共用 grid，32/40/48px 級別操作密度、右對齊數值、各自選取和批次操作。保留大額數字與長名稱，不用放大文字、過度留白或加卡片模擬設計。
- 所得稅扣繳繳款書與二代健保補充保費繳款單，分成兩個獨立核對區。實際給付只登錄一次，每一項的實扣、單據金額、日期、參考編號與核對狀態分開。沒有單據金額不得標記已核對，未核對不自動推定已付款。舊紀錄未有單據欄位者原樣保留。
- 不引入第三方執行期依賴或整套 UI framework；將上游布局與資料表互動模式實際改寫到現有原生 HTML/CSS/JS、維持單一離線成品。以上尚待候選 CI 與使用者驗收。

## 2026-12-13 全領域工作台（候選）
- [Tabler page headers](https://docs.tabler.io/ui/layout/page-headers)：在原有頁首整合名稱、主要操作、次要操作，不新增無意義卡片。所有 11 個頁面套用共享垂直節奏與控制項尺寸；依 main 實際可用寬度切換工作區結構，不依螢幕名稱硬判斷。
- [PatternFly primary-detail](https://www.patternfly.org/patterns/primary-detail/design-guidelines/)：客戶／期別為導覽，資料與動作留在主要明細區。帳務與本期工作共用主從比例，列印使用獨立紙張畫布。[Carbon data table](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/specifications)：列高與表頭、動作欄、選取批次分離，不靠放大或縮小字體假裝密度。
- 新增單一「相關作業」入口，使用原有 11 個目的頁與原有未存草稿防護，同一客戶以 ID 定位案件、合約、本期、帳務、日曆、客戶庫、案件／合約完整列印。其他功能頁維持原有查詢條件。沒有第二份來源資料或新資料庫。
- [全站互動地圖與驗收](vat-2.41/interaction-map.md)。新增全頁 8 個寬度、路由連通、同客戶往返、草稿拒絕和截圖測試；必須以候選 CI 實際結果驗收。未執行外部 Skill CLI、未安裝第三方 runtime；實作為原生 HTML/CSS/JS 改寫上游模式。
