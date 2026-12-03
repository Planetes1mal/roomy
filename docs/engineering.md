# Engineering and compatibility

Roomy (formerly Wider Gemini) adjusts the conversation width and reading layout of AI chat websites. It is a Manifest V3 extension with no runtime dependencies, server, or build step. Its source, tests, and release packager are kept together so layout fixes can be reproduced.

## Site registry

[sites.js](../src/shared/sites.js) is the only list of supported websites. Each record names the site (`id`, `name`, `url`, `matches`), its permission type (`access: required` for Gemini, `optional` for every other site), the version it joined (`since`), how its page script runs (`runtime: core` for the shared core plus an adapter, `legacy` for the standalone Gemini and ChatGPT scripts), its storage codec, the capabilities the popup may show (`width`, `navigation`, `reading`, `userFullWidth`, `codeWrap`) and its task presets. The popup, the help page, `background.js`, the settings layer and the tests read the registry instead of hard-coding site names; `tests/sites.test.js` checks it against `manifest.json`, the storage keys, the packaged files and the fixtures.

Storage keys follow one rule per site: `<id>Enabled`, `<id>MessageNavigationEnabled`, `<id>WidthSettings`, `<id>ReadingSettings` in `storage.sync`, and `<id>TaskPresetUndo`, `<id>IntroPending` in `storage.local`. ChatGPT's keys already match. Gemini keeps its original top-level fields and `taskPresetUndo`; its `gemini-legacy` codec in `settings-utils.js` reads and writes those keys, so the rest of the code only sees one site-settings object per site. Keys are never renamed or migrated: `storage.sync` is shared with other devices that may still run an older version.

Adding a site means one registry record, one adapter under `src/content/sites/`, one fixture folder under `tests/e2e/fixtures/<id>/`, the host in `manifest.json`'s `optional_host_permissions`, and documentation. The popup site list, background, settings layer and packager use the registry directly. Keep site names out of the manifest title. Each localized description may mention up to five supported sites, once each. Link to the full list of supported sites in the store listing.

## Settings and injection

```mermaid
flowchart TD
    Popup[Popup controls] --> Normalize[settings-utils.js]
    Normalize --> Storage[chrome.storage.sync]
    Popup --> Message[Message open tabs for the selected site]
    Storage --> Change[storage.onChanged]
    Message --> Content[Site-specific content script]
    Change --> Content
    Content --> Layout[CSS variables and scoped layout styles]
    Manifest[Manifest content_scripts] --> Content
    Startup[Service worker startup / install] --> Check[Check isolated-world loaded flag]
    Check -->|Missing| Inject[Inject manifest CSS and JS]
    Inject --> Content
```

[settings-utils.js](../src/shared/settings-utils.js) normalizes stored widths, units, presets, density, text size, and language, and resolves each site's keys through the registry. Gemini keeps its existing top-level storage fields; every other site's width, unit, ranges, and presets live in `<id>WidthSettings`, and its font size, density, manual spacing, and user-message full width live in a separate `<id>ReadingSettings` object, so writing the width object never erases them; only sites with the `codeWrap` capability have a code-wrap field. `<id>Enabled` is the per-site Enable switch, independent of `widthEnabled`. The site and width switches default to on. An explicit `false` turns off its corresponding switch. An existing width-off preference still affects only width. Gemini code wrapping and full-width user messages default to off. `normalizeSiteSettings(stored, site)` returns one site's complete view. Popup writes use allowlisted patches (`getSiteReadingPatch` merges the latest stored reading values), so a partial edit is never normalized into a full object that overwrites other fields. Task presets come from `TASK_DEFINITIONS` and each site's `tasks` list; their one-step undo records (`<id>TaskPresetUndo`, `taskPresetUndo` for Gemini, in local storage) are per site, and an undo record carries an apply/restore pending state that is reconciled against the actual saved values when the popup reopens.

On a supported site, the popup opens that site's settings. Elsewhere it lists sites under "Your websites" (required or granted access) and "Websites you can add" (optional access still to grant). The popup saves a change and sends it to that site's open tabs. Each content script also watches its own storage keys, so applying the same setting twice must give the same result.

Width changes still send the fields that older content scripts understand. For changes to the site switch, reading settings, or task presets, the popup sends `updateSiteEnabled`, `updateReadingSettings`, or `refreshSettings`. These protocol-2 notifications tell the content script to read the latest saved values. If an older script does not acknowledge protocol 2, the popup shows a notice and leaves the page open.

