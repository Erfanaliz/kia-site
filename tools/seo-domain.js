/* Run once the domain is chosen:   node tools/seo-domain.js https://your-domain.ir
   - writes sitemap.xml with every indexable page
   - adds <link rel="canonical"> and an absolute og:url / og:image to each page
   - makes the structured-data image and logo links absolute
   - adds the Sitemap line to robots.txt
   Safe to run again with the same or a new domain. */
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const dom = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https:\/\/[^/\s]+\.[^/\s]+$/.test(dom)) { console.error('usage: node tools/seo-domain.js https://your-domain.ir'); process.exit(1); }
const today = new Date().toISOString().slice(0, 10);
const pages = fs.readdirSync(root).filter(f => f.endsWith('.html'));
const urls = [];
for (const f of pages) {
  let s = fs.readFileSync(path.join(root, f), 'utf8');
  const noindex = /name="robots" content="noindex/.test(s);
  const url = dom + '/' + (f === 'index.html' ? '' : f);
  s = s.replace(/\n<link rel="canonical"[^>]*>/g, '').replace(/\n<meta property="og:url"[^>]*>/g, '');
  if (!noindex) {
    s = s.replace('</title>', `</title>\n<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">`);
    urls.push([url, f === 'index.html' ? '1.0' : /^product-/.test(f) ? '0.9' : /^article-/.test(f) ? '0.7' : '0.8']);
  }
  s = s.replace(/(<meta property="og:image" content=")(?:https?:\/\/[^/"]+\/)?([^"]+)"/, `$1${dom}/$2"`);
  s = s.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (m, j) => {
    const fix = v => typeof v === 'string' && /^(img|video)\//.test(v) ? dom + '/' + v : v;
    const walk = o => { if (Array.isArray(o)) return o.map(walk); if (o && typeof o === 'object') { for (const k in o) o[k] = walk(o[k]); return o; } return fix(o); };
    const d = walk(JSON.parse(j)); if (d['@graph']) d['@graph'].forEach(n => { if (n['@type'] === 'Organization') n.url = dom + '/'; });
    return `<script type="application/ld+json">${JSON.stringify(d)}</script>`; });
  fs.writeFileSync(path.join(root, f), s);
}
fs.writeFileSync(path.join(root, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map(([u, p]) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod><priority>${p}</priority></url>`).join('\n') + '\n</urlset>\n');
let rb = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8').replace(/\n?Sitemap:.*\n?/g, '\n').trimEnd();
fs.writeFileSync(path.join(root, 'robots.txt'), rb + `\nSitemap: ${dom}/sitemap.xml\n`);
console.log(`sitemap.xml: ${urls.length} pages; canonical + og:url on each; robots.txt updated for ${dom}`);
