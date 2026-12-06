# Engineering and compatibility

Roomy is a Manifest V3 extension. Its site adapters share settings, injection and layout code.

## Site registry

The [site registry](../src/shared/sites.ts) drives the popup, the settings page, site permissions and stored settings. Every site uses the [shared runtime](../src/content/runtime/) with a [site adapter](../src/content/sites/).

Chrome syncs settings between devices that may run different Roomy versions. Each site keeps its original storage keys. Gemini's `gemini-legacy` codec exposes its top-level fields through the same interface as the other sites.

Task presets were removed after 3.4.2. On an update the worker removes their local undo records (`taskPresetUndo` for Gemini, `<site>TaskPresetUndo` for the others). Removing an absent key changes nothing, so the cleanup can run on every update.

See [Contributing](../CONTRIBUTING.md#run-the-extension) for the files to add for a new site.

## Settings and injection

![Popup messages and synced settings converge on the site content script. The service worker restores missing scripts before Roomy applies the layout.](images/settings-injection.svg)

The [settings layer](../src/shared/settings.ts) and the [site codecs](../src/shared/codecs.ts) keep the site switch, width and reading preferences independent. Older installations may have width switched off while reading settings remain active; the popup shows that as the **Original** width choice. The popup and the settings page share one [storage module](../src/ui/store.ts). It keeps the settings it loaded in memory, applies each edit there first, and builds every write from that copy; it reads storage again only after a failed write. After a write it messages the site's open tabs.

Chrome allows 120 `chrome.storage.sync` writes a minute and 1,800 an hour. A slider moved with the arrow keys produces one `input` event per step, so the popup must not write on every step. Edits in the popup collect in a draft per site, and the draft is written at most once a second: the first edit after a pause writes at once, and later edits within that second are written together when it ends. While a write is held back, the popup sends the draft to the site's open tabs as a `previewSettings` message about every 50 ms; each content script applies it like a storage change, so the page follows the slider. Closing the popup writes the draft at once (`pagehide`). The settings page writes each edit at once. `tests/e2e/popup-sites.js` presses an arrow key 40 times and checks the write count, the live preview and the value saved on close.

## Popup and settings page

The popup derives its state on every open from storage, the active tab and Chrome's site access; it stores no state of its own. [`popupView`](../src/ui/model.ts) is a pure function that returns one of six views: `unsupportedPage`, `needsAccess`, `off`, `ready`, `pageOutdated` (with the cause `outdated` or `unavailable`) and `layoutUnknown` (with the reason `width`, `reading`, `notApplicable` or `loading`). Missing access wins over a paused site, and a paused site wins over the page condition. `pageCondition` turns the tab's `getLayoutStatus` reply into the page condition. `tests/ui-model.test.js` covers both functions.

The settings page is the extension's options page (`options_ui`, opened in a tab). `parseSection` reads the URL hash (`#<site>`, `#<site>/widths`, `#general`, `#diagnostics`), so the popup's **Edit shortcuts** and **Settings** open the right section, and `settingsView` lists each site's rows by capability. Diagnostics produces the settings report in the format the old help page used. **Help** opens the website's help page.

The popup and the settings page use the website's fonts, bundled in `fonts/`: Funnel Sans and Funnel Display for Latin text, and a Noto Sans SC subset for Simplified Chinese. `node scripts/fonts.ts` regenerates `fonts/` from the `@fontsource` packages in `website/node_modules`, using the `subset-font` dev dependency. It keeps only the characters in `_locales/zh_CN/messages.json`, the Han characters in the popup and settings sources, and common Chinese punctuation. `tests/fonts.test.js` fails when a Simplified Chinese string uses a character that the subset lacks; rerun the script after changing those strings. Traditional Chinese, Japanese and Korean use each language's system font, listed before `system-ui` so that Chinese glyph forms never replace Japanese or Traditional ones. Both pages wait for their fonts before the first render, so text does not reflow when a font arrives. **Settings** in the popup reuses an open settings tab.

Chrome sizes the popup window to its content, up to 800 × 600 screen pixels. Under browser zoom that limit is smaller in CSS pixels, for example 480 at 125% and 400 at 150%, so the popup sets no height limit of its own. The document scrolls when the content is taller than the window, and the header and the footer (**Settings**, **Help**) are `position: sticky`, so they stay visible at every zoom level. A fixed `max-block-size: 600px` cut the footer off above 100% zoom; `min(600px, 100vh)` collapsed the popup to about 20 px, because Chrome measures the content against the current window size.

Chrome shows the popup at its load event and sizes the window to the content at that moment, but the popup reads storage, site access and the tab before its first render. `holdLoad` in [`popup.ts`](../src/popup/popup.ts) delays the load event until the first render: it adds a hidden `about:blank` iframe, opens that iframe's document with `document.open()` so the frame stays loading, and removes the iframe after the first render, or when a 200 ms timer fires if the render is slower, for example when the tab never answers the status read. Chrome throttles timers while the popup is still hidden, so that timer fired after about 550 ms in testing. Until the first render the popup is hidden (`aria-busy`), so a popup opened in a tab never paints the empty frame either. `tests/e2e/popup-sites.js` checks that the view exists at the load event and that nothing shifts on open.

**Appearance** is stored in the sync key `uiTheme` (`auto`, `light` or `dark`; `auto` follows the system). [`theme.ts`](../src/ui/theme.ts) sets `data-theme="light"` or `data-theme="dark"` on `<html>`, and `ui.css` keys the dark colours on that attribute. Storage reads are asynchronous, so the settings tab would paint before the setting arrives. Both pages therefore load `ui/theme.js`, a classic script in `<head>` that blocks rendering, and it paints from a copy of the choice in the extension's `localStorage`. Once the sync value loads, `useTheme` applies it and updates the copy, so a choice made on another device shows from the second open. `tests/e2e/appearance.js` reads the theme in the first animation frame, before the first paint, and checks that it matches the choice.

The popup and the settings page move like the website's popup. [`MOTION`](../src/ui/motion.ts) holds every duration and easing, copied from the website's lively motion tokens; its springs are CSS `linear()` easings whose duration is the spring's full settle time. Each choice group in the popup has one mark that sits in the selected item and slides to the next one (a FLIP with the Web Animations API). The site switch knob uses the same curve through the `--motion-indicator` custom property. When the popup body changes between the access card, the one-line paused message and the controls, `swap` fades the old content out above the new one, fades the new content in, and animates the body height; Chrome resizes the popup window to follow it. After **Allow**, the access card's surface grows into the width card's box. The settings page rebuilds its DOM on every change, so it copies each switch's running transition onto the new switch. The first render after the popup opens never animates. Under reduced motion, nothing moves: the body and the marks change at once, and only the incoming content fades in.

The service worker greys the toolbar icon for tabs of a site whose `<site>Enabled` key is `false`. It repaints when that key changes, when a tab finishes loading, and at startup for sites that are off. The grey image comes from the bundled PNGs at runtime, so no icon file or permission was added.

An open tab can receive the same edit twice, once from the popup and once from `storage.onChanged`. Applying it twice must leave the same layout.

Width updates keep the fields understood by older content scripts. Protocol 2 tells the script to read the saved settings after other changes. If an older script cannot acknowledge the update, the popup shows a notice with a **Reload tab** button and leaves the reload to the user.

When a tab has no receiver, the worker checks site access before restoring the registration or injecting a missing script. The injected script reads the saved settings. The popup retries a failed status read once.

`getLayoutStatus` reports the layout recognized in the selected tab. A late reply from a different tab or site must not replace that status. The legacy `enabled` response still means width is enabled. Protocol 2 reports site and width switches separately.

During browser or installed-app startup, a page can load before the worker. To avoid missing the page or injecting twice, the worker checks the site's loaded flag before injecting into an open tab. It skips discarded tabs.

After an update or extension reload, an open tab can retain an old script with an invalid extension context. The new script sends the site's takeover event before it starts listening. The old instance removes its observers, listeners, rail and padding. It leaves width and reading styles for the new instance. Without takeover, open tabs gained a rail after every update.

Making new hosts optional preserves the permission warning users accepted for Gemini in 2.8.0. Chrome requires a user gesture to request access. The popup and the settings page call `chrome.permissions.request` once, directly in the **Turn on for all sites** click handler, for every origin that `chrome.permissions.contains` reports missing, including a required host the user withheld later. Neither page records that it asked: if the popup closes while Chrome's dialog is open, the next open reads the result from Chrome. The worker registers the script after a grant and unregisters it after revocation. The alternative toolbar access button depends on the desktop Extensions Menu Access Control feature.

The worker announces optional sites that still need access. On a fresh install it asks Chrome to open the popup. On an update it uses the registry's `since` value to identify newly available sites and shows a badge for them.

On Chrome 133 and later the worker also calls `chrome.permissions.addHostAccessRequest({ tabId })` while any optional site lacks access, so Chrome offers Roomy in its own site access controls. Without the `tabs` permission the worker cannot read a tab's URL, so it asks for every tab: once per open tab at startup, installation and when access is removed, and for one tab each time it finishes loading. Chrome keeps the request only on a tab whose origin Roomy can be granted and drops it silently elsewhere. A cross-origin navigation clears it, and the next finished load adds it again. A repeated request on a tab that already has one is refused with a rate-limit error, which the worker ignores. A tab holds one request, and its optional pattern applies to every site, so on `www.google.com` Chrome offers access on every page, not only in AI Mode. On older Chrome the function is missing and the worker does nothing. `tests/background.test.js` covers the calls.

## Core runtime and site adapters

Each site bundles the [shared runtime](../src/content/runtime/boot.ts) with its adapter in [`src/content/sites/`](../src/content/sites/), plus the shared [core.css](../src/content/core/core.css). The runtime sets one loaded flag, `widerCoreContentLoaded`, and dispatches the 3.4.2 takeover events of Gemini, ChatGPT and the core before it starts, so an older script in an open tab retires; the first layout after settings load removes that script's markers. ChatGPT and Gemini have dedicated browser suites instead of a generic fixture. The JavaScript in `src/content/core/` is the 3.4.2 core runtime. Only the website demo still bundles it. Start with the [reference adapter](../tests/e2e/fixtures/reference/adapter.js) and its [fixture](../tests/e2e/fixtures/reference/page.html). Keep the adapter's named selectors together so a structure capture can check them against the live site.

Choose the width strategy that matches the site's own rule. `maxWidth` and `width` use the measured space after padding and the rail gutter. Use `variable` when the site shares a CSS variable across messages and the composer. Unrecognized pages keep their native layout. [Site fixtures](../tests/e2e/fixtures/) pair a stripped page with expected measurements and optional site-specific checks.

### Claude

[claude.ts](../src/content/sites/claude.ts) is the first adapter; its selectors come from the 2026-10-26 structure capture of a signed-in claude.ai (layout and position data only). A conversation is the visible `[data-testid="transcript-list"]` inside `[data-testid="chat-column"]`; the actual scroll container is `[data-autoscroll-container]` (ordinary direction, both-edge scrollbar gutters, about 56px of top padding under a 45px absolutely positioned header), and the composer's sticky outer element is `[data-chat-input-container]`. Claude limits both the transcript (`max-width: var(--transcript-width, 48rem)`) and the chat column (the same variable plus 1.5rem on desktop with a ruled header, otherwise 2.5rem) through one CSS variable, `--transcript-width`. At the 2026-10-26 capture Claude defined it on `html` (`calc(768 / 16 * 1rem)`); at the 2026-11-08 capture it defined it nowhere, so both elements fall back to 48rem. Either way the adapter marks the chat column as a `variable` width owner and [claude.css](../src/content/sites/claude.css) only overrides `--transcript-width` there: the requested content width plus the transcript's 2rem of padding, capped at the measured pane width minus the column's own padding and the navigation gutter. The composer follows because it spans the chat column. When the Artifacts panel is open (a sibling pane whose content is a sandboxed iframe), the chat pane shrinks and the cap follows it; the panel is never touched. On the older new-chat page, the adapter widens the child of `[data-chorus-card-slot]` that contains the editor. A visible chat column or `[data-testid="chat-column-body"]` without a recognized transcript reports `unknown`. Projects, settings and Claude Code pages report `notApplicable`, including a Claude Code project page that shows a thread in its own `[data-autoscroll-container]`.

A shared conversation (`/share/:id`) has a transcript but no chat column. Its transcript sits in a wrapper capped at `max-w-3xl` with 8px of padding, so the adapter marks that wrapper as the `variable` width owner. claude.css sets `--transcript-width` on the wrapper and lifts the wrapper's cap to that width plus its padding, so the transcript inside reaches the requested width.

In the December 2026 layout, the new-chat composer sits in a centered grid track. Roomy sets the width of that track and caps it at the space inside the grid's native padding. In conversations, Claude places `[data-claude-chat-column]` inside the chat column and applies the transcript width to individual rows. The Artifacts split measures those rows and the composer from the pane edges. Roomy caps the row width to leave space for the rail on each side. Full-width user bubbles stop at the row boundary.

Turns carry a stable `data-turn-key`, which the rail uses to relocate unmounted messages. Reading targets live under `[data-testid="assistant-message"] .standard-markdown` (prose 15px/24px, headings h4/h5, inline code 13.5px, code blocks 14px/22.75px, tables 15px/24px; block spacing comes from `margin-top`, which auto density compresses) and inside `[data-testid="user-message"]`; message toolbars, screen-reader headings and KaTeX internals are excluded. Claude has no per-block wrap button, so the site has no `codeWrap` capability. Not yet observed on the live site: unmounting of off-screen turns in long conversations, the edit-in-place editor, extended-thinking and tool blocks, narrow-window panel behaviour, and the light theme.

### Gemini Notebook

The adapter recognizes the visible `notebook chat-panel` from its transcript, omnibar and either a message pair or the notebook overview. When Gemini Notebook replaces this pane at the columns/tabs breakpoint, the adapter uses the core’s before-paint observer to apply settings to the new pane. The notebook list keeps its native layout. Inside the chat pane, the shared width setting specifies the outer width of each message pair. Percentages use viewport width. The adapter caps the pair at the pane width minus 48 px, leaving 24 px on either side. The overview header and summary use the same outer width as a message pair. The omnibar uses this width and the message padding so the visible input aligns with the messages. The assistant's inner 900 px cap is lifted only inside a recognized message pair.

Navigation uses the user message bodies from all mounted pairs in `.chat-panel-content`. The rail follows that scroll container and ends above the composer. Loading earlier history inserts new pairs at the beginning. Sources, Studio and the notebook's draggable dividers retain their native sizes. Reading controls are unavailable on this site.

### Google AI Mode

The width adapter registers on the Google homepage and search results after an optional grant for www.google.com. A results URL with `udm=50` identifies the mode for the popup before a grant. On ambiguous URLs the popup asks the content script which surface is visible. The homepage toggle or Chrome new-tab entry can precede the actual conversation. The adapter waits for Google's main AI grid and its fixed follow-up composer and removes its layout rules when that surface disappears.

The measured desktop grid has twelve answer tracks, eight source tracks and two outer gutters. The fixed follow-up grid uses the same tracks and a native 20 px inset on each side. The adapter measures the visible right edge of Google's history panel and collapsed rail. Google's main grid can begin behind either control. Roomy centers the answer and sources in the unobstructed area, allowing for the follow-up box's outer inset. It tracks the sidebar's transform while it moves, and caps even intermediate answer widths to the space remaining beside the sources. Search navigation, alternate panel layouts and unrecognized grids stay native. The site offers width only.

The top search tabs use a separate 22-track grid outside the main element. The visible question bubble has its own native-width parent, sometimes outside the turn. A shared ancestor drives both grids, the composer, and the question container with one inherited length. The bubble keeps its native text wrapping. The first wide layout is applied without motion. Subsequent width changes use a 350 ms CSS spring; open Google tabs follow saved changes and the popup's `previewSettings` messages while a slider moves. Pausing restores the native width and gutters before removing the layout markers. Reduced motion skips the transition.

Google AI Mode and Gemini Notebook both start observing at `document_start`. On Google, applying a layout change in the mutation callback avoids waiting for an animation frame during a View Transition. The adapter groups ordinary streaming updates. If saved settings arrive after the first paint, the page keeps its native width until the preference is available.

### DeepSeek

[deepseek.ts](../src/content/sites/deepseek.ts) is based on the 2026-11-08 structure capture of a signed-in chat.deepseek.com (layout and position data only). Most class names are short build hashes, so the adapter relies on the `ds-*` classes, `data-virtual-list-item-key` and the structure around `textarea`. A conversation is a virtual list: the scroll container `.ds-virtual-list` (ordinary direction) holds `.ds-virtual-list-items`, whose inline padding is `calc((100% - var(--message-list-max-width)) / 2)`, with `.ds-virtual-list-visible-items` and one keyed item per message inside; only the messages near the viewport are mounted. The composer sits in the same scroll container as a sticky sibling of the list and uses the same variable. DeepSeek defines `--message-list-max-width: 840px` and `--message-list-padding-horizontal: 44px` on `:root`, which leaves 752px for messages and 776px for the composer card. The adapter therefore marks the scroll container as a `variable` width owner, and [deepseek.css](../src/content/sites/deepseek.css) overrides the variable there with the requested width plus both paddings, capped at `100%` of the list; the composer keeps its native 24px over the message width. The new-chat page has no virtual list; its composer's width owner is found by the adapter's `widthOwner`, measured with Roomy's width removed, and widened with the `maxWidth` strategy. A visible list container without the recognized children reports `unknown`.

Messages are `.ds-message`: a user message holds a bubble (`max-width: calc(100% - 88px)`) whose text is in `.ds-collapsible-text`; an assistant message holds `.ds-markdown`, both for the answer (`.ds-assistant-message-main-content`) and for the reasoning shown above it. Code blocks are `.md-code-block` with a sticky banner of `.ds-button` controls, and DeepSeek wraps code lines itself (`white-space: pre-wrap`); the banner and every `.ds-button` / `[role="button"]` are excluded from reading. The words of a question sit in a `span` inside `.ds-collapsible-text`, and Roomy scales that `span`; a check that measures the `.ds-collapsible-text` wrapper sees its unchanged 16px. DeepSeek provides its own message navigation. Roomy leaves the native rail and its gutter to the site. There is no side panel.

## Reading density and font size (Gemini)

Auto density is relative to the native styles of each supported message rather than a fixed layout. The content script records font size, numeric line height, margins and row gap when it first sees a message node, with the extension's reading classes temporarily disabled so a new reply is not measured inside an already compressed ancestor. Newly inserted content is measured by the existing observer; ordinary setting changes only update root variables.

- **Auto 0:** native paragraph margins and gaps are kept. At 100% font no reading override is active; another font size scales each text node's native font size and numeric line height proportionally.
- **Auto 1–100:** positive margins and row gaps scale from 100% to 12.5% of their native size. Numeric line height moves toward an 18% reduction but never below 1.15 times the font size, and an already tighter native line is left unchanged. Font scaling is applied independently.
- **Manual:** `messageSpacingCustom: true` uses the stored unitless line height and exact paragraph gap, including 0px. Reset spacing returns to Auto at the current density.

Measurement is skipped entirely while font size is 100% and density is Auto 0, so default settings add no per-message work. Native `line-height: normal` has no numeric baseline and is left to the browser in Auto. Code blocks and table cells keep their native line-height proportions and scale only with font size; inline code follows the surrounding prose. If another extension or a later theme change alters the native typography of content that was already measured, reload the page.

## Layout boundaries

Gemini can limit width at several nested message containers. Changing the outer container alone can leave text, tables, or code narrow. Fixes therefore need to account for the content subtree while preserving unrelated UI.

- Keep the `input-container` outer shell at full width. Apply `--gemini-chat-width` to its inner `.input-area-container` and `input-area-v2` elements.
- Scope upload-card and file-drop-area rules beneath that input shell, inheriting the constrained inner width.
- Do not add global width overrides to `.cdk-overlay-pane`, `.mat-menu-panel`, or `[role="dialog"]`. Drive pickers and menus must retain their own layout.
- Apply sidenav overflow and height overrides only on chat pages. Notebook landing pages need their normal vertical flow.
- The learning page (`/students`) puts its chat window inside `.learn-page-container`, which Gemini caps at 760px. With width on, Roomy lifts that cap so the composer widens like the new-chat page; the page's tiles keep their own 760px limit.
- A shared conversation (`/share/:id`) has no chat window: `share-viewer` holds a header and a `.chat-history` capped at 800px with 32px of padding, and each turn is a `share-turn-viewer`. Roomy lifts both caps and limits each `.share-turn-viewer` and the title section to `--gemini-chat-width`, so the padding stays Gemini's.
- `getLayoutStatus` reports `unsupported` only when a `chat-window`, `input-container` or `share-viewer` is present without a recognized container. Pages without them, such as the library and scheduled actions, report `notApplicable`.
- Retain the response-container compatibility selectors introduced for Gemini's updated layouts. An unverified synthetic structure alone is not grounds to remove a fix that users need.

The [2.5.0 release](../CHANGELOG.md) documents the startup and duplicate-initialization fixes. [PR #10](https://github.com/Planetes1mal/roomy/pull/10) and the 2.6.0 release document the later message-width compatibility work.

When a side panel such as Canvas or a Deep Research report narrows the chat, Gemini's scroller keeps 12px of left padding and, on Windows, a 12px classic scrollbar on the right, so the conversation is centered in a frame that is not the scroller's client box. Roomy measures the centre of the conversation and reserves Timeline space from the smaller distance to either client edge. The reserved width and the rail's fit test then use the same geometry with or without a classic scrollbar.

Apply width after stored settings load and the site exposes a recognized conversation or composer. When pausing, restore only inline values Roomy still owns, including their priorities. The site may already have written new values. Pausing the whole site also disables reading rules and clears measured markers so resume samples the current native layout.

ChatGPT's CSS overrides `--thread-content-responsive-max-width` only on identified conversation and composer width owners under `main`. This reuses ChatGPT's native `--thread-content-max-width` → `--thread-body-max-width` calculation and inline padding. The requested content width is capped to the available parent width minus that padding; native width variables are not overridden on `:root` or `body`. A project home has no `max-w-(--thread-body-max-width)` owner: its composer sits in a `max-w-[var(--thread-content-max-width)]` box with 20px of padding, set to 42rem by an ancestor. Roomy treats that box as the home owner and switches it to `box-sizing: content-box` with `width: auto`, so `max-width` caps the content at the requested width without knowing the padding.

ChatGPT can reserve a scrollbar gutter for the transcript while its absolutely positioned footer spans the gutter. Roomy measures the transcript parent and gives the matching footer the same available width. If the recognized markup disappears after navigation, both return to native sizing.

Writing blocks (`[data-testid="chatgpt-writing-block"]`) render their text in a ProseMirror editor, `contenteditable="true"` when open and `"false"` in the collapsed preview. ProseMirror redraws a paragraph when anything changes its attributes, so Roomy never marks nodes inside the editor. It marks only the editor root, which ProseMirror leaves alone, and the paragraphs inherit the scaled size and the unitless line height.

ChatGPT's assistant body contains controls with `font: inherit`. Roomy samples native typography with its own rules disabled and scales the text owners inside each message, leaving the body root alone. Inside user bubbles it recognizes elements that directly hold text across class-name changes. Density affects prose spacing. Code lines and table rows retain their proportions, and ChatGPT keeps its native wrap button. The popup can report an unrecognized reading layout independently of width.

ChatGPT first discovers the **visible** chat surface: ordinary chat (transcript + footer), Dots (`.message-list` + composer width owner inside `.thread-pane`), Page quick chat, the home composer, or a native-only Space/Page surface. Cached routes stay connected with zero size after SPA navigation, so every owner must be visible, and width markers (`data-wgx-width`) are written only on the current owners; the CSS keys off that marker instead of global selectors. Reading measurement and observation are limited to the active chat and resampled after a surface change. Dots renders both roles with the same Markdown renderer, so roles come from the outer `.message-row` (`.self` with message content; call rows have none). Status reports `surface.kind` and per-capability results, and native-only surfaces are `notApplicable` rather than unsupported. `unknown` needs a visible conversation shell: the timeline scroller, the thread footer, a message, Dots, or a new-chat composer. Pages without one, such as the GPT store, the image library, the projects list and Codex, report `notApplicable` even when they show a thread-style composer.

The [Timeline](../src/content/runtime/timeline.ts) needs the site's actual scroll container. The ChatGPT demo used ordinary scrolling in the 2026-11-20 capture. Other layouts use `column-reverse`, where scrolling up produces a negative `scrollTop`. Loading earlier history during a smooth jump moves the target. The Timeline realigns it after scrolling stops and cancels the correction on user input. It reserves a 24px gutter only when the pane lacks room beside the column; the list of questions opens over the conversation and needs no extra width.

Every site uses this one Timeline module. The extension's sites call it from the runtime; the website demo still runs the 3.4.2 core scripts and reaches it through [a bridge](../src/content/timeline-bridge.ts) that exposes `window.widerMessageNavigation`. The bridge goes away when the demo moves to the runtime. Each caller gives the Timeline the same data: the user messages in page order, each with its element, a stable key when the site has one, the message text and its attachment names. The Timeline reads layout only in its read step and writes only values that changed, so a scroll that keeps the same current question changes no attribute. It renders only the rows near the visible part of the list, which keeps a 500-question chat cheap. Attachment selectors are still empty for the live sites: no structure capture shows a user message with a file yet.

Keep native attachment, menu, preview, Canvas, and floating-composer layouts outside those overrides. Do not add global native-variable changes or generic `form`, `section`, table, dialog, or overlay width rules. A new live DOM variant needs observed evidence before adding another selector.

## Reproduce the automated checks

See [Contributing](../CONTRIBUTING.md#run-the-existing-checks) for local setup and the [test workflow](../.github/workflows/test.yml) for the commands CI runs. To check a release ZIP, run `node tests/e2e/package-load.js <extracted-directory>` against the extracted files.

The Gemini fixture covers observed overlay and menu layouts. Two experimental fixed-width dialog wrappers were dropped because neither matched a reported live failure. Use the [manual compatibility checklist](#manual-compatibility-checklist) for live surfaces. Use `node tests/e2e/performance.js` to measure generated Gemini conversations when investigating performance.

## Releasing

1. Run `npm run release -- <version> [--date YYYY-MM-DD]`. The date defaults to today. The command sets the `manifest.json` version, with `version_name` for an `-alpha.N`, `-beta.N` or `-rc.N` version. It renames the first section of `CHANGELOG.md` and the two Chinese changelogs in `docs/i18n/` from the unreleased heading to `<version> (<date>)`. For a stable version it also updates the release badge and the latest-release sentence in the three READMEs. A second run with the same arguments changes nothing.
2. Run `npm run check:release`. It fails when the manifest, changelogs and READMEs disagree on the version, or when the READMEs, `docs/PRIVACY.md`, the manifest host permissions or the bug report template disagree with the site registry in `src/shared/sites.ts`. The release command runs it too, and CI runs it in the test workflow and before packaging in the release workflow. The website reads its site list from the registry.
3. Commit, then push the tag `v<version>`. The [release workflow](../.github/workflows/release.yml) packages and publishes it.

These steps stay manual:

- The Chrome Web Store descriptions in six languages under `local/promo/listing`.
- The store images.
- The GitHub About text.
- Site counts written as words, such as "six other sites", in the READMEs, website copy and store descriptions.

## Manual compatibility checklist

For each flow you test, record the date, extension version, browser version, OS and result.

| Flow | Expected result |
|---|---|
| Regular chat and editing a question | Messages and input align; edited text remains visible |
| Long code, wide tables, and images | Code and tables widen; wrapping/scrolling controls work; generated images keep Gemini's native display size and proportions, align with the left edge of the prose, and return to native centering when Roomy is paused |
| Notebook Sources and file attachment | Sources is reachable; input growth does not cover landing content |
| Add from Drive | Picker content and Add button remain visible |
| Local file drag-and-drop | Input and message width remain stable |
| Deep Research | The existing 1600px override still applies |
| Gemini Canvas or Deep Research side panel open | The Timeline stays visible beside the narrowed chat and the conversation leaves room for it |
| Gemini learning page and share page | The learning page composer widens like the new-chat page; a share page widens its conversation and title |
| Settings changes in multiple tabs | Changes apply without a reload; values persist after reload |
| Chrome-installed Gemini site app after quitting Chrome | Layout applies on cold start without a manual refresh |
| ChatGPT conversation, new chat, and editing a message | Conversation and composer width adjust within the available chat column |
| ChatGPT attachments, multiple files, multiline input, and drag-and-drop | Attachments and controls remain reachable; composer growth stays within native flow |
| ChatGPT upload sources, file/image previews, model and tool menus | Menus and previews retain native size and scrolling |
| ChatGPT sidebar and Canvas | Chat width fits the remaining column without widening the side panel |
| ChatGPT code, tables, and tool cards | Native wrapping, scrolling, and embedded component sizes are preserved |
| Claude conversation, new chat, and the Artifacts panel | Transcript and composer widen together and stay aligned; with the panel open the width is capped beside it and the panel keeps its size and content |
| Claude font, density, and navigation | Prose changes; code lines and table rows scale only with font size and keep their native line-height proportions; formulas scale with their surrounding text; toolbars keep native sizing; ticks jump to each user message with the panel open or closed |
| DeepSeek conversation, new chat, and a long conversation | Messages and composer widen together and stay centered; the native navigation works across a long conversation |
| DeepSeek font, density, and navigation | Answers and reasoning change; code lines and table rows scale only with font size; code banners and buttons keep native sizing |
| Gemini Notebook panes and navigation | Compare both panes open, either rail collapsed, both collapsed, and the quiz viewer. The side panels keep their native bounds. Check the centered input, a capped pixel width, a viewport percentage, and jumps after earlier questions load. |
| Google AI Mode at wide settings | At laptop width and 2560 px, choose 70% and a capped width, then click the sidebar open and closed. The tabs, answer and outer follow-up box stay clear of the visible panel or rail. The sources fit on the right, and clicking the left edge of the input reaches the input. |
| Popup on each site, settings page site sections, width units, limits and shortcuts | Each site's values persist independently; edits in the settings page reach open tabs |
| Site switch off in the popup, then edit values in the settings page | Page stays native and the toolbar icon is grey on that site's tabs; edits are saved; switching on applies the latest values |
| ChatGPT font, density, and manual spacing | Prose changes; code lines and table rows scale only with font size and keep their native line-height proportions; formulas scale with their surrounding text; message toolbars and the composer keep native sizing |
| Pause and resume widening for one site | Native width returns while paused; saved values and shortcuts survive; the other site and Gemini reading settings are unchanged |
| Unrecognized layout or delayed page mounting | Unknown layouts keep native width; the popup reports the current page's status without adding a page banner |
| Popup and settings keyboard use | Width, text size and spacing choices move with arrow keys; the unit tabs, shortcut fields and language choice work by keyboard; the popup needs no scrolling in the ready state on ChatGPT and Gemini |
| Turn on for all sites | One Chrome prompt lists every missing site; after **Allow** the popup shows the width controls in place; after closing the popup during the prompt, reopening it shows the result |

Chrome-installed site apps use the supported webpages. Native desktop applications and Chrome's built-in Gemini panel fall outside the manifest's scope. A live DOM change needs a reproduction on the affected site. Record the page type and use non-sensitive sample content.
