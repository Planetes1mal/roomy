import type { SiteLang } from '@/lib/route';

export type FigureId = 'start' | 'width' | 'text' | 'timeline' | 'settings' | 'off' | 'trouble' | 'report';
export type Part = string | { list: string[]; ordered?: true };
export type Section = { id: string; title: string; body: Part[]; figure?: FigureId };
export type TimelineSample = { label: string; questions: string[] };
export type HelpCopy = { title: string; contents: string; report: string; privacyLink: string; popup: string; settingsPage: string;
    timeline: TimelineSample; sections: Section[] };

const en: HelpCopy = {
    title: 'Roomy help',
    contents: 'On this page',
    report: 'Report a problem on GitHub',
    privacyLink: 'Read the full privacy policy',
    timeline: { label: 'The Timeline opened into a list of questions',
        questions: ['Pull a colour palette from The Great Wave', 'Turn that into CSS custom properties', 'Which pairs are safe for body text?', 'Why does the blue differ between prints?'] },
    popup: 'Roomy popup',
    settingsPage: 'Roomy settings page',
    sections: [
        { id: 'start', title: 'Getting started', figure: 'start', body: [
            'Open Gemini, ChatGPT, Claude, DeepSeek, Grok, Google AI Mode or Gemini Notebook, then click the Roomy icon in the Chrome toolbar. The popup shows the settings for that site. On any other page it lists the seven sites, and clicking a name opens that site.',
            'Roomy works on Gemini as soon as it is installed. To turn on the other six sites, click **Turn on for all sites** once, then **Allow** when Chrome asks. The popup then shows the width controls. To turn on only the site you are on, click **Only this site** instead. Chrome can also show **Allow** for Roomy in its extensions menu on a supported site.',
            'Changes save on their own and apply at once to every open tab of that site. Each site keeps its own settings. Whether they follow you to other computers depends on Chrome’s sync settings.'
        ] },
        { id: 'width', title: 'Conversation width', figure: 'width', body: [
            'Drag the slider, type a number over the current width, or click one of the width shortcuts. Choose **px** for a fixed width on a large screen, or **%** for a share of the window that follows its size. Switching between px and % brings back the width you last used in that unit on this site. A unit you haven’t used yet starts at 1000 px or 70%.',
            '**Original** gives the site its own width back. Your text size and spacing stay as you set them.',
            '**Edit shortcuts** opens the settings page, where you change the shortcut widths and the slider range.',
            'In Google AI Mode, Roomy widens the answer and the follow-up box together and leaves room for the source links. Only the width can be changed there. Ordinary Google Search and Chrome’s new tab page keep their own layout.'
        ] },
        { id: 'text', title: 'Text size and spacing', figure: 'text', body: [
            'Under **Text size**, click 100%, 110%, 125% or 140%, or use the minus and plus buttons to move in steps of 5%. Message text can go from 75% to 200% of the site’s size. The site’s menus and message box keep their own size.',
            '**Line and paragraph spacing** has three steps. **Original** is the site’s own spacing, then come **Compact** and **Tighter**. **Custom** lets you set **Line height** and **Paragraph spacing** separately.',
            'Spacing changes ordinary text only. Code blocks, tables and formulas keep the site’s own spacing.',
            'Text size and spacing work on Gemini, ChatGPT, Claude, DeepSeek and Grok.'
        ] },
        { id: 'timeline', title: 'Timeline', figure: 'timeline', body: [
            'On Gemini, ChatGPT, Claude, Grok and Gemini Notebook, the Timeline sits at the right edge of the page as a column of short marks, one for each question you asked. Point at it and it opens into a list with the first line of every question, and the one you are reading is highlighted. Click a question to jump there.',
            'With the keyboard, press Tab to reach the Timeline, use the arrow keys to choose a question, Enter to jump and Esc to close the list.',
            'DeepSeek has its own way to move through a chat, so Roomy adds no Timeline there. To turn the Timeline off on a site, open the settings page and switch off **Timeline** for that site. On ChatGPT Dots pages, the Timeline stays hidden until you switch on **Show on Dots pages** for ChatGPT there.'
        ] },
        { id: 'settings', title: 'The settings page', figure: 'settings', body: [
            'Click **Settings** at the bottom of the popup. The settings page lists the seven sites, then **General** and **Diagnostics**. Each site has its own:',
            { list: [
                '**Timeline**, on the sites that have one.',
                '**My messages use the full width**: your own messages get as wide as the answers. On Gemini, ChatGPT, Claude, DeepSeek and Grok.',
                '**Wrap long code lines**: long lines in code blocks wrap instead of scrolling sideways. Only on Gemini. On ChatGPT, use the wrap button on each code block. DeepSeek wraps long lines by itself, and on Claude they scroll inside the block.',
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
                'Check that the tab is on one of the seven sites and that Roomy is on there. Web apps installed from Chrome use the same pages and work too. Desktop apps and the Gemini panel built into Chrome are not supported.',
                'After you install or update Roomy, reload the page once. If the popup says the tab still runs an older Roomy, click **Reload tab**.',
                'If the popup says Roomy doesn’t recognise the layout, the page keeps its original width. The site has probably changed its page, so click **Report a problem** and tell us.',
                'If the popup says Roomy doesn’t change this page, open a conversation. Pages without one, such as the site’s settings, keep their own layout.',
                'In a narrow window, two large widths can look the same, because the conversation already fills the space it has. Widen the window or close the site’s sidebar to give it more room. A table wider than the conversation still scrolls sideways.',
                'Roomy leaves side panels in the site’s own layout. These are Canvas and Deep Research reports on Gemini, Canvas on ChatGPT, and the Artifacts panel on Claude. While a panel is open, the conversation uses your width within the space beside it.',
                'If another extension, theme or user style also changes the page layout, turn it off for a moment and check again. If the problem goes away, name that tool when you report it.'
            ] }
        ] },
        { id: 'report', title: 'Report a problem', figure: 'report', body: [
            'Open a bug report on GitHub and tell us the site, the steps that lead to the problem and the size of your window. A screenshot helps, with private content removed. Please also mention any other extension that changes how pages are laid out.',
            'To add your settings, open the settings page, choose **Diagnostics** and click **Create report**. Look the report over, click **Copy report** and paste it into the issue. It lists Roomy’s version, your browser and its main version number, your system, the interface language, and each site’s access and settings. It leaves out your chats, page addresses and page titles, and Roomy never sends it by itself.'
        ] },
        { id: 'privacy', title: 'Privacy', body: [
            'Roomy has no server and sends nothing over the network. Your settings stay in Chrome’s extension storage. To show a question in the Timeline, Roomy reads your own message on the same page. It does not save that text or send it anywhere.'
        ] }
    ]
};

