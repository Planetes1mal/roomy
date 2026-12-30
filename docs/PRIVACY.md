# Privacy Policy

**Effective date:** December 30, 2026

This policy describes how the **Roomy** browser extension, formerly named Wider Gemini (“Extension”, “we”, “us”), handles information when you use it. It is provided in English, Simplified Chinese and Traditional Chinese; all three sections have the same meaning.

---

## English

### 1. Who we are

Roomy (formerly Wider Gemini) is an open-source Chrome extension that adjusts layout and styling on [Google Gemini](https://gemini.google.com/), [ChatGPT](https://chatgpt.com/), [Claude](https://claude.ai/), [DeepSeek](https://chat.deepseek.com/), [Grok](https://grok.com/), [Google AI Mode](https://www.google.com/) and [Gemini Notebook](https://notebook.google.com/). It is distributed through the Chrome Web Store and other channels chosen by the publisher.

### 2. Information the Extension processes

The Extension **does not** collect, sell, or transmit your personal data, chat content, or browsing history to us or to analytics services for the Extension’s own purposes.

**Local settings.** The Extension uses the browser’s extension storage API (`chrome.storage`, including sync where your browser profile supports it) only to save **your preferences**, such as each site's width, slider range, width shortcuts, text size and spacing, on or off switch and Timeline, plus Gemini's code-wrap option and your interface language. That data is managed by your browser and remains under your control.

After installation or an update, the Extension also saves a marker in `chrome.storage.local` for each newly supported website that still needs access. The marker records whether it came from an installation or an update, so the toolbar badge appears once. Opening the popup or granting access to the site clears its marker.

**Site access.** Gemini access (`https://gemini.google.com/*`) is required. Access to ChatGPT (`https://chatgpt.com/*`), Claude (`https://claude.ai/*`), DeepSeek (`https://chat.deepseek.com/*`), Grok (`https://grok.com/*`), Google AI Mode (`https://www.google.com/*`) and Gemini Notebook (`https://notebook.google.com/*`) is optional. Roomy requests it only when you click **Turn on for all sites** in the popup or on the settings page, or **Only this site** on the popup's access card. **Turn on for all sites** makes Chrome ask once for every one of these sites that still needs access; **Only this site** asks for the current site alone. On Chrome 133 and later, while a site still needs access, Roomy also asks Chrome to offer it in Chrome's own site access controls for each open tab. Roomy makes no such request for Google AI Mode, so pages on www.google.com show no offer. Roomy cannot read which page a tab shows: Chrome shows the offer only on the other optional sites and grants nothing until you accept. You can remove access to a site at any time in Chrome's extension settings. The Extension inspects page structure and applies CSS only on permitted sites. `activeTab` identifies the current site when you open the toolbar popup. The `scripting` permission registers Roomy's bundled scripts on the sites you allow and restores missing scripts in those sites' open tabs when the Extension starts, installs or updates, when site access changes, and when the popup or settings page finds a tab without them. `storage` saves preferences. No browsing-history `tabs` permission is requested. On Google, Roomy checks the Search homepage and results page for an AI conversation layout. Ordinary search keeps its original appearance.

**Timeline previews.** On Gemini, ChatGPT, Claude, Grok and Gemini Notebook, the Timeline reads text from your own messages and displays a preview in the same page. Roomy does not save that text, transmit page content, or keep a history of the pages you visit. Roomy uses this data only for its conversation layout and Timeline features. Its use of user data complies with the Chrome Web Store User Data Policy, including the [Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use/).

**Optional settings report.** Under **Diagnostics** on the settings page, **Create report** shows the Extension version, browser name and version, platform, interface language, which optional websites have access, and each website's on or off switch, Timeline switch, width, range and reading settings on your device. It excludes conversations, page URLs, titles and browsing history. Roomy sends nothing automatically. **Copy report** puts the displayed text on your clipboard. You choose whether to share it in a public GitHub issue.

**Network.** The Extension makes no network requests. It loads only files bundled with it. **Help** and **Report a problem** in the popup and **Help and feedback** on the settings page open Roomy's website in a new tab. GitHub Pages hosts that website, and [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) covers that visit.

### 3. Third parties

Google operates Gemini, Google AI Mode, Gemini Notebook and Chrome; OpenAI operates ChatGPT; Anthropic operates Claude; DeepSeek operates DeepSeek; xAI operates Grok. Their handling of data is governed by [Google’s policies](https://policies.google.com/), [OpenAI’s privacy policy](https://openai.com/policies/privacy-policy/), [Anthropic’s privacy policy](https://www.anthropic.com/legal/privacy), [DeepSeek’s privacy policy](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html), [xAI’s privacy policy](https://x.ai/legal/privacy-policy), and your browser settings. The Extension does not add its own remote tracking or advertising SDKs.

### 4. Children’s privacy

The Extension is not directed at children under 13 (or the age required in your jurisdiction). We do not knowingly collect personal information from children through the Extension.

### 5. Changes

We may update this policy when the Extension’s behavior or legal requirements change. The effective date at the top will be revised when we do.

### 6. Contact

If you have questions about this policy or the Extension, open an issue in the project's GitHub repository.

---

## 简体中文

### 1. 主体说明

**Roomy**（原名 Wider Gemini）是一款开源 Chrome 扩展，用于调整 [Google Gemini](https://gemini.google.com/)、[ChatGPT](https://chatgpt.com/)、[Claude](https://claude.ai/)、[DeepSeek](https://chat.deepseek.com/)、[Grok](https://grok.com/)、[Google AI Mode](https://www.google.com/) 和 [Gemini Notebook](https://notebook.google.com/) 网页上的版式与样式。扩展通过 Chrome 应用商店及发布者选择的其他渠道分发。

### 2. 扩展处理的信息

本扩展**不会**出于自身功能目的，向开发者或第三方分析服务收集、出售或传输您的个人数据、对话内容或浏览记录。

**本地设置。** 扩展仅通过浏览器提供的扩展存储接口（`chrome.storage`，在您的浏览器配置支持时含同步）保存**您的偏好设置**，例如各网站的宽度、滑杆范围、常用宽度、字号和间距、启用开关和时间线，以及 Gemini 的代码换行选项和界面语言。数据由浏览器管理，并由您本人控制。

安装或更新后，扩展还会在 `chrome.storage.local` 中为每个仍需授权的新支持网站保存一个标记，记录这次是新安装还是更新，让工具栏角标只出现一次。打开弹窗或允许访问该网站后，相应标记即被删除。

**网站访问范围。** Gemini 访问权限（`https://gemini.google.com/*`）为必选。ChatGPT（`https://chatgpt.com/*`）、Claude（`https://claude.ai/*`）、DeepSeek（`https://chat.deepseek.com/*`）、Grok（`https://grok.com/*`）、Google AI Mode（`https://www.google.com/*`）和 Gemini Notebook（`https://notebook.google.com/*`）的访问权限为可选。仅当您在弹窗或设置页点击 **在全部网站启用**，或在弹窗的授权卡片上点击 **只在这个网站启用** 时，Roomy 才会请求这些权限。**在全部网站启用** 会让 Chrome 一次询问所有仍需授权的网站，**只在这个网站启用** 只询问当前网站。在 Chrome 133 及以上版本中，只要还有网站未授权，Roomy 还会请 Chrome 在每个已打开标签页的网站访问控件里提供授权入口。Google AI Mode 除外，因此 www.google.com 的网页不会显示这个入口。Roomy 无法读取标签页打开的是哪个网页：Chrome 只在其他可选网站显示这个入口，在您同意之前不会授予任何权限。您可以随时在 Chrome 的扩展设置中取消某个网站的访问权限。扩展只在已获授权的网站检查页面结构并注入 CSS 等调整。`activeTab` 用于在打开工具栏弹窗时识别当前网站。`scripting` 权限用于在您允许的网站上注册扩展自带的脚本，并在扩展启动、安装或更新时，在网站访问权限变化时，以及在弹窗或设置页发现标签页缺少脚本时，为这些网站已打开的标签页补注入缺失的脚本。`storage` 用于保存偏好。不申请读取浏览记录的 `tabs` 权限。获得 Google 授权后，Roomy 在搜索首页和结果页识别 AI 对话布局，普通搜索保留原样。

**时间线预览。** 在 Gemini、ChatGPT、Claude、Grok 和 Gemini Notebook 上，时间线会读取您自己的提问文字，并在当前页面显示预览。Roomy 不保存这些文字，不传输页面内容，也不记录您访问过的网页。Roomy 仅为对话排版和时间线处理这些数据，并遵守 Chrome 应用商店用户数据政策及其中的 [Limited Use 要求](https://developer.chrome.com/docs/webstore/program-policies/limited-use/)。

**可选的设置报告。** 在设置页的 **诊断** 中点击 **生成报告**，扩展会在本机显示扩展版本、浏览器名称和版本、平台、界面语言、哪些可选网站已获授权，以及各网站的启用开关、时间线开关、宽度、范围和阅读设置，不包含对话、页面网址、标题或浏览记录。扩展不会自动发送任何内容。**复制报告** 仅将已显示的文本放入剪贴板。是否将其分享至公开的 GitHub Issue，由您自行决定。

**网络。** 本扩展不发出任何网络请求，只加载扩展自带的文件。弹窗里的 **帮助** 和 **报告问题**，以及设置页的 **帮助与反馈**，会在新标签页打开 Roomy 官网。官网由 GitHub Pages 托管，这次访问适用 [GitHub 隐私声明](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)。

### 3. 第三方

Gemini、Google AI Mode、Gemini Notebook 与 Chrome 由 Google 运营，ChatGPT 由 OpenAI 运营，Claude 由 Anthropic 运营，DeepSeek 由深度求索运营，Grok 由 xAI 运营；相关数据处理受 [Google 政策](https://policies.google.com/)、[OpenAI 隐私政策](https://openai.com/policies/privacy-policy/)、[Anthropic 隐私政策](https://www.anthropic.com/legal/privacy)、[DeepSeek 隐私政策](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html)、[xAI 隐私政策](https://x.ai/legal/privacy-policy)及您的浏览器设置约束。本扩展不内置额外的远程追踪或广告 SDK。

### 4. 儿童隐私

本扩展不面向未满 13 周岁（或您所在地法律规定的最低年龄）的儿童。我们不会通过本扩展故意收集儿童的个人信息。

### 5. 变更

当扩展行为或适用法律要求变化时，我们可能更新本政策；更新时会修改文首的生效日期。

### 6. 联系方式

如对本政策或扩展有疑问，可通过项目在 GitHub 上维护的 Issue 渠道反馈。

---

## 繁體中文

### 1. 主體說明

**Roomy**（原名 Wider Gemini）是一款開源的 Chrome 擴充功能，用於調整 [Google Gemini](https://gemini.google.com/)、[ChatGPT](https://chatgpt.com/)、[Claude](https://claude.ai/)、[DeepSeek](https://chat.deepseek.com/)、[Grok](https://grok.com/)、[Google AI Mode](https://www.google.com/) 和 [Gemini Notebook](https://notebook.google.com/) 網頁上的版面與樣式。本擴充功能透過 Chrome 線上應用程式商店及發布者選擇的其他管道散布。

### 2. 擴充功能處理的資訊

本擴充功能**不會**基於自身功能目的，向開發者或第三方分析服務收集、販售或傳輸您的個人資料、對話內容或瀏覽紀錄。

**本機設定。** 擴充功能僅透過瀏覽器提供的擴充功能儲存空間介面（`chrome.storage`，在您的瀏覽器設定檔支援時包含同步）儲存**您的偏好設定**，例如各網站的寬度、滑桿範圍、常用寬度、字型大小與間距、啟用開關和時間軸，以及 Gemini 的程式碼換行選項和介面語言。資料由瀏覽器管理，並由您本人控制。

安裝或更新後，擴充功能還會在 `chrome.storage.local` 中，為每個仍需授權的新支援網站儲存一個標記，記錄這次是新安裝還是更新，讓工具列徽章只出現一次。開啟彈出視窗或允許存取該網站後，對應的標記即會刪除。

**網站存取範圍。** Gemini 的存取權限（`https://gemini.google.com/*`）為必要項目。ChatGPT（`https://chatgpt.com/*`）、Claude（`https://claude.ai/*`）、DeepSeek（`https://chat.deepseek.com/*`）、Grok（`https://grok.com/*`）、Google AI Mode（`https://www.google.com/*`）和 Gemini Notebook（`https://notebook.google.com/*`）的存取權限為選用項目。僅當您在彈出視窗或設定頁按下 **在所有網站啟用**，或在彈出視窗的授權卡片上按下 **只在這個網站啟用** 時，Roomy 才會要求這些權限。**在所有網站啟用** 會讓 Chrome 一次詢問所有仍需授權的網站，**只在這個網站啟用** 只詢問目前的網站。在 Chrome 133 及以上版本中，只要還有網站尚未授權，Roomy 還會請 Chrome 在每個已開啟分頁的網站存取控制項中提供授權入口。Google AI Mode 除外，因此 www.google.com 的網頁不會顯示這個入口。Roomy 無法讀取分頁開啟的是哪個網頁：Chrome 只在其他選用網站顯示這個入口，在您同意之前不會授予任何權限。您可以隨時在 Chrome 的擴充功能設定中取消某個網站的存取權限。擴充功能只在已取得授權的網站檢查頁面結構，並注入 CSS 等調整。`activeTab` 用於在開啟工具列彈出視窗時辨識目前的網站。`scripting` 權限用於在您允許的網站上註冊擴充功能內建的指令碼，並在擴充功能啟動、安裝或更新時，在網站存取權限變更時，以及在彈出視窗或設定頁發現分頁缺少指令碼時，為這些網站已開啟的分頁補注入缺少的指令碼。`storage` 用於儲存偏好設定。本擴充功能不申請可讀取瀏覽紀錄的 `tabs` 權限。取得 Google 授權後，Roomy 會在搜尋首頁和結果頁辨識 AI 對話版面，一般搜尋則維持原樣。

**時間軸預覽。** 在 Gemini、ChatGPT、Claude、Grok 和 Gemini Notebook 上，時間軸會讀取您自己的提問文字，並在目前的頁面顯示預覽。Roomy 不會儲存這些文字，不會傳輸頁面內容，也不會記錄您造訪過的網頁。Roomy 僅為對話排版和時間軸處理這些資料，並遵守 Chrome 線上應用程式商店使用者資料政策及其中的 [Limited Use 要求](https://developer.chrome.com/docs/webstore/program-policies/limited-use/)。

**選用的設定報告。** 在設定頁的 **診斷** 中按下 **產生報告**，擴充功能會在本機顯示擴充功能版本、瀏覽器名稱與版本、平台、介面語言、哪些選用網站已取得授權，以及各網站的啟用開關、時間軸開關、寬度、範圍和閱讀設定，不包含對話、頁面網址、標題或瀏覽紀錄。擴充功能不會自動傳送任何內容。**複製報告** 只會將已顯示的文字放入剪貼簿。是否將其分享到公開的 GitHub Issue，由您自行決定。

**網路。** 本擴充功能不會發出任何網路請求，只載入擴充功能內建的檔案。彈出視窗中的 **說明** 和 **回報問題**，以及設定頁的 **說明與回報**，會在新分頁開啟 Roomy 官方網站。官方網站由 GitHub Pages 代管，這次造訪適用 [GitHub 隱私權聲明](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)。

### 3. 第三方

Gemini、Google AI Mode、Gemini Notebook 與 Chrome 由 Google 營運，ChatGPT 由 OpenAI 營運，Claude 由 Anthropic 營運，DeepSeek 由深度求索營運，Grok 由 xAI 營運；相關資料處理受 [Google 政策](https://policies.google.com/)、[OpenAI 隱私權政策](https://openai.com/policies/privacy-policy/)、[Anthropic 隱私權政策](https://www.anthropic.com/legal/privacy)、[DeepSeek 隱私權政策](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html)、[xAI 隱私權政策](https://x.ai/legal/privacy-policy)及您的瀏覽器設定約束。本擴充功能未內建額外的遠端追蹤或廣告 SDK。

### 4. 兒童隱私

本擴充功能不以未滿 13 歲（或您所在地法律規定的最低年齡）的兒童為對象。我們不會透過本擴充功能蓄意收集兒童的個人資訊。

### 5. 變更

當擴充功能的行為或適用法律的要求改變時，我們可能更新本政策；更新時會修改文件開頭的生效日期。

### 6. 聯絡方式

如對本政策或擴充功能有疑問，可透過專案在 GitHub 上維護的 Issue 管道回報。
