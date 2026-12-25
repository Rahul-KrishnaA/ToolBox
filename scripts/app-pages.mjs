import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.argv[2] || 'dist');
const apps = [
  ['resize','Photo Resizer','Resize photos to exact KB or pixels. Batch processing and ZIP download.'],
  ['img2pdf','Image to PDF','Convert photos and scans into a PDF with page size and margin controls.'],
  ['anything','Convert Anything','Convert images, HEIC, PDF, audio, JSON, CSV, YAML, XML and Markdown locally.'],
  ['pdf2img','PDF to Image','Convert PDF pages to JPG or PNG and extract embedded images.'],
  ['merge','Merge PDF','Combine PDFs and images into one PDF with drag-and-drop ordering.'],
  ['split','Split PDF','Split PDF page ranges or extract selected pages.'],
  ['compress','Compress PDF','Compress PDF files and optionally target an exact file size.'],
  ['sign','Sign PDF','Draw, type or upload a signature and place it in a PDF.'],
  ['crop','Crop & Rotate','Crop, rotate, flip and straighten images.'],
  ['mark','Watermark','Add text or image watermarks to photos.'],
  ['meta','Metadata Cleaner','Remove GPS, camera and date metadata from images.'],
  ['qr','QR Maker','Create QR codes for links, Wi-Fi, contacts and UPI.'],
  ['palette','Colour Picker','Pick image pixels and inspect dominant colours.'],
  ['heic','HEIC to JPG','Convert HEIC and HEIF photos to JPG, PNG or WebP.'],
  ['synthid','Strip Metadata','Remove image metadata locally; image watermarks may remain.']
];

const indexPath = path.join(distDir,'index.html');
let index = fs.readFileSync(indexPath,'utf8');
const canonicalBase = 'https://toolboxxes.vercel.app';

for (const [id,name,description] of apps) {
  const dir = path.join(distDir,id);
  fs.mkdirSync(dir,{recursive:true});
  let page = index;
  page = page.replace(/(href|src|srcset)="assets\//g, '$1="/assets/');
  page = page.replace(/(href)="(favicon[^"]*|apple-touch-icon[^"]*)"/g, '$1="/$2"');
  page = page.replace(/<title>[^<]*<\/title>/, `<title>${name} · Toolbox</title>`);
  page = page.replace(/<meta name="description"\s+content="[^"]*">/, `<meta name="description" content="${description}">`);
  page = page.replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${name} · Toolbox">`);
  page = page.replace(/<meta property="og:description"\s+content="[^"]*">/, `<meta property="og:description" content="${description}">`);
  page = page.replace(/https:\/\/toolboxxes\.vercel\.app\/patch-hero-1200x630\.png/, `${canonicalBase}/patch-hero-1200x630.png?app=${id}`);
  page = page.replace(/<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${canonicalBase}/patch-hero-1200x630.png?app=${id}">`);
  page = page.replace(/<link rel="canonical"[^>]*>/, '');
  const jsonLd = JSON.stringify({ '@context':'https://schema.org','@type':'WebApplication','name':`${name} · Toolbox`,'description':description,'applicationCategory':'UtilitiesApplication','operatingSystem':'Any','offers':{'@type':'Offer','price':'0','priceCurrency':'USD'},'url':`${canonicalBase}/${id}`});
  page = page.replace('</head>', `  <link rel="canonical" href="${canonicalBase}/${id}">
  <script type="application/ld+json">${jsonLd}</script>
</head>`);
  fs.writeFileSync(path.join(dir,'index.html'),page);
}