const zh: HelpCopy = {
    title: 'Roomy 帮助',
    contents: '本页内容',
    report: '在 GitHub 上反馈问题',
    privacyLink: '查看完整的隐私政策',
    timeline: { label: '可展开成列表的时间线',
        questions: ['从《神奈川冲浪里》里取一套配色', '把它写成 CSS 自定义属性', '哪几组颜色适合正文？', '为什么每个版本的蓝都不一样？'] },
    popup: 'Roomy 弹窗',
    settingsPage: 'Roomy 设置页',
    sections: [
        { id: 'start', title: '开始使用', figure: 'start', body: [
            '打开 Gemini、ChatGPT、Claude、DeepSeek、Grok、Google AI Mode 或 Gemini Notebook，点 Chrome 工具栏里的 Roomy 图标，弹窗会显示当前网站的设置。在其他页面上，弹窗会列出全部 7 个网站，点名字就能打开。',
            'Gemini 装好 Roomy 就能用。其余 6 个网站，点一次 **在全部网站启用**，再在 Chrome 弹出的提示里点 **允许**，弹窗就会显示宽度设置。只想开启当前网站的话，改点 **只在这个网站启用**。在支持的网站上，Chrome 的扩展程序菜单里也可能出现 Roomy 的 **允许** 按钮。',
            '改动会自动保存，并立即应用到这个网站已经打开的所有标签页。每个网站的设置互不影响。设置会不会同步到你的其他电脑，取决于 Chrome 的同步设置。'
        ] },
        { id: 'width', title: '对话宽度', figure: 'width', body: [
            '拖动滑杆、直接改写宽度数字，或者点一个常用宽度都可以。大屏幕可以用 **px** 定一个固定宽度，窗口大小常变就用 **%**，宽度会跟着窗口走。在 px 和 % 之间切换时，宽度会回到你在这个网站上最后一次用该单位时的数值。还没用过的单位从 1000 px 或 70% 开始。',
            '点 **原样** 就回到网站原来的宽度，字号和间距不受影响。',
            '点 **修改常用宽度** 会打开设置页，在那里改常用宽度的数值和滑杆的范围。',
            '在 Google AI Mode 里，Roomy 会把回答和追问框一起加宽，并给右侧的来源链接留出位置，但只能调宽度。普通的 Google 搜索和 Chrome 新标签页保持原样。'
        ] },
        { id: 'text', title: '字号与间距', figure: 'text', body: [
            '在 **字号** 里点 100%、110%、125% 或 140%，也可以用减号和加号按钮，每次调 5%。消息文字可以调到网站原字号的 75% 到 200%，网站的菜单和输入框保持原来的字号。',
            '**行距和段距** 有三档：**原样** 是网站自己的间距，往下是 **紧凑** 和 **更紧凑**。选 **自定义** 可以分别设置 **行高** 和 **段距**。',
            '间距只调整普通文字。代码块、表格和公式保持网站原来的间距。',
            '字号和间距可以在 Gemini、ChatGPT、Claude、DeepSeek 和 Grok 上调整。'
        ] },
        { id: 'timeline', title: '时间线', figure: 'timeline', body: [
            '在 Gemini、ChatGPT、Claude、Grok 和 Gemini Notebook 上，页面右边有一列短横线，你问过的每个问题对应一条。鼠标移上去，它会展开成一个列表，每行是问题的第一行，正在看的问题会高亮。点一下就跳过去。',
            '用键盘时，按 Tab 进入时间线，用方向键选问题，按 Enter 跳转，按 Esc 收起列表。',
            'DeepSeek 自带在对话里跳转的方式，所以 Roomy 不在那里加时间线。想在某个网站上关掉时间线，打开设置页，关掉这个网站的 **时间线**。ChatGPT 的 Dots 页面默认不显示时间线，要显示就在设置页的 ChatGPT 里打开 **在 Dots 页面显示**。'
        ] },
        { id: 'settings', title: '设置页', figure: 'settings', body: [
            '点弹窗底部的 **设置** 就会打开设置页。左边列出 7 个网站，下面是 **通用** 和 **诊断**。每个网站各有：',
            { list: [
                '**时间线**：只在有时间线的网站上。',
                '**我的消息占满宽度**：你发的消息和回答一样宽。适用于 Gemini、ChatGPT、Claude、DeepSeek 和 Grok。',
                '**长代码自动换行**：代码块里的长行自动换行，不用左右拖动。只在 Gemini 上有。在 ChatGPT 上，用每个代码块自带的换行按钮。DeepSeek 会自己给长行换行，Claude 的长行则要在代码块里左右拖动。',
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
                '确认当前标签页是这 7 个网站之一，并且 Roomy 在这个网站上是打开的。通过 Chrome 安装的网页应用用的是同样的网页，也能用。桌面客户端和 Chrome 内置的 Gemini 面板不支持。',
                '安装或更新 Roomy 以后，把页面刷新一次。如果弹窗提示这个标签页还在运行旧版 Roomy，点 **刷新标签页**。',
                '如果弹窗提示 Roomy 还不认识页面布局，页面会保持原来的宽度。这通常是网站改了页面，请点 **报告问题** 告诉我们。',
                '如果弹窗提示 Roomy 不调整这个页面，请打开一段对话。没有对话的页面，比如网站的设置页，会保持原来的排版。',
                '窗口较窄时，两个较大的宽度看起来可能一样，因为对话已经占满了能用的空间。把窗口拉宽，或者收起网站的侧边栏，对话就有更多空间。比对话还宽的表格，仍然要左右滚动才能看全。',
                'Roomy 不改动侧边面板，它们保持网站自己的排版。这包括 Gemini 的 Canvas 和 Deep Research 报告、ChatGPT 的 Canvas，以及 Claude 的 Artifacts 面板。面板打开时，对话在面板旁边剩下的空间里，尽量按你设的宽度显示。',
                '如果另一个扩展、主题或用户样式也在改网页排版，先暂时关掉它再看一次。问题消失的话，反馈时请写上是哪一个。'
            ] }
        ] },
        { id: 'report', title: '反馈问题', figure: 'report', body: [
            '在 GitHub 上提交问题反馈，写明是哪个网站、怎样一步步出现问题，以及窗口有多大。附一张去掉隐私内容的截图会很有帮助。如果你还装了其他会改网页排版的扩展，也请一并说明。',
            '想附上你的设置，就打开设置页，选 **诊断**，点 **生成报告**。先看一遍报告，再点 **复制报告**，粘贴到问题反馈里。报告包括 Roomy 的版本、浏览器名称和主版本号、操作系统、界面语言，以及每个网站的授权和设置。报告不包含聊天内容、网页地址和网页标题，Roomy 也不会自动发送它。'
        ] },
        { id: 'privacy', title: '隐私', body: [
            'Roomy 没有服务器，不会通过网络发出任何东西。你的设置保存在 Chrome 的扩展存储里。为了在时间线上显示问题，Roomy 会在同一页面里读取你自己发出的消息，但不保存这些文字，也不发送到任何地方。'
        ] }
    ]
};

