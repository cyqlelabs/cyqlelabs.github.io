// Motion: off when the system asks for less. Clips play only while they are on screen.
const less = matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => less.matches;
export const seen = new Set();

export const sight = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) seen.add(target); else seen.delete(target);
    if (isIntersecting && target.dataset.poster) target.poster = target.dataset.poster;
    if (target.tagName === 'VIDEO') roll(target);
  }
}, { rootMargin: '80px' });

/** Plays a clip only while it is on screen, wanted and motion is on; its file loads at that moment. */
export function roll(video) {
  if (seen.has(video) && !still() && !video.dataset.idle) {
    if (!video.src && video.dataset.src) video.src = video.dataset.src;
    if (video.src) video.play().catch(() => {});
  } else video.pause();
}

less.addEventListener('change', () => document.querySelectorAll('video').forEach(roll));
