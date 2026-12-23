import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.argv[2] || 'dist');
const assetsDir = path.join(distDir, 'assets');

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'vendor') continue;
      out.push(...walk(full));
    } else if (/\.(css|js)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function hashFile(filePath) {
  const buf = fs.readFileSync(filePath);
  return createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

function hashAndRename(filePath) {
  const rel = path.relative(distDir, filePath).replace(/\\/g, '/');
  const ext = path.extname(filePath);
  const base = filePath.slice(0, -ext.length);
  const h = hashFile(filePath);
  const nextPath = `${base}.${h}${ext}`;
  const nextRel = path.relative(distDir, nextPath).replace(/\\/g, '/');
  fs.renameSync(filePath, nextPath);
  return [rel, nextRel];
}

// 1. Hash all CSS/JS except assets/build.js first
const buildJsPath = path.join(assetsDir, 'build.js');
const manifest = {};
for (const file of walk(assetsDir)) {
  if (path.resolve(file) === path.resolve(buildJsPath)) continue;
  const [from, to] = hashAndRename(file);
  manifest[from] = to;
}

// 2. Append manifest to build.js, then hash build.js itself
if (fs.existsSync(buildJsPath)) {
  const prev = fs.readFileSync(buildJsPath, 'utf8').trim();
  const next = `${prev}\nwindow.TOOLBOX_ASSETS=${JSON.stringify(manifest)};\n`;
  fs.writeFileSync(buildJsPath, next, 'utf8');
  const [from, to] = hashAndRename(buildJsPath);
  manifest[from] = to;
}

// 3. Rewrite asset references in HTML files at dist root
for (const name of ['index.html', '404.html']) {
  const htmlPath = path.join(distDir, name);
  if (!fs.existsSync(htmlPath)) continue;
  let html = fs.readFileSync(htmlPath, 'utf8');
  for (const [from, to] of Object.entries(manifest)) {
    html = html.replaceAll(`"${from}"`, `"${to}"`);
    html = html.replaceAll(`"/${from}"`, `"/${to}"`);
  }
  fs.writeFileSync(htmlPath, html, 'utf8');
}

console.log(`Hashed ${Object.keys(manifest).length} assets`);
