// Small enhancements for the original looping media and 350 ms page fades.
// The portfolio and navigation remain ordinary HTML when JavaScript is unavailable.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const videos = [...document.querySelectorAll('video[data-loop]')];
const manuallyPaused = new WeakSet();
const visible = new WeakSet();

function load(video) {
  if (video.dataset.src) {
    video.src = video.dataset.src;
    delete video.dataset.src;
  }
}

for (const video of videos) {
  video.muted = true;
  const button = document.querySelector(`[data-video-toggle="${video.id}"]`);
  if (!button) continue;
  button.hidden = false;
  video.controls = false;
  const update = () => {
    button.classList.toggle('is-playing', !video.paused);
    button.querySelector('.label > span').textContent = video.paused ? 'Play' : 'Pause';
    button.setAttribute('aria-label', `${video.paused ? 'Play' : 'Pause'} ${video.classList.contains('loop-preview') ? 'project preview' : 'project video'}`);
  };
  video.addEventListener('playing', () => {video.classList.add('is-ready');update();});
  video.addEventListener('pause', update);
  button.addEventListener('click', () => {
    if (video.paused) {
      manuallyPaused.delete(video);
      load(video);
      video.play().catch(() => {});
    } else {
      manuallyPaused.add(video);
      video.pause();
    }
  });
  update();
}

function updateMotion() {
  for (const video of videos) {
    if (reducedMotion.matches || !visible.has(video) || manuallyPaused.has(video)) video.pause();
    else {load(video);video.play().catch(() => {});}
  }
}

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) visible.add(entry.target);
    else visible.delete(entry.target);
  }
  updateMotion();
}, {threshold:0.05});
videos.forEach(video => observer.observe(video));
reducedMotion.addEventListener('change', updateMotion);

let leaving = false;
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute('download')) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.hash || url.pathname === location.pathname || reducedMotion.matches) return;
  event.preventDefault();
  if (leaving) return;
  leaving = true;
  document.querySelector('main').classList.add('is-leaving');
  window.setTimeout(() => location.assign(url.href), 350);
});
window.addEventListener('pageshow', () => {
  leaving = false;
  document.querySelector('main').classList.remove('is-leaving');
});
