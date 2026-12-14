# 營業稅工作台 v2.42.0 · 到期通知與自有據點

## 通知怎麼用

- 在「通知／模板 → 即將到期」選客戶。預設沿用各合約提前月數，亦可查看今天至 30、60 或 90 天內到期的有效合約。尚未生效、已過期、已續約、已結案及自有據點均排除。手動查詢與今日待辦分開，關閉待辦提醒的有效合約也可手動選取。
- 選取客戶庫的聯絡人，勾選同一客戶要合併的合約。預覽帶入客戶、聯絡人稱呼、客戶地址，以及每份合約的名稱、地址及期間。聯繫方式供本人核對，不附加到訊息。缺少起日只列到期日，缺少聯絡人則用客戶名稱稱呼。
- 調整範圍、客戶、聯絡人或勾選項目會重新產生內容。請先選妥再編輯，按「複製通知」後自行貼到慣用通訊工具。「存入紀錄」將同一則文字寫入各份已選合約。工作台不寄信或發送訊息。
- 單筆可從「管理合約 → 通知紀錄 → 即將到期」製作，也能從即將到期合約展開後的「到期通知」開啟。單筆可提前準備，儲存時會一併儲存合約變更。
- 客戶資料或已選合約若遭其他分頁更新，請重新整理核對。合併留存使用同一筆 IndexedDB 交易，任一筆核對失敗即取消整批。

## 自有據點與導覽

「租約與合約」單筆或批量新增時，出租對象選「自有」，起訖日可留空。有填日期也不產生到期或調租提醒。既有租約若已建立租金明細、發票或月份給付紀錄，轉為自有時請保留原租期以便核對。已有續約關聯時請另建自有據點。

按 Ctrl+K 或 ⌘K 開啟「快速找」，可搜尋客戶或切到「功能」搜尋 11 個工作區與到期通知。左右鍵切換分頁，上下鍵選擇結果，Enter 開啟。原有未儲存變更確認仍生效。

更新前請先匯出備份。新版備份若含自有據點、到期通知或多月發票，請用新版工作台開啟。公司發票與個人給付次數見 [v2.41.0 說明](vat-workbench-v2.41.0.md)。

## 實作參考與驗證

使用原生 HTML、CSS 和 JavaScript 實作以下操作方式。所有程式內嵌到單一 HTML，執行時無需連線或下載套件。

- [Carbon DataTable](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/DataTable.tsx) 的全選、部分勾選與數量提示用於合約清單。
- [GOV.UK Summary list](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/summary-list/template.njk) 的定義清單用於收件資料核對。
- [kbar](https://github.com/timc1/kbar) 的全域搜尋入口與 [WAI-ARIA Tabs](https://github.com/w3c/aria-practices/blob/main/content/patterns/tabs/examples/tabs-automatic.html)、[React Aria Tabs](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Tabs.tsx) 的焦點與選取狀態用於客戶和功能切換。

測試位置為 `tests/vat-contracts.cjs` 和 `tests/vat-contracts.browser.js`。以合成客戶驗證日期、提醒、跨客戶隔離、單份與多份通知、備份及窄螢幕。用 `python3 tools/embed-vat.py --check` 檢查內嵌來源。
