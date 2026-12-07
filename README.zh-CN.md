[English](./README.md) | 简体中文 | [繁體中文](./docs/i18n/README.zh-TW.md)

# Roomy

Roomy 是一个 Chrome 扩展，能把 AI 聊天网站的对话区调宽，并调整字号和间距，每个网站的设置各自保存。它原名 Wider Gemini。

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-安装-4285F4)](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=zh-cn)
[![GitHub Release 4.0.0](https://img.shields.io/badge/release-v4.0.0-blue)](https://github.com/Planetes1mal/roomy/releases/tag/v4.0.0)
[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

![Roomy 调宽前后的同一段 ChatGPT 对话](./docs/images/hero.zh-CN.png)

## 功能

- **对话宽度**：按像素或窗口百分比设置宽度。可以拖动滑杆、直接输入数值，或点 5 个常用宽度之一。选 **原样** 就用网站自己的宽度。
- **字号和间距**：消息字号可在 75% 到 200% 之间调整，标题、代码和表格跟着一起缩放。间距可选 **紧凑** 或 **更紧凑**，也可以选 **自定义**，分别设置行高和段距。
- **时间线**：页面右侧的时间线为你发的每条消息放一个标记。鼠标指向标记可以预览这条消息，点一下就跳过去。标记也能用键盘操作。
- **每个网站单独设置**：宽度、常用宽度、滑杆范围和阅读设置，每个网站各存一份。弹窗顶部的开关（例如 **在 Gemini 上启用**）可以只在一个网站关掉 Roomy，页面会回到原来的排版。设置不会丢，重新打开就恢复。

在设置页里，你还可以让自己发的消息也占满对话宽度、在 Gemini 上给长代码自动换行，以及把外观设为浅色、深色或跟随系统。弹窗和设置页支持英文、简体中文、繁体中文、日语、韩语和西班牙语。

字号和间距保持默认值时，网站原来的文字排版不变。

## 支持的网站

| 网站 | 宽度 | 字号和间距 | 时间线 |
| --- | --- | --- | --- |
| [Gemini](https://gemini.google.com/) | 支持 | 支持 | 支持 |
| [ChatGPT](https://chatgpt.com/) | 支持 | 支持 | 支持 |
| [Claude](https://claude.ai/) | 支持 | 支持 | 支持 |
| [DeepSeek](https://chat.deepseek.com/) | 支持 | 支持 | 用 DeepSeek 自带的 |
| [Gemini Notebook](https://notebook.google.com/) | 支持 | 不支持 | 支持 |
| [Grok](https://grok.com/) | 支持 | 支持 | 支持 |
| [Google AI Mode](https://www.google.com/search?udm=50) | 支持 | 不支持 | 不支持 |

装好后，Gemini 马上就能用。其他 6 个网站需要先授权：在其中任意一个网站打开弹窗，点 **在全部网站启用**，再在 Chrome 弹出的对话框里允许。只想给当前网站授权的话，点 **只在这个网站启用**。

Roomy 调整的是这些网站在 Chrome 标签页里的网页，用 Chrome 安装的网站应用也算。桌面客户端和 Chrome 内置的 Gemini 面板不受影响。

## 安装

在 [Chrome 应用商店](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=zh-cn)安装 Roomy。如果你已经装了 Wider Gemini，Chrome 会自动把它更新为 Roomy，设置都会保留。

GitHub 上的最新版本是 4.0.0。Chrome 应用商店的更新时间可能和 GitHub 不同。

<details>
<summary>手动安装 GitHub 发布的 ZIP</summary>

1. 到 [GitHub Releases](https://github.com/Planetes1mal/roomy/releases) 下载最新正式版的 `roomy-*.zip`。
2. 解压到一个不会删掉的文件夹，确认里面有 `manifest.json`。
3. 打开 `chrome://extensions/`，开启 **开发者模式**。
4. 点 **加载已解压的扩展程序**，选择解压出来的文件夹。

手动安装的版本不会自动更新。要更新时，用新版本的文件替换旧文件，再重新加载扩展。

</details>

## 隐私

Roomy 不发出任何网络请求，也不收集任何数据，没有统计、追踪或远程配置。设置保存在 Chrome 的扩展存储里，只有在你开启 Chrome 同步时才会同步到其他设备。

Roomy 只在你允许的网站上读取和调整网页。Gemini 的访问权限随安装一起获得。ChatGPT、Claude、DeepSeek、Grok、Google AI Mode 和 Gemini Notebook 的权限是可选的，Chrome 会先问你。你随时可以在 Chrome 的扩展设置里收回某个网站的权限。

时间线会读取你自己发的消息文字，在同一页面里显示预览。Roomy 不保存、也不发送这些文字。

每项权限的用途见[隐私说明](https://planetes1mal.github.io/roomy/?lang=zh-CN#/privacy)。

## 帮助和反馈

[帮助页](https://planetes1mal.github.io/roomy/?lang=zh-CN#/help)介绍每项设置，以及页面显示不对时怎么办。帮助页也有[英文版](https://planetes1mal.github.io/roomy/?lang=en#/help)和[繁体中文版](https://planetes1mal.github.io/roomy/?lang=zh-TW#/help)。点弹窗底部的 **帮助** 也能打开。

遇到问题，请这样反馈：

1. 在弹窗里点 **设置**，打开 **诊断**。
2. 点 **生成报告**，看一遍内容，再点 **复制报告**。报告里没有对话、网址和标题。
3. 新建一个[问题反馈](https://github.com/Planetes1mal/roomy/issues/new?template=bug-report.yml)，贴上报告，写清楚怎样能重现问题。

附截图前，请先去掉里面的私人内容。

## 从源码构建

需要 Node.js 24 或更高版本。

```sh
git clone https://github.com/Planetes1mal/roomy.git
cd roomy
npm ci
npm run build
```

构建结果在 `dist/`。打开 `chrome://extensions/`，开启 **开发者模式**，点 **加载已解压的扩展程序**，选择 `dist` 文件夹。

运行 `npm run dev` 后，每次改代码都会自动重新构建。之后重新加载扩展，再刷新网站的标签页。

## 参与贡献

欢迎反馈问题、改进翻译和提交小而明确的修复。较大的功能请先开 Issue 讨论。要跑哪些检查、怎样新增网站，见 [CONTRIBUTING.md](./CONTRIBUTING.md)（英文）。

## 许可证

Roomy 采用 [MIT 许可证](./LICENSE)。

### 第三方内容

扩展里打包了以下字体，按 [SIL 开放字体许可证 1.1](https://openfontlicense.org/)（OFL）使用。许可证文件随扩展一起发布。

| 字体 | 用在哪里 | 许可证文件 |
| --- | --- | --- |
| Funnel Sans 和 Funnel Display | 弹窗和设置页的文字 | [`fonts/OFL-Funnel.txt`](./fonts/OFL-Funnel.txt) |
| Noto Sans SC，只保留界面用到的汉字 | 弹窗和设置页的简体中文 | [`fonts/OFL-NotoSansSC.txt`](./fonts/OFL-NotoSansSC.txt) |
| Noto Sans TC，只保留界面用到的汉字 | 弹窗和设置页的繁体中文 | [`fonts/OFL-NotoSansTC.txt`](./fonts/OFL-NotoSansTC.txt) |

`website/` 里的官网使用了 MIT、ISC 和 Apache-2.0 许可证的 npm 包，其中包括 [Lucide](https://lucide.dev/) 图标；还使用了 Funnel、Noto Sans SC、Noto Sans TC、霞鹜文楷和霞鹜文楷 TC 字体，均为 OFL 1.1。
