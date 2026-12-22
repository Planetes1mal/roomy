# Site adapters

This reference describes the adapter of each site in [`src/shared/sites.ts`](../src/shared/sites.ts), in registry order. Each section follows the fields of `SiteAdapter` in [`src/content/runtime/adapter.ts`](../src/content/runtime/adapter.ts). [How Roomy is built](engineering.md) explains surfaces, width strategies, and the Timeline.

Two terms recur in every section:

- **Insets** are the adapter's `rail` values in pixels. `topInset` and `bottomInset` keep the Timeline away from the top of the scroll container and from the footer. `scrollInset` is the space left above a user message after a jump. An adapter without `rail` uses 56, 8, and 72.
- **Watch** is the adapter's `watch` field. It lists the elements (`markers`), attributes, classes, and events that make the runtime look at the page again, and its `timing`: `frame` waits for the next animation frame, and `beforePaint` applies a layout change in the mutation callback.

## Gemini

| Field | Value |
| --- | --- |
| Id | `gemini` |
| Match pattern | `https://gemini.google.com/*` |
| Access | `required` |
| Since | 1.0.0 |
| Storage | `gemini-legacy` |
| Capabilities | `width`, `navigation`, `reading`, `userFullWidth`, `codeWrap` |
| Adapter | [`gemini.ts`](../src/content/sites/gemini.ts), [`gemini.css`](../src/content/sites/gemini.css) |
| Browser suites | `gemini-composer.js`, `message-width.js`, `navigation-surfaces.js`, `reading-scroll.js`, `performance.js` |

**Surfaces.** The adapter returns these surfaces:

- In the newer layout, `[data-chat-container]` holds the chat pane. The adapter returns `chat` when an article in `[data-chat-scrollport]` contains a user query or model response. The scrollport is the root and the scroll container. The composer dock marks the bottom edge for the Timeline. With only a prompt form in the dock, the adapter returns `home` for both Chat and Task. An empty pane is `unknown` while it loads.
- `chat` when `chat-window infinite-scroller.chat-history` is visible. The scroller is the root and the scroll container. The column is the first `.conversation-container` in it, or the scroller itself.
- `home` when there is no scroller but the page has a conversation container, a `share-turn-viewer`, or the composer's `.input-area-container` or `input-area-v2`. The new-chat page and share pages are `home` surfaces.
- `unknown` when none of these exist but a `chat-window`, `input-container`, or `share-viewer` does.
- `notApplicable` on every other page, such as the library and scheduled actions.

**Width.** Both layouts use `mode: 'inline'` and the root variable `--wgx-fit`. In the newer layout, CSS caps the message columns and the prompt form's wrapper at that width. Tables and their wrappers fill the reply column. The mode switch, generated images and adjoining panels keep their native sizes.

In the older layout the adapter writes the declarations in its `TABLE` with `!important` on the matching elements. It also gives the drop zones inside the composer `max-width: 100%`. `gemini.css` limits the conversation containers, user messages, responses, and tables to `--wgx-fit`. While width is on, Roomy hides `hallucination-disclaimer`.

The `input-container` shell stays at full width. Roomy caps `.input-area-container` and `input-area-v2` at `--wgx-fit` and lets Gemini set their widths. On the new-chat page, Gemini positions the composer with offsets on both sides. At `width: 100%`, the composer would start at the left offset and span the entire shell. That would clip the rightmost button.

The width rules inside `@scope (html.wider-width-active) to (immersive-panel)` stop at the Deep Research report panel, so the report keeps Gemini's own layout.

`gemini.css` keeps these boundaries:

- Upload cards and the file drop area sit under the composer shell and take the composer's inner width.
- No width rule targets `.cdk-overlay-pane`, `.mat-menu-panel`, or `[role="dialog"]`, so Drive pickers and menus keep their own layout.
- The rules for sidenav overflow and height apply only at 960 px and wider, and only to a sidenav that holds a chat.
- On the learning page (`/students`), Gemini caps `.learn-page-container` at 760 px. Roomy lifts that cap when the container holds the composer, so the composer widens as on the new-chat page.
- On a share page (`/share/:id`), `share-viewer` holds a header and a `.chat-history` capped at 800 px. Roomy lifts the caps of `.chat-history` and `.top-container`, and limits each `.share-turn-viewer` and the `.share-title-section` to `--wgx-fit`.
- Generated images keep Gemini's display size and start at the left edge of the text. The `captions` effect pads each image's caption row so the caption lines up with the image.
- The rules for `response-container`, `.response-container`, and `.presented-response-container` handle Gemini layouts that users reported. A synthetic test alone is not a reason to remove them.

