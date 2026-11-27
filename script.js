const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }
}, { threshold: 0.12 });

document.querySelectorAll('.section-kicker, .intro-grid, .value-item, .class-card, .project-card, .gallery-item, .journal-entry, .booking-panel').forEach((element, index) => {
  element.classList.add('reveal');
  element.style.transitionDelay = `${Math.min(index % 3, 2) * 80}ms`;
  observer.observe(element);
});

const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
menuButton.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Открыть меню' : 'Закрыть меню');
  nav.classList.toggle('is-open', !isOpen);
});
nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Открыть меню');
  nav.classList.remove('is-open');
}));

document.getElementById('year').textContent = new Date().getFullYear();

const journal = document.getElementById('journal-list');
const news = Array.isArray(window.SITE_NEWS) ? window.SITE_NEWS : [];
if (!news.length) {
  const emptyMessage = document.createElement('p');
  emptyMessage.className = 'journal-empty';
  emptyMessage.textContent = 'Пока здесь тихо. Когда добавите запись в news.js, она появится в этом журнале.';
  journal.append(emptyMessage);
} else {
  for (const [index, item] of news.entries()) {
    const entry = document.createElement('article');
    entry.className = 'journal-entry reveal is-visible';
    const date = document.createElement('span');
    date.className = 'journal-date mono';
    date.textContent = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${item.date}T12:00:00`));
    const thumb = document.createElement(item.image ? 'img' : 'span');
    thumb.className = `journal-thumb${item.image ? ' journal-photo' : ` thumb-${['one', 'two', 'three'][index % 3]}`}`;
    if (item.image) { thumb.src = item.image; thumb.alt = item.imageAlt || ''; }
    else { thumb.textContent = ['✳', '⌘', '◎'][index % 3]; }
    const title = document.createElement('span');
    title.className = 'journal-title';
    title.textContent = item.title;
    const category = document.createElement('span');
    category.className = 'journal-tag mono';
    category.textContent = item.category || 'НОВОСТЬ';
    const summary = document.createElement('p');
    summary.className = 'journal-summary';
    summary.textContent = item.text || '';
    entry.append(date, thumb, title, category, summary);
    journal.append(entry);
  }
}

const galleryImages = Array.isArray(window.SITE_GALLERY) ? window.SITE_GALLERY : [];
const galleryGrid = document.getElementById('gallery-grid');
const galleryDialog = document.getElementById('gallery-dialog');
const dialogImage = galleryDialog.querySelector('img');
const dialogCaption = galleryDialog.querySelector('p');
for (const item of galleryImages) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'gallery-item';
  tile.setAttribute('aria-label', `Открыть фото: ${item.title}`);
  const image = document.createElement('img');
  image.src = item.src;
  image.alt = item.title;
  image.loading = 'lazy';
  const caption = document.createElement('span');
  caption.className = 'gallery-caption';
  const title = document.createElement('span');
  title.textContent = item.title;
  const category = document.createElement('small');
  category.className = 'mono';
  category.textContent = item.category;
  caption.append(title, category);
  tile.append(image, caption);
  tile.addEventListener('click', () => {
    dialogImage.src = item.src;
    dialogImage.alt = item.title;
    dialogCaption.textContent = `${item.title} · ${item.category}`;
    galleryDialog.showModal();
  });
  galleryGrid.append(tile);
}
galleryDialog.querySelector('.gallery-close').addEventListener('click', () => galleryDialog.close());
galleryDialog.addEventListener('click', (event) => {
  if (event.target === galleryDialog) galleryDialog.close();
});

const formUrl = window.YANDEX_FORM_URL?.trim();
if (formUrl) {
  try {
    const url = new URL(formUrl);
    if (url.protocol === 'https:' && url.hostname === 'forms.yandex.ru') {
      url.searchParams.set('iframe', '1');
      url.searchParams.set('theme', 'light');
      const frame = document.getElementById('yandex-form-frame');
      frame.src = url.href;
      frame.hidden = false;
      document.getElementById('yandex-form-placeholder').hidden = true;
    }
  } catch {
    // Keep the setup placeholder visible until a valid Yandex Forms URL is added.
  }
}
