# Roomy website

The product website for Roomy: a home page with a live demo, a help page, a gallery of the popup and settings page, and the store images. It is a static Vite + React site deployed to GitHub Pages by `.github/workflows/pages.yml`.

## Run it locally

Install dependencies in the repository root and in `website/`:

```sh
npm ci
cd website
npm ci
```

Then build once, because two inputs are generated and not committed:

```sh
npm run build
```

- `scripts/build-demo.ts` bundles Roomy's real content code into `public/demo/roomy-demo.js` and `.css`, so the demo chat runs the same code as the extension.
- `scripts/heading-font.ts` subsets LXGW WenKai to the characters the zh-CN headings use (`src/assets/wenkai/`, `src/styles/wenkai.css`), and LXGW WenKai TC to the characters the zh-TW headings use (`src/assets/wenkai-tc/`, `src/styles/wenkai-tc.css`). It also copies the font licences into `public/licenses/`.

After that, `npm run dev` starts the dev server and `npm run preview` serves `dist/`. Run `npm run demo` again after changing the extension's content code, and `npm run fonts` after changing a zh-CN or zh-TW heading.

## Routes

- `#/`: home with the demo
- `#/help`: help, which the extension's Help link opens
- `#/popup`, `#/popup/<state>`, `#/popup/settings`: the popup and settings page in every state
- `#/store/{small,marquee,shot,social}`: store and GitHub images

Add `?lang=en`, `?lang=zh-CN` or `?lang=zh-TW` to pick the language. `?theme=dark` applies on the gallery and store routes.
