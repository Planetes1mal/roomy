import type { SiteLang } from '@/lib/route';

export type FigureId = 'start' | 'width' | 'text' | 'timeline' | 'settings' | 'off' | 'trouble' | 'report';
export type Part = string | { list: string[]; ordered?: true };
export type Section = { id: string; title: string; body: Part[]; figure?: FigureId };
export type HelpCopy = { title: string; lead: string; contents: string; report: string; privacyLink: string; popup: string; settingsPage: string; sections: Section[] };

const en: HelpCopy = {
    title: 'Roomy help',
    lead: 'How to set the width, text size and spacing, where the other settings live, and what to do when a page looks wrong.',
    contents: 'On this page',
    report: 'Report a problem on GitHub',
    privacyLink: 'Read the full privacy policy',
    popup: 'Roomy popup',
    settingsPage: 'Roomy settings page',
    sections: [
        { id: 'start', title: 'Getting started', figure: 'start', body: [
            'Open Gemini, ChatGPT, Claude, DeepSeek, Google AI Mode or NotebookLM, then click the Roomy icon in the Chrome toolbar. The popup shows the settings for that site. On any other page it lists the six sites, and clicking a name opens that site.',
            'Roomy works on Gemini as soon as it is installed. To turn on the other five sites, click **Turn on for all sites** once, then **Allow** when Chrome asks. The popup then shows the width controls.',
            'Changes save on their own and apply at once to every open tab of that site. Each site keeps its own settings. Whether they follow you to other computers depends on Chrome’s sync settings.'
        ] },
        { id: 'width', title: 'Conversation width', figure: 'width', body: [
            'Drag the slider, type a number over the current width, or click one of the width shortcuts. Choose **px** for a fixed width on a large screen, or **%** for a share of the window that follows its size. Switching between px and % resets the width to that unit’s default, 1000 px or 70%.',
            '**Original** gives the site its own width back. Your text size and spacing stay as you set them.',
            '**Edit shortcuts** opens the settings page, where you change the shortcut widths and the slider range.',
            'In Google AI Mode, Roomy widens the answer and the follow-up box together and leaves room for the source links. Ordinary Google Search and Chrome’s new tab page keep their own layout. Only the width can be changed there.'
        ] },
        { id: 'text', title: 'Text size and spacing', figure: 'text', body: [
            'Under **Text size**, click 100%, 110%, 125% or 140%, or use the minus and plus buttons to move in steps of 5%. Message text can go from 75% to 200% of the site’s size. The site’s menus and message box keep their own size.',
            '**Line and paragraph spacing** has three steps. **Original** is the site’s own spacing, then come **Compact** and **Tighter**. **Custom** lets you set **Line height** and **Paragraph spacing** separately.',
            'Text size and spacing work on Gemini, ChatGPT, Claude and DeepSeek.'
        ] },
        { id: 'timeline', title: 'Timeline', figure: 'timeline', body: [
            'On Gemini, ChatGPT, Claude and NotebookLM, the Timeline sits at the right edge of the page and shows one mark for each question you asked. Point at a mark to see the question, and click it to jump there.',
            'DeepSeek has its own way to move through a chat, so Roomy adds no Timeline there. To turn the Timeline off on a site, open the settings page and switch off **Timeline** for that site.'
        ] },
        { id: 'settings', title: 'The settings page', figure: 'settings', body: [
            'Click **Settings** at the bottom of the popup. The settings page lists the six sites, then **General** and **Diagnostics**. Each site has its own:',
            { list: [
                '**Timeline**, on the sites that have one.',
                '**My messages use the full width**: your own messages get as wide as the answers. On Gemini, ChatGPT, Claude and DeepSeek.',
                '**Wrap long code lines**: long lines in code blocks wrap instead of scrolling sideways. Only on Gemini, because the other sites have their own wrap buttons.',
                '**Width shortcuts and slider range**: the five shortcut widths and the two ends of the slider, for pixels and for percent of the window. If you narrow the range, a width outside it moves inside.'
            ] },
            '**General** sets the **Language** of Roomy’s own menus. It starts as **Same as Chrome**.',
            '**Diagnostics** makes the settings report described under Report a problem.'
        ] },
        { id: 'off', title: 'Turn Roomy off on a site', figure: 'off', body: [
            'If a site looks wrong, click the switch next to the site name at the top of the popup. The page goes back to its original layout straight away, and the width, text size and spacing controls fold into one line. Your settings are kept and come back when you switch Roomy on again.',
            'To stop Roomy on every site, turn it off or remove it on Chrome’s extensions page, chrome://extensions.'
        ] },
        { id: 'trouble', title: 'When settings don’t apply', figure: 'trouble', body: [
            { ordered: true, list: [
                'Check that the tab is on one of the six sites and that Roomy is on there. Web apps installed from Chrome use the same pages and work too. Desktop apps and the Gemini panel built into Chrome are not supported.',
                'After you install or update Roomy, reload the page once. If the popup says the tab still runs an older Roomy, click **Reload tab**.',
                'If the popup says Roomy doesn’t recognise the layout, the page keeps its original width. The site has probably changed its page, so click **Report a problem** and tell us.'
            ] }
        ] },
        { id: 'report', title: 'Report a problem', figure: 'report', body: [
            'Open a bug report on GitHub and tell us the site, the steps that lead to the problem and the size of your window. A screenshot helps, with private content removed. Please also mention any other extension that changes how pages are laid out.',
            'To add your settings, open the settings page, choose **Diagnostics** and click **Create report**. Look the report over, click **Copy report** and paste it into the issue. It lists Roomy’s version, your browser and its main version number, your system, the interface language, and each site’s access and settings. It leaves out your chats, page addresses and page titles, and Roomy never sends it by itself.'
        ] },
        { id: 'privacy', title: 'Privacy', body: [
            'Roomy has no server and sends nothing over the network. Your settings stay in Chrome’s extension storage. To show a question in the Timeline, Roomy reads your own message on the same page; it does not save that text or send it anywhere.'
        ] }
    ]
};