If a tab has no receiver when the popup reads its status or sends a change, the worker checks site access. For a granted optional site it restores any missing registration. It injects missing scripts into matching open tabs, and each new script reads the saved settings without reloading the page. The popup retries a failed status read once after recovery.

After updating the files of an unpacked extension, reload the extension in Chrome to activate the new service worker and site registry.

The popup asks `getLayoutStatus` on opening a site page and on pause/resume. It displays a page-status notice only when the current tab belongs to the selected site; delayed replies are checked against the current site and tab before display. Unsupported or still-loading pages are not presented as successfully widened. Protocol 2 responses report `siteEnabled`, `widthEnabled`, and `pauseReason` separately; the legacy `enabled` field keeps its width-switch meaning. This status describes recognized layout structure, not acceptance of every page feature or platform. No notice is inserted into the webpage.

Normally Chrome injects the manifest's content scripts on navigation. During browser or installed-site app startup, a page can be ready before the extension. `background.js` processes each site's script definition from the registry and checks its isolated-world loaded flag (`widerGeminiContentLoaded`, `widerChatgptContentLoaded`, or `widerCoreContentLoaded` for core sites). It injects only that definition's CSS and JS when missing. Discarded tabs are skipped. Content-script guards keep repeated injection from installing duplicate listeners or observers.

When Chrome updates or reloads the extension, content scripts already running in open tabs stay alive with an invalid extension context, while the worker injects the new version into a fresh isolated world. Each site script therefore dispatches a site-specific takeover event when it starts and only then listens for it. An earlier instance that receives the event, or that finds its extension context invalid during a page change, stops its observers and listeners, removes its navigation rail and restores the padding it added; width and reading styles are left for the new instance. Without this, open tabs showed one extra navigation rail per update until they were reloaded.

Every site except Gemini is an optional host permission, so Chrome's permission warnings stay identical to Gemini-only 2.8.0 and updates do not disable the extension. Each optional site is granted and revoked on its own: after access is granted, `background.js` registers that site's persistent content script (id `wider-<id>`) and injects its open tabs without reloading; revoking access unregisters it. Chrome only accepts `chrome.permissions.request` from a user gesture, so the extension cannot show the permission prompt by itself; the popup's Allow buttons call it directly in the click handler and request only that site's hosts. On a new install the worker sets `<id>IntroPending` for every optional site in local storage, shows a **NEW** badge and calls `chrome.action.openPopup()`; an update sets the flag and badge only for optional sites whose `since` version is later than the previous version, without opening anything. The popup reads and clears every flag and the badge on opening, marks sites introduced by an update as new in the list for that opening, and on a site page shows a "New: … supported" line that leads to the list. The badge is restored on browser startup while a flag for an ungranted site remains, and granting a site clears its flag. Chrome's toolbar host-access requests (`permissions.addHostAccessRequest`) would be a closer fit, but their toolbar button only exists when the Extensions Menu Access Control feature is enabled, which is off by default on desktop.

The extension requests `storage`, `scripting`, `activeTab`, required access to `gemini.google.com`, and optional access to the other registered hosts; startup injection does not require the browsing-history `tabs` permission. See [manifest.json](../manifest.json), [background.js](../src/background.js), [gemini-content.js](../src/content/gemini-content.js), and [chatgpt-content.js](../src/content/chatgpt-content.js).

## Core runtime and site adapters

Sites added since 3.1 use the [shared core](../src/content/core/) extracted from the standalone ChatGPT content script.

- `runtime.js` checks the loaded flag and dispatches `wider-core-takeover` to retire an older instance. It reads settings, handles `storage.onChanged`, protocol-2 messages and `getLayoutStatus`, and watches for relevant DOM changes, navigation and resizes.
- `width.js` marks width owners, measures the available width, reserves space for navigation, and restores inline properties the extension still owns.
- `reading.js` samples native typography with Roomy's reading rules temporarily disabled. It applies font size, automatic density, manual spacing and full-width user messages, including as content streams in.
- `navigation.js` passes message turns, pane bounds and gutters to `message-navigation.js`.

