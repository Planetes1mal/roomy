English | [简体中文](./README.zh-CN.md) | [繁體中文](./docs/i18n/README.zh-TW.md)

# Roomy

Formerly **Wider Gemini**.

A Chrome extension for adjusting the width and reading layout of Gemini, ChatGPT, Claude, DeepSeek, Google AI Mode and NotebookLM conversations. Each site remembers its own settings.

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Install-4285F4)](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=en)
[![GitHub Release 3.4.2](https://img.shields.io/badge/release-v3.4.2-blue)](https://github.com/Planetes1mal/roomy/releases/tag/v3.4.2)
[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

Both screenshots show the same full Gemini conversation at the same window size. The chat width is 700 px on the left and 1200 px on the right.

<p>
  <a href="./docs/images/conversation-before.png"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/readme/width-700-dark.png"><img alt="Full Gemini conversation at 700px width" src="./docs/images/readme/width-700-light.png" width="49%"></picture></a>
  <a href="./docs/images/conversation-after.png"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/readme/width-1200-dark.png"><img alt="The same full Gemini conversation at 1200px width" src="./docs/images/readme/width-1200-light.png" width="49%"></picture></a>
</p>

## Features

- **Width**: On Gemini, ChatGPT, Claude, DeepSeek, Google AI Mode and NotebookLM, set the conversation width in pixels (`px`) or as a percentage of the window (`%`). Drag the slider, type a value, or click one of five width shortcuts. **Original** keeps the site's own width. Each site saves its own width, shortcuts and slider range.
- **On or off for each site**: The switch at the top of the popup, such as **Roomy on Gemini**, turns Roomy off on the current site, and the page goes back to its original layout. Roomy keeps that site's settings and applies them again when you turn it back on. When Roomy doesn't recognize a page layout, the page keeps its original width and the popup says so.
- **Text size and spacing**: On Gemini, ChatGPT, Claude and DeepSeek, set message text from 75% to 200%. Headings, code and tables scale with it. Choose **Compact** or **Tighter** spacing, or **Custom** to set line height and paragraph spacing separately.
- **Timeline**: On Gemini, ChatGPT, Claude and NotebookLM, the Timeline at the right edge of the page has a marker for each of your messages. Point at a marker to preview the message, and click it to jump there. The markers also work with the keyboard. Long conversations show up to 20 markers around the current message. ChatGPT and Claude remember messages as you scroll, without scanning your history. DeepSeek keeps its own navigation. You can turn the Timeline off for each site on the settings page.
- **Wrap Gemini code**: Keep long lines of code inside the conversation area. ChatGPT keeps its own wrap button on each code block. Claude has no wrap button, so long lines scroll inside the code block. DeepSeek wraps code lines itself.
- **Full-width messages**: Left-align your own messages and give them the full conversation width, like the answers.
- **Interface languages**: English, Simplified Chinese, Traditional Chinese, Korean, Japanese and Spanish. Roomy follows your browser's language, or you can choose one on the settings page. The Korean, Japanese and Spanish translations are machine-assisted. Native-speaker improvements are welcome.

Settings save on their own and apply to open pages of that site. At their defaults, the reading controls leave the site's own text size, spacing, code formatting and message layout unchanged.

## Installation

Open the [Chrome Web Store listing](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=en) and click **Add to Chrome**. If you already use Wider Gemini, Chrome updates it to Roomy automatically and keeps your settings.

GitHub releases and Chrome Web Store updates can follow different schedules. For version 3.4.2, use the matching GitHub release below.

<details>
<summary>Manual installation</summary>

1. Download `roomy-*.zip` from the latest stable release on [GitHub Releases](https://github.com/Planetes1mal/roomy/releases).
2. Extract it to a folder you intend to keep. Make sure the folder contains `manifest.json`.
3. Open `chrome://extensions/` and enable **Developer mode** in the top right.
4. Click **Load unpacked** and select the extracted folder.

If you manually installed a release candidate, replace its files with the stable release and reload the extension; candidates do not upgrade automatically.

</details>

## Usage

1. Open [Gemini](https://gemini.google.com/), [ChatGPT](https://chatgpt.com/), [Claude](https://claude.ai/), [DeepSeek](https://chat.deepseek.com/), [Google AI Mode](https://www.google.com/) or [NotebookLM](https://notebook.google.com/), and click the Roomy icon in the browser toolbar.
2. Gemini works right after you install Roomy. On the other five sites, the popup first shows **Turn on for all sites**. Click it and allow access in Chrome's dialog. Chrome asks once for all five sites, and the popup then shows the width controls.
3. On a supported site, the popup shows the switch for that site, such as **Roomy on ChatGPT**, then the conversation width, the text size, and the line and paragraph spacing. On any other page, it lists the six sites. Click a site to open it.
4. To change settings that you set once, click **Settings** at the bottom of the popup. The settings page opens in a new tab.

The settings page has a section for each site. There you can turn the Timeline on or off, give your messages the full width, wrap long code lines on Gemini, and edit the width shortcuts and slider range. Each site and unit has its own values. **General** holds the interface language, and **Diagnostics** creates the settings report for bug reports. If a site still needs access, the settings page also shows **Turn on for all sites**.

In NotebookLM, Roomy widens the messages and aligns the input with them. Opening Sources or Studio leaves less space for the chat. The Timeline markers jump to your questions in the notebook.

In Google Search, choose AI Mode and open a conversation. Roomy adjusts the answer and the follow-up box together and leaves room for the source links. Ordinary search and the Chrome new-tab page keep their original layout. Google AI Mode supports width settings only.

After an update, a tab that was already open can still run the older Roomy. The popup then asks you to reload the tab. Click **Reload tab**.

**Help** at the bottom of the popup opens the help page on Roomy's website, `planetes1mal.github.io/roomy`. The help page covers each setting and what to do when a page looks wrong.

Roomy changes the webpages of the six sites, including sites installed as Chrome apps. It doesn't change desktop apps or Chrome's built-in Gemini panel. On Claude, Roomy adjusts conversations and the new-chat page. Projects, settings, Claude Code and shared pages stay as they are, and Roomy never changes the content of the Artifacts panel. On DeepSeek, Roomy adjusts conversations and the new-chat page.

## Privacy

Gemini access is required. Access to ChatGPT, Claude, DeepSeek, Google AI Mode and NotebookLM is optional. Chrome asks for these sites only after you click **Turn on for all sites**, and it asks for all of them in one dialog. Roomy uses `activeTab` to identify the current site when you open the popup, `storage` to save preferences, and `scripting` to register and restore its page scripts. Roomy makes no network requests. It doesn't collect or upload conversations, and it has no analytics or tracking.

Roomy saves preferences in Chrome's extension storage. Whether they sync across devices depends on your browser's sync settings. See the [privacy policy](./docs/PRIVACY.md) for details.

## Local development

Roomy is written in TypeScript and bundled with esbuild. You need Node.js 24.

```bash
git clone https://github.com/Planetes1mal/roomy.git
cd roomy
npm ci
npm run build
```

The build writes the extension to `dist/`. Open `chrome://extensions/`, turn on **Developer mode**, click **Load unpacked**, and select the `dist` folder. Run `npm run dev` to rebuild after each change, then reload the extension and refresh the affected site.

Run `node scripts/test.js --skip-packaging` to build `dist/` and run the unit checks without creating a ZIP. See [Contributing](./CONTRIBUTING.md) for browser and release checks and [Engineering and compatibility](./docs/engineering.md) for layout boundaries.

## Feedback and contributions

If something looks wrong, click **Settings** in the popup and open **Diagnostics**. Click **Create report**, read the report, and click **Copy report**. Paste it with your steps into an [issue](https://github.com/Planetes1mal/roomy/issues/new/choose). Remove private information from screenshots before you share them. Pull requests are welcome.

If you find Roomy useful, a GitHub star helps other people discover it.

Stars are optional. To receive version notifications, use the repository's **Watch → Custom → Releases** setting; see [GitHub's notification guide](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications).

Licensed under the [MIT License](./LICENSE).
