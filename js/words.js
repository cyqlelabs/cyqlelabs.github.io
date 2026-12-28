// The words that scripts show. A translated page carries its own in #words, as English text and translation.
const table = JSON.parse(document.querySelector('#words')?.textContent ?? '{}');

/** The visitor's words for an English text, with its {gaps} filled. */
export const t = (text, fill = {}) => (table[text] ?? text).replace(/\{(\w+)\}/g, (_, gap) => fill[gap]);

for (const a of document.querySelectorAll('#tongues a')) a.addEventListener('click', () => { try { localStorage.lang = a.lang; } catch { /* storage is off: the link still works */ } });
