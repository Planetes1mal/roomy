# Manual compatibility checks

The browser suites run on stripped copies of each site, and the live sites can change their markup at any time. The maintainer runs these checks on the live sites before each release. If you change an adapter, run the checks for that site and report the results in your pull request. [Site adapters](sites.md) describes what each adapter recognizes.

For each check, record the date, the extension version, the browser version, the OS, and the result. Use sample content without private data. If a live page does not match the expected result, record the page type and the steps that show the difference.

Roomy changes the supported sites in Chrome tabs and in sites installed as Chrome apps. Desktop apps and the Gemini panel built into Chrome are out of scope.

## All sites

| Check | Expected result |
| --- | --- |
| The popup on each site, the site sections of the settings page, width units, slider ranges, and width shortcuts | Each site keeps its own values. Edits on the settings page reach open tabs. |
| Turn the site switch off in the popup, then edit values on the settings page | The page keeps the site's layout, and the toolbar icon is grey on that site's tabs. The edits are saved. Turning the switch on applies the latest values. |
| Change settings with the site open in several tabs | The changes apply without a reload. The values stay after a reload. |
| Choose **Original** width on one site, then choose a width again | The native width returns while **Original** is selected. Saved values and shortcuts stay. The other sites and the text size and spacing do not change. |
| An unrecognized layout, or a page that mounts late | An unrecognized layout keeps its native width. The popup reports the current page's status, and Roomy adds no banner to the page. |
| Use the popup and the settings page with the keyboard | The arrow keys move the width, text size, and spacing choices. The unit tabs, the shortcut fields, and the language choice work with the keyboard. On ChatGPT and Gemini the popup needs no scrolling in the ready state. |
| **Turn on for all sites** | One Chrome prompt lists every missing site. After **Allow**, the popup shows the width controls in place. If the popup closes during the prompt, opening it again shows the result. |
| The Timeline's **Earlier messages** button in a long conversation | The button shows when more than half a screen of content sits above the first user message that the Timeline knows. It hides once a load at the top brings no new user message. |

## Gemini

| Check | Expected result |
| --- | --- |
| A regular chat, and editing a user message | The messages and the composer line up. The edited text stays visible. |
| On accounts with each Gemini layout, switch between **Chat** and **Task**, then open a saved conversation. | The composer follows the chosen width in both modes. The mode buttons stay centered. In the saved chat, check a reply, a list item and a table at 140% text size. |
| Open a task with a side panel, then close the panel. | The composer and replies fit the chat pane at 100% width. The Timeline stays clear of both the text and the panel. The chat widens again when the panel closes. |
| Open the popup while a conversation is still loading. Leave it open and focus the width field. | The loading notice clears when the conversation appears. The field keeps its value and focus. |
| Maximize Brave on Windows. Start a new Gemini chat with the sidebar open and width set to 100%. | The composer leaves equal space on both sides of the chat area. Check that the entire rightmost button is visible and responds to the pointer. |
| In Brave on Windows, set width to 100% and text size to 140%. Turn Roomy off and on for Gemini. | Compare the composer width in new and existing chats. In the existing chat, measure the same reply paragraph both times. Its font size should increase by 40%. |
| Hard reload both chats with Ctrl+Shift+R. Then disable and re-enable Roomy on the extensions page. | After each step, measure the layout in the original tabs before opening the popup. Check whether the notice persists after reopening the popup. Refresh once more and compare the measurements. |
| Long code, wide tables, and images | Code and tables widen. The wrapping and scrolling controls work. Generated images keep Gemini's display size and proportions and start at the left edge of the text. With **Original** width they return to Gemini's centering. |
| Notebook **Sources** and a file attachment | **Sources** is reachable. The growing composer does not cover the landing content. |
| **Add from Drive** | The picker content and its **Add** button stay visible. |
| Drag and drop a local file | The width of the composer and the messages stays stable. |
| The Deep Research report panel open | The report keeps Gemini's own layout with the Timeline on or off. The conversation keeps the chosen width. |
| Canvas or a Deep Research side panel open | The Timeline stays visible beside the narrowed chat, and the conversation leaves room for it. |
| The learning page and a share page | The composer on the learning page widens as on the new-chat page. A share page widens its conversation and its title. |
| Gemini installed as a Chrome app, opened after quitting Chrome | The layout applies at the cold start without a manual refresh. |
| The **Earlier messages** button in a conversation longer than one history page | The button shows once a full history page of 10 user messages is loaded and the conversation is not at the top. It hides once a load at the top brings no new user message. |

