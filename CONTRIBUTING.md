# Contributing to Roomy

Bug reports, translations, and focused fixes are welcome. Start with a reproducible problem or a small improvement to an existing feature. For a larger feature, open an issue that describes the user's task before you write code.

## Source tree

| Path | Contents |
| --- | --- |
| `src/background.ts` | The service worker. It injects and registers content scripts, asks Chrome for site access, and greys the toolbar icon. |
| `src/shared/` | The site registry (`sites.ts`), settings normalization (`settings.ts`), storage codecs (`codecs.ts`), message types (`protocol.ts`), and marker names (`markers.ts`) |
| `src/content/runtime/` | The content runtime that every site shares: discovery, width, text size and spacing, the Timeline, the frame scheduler, and the style ledger |
| `src/content/sites/` | One adapter for each site: `<id>.ts` and, if needed, `<id>.css` |
| `src/content/core/core.css`, `src/content/timeline.css` | Styles that every site's style sheet includes |
| `src/popup/`, `src/options/` | The popup and the settings page |
| `src/ui/` | Code and styles that the popup and the settings page share |
| `scripts/` | The build, test, release, packaging, and font scripts |
| `tests/` | Unit tests (`*.test.js`) and browser suites (`e2e/`), with site fixtures in `e2e/fixtures/<id>/` |
| `website/` | The product website and its demo. See [website/README.md](website/README.md). |
| `manifest.json`, `_locales/`, `icons/`, `fonts/` | Files that the build copies as they are |

## Run the extension

