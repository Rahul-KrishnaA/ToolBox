import fs from 'node:fs';
import path from 'node:path';

const HOST = 'pdfcompress.tech';
const KEY = '83751200b4fa41fda83a8542d00922f7';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const sitemapPath = path.resolve(process.argv[2] || 'sitemap.xml');
const sitemap = fs.readFileSync(sitemapPath, 'utf8');
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

if (!urlList.length) {
  console.error('No URLs found in', sitemapPath);
  process.exit(1);
}

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: KEY_LOCATION,
  urlList,
};

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

console.log(`IndexNow status: ${res.status} ${res.statusText} (${urlList.length} URLs submitted)`);
if (!res.ok) {
  console.error(await res.text());
  process.exit(1);
}
