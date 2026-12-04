[English](../../README.md) | [简体中文](../../README.zh-CN.md) | 繁體中文

# Roomy

原名 **Wider Gemini**。

用來調整 Gemini、ChatGPT、Claude、DeepSeek、Google AI Mode 和 NotebookLM 對話寬度與閱讀版面的 Chrome 擴充功能。每個網站分別記住各自的設定。

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-安裝-4285F4)](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=zh-tw)
[![GitHub Release 3.4.2](https://img.shields.io/badge/release-v3.4.2-blue)](https://github.com/Planetes1mal/roomy/releases/tag/v3.4.2)
[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](../../LICENSE)

同一段完整的 Gemini 對話、相同的視窗大小：使用 Roomy 將對話寬度分別設為 700px 和 1200px。

<p>
  <a href="../images/conversation-before.png"><picture><source media="(prefers-color-scheme: dark)" srcset="../images/readme/width-700-dark.png"><img alt="700px 寬度的完整 Gemini 對話頁面" src="../images/readme/width-700-light.png" width="49%"></picture></a>
  <a href="../images/conversation-after.png"><picture><source media="(prefers-color-scheme: dark)" srcset="../images/readme/width-1200-dark.png"><img alt="1200px 寬度的同一完整 Gemini 對話頁面" src="../images/readme/width-1200-light.png" width="49%"></picture></a>
</p>

## 功能

- **調整寬度**：在 Gemini、ChatGPT、Claude、DeepSeek、Google AI Mode 或 NotebookLM 上以像素（`px`）或視窗比例（`%`）設定寬度。每個網站分別儲存寬度範圍和快捷值。
- **依網站啟用或暫停**：關閉網站名稱旁的開關後，頁面會恢復原來的版面。Roomy 會保留這個網站的設定，你仍可編輯。只想關閉加寬功能時，關閉寬度開關即可。遇到尚未辨識的版面時，Roomy 會保留原本的寬度，並在彈出視窗中提示目前頁面尚未支援。
- **調整字型大小和間距**：在 Gemini、ChatGPT、Claude 和 DeepSeek 上，字型大小可調到原來的 75%–200%，標題、程式碼和表格維持原有比例。要縮小間距，可以調整閱讀密度，也可以手動設定行高和段落間距。
- **訊息導覽**：在 Gemini、ChatGPT、Claude 和 NotebookLM 上，點選對話右側的刻度即可跳到自己傳送的訊息。刻度支援簡短預覽與鍵盤操作。長對話最多顯示目前訊息附近的 20 個刻度。ChatGPT 和 Claude 會在你捲動時記住帶有穩定識別碼的訊息，不會自動掃描歷史訊息。可在彈出視窗中依網站關閉訊息導覽。DeepSeek 使用網站內建的導覽功能。
- **任務預設**：一步套用閱讀、寬螢幕或大字設定，並可還原該網站套用前的設定。
- **Gemini 程式碼自動換行**：較長的程式碼會在對話區內換行顯示。ChatGPT 保留程式碼區塊內建的換行按鈕；Claude 沒有換行按鈕，長行在程式碼區塊內橫向捲動；DeepSeek 會自行替程式碼換行。
- **使用者訊息填滿寬度**：讓自己的訊息和回覆一樣，靠左對齊並使用完整的對話寬度。
- **介面語言**：英文、簡體中文、繁體中文、韓語、日語和西班牙語。預設跟隨瀏覽器，也能手動選擇。韓語、日語和西班牙語採用機器輔助翻譯，歡迎母語者改進。

設定會自動儲存，並套用至所選網站已開啟的頁面。ChatGPT、Claude 和 DeepSeek 的閱讀設定維持預設值時，不改變原生字型大小、間距、程式碼格式和使用者訊息樣式。

## 安裝

在 [Chrome 線上應用程式商店](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=zh-tw)點選 **加到 Chrome** 即可安裝。已經在用 Wider Gemini 的話，Chrome 會自動更新為 Roomy，並保留你的設定。

GitHub 版本與 Chrome 線上應用程式商店的更新時間可能不同。若要使用 3.4.2，請依下方方式安裝對應的 GitHub 正式版。

<details>
<summary>手動安裝</summary>

1. 到 [GitHub Releases](https://github.com/Planetes1mal/roomy/releases) 下載最新正式版的 `roomy-*.zip`。
2. 解壓縮至固定位置，確認資料夾內有 `manifest.json`。
3. 開啟 `chrome://extensions/`，開啟右上角的 **開發人員模式**。
4. 點選 **載入未封裝項目**，選取剛才解壓縮的資料夾。

手動安裝的候選版不會自動升級。要換成正式版，請用正式版檔案取代候選版檔案，再重新載入擴充功能。

</details>

## 使用

1. 開啟 [Gemini](https://gemini.google.com/)、[ChatGPT](https://chatgpt.com/)、[Claude](https://claude.ai/)、[DeepSeek](https://chat.deepseek.com/)、[Google AI Mode](https://www.google.com/) 或 [NotebookLM](https://notebook.google.com/)，點選瀏覽器工具列中的 Roomy 圖示。
2. 在支援的網站上，彈出視窗會直接開啟該網站的設定。在其他頁面，先從列表中選擇網站。選擇 `px` 或 `%` 後，拖曳寬度滑桿或點選一個快捷值。
3. 在 Gemini、ChatGPT、Claude 和 DeepSeek 的網站設定頁，用 **−** 和 **+** 調整字型大小，進入 **閱讀設定** 調整間距。在 Gemini 的設定頁還可以開啟程式碼自動換行。ChatGPT 保留每個程式碼區塊內建的換行按鈕，Claude 和 DeepSeek 的程式碼區塊維持原樣。

在 NotebookLM 筆記本中，Roomy 會加寬訊息並讓輸入框與訊息內容對齊。展開來源或 Studio 時，對話寬度會隨剩餘空間調整。點選右側刻度即可跳到對應的提問。

在 Google 搜尋選擇 AI Mode 並開啟對話。Roomy 會一起調整回答欄和追問框，為右側來源保留空間。一般搜尋與 Chrome 新分頁維持原版面。Google AI Mode 僅支援寬度設定。

新安裝後，彈出視窗會從工具列圖示處自動開啟一次，列出可加入的網站。點選 ChatGPT、Claude、DeepSeek、Google AI Mode 或 NotebookLM 旁的 **允許** 並在 Chrome 的提示中確認，即可啟用該網站。更新到新增了網站的版本時不會彈出任何內容，只在工具列圖示上顯示「新」標記，下次開啟彈出視窗後消失，清單裡的新網站會標示「新」。授權之前，該網站會留在「可加入的網站」分組中，並保留同一個按鈕。

開啟 **範圍與快捷值** 可以調整滑桿範圍，編輯快捷值的寬度和名稱。離開欄位時會自動儲存。每個網站分別儲存 `px` 和 `%` 的五個快捷值。介面語言可在網站列表底部切換。

使用**任務預設**可以一步切換版面：Gemini 有長文閱讀、表格、程式碼和大字四種，ChatGPT、Claude 和 DeepSeek 有長文閱讀、寬螢幕（表格與程式碼）和大字三種。點選一列即可套用所示數值並開啟對話寬度。**復原上次套用**可在本機恢復該網站套用前的版面，關閉彈出視窗後仍可使用。具體數值及還原範圍見[閱讀指南](../guides/reading-layout.zh-TW.md)。

網站列表底部的 **說明與回報** 提供疑難排解，也可以預覽並複製診斷設定。Roomy 支援上述六個網站的網頁，也支援透過 Chrome 安裝的對應網站應用程式。原生桌面應用程式和 Chrome 內建的 Gemini 面板維持原樣。在 Claude 和 DeepSeek 上，Roomy 只調整對話頁和新對話頁。Claude 的專案、設定、Claude Code 和分享頁，以及 Artifacts 面板裡的內容都維持原樣。

## 隱私權

Gemini 存取權限為必要。ChatGPT、Claude、DeepSeek、Google AI Mode 和 NotebookLM 的存取權限為選用：只有在彈出視窗中點選該網站旁的 **允許** 後，Chrome 才會要求授權。擴充功能使用 `activeTab` 在開啟工具列彈出視窗時辨識目前網站，使用 `storage` 儲存偏好、`scripting` 註冊並補注入內容指令碼。不收集或上傳對話內容，也沒有統計或追蹤服務。

Roomy 會將偏好設定儲存在 Chrome 的擴充功能儲存空間中。能否跨裝置同步取決於瀏覽器的同步設定。詳見[隱私權說明](../PRIVACY.md)。

## 本機開發

本專案使用原生 JavaScript、HTML 和 CSS，無須安裝相依套件或建置。

```bash
git clone https://github.com/Planetes1mal/roomy.git
```

在 `chrome://extensions/` 開啟 **開發人員模式**，點選 **載入未封裝項目**，選取儲存庫資料夾。修改程式碼後，重新載入擴充功能並重新整理受影響的網站頁面。

內部迭代可執行 `node scripts/test.js --skip-packaging`，執行現有單元檢查而不產生 ZIP。瀏覽器與發佈檢查見[貢獻指南](../../CONTRIBUTING.md)，版面規則見[工程與相容性說明](../engineering.md)。

## 回報問題與貢獻

遇到問題，可在彈出視窗的 **說明與回報** 中複製診斷設定，並附上操作步驟提交 [Issue](https://github.com/Planetes1mal/roomy/issues/new/choose)。分享螢幕截圖前請移除私人資訊。歡迎提交 Pull Request。

如果 Roomy 對你有幫助，可以在 GitHub 點一個 Star，讓更多人發現它。

Star 完全自願。想接收版本通知，請使用儲存庫的 **Watch → Custom → Releases** 設定，參見 [GitHub 通知說明](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications)。

本專案採用 [MIT 授權條款](../../LICENSE)。
