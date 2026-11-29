(() => {
  const root = document.getElementById('announcements');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const items = (window.SITE_ANNOUNCEMENTS || []).filter(item => item.title && (!item.until || item.until >= today));
  if (!items.length) return;
  const stage = root.querySelector('.announcement-stage');
  const dots = root.querySelector('.announcement-dots');
  const pause = root.querySelector('[data-action="pause"]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let paused = reduced.matches;
  let timer;
  let touchStart;
  const slides = items.map((item, position) => {
    const slide = document.createElement('article');
    slide.className = 'announcement-slide' + (item.theme === 'orange' ? ' orange' : '') + (!item.image ? ' no-image' : '');
    slide.setAttribute('aria-roledescription', 'слайд');
    slide.setAttribute('aria-label', `${position + 1} из ${items.length}`);
    const copy = document.createElement('div');
    copy.className = 'announcement-copy';
    for (const [tag, value, className] of [['p', item.label, 'eyebrow'], ['h3', item.title, ''], ['p', item.text, '']]) {
      const element = document.createElement(tag);
      element.textContent = value || '';
      element.className = className;
      copy.append(element);
    }
    if (item.href && item.button) {
      const url = new URL(item.href, location.href);
      if (['http:', 'https:'].includes(url.protocol)) {
        const link = document.createElement('a');
        link.href = item.href;
        link.textContent = item.button;
        link.className = 'button';
        copy.append(link);
      }
    }
    slide.append(copy);
    if (item.image) {
      const image = document.createElement('img');
      image.src = item.image;
      image.alt = item.imageAlt || '';
      image.loading = 'lazy';
      slide.append(image);
    }
    stage.append(slide);
    const dot = document.createElement('button');
    dot.className = 'announcement-dot';
    dot.type = 'button';
    dot.setAttribute('aria-label', `Афиша ${position + 1}: ${item.title}`);
    dot.addEventListener('click', () => show(position));
    dots.append(dot);
    return slide;
  });
  function schedule() {
    clearTimeout(timer);
    if (!paused && !document.hidden && !root.matches(':hover') && !root.contains(document.activeElement) && items.length > 1) {
      timer = setTimeout(() => show(index + 1), 7000);
    }
  }
  function show(next) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, position) => {
      slide.hidden = position !== index;
      dots.children[position].setAttribute('aria-current', String(position === index));
    });
    schedule();
  }
  function updatePause() {
    pause.textContent = paused ? 'Включить смену' : 'Пауза';
    pause.setAttribute('aria-pressed', String(paused));
    stage.setAttribute('aria-live', paused ? 'polite' : 'off');
    schedule();
  }
  root.querySelector('[data-action="previous"]').addEventListener('click', () => show(index - 1));
  root.querySelector('[data-action="next"]').addEventListener('click', () => show(index + 1));
  pause.addEventListener('click', () => { paused = !paused; updatePause(); });
  root.addEventListener('mouseenter', () => clearTimeout(timer));
  root.addEventListener('mouseleave', schedule);
  root.addEventListener('focusin', () => clearTimeout(timer));
  root.addEventListener('focusout', () => setTimeout(schedule, 0));
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', () => { paused = reduced.matches; updatePause(); });
  stage.addEventListener('touchstart', event => { touchStart = event.changedTouches[0]; }, { passive: true });
  stage.addEventListener('touchend', event => {
    if (!touchStart) return;
    const dx = event.changedTouches[0].clientX - touchStart.clientX;
    const dy = event.changedTouches[0].clientY - touchStart.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
    touchStart = null;
  }, { passive: true });
  root.hidden = false;
  root.querySelector('.announcement-controls').hidden = items.length < 2;
  dots.hidden = items.length < 2;
  show(0);
  updatePause();
})();
