// Inject the Toolbox theme + menu bar into the built converter's index.html.
// Usage: node scripts/patch-convert.mjs <convert/index.html> <convert-shell/bar.html>
import { readFileSync, writeFileSync } from "node:fs";

const [page, barFile] = process.argv.slice(2);
let html = readFileSync(page, "utf8");
const bar = readFileSync(barFile, "utf8");

// theme last, so it wins over the converter's own styles
html = html.replace("</head>", '<link rel="stylesheet" href="toolbox-theme.css">\n</head>');
html = html.replace(/(<body[^>]*>)/, (m) => m + "\n" + bar);
html = html.replace(/<title>[\s\S]*?<\/title>/, "<title>Convert Anything · Toolbox</title>");
html = html.replace(/<meta name="theme-color"[^>]*>/, '<meta name="theme-color" content="#e4e4e4">');

writeFileSync(page, html);
console.log("patched", page);