1. Install Node.js 24 or later, and clone this repository.
2. Run `npm ci`, then `npm run build`. The build writes the extension to `dist/`.
3. Open `chrome://extensions/` in Chrome and turn on **Developer mode**.
4. Click **Load unpacked** and select the `dist` folder, not the repository root.
5. Open [Gemini](https://gemini.google.com/), [ChatGPT](https://chatgpt.com/), [Claude](https://claude.ai/), [DeepSeek](https://chat.deepseek.com/), [Grok](https://grok.com/), [Google AI Mode](https://www.google.com/search?udm=50), or [Gemini Notebook](https://notebook.google.com/).

After you change a source file, run `npm run build` again, or keep `npm run dev` running. Then reload the extension on `chrome://extensions/` and reload the site's tab. To check how an update reaches open pages, try the change in a tab that was open before the reload, then repeat it in a new tab.

`scripts/build.ts` bundles the TypeScript with esbuild. It writes one script and one style sheet for each site to `dist/content/`, and it copies the manifest, the locales, the icons, and the fonts. The release ZIP packages `dist/`. npm installs only build and type-check tools. The extension makes no network requests. Keep configuration in the extension, and fetch only bundled files, such as the locale dictionaries.

## Run the checks

Use Node.js 24 or later. The quick checks run before you install dependencies.

| Command | What it does |
| --- | --- |
| `node scripts/test.js --quick` | Checks tracked files, code comments, version and site references, terminology, and the three translations of the website documents. |
| `node scripts/test.js` | Runs the quick checks, builds `dist/`, then runs the remaining unit and packaging tests. |
| `npm test` | Runs `node scripts/test.js`. |
| `npm run typecheck` | Runs `tsc --noEmit` on `src/` and `scripts/`. |
| `npm run check:release` | Checks that the version and the site list agree across `manifest.json`, the three READMEs, the three changelogs, `docs/PRIVACY.md`, the issue template, and `website/src/popup/model.ts`. |

The browser suites also need Chrome. They read the built files in `dist/`, so build first. They start Google Chrome from its usual place on Windows, macOS and Linux. To use another copy, set `WG_CHROME` to its path.

```sh
node tests/e2e/sites.js
```

macOS 27 quits a headless Chrome after about 32 seconds. Keep the work of one `withChrome` call under 20 seconds, because a busy computer runs the same checks more slowly.

```powershell
$env:WG_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node tests/e2e/sites.js
```

```sh
WG_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/e2e/sites.js
```

| Command | What it checks |
| --- | --- |
| `node tests/e2e/sites.js [<id> ...]` | Each site that has a fixture, or only the sites you name. It then breaks each named selector of the adapter in the fixture and expects the native layout. |
| `node tests/e2e/gemini-composer.js dist` | Loads the unmodified extension against a local Gemini page. Checks both edges at 100% width, clicks the rightmost button, and watches the open popup as the composer appears. |
| `node tests/e2e/message-width.js` | Gemini width scenarios, pausing and resuming, and generated images |
| `node tests/e2e/chatgpt-reading.js` | ChatGPT text size and spacing |
| `node tests/e2e/reading-scroll.js` | New text at a larger size does not move the reading position. |
| `node tests/e2e/navigation-surfaces.js` | The Timeline and the surfaces on Gemini and ChatGPT pages |
| `node tests/e2e/timeline.js` | Timeline behavior. Set `WG_SCREENSHOTS` to a folder to save screenshots. |
| `node tests/e2e/popup-sites.js dist [folder]` | The popup and the settings page on each site |
| `node tests/e2e/popup-language.js dist [folder]` | Language choice and the match with the browser language |
| `node tests/e2e/appearance.js dist [folder]` | The appearance choice before the first paint |
| `node tests/e2e/runtime-lifecycle.js` | Discovery, pausing, and timing in the shared runtime |
| `node tests/e2e/takeover.js` | The Gemini page lifecycle, and the takeover from 3.4.2 scripts on Gemini and ChatGPT |
| `node tests/e2e/package-load.js <extension folder>` | The popup, the settings page, and the settings report in a built or extracted extension |
| `node tests/e2e/performance.js [<results file>] [<runs>]` | Measures generated Gemini conversations. Use it when you investigate performance. |
| `node tests/e2e/probe.js <site> "<JavaScript>" [--page <file.html>] [--dist <folder>]` | Loads the built content script in a site's fixture, or in your own page, and prints what the JavaScript returns. Use it to try an idea in about a second. |

To run one check of `timeline.js` or `popup-sites.js`, add `--only` and a part of its name, for example `node tests/e2e/timeline.js --only "long answer"`. Each check there must pass on its own.

A probe can use `q`, `qa`, `box`, `wait`, `status`, `width` and `set`. Its clock skips waiting time, so `await wait(20000)` takes about a second. Animations and dragging need a real test. Repeat `--dist` to compare two builds:

```sh
node tests/e2e/probe.js claude "await width(1200); return box('[data-probe=column]').width" --dist dist --dist ../roomy-develop/dist
```

A browser test deletes its temporary files when it passes. When it fails, it keeps them and prints the folder. Pass a folder to save popup and settings screenshots. CI omits the folder and still checks layout, focus, text, and the first paint.

### What CI runs

The [CI workflow](.github/workflows/test.yml) runs on pull requests and pushes to `main`. Pushing to `develop` updates an open pull request without starting a second run. A newer commit cancels the old run for that pull request. Use **Run workflow** on CI for a full check without deployment.

Run `node scripts/ci.ts plan <base-commit>` to see which suites the changes between that commit and `HEAD` select. CI compares the entire proposed merge with the base commit. It counts both paths of a rename.

| Change | Checks after the quick checks |
| --- | --- |
| README or contributor guide | None |
| Changelogs, privacy policy, or website only | Lint and build the website and its demo |
| Gemini or ChatGPT adapter | `layout` |
| Other adapters and fixtures | `sites`, plus `layout` for sites with reading controls |
| Popup, settings page, or translations | `popup` |
| Shared extension code, unknown paths, or unavailable diff | All suites |

Mixed changes combine the required checks. [Checks](.github/workflows/checks.yml) first checks the repository and documents. For extension changes, it also builds `dist/` once. Then these jobs run at the same time:

- Types, unit and packaging tests on Ubuntu
- The selected browser tests on Windows and macOS, in at most five jobs per system. `scripts/ci.ts` spreads them by their measured durations. Every selection includes the popup, settings, diagnostic report, and Gemini composer.

The browser jobs test that one build. Each script logs its name and duration.

To run the browser tests that your changes need, use `node scripts/ci.ts local origin/develop`. It builds `dist/`, includes uncommitted files, runs at most three tests at a time, and prints the output of failed tests only. Leave out the base to run every test. Start one local run at a time: several runs together slow each other down and can time out.

To wait for the checks of a pull request, run `node scripts/ci.ts watch [number]` with the GitHub CLI signed in. It prints each finished job. At the first failure it stops and prints the failed check and its reason. It also stops when the pull request has a conflict, because GitHub then starts no checks.

To merge finished pull requests into `develop`, run `node scripts/ci.ts land <number> ...` in the order you want. For each one it waits for the checks, merges with a merge commit, deletes the branch here and on GitHub, and updates the local `develop`. It leaves the branch of a fork alone, and it keeps a branch that has commits which were not merged. It stops at a failed check or a conflict and says what to fix. It refuses to merge into `main`.

Run a browser group locally with `node scripts/ci.ts smoke`, `layout`, `sites`, or `popup` after building. The [suite list](scripts/ci.ts) assigns each browser script to one group. `performance.js` remains a local diagnostic.

On `main`, CI skips duplicate extension checks only when it finds a successful pull request run for the same base commit, proposed revision, and resulting Git tree. If the build record has expired or the lookup fails, CI runs the selected checks. A release always runs all suites.

Changes to the website, its documents, or extension sources also lint and build the website. On a pull request, this build runs beside the tests. Only `main` can deploy. Before publishing, the [Website workflow](.github/workflows/pages.yml) checks whether a newer commit changed the website inputs.

## Open a pull request

For documentation changes, run `node scripts/test.js --quick`. If the change affects the website, also [build the website](website/README.md#run-it-locally). For extension changes, run `npm run typecheck`, `npm test`, and the relevant browser suites. If you changed a layout, also try the change on the live site: a conversation, a new chat, and an open side panel, with the site switch turned off and on.

- Keep each pull request to one change.
- Follow the existing four-space indentation and semicolon style.
- Write no comments in code. Put the reason in a name or a test. The quick checks list every comment they find.
- Add a selector only for a structure seen on the live site, and keep it in the adapter's `selectors` object. `tests/e2e/sites.js` breaks each one in the fixture.
- To set a width, override the CSS variable that the site already uses for its column, on the nearest width owner. The site's padding and breakpoints then keep working. Never change that variable on `:root` or `body`.
- Leave the site's attachments, menus, dialogs, previews, side panels, and floating composers alone. Write no width rule for a generic `form`, `section`, `table`, dialog, or overlay selector.
- Keep the loaded flag `widerCoreContentLoaded`, the takeover events, and the storage keys. Older Roomy versions in open tabs and on synced devices use them.
- Reuse the existing checks. Add a regression case when a reproduced bug needs one. Wording and documentation changes need no new tests.
- If you add a browser test, register it and its duration on macOS in `scripts/ci.ts`.
- To measure local pages in a browser test, load them with `withPages` from `tests/e2e/browser.js`. It runs all pages in one Chrome, and each page gets its own profile and window. A new Chrome for each page costs about three times the CPU time.
- If you add a public file that the patterns in `tests/repository-files.test.js` do not cover, add a pattern in the same pull request.

In the pull request, explain the change that users see, link its issue, and list the checks you ran. For a check on a live site, give the site, the browser, the OS, the extension version, and the steps. For a visible layout change, add images from before and after the change, with personal content removed.

Keep private conversations, account details, and tokens out of issues and commits. Keep diagnostic archives, experiments, and working notes in the `local/` folder, which Git ignores.

## Add a site

Change these files:

1. `src/shared/sites.ts`. Add an entry to `SITES` with `access: 'optional'` and `storage: 'default'`. Set `since` to the next minor version, such as 4.1.0, or to the next major version. `tests/sites.test.js` allows one new site in each minor release, and every site needs the `width` capability.
2. `src/content/sites/<id>.ts`, and `src/content/sites/<id>.css` if the adapter needs styles. Start from the reference adapter in `tests/e2e/fixtures/reference/adapter.js`. Export the `selectors` object and export the adapter as the default. The module must import in Node without a DOM. `src/content/runtime/adapter.ts` defines the surfaces and width strategies.
3. `manifest.json`. Add the match pattern to `optional_host_permissions`.
4. `tests/e2e/fixtures/<id>/`. Add `page.html`, a stripped copy of the live page, and `expected.json` with the expected measurements. It needs a `viewport`. The generic checks also need `cappedInset`, the width of the scroll area minus the width of the widest column, in pixels. Add `extra.js` for checks of your own, and give it a `brokenSetup` if the fixture builds its conversation in a script. In `expected.json`, list each selector whose loss can leave Roomy active under `optionalSelectors`, with the reason. Add the id to `siteParts` in `scripts/ci.ts`.
5. `tests/ui-model.test.js` and `tests/e2e/popup-sites.js`. Add the site to the expected states of every site. If the site has `reading`, add it to the list in `tests/e2e/reading-scroll.js`.
6. `website/src/popup/model.ts`. Add the site's id to the `SiteId` type and to `initialState`.
7. `README.md`, `README.zh-CN.md`, and `docs/i18n/README.zh-TW.md`. Add a row to the site table, and update the sentences that count or name the optional sites.
8. `docs/PRIVACY.md`. Name the site and list its match pattern in each language section.
9. `.github/ISSUE_TEMPLATE/bug-report.yml`. Add the site's name to the site options.
10. `CHANGELOG.md`, `docs/i18n/CHANGELOG.zh-CN.md`, and `docs/i18n/CHANGELOG.zh-TW.md`. Describe the site in the unreleased section.
11. `website/index.html`, `website/src/pages/copy.ts`, and `website/src/pages/help-copy.ts`. Add the site where the copy names every site.

Then run `node tests/e2e/sites.js <id>`, `npm run typecheck`, and `node scripts/test.js`. `npm run check:release` fails until steps 3 and 6 to 9 are done.

## Translations

The locale dictionaries are in `_locales/<locale>/messages.json`, and English (`_locales/en`) is the source. Keep the message keys and the placeholders the same as in English. Translate the meaning, not the code identifiers. Check the popup at its real size, and check the settings page. Use `{site}` or `{sites}` for site names in UI messages. `appName` names no site, and `appDesc` names at most five. Ask a native speaker to review your translation when you can. Say which translations a machine helped with and still need a review.

A new interface language needs these changes:

- a new `_locales/<locale>/messages.json`
- the locale in `UI_LANGUAGES` in `src/shared/settings.ts`
- the language and its name in `LANGUAGES` in `src/shared/settings.ts`
- the locale in `LOCALES` in `tests/locales.test.js` and `tests/e2e/popup-sites.js`
- the locale in the dictionaries and in the list of manual choices in `tests/e2e/popup-language.js`
- the language in `STORE_LANGS` and `readDemoLang` in `website/src/lib/route.ts`

Then [build the website](website/README.md#run-it-locally). The build stops and names each list in `website/src/` that still lacks the language.

After a build, `node tests/locales.test.js` checks the dictionaries and the manifest text. `node tests/e2e/popup-language.js dist <screenshot folder>` checks the language choice in the popup.