`core.css` uses `html[data-wgx-site]`, the classes `wider-core-active`, `wider-width-active` and `wider-nav-gutter`, and the attributes `data-wgx-width`, `data-wgx-font`, `data-wgx-line`, `data-wgx-space` and `data-wgx-full-path`. Its custom properties use the `--wgx-*` prefix. The legacy scripts keep their `wider-gemini-*`, `wider-chatgpt-*` and `data-wgc-*` identifiers.

Each site adapter in `src/content/sites/<id>.js` calls `window.widerRoomyCore.defineSite({...})` and can supply a matching CSS file. Keep the named `selectors` in one object so a structure capture can check each one.

- `discover(ctx)` identifies the visible surface. It returns `kind` (`chat`, `home`, `notApplicable` or `unknown`), plus `root`, `column`, `scroll`, `footer` and `widthOwners`.
- `reading` identifies the assistant body, the user bubble and any site-specific exclusions.
- `navigation` sets the pane insets. Optional `turns`, `turnKey` and `turnText` describe the messages used for navigation.
- `watch` lists the markers and attributes that trigger rediscovery. An adapter can override individual steps with `hooks`, including `isExcluded`, `fullPath`, `afterSync` and `retire`.

The core provides `findVisible`, `scrollOwner` and `findWidthOwner`. The last walks up from the message body to find the first ancestor whose native `max-width` is narrower than its parent.

