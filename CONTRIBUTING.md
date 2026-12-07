# Contributing to Roomy (formerly Wider Gemini)

Bug reports, translations, and focused fixes are welcome. Start with a reproducible problem or a small improvement to an existing feature. For a larger feature, open an issue describing the user task before implementing it.

## Run the extension

1. Install Node.js 24 and clone this repository.
2. Run `npm ci`, then `npm run build`. The build writes the extension to `dist/`.
3. Open `chrome://extensions/` in Chrome and turn on **Developer mode**.
4. Choose **Load unpacked** and select the `dist` folder.
5. Open [Gemini](https://gemini.google.com/), [ChatGPT](https://chatgpt.com/), [Claude](https://claude.ai/), [DeepSeek](https://chat.deepseek.com/), [Grok](https://grok.com/), [Google AI Mode](https://www.google.com/) or [Gemini Notebook](https://notebook.google.com/). After you change a source file, run `npm run build` again, or keep `npm run dev` running, then reload the extension. For an upgrade check, try the already-open page first, then open a fresh tab and repeat the action.

The source is TypeScript and JavaScript, bundled by esbuild through `scripts/build.ts`. npm installs only build and type-check tools. The extension makes no requests to remote servers. Keep configuration in the extension and fetch only bundled resources, such as locale dictionaries.

Source files live under `src/`. `background.ts` handles startup injection and optional-site registration. `shared/` holds the site registry (`sites.ts`) and settings normalization (`settings.ts`). `content/` holds the shared runtime (`runtime/` and `core/`), the site adapters (`sites/`), the Timeline (`message-navigation.js`) and the standalone Gemini and ChatGPT scripts. `popup/` holds the popup. `manifest.json`, `_locales/` and `icons/` stay at the repository root. The build bundles one script and one style sheet for each site into `dist/content/`, and copies the manifest, locales and icons. Load `dist/`, not the repository root. The release ZIP packages `dist/`.

To add a website, register it in `src/shared/sites.ts`, write an adapter in `src/content/sites/`, add its fixture under `tests/e2e/fixtures/<id>/`, add its host to `optional_host_permissions` in `manifest.json`, and update the public docs. See [Core runtime and site adapters](docs/engineering.md#core-runtime-and-site-adapters).

## Run the existing checks

Use Node.js 24 for internal checks. Browser checks also need Chrome. They read the built files in `dist/`, so build first.

```sh
node scripts/test.js --skip-packaging
node tests/e2e/message-width.js
node tests/e2e/sites.js
```

The first command builds `dist/` and runs the unit checks without ZIP packaging. The second runs synthetic Gemini layout scenarios in a real headless Chrome window; the third checks each core-runtime site against its fixture, then breaks each of the adapter's named selectors in that fixture and expects the native layout. Set `WG_CHROME` to your Chrome executable when it is not installed at the default Windows path.

When you need release validation, `node scripts/test.js` runs the full suite, including the packaging tests. CI runs the full suite.

```powershell
$env:WG_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node tests/e2e/message-width.js
```

```sh
WG_CHROME="/path/to/chrome" node tests/e2e/message-width.js
```

To run the popup checks on the built extension, use these commands.

```sh
node tests/e2e/package-load.js dist
node tests/e2e/popup-language.js dist local/popup-language-check
node tests/e2e/popup-sites.js dist local/popup-sites-check
```

All three use isolated browser profiles. CI runs all three, plus `runtime-lifecycle.js`, on the built `dist/` for every push to main and every pull request. The Release workflow runs `package-load.js` again on the extracted ZIP. The language and site-list checks save diagnostic screenshots under `local/`.

For layout changes, also try the affected flow on the affected live website. Record the site, browser, OS, extension version, and steps in the PR. The existing Gemini fixtures do not establish ChatGPT compatibility, compatibility with every live site rollout, or macOS acceptance. See [engineering and compatibility notes](docs/engineering.md) for the supported boundaries and manual scenarios.

## Keep a change focused

- Follow the existing four-space JavaScript indentation and semicolon style.
- Follow the [layout boundaries](docs/engineering.md#layout-boundaries) when changing width or reading controls. Keep the existing `wider-*`, `data-wg*` and `widerGemini*` identifiers so older scripts in open tabs still recognize them.
- Reuse the existing checks. Add a regression case when a reproduced behavior needs one; routine wording and documentation changes do not need new tests.
- In a PR, explain the user-visible change, link its issue when applicable, and report which existing checks and manual flows you ran. Include before/after images for visible layout changes, with personal content removed.

Keep private conversations, account details and tokens out of issues and commits. Save diagnostic archives, experiments, metrics and other working notes in the ignored `local/` folder.

For a new standalone browser test, add `!tests/e2e/<name>.js` to the root `.gitignore`. The repository file check already allows `tests/`.

If a new public file falls outside the paths allowed by `tests/repository-files.test.js`, update that check in the same PR.

## Translations

Locale dictionaries live in `_locales/<locale>/messages.json`. Use the English keys as the source. Keep message keys and placeholders consistent, translate the meaning rather than the code identifiers, and check the popup at its actual size and the settings page. New UI languages also need the language selector and language normalization updated. Include a native-speaker review when available, and identify machine-assisted translations that still need review.

The [Korean](./_locales/ko/messages.json), [Japanese](./_locales/ja/messages.json), and [Spanish](./_locales/es/messages.json) dictionaries are machine-assisted internal drafts awaiting native-speaker review. Review natural phrasing, technical terms, and fit at the popup's actual size before treating them as release-ready. They do not include localized store materials or additional READMEs in this iteration.

Use `{site}` or `{sites}` for website names in UI messages. Link to the full site list in the store listing. Run `node tests/locales.test.js` to check the dictionaries and manifest text. Use `node tests/e2e/popup-language.js dist local/popup-language-check` to check language switching and browser-language matching in the popup.

## Releases

Maintainers run `npm run release -- <version>`, run the checks, and tag a release, as [Releasing](docs/engineering.md#releasing) describes. CI runs `npm run check:release` and the same tests before building the release ZIP. `scripts/package.ts` validates the version and release notes, builds `dist/` and packages it. The Release workflow then loads that exact ZIP in Chrome on Windows and attaches it to the GitHub Release. To rehearse a release without publishing, run the Release workflow manually from the Actions tab; it stops after the Chrome check. Dependabot opens one pull request a month for each group with updates: the workflow actions, the root npm packages, and the website's npm packages. Ordinary contributions should leave version bumps and release tags to the maintainer.
