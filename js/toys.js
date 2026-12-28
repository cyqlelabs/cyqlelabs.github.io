// The two products, small enough to try on the page.
import { t } from './words.js?v=2';

const $ = (q, from = document) => from.querySelector(q);
const $$ = (q, from = document) => [...from.querySelectorAll(q)];

/** Cyqle: the agent is stuck at a login. The visitor takes the mouse, types the code and hands it back. */
export function startTakeover() {
  const cloud = $('.cloud'), status = $('#takeover [role=status]'), button = $('#takeover button');
  const steps = [
    ['The agent is stuck. The supplier portal wants a code.', 'Take over'],
    ['You have the mouse, and the code is in.', 'Hand it back'],
    ['The agent signed in and exported the orders.', 'Start again'],
  ];
  button.addEventListener('click', () => {
    const step = (Number(cloud.dataset.step) + 1) % steps.length;
    cloud.dataset.step = step;
    [status.textContent, button.textContent] = steps[step].map(text => t(text));
  });
}

/** Factor: the visitor asks, and the answer comes down the line word by word. */
export function startCall(still) {
  const bubble = $('.bubble'), asks = $$('.asks button');
  asks.forEach(ask => ask.addEventListener('click', () => {
    asks.forEach(b => b.setAttribute('aria-pressed', String(b === ask)));
    bubble.replaceChildren(...t(ask.dataset.says).split(' ').flatMap((word, i) => {
      const span = document.createElement('span');
      span.textContent = word;
      span.style.animationDelay = still() ? '0s' : `${0.25 + i * 0.07}s`;
      return [span, ' '];
    }));
    bubble.classList.remove('talks');
    void bubble.offsetWidth; // so that the same bubble can pop again
    bubble.classList.add('talks');
  }));
}
