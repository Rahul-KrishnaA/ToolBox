import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://pdfcompress.tech';
const distDir = path.resolve(process.argv[2] || 'dist');
const seoPath = new URL('./seo-copy.json', import.meta.url);
const seo = JSON.parse(fs.readFileSync(seoPath, 'utf8'));
const baseUrl = SITE.replace(/\/$/, '');
const oldBase = (seo.baseUrl || '').replace(/\/$/, '');
const indexPath = path.join(distDir, 'index.html');
const indexHtml = fs.readFileSync(indexPath, 'utf8');

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// Extract a top-level <main id="view-..."> or <section id="view-..."> block
function extractViewSection(html, viewId) {
  const re = new RegExp(`<(main|section)\\s+id="view-${viewId}"[^>]*>`, 'i');
  const m = re.exec(html);
  if (!m) return '';
  const tag = m[1].toLowerCase();
  const start = m.index;
  const openRe = new RegExp(`<${tag}(\\s|>)`, 'gi');
  const closeRe = new RegExp(`</${tag}>`, 'gi');
  let depth = 0;
  let pos = start;
  while (pos < html.length) {
    openRe.lastIndex = pos;
    closeRe.lastIndex = pos;
    const o = openRe.exec(html);
    const c = closeRe.exec(html);
    if (!c) break;
    if (o && o.index < c.index) {
      depth++;
      pos = o.index + o[0].length;
    } else {
      depth--;
      pos = c.index + c[0].length;
      if (depth === 0) return html.slice(start, pos);
    }
  }
  return '';
}

const bodyStart = indexHtml.indexOf('<!-- ===================== HOME ===================== -->');
const toastStart = indexHtml.indexOf('<div class="toast" id="toast"></div>');
if (bodyStart < 0 || toastStart < 0) {
  throw new Error('Could not locate view region in dist/index.html');
}

const headPrefix = indexHtml
  .slice(0, bodyStart)
  .replace(/(href|src|srcset)="assets\//g, '$1="/assets/')
  .replace(/(href)="(favicon[^"]*|apple-touch-icon[^"]*)"/g, '$1="/$2"')
  .replace(/(src)="(favicon[^"]*)"/g, '$1="/$2"');

const bodySuffix = indexHtml
  .slice(toastStart)
  .replace(/(href|src|srcset)="assets\//g, '$1="/assets/');

function withMeta(prefix, { title, description, canonical, jsonld, noindex }) {
  let out = prefix;
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  out = out.replace(/<meta name="description"[\s\S]*?>/, `<meta name="description" content="${esc(description)}">`);
  out = out.replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}">`);
  out = out.replace(/<meta property="og:description"[\s\S]*?>/, `<meta property="og:description" content="${esc(description)}">`);
  out = out.replace(/<meta property="og:url"[^>]*>/g, '');
  out = out.replace(/<meta property="og:image"[^>]*>/g, '');
  out = out.replace(/<meta name="twitter:image"[^>]*>/g, '');
  out = out.replace(/<link rel="canonical"[^>]*>/g, '');
  const ogImage = `${SITE}/patch-hero-1200x630.png`;
  const extras = [
    `  <link rel="canonical" href="${esc(canonical)}">`,
    `  <meta property="og:url" content="${esc(canonical)}">`,
    `  <meta property="og:image" content="${esc(ogImage)}">`,
    `  <meta name="twitter:image" content="${esc(ogImage)}">`,
  ];
  if (noindex) extras.push('  <meta name="robots" content="noindex, follow">');
  for (const block of (jsonld || [])) {
    const raw = JSON.stringify(block);
    const rewritten = oldBase ? raw.replaceAll(oldBase, SITE) : raw;
    extras.push(`  <script type="application/ld+json">${rewritten}</script>`);
  }
  out = out.replace('</head>', `${extras.join('\n')}\n</head>`);
  return out;
}

const liveTools = seo.tools.filter((t) => t.status === 'live');

// Update dist/index.html canonical + og tags to use SITE
const updatedHome = withMeta(indexHtml, {
  title: 'Toolbox · Every little app in one place',
  description: 'Free, private browser tools to resize photos to exact KB, convert HEIC and PDFs, merge, split, sign, crop, and make QR codes. Zero uploads.',
  canonical: `${SITE}/`,
  jsonld: [{
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Toolbox',
    url: `${SITE}/`,
  }],
  noindex: false,
});
fs.writeFileSync(indexPath, updatedHome, 'utf8');

