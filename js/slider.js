// Photo sliders in the specimen cards: swipe, arrows or dots.
export function initSliders() {
  for (const media of document.querySelectorAll('.spec-media')) setup(media);
}

function setup(media) {
  const track = media.querySelector('.spec-track');
  let slides = [...track.children];
  let ui = null;

  const at = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  const go = (i) => {
    i = (i + slides.length) % slides.length;
    track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  function build() {
    if (ui) ui.remove();
    ui = null;
    media.dataset.n = slides.length;
    if (!slides.length) { media.hidden = true; return; }
    if (slides.length < 2) return;
    ui = document.createElement('div');
    ui.className = 'spec-ui';
    const prev = button('spec-prev', 'Предыдущее фото', () => go(at() - 1));
    const next = button('spec-next', 'Следующее фото', () => go(at() + 1));
    const dots = document.createElement('div');
    dots.className = 'spec-dots';
    slides.forEach((_, i) => dots.append(button('', `Фото ${i + 1} из ${slides.length}`, () => go(i))));
    ui.append(prev, next, dots);
    media.append(ui);
    mark();
  }
  function mark() {
    if (!ui) return;
    const i = at();
    ui.querySelectorAll('.spec-dots button').forEach((d, j) => d.setAttribute('aria-current', j === i ? 'true' : 'false'));
  }

  let raf = 0;
  track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(mark); }, { passive: true });
  addEventListener('resize', () => go(at()));

  // a photo that fails to load drops out of the slider
  for (const s of slides) {
    const img = s.querySelector('img');
    const drop = () => { s.remove(); slides = [...track.children]; build(); };
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) drop();
    else img.addEventListener('error', drop, { once: true });
  }
  build();
}

function button(cls, label, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  if (cls) b.className = cls;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', fn);
  return b;
}
