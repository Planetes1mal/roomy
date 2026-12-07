[English](../../README.md) | [简体中文](../../README.zh-CN.md) | 繁體中文

# Roomy

Roomy 是一款 Chrome 擴充功能，可以加寬 AI 聊天網站的對話區，並調整字型大小和間距，每個網站的設定分開儲存。它的舊名是 Wider Gemini。

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-安裝-4285F4)](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=zh-tw)
[![GitHub Release 4.0.0](https://img.shields.io/badge/release-v4.0.0-blue)](https://github.com/Planetes1mal/roomy/releases/tag/v4.0.0)
[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](../../LICENSE)

![Roomy 加寬前後的同一段 ChatGPT 對話](../images/hero.zh-TW.png)

## 功能

- **對話寬度**：以像素或視窗百分比設定寬度。可以拖曳滑桿、直接輸入數值，或點選 5 個寬度快捷值之一。選擇 **原樣** 時，網站維持自己的寬度。
- **字型大小和間距**：訊息字型大小可在 75% 到 200% 之間調整，標題、程式碼和表格會跟著一起縮放。間距可以選擇 **緊湊** 或 **更緊湊**，也可以選擇 **自訂**，分別設定行高和段距。
- **時間軸**：頁面右側的時間軸會為你傳送的每則訊息放一個標記。滑鼠移到標記上可以預覽該則訊息，點一下就會跳過去。標記也支援鍵盤操作。
- **每個網站各自設定**：寬度、寬度快捷值、滑桿範圍和閱讀設定，每個網站各存一份。彈出視窗頂端的開關（例如 **在 Gemini 啟用 Roomy**）可以只在單一網站關閉 Roomy，頁面會回到原本的版面。設定會保留，重新開啟後就會恢復。

在設定頁中，你還可以讓自己傳送的訊息也使用完整的對話寬度、在 Gemini 上讓程式碼長行自動換行，以及把外觀設為淺色、深色或跟隨系統。彈出視窗和設定頁支援英文、簡體中文、繁體中文、日文、韓文和西班牙文。

字型大小和間距維持預設值時，網站原本的文字版面不會改變。

## 支援的網站

| 網站 | 寬度 | 字型大小和間距 | 時間軸 |
| --- | --- | --- | --- |
| [Gemini](https://gemini.google.com/) | 支援 | 支援 | 支援 |
| [ChatGPT](https://chatgpt.com/) | 支援 | 支援 | 支援 |
| [Claude](https://claude.ai/) | 支援 | 支援 | 支援 |
| [DeepSeek](https://chat.deepseek.com/) | 支援 | 支援 | 使用 DeepSeek 內建的 |
| [Gemini Notebook](https://notebook.google.com/) | 支援 | 不支援 | 支援 |
| [Grok](https://grok.com/) | 支援 | 支援 | 支援 |
| [Google AI Mode](https://www.google.com/search?udm=50) | 支援 | 不支援 | 不支援 |

安裝後，Gemini 立即可用。其他 6 個網站需要先授權：在其中任一個網站開啟彈出視窗，點選 **在所有網站啟用**，再於 Chrome 的對話框中允許。如果只想授權目前的網站，請點選 **只在這個網站啟用**。

Roomy 調整的是這些網站在 Chrome 分頁中的網頁，透過 Chrome 安裝的網站應用程式也包括在內。桌面版應用程式和 Chrome 內建的 Gemini 面板不受影響。

## 安裝

到 [Chrome 線上應用程式商店](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=zh-tw)安裝 Roomy。如果你已經安裝了 Wider Gemini，Chrome 會自動將它更新為 Roomy，並保留你的設定。

GitHub 上的最新版本是 4.0.0。Chrome 線上應用程式商店的更新時間可能與 GitHub 不同。

<details>
<summary>手動安裝 GitHub 發佈的 ZIP</summary>

1. 到 [GitHub Releases](https://github.com/Planetes1mal/roomy/releases) 下載最新正式版的 `roomy-*.zip`。
2. 解壓縮到一個會長期保留的資料夾，確認裡面有 `manifest.json`。
3. 開啟 `chrome://extensions/`，開啟 **開發人員模式**。
4. 點選 **載入未封裝項目**，選取解壓縮後的資料夾。

手動安裝的版本不會自動更新。要更新時，請用新版本的檔案取代舊檔案，再重新載入擴充功能。

</details>

## 隱私權

Roomy 不會發出任何網路要求，也不會收集任何資料，沒有統計、追蹤或遠端設定。設定儲存在 Chrome 的擴充功能儲存空間中，只有在你開啟 Chrome 同步功能時，才會同步到其他裝置。

Roomy 只會在你允許的網站上讀取和調整網頁。Gemini 的存取權會隨安裝一起取得。ChatGPT、Claude、DeepSeek、Grok、Google AI Mode 和 Gemini Notebook 的存取權為選用，Chrome 會先詢問你。你隨時可以在 Chrome 的擴充功能設定中移除某個網站的存取權。

時間軸會讀取你自己傳送的訊息文字，在同一個頁面上顯示預覽。Roomy 不會儲存或傳送這些文字。

各項權限的用途請參閱[隱私權政策](https://planetes1mal.github.io/roomy/?lang=zh-TW#/privacy)。

## 說明與回報問題

[說明頁](https://planetes1mal.github.io/roomy/?lang=zh-TW#/help)介紹每項設定，以及頁面顯示不正常時該怎麼做。說明頁也有[英文版](https://planetes1mal.github.io/roomy/?lang=en#/help)和[簡體中文版](https://planetes1mal.github.io/roomy/?lang=zh-CN#/help)。點選彈出視窗底部的 **說明** 也可以開啟。

遇到問題時，請依照以下步驟回報：

1. 在彈出視窗中點選 **設定**，開啟 **診斷**。
2. 點選 **產生報告**，檢查內容後點選 **複製報告**。報告不包含對話、網址和標題。
3. 建立一則[問題回報](https://github.com/Planetes1mal/roomy/issues/new?template=bug-report.yml)，貼上報告，並寫下重現問題的步驟。

附上螢幕截圖前，請先移除其中的私人內容。

## 從原始碼建置

需要 Node.js 24 或以上版本。

```sh
git clone https://github.com/Planetes1mal/roomy.git
cd roomy
npm ci
npm run build
```

建置結果位於 `dist/`。開啟 `chrome://extensions/`，開啟 **開發人員模式**，點選 **載入未封裝項目**，選取 `dist` 資料夾。

執行 `npm run dev` 後，每次修改程式碼都會自動重新建置。接著重新載入擴充功能，再重新整理網站的分頁。

## 參與貢獻

歡迎回報問題、改善翻譯，以及提交範圍明確的小修正。較大的功能請先開 Issue 討論。要執行哪些檢查、如何新增網站，請參閱 [CONTRIBUTING.md](../../CONTRIBUTING.md)（英文）。

## 授權條款

Roomy 採用 [MIT 授權條款](../../LICENSE)。

### 第三方內容

擴充功能內附以下字型，依 [SIL 開放字型授權 1.1](https://openfontlicense.org/)（OFL）使用。授權檔案會隨擴充功能一起發佈。

| 字型 | 用途 | 授權檔案 |
| --- | --- | --- |
| Funnel Sans 和 Funnel Display | 彈出視窗和設定頁的文字 | [`fonts/OFL-Funnel.txt`](../../fonts/OFL-Funnel.txt) |
| Noto Sans SC，只保留介面用到的漢字 | 彈出視窗和設定頁的簡體中文 | [`fonts/OFL-NotoSansSC.txt`](../../fonts/OFL-NotoSansSC.txt) |
| Noto Sans TC，只保留介面用到的漢字 | 彈出視窗和設定頁的繁體中文 | [`fonts/OFL-NotoSansTC.txt`](../../fonts/OFL-NotoSansTC.txt) |

`website/` 中的官網使用 MIT、ISC 和 Apache-2.0 授權的 npm 套件，其中包括 [Lucide](https://lucide.dev/) 圖示；也使用 Funnel、Noto Sans SC、Noto Sans TC、霞鶩文楷和霞鶩文楷 TC 字型，皆為 OFL 1.1。