const zhTW: HelpCopy = {
    title: 'Roomy 說明',
    contents: '本頁內容',
    report: '到 GitHub 回報問題',
    privacyLink: '閱讀完整的隱私權政策',
    timeline: { label: '可展開成清單的時間軸',
        questions: ['從《神奈川沖浪裏》取一組配色', '把它寫成 CSS 自訂屬性', '哪幾組顏色適合內文？', '為什麼每個版本的藍都不一樣？'] },
    popup: 'Roomy 彈出視窗',
    settingsPage: 'Roomy 設定頁面',
    sections: [
        { id: 'start', title: '開始使用', figure: 'start', body: [
            '開啟 Gemini、ChatGPT、Claude、DeepSeek、Grok、Google AI Mode 或 Gemini Notebook，再點選 Chrome 工具列上的 Roomy 圖示，彈出視窗就會顯示這個網站的設定。在其他頁面上，彈出視窗會列出全部七個網站，點選名稱就能開啟。',
            'Roomy 安裝後就能在 Gemini 上使用。其餘六個網站，請點一次 **在所有網站啟用**，等 Chrome 詢問時再點 **允許**，彈出視窗就會顯示寬度設定。如果只想開啟目前的網站，請改點 **只在這個網站啟用**。在支援的網站上，Chrome 的擴充功能選單裡也可能出現 Roomy 的 **允許** 按鈕。',
            '變更會自動儲存，並立即套用到這個網站所有已開啟的分頁。每個網站的設定各自獨立。設定會不會同步到你的其他電腦，取決於 Chrome 的同步處理設定。'
        ] },
        { id: 'width', title: '對話寬度', figure: 'width', body: [
            '拖曳滑桿、直接改寫寬度數字，或點選一個寬度快捷值都可以。大螢幕可以用 **px** 設定固定寬度，視窗大小常變就用 **%**，寬度會跟著視窗調整。在 px 和 % 之間切換時，寬度會回到你在這個網站上最後一次使用該單位時的數值。尚未用過的單位會從 1000 px 或 70% 開始。',
            '點 **原樣** 就會恢復網站原始寬度，字型大小和間距仍維持你的設定。',
            '點 **編輯快捷值** 會開啟設定頁面，你可以在那裡修改寬度快捷值和滑桿範圍。',
            '在 Google AI Mode 中，Roomy 會把回答和追問框一起加寬，並為右側的來源連結保留空間，但只能調整寬度。一般的 Google 搜尋和 Chrome 新分頁則維持原本的版面。'
        ] },
        { id: 'text', title: '字型大小與間距', figure: 'text', body: [
            '在 **字型大小** 下點選 100%、110%、125% 或 140%，也可以用減號和加號按鈕，每次調整 5%。訊息文字可以設為網站原始大小的 75% 到 200%，網站的選單和輸入框則維持原本的大小。',
            '**行距與段距** 有三段：**原樣** 是網站本身的間距，接著是 **緊湊** 和 **更緊湊**。選擇 **自訂** 就能分別設定 **行高** 和 **段落間距**。',
            '間距只調整一般文字。程式碼區塊、表格和公式維持網站原本的間距。',
            '字型大小與間距適用於 Gemini、ChatGPT、Claude、DeepSeek 和 Grok。'
        ] },
        { id: 'timeline', title: '時間軸', figure: 'timeline', body: [
            '在 Gemini、ChatGPT、Claude、Grok 和 Gemini Notebook 上，頁面右側有一列短橫線，你問過的每個問題對應一條。把滑鼠移上去，它會展開成一份清單，每行是問題的第一行，正在閱讀的問題會醒目標示。點一下就會跳到那裡。',
            '使用鍵盤時，按 Tab 進入時間軸，用方向鍵選擇問題，按 Enter 跳轉，按 Esc 收起清單。',
            'DeepSeek 本身就有在對話中移動的方式，所以 Roomy 不會在那裡加上時間軸。如果想在某個網站關閉時間軸，請開啟設定頁面，關閉該網站的 **時間軸**。ChatGPT 的 Dots 頁面預設不顯示時間軸，如果想顯示，請在設定頁面的 ChatGPT 中開啟 **在 Dots 頁面顯示**。'
        ] },
        { id: 'settings', title: '設定頁面', figure: 'settings', body: [
            '點選彈出視窗底部的 **設定** 就會開啟設定頁面。頁面左側列出七個網站，下方是 **一般** 和 **診斷**。每個網站各有：',
            { list: [
                '**時間軸**：只在有時間軸的網站上。',
                '**我的訊息使用完整寬度**：你送出的訊息和回答一樣寬。適用於 Gemini、ChatGPT、Claude、DeepSeek 和 Grok。',
                '**程式碼長行自動換行**：程式碼區塊中的長行會自動換行，不必左右捲動。只有 Gemini 有這個選項。在 ChatGPT 上，請使用每個程式碼區塊上的換行按鈕。DeepSeek 會自行替長行換行，Claude 的長行則會在程式碼區塊內左右捲動。',
                '**寬度快捷值與滑桿範圍**：五個寬度快捷值和滑桿兩端的數值，像素和視窗百分比各一組。縮小範圍後，超出範圍的寬度會自動移到範圍內。'
            ] },
            '在 **一般** 中可以設定 Roomy 本身選單的 **介面語言**，預設為 **跟隨 Chrome**。',
            '**診斷** 用來產生設定報告，做法請見下方的「回報問題」。'
        ] },
        { id: 'off', title: '在單一網站關閉 Roomy', figure: 'off', body: [
            '如果某個網站顯示不正常，請點選彈出視窗頂端網站名稱旁的開關。頁面會立刻恢復原本的版面，寬度、字型大小和間距的設定會收合成一行說明。你的設定會保留，重新開啟 Roomy 後就會套用。',
            '如果想在所有網站停用 Roomy，請到 Chrome 的擴充功能頁面 chrome://extensions 關閉或移除它。'
        ] },
        { id: 'trouble', title: '設定沒有套用時', figure: 'trouble', body: [
            { ordered: true, list: [
                '確認目前分頁是這七個網站之一，而且 Roomy 在這個網站上是開啟的。從 Chrome 安裝的網頁應用程式使用同樣的網頁，也能使用。桌面版應用程式和 Chrome 內建的 Gemini 面板不支援。',
                '安裝或更新 Roomy 後，請重新載入頁面一次。如果彈出視窗顯示這個分頁仍在執行舊版 Roomy，請點選 **重新載入分頁**。',
                '如果彈出視窗顯示 Roomy 無法辨識頁面版面，頁面會維持原始寬度。這通常表示網站改版了，請點選 **回報問題** 告訴我們。',
                '如果彈出視窗顯示 Roomy 不會調整這個頁面，請開啟一段對話。沒有對話的頁面，例如網站的設定頁面，會維持原本的版面。',
                '視窗較窄時，兩個較大的寬度看起來可能一樣，因為對話已經佔滿可用的空間。加寬視窗或收起網站的側邊欄，對話就有更多空間。比對話還寬的表格仍然需要左右捲動才能看完整。',
                'Roomy 不會改動側邊面板，面板維持網站本身的版面。這包括 Gemini 的 Canvas 和 Deep Research 報告、ChatGPT 的 Canvas，以及 Claude 的 Artifacts 面板。面板開啟時，對話會在旁邊剩下的空間裡，盡量依照你設定的寬度顯示。',
                '如果其他擴充功能、主題或使用者樣式也會改變網頁版面，請先暫時關閉它再檢查一次。如果問題消失了，回報時請寫明是哪一個。'
            ] }
        ] },
        { id: 'report', title: '回報問題', figure: 'report', body: [
            '到 GitHub 建立錯誤回報，寫明是哪個網站、怎樣一步步出現問題，以及視窗大小。附上一張去除私人內容的螢幕截圖會很有幫助。如果你還安裝了其他會改變網頁版面的擴充功能，也請一併說明。',
            '如果想附上你的設定，請開啟設定頁面，選擇 **診斷**，點選 **產生報告**。先檢查一遍報告，再點 **複製報告**，貼到問題回報中。報告包含 Roomy 的版本、瀏覽器名稱和主要版本號、作業系統、介面語言，以及各網站的存取權限與設定。報告不包含你的對話、網頁網址和網頁標題，Roomy 也不會自動傳送報告。'
        ] },
        { id: 'privacy', title: '隱私權', body: [
            'Roomy 沒有伺服器，不會透過網路傳送任何資料。你的設定儲存在 Chrome 的擴充功能儲存空間中。為了在時間軸上顯示問題，Roomy 會在同一個頁面讀取你自己送出的訊息，但不會儲存這些文字，也不會傳送到任何地方。'
        ] }
    ]
};

export const HELP: Record<SiteLang, HelpCopy> = { en, 'zh-CN': zh, 'zh-TW': zhTW };