## ChatGPT

| Check | Expected result |
| --- | --- |
| A conversation, a new chat, and editing a message | The conversation and the composer change width within the available chat column. |
| Set the width to 1000 px in a wide window. Open or reload the ChatGPT home page and let it finish loading before opening the popup. | The composer stays at 1000 px when suggestions appear. The popup shows the width controls. Open a conversation and click **New chat** to check the same width again. |
| Attachments, several files, multiline input, and drag and drop | Attachments and controls stay reachable. The composer grows within ChatGPT's own layout. |
| Upload sources, file and image previews, and the model and tool menus | Menus and previews keep their native size and scrolling. |
| The sidebar and Canvas | The chat width fits the remaining column. The side panel does not widen. |
| Code, tables, and tool cards | Native wrapping and scrolling stay. Embedded components keep their sizes. |
| Text size, spacing, and **Custom** spacing | The text changes. Code lines and table rows change only with the text size and keep the proportions of their native line height. Formulas scale with the text around them. Message toolbars and the composer keep their native size. |

## Claude

| Check | Expected result |
| --- | --- |
| A conversation, a new chat, and the Artifacts panel | The transcript and the composer widen together and stay aligned. With the panel open, the width is capped beside it, and the panel keeps its size and content. |
| Text size, spacing, and the Timeline | The text changes. Code lines and table rows change only with the text size and keep the proportions of their native line height. Formulas scale with the text around them. Toolbars keep their native size. A click on a Timeline row jumps to that user message with the Artifacts panel open or closed. |

## DeepSeek

| Check | Expected result |
| --- | --- |
| A conversation, a new chat, and a long conversation | The messages and the composer widen together and stay centered. DeepSeek's own navigation works across a long conversation. |
| Text size and spacing | Answers and reasoning change. Code lines and table rows change only with the text size. Code banners and buttons keep their native size. |

## Google AI Mode

| Check | Expected result |
| --- | --- |
| Open a conversation with sources on the right. Change the width, pause Roomy, then turn it back on. | The answer and follow-up box change together. Sources keep their width. Pausing restores the original column widths. |
| Wide settings at laptop width and at 2560 px: choose 70%, then a capped pixel width, then open and close the sidebar | The tabs, the answer, and the outer follow-up box stay clear of the visible panel or sidebar. The sources fit on the right. A click on the left edge of the input reaches the input. |

## Gemini Notebook

| Check | Expected result |
| --- | --- |
| Panes and the Timeline: both side panels open, either panel collapsed, both collapsed, and the quiz viewer | The side panels keep their native bounds. The input is centered. A capped pixel width and a percentage of the window both apply. Timeline jumps work after earlier user messages load. |
| The **Earlier messages** button in a conversation longer than one history page | The button shows once a full history page of 10 user messages is loaded and the conversation is not at the top. The notebook overview does not count as content above the first user message. The button hides once a load at the top brings no new user message. |

## Grok

| Check | Expected result |
| --- | --- |
| A conversation, a new chat, and the follow-up suggestions | The messages and the composer widen together and stay centered. The follow-up suggestions line up with the composer. On the new-chat page the composer widens. |
| Text size, spacing, and the Timeline | Answers and user messages change. Turn headings and message actions keep their native size. A click on a Timeline row jumps straight to that user message. |
| The automations and tasks pages | The page keeps Grok's layout. The popup says that Roomy does not change the page. |