const zh: HelpCopy = {
    title: 'Roomy 帮助',
    lead: '怎样调宽度、字号和间距，其他设置在哪里，以及页面显示不对时该怎么办。',
    contents: '本页内容',
    report: '在 GitHub 上反馈问题',
    privacyLink: '查看完整的隐私政策',
    popup: 'Roomy 弹窗',
    settingsPage: 'Roomy 设置页',
    sections: [
        { id: 'start', title: '开始使用', figure: 'start', body: [
            '打开 Gemini、ChatGPT、Claude、DeepSeek、Google AI Mode 或 NotebookLM，点 Chrome 工具栏里的 Roomy 图标，弹窗会显示当前网站的设置。在其他页面上，弹窗会列出全部 6 个网站，点名字就能打开。',
            'Gemini 装好 Roomy 就能用。其余 5 个网站，点一次 **在全部网站启用**，再在 Chrome 弹出的提示里点 **允许**，弹窗就会显示宽度设置。',
            '改动会自动保存，并立即应用到这个网站已经打开的所有标签页。每个网站的设置互不影响。设置会不会同步到你的其他电脑，取决于 Chrome 的同步设置。'
        ] },
        { id: 'width', title: '对话宽度', figure: 'width', body: [
            '拖动滑杆、直接改写宽度数字，或者点一个常用宽度都可以。大屏幕可以用 **px** 定一个固定宽度；窗口大小常变就用 **%**，宽度会跟着窗口走。在 px 和 % 之间切换时，宽度会回到该单位的默认值：1000 px 或 70%。',
            '点 **原样** 就回到网站原来的宽度，字号和间距不受影响。',
            '点 **修改常用宽度** 会打开设置页，在那里改常用宽度的数值和滑杆的范围。',
            '在 Google AI Mode 里，Roomy 会把回答和追问框一起加宽，并给右侧的来源链接留出位置。普通的 Google 搜索和 Chrome 新标签页保持原样。这里只能调宽度。'
        ] },
        { id: 'text', title: '字号与间距', figure: 'text', body: [
            '在 **字号** 里点 100%、110%、125% 或 140%，也可以用减号和加号按钮，每次调 5%。消息文字可以调到网站原字号的 75% 到 200%，网站的菜单和输入框保持原来的字号。',
            '**行距和段距** 有三档：**原样** 是网站自己的间距，往下是 **紧凑** 和 **更紧凑**。选 **自定义** 可以分别设置 **行高** 和 **段距**。',
            '字号和间距可以在 Gemini、ChatGPT、Claude 和 DeepSeek 上调整。'
        ] },
        { id: 'timeline', title: '时间线', figure: 'timeline', body: [
            '在 Gemini、ChatGPT、Claude 和 NotebookLM 上，页面右边会有一条时间线，你问过的每个问题对应一个标记。鼠标移到标记上可以看到问题，点一下就跳过去。',
            'DeepSeek 自带在对话里跳转的方式，所以 Roomy 不在那里加时间线。想在某个网站上关掉时间线，打开设置页，关掉这个网站的 **时间线**。'
        ] },
        { id: 'settings', title: '设置页', figure: 'settings', body: [
            '点弹窗底部的 **设置** 就会打开设置页。左边列出 6 个网站，下面是 **通用** 和 **诊断**。每个网站各有：',
            { list: [
                '**时间线**：只在有时间线的网站上。',
                '**我的消息占满宽度**：你发的消息和回答一样宽。适用于 Gemini、ChatGPT、Claude 和 DeepSeek。',
                '**长代码自动换行**：代码块里的长行自动换行，不用左右拖动。只在 Gemini 上有，其他网站的代码块有自己的换行按钮。',
                '**常用宽度和滑杆范围**：5 个常用宽度和滑杆两端的数值，像素和窗口百分比各一套。范围改小以后，超出范围的宽度会自动收进来。'
            ] },
            '在 **通用** 里可以设置 Roomy 自己的 **界面语言**，默认是 **跟随 Chrome**。',
            '**诊断** 用来生成设置报告，做法见下面的“反馈问题”。'
        ] },
        { id: 'off', title: '在某个网站上关掉', figure: 'off', body: [
            '如果某个网站显示不对，点弹窗顶部网站名旁边的开关。页面会立刻回到原来的排版，宽度、字号和间距的设置收成一行说明。你的设置会保留，重新打开后照旧生效。',
            '想在所有网站上停用 Roomy，可以在 Chrome 的扩展程序页面 chrome://extensions 里关闭或移除它。'
        ] },
        { id: 'trouble', title: '设置没有生效', figure: 'trouble', body: [
            { ordered: true, list: [
                '确认当前标签页是这 6 个网站之一，并且 Roomy 在这个网站上是打开的。通过 Chrome 安装的网页应用用的是同样的网页，也能用。桌面客户端和 Chrome 内置的 Gemini 面板不支持。',
                '安装或更新 Roomy 以后，把页面刷新一次。如果弹窗提示这个标签页还在运行旧版 Roomy，点 **刷新标签页**。',
                '如果弹窗提示 Roomy 还不认识页面布局，页面会保持原来的宽度。这通常是网站改了页面，请点 **报告问题** 告诉我们。'
            ] }
        ] },
        { id: 'report', title: '反馈问题', figure: 'report', body: [
            '在 GitHub 上提交问题反馈，写明是哪个网站、怎样一步步出现问题，以及窗口有多大。附一张去掉隐私内容的截图会很有帮助。如果你还装了其他会改网页排版的扩展，也请一并说明。',
            '想附上你的设置：打开设置页，选 **诊断**，点 **生成报告**。先看一遍报告，再点 **复制报告**，粘贴到问题反馈里。报告包括 Roomy 的版本、浏览器名称和主版本号、操作系统、界面语言，以及每个网站的授权和设置；不包含聊天内容、网页地址和网页标题。Roomy 也不会自动发送它。'
        ] },
        { id: 'privacy', title: '隐私', body: [
            'Roomy 没有服务器，不会通过网络发出任何东西。你的设置保存在 Chrome 的扩展存储里。为了在时间线上显示问题，Roomy 会在同一页面里读取你自己发出的消息，但不保存这些文字，也不发送到任何地方。'
        ] }
    ]
};

export const HELP: Record<SiteLang, HelpCopy> = { en, 'zh-CN': zh };
