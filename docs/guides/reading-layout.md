# Read tables, code, and long answers more comfortably

[繁體中文](./reading-layout.zh-TW.md)

The steps below use Gemini as the example. The ChatGPT, Claude and DeepSeek sections at the end cover what differs on those sites. Open a conversation on **gemini.google.com**, then open Roomy from Chrome's extensions menu or its pinned toolbar icon. Keep an existing answer visible while you change a setting, so you don't need to ask Gemini to generate it again. Roomy saves each change and applies it to open Gemini tabs. Whether settings sync across devices depends on your browser's sync settings.

The popup holds what you change while you read: the **Roomy on Gemini** switch, **Conversation width**, **Text size**, and **Line and paragraph spacing**. Everything else is on the settings page. To open it, click **Settings** at the bottom of the popup, then choose **Gemini** under **Sites**.

## A comparison table is too narrow

Use an answer with several columns, such as a comparison of three tools by purpose, cost, limits, setup and alternatives.

1. Open the popup and choose **px** under **Conversation width**.
2. Click the **1200** width shortcut, or type 1200 in the width field.
3. Close the popup and look at the same table. Check whether the headings are easier to scan and whether fewer cells wrap onto several lines.
4. If you often resize the window, choose **%** and click **90**. Roomy calculates the percentage from the width of the browser window.

The sidebar and the page padding limit how much of the window the chat can use. A wide table can still scroll sideways. For more room, widen the window or close Gemini's sidebar.

Keep the text size at 100% for the first comparison. When the columns fit as well as the window allows, change the text size on its own, so you can tell which change helped.

## A long code line goes off the right edge

1. Scroll to an answer with a long line in a code block.
2. Choose a width that fits your window, for example **1200 px** on a wide display.
3. Click **Settings** at the bottom of the popup and choose **Gemini**. Turn on **Wrap long code lines**.
4. Go back to the Gemini tab and check that the long line continues on more lines.
5. Turn wrapping off when you need to see the original line layout, aligned columns or indentation.

Wrapping changes only how the code looks. Roomy doesn't change the code text. A wrapped code block is taller, so you may scroll more. This setting applies to code blocks, not to every embedded editor or canvas that Gemini shows. If only one embedded view ignores it, report that view.

## Text is too small, but browser zoom makes everything larger

Use **Text size** in the popup to change the conversation text without changing Chrome's page zoom.

1. Keep your browser at a comfortable zoom level. For a fair comparison, use the same zoom before and after.
2. Click **+** under **Text size** until it shows **110%** or **115%**. The range is **75%** to **200%**, in steps of 5.
3. Keep **Line and paragraph spacing** at **Original** to start. If the lines then feel too far apart, choose **Compact** or **Tighter**.
4. To set line height and paragraph spacing separately, choose **Custom**. Line height goes from 1.15 to 1.8, and paragraph spacing from 0 to 24 px.
5. To go back to the site's own spacing, choose **Original**.

Text size changes conversation text, including code and headings. It doesn't change Chrome's toolbar or the Roomy popup. Larger text can make tables and code wrap more, so check those parts of the answer again. Text size and spacing are separate settings. At **Original** spacing, the site's paragraph gaps stay the same, and its line height grows with the text. **Compact** and **Tighter** reduce the space between lines and paragraphs of prose. Code blocks and table cells keep their own line height at every spacing setting. Inline code follows its paragraph.

For long answers, start with **1000 px**, **110%** text, **Original** spacing and code wrapping off.

## The page looks wrong after Roomy changes it

1. Open the popup on that page.
2. Turn off **Roomy on Gemini** at the top of the popup.

The page goes back to Gemini's original layout at once. The popup hides the controls and says that your settings are saved. Turn the switch on again to bring your settings back. To keep Roomy's text settings but use the site's own width, choose **Original** under **Conversation width** instead.

## A setting seems to do nothing

Work through these checks on the same answer:

1. **Check the page.** Roomy supports `gemini.google.com`, also when you install it as a Chrome app. It doesn't change a separate Gemini desktop app, AI Studio or Chrome's built-in Gemini panel.
2. **Check the popup.** If the popup says that Roomy can't change the site yet, click **Turn on for all sites** and allow access in Chrome's dialog. If it says that the tab still runs an older Roomy, click **Reload tab**. If the switch at the top is off, turn it on.
3. **Make the difference visible.** Compare 800 px and 1200 px in a wide window. If your slider range leaves out a value, choose two values inside the range. In a narrow window, both widths can hit the same limit.
4. **Check the view.** Ordinary conversations, notebooks and Deep Research can have different layouts. Roomy uses a separate 1600 px width when it finds the Deep Research response view, so a slider change there may not match an ordinary conversation.
5. **Check other layout tools.** If you use another Gemini theme, width extension or user style, turn off that layout change for a moment and compare again. Report whether the problem happens only when both are on.
6. **Write a small reproduction.** Include the page type, the approximate window size, the width and unit, the text size, the code wrap state and the steps. If you share an image, remove private conversations and account details first.

To share your settings, click **Settings** in the popup and open **Diagnostics**. Click **Create report**, read the report, then click **Copy report** and paste it into a [GitHub issue](https://github.com/Planetes1mal/roomy/issues). The report includes the Roomy version, the browser's main version number, the platform and each site's layout settings. It leaves out conversations, page addresses and titles. Roomy never sends it by itself.

## Reference settings

| Situation | First setting to try | What to check |
|---|---|---|
| Several table columns | 1200 px, text 100% | Column labels, cell wrapping and any sideways scroll |
| Long code | 1200 px, code wrap on, text 100% | Whether long lines are visible, and the extra height |
| Long prose | 1000 px, text 110%, spacing Original | Line length and space between paragraphs |
| Window you resize often | 90%, text 100% | Fit after you resize the window or open the sidebar |

New installs start at **1000 px**, **100%** text, **Original** spacing and code wrapping off. The width shortcuts start at 800, 1000, 1200, 1350 and 2000 px, and at 50, 70, 80, 90 and 100%. To change them, click **Edit shortcuts** under **Conversation width**. Existing installs keep their saved settings.

Maintainer references: [settings defaults and normalization](../../src/shared/settings.ts), [Gemini layout rules](../../src/content/gemini-content.css) and [Gemini content behavior](../../src/content/gemini-content.js).

## ChatGPT

Open ChatGPT and click the Roomy icon. If ChatGPT still needs access, click **Turn on for all sites** and allow access in Chrome's dialog. Text size, spacing and full-width messages work as described above, with separate saved values for ChatGPT. Spacing changes prose only. Code lines, table rows and formulas keep ChatGPT's own spacing. Roomy has no code wrap setting for ChatGPT. Use the wrap button on each code block.

To compare with the original page, turn off **Roomy on ChatGPT** at the top of the popup. Roomy pauses everything on ChatGPT and keeps your settings.

## Claude

Open Claude and click the Roomy icon. If Claude still needs access, click **Turn on for all sites** and allow access in Chrome's dialog. Width, text size, spacing, full-width messages and the Timeline work as described above, with separate saved values for Claude. Spacing changes prose only. Code lines, table rows and formulas keep Claude's own spacing. Claude has no code wrap control, so long code lines scroll inside the block.

Roomy adjusts Claude's conversation pages and the new-chat page. When the Artifacts panel is open, the conversation fits the space beside the panel. Roomy doesn't change the panel or its content. Projects, settings, Claude Code and shared pages keep their original layout, and the popup says so.

## DeepSeek

Open DeepSeek and click the Roomy icon. If DeepSeek still needs access, click **Turn on for all sites** and allow access in Chrome's dialog. Width, text size, spacing and full-width messages work as described above, with separate saved values for DeepSeek. Use DeepSeek's own navigation to move between messages. Spacing changes prose only. Code lines, table rows and formulas keep DeepSeek's own spacing. DeepSeek wraps long code lines itself, so Roomy has no code wrap setting there.

Roomy adjusts DeepSeek's conversation pages and the new-chat page. The message box widens with the conversation. The reasoning shown above an answer uses the same text settings as the answer.
