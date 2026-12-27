// Becoming a tester: the form sends the request itself, and the page shows that it arrived.
import { burst, light } from './sparks.js';
import { t } from './words.js';

const $ = (q, from = document) => from.querySelector(q);
const $$ = (q, from = document) => [...from.querySelectorAll(q)];
const SERVICE = 'https://script.google.com/macros/s/AKfycbxUSCLKivOgODWU9QF1TipIuA8LYrTDIX6R3gpnz5p8I9TfW6zu-wlJV901y3AfbVDs/exec', MAIL = 'cyqlelabs@gmail.com';
const root = document.documentElement;
const wait = ms => new Promise(done => setTimeout(done, ms));

/** Adds a request to the Google Sheet of testers. Rejects unless the sheet says that it has it. */
async function send(request) {
  // A string body goes out as plain text. A JSON content type would make the browser ask first, which Apps Script cannot answer.
  const answer = await fetch(SERVICE, { method: 'POST', body: JSON.stringify(request), signal: AbortSignal.timeout(25000) });
  const { ok, error } = await answer.json();
  if (!ok) throw new Error(error);
}

/** Turns a card over, and changes its content while its edge faces the visitor. */
async function turn(card, change) {
  const half = (from, to, easing) => card.animate(
    [from, to].map(deg => ({ transform: `perspective(1400px) rotateY(${deg}deg)` })), { duration: 240, easing, fill: 'forwards' });
  const away = half(0, 90, 'ease-in');
  await away.finished;
  change();
  const back = half(-90, 0, 'cubic-bezier(.16, 1, .3, 1)');
  await back.finished;
  away.cancel(); back.cancel();
}

export function startJoin(still) {
  const section = $('#testers'), form = $('#join'), card = $('.card', form), ask = $('.ask', card), pass = $('.pass', card);
  const lamplighter = $('.lamplighter', form), button = $('[type=submit]', form), status = $('#join-status'), boxes = $$('[data-game]', form);
  const idle = button.textContent;
  let busy = false;
  button.disabled = false;

  function setBusy(on) {
    busy = on;
    form.classList.toggle('sending', on);
    button.setAttribute('aria-disabled', on);
    button.textContent = on ? t('Sending…') : idle;
  }

  function show(side) {
    ask.hidden = side !== ask;
    pass.hidden = side !== pass;
    section.classList.toggle('lit', side === pass);
  }

  async function swap(change) {
    if (still()) change(); else await turn(card, change);
  }

  async function celebrate(account, games) {
    $$('[data-pass]', pass).forEach(icon => { icon.hidden = !games.includes(icon.dataset.pass); });
    $('.told', pass).textContent = t('We will write to {account} when you are on the list.', { account });
    $('time', pass).textContent = new Intl.DateTimeFormat(root.lang, { day: 'numeric', month: 'short', year: 'numeric' }).format();
    await swap(() => {
      show(pass);
      lamplighter.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
      const flame = light(section, lamplighter);
      if (!still()) burst(section, flame, games);
    });
    $('h3', pass).focus({ preventScroll: true });
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const games = boxes.filter(b => b.checked).map(b => b.dataset.game), account = form.account.value.trim();
    if (!games.length) {
      status.textContent = t('Choose at least one game.');
      boxes[0].focus();
      return;
    }
    status.textContent = '';
    setBusy(true);
    try {
      await Promise.all([send({ account, games, lang: root.lang }), wait(still() ? 0 : 900)]);
      await celebrate(account, games);
    } catch (error) {
      console.warn('The tester request was not sent:', error);
      status.textContent = t('Your request was not sent. Check your connection and try again, or write to {mail}.', { mail: MAIL });
    } finally {
      setBusy(false);
    }
  });

  $('.again', pass).addEventListener('click', async () => {
    form.account.value = '';
    await swap(() => show(ask));
    form.account.focus();
  });

  $$('[data-join]').forEach(a => a.addEventListener('click', () => {
    if (!pass.hidden) show(ask);
    boxes.forEach(b => { b.checked = b.dataset.game === a.dataset.join; });
  }));
}
