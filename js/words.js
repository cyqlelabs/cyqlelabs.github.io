// The page is written in English. In any other language, /lang/<code>.json maps each English text to its translation,
// and the script in the page's head has already picked the language and started the download.
const root = document.documentElement, table = await window.words;

/** The visitor's words for an English text, with its {gaps} filled. */
export const t = (text, fill = {}) => (table[text] ?? text).replace(/\{(\w+)\}/g, (_, gap) => fill[gap]);

const shown = ['alt', 'aria-label', 'data-why'];
const swap = (raw, set) => {
  const text = raw.trim().replace(/\s+/g, ' ');
  if (table[text]) set(raw.replace(raw.trim(), () => table[text]));
};
const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (texts.nextNode()) { const node = texts.currentNode; swap(node.data, to => { node.data = to; }); }
for (const name of shown) for (const e of document.querySelectorAll(`[${name}]`)) swap(e.getAttribute(name), to => e.setAttribute(name, to));
const about = document.querySelector('meta[name=description]');
swap(about.content, to => { about.content = to; });
swap(document.title, to => { document.title = to; });

// Each strip shows the screenshots that Google Play shows in this language, where the game has them.
for (const strip of document.querySelectorAll('[data-langs]')) {
  if (!strip.dataset.langs.split(' ').includes(root.lang)) continue;
  const local = path => path.replace(/([^/]+)$/, `${root.lang}/$1`);
  for (const a of strip.querySelectorAll('a')) { a.href = local(a.getAttribute('href')); a.firstChild.src = local(a.firstChild.getAttribute('src')); }
}

const picks = [...document.querySelectorAll('#tongues a')], mine = picks.find(a => a.lang === root.lang);
mine.setAttribute('aria-current', 'true');
document.querySelector('.tongue b').textContent = mine.textContent;
for (const a of picks) a.addEventListener('click', () => { try { localStorage.lang = a.lang; } catch { /* storage is off: the link still works */ } });

root.classList.remove('wait');
