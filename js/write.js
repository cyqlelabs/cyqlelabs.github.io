// The contact form: the ring beside it fills as the form does, turns while the message is on its way, and closes when it arrived.
import { MAIL, send } from './post.js?v=2';
import { t } from './words.js?v=2';

const $ = (q, from = document) => from.querySelector(q);
const wait = ms => new Promise(done => setTimeout(done, ms));

export function startWrite(still) {
  const section = $('#contact'), form = $('#write'), ask = $('.ask', form), sent = $('.sent', form);
  const button = $('[type=submit]', form), status = $('#write-status'), note = $('#text-note');
  const idle = button.textContent, parts = ['topic', 'text', 'name', 'email'];
  let busy = false;
  button.disabled = false;

  function fill() {
    const good = parts.filter(name => form[name].value.trim() && (form[name].validity?.valid ?? true)).length;
    section.style.setProperty('--filled', good / parts.length);
  }
  form.addEventListener('input', fill);
  form.addEventListener('change', e => { if (e.target.name === 'topic') note.textContent = t(note.dataset[form.topic.value]); });

  function setBusy(on) {
    busy = on;
    section.classList.toggle('sending', on);
    button.setAttribute('aria-disabled', on);
    button.textContent = on ? t('Sending…') : idle;
  }

  function show(side) {
    ask.hidden = side !== ask;
    sent.hidden = side !== sent;
    section.classList.toggle('arrived', side === sent);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const { topic, text, name, email, website } = Object.fromEntries(new FormData(form));
    status.textContent = '';
    setBusy(true);
    try {
      await Promise.all([send({ kind: 'message', topic, text, name, email, website, lang: document.documentElement.lang }), wait(still() ? 0 : 900)]);
      $('.told', sent).textContent = t('Thank you, {name}. We will write to {email}.', { name: name.trim(), email: email.trim() });
      show(sent);
      section.scrollIntoView();
      $('h3', sent).focus({ preventScroll: true });
    } catch (error) {
      console.warn('The message was not sent:', error);
      status.textContent = t('Your message was not sent. Check your connection and try again, or write to {mail}.', { mail: MAIL });
    } finally {
      setBusy(false);
    }
  });

  $('.again', sent).addEventListener('click', () => {
    form.text.value = '';
    fill(); show(ask);
    form.text.focus();
  });
  fill();
}