// 1. Prerender each tool at dist/<slug>.html (served cleanly at /<slug> with cleanUrls: true)
for (const tool of seo.tools) {
  const slug = tool.url.replace(/^\//, '');

  let viewHtml = extractViewSection(indexHtml, tool.id);
  viewHtml = viewHtml.replace(/\shidden(?=\s|>)/, '');
  viewHtml = viewHtml.replace(/<h2 class="tool-title">([\s\S]*?)<\/h2>/, '<h1>$1</h1>');

  const related = seo.tools
    .filter((t) => t.id !== tool.id && t.status === 'live')
    .slice(0, 6);

  const seoSection = `
<article class="seo-copy">
  <div class="win">
    <h2>${esc(tool.h1)}</h2>
    <p>${esc(tool.intro)}</p>
    <h2>How to use ${esc(tool.name)}</h2>
    <ol>${(tool.howto || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <h2>Limits &amp; notes</h2>
    <ul>${(tool.limits || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
    <h2>Frequently asked questions</h2>
    ${(tool.faqs || []).map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n    ')}
    <h2>More tools</h2>
    <div class="seo-links">
      <a href="/tools">All tools ↗</a>
      ${related.map((r) => `<a href="${esc(r.url)}">${esc(r.name)} ↗</a>`).join('\n      ')}
    </div>
  </div>
</article>`;

  const noindex = tool.status !== 'live';
  const head = withMeta(headPrefix, {
    title: `${tool.title} · Toolbox`,
    description: tool.description,
    canonical: `${SITE}${tool.url}`,
    jsonld: tool.jsonld,
    noindex,
  });

  const boot = `<script>window.TOOLBOX_INITIAL_VIEW=${JSON.stringify(tool.id)};</script>\n`;
  fs.writeFileSync(path.join(distDir, `${slug}.html`), `${head}${viewHtml}\n${seoSection}\n${boot}${bodySuffix}`, 'utf8');
}

// 2. Generate dist/tools.html index page (served cleanly at /tools)
const toolsTitle = 'All Tools · Toolbox';
const toolsDesc = 'Browse every free, private browser tool in Toolbox: PDF tools, image resizers, HEIC converter, metadata cleaner, QR maker and more.';
const toolsHead = withMeta(headPrefix, {
  title: toolsTitle,
  description: toolsDesc,
  canonical: `${SITE}/tools`,
  jsonld: [{
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Toolbox — All Tools',
    url: `${SITE}/tools`,
    description: toolsDesc,
  }],
  noindex: false,
});
const toolsBody = `
<main class="wrap">
  <section class="win" style="padding:28px 32px;background:#fff">
    <h1 style="font-family:var(--sys);font-weight:800;font-size:clamp(34px,5vw,56px);line-height:.98;margin:0">All Tools</h1>
    <p style="font-size:15.5px;max-width:640px;margin:10px 0 0">Every tool runs locally in your browser with zero uploads. Pick a tool below to open it directly.</p>
  </section>
  <div class="tools-grid">
    ${liveTools.map((t) => `<a class="tools-card" href="${esc(t.url)}"><b>${esc(t.name)}</b><span>${esc(t.description)}</span><small>${esc(t.url)} ↗</small></a>`).join('\n    ')}
  </div>
</main>`;
fs.writeFileSync(path.join(distDir, 'tools.html'), `${toolsHead}${toolsBody}\n${bodySuffix}`, 'utf8');

// 3. Generate sitemap.xml containing /, /tools, /privacy, /terms, and only live keyword URLs
const urls = ['/', '/tools', '/privacy', '/terms', ...liveTools.map((t) => t.url)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(baseUrl + u)}</loc><changefreq>weekly</changefreq><priority>${u === '/' ? '1.0' : u === '/tools' ? '0.9' : '0.8'}</priority></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap, 'utf8');

console.log(`Generated ${seo.tools.length} tool pages, /tools index, and sitemap.xml (${urls.length} URLs)`);
