# How Roomy is built

This document explains how Roomy works and why it is built this way. For the details of each site, read [Site adapters](sites.md). For the checks to run on the live sites, read [Manual compatibility checks](manual-checks.md). To build, test, or release Roomy, read [Contributing](../CONTRIBUTING.md).

Roomy is a Manifest V3 Chrome extension with four parts: a service worker, a popup, a settings page, and one content script for each site. All content scripts share one runtime. They differ only in their site adapter.

![Popup edits and synced settings reach the site's content script. The service worker restores missing scripts before Roomy applies the layout.](images/settings-injection.svg)

## Site registry

[`src/shared/sites.ts`](../src/shared/sites.ts) lists every supported site in `SITES`. An entry gives the site's id, name, match patterns, access (`required` or `optional`), the version that added it (`since`), its storage codec, its capabilities, and its adapter files. The capabilities are `width`, `navigation` (the Timeline), `reading` (text size and spacing), `userFullWidth`, `codeWrap`, and `dotsTimeline`. Every site has `width`.

The code reads the site list from this one place:

- The build writes one script and one style sheet for each site to `dist/content/`.
- The service worker registers and injects the content scripts.
- The popup and the settings page show one section for each site and pick its controls from its capabilities.
- The website reads the registry through `website/src/popup/model.ts`.

Some files cannot import the registry, so they list the sites themselves. `npm run check:release` compares these files with the registry:

- the site tables in the three READMEs
- `docs/PRIVACY.md`
- the site options in `.github/ISSUE_TEMPLATE/bug-report.yml`
- the host permissions in `manifest.json`
- the `SiteId` type in `website/src/popup/model.ts`
- one "Latest live check" line per site in `docs/sites.md`

Gemini is the only `required` site. Every later site is `optional`, and its host is in `optional_host_permissions`. A new required host would add a permission warning, and Chrome disables an updated extension until the user accepts the new warning. An optional host adds no warning on update. `tests/sites.test.js` fails if `host_permissions` lists a host other than Gemini.

## Storage

Roomy keeps its settings in `chrome.storage.sync`. Chrome syncs them between devices, and those devices can run different Roomy versions. Each site therefore keeps the storage keys it started with. A new version can add keys, but it does not rename or reshape them.

Gemini keeps the top-level keys of Wider Gemini, such as `chatWidthSetting`, `widthEnabled`, and `messageFontSize`. Each other site stores two objects, `<site>WidthSettings` and `<site>ReadingSettings`. Every site also has `<site>Enabled` and `<site>MessageNavigationEnabled`. The codecs in [`src/shared/codecs.ts`](../src/shared/codecs.ts) read both layouts into one `SiteSettings` shape, so the rest of the code does not know which layout a site uses. [`src/shared/settings.ts`](../src/shared/settings.ts) normalizes each value and keeps it inside its range.

Width and text settings are independent. Width can be off while text size and spacing still apply. The popup shows that state as the **Original** width.

The popup offers three spacing steps, **Original**, **Compact**, and **Tighter**. They store `messageCompactness` as 0, 50, and 100. Older versions used a slider, so a stored value can fall between the steps. Roomy keeps that value, and the settings page shows it as a percentage. **Custom** sets `messageSpacingCustom` and uses `messageLineHeight` and `messageParagraphSpacing`.

Chrome allows 120 `chrome.storage.sync` writes a minute and 1,800 an hour. A slider moved with the arrow keys fires one `input` event for each step, so the popup cannot write on every step. [`src/ui/store.ts`](../src/ui/store.ts) collects the popup's edits in one draft for each site and writes a draft at most once a second. The first edit after a pause writes at once. Later edits in the same second are written together when that second ends. While a write waits, the popup sends the draft to the site's open tabs in a `previewSettings` message about every 50 ms. Each content script applies the preview like a storage change, so the page follows the slider. When the popup closes (`pagehide`), it writes the draft at once. The settings page writes each edit at once. `tests/e2e/popup-sites.js` presses an arrow key 40 times and checks the number of writes, the live preview, and the value saved on close.

An open tab can receive the same edit twice, once in a message from the popup and once from `storage.onChanged`. Applying an edit twice must give the same layout.

Two more sync keys belong to Roomy's own pages: `uiTheme` for the appearance and `uiLanguage` for the interface language. Local storage holds the `<site>IntroPending` flags for the new-site badge. It can also hold undo records of task presets, a feature that ended with 3.4.2. On every update the service worker removes those records (`taskPresetUndo` for Gemini, `<site>TaskPresetUndo` for the other sites). Removing a missing key changes nothing, so the cleanup can run on every update.

## Service worker

[`src/background.ts`](../src/background.ts) makes sure that every allowed site has a working content script, in new tabs and in tabs that were already open.

Chrome runs a content script only in pages that load after Chrome knows about the script. After an install, an update, or a browser start, an open tab has no script or an old one. On each of these events the service worker injects the site's script and style sheet into every open tab of each allowed site. During browser or installed-app startup, a page can load before the service worker. To avoid a second copy, the service worker first reads the loaded flag `widerCoreContentLoaded` in the tab. It skips discarded tabs.

Gemini's content script is declared in `manifest.json`. For an optional site, the service worker registers the content script with `chrome.scripting.registerContentScripts` after the user allows the site, and it unregisters the script after access is removed.

Chrome requires a user gesture for `chrome.permissions.request`. The popup and the settings page call it directly in the click handler of **Turn on for all sites** or **Only this site**. They ask for every origin that `chrome.permissions.contains` reports missing, including a required host that the user removed later. Neither page records that it asked. If the popup closes while Chrome's dialog is open, the next popup reads the result from Chrome.

A tab can lose its content script, for example when the extension reloads. If a message from the popup or the settings page finds no content script in a tab, the popup or the settings page sends `restoreSiteScript` to the service worker. The service worker checks the site's access, restores the registration, and injects the missing script. The popup then reads the tab's status once more. The injected script reads the saved settings itself.

The service worker tells the user about optional sites that still need access. On a fresh install it sets an `<site>IntroPending` flag for each optional site without access, shows the **NEW** badge, and opens the popup. On an update it compares each site's `since` value with the previous version, and it shows the badge for the sites added since then. Opening the popup clears the flags and the badge.

On Chrome 133 and later, the service worker also calls `chrome.permissions.addHostAccessRequest` while an optional site lacks access. Chrome then offers Roomy in its own site access controls on that site. Without the `tabs` permission, the service worker cannot read a tab's URL. It therefore sends one request for each missing site's match pattern to every tab. It asks in all open tabs at startup, at install, and when access is removed. It also asks in one tab each time that tab finishes loading. Chrome shows a request only on pages that match its pattern and that Roomy can be granted. A navigation to another origin clears the request, and the next finished load adds it again. Chrome refuses a repeated request with a rate-limit error, which the service worker ignores. The service worker leaves out Google AI Mode, because its pattern `https://www.google.com/*` matches every Google search. Chrome would then offer access on ordinary searches. Before Chrome 133 the function does not exist, and the service worker skips the step. `tests/background.test.js` covers these calls.

The service worker greys the toolbar icon on the tabs of a site whose `<site>Enabled` key is `false`. It repaints when that key changes, when a tab finishes loading, and at startup. It makes the grey image from the bundled PNG files at run time, so Roomy needs no extra icon file and no extra permission.

## Popup and settings page

The popup lives in `src/popup/` and the settings page in `src/options/`. Both use the code in `src/ui/`. They share `src/ui/store.ts` for storage and [`src/ui/model.ts`](../src/ui/model.ts) for the decisions about what to show.

The popup stores no state of its own. Each time it opens, it reads storage, the active tab, and Chrome's site access, and it derives its view from them. `popupView` is a pure function that returns one of six views:

- `unsupportedPage`
- `needsAccess`
- `off`
- `ready`
- `pageOutdated`, with the cause `outdated` or `unavailable`
- `layoutUnknown`, with the reason `width`, `reading`, `notApplicable`, or `loading`

Missing access wins over a site that is off, and a site that is off wins over the page condition. `pageCondition` turns the tab's `getLayoutStatus` reply into the page condition. A reply from a different site leaves the condition at `ok`. `tests/ui-model.test.js` covers both functions.

For a `layoutUnknown` notice about loading, width or an inapplicable page, the popup connects to the tab's top frame on `LAYOUT_PORT`. The content script sends its current status and reports changes to the width status. This covers conversations that appear after the tab has finished loading. The popup replaces the notice in place so an edit keeps its value and focus. It disconnects when the notice clears, the tab navigates, or the popup closes. A completed page load also triggers a fresh check if a layout notice is still visible. A successful save triggers one whenever the popup shows the site's controls, because the first edit can turn on a feature that the page cannot use.

A site's match pattern can cover more pages than Roomy changes. Google AI Mode matches all of `https://www.google.com/*`. Its registry entry has a `modeUrl` function, which accepts `/search` URLs with `udm=50`. On other Google pages, the popup asks the content script for its status and shows the site only on a `chat` or `home` surface.

Messages to a tab keep the fields that older content scripts understand. The current content scripts report protocol version 2 (`PROTOCOL_VERSION` in [`src/shared/protocol.ts`](../src/shared/protocol.ts)). In version 2, a message that carries no values tells the script to read the saved settings again, and the status reports the site switch and the width switch separately. The old `enabled` field still means that width is on. A tab that replies with an older version, or does not reply, gets the `pageOutdated` view with a **Reload tab** button. Roomy leaves the reload to the user.

The settings page is the extension's options page (`options_ui`, opened in a tab). `parseSection` reads the URL hash: `#<site>`, `#<site>/widths`, `#general`, or `#diagnostics`. The popup's **Edit shortcuts** and **Settings** buttons open the matching section, and they reuse a settings tab that is already open. `settingsView` picks each site's rows from its capabilities. **Diagnostics** creates the settings report that a bug report asks for. **Help** opens the help page on the website.

Both pages use the website's fonts, bundled in `fonts/`. Funnel Sans and Funnel Display cover Latin text. Subsets of Noto Sans SC and Noto Sans TC cover Simplified and Traditional Chinese. `npm run fonts` runs `scripts/fonts.ts`, which rebuilds `fonts/` from the `@fontsource` packages in `website/node_modules` with the `subset-font` dev dependency. Each Chinese subset keeps three groups of characters: the characters in its language's `messages.json` (`_locales/zh_CN` or `_locales/zh_TW`), the Han characters in the popup and settings sources that its font has, and common Chinese punctuation. `tests/fonts.test.js` fails when a Chinese string uses a character that its subset lacks. After you change such a string, run `npm run fonts` again. Japanese and Korean use the system font for each language. These fonts come before `system-ui`, so Chinese glyph forms never replace Japanese ones. Both pages wait for their fonts before the first render, so text does not reflow when a font arrives.

Chrome sizes the popup window to its content, up to 800 × 600 screen pixels. Under browser zoom that limit is smaller in CSS pixels, for example 480 at 125% and 400 at 150%. The popup therefore sets no height limit of its own. The document scrolls when the content is taller than the window. The header and the footer (**Settings** and **Help**) use `position: sticky`, so they stay visible at every zoom level. Two other limits failed. A fixed `max-block-size: 600px` cut the footer off above 100% zoom. `min(600px, 100vh)` collapsed the popup to about 20 px, because Chrome measures the content against the current window size.

Chrome shows the popup at its load event and sizes the window to the content at that moment. The popup reads storage, site access, and the tab before its first render. `holdLoad` in [`src/popup/popup.ts`](../src/popup/popup.ts) delays the load event until the first render. It adds a hidden `iframe`, opens the frame's document with `document.open()` so the frame stays loading, and removes the frame after the first render. If the render takes longer than 200 ms, for example when the tab never answers, a timer removes the frame. Chrome throttles timers while the popup is hidden, so in testing that timer fired after about 550 ms. Until the first render the popup is hidden (`aria-busy`), so a popup opened in a tab never paints the empty frame either. `tests/e2e/popup-sites.js` checks that the view exists at the load event and that nothing shifts on open.

The appearance setting is the sync key `uiTheme`, with the value `auto`, `light`, or `dark`. `auto` follows the system. [`src/ui/theme.ts`](../src/ui/theme.ts) sets `data-theme="light"` or `data-theme="dark"` on `<html>`, and `ui.css` keys the dark colors on that attribute. Storage reads are asynchronous, so the settings tab would paint before the setting arrives. Both pages therefore load `ui/theme.js`, a classic script in `<head>` that blocks rendering. It paints from a copy of the choice in the extension's `localStorage`. When the sync value loads, `useTheme` applies it and updates the copy. A choice made on another device therefore shows from the second open. `tests/e2e/appearance.js` reads the theme in the first animation frame, before the first paint, and checks that it matches the choice.

The popup and the settings page move like the website's popup. `MOTION` in [`src/ui/curves.ts`](../src/ui/curves.ts) holds every duration and easing, copied from the website's motion tokens in `website/src/motion/tokens.ts`. Its springs are CSS `linear()` easings whose duration is the spring's full settle time. Each choice group in the popup has one mark that sits on the selected item and slides to the next one with a FLIP animation through the Web Animations API. The knob of the site switch uses the same curve through the `--motion-indicator` custom property. The popup body can change between the access card, the one-line message for a site that is off, and the controls. On such a change, `swap` fades the old content out above the new content and animates the body height. Chrome resizes the popup window to follow it. After **Allow**, the access card grows into the box of the width card. The settings page rebuilds its DOM on every change, so it copies each switch's running transition onto the new switch. The first render after the popup opens never animates. Under reduced motion nothing moves. The body and the marks change at once, and only the new content fades in.

## Content runtime

Each site's script bundles the shared runtime in `src/content/runtime/` with the site's adapter in `src/content/sites/<id>.ts`. Each site's style sheet bundles `src/content/timeline.css`, `src/content/core/core.css`, and the adapter's own CSS file. The adapter describes the site's page. The runtime decides what to change and when.

### One script for each tab

After an update or an extension reload, an open tab can keep an old content script whose extension context is gone. Before the new script starts, it dispatches the takeover events `wider-gemini-takeover`, `wider-chatgpt-takeover`, and `wider-core-takeover`. An older script that receives one of them removes its observers, listeners, Timeline, and padding. It leaves the width and text styles to the new script, so the page does not flash. The new script's first layout after its settings load removes the markers of older versions (`LEGACY` in [`src/shared/markers.ts`](../src/shared/markers.ts)). While it removes them, the ledger does not record inline values that a dead script left with `!important`, so turning Roomy off returns the site's own value. Without takeover, each update would add another Timeline to every open tab. The loaded flag and the event names come from version 3.4.2. They must not change, because a 3.4.2 script in an open tab listens for them.

### Frames

The runtime changes the page in frames. [`src/content/runtime/scheduler.ts`](../src/content/runtime/scheduler.ts) collects the reasons for a frame, such as a DOM mutation, a resize, a scroll, a settings change, or a navigation. It runs the frame in the next animation frame, or after 32 ms if Chrome delays animation frames. A settings change and a status request run a frame at once. On a site whose adapter uses `beforePaint` timing, a mutation that can change the surface also runs a frame at once, before the browser paints.

Each frame has two rounds. The first round plans and applies the width, the text styles, and the adapter's effects. The second round places the Timeline, which needs the new width. Each round has a read phase and a write phase. The read phase measures the page and returns a plan. The write phase applies the plan and measures nothing. The browser therefore lays out the page at most once in each round, not once after every write.

Every write goes through the ledger in [`src/content/runtime/ledger.ts`](../src/content/runtime/ledger.ts). The ledger remembers the original inline value and priority of each style and attribute that Roomy sets. When Roomy releases a value, the ledger restores the original only if the element still holds Roomy's value. The site may have written a new value in the meantime, and Roomy must not overwrite it. A `MutationObserver` on `style` attributes requests a new frame when the site replaces a value that Roomy owns. That frame writes the reading variables again, on `<html>` and on the text elements.

To measure the site's own layout, a read can call `reads.native`. It removes Roomy's `data-wgx-width` markers or the `data-wgx-reading` attribute, takes the measurement, and puts them back before the write phase.

### Surfaces

On each frame that needs it, the adapter's `discover` function returns a surface:

- `chat` is a conversation. It names the conversation root, the column, the scroll container, the footer, and the width owners.
- `home` is a new-chat page. On most sites only the composer widens.
- `unknown` looks like a conversation, but the adapter does not recognize its structure.
- `notApplicable` is a page that Roomy does not change, such as a settings or library page.

Roomy changes the layout only on a `chat` or `home` surface. An `unknown` surface keeps the native layout, and the popup says that Roomy does not recognize the layout. `tests/e2e/sites.js` breaks selectors in the site fixtures and checks that losing a required selector restores the native layout. Gemini and ChatGPT have separate layout tests. `tests/e2e/gemini-composer.js` uses Chrome to serve local markup at the Gemini origin, so the installed extension runs with its usual permissions.

### Width

A width owner is an element whose width Roomy sets. The adapter picks a strategy for each owner, and the runtime marks the owner with `data-wgx-width="<strategy>"`:

| Strategy | What Roomy sets | Where the rule lives |
| --- | --- | --- |
| `maxWidth` | `max-width` | `core.css` |
| `width` | `width`, with `max-width: none` | `core.css` |
| `variable` | the CSS variable that the site already uses for its column | the adapter's CSS file |
| `googleGrid` | the column tracks of Google's grid | the Google AI Mode adapter's effect and CSS file |

Choose the strategy that follows the site's own rule. A site often sizes its messages and its composer from one CSS variable. Overriding that variable on the nearest owner keeps the site's own calculation, padding, and breakpoints. `maxWidth` and `width` subtract the owner's padding and the Timeline gutter from the available space (`--wgx-available`, `--wgx-pad`, and `--wgx-gutter`).

Gemini does not use width owners. Its adapter returns inline styles (`mode: 'inline'`), which the runtime writes through the ledger.

A width in percent becomes `vw`, a share of the window width. Roomy applies width only after the stored settings load and the site shows a recognized conversation or composer. When the width is **Original** or the site is off, Roomy releases the width values it owns through the ledger. Turning the site off also turns off text size and spacing and clears the measurements, so turning it on again measures the current native layout.

### Text size and spacing

Roomy scales the site's own typography. The first time it sees an element with text, it measures the element's font size, line height, and margins with Roomy's text styles removed. It stores them in CSS variables on the element (`--wgx-font`, `--wgx-line`, `--wgx-mt`, and `--wgx-mb`). `core.css` computes the new values from these variables and from root variables such as `--wgx-font-scale` and `--wgx-density`. A settings change updates only the root variables. The mutation observer that watches the page also measures new answers.

- Text size multiplies each measured font size and numeric line height by `messageFontSize / 100`.
- **Compact** and **Tighter** scale margins by `1 - 0.875 * messageCompactness / 100`, so **Tighter** keeps 12.5% of each margin. They also move the line height toward 82% of the native value. The line height never goes below 1.15 times the font size, and a native line that is already tighter stays as it is.
- **Custom** uses `messageLineHeight` as a unitless line height and `messageParagraphSpacing` as an exact gap in pixels, 0 included.

Code blocks and table cells keep the proportions of their native line height and change only with the text size. Inline code follows the text around it. At 100% text size and **Original** spacing, Roomy measures nothing, so the default settings add no work for each message. A native `line-height: normal` has no number to scale, so **Compact** and **Tighter** leave it to the browser. Roomy measures each element once. If another extension or a theme change alters an element's typography later, the element keeps the old measurement until the page reloads.

**My messages use the full width** (`userFullWidth`) applies only while width is on. The runtime walks up from each user message to the adapter's `fullWidthBoundary`, or to the column, and marks every ancestor narrower than the column with `data-wgx-full-path`. `core.css` widens the marked elements to 100%.

### Rules for adapters

The adapters follow these rules:

- Leave the site's own attachment, menu, preview, Canvas, and floating-composer layouts alone.
- Do not change the site's width variables on `:root` or `body`.
- Do not add width rules for generic `form`, `section`, `table`, dialog, or overlay selectors.
- Add a selector only for a structure seen on the live site.
- Keep every selector in the adapter's `selectors` object, so `tests/e2e/sites.js` can break each one in the fixture.

## Timeline

The Timeline is one module, [`src/content/runtime/timeline.ts`](../src/content/runtime/timeline.ts), with its styles in `src/content/timeline.css`. Every site with the `navigation` capability uses it through the runtime: Gemini, ChatGPT, Claude, Gemini Notebook, and Grok. The demo on the website uses it too, with [its own adapter](../website/demo/adapter.js). DeepSeek has its own message navigation, so Roomy adds no Timeline there. Google AI Mode has no Timeline.

The runtime gives the Timeline the user messages in page order. Each user message comes with its element, a stable key when the site has one, its text, and its attachment names. No live adapter sets the `attachment` selector yet, so the attachment names are empty on the live sites. The Timeline reads the text of user messages only to show it in its list on the same page. Roomy does not save or send that text.

The Timeline shows when all of these are true:

- The site is on, and the Timeline setting is on.
- The surface is a `chat` with a scroll container.
- The page has at least two user messages (`MIN_TURNS`).
- There are at least 24 px (`RAIL_WIDTH`) between the content and the right edge of the scroll container.

The Timeline takes width from the conversation only when the pane has no room beside the column. If the space beside the column is less than 24 px, the width planner reserves a gutter (`--wgx-gutter`). An adapter can ask for padding on the scroll container instead (`padding`). The Timeline's list of user messages opens over the conversation and needs no width.

The Timeline needs the scroll container that the site really scrolls. Some layouts use `flex-direction: column-reverse`, where scrolling up gives a negative `scrollTop`. The Timeline reads the direction and handles both.

Some sites unmount user messages that are far from the viewport. When the adapter gives a stable key, the Timeline keeps the rows of unmounted user messages and their last known positions. A click on such a row scrolls to the remembered position and looks for the message again after the site mounts it. When four tries do not find it, the Timeline drops the row. Positions of unmounted messages are estimates, so the rows keep their known order beside the mounted ones. The Timeline also drops the rows that the site removed: when a new question starts where an unmounted one started, no known question is mounted after it and the page did not grow above it, or follows a question that had another next one, which happens after an edit, and when the page rests at its end for half a second with rows still listed after the last mounted message. The target of a smooth jump can also move while the site loads earlier messages. The Timeline realigns the target after scrolling stops. Wheel and touch input in the conversation, and a key press or pointer press anywhere on the page, cancel the correction.

The Timeline reads layout only in the read phase and writes only values that changed. A scroll that keeps the same current user message changes no attribute. The list renders only the rows near its visible part, so a conversation with 500 user messages stays cheap.

Long conversations load earlier messages when you scroll to the top. The **Earlier messages** button at the top of the Timeline scrolls the conversation to the top, so the site loads the next part of the history. The button shows when the conversation is not at the top, the history is not complete, and one of these is true:

- The Gemini and Gemini Notebook adapters set `historyPage` to 10, the size of one history page. On these sites the button shows once the Timeline knows at least 10 user messages.
- More than half a screen of content sits above the first user message that the Timeline knows. On Gemini Notebook the measurement starts below the notebook overview (`lead`), so the overview does not count.

The Timeline treats the history as complete when a load at the top brings no new user message. The conversation must stay at the top for 1.5 seconds with the same first user message. When an earlier user message appears later, the button can show again.