Width uses one of three strategies per owner. `maxWidth` (default) measures the owner's padding and box model and lets `core.css` replace its `max-width` with the requested width, capped at the measured available width minus the navigation gutter; `width` does the same for sites that limit with `width`; `variable` leaves the rule to the adapter's own CSS, which can share a width variable across elements (ChatGPT's `--thread-content-max-width` pattern). Unknown structures keep their native width and the popup reports the status. `tests/e2e/sites.js` loads every core site's fixture from `tests/e2e/fixtures/<id>/` (a stripped page rebuilt from a structure capture, `expected.json` with its turn count and insets, and an optional `extra.js` for site-specific checks) and runs the shared scenario or a site-specific scenario covering the supported capabilities: px and % width, capping, composer alignment, font/density/manual spacing boundaries, protected code, tables and controls, user full width gated by width, streamed content, navigation placement, jumps and gutters, home and native-only pages, unrecognized structure, pause, resume and takeover by a newer instance. A synthetic `reference` fixture exercises the core itself.

### Claude

[claude.js](../src/content/sites/claude.js) is the first adapter; its selectors come from the 2026-10-26 structure capture of a signed-in claude.ai (layout and position data only). A conversation is the visible `[data-testid="transcript-list"]` inside `[data-testid="chat-column"]`; the actual scroll container is `[data-autoscroll-container]` (ordinary direction, both-edge scrollbar gutters, about 56px of top padding under a 45px absolutely positioned header), and the composer's sticky outer element is `[data-chat-input-container]`. Claude limits both the transcript (`max-width: var(--transcript-width, 48rem)`) and the chat column (the same variable plus 1.5rem on desktop with a ruled header, otherwise 2.5rem) through one CSS variable, `--transcript-width`. At the 2026-10-26 capture Claude defined it on `html` (`calc(768 / 16 * 1rem)`); at the 2026-11-08 capture it defined it nowhere, so both elements fall back to 48rem. Either way the adapter marks the chat column as a `variable` width owner and [claude.css](../src/content/sites/claude.css) only overrides `--transcript-width` there: the requested content width plus the transcript's 2rem of padding, capped at the measured pane width minus the column's own padding and the navigation gutter. The composer follows because it spans the chat column. When the Artifacts panel is open (a sibling pane whose content is a sandboxed iframe), the chat pane shrinks and the cap follows it; the panel is never touched. On the older new-chat page, the adapter widens the child of `[data-chorus-card-slot]` that contains the editor. A visible chat shell without a recognized transcript reports `unknown`; projects, settings, Claude Code and shared pages report `notApplicable`.

In the December 2026 layout, the new-chat composer sits in a centered grid track. Roomy sets the width of that track and caps it at the space inside the grid's native padding. In conversations, Claude places `[data-claude-chat-column]` inside the chat column and applies the transcript width to individual rows. The Artifacts split measures those rows and the composer from the pane edges. Roomy caps the row width to leave space for the rail on each side. Full-width user bubbles stop at the row boundary.

Turns carry a stable `data-turn-key`, which the rail uses to relocate unmounted messages. Reading targets live under `[data-testid="assistant-message"] .standard-markdown` (prose 15px/24px, headings h4/h5, inline code 13.5px, code blocks 14px/22.75px, tables 15px/24px; block spacing comes from `margin-top`, which auto density compresses) and inside `[data-testid="user-message"]`; message toolbars, screen-reader headings and KaTeX internals are excluded. Claude has no per-block wrap button, so the site has no `codeWrap` capability. Not yet observed on the live site: unmounting of off-screen turns in long conversations, the edit-in-place editor, extended-thinking and tool blocks, narrow-window panel behaviour, and the light theme.

### NotebookLM

The adapter recognizes the visible `notebook chat-panel` from its transcript, omnibar and either a message pair or the notebook overview. When NotebookLM replaces this pane at the columns/tabs breakpoint, the adapter uses the core’s before-paint observer to apply settings to the new pane. The notebook list keeps its native layout. Inside the chat pane, the shared width setting specifies the outer width of each message pair. Percentages use viewport width. The adapter caps the pair at the pane width minus 48 px, leaving 24 px on either side. The overview header and summary use the same outer width as a message pair. The omnibar uses this width and the message padding so the visible input aligns with the messages. The assistant's inner 900 px cap is lifted only inside a recognized message pair.

Navigation uses the user message bodies from all mounted pairs in `.chat-panel-content`. The rail follows that scroll container and ends above the composer. Loading earlier history inserts new pairs at the beginning. Sources, Studio and the notebook's draggable dividers retain their native sizes. Reading controls and task presets are unavailable on this site.

### Google AI Mode

The width adapter registers on the Google homepage and search results after an optional grant for www.google.com. A results URL with `udm=50` identifies the mode for the popup before a grant. On ambiguous URLs the popup asks the content script which surface is visible. The homepage toggle or Chrome new-tab entry can precede the actual conversation. The adapter waits for Google's main AI grid and its fixed follow-up composer and removes its layout rules when that surface disappears.

The measured desktop grid has twelve answer tracks, eight source tracks and two outer gutters. The fixed follow-up grid uses the same tracks and a native 20 px inset on each side. The adapter measures the visible right edge of Google's history panel and collapsed rail. Google's main grid can begin behind either control. Roomy centers the answer and sources in the unobstructed area, allowing for the follow-up box's outer inset. It tracks the sidebar's transform while it moves, and caps even intermediate answer widths to the space remaining beside the sources. Search navigation, alternate panel layouts and unrecognized grids stay native. The site offers width only.

The top search tabs use a separate 22-track grid outside the main element. The visible question bubble has its own native-width parent, sometimes outside the turn. A shared ancestor drives both grids, the composer, and the question container with one inherited length. The bubble keeps its native text wrapping. The first wide layout is applied without motion. Subsequent width changes use a 350 ms CSS spring; background tabs follow saved changes, and dragging the toolbar slider previews the value on the current Google tab. Pausing restores the native width and gutters before removing the layout markers. Reduced motion skips the transition.

Google AI Mode and NotebookLM both start observing at `document_start`. On Google, applying a layout change in the mutation callback avoids waiting for an animation frame during a View Transition. The adapter groups ordinary streaming updates. If saved settings arrive after the first paint, the page keeps its native width until the preference is available.

### DeepSeek

[deepseek.js](../src/content/sites/deepseek.js) is based on the 2026-11-08 structure capture of a signed-in chat.deepseek.com (layout and position data only). Most class names are short build hashes, so the adapter relies on the `ds-*` classes, `data-virtual-list-item-key` and the structure around `textarea`. A conversation is a virtual list: the scroll container `.ds-virtual-list` (ordinary direction) holds `.ds-virtual-list-items`, whose inline padding is `calc((100% - var(--message-list-max-width)) / 2)`, with `.ds-virtual-list-visible-items` and one keyed item per message inside; only the messages near the viewport are mounted. The composer sits in the same scroll container as a sticky sibling of the list and uses the same variable. DeepSeek defines `--message-list-max-width: 840px` and `--message-list-padding-horizontal: 44px` on `:root`, which leaves 752px for messages and 776px for the composer card. The adapter therefore marks the scroll container as a `variable` width owner, and [deepseek.css](../src/content/sites/deepseek.css) overrides the variable there with the requested width plus both paddings, capped at `100%` of the list; the composer keeps its native 24px over the message width. The new-chat page has no virtual list; its composer's width owner is found by `findWidthOwner` and widened with the `maxWidth` strategy. A visible list container without the recognized children reports `unknown`.

Messages are `.ds-message`: a user message holds a bubble (`max-width: calc(100% - 88px)`) whose text is in `.ds-collapsible-text`; an assistant message holds `.ds-markdown`, both for the answer (`.ds-assistant-message-main-content`) and for the reasoning shown above it. Code blocks are `.md-code-block` with a sticky banner of `.ds-button` controls, and DeepSeek wraps code lines itself (`white-space: pre-wrap`); the banner and every `.ds-button` / `[role="button"]` are excluded from reading. DeepSeek provides its own message navigation. Roomy leaves the native rail and its gutter to the site. There is no side panel.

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
- Retain the response-container compatibility selectors introduced for Gemini's updated layouts. An unverified synthetic structure alone is not grounds to remove a fix that users need.

The [2.5.0 release](../CHANGELOG.md) documents the startup and duplicate-initialization fixes. [PR #10](https://github.com/Planetes1mal/roomy/pull/10) and the 2.6.0 release document the later message-width compatibility work.

Width styles are enabled only after saved settings have loaded, widening is on, and the site's known layout structure is present. Gemini recognizes its conversation or inner-input containers; ChatGPT requires the observed native width-owner class plus the transcript/footer pair or home composer. Unknown structures keep their native width rather than falling back to broad selectors. Pausing removes the width activation class and restores inline properties still owned by the extension, including their prior priorities. It preserves values subsequently written by the site. Saved width settings and presets are retained, and reading settings remain independent. The Enable switch goes further: it removes the site-active class that gates every extension rule, including Gemini's default code-nowrap override, clears measured reading markers, and leaves content inserted while paused untouched. Resuming samples native metrics again.

ChatGPT uses separate content-script files. Its CSS overrides `--thread-content-responsive-max-width` only on identified conversation and composer width owners under `main`. This reuses ChatGPT's native `--thread-content-max-width` → `--thread-body-max-width` calculation and inline padding. The requested content width is capped to the available parent width minus that padding; native width variables are not overridden on `:root` or `body`.

The transcript scroll area can reserve a stable scrollbar gutter while its absolutely positioned footer spans the gutter. A `ResizeObserver` watches the actual transcript parent and supplies its measured width to the matching footer through `--wg-chatgpt-available-width`, keeping their available-width limits aligned. A filtered `MutationObserver` rechecks known containers when they are added, removed, or replaced, or when their identifying classes/data attributes change. Losing a required marker deactivates widening; a later recognized mount can resume it. These observers do not restyle attachments or drag-and-drop overlays.

ChatGPT reading controls record the native font size, line height, and margins of text owners inside assistant bodies (`[data-markdown-text-style="assistant-message"]`, or the older role-based `.markdown`) and user bubbles (`[data-user-message-bubble]`, or the older role-based bubble). Inside a user bubble, any element that directly holds text is a text owner, so changing inner class names does not break recognition. Sampling runs with the extension's own rules temporarily disabled. The assistant body root is never resized, so embedded controls with `font: inherit` keep their size. Font scaling applies to prose, headings, list items, table cells, and code text; density and manual spacing compress only prose line boxes and prose block margins. Code lines and table rows keep their native line height, scaled only with font size, and formula internals, buttons, editors, dialogs, and the composer are excluded. The default values produce no override. User-message full width walks up from the bubble, skipping `display: contents` wrappers, and marks each element narrower than the measured conversation column; it applies only while width is effective. Content status reports reading recognition (`reading.status`) separately from width, and the popup shows a notice when non-default reading settings meet an unrecognized message layout. ChatGPT code wrapping is left entirely to its native per-block button.

ChatGPT first discovers the **visible** chat surface: ordinary chat (transcript + footer), Dots (`.message-list` + composer width owner inside `.thread-pane`), Page quick chat, the home composer, or a native-only Space/Page surface. Cached routes stay connected with zero size after SPA navigation, so every owner must be visible, and width markers (`data-wgc-width`) are written only on the current owners; the CSS keys off that marker instead of global selectors. Reading measurement and observation are limited to the active chat and resampled after a surface change. Dots renders both roles with the same Markdown renderer, so roles come from the outer `.message-row` (`.self` with message content; call rows have none). Status reports `surface.kind` and per-capability results, and native-only surfaces are `notApplicable` rather than unsupported.

[message-navigation.js](../src/content/message-navigation.js) is a site-neutral rail: sites pass recognized user turns, the actual scroll container and pane bounds. It rebuilds buttons only when the set of turns changes, computes jumps from element rects and clamps them to the container's real range, and removes itself on pause, when navigation is off, or when fewer than two turns remain. The range follows the layout of the actual scroll container: an ordinary column scrolls from 0 up to its scrollable height, and a `column-reverse` container scrolls from the negated height up to 0, with a negative `scrollTop`. The ChatGPT demo conversation in the 2026-11-20 structure capture scrolled in the ordinary direction; the reverse layout remains supported and `e2e/navigation-surfaces.js` covers it. Long conversations show at most 20 ticks around the current message. Sites can load earlier history while a smooth jump is still scrolling, which pushes the target away; for five seconds after a jump the rail realigns the target once scrolling stops whenever the content height has changed, and any wheel, touch, key or pointer input in the conversation cancels this. When the column would leave less than 24px beside the pane edge, the site narrows the column symmetrically by only the missing amount and releases it when the rail goes away.

Keep native attachment, menu, preview, Canvas, and floating-composer layouts outside those overrides. Do not add global native-variable changes or generic `form`, `section`, table, dialog, or overlay width rules. A new live DOM variant needs observed evidence before adding another selector.

## Reproduce the automated checks

Internal checks require Node.js 24, plus Chrome for browser checks. No npm packages or release ZIP are required.

```sh
node scripts/test.js --skip-packaging
node tests/e2e/message-width.js
node tests/e2e/chatgpt-reading.js
node tests/e2e/reading-scroll.js
node tests/e2e/navigation-surfaces.js
node tests/e2e/sites.js
node tests/e2e/popup-sites.js . local/popup-sites-check
```

`WG_CHROME` selects the browser executable; the local default is Chrome's standard Windows installation path. The layout script prints the temporary fixture directory and retains the synthetic HTML and measurements for inspection.

For full release validation, `node scripts/test.js` also runs packaging tests and needs PowerShell 7 or Windows PowerShell 5.1. `WG_POWERSHELL` overrides the default executable, `powershell.exe` on Windows and `pwsh` elsewhere. Three Windows jobs run in parallel on Node 24 with the preinstalled Chrome. One runs unit, packaging and popup tests. The second checks width, reading and navigation. The third runs all site adapter fixtures. Release packaging waits for all three.

| Check | What it establishes |
|---|---|
| `sites.test.js` | Registry fields, exact manifest permissions and hosts, static scripts, storage-key uniqueness, packaged files, fixtures for core sites, `storage.sync` size estimate |
| `settings-utils.test.js` | Width limits and rounding in both units, legacy settings, per-site storage isolation, task application and interrupted undo |
| `gemini-content-lifecycle.test.js` | Single initialization, repeated injection, and late injection |
| `googleaimode-lifecycle.test.js` | Early observation and layout detection on Google AI Mode pages |
| `background.test.js` | Startup injection, discarded tabs, per-tab failures and new-site notices. Exercises permission changes, concurrent popup recovery and revocation during registration. |
| `locales.test.js` | Identical keys in all six locales, preserved placeholders, store/manifest length limits, and no missing or unused keys in any file under `src/` |
| `repository-files.test.js` | Every tracked path matches a public rule: an exact file name, a directory such as `src/` or `tests/`, or a pattern. Local working files stay in the ignored `local/` folder |
| `release-package.test.js` (full suite only) | RC/stable tags, exact release notes, directory-rule ZIP contents including every registry file, and failed-build behavior |
| `e2e/message-width.js` | Real-browser measurements on synthetic message trees: px/%, nested width limits, late messages, response headers and loading states, table scrolling, code wrapping, media and input sizes, and protected overlay content |
| `e2e/chatgpt-reading.js` | Real-browser measurements on stripped ChatGPT markup: font/density/manual spacing boundaries, protected code/table/controls, user full width gated by width, native wrap, streamed content, pause restoration, and fresh resampling on resume |
| `e2e/reading-scroll.js` | Six cases per layout check that sampling a new paragraph at 200% font and full density preserves both `scrollTop` and a visible paragraph's position in the viewport. Covers Gemini, ChatGPT in both scroll directions, Claude and DeepSeek, with scroll anchoring and smooth scrolling. |
| `e2e/navigation-surfaces.js` | Navigation rails on Gemini, ordinary ChatGPT, Dots and Page quick chat: tick placement, jumps, previews, virtualized history, gutters, pause, and a jump while earlier history loads |
| `e2e/sites.js` | Browser scenarios for the capabilities of each core site, plus the shared reference fixture |
| `e2e/popup-sites.js` | The popup with a fake registry: list grouping and order, New markers, Allow requesting only that site's hosts synchronously, capability-gated controls, the intro line, and six languages within 400px, with screenshots |

The Tests workflow runs on PRs, pushes to `main`, manual dispatch and calls from the Release workflow. For a reported site change or a release check, use the [manual compatibility checklist](#manual-compatibility-checklist) to choose the affected flows and record the results locally.

The Release workflow calls Tests, builds one ZIP and loads its extracted contents in Chrome on Windows. The verification summary records the revision, archive name, SHA-256 and Chrome version. A manual rehearsal ends after verification, including when run on a tag. Pushing a release tag publishes the verified archive.

The public layout fixture retains the overlay/menu and message-width checks. It excludes two earlier experimental assumptions about fixed-width wrapper shells around nested dialog markup: those structures were not confirmed in a real Gemini failure, so preserving their arbitrary widths is not a release requirement. A reproduced live-page regression would be evaluated on its own evidence.

Two additional existing scripts can load the source directory directly:

```sh
node tests/e2e/package-load.js .
node tests/e2e/popup-language.js . local/popup-language-check
```

These commands do not build a ZIP. Package-load checks extension loading, the manifest, and popup localization; popup-language checks the localized popup and captures diagnostic screenshots in the ignored `local/` folder. They use isolated browser profiles and require a Chrome version supporting the extension debugging APIs they invoke. The Release workflow runs package-load on the extracted release ZIP; locally, substitute an extracted package directory for `.`. `node tests/e2e/performance.js` is an optional local benchmark of the Gemini content script on generated conversations; it has no pass/fail threshold.

## Manual compatibility checklist

For a layout release, record the date, extension version, browser version, OS, and outcome for the flows actually tested. The table below is a checklist, not a claim that each flow has just passed on every platform.

| Flow | Expected result |
|---|---|
| Regular chat and editing a question | Messages and input align; edited text remains visible |
| Long code, wide tables, and images | Code and tables widen; wrapping/scrolling controls work; generated images keep Gemini's native display size and proportions, align with the left edge of the prose, and return to native centering when Roomy is paused |
| Notebook Sources and file attachment | Sources is reachable; input growth does not cover landing content |
| Add from Drive | Picker content and Add button remain visible |
| Local file drag-and-drop | Input and message width remain stable |
| Deep Research | The existing 1600px override still applies |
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
| NotebookLM panes and navigation | Compare both panes open, either rail collapsed, both collapsed, and the quiz viewer. The side panels keep their native bounds. Check the centered input, a capped pixel width, a viewport percentage, and jumps after earlier questions load. |
| Google AI Mode at wide settings | At laptop width and 2560 px, choose 70% and a capped width, then click the sidebar open and closed. The tabs, answer and outer follow-up box stay clear of the visible panel or rail. The sources fit on the right, and clicking the left edge of the input reaches the input. |
| Site list, site pages, width units, limits, and custom presets | Each site's values persist independently; a task preset changes only its own site |
| Enable switch off, then edit values or apply a task | Page stays native; edits are saved; switching on applies the latest values |
| ChatGPT font, density, and manual spacing | Prose changes; code lines and table rows scale only with font size and keep their native line-height proportions; formulas scale with their surrounding text; message toolbars and the composer keep native sizing |
| Pause and resume widening for one site | Native width returns while paused; saved values and presets survive; the other site and Gemini reading settings are unchanged |
| Unrecognized layout or delayed page mounting | Unknown layouts keep native width; the popup reports the current page's status without adding a page banner |
| Popup selects and disclosures | Unit and preset-editor selects, language menu, focus, keyboard operation, and advanced sections remain usable at popup size |

Chrome-installed site apps use the same supported webpages. Native desktop applications and Chrome's built-in Gemini panel are outside the manifest's scope. Synthetic checks cannot prove compatibility with a new live DOM rollout, so useful reports include the site, page type, and a minimal reproduction using non-sensitive sample content. The existing Gemini fixture does not establish ChatGPT acceptance; record each live ChatGPT flow actually exercised.