**Text size and spacing.** Gemini uses its own reading engine (`engine`) instead of the shared one. When the script starts during parsing, the first scan waits for `DOMContentLoaded`. The engine measures every node in `document.body` that matches `readingRoot` or `readingText`, in answers and in user messages. It leaves out overlays and menus (`readingExcluded`). It marks nodes with `data-wg-typography`, `data-wg-line`, `data-wg-spacing`, and `data-wg-gap`, and it stores the measurements in `--wg-native-*` variables. These names come from Wider Gemini, and `gemini.css` styles them. Code blocks and table cells (`readingFixed`) keep the proportions of their line height. **Wrap long code lines** (`codeWrap`) sets `data-wgx-code-wrap` on `<html>`, and `gemini.css` wraps `pre code` and Gemini's code containers. **My messages use the full width** comes from rules in `gemini.css` under `[data-wgx-full]`.

In the newer layout, Gemini sets a font size on spans inside paragraphs, headings and list items. Roomy measures those spans as well as the blocks around them.

**Timeline.** In the newer layout, `turns` reads `[data-testid="user-prompt-content"]` inside each `[data-test-id="user-query"]`. In the older layout it reads the `.query-text-line` lines in each top-level `user-query`. While you edit a user message, Gemini replaces those lines with a textarea. The text then comes from the last lines seen or from the textarea. Only the older layout sets `historyPage` to 10. The insets are 16, 8, and 16.

With width off, the adapter makes room for the Timeline with padding on both sides of the scroller and the composer (`padding`, with `!important`). With width on, the runtime caps `--wgx-fit` so that each side of the column keeps room for the Timeline. It measures that room from the center of the column to the nearer edge of the scroller. A side panel such as Canvas or a Deep Research report narrows the chat. Gemini's scroller then keeps 12 px of left padding and, on Windows, a 12 px classic scrollbar on the right, so the column is not centered in the scroller. The nearer edge decides the room.

The adapter's `status` function returns a shorter status. It reports the Timeline as `idle` where the other sites report `notApplicable`.

**Watch.** The adapter watches for the chat pane, scrollport, composer dock, prompt input, user queries and model responses. In the older layout it watches for conversation containers, `share-turn-viewer`, `user-query`, `input-container`, `.input-area-container`, `input-area-v2`, upload cards, file drop areas and `single-image`. The watched classes include `xap-drag-in-progress`. The watched events are `dragenter`, `dragover`, `drop` (handled 200 ms later), and `load` on the images in `single-image`. The timing is `frame`.

Latest live check: 2026-12-21.

## ChatGPT

| Field | Value |
| --- | --- |
| Id | `chatgpt` |
| Match pattern | `https://chatgpt.com/*` |
| Access | `optional` |
| Since | 3.0.0 |
| Storage | `default` |
| Capabilities | `width`, `navigation`, `reading`, `userFullWidth`, `dotsTimeline` |
| Adapter | [`chatgpt.ts`](../src/content/sites/chatgpt.ts), [`chatgpt.css`](../src/content/sites/chatgpt.css) |
| Browser suites | `chatgpt-reading.js`, `navigation-surfaces.js`, `timeline.js`, `reading-scroll.js` |

**Surfaces.** ChatGPT keeps cached routes connected with zero size after a navigation, so `discover` uses only visible elements. The Dots list, the Dots composer, the conversation, and its footer count only when they carry ChatGPT's own width class `max-w-(--thread-body-max-width)` and sit outside dialogs and menus. `discover` tries these surfaces in order and returns the first one it finds:

