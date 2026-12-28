// Writes the translated pages and the sitemap from the two English pages and the word lists in /lang.
// Run it after changing any of them: node _build/pages.mjs
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const SITE = 'https://labs.cyqle.in';
const LOCALES = { en: 'en_US', es: 'es_ES', pt: 'pt_BR', fr: 'fr_FR', de: 'de_DE', it: 'it_IT', id: 'id_ID' };
const PAGES = [{ path: '/', words: 'lang/welcome' }, { path: '/games/', words: 'lang' }];
const POLICIES = ['/veritas-dispatch/privacy/', '/lantern-isles/privacy/', '/prismfall/privacy/'];
const WORDED = / (alt|aria-label|content|data-why|data-says|data-project|data-feedback)="([^"]*)"/g;
const scripts = readdirSync('js').map(file => readFileSync(`js/${file}`, 'utf8')).join('\n');

const escaped = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** One English page in another language. */
function translate(english, path, lang, table) {
  const used = new Set(), missing = new Set();
  const say = text => {
    if (table[text]) { used.add(text); return escaped(table[text]); }
    if (/\p{L}{2}/u.test(text)) missing.add(text);
    return text;
  };
  let strip = false; // inside a strip of screenshots that the game has in this language

  function tag(html) {
    let out = html.replace(WORDED, (all, name, text) => table[text] || text.includes(' ') ? ` ${name}="${say(text)}"` : all);
    if (/ data-langs="/.test(html)) strip = html.match(/ data-langs="([^"]*)"/)[1].split(' ').includes(lang);
    if (html === '</ul>') strip = false;
    if (strip) out = out.replace(/ (href|src)="(\/assets\/[^"]*\/)([^"/]+)"/, ` $1="$2${lang}/$3"`);
    if (/ hreflang="/.test(html)) {
      out = out.replace(' aria-current="true"', '');
      return html.startsWith('<a ') && html.includes(` lang="${lang}"`) ? out.replace('>', ' aria-current="true">') : out;
    }
    if (/"(canonical|og:url)"/.test(html)) return out.replace(`${SITE}/`, `${SITE}/${lang}/`);
    if (html.includes('"og:image"')) return out.replace('.jpg"', `-${lang}.jpg"`);
    if (html.includes('"og:locale"')) return out.replace(LOCALES.en, LOCALES[lang]);
    if (html.includes('"og:locale:alternate"')) return out.replace(LOCALES[lang], LOCALES.en);
    return out.replace(/ href="\/((?:games\/)?(?:#[^"]*)?)"/, ` href="/${lang}/$1"`);
  }

  function script(html) {
    if (html.startsWith('<script data-english>')) return '';
    if (!html.includes('ld+json')) return html;
    return html.replace(/"description": "([^"]*)"/, (_, text) => `"description": ${JSON.stringify(table[text])}`);
  }

  const body = english.match(/<!--[^]*?-->|<script[^]*?<\/script>|<[^>]+>|[^<]+/g).map(part => {
    if (part.startsWith('<!--')) return part;
    if (part.startsWith('<script')) return script(part);
    if (part.startsWith('<')) return tag(part);
    const text = part.trim();
    return text ? part.replace(text, () => say(text.replace(/\s+/g, ' '))) : part;
  }).join('');
  const own = english.match(new RegExp(`<a [^>]*hreflang="${lang}"[^>]*>([^<]+)`))[1];
  const spoken = Object.fromEntries(Object.entries(table).filter(([text]) => scripts.includes(text)));
  const idle = Object.keys(table).filter(text => !used.has(text) && !spoken[text]);
  console.log(`/${lang}${path}`, 'in English:', [...missing].join(' | ') || 'nothing', idle.length ? `; not used: ${idle.join(' | ')}` : '');
  return body
    .replace('<!doctype html>', `<!doctype html>\n<!-- Written by _build/pages.mjs from ${path}index.html and /lang. Change those instead. -->`)
    .replace('<html lang="en">', `<html lang="${lang}">`)
    .replace('<b>English</b>', `<b>${own}</b>`)
    .replace('</body>', `<script type="application/json" id="words">${JSON.stringify(spoken).replaceAll('<', '\\u003c')}</script>\n</body>`);
}

const urls = [];
for (const { path, words } of PAGES) {
  const english = readFileSync(`.${path}index.html`, 'utf8');
  urls.push(path);
  for (const lang of Object.keys(LOCALES).slice(1)) {
    mkdirSync(`${lang}${path}`, { recursive: true });
    writeFileSync(`${lang}${path}index.html`, translate(english, path, lang, JSON.parse(readFileSync(`${words}/${lang}.json`, 'utf8'))));
    urls.push(`/${lang}${path}`);
  }
}
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...urls, ...POLICIES].map(url => `  <url><loc>${SITE}${url}</loc></url>`).join('\n')}
</urlset>
`);
