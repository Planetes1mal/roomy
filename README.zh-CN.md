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

- **调整宽度**：在 Gemini、ChatGPT、Claude、DeepSeek、Google AI Mode 或 NotebookLM 上按像素（`px`）或窗口比例（`%`）设置宽度。每个网站分别保存宽度范围和快捷值。
- **按网站启用或暂停**：关闭网站名称旁的开关后，页面恢复原布局。Roomy 会保留这个网站的设置，你仍可编辑。只想关闭拓宽时，关闭宽度开关。遇到尚未识别的布局时，Roomy 保留原站宽度，并在弹窗中提示当前页未适配。
- **调整字号和间距**：在 Gemini、ChatGPT、Claude 和 DeepSeek 上，字号可调到原来的 75%–200%，标题、代码和表格保持原有比例。要缩小间距，可以调整阅读密度，也可以手动设置行高和段落间距。
- **消息导航**：在 Gemini、ChatGPT、Claude 和 NotebookLM 上，点击对话右侧的刻度即可跳到自己发送的消息。刻度支持简短预览和键盘操作。长对话最多显示当前消息附近的 20 个刻度。ChatGPT 和 Claude 会在你滚动时记住带稳定标识的消息，不自动扫描历史。可在弹窗中按网站关闭消息导航。DeepSeek 使用网站自带的导航。
- **任务预设**：一步应用阅读、宽屏或大字设置，并可恢复该网站应用前的设置。
- **Gemini 代码自动换行**：长代码在对话区内折行显示。ChatGPT 保留代码块自带的换行按钮；Claude 没有换行按钮，长行在代码块内横向滚动；DeepSeek 自己会给代码换行。
- **用户消息铺满宽度**：让自己的消息和回答一样，左对齐并使用完整的对话宽度。
- **界面语言**：英文、简体中文、繁体中文、韩语、日语和西班牙语。默认跟随浏览器，也能手动选择。韩语、日语和西班牙语采用机器辅助翻译，欢迎母语者改进。

设置会自动保存，并应用到所选网站的已打开页面。ChatGPT、Claude 和 DeepSeek 的阅读设置保持默认值时，不改变原生字号、间距、代码格式和用户消息样式。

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
2. 在支持的网站上，弹窗会直接打开该网站的设置。在其他页面，先从列表中选择网站。选择 `px` 或 `%` 后，拖动宽度滑块或点选一个快捷值。
3. 在 Gemini、ChatGPT、Claude 和 DeepSeek 的网站设置页，用 **−** 和 **+** 调整字号，进入 **阅读设置** 调整间距。在 Gemini 的设置页还可以开启代码自动换行。ChatGPT 保留每个代码块自带的换行按钮，Claude 和 DeepSeek 的代码块保持原样。

在 NotebookLM 笔记本中，Roomy 会加宽消息，让输入框和消息内容对齐。展开来源或 Studio 时，对话宽度会随剩余空间调整。点击右侧刻度可以跳到对应的提问。

在 Google 搜索中选择 AI Mode 并打开对话。Roomy 会一起调整回答列和追问框，给右侧来源留出空间。普通搜索和 Chrome 新标签页保留原布局。Google AI Mode 仅支持宽度设置。

新安装后，弹窗会从工具栏图标处自动打开一次，列出可添加的网站。点击 ChatGPT、Claude、DeepSeek、Google AI Mode 或 NotebookLM 旁的 **允许** 并在 Chrome 的提示中确认，即可启用该网站。更新到新增了网站的版本时不会弹出任何内容，只在工具栏图标上显示“新”角标，下次打开弹窗后消失，列表里的新网站带“新”标记。授权之前，该网站一直留在“可添加的网站”分组里，并保留同一个按钮。

打开 **范围与快捷值** 可以调整滑块范围，编辑快捷值的宽度和名称。离开输入框时自动保存。每个网站分别保存 `px` 和 `%` 的五个快捷值。界面语言在网站列表底部切换。

使用**任务预设**可以一步切换版式：Gemini 有长文阅读、表格、代码和大字四种，ChatGPT、Claude 和 DeepSeek 有长文阅读、宽屏（表格与代码）和大字三种。点击一行即可应用所示数值并打开对话宽度。**撤销上次应用**可以在本机恢复该网站应用前的版式，关闭弹窗后仍可使用。具体数值及恢复范围见[阅读指南](./docs/guides/reading-layout.md)。

网站列表底部的 **帮助与反馈** 提供排查说明，也可以预览并复制诊断设置。Roomy 支持上述六个网站的网页，也支持通过 Chrome 安装的对应网站应用。原生桌面应用和 Chrome 内置的 Gemini 面板保持原样。在 Claude 和 DeepSeek 上，Roomy 只调整对话页和新对话页。Claude 的项目、设置、Claude Code 和分享页，以及 Artifacts 面板里的内容都保持原样。

## 隐私

Gemini 访问权限为必需。ChatGPT、Claude、DeepSeek、Google AI Mode 和 NotebookLM 的访问权限为可选：只有在弹窗中点击该网站旁的 **允许** 后，Chrome 才会请求授权。扩展使用 `activeTab` 在打开工具栏弹窗时识别当前网站，使用 `storage` 保存偏好、`scripting` 注册并补注入内容脚本。不收集或上传对话内容，也没有统计或追踪服务。

Roomy 把偏好设置保存在 Chrome 的扩展存储中。能否跨设备同步取决于浏览器的同步设置。详见[隐私说明](./docs/PRIVACY.md)。

## 本地开发

项目使用原生 JavaScript、HTML 和 CSS，无需安装依赖或构建。

```bash
git clone https://github.com/Planetes1mal/roomy.git
```

在 `chrome://extensions/` 开启 **开发者模式**，点击 **加载已解压的扩展程序**，选择仓库文件夹。修改代码后，重新加载扩展并刷新受影响的网站页面。

内部迭代可运行 `node scripts/test.js --skip-packaging`，执行已有单元检查而不生成 ZIP。浏览器与发布检查见[贡献指南](./CONTRIBUTING.md)，版式规则见[工程与兼容性说明](./docs/engineering.md)。

## 反馈与贡献

遇到问题，可在弹窗的 **帮助与反馈** 中复制诊断设置，并附上操作步骤提交 [Issue](https://github.com/Planetes1mal/roomy/issues/new/choose)。分享截图前请移除私人信息。欢迎提交 Pull Request。

如果 Roomy 对你有帮助，可以在 GitHub 点一个 Star，让更多人发现它。

Star 完全自愿。想接收版本通知，请使用仓库的 **Watch → Custom → Releases** 设置，参见 [GitHub 通知说明](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications)。

本项目采用 [MIT 协议](./LICENSE)。