1. Dots: `.messaging-root .thread-pane .message-list`. This is a `chat` surface with the label `dots`. Dots renders both roles with the same Markdown, so the user messages are the rows `article.message-row.self:has(.message-surface)`. Mutations inside the list do not start a new discovery (`sealed`). On `/dots` pages the Timeline shows only when **Show on Dots pages** (`dotsTimeline`) is on.
2. Ordinary chat: `main [data-thread-user-message-navigation-content]` inside `[data-app-action-timeline-scroll]`, with the footer `[data-pip-obstacle="thread-footer"]`. This is a `chat` surface. Without the footer, the surface has no width owners.
3. Quick chat: `section[data-pip-obstacle="quick-chat"]`, with the label `quickChat`. Width stays native. With a transcript it is a `chat` surface with the Timeline, the insets 8, 8, and 16, and padding at the end of the transcript. Without a transcript it is a `home` surface.
4. Signed-out conversation: `section[data-web-mobile-conversation][data-conversation-id]` with the composer `[data-composer-positioner]`. This is a `chat` surface.
5. Home: a form with `data-composer-placement="home"` inside a `max-w-(--thread-body-max-width)` box or inside a project home's `max-w-[var(--thread-content-max-width)]` box, or `main[data-default-home] [data-composer-positioner]`. ChatGPT can remove `data-chatgpt-composer` when the home page finishes loading. The placement stays on the form.
6. `notApplicable`: a page document (`[data-page-document-selection]`), a `/space` page, or a page with none of the `conversationShell` selectors, such as the GPT store, the image library, the projects list, and Codex.
7. `unknown`: any other page.

**Width.** Every owner uses `variable`. `chatgpt.css` overrides `--thread-content-responsive-max-width` on the owners only, never on `:root` or `body`. ChatGPT's own calculation from `--thread-content-max-width` to `--thread-body-max-width` and its inline padding stay. The requested width is capped at the available width minus that padding (`--thread-body-inline-padding`) and the Timeline gutter. The conversation measures its own pane. Every other owner, such as the footer, gets the width of the conversation's parent (`available`). ChatGPT can reserve a scrollbar gutter for the conversation while its absolutely positioned footer spans that gutter, and the shared width keeps them aligned.

A project home's box has 20 px of padding. Roomy gives it `box-sizing: content-box` and `width: auto`, so `max-width` caps the content at the requested width. The signed-out conversation and its composer use `--mobile-thread-content-margin-inline` for their margins. Tables (`[data-d-component="table"]`) take the full column width.

**Text size and spacing.** Answers are `[data-markdown-text-style="assistant-message"]`, `[data-message-author-role="assistant"] .markdown`, or `[data-assistant-markdown]`. User messages match `USER_BUBBLE`. The root of an answer holds controls with `font: inherit`, so Roomy scales the text elements inside each answer and leaves the root alone. Code blocks (`[data-markdown-copy="code-block"] code`) change size with the text and keep their line height (`fixedLine`). ChatGPT keeps its own wrap button. The floating composer overlay (`[data-composer-overlay-floating-ui]`) is excluded.

Writing blocks (`[data-testid="chatgpt-writing-block"]`) show their text in a ProseMirror editor. The editor is `contenteditable="true"` when open and `"false"` in the collapsed preview. ProseMirror redraws a paragraph when anything changes the paragraph's attributes. Roomy therefore marks only the root of the editor, and the paragraphs inherit the scaled size and the unitless line height.

With **My messages use the full width** on, the bubble's wrapper (`.message-bubble-wrap`) stops 73 px short of the column's edge.

**Timeline.** Keys come from `data-turn-key` or `data-message-id`. The text comes from `.message-text` when the message has one. Outside quick chat the insets are 56, 8, and 72.

**Watch.** The watched attributes are `data-thread-user-message-navigation-content`, `data-pip-obstacle`, `data-composer-placement`, `data-app-action-timeline-scroll`, `data-chatgpt-composer`, and `data-composer-overlay-floating-ui`. The timing is `frame`.

Latest live check: 2026-12-21.

## Claude

| Field | Value |
| --- | --- |
| Id | `claude` |
| Match pattern | `https://claude.ai/*` |
| Access | `optional` |
| Since | 3.1.0 |
| Storage | `default` |
| Capabilities | `width`, `navigation`, `reading`, `userFullWidth` |
| Adapter | [`claude.ts`](../src/content/sites/claude.ts), [`claude.css`](../src/content/sites/claude.css) |
| Fixture | `tests/e2e/fixtures/claude/` |

**Surfaces.** The adapter returns these surfaces:

- `chat` when `[data-testid="transcript-list"]` is visible. The scroll container is the nearest `[data-autoscroll-container]`. The footer is `[data-chat-input-container]` inside the chat column `[data-testid="chat-column"]`. When the scroll container is `[data-claude-chat-column][data-autoscroll-container]`, the Timeline always reserves its 24 px gutter (`fullGutter`). A shared conversation (`/share/:id`) has a transcript but no chat column.
- `home` when the editor `[data-testid="chat-input"]` is visible without a transcript. On the new-chat page the editor sits in a composer grid, a `[data-chat-input-container]` with a `form[data-composer-card-holder]` inside `[data-new-page-scroll-column]`. On the older new-chat page it sits in `[data-chorus-card-slot]`.
- `unknown` when a chat column or `[data-testid="chat-column-body"]` is visible without a recognized transcript.
- `notApplicable` on every other page, such as projects, settings, and Claude Code pages.

**Width.** Claude sizes the transcript and the chat column from one CSS variable, `--transcript-width`. The chat column is a `variable` owner, and `claude.css` overrides `--transcript-width` on it. The value is the requested width plus 2rem, the transcript's padding. It is capped at the available width minus the column's padding and the Timeline gutter. The composer follows because it spans the chat column. With the Artifacts panel open, the chat pane shrinks and the cap follows it. Roomy does not touch the panel.

On a shared conversation the owner is the transcript's wrapper. `claude.css` sets `--transcript-width` on the wrapper and raises the wrapper's `max-width` to that width plus its padding. On the new-chat page the composer grid is a `variable` owner, and `claude.css` sets the grid's one column to the requested width. On the older new-chat page the owner is the child of `[data-chorus-card-slot]` that holds the editor, with the `maxWidth` strategy.

**Text size and spacing.** Answers are `.standard-markdown` or `.prose` inside `[data-testid="assistant-message"]`. User messages are `[data-testid="user-message"]`. Message actions and `.sr-only` headings are excluded. Full-width user messages stop at their row (`article[data-transcript-row]`). Claude has no wrap button for code blocks, so the site has no `codeWrap`.

**Timeline.** Keys come from `data-turn-key`. The insets are 56, 8, and 72.

**Watch.** The watched attributes are `data-testid`, `data-is-streaming`, `data-chat-hidden`, `data-turn-key`, `data-autoscroll-container`, `data-chat-input-container`, and `data-chorus-card-slot`. The timing is `frame`.

Latest live check: 2026-12-21.

## DeepSeek

| Field | Value |
| --- | --- |
| Id | `deepseek` |
| Match pattern | `https://chat.deepseek.com/*` |
| Access | `optional` |
| Since | 3.2.0 |
| Storage | `default` |
| Capabilities | `width`, `reading`, `userFullWidth` |
| Adapter | [`deepseek.ts`](../src/content/sites/deepseek.ts), [`deepseek.css`](../src/content/sites/deepseek.css) |
| Fixture | `tests/e2e/fixtures/deepseek/` |

Most class names on DeepSeek are build hashes. The adapter relies on the `ds-*` classes and on the structure around `textarea`.

**Surfaces.** The adapter returns these surfaces:

- `chat` when `.ds-virtual-list-visible-items` is visible inside `.ds-virtual-list-items` inside `.ds-virtual-list`. The conversation is a virtual list that mounts only the messages near the viewport. `.ds-virtual-list` is the scroll container and the pane.
- `unknown` when a list or its visible items are on the page without the rest of that structure. A conversation is therefore never taken for the new-chat page.
- `home` when a `textarea` is visible without a list. `widthOwner` starts at the editor's parent and finds the nearest ancestor with a positive pixel `max-width`. It measures without Roomy's styles and skips percentage limits, even when the pane is narrower than the pixel limit. That element is a `maxWidth` owner.
- `notApplicable` on every other page.

**Width.** DeepSeek pads the list items with `calc((100% - var(--message-list-max-width)) / 2)`, and the composer uses the same variable. The scroll container is a `variable` owner. `deepseek.css` sets `--message-list-max-width` on it to the requested width plus both side paddings (`--message-list-padding-horizontal`, 44 px if the site does not set it), capped at the full width of the list. Tables in answers (`.ds-scroll-area` around a `table`) take the full width.

