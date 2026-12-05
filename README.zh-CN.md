[English](./README.md) | 简体中文 | [繁體中文](./docs/i18n/README.zh-TW.md)

# Roomy

原名 **Wider Gemini**。

一个用来调整 Gemini、ChatGPT、Claude、DeepSeek、Google AI Mode 和 NotebookLM 对话宽度与阅读排版的 Chrome 扩展。每个网站分别记住各自的设置。

[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-安装-4285F4)](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=zh-cn)
[![GitHub Release 3.4.2](https://img.shields.io/badge/release-v3.4.2-blue)](https://github.com/Planetes1mal/roomy/releases/tag/v3.4.2)
[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

同一段完整的 Gemini 对话、同样的窗口大小：使用 Roomy 将对话宽度分别设为 700px 和 1200px。

<p>
  <a href="./docs/images/conversation-before.png"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/readme/width-700-dark.png"><img alt="700px 宽度的完整 Gemini 对话页面" src="./docs/images/readme/width-700-light.png" width="49%"></picture></a>
  <a href="./docs/images/conversation-after.png"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/readme/width-1200-dark.png"><img alt="1200px 宽度的同一完整 Gemini 对话页面" src="./docs/images/readme/width-1200-light.png" width="49%"></picture></a>
</p>

## 功能

- **宽度**：在 Gemini、ChatGPT、Claude、DeepSeek、Google AI Mode 和 NotebookLM 上，按像素（`px`）或窗口百分比（`%`）设置对话宽度。可以拖动滑杆、输入数值，或点 5 个常用宽度之一。选 **原样** 时，网站用自己的宽度。每个网站分别保存宽度、常用宽度和滑杆范围。
- **按网站开关**：弹窗顶部的开关，例如 **在 Gemini 上启用**，可以在当前网站关闭 Roomy，页面会恢复原来的排版。Roomy 会保留这个网站的设置，重新启用后照常生效。遇到还不认识的页面布局时，页面保持原来的宽度，弹窗里会说明。
- **字号和间距**：在 Gemini、ChatGPT、Claude 和 DeepSeek 上，消息字号可调到 75% 到 200%，标题、代码和表格按比例一起变。间距可以选 **紧凑** 或 **更紧凑**，也可以选 **自定义**，分别设置行高和段距。
- **时间线**：在 Gemini、ChatGPT、Claude 和 NotebookLM 上，页面右侧的时间线为你的每条消息放一个标记。指向标记可以预览消息，点一下就跳过去。标记也能用键盘操作。长对话最多显示当前消息附近的 20 个标记。ChatGPT 和 Claude 会在你滚动时记住消息，不会自动扫描历史。DeepSeek 使用网站自带的导航。可以在设置页按网站关闭时间线。
- **Gemini 代码自动换行**：长代码在对话区内换行显示。ChatGPT 保留每个代码块自带的换行按钮。Claude 没有换行按钮，长行在代码块内横向滚动。DeepSeek 自己会给代码换行。
- **我的消息占满宽度**：让你发的消息和回答一样，左对齐并使用完整的对话宽度。
- **界面语言**：英文、简体中文、繁体中文、韩语、日语和西班牙语。默认跟随浏览器，也可以在设置页选择。韩语、日语和西班牙语是机器辅助翻译，欢迎母语者改进。

设置会自动保存，并应用到这个网站已打开的页面。阅读设置保持默认值时，网站原来的字号、间距、代码格式和消息排版都不变。

## 安装

在 [Chrome 应用商店](https://chromewebstore.google.com/detail/apadogadaahdjhhmbdhkmdecbobijoed?utm_source=github&utm_medium=readme&utm_campaign=zh-cn)点击 **添加至 Chrome** 即可安装。已经在用 Wider Gemini 的话，Chrome 会自动更新为 Roomy，并保留你的设置。

GitHub 版本与 Chrome 应用商店的更新时间可能不同。若要使用 3.4.2，请按下方方式安装对应的 GitHub 正式版。

<details>
<summary>手动安装</summary>

1. 到 [GitHub Releases](https://github.com/Planetes1mal/roomy/releases) 下载最新正式版的 `roomy-*.zip`。
2. 解压到一个固定位置，确认文件夹里有 `manifest.json`。
3. 打开 `chrome://extensions/`，开启右上角的 **开发者模式**。
4. 点击 **加载已解压的扩展程序**，选择刚才解压的文件夹。

手动安装的候选版不会自动升级。要换成正式版，请用正式版文件替换候选版文件，再重新加载扩展。

</details>

## 使用

1. 打开 [Gemini](https://gemini.google.com/)、[ChatGPT](https://chatgpt.com/)、[Claude](https://claude.ai/)、[DeepSeek](https://chat.deepseek.com/)、[Google AI Mode](https://www.google.com/) 或 [NotebookLM](https://notebook.google.com/)，点击浏览器工具栏里的 Roomy 图标。
2. 装好后，Gemini 马上就能用。在其他 5 个网站上，弹窗会先显示 **在全部网站启用**。点它，再在 Chrome 的对话框里允许。Chrome 只问一次，5 个网站一起授权，之后弹窗显示宽度控件。
3. 在支持的网站上，弹窗依次显示这个网站的开关（例如 **在 ChatGPT 上启用**）、对话宽度、字号、行距和段距。在其他页面，弹窗列出 6 个网站，点一个就能打开。
4. 设一次就不常改的设置，点弹窗底部的 **设置**。设置页会在新标签页打开。

设置页里每个网站有自己的一栏，可以开关时间线、让你的消息占满宽度、在 Gemini 上开启长代码自动换行，以及修改常用宽度和滑杆范围。每个网站的 `px` 和 `%` 各有一组数值。**通用** 里是界面语言，**诊断** 用来生成反馈问题时用的设置报告。还有网站没授权时，设置页顶部也会显示 **在全部网站启用**。

在 NotebookLM 笔记本中，Roomy 会加宽消息，让输入框和消息对齐。展开来源或 Studio 时，对话可用的空间会变小。点时间线上的标记，可以跳到笔记本里对应的提问。

在 Google 搜索中选择 AI Mode 并打开对话。Roomy 会一起调整回答和追问框，并给来源链接留出空间。普通搜索和 Chrome 新标签页保持原来的排版。Google AI Mode 只支持宽度设置。

更新后，之前打开的标签页可能还在运行旧版 Roomy。这时弹窗会提示刷新，点 **刷新标签页** 即可。

弹窗底部的 **帮助** 会打开 Roomy 官网上的帮助页，地址是 `planetes1mal.github.io/roomy`。帮助页介绍每项设置，以及页面显示不对时该怎么办。

Roomy 调整这 6 个网站的网页，也支持用 Chrome 安装的对应网站应用。桌面应用和 Chrome 内置的 Gemini 面板保持原样。在 Claude 上，Roomy 只调整对话页和新对话页。项目、设置、Claude Code 和分享页保持原样，Artifacts 面板里的内容 Roomy 从不改动。在 DeepSeek 上，Roomy 只调整对话页和新对话页。

## 隐私

Gemini 访问权限是必需的。ChatGPT、Claude、DeepSeek、Google AI Mode 和 NotebookLM 的访问权限是可选的：只有在你点 **在全部网站启用** 之后，Chrome 才会询问，而且在一个对话框里一起询问。Roomy 用 `activeTab` 在打开弹窗时识别当前网站，用 `storage` 保存偏好，用 `scripting` 注册和补注入页面脚本。Roomy 不发出任何网络请求，不收集或上传对话内容，也没有统计或追踪服务。

Roomy 把偏好设置保存在 Chrome 的扩展存储里。能否跨设备同步，取决于浏览器的同步设置。详见[隐私说明](./docs/PRIVACY.md)。

## 本地开发

Roomy 用 TypeScript 编写，用 esbuild 打包，需要 Node.js 24。

```bash
git clone https://github.com/Planetes1mal/roomy.git
cd roomy
npm ci
npm run build
```

构建结果在 `dist/` 里。在 `chrome://extensions/` 开启 **开发者模式**，点击 **加载已解压的扩展程序**，选择 `dist` 文件夹。运行 `npm run dev` 可以在每次修改后自动重新构建，之后重新加载扩展并刷新受影响的网站页面。

运行 `node scripts/test.js --skip-packaging` 会构建 `dist/` 并执行单元检查，不生成 ZIP。浏览器与发布检查见[贡献指南](./CONTRIBUTING.md)，版式规则见[工程与兼容性说明](./docs/engineering.md)。

## 反馈与贡献

遇到问题时，点弹窗里的 **设置**，打开 **诊断**。点 **生成报告**，看一遍后点 **复制报告**，再和操作步骤一起贴到 [Issue](https://github.com/Planetes1mal/roomy/issues/new/choose) 里。分享截图前请删掉私人信息。欢迎提交 Pull Request。

如果 Roomy 对你有帮助，可以在 GitHub 点一个 Star，让更多人发现它。

Star 完全自愿。想接收版本通知，请使用仓库的 **Watch → Custom → Releases** 设置，参见 [GitHub 通知说明](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications)。

本项目采用 [MIT 协议](./LICENSE)。
