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

- **寬度**：在 Gemini、ChatGPT、Claude、DeepSeek、Google AI Mode 和 NotebookLM 上，以像素（`px`）或視窗百分比（`%`）設定對話寬度。可以拖曳滑桿、輸入數值，或點選 5 個寬度快捷值之一。選擇 **原樣** 時，網站使用自己的寬度。每個網站分別儲存寬度、寬度快捷值和滑桿範圍。
- **依網站開關**：彈出視窗頂端的開關，例如 **在 Gemini 啟用 Roomy**，可以在目前網站關閉 Roomy，頁面會恢復原來的版面。Roomy 會保留這個網站的設定，重新啟用後照常生效。遇到尚未辨識的頁面版面時，頁面維持原來的寬度，彈出視窗會加以說明。
- **字型大小和間距**：在 Gemini、ChatGPT、Claude 和 DeepSeek 上，訊息字型大小可調到 75% 到 200%，標題、程式碼和表格會依比例一起調整。間距可以選擇 **緊湊** 或 **更緊湊**，也可以選擇 **自訂**，分別設定行高和段距。
- **時間軸**：在 Gemini、ChatGPT、Claude 和 NotebookLM 上，頁面右側的時間軸會為你的每則訊息放一個標記。指向標記可以預覽訊息，點一下就會跳過去。標記也支援鍵盤操作。長對話最多顯示目前訊息附近的 20 個標記。ChatGPT 和 Claude 會在你捲動時記住訊息，不會自動掃描歷史訊息。DeepSeek 使用網站內建的導覽功能。可以在設定頁依網站關閉時間軸。
- **Gemini 程式碼自動換行**：較長的程式碼會在對話區內換行顯示。ChatGPT 保留每個程式碼區塊內建的換行按鈕。Claude 沒有換行按鈕，長行會在程式碼區塊內橫向捲動。DeepSeek 會自行替程式碼換行。
- **我的訊息使用完整寬度**：讓你傳送的訊息和回覆一樣，靠左對齊並使用完整的對話寬度。
- **介面語言**：英文、簡體中文、繁體中文、韓語、日語和西班牙語。預設跟隨瀏覽器，也可以在設定頁選擇。韓語、日語和西班牙語採用機器輔助翻譯，歡迎母語者改進。

設定會自動儲存，並套用至這個網站已開啟的頁面。閱讀設定維持預設值時，網站原本的字型大小、間距、程式碼格式和訊息版面都不會改變。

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
2. 安裝後，Gemini 立即可用。在其他 5 個網站上，彈出視窗會先顯示 **在所有網站啟用**。點選它，再於 Chrome 的對話框中允許。Chrome 只詢問一次，5 個網站一起授權，之後彈出視窗會顯示寬度控制項。
3. 在支援的網站上，彈出視窗依序顯示這個網站的開關（例如 **在 ChatGPT 啟用 Roomy**）、對話寬度、字型大小、行距與段距。在其他頁面，彈出視窗會列出 6 個網站，點選即可開啟。
4. 設定一次就不常改的項目，請點選彈出視窗底部的 **設定**。設定頁會在新分頁開啟。

設定頁中每個網站都有自己的區塊，可以開關時間軸、讓你的訊息使用完整寬度、在 Gemini 上開啟程式碼自動換行，以及修改寬度快捷值和滑桿範圍。每個網站的 `px` 和 `%` 各有一組數值。**一般** 中是介面語言，**診斷** 用來產生回報問題時使用的設定報告。還有網站尚未授權時，設定頁頂端也會顯示 **在所有網站啟用**。

在 NotebookLM 筆記本中，Roomy 會加寬訊息，並讓輸入框與訊息對齊。展開來源或 Studio 時，對話可用的空間會變小。點選時間軸上的標記，即可跳到筆記本中對應的提問。

在 Google 搜尋選擇 AI Mode 並開啟對話。Roomy 會一起調整回答和追問框，並為來源連結保留空間。一般搜尋與 Chrome 新分頁維持原來的版面。Google AI Mode 僅支援寬度設定。

更新後，之前開啟的分頁可能仍在執行舊版 Roomy。這時彈出視窗會提示重新整理，點選 **重新載入分頁** 即可。

彈出視窗底部的 **說明** 會開啟 Roomy 官方網站上的說明頁，網址是 `planetes1mal.github.io/roomy`。說明頁介紹每項設定，以及頁面顯示不正常時該怎麼做。

Roomy 會調整這 6 個網站的網頁，也支援透過 Chrome 安裝的對應網站應用程式。桌面應用程式和 Chrome 內建的 Gemini 面板維持原樣。在 Claude 上，Roomy 只調整對話頁和新對話頁。專案、設定、Claude Code 和分享頁維持原樣，Roomy 也從不改動 Artifacts 面板中的內容。在 DeepSeek 上，Roomy 只調整對話頁和新對話頁。

## 隱私權

Gemini 存取權限為必要。ChatGPT、Claude、DeepSeek、Google AI Mode 和 NotebookLM 的存取權限為選用：只有在你點選 **在所有網站啟用** 之後，Chrome 才會詢問，而且會在同一個對話框中一起詢問。Roomy 使用 `activeTab` 在開啟彈出視窗時辨識目前網站，使用 `storage` 儲存偏好，使用 `scripting` 註冊並補注入頁面指令碼。Roomy 不會發出任何網路要求，不收集或上傳對話內容，也沒有統計或追蹤服務。

Roomy 會將偏好設定儲存在 Chrome 的擴充功能儲存空間中。能否跨裝置同步取決於瀏覽器的同步設定。詳見[隱私權說明](../PRIVACY.md)。

## 本機開發

Roomy 以 TypeScript 撰寫，並使用 esbuild 打包，需要 Node.js 24。

```bash
git clone https://github.com/Planetes1mal/roomy.git
cd roomy
npm ci
npm run build
```

建置結果位於 `dist/`。在 `chrome://extensions/` 開啟 **開發人員模式**，點選 **載入未封裝項目**，選取 `dist` 資料夾。執行 `npm run dev` 可在每次修改後自動重新建置，之後重新載入擴充功能並重新整理受影響的網站頁面。

執行 `node scripts/test.js --skip-packaging` 會建置 `dist/` 並執行單元檢查，不產生 ZIP。瀏覽器與發佈檢查見[貢獻指南](../../CONTRIBUTING.md)，版面規則見[工程與相容性說明](../engineering.md)。

## 回報問題與貢獻

遇到問題時，點選彈出視窗中的 **設定**，開啟 **診斷**。點選 **產生報告**，檢查一遍後點選 **複製報告**，再連同操作步驟貼到 [Issue](https://github.com/Planetes1mal/roomy/issues/new/choose) 中。分享螢幕截圖前請移除私人資訊。歡迎提交 Pull Request。

如果 Roomy 對你有幫助，可以在 GitHub 點一個 Star，讓更多人發現它。

Star 完全自願。想接收版本通知，請使用儲存庫的 **Watch → Custom → Releases** 設定，參見 [GitHub 通知說明](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications)。

本專案採用 [MIT 授權條款](../../LICENSE)。