**Text size and spacing.** Messages are `.ds-message`. Answers and the reasoning above them are `.ds-markdown`. A user message is the `div` that holds `.ds-collapsible-text`. Roomy scales the `span` that holds the words, so a check that measures `.ds-collapsible-text` sees its native size. DeepSeek wraps code lines itself. The code banner (`.md-code-block-banner-wrap`) and every `.ds-button` and `[role="button"]` are excluded.

**Timeline.** DeepSeek has its own message navigation, so the site has no `navigation` capability. Roomy leaves DeepSeek's navigation and its gutter to the site.

**Watch.** The markers are the list parts, `.ds-message`, and `textarea`. The timing is `frame`.

Latest live check: 2026-12-21.

## Google AI Mode

| Field | Value |
| --- | --- |
| Id | `googleaimode` |
| Match pattern | `https://www.google.com/*`, limited to `/` and `/search` (`paths`) |
| AI Mode URL | `/search` with `udm=50` (`modeUrl`). The popup opens `https://www.google.com/search?udm=50` (`openUrl`). |
| Access | `optional` |
| Since | 3.3.0 |
| Storage | `default` |
| Capabilities | `width` |
| Adapter | [`googleaimode.ts`](../src/content/sites/googleaimode.ts), [`googleaimode.css`](../src/content/sites/googleaimode.css) |
| Fixture | `tests/e2e/fixtures/googleaimode/` |

Google's class names are short build names, such as `.y4VEUd` for the follow-up dock. The adapter keeps all of them in `selectors`.

**Surfaces.** The content script runs on the Google home page and on search results. The home page toggle and Chrome's new-tab entry can show the composer before a conversation exists. The adapter waits for the main AI grid (`[role="main"][data-artifact-opened]`) and its fixed follow-up composer:

- `chat` when the grid holds a turn (`[data-scope-id][data-mlbl]`) with its question or answer.
- `home` when the grid holds the composer and no turn.
- `unknown` when a turn has no question or answer, when an answer has no turn, or when the grid has an editor but no recognized composer.
- `notApplicable` when there is no AI grid, as in an ordinary search.

**Width.** With `data-artifact-opened="false"`, the `googleGrid` strategy supports two layouts:

- The 22-column grid has 20 px gaps, twelve answer tracks, eight source tracks and two outer gutters. Google sets `--rhs-width` and `--rhs-margin`. The composer spans twelve tracks.
- The five-column grid has no CSS column gap. The composer occupies the second track alone. Roomy reads the original answer width, space between columns and source width from tracks two through four of the outer grid. Those measurements stay available while Roomy resizes the inner grid.

Other layouts keep their native width, including narrow windows where the composer spans both the answer and the sources.

The `motion` effect does the layout. It writes variables on the shared ancestor `.e9EfHf`, which drives three grids with one inherited length: the main grid, the follow-up dock, and the grid of search tabs above the main element (`.DZ13He.YNk70c > .P3mIxe`). `googleaimode.css` builds the column tracks from these variables. The question bubble (`.ilZyRc[data-rfsp]`) gets the same width and keeps its native wrapping. The effect measures the visible inner edge of Google's history panel and collapsed sidebar, which is the left edge on a right-to-left page, because the grid can start behind either one. It centers the answer and the sources in the free area and allows for the outer inset of the follow-up box. While the sidebar moves, the effect follows its transform on every frame and caps each intermediate answer width to the space left beside the sources.

The first wide layout appears without motion. Later width changes run a 350 ms CSS spring on `--wg-aim-answer` and `--wg-aim-bias`. Under reduced motion there is no transition. When width turns off, the effect first returns the grid to its native width and gutters (`data-wg-aim-motion="returning"`). It removes its markers after the transition ends.

**Text size, spacing, and Timeline.** The site has only the `width` capability.

**Watch.** The markers are the grid, turns, answers, the composer, the dock, the editor, the question bubble, the search tabs, and the sidebar. The watched attributes are `data-artifact-opened`, `data-mlbl`, and `aria-hidden`. The timing is `beforePaint`, so a layout change applies in the mutation callback. During a View Transition the layout therefore does not wait for an animation frame.

Latest live check: 2026-12-21.

## Gemini Notebook

| Field | Value |
| --- | --- |
| Id | `notebooklm` |
| Match pattern | `https://notebook.google.com/*` |
| Access | `optional` |
| Since | 3.4.0 |
| Storage | `default` |
| Capabilities | `width`, `navigation` |
| Adapter | [`notebooklm.ts`](../src/content/sites/notebooklm.ts), [`notebooklm.css`](../src/content/sites/notebooklm.css) |
| Fixture | `tests/e2e/fixtures/notebooklm/` |

