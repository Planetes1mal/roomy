English | [简体中文](./README.zh-CN.md) | [繁體中文](./docs/i18n/README.zh-TW.md)

# Roomy

Roomy is a Chrome extension that widens the conversation on AI chat sites and sets its text size and spacing, with separate settings for each site. It was called Wider Gemini before.

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-Install-4285F4)](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=en)
[![GitHub Release 4.0.0](https://img.shields.io/badge/release-v4.0.0-blue)](https://github.com/Planetes1mal/roomy/releases/tag/v4.0.0)
[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

![The same ChatGPT conversation before and after Roomy widens it](./docs/images/hero.png)

## What Roomy does

- **Conversation width.** Set the width in pixels or as a percentage of the window. Drag the slider, type a value, or click one of five width shortcuts. **Original** keeps the site's own width.
- **Text size and spacing.** Set message text from 75% to 200%. Headings, code and tables change size with it. Choose **Compact** or **Tighter** spacing, or choose **Custom** to set line height and paragraph spacing.
- **Timeline.** The Timeline at the right edge of the page has a marker for each of your messages. Point at a marker to preview the message, and click it to go there. The markers also work with the keyboard.
- **Settings for each site.** Each site keeps its own width, width shortcuts, slider range and reading settings. The switch at the top of the popup, such as **Roomy on Gemini**, turns Roomy off for one site, and the page goes back to its original layout. Your settings stay saved for when you turn it on again.

On the settings page you can also give your own messages the full conversation width, wrap long code lines on Gemini, and set the appearance to light, dark or the same as your system. Roomy's popup and settings page are in English, Simplified Chinese, Traditional Chinese, Japanese, Korean and Spanish.

At their default values, the text size and spacing controls leave the site's text as it is.

## Supported sites

| Site | Width | Text size and spacing | Timeline |
| --- | --- | --- | --- |
| [Gemini](https://gemini.google.com/) | Yes | Yes | Yes |
| [ChatGPT](https://chatgpt.com/) | Yes | Yes | Yes |
| [Claude](https://claude.ai/) | Yes | Yes | Yes |
| [DeepSeek](https://chat.deepseek.com/) | Yes | Yes | DeepSeek's own |
| [Gemini Notebook](https://notebook.google.com/) | Yes | No | Yes |
| [Grok](https://grok.com/) | Yes | Yes | Yes |
| [Google AI Mode](https://www.google.com/search?udm=50) | Yes | No | No |

Roomy works on Gemini as soon as you install it. To use it on the other six sites, open the popup on one of them and click **Turn on for all sites**, then allow access in Chrome's dialog. To allow only the site you are on, click **Only this site**.

Roomy changes these sites in Chrome tabs and in sites installed as Chrome apps. It does not change desktop apps or the Gemini panel that is built into Chrome.

## Installation

Install Roomy from the [Chrome Web Store](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=en). If you use Wider Gemini, Chrome updates it to Roomy and keeps your settings.

The latest GitHub release is 4.0.0. The Chrome Web Store can publish an update on a different day.

<details>
<summary>Install a release ZIP manually</summary>

1. Download `roomy-*.zip` from the latest stable release on [GitHub Releases](https://github.com/Planetes1mal/roomy/releases).
2. Extract it to a folder that you will keep. The folder must contain `manifest.json`.
3. Open `chrome://extensions/` and turn on **Developer mode**.
4. Click **Load unpacked** and select the extracted folder.

A manually installed copy does not update automatically. To update it, replace its files with the new release and reload the extension.

</details>

## Privacy

Roomy makes no network requests and collects no data. It has no analytics, tracking or remote configuration. Roomy saves your settings in Chrome's extension storage, and Chrome syncs them to your other devices only if Chrome sync is on.

Roomy reads and changes pages only on the sites that you allow. Gemini access comes with the installation. Access to ChatGPT, Claude, DeepSeek, Grok, Google AI Mode and Gemini Notebook is optional, and Chrome asks you before Roomy gets it. You can remove access to a site at any time in Chrome's extension settings.

The Timeline reads the text of your own messages to show previews on the same page. Roomy does not save or send that text.

The [privacy policy](https://planetes1mal.github.io/roomy/?lang=en#/privacy) lists each permission and what Roomy uses it for.

## Help and feedback

The [help page](https://planetes1mal.github.io/roomy/?lang=en#/help) explains each setting and what to do when a page looks wrong. It is also available in [Simplified Chinese](https://planetes1mal.github.io/roomy/?lang=zh-CN#/help) and [Traditional Chinese](https://planetes1mal.github.io/roomy/?lang=zh-TW#/help). **Help** at the bottom of the popup opens it.

To report a problem, do these steps:

1. In the popup, click **Settings**, then open **Diagnostics**.
2. Click **Create report**, read the report, and click **Copy report**. The report has no conversations, page addresses or titles.
3. Open a [bug report](https://github.com/Planetes1mal/roomy/issues/new?template=bug-report.yml), paste the report, and write the steps that show the problem.

Remove private content from screenshots before you attach them.

## Build from source

You need Node.js 24 or later.

```sh
git clone https://github.com/Planetes1mal/roomy.git
cd roomy
npm ci
npm run build
```

The build writes the extension to `dist/`. To load it, open `chrome://extensions/`, turn on **Developer mode**, click **Load unpacked**, and select the `dist` folder.

Run `npm run dev` to rebuild after each change. Then reload the extension and refresh the site's tab.

## Contributing

Bug reports, translations and focused fixes are welcome. For a larger feature, open an issue first. [CONTRIBUTING.md](./CONTRIBUTING.md) explains the checks to run and how to add a site.

## License

Roomy is released under the [MIT License](./LICENSE).

### Third-party

The extension includes these fonts under the [SIL Open Font License 1.1](https://openfontlicense.org/). Each license file ships with the extension.

| Font | Used for | License file |
| --- | --- | --- |
| Funnel Sans and Funnel Display | Text in the popup and settings page | [`fonts/OFL-Funnel.txt`](./fonts/OFL-Funnel.txt) |
| Noto Sans SC, reduced to the characters that Roomy's interface uses | Simplified Chinese text in the popup and settings page | [`fonts/OFL-NotoSansSC.txt`](./fonts/OFL-NotoSansSC.txt) |
| Noto Sans TC, reduced to the characters that Roomy's interface uses | Traditional Chinese text in the popup and settings page | [`fonts/OFL-NotoSansTC.txt`](./fonts/OFL-NotoSansTC.txt) |

The website in `website/` uses npm packages under the MIT, ISC and Apache-2.0 licenses, including [Lucide](https://lucide.dev/) icons. It also uses the Funnel, Noto Sans SC, Noto Sans TC, LXGW WenKai and LXGW WenKai TC fonts under the SIL Open Font License 1.1.
