#!/usr/bin/env bash
# Builds the whole Toolbox site into ./dist
#  - copies our own apps
#  - downloads the trusted libraries (pdf.js, pdf-lib, qrcode-generator) into assets/vendor
#  - builds the "Convert Anything" engine from p2r3/convert into /convert and re-skins it
# Used by Vercel (vercel.json) and can be run locally with: bash scripts/build.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/dist"
WORK="$ROOT/.build"
CONVERT_REF="${CONVERT_REF:-master}"   # branch or tag of p2r3/convert to build

rm -rf "$OUT" "$WORK"
mkdir -p "$OUT" "$WORK"

echo "==> Copying Toolbox apps"
for item in index.html 404.html privacy.html terms.html llms.txt 83751200b4fa41fda83a8542d00922f7.txt favicon.png favicon.svg favicon-32.png favicon-16.png apple-touch-icon.png patch-hero-1200x630.png robots.txt sitemap.xml assets resize img2pdf synthid convert; do
  cp -R "$ROOT/$item" "$OUT/"
done
echo 'window.TOOLBOX_BUILT=false;' > "$OUT/assets/build.js"

echo "==> Downloading libraries"
cd "$WORK"
npm pack pdfjs-dist@4.10.38 pdf-lib@1.17.1 qrcode-generator@1.4.4 heic2any@0.0.4 --silent > /dev/null
mkdir -p pdfjs pdflib qr heic
tar -xzf pdfjs-dist-4.10.38.tgz -C pdfjs
tar -xzf pdf-lib-1.17.1.tgz -C pdflib
tar -xzf qrcode-generator-1.4.4.tgz -C qr
tar -xzf heic2any-0.0.4.tgz -C heic
V="$OUT/assets/vendor"
mkdir -p "$V/pdfjs" "$V/pdf-lib" "$V/qrcode" "$V/heic2any"
cp pdfjs/package/build/pdf.min.mjs pdfjs/package/build/pdf.worker.min.mjs "$V/pdfjs/"
cp pdflib/package/dist/pdf-lib.min.js "$V/pdf-lib/"
cp qr/package/qrcode.js "$V/qrcode/"
cp heic/package/dist/heic2any.min.js "$V/heic2any/"
cp pdfjs/package/LICENSE "$V/pdfjs/LICENSE.txt" 2>/dev/null || true
cp pdflib/package/LICENSE.md "$V/pdf-lib/LICENSE.md" 2>/dev/null || true
cp qr/package/LICENSE "$V/qrcode/LICENSE.txt" 2>/dev/null || true
cp heic/package/LICENSE "$V/heic2any/LICENSE.txt" 2>/dev/null || true

if [ "${ENABLE_P2R3_CONVERT:-0}" != "1" ]; then
  echo "==> Using built-in Convert Anything (set ENABLE_P2R3_CONVERT=1 to build p2r3/convert instead)"
  node "$ROOT/scripts/hash-assets.mjs" "$OUT"
  node "$ROOT/scripts/app-pages.mjs" "$OUT"
  exit 0
fi

echo "==> Building Convert Anything from p2r3/convert ($CONVERT_REF)"
if ! command -v bun > /dev/null 2>&1; then
  echo "error: Bun is required when ENABLE_P2R3_CONVERT=1" >&2
  echo "Install Bun using the official installer, then rerun this build." >&2
  exit 1
fi

# If the converter fails to build, the rest of the site still deploys
# and the Convert button shows the placeholder page instead.
if git clone --depth 1 --branch "$CONVERT_REF" --recurse-submodules https://github.com/p2r3/convert.git "$WORK/convert" \
   && cd "$WORK/convert" \
   && HUSKY=0 bun install --frozen-lockfile \
   && bun run build; then
  bun run cache:build || echo "warning: format cache skipped; the converter's first load will just be slower"
  rm -rf "$OUT/convert"
  cp -R "$WORK/convert/dist" "$OUT/convert"
  cp "$WORK/convert/LICENSE" "$OUT/convert/LICENSE.txt"
  cp "$ROOT/convert-shell/theme.css" "$OUT/convert/toolbox-theme.css"
  node "$ROOT/scripts/patch-convert.mjs" "$OUT/convert/index.html" "$ROOT/convert-shell/bar.html"
  echo 'window.TOOLBOX_BUILT=true;' > "$OUT/assets/build.js"
  echo "==> Convert Anything built"
else
  echo "warning: Convert Anything failed to build; deploying the rest of the site without it"
fi

node "$ROOT/scripts/hash-assets.mjs" "$OUT"
node "$ROOT/scripts/app-pages.mjs" "$OUT"