**Surfaces.** The adapter returns these surfaces:

- `notApplicable` when no `notebook chat-panel` is visible, as on the notebook list.
- `unknown` when the chat panel has no transcript (`.chat-panel-content`) or no omnibar (`omnibar .omnibar-container`), when the transcript has neither a message pair nor the notebook overview, or when a user message is visible without a message pair.
- `chat` when the transcript holds a message pair (`.chat-message-pair`). The last element of the notebook overview, which is the header, the empty state, or the zero state, is the `lead`.
- `home` when the transcript holds only the notebook overview.

**Width.** The chat panel is a `variable` owner. `notebooklm.css` sets `--wg-notebooklm-pair` to the requested width, capped at the pane width minus 48 px. That cap leaves 24 px on each side. Each message pair and the overview use this outer width. The omnibar uses the same width with 24 px of padding, so the visible input lines up with the messages. Inside a message pair, Roomy lifts the inner cap of the answer (`.to-user-message-inner-content`). Sources, Studio, and the notebook's draggable dividers keep their native sizes.

**Text size and spacing.** The site has no `reading` capability.

**Timeline.** `turns` returns the text of every mounted user message (`chat-message .from-user-container .message-text-content`). User messages have no stable key. Loading earlier history inserts pairs at the start of the transcript. `historyPage` is 10. The Timeline follows the transcript's scroll and ends above the omnibar. The insets are 8, 8, and 16.

**Watch.** The markers are the notebook, the chat panel and its parts, the omnibar, `query-box`, and `.from-user-container`. The timing is `beforePaint`. At the breakpoint between the columns layout and the tabs layout, Gemini Notebook replaces the chat pane, and Roomy applies the settings to the new pane before it paints.

Latest live check: 2026-12-21.

## Grok

| Field | Value |
| --- | --- |
| Id | `grok` |
| Match pattern | `https://grok.com/*` |
| Access | `optional` |
| Since | 4.0.0 |
| Storage | `default` |
| Capabilities | `width`, `navigation`, `reading`, `userFullWidth` |
| Adapter | [`grok.ts`](../src/content/sites/grok.ts), [`grok.css`](../src/content/sites/grok.css) |
| Fixture | `tests/e2e/fixtures/grok/` |

**Surfaces.** The adapter returns these surfaces:

- `notApplicable` on `/automations` and `/tasks`, and on pages that have neither a composer (`form[data-composer-surface]`) nor a transcript.
- `chat` when `[data-transcript-renderer]` is visible. The transcript is the root, the scroll container, and the pane. The column is the parent of the response (`[id^="response-"]`) that holds the first message. Without that row the surface is `unknown`.
- `home` when the composer is visible without a transcript and without a message.
- `unknown` when the composer is visible without a transcript but a message is visible, or when the composer has no ancestor with a pixel `max-width`.

**Width.** The adapter walks up from the composer to `[role="main"]` and collects every ancestor whose computed `max-width` is in pixels, measured with Roomy's width removed. In a conversation the transcript and these ancestors are `variable` owners. The ancestors of the follow-up suggestions (`[data-slot="follow-up-suggestions"]`) join them, so the suggestions line up with the composer. `grok.css` sets `--wg-grok-lane` to the requested width, capped at the available width minus 82 px and the Timeline gutter, plus 34 px. Each response row and each other owner gets that width and is centered. On the new-chat page the composer's ancestors are `width` owners and are centered, with at least 24 px on each side of the pane.

**Text size and spacing.** Answers are `[data-response-markdown]` inside `[data-testid="assistant-message"]`. User messages are `[data-testid="user-message"]`. Turn headings (`[id^="turn-heading-"]`) and message actions are excluded. Full-width user messages stop at their response (`[id^="response-"]`).

**Timeline.** `turns` returns every user message. The key is the id of the response that holds the user message, and the text comes from `[data-bubble-text]`. Jumps are instant (`jump: 'instant'`). The insets are 56, 8, and 72.

**Watch.** The watched attributes are `data-testid`, `data-transcript-renderer`, and `data-composer-surface`. The timing is `frame`.

Latest live check: 2026-12-21.
