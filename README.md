# Toolbox

Small, private file tools that run entirely in the browser. Nothing is uploaded.

Everything lives on one page (`index.html`); the buttons switch between views,
so the site works even where moving between pages is blocked.

| Part | Files |
| --- | --- |
| Page + all app screens | `index.html` |
| Theme | `assets/retro.css` (shared), `assets/home.css`, `assets/resize.css`, `assets/img2pdf.css` |
| Dashboard + view switching | `assets/home.js` |
| Photo Resizer | `assets/resize.js` |
| Image to PDF | `assets/img2pdf.js` (uses the PDF writer in `assets/kit.js`) |
| PDF to Image | `assets/pdf2img.js`, uses Mozilla pdf.js 4.10.38 (Apache-2.0), copied into `assets/vendor/pdfjs/` by the deploy build; falls back to jsDelivr if missing |
| Merge, Split, Compress, Sign PDF | `assets/apps/merge.js`, `split.js`, `compress.js`, `sign.js` (pdf-lib 1.17.1, MIT, + pdf.js) |
| Crop & Rotate, Watermark, Metadata Cleaner, Colour Picker | `assets/apps/crop.js`, `mark.js`, `meta.js`, `palette.js` (no libraries) |
| QR Maker | `assets/apps/qr.js` (qrcode-generator 1.4.4, MIT) |
| Image Metadata & Signal Cleaner | `assets/synthid.js`, `assets/synthid.css` (pixel changes cannot guarantee watermark removal) |
| Shared layout for these tools | `assets/tool.css`, `assets/apps.css`, helpers in `assets/kit.js` (`tvShell`, `tvDrop`, library loaders) |
| Shared helpers (zip, PDF, downloads) | `assets/kit.js` |
| Convert Anything | built from [p2r3/convert](https://github.com/p2r3/convert) into `convert/` at deploy time |

Direct links: `index.html#/resize`, `index.html#/img2pdf`, `index.html#/synthid`, `index.html#/anything`.
`resize/`, `img2pdf/`, and `synthid/` redirect to those for old links.

## Adding an app

1. Add a `<section id="view-yourapp" hidden>` to `index.html`.
2. Add `assets/yourapp.css` (wrap rules in `#view-yourapp { ... }`) and `assets/yourapp.js` (look elements up inside that section).
3. Add `'yourapp'` to `VIEWS` and an entry with `live:true` to `APPS` in `assets/home.js`.

## Deploy (Vercel)

1. Push this folder to a GitHub repo.
2. On vercel.com: **Add New → Project → Import** that repo. Leave every setting as it is
   (`vercel.json` already sets the build command `bash scripts/build.sh` and output folder `dist`).
3. Click **Deploy**. The first build takes roughly 5–15 minutes because it compiles the converter.
   Every push to `main` redeploys; other branches get their own preview link.

What the build does (`scripts/build.sh`):
- copies the apps into `dist/`
- downloads pdf.js 4.10.38, pdf-lib 1.17.1 and qrcode-generator 1.4.4 from npm into `dist/assets/vendor/`
- clones p2r3/convert, builds it with Bun, puts it in `dist/convert/`, adds `convert-shell/theme.css`
  and the Toolbox menu bar (`scripts/patch-convert.mjs`)
- if the converter build fails, the rest of the site still deploys and Convert shows its placeholder

`vercel.json` also sends the converter the headers it needs (shared memory + strict CSP, copied from
p2r3/convert's `src/securityHeaders.cjs`), only on `/convert/`.

Options (Vercel → Project → Settings → Environment Variables):
- `CONVERT_REF` = a branch or tag of p2r3/convert to build (default `master`)
- `SKIP_CONVERT` = `1` to deploy without the converter (fast builds while you work on other apps)

Run the same build locally (needs Node, Git, Bash): `bash scripts/build.sh`, then serve `dist/`.

The converter is GPL-2.0: its license ships at `/convert/LICENSE.txt`; keep the repo public.
`.github/workflows/deploy.yml` is an optional, manual-only GitHub Pages backup.
