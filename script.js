const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }
}, { threshold: 0.12 });

document.querySelectorAll('.section-heading, .skill-card, .class-card, .project-card, .teacher-copy, .process-steps, .booking-panel').forEach((element, index) => {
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

fetch('teacher.json')
  .then(response => response.ok ? response.json() : null)
  .then(profile => {
    if (!profile?.image) return;
    const placeholder = document.querySelector('.portrait-placeholder');
    const portrait = document.createElement('img');
    portrait.className = 'teacher-photo';
    portrait.alt = 'Шишкин Юрий Александрович — педагог по робототехнике';
    portrait.onload = () => placeholder.replaceWith(portrait);
    portrait.src = profile.image;
  })
  .catch(() => { /* Keep the portrait placeholder if the profile cannot load. */ });

const journal = document.getElementById('journal-list');
const news = Array.isArray(window.SITE_NEWS) ? window.SITE_NEWS : [];
if (!news.length) {
  const emptyMessage = document.createElement('p');
  emptyMessage.className = 'journal-empty';
  emptyMessage.textContent = 'Скоро здесь появятся новости занятий, истории проектов и открытия нашей лаборатории.';
  journal.append(emptyMessage);
} else {
  for (const [index, item] of news.entries()) {
    const entry = document.createElement('article');
    entry.className = 'journal-entry reveal is-visible';
    const date = document.createElement('span');
    date.className = 'journal-date mono';
    date.textContent = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${item.date}T12:00:00`));
    const photos = window.newsPhotos(item);
    const title = document.createElement('h3');
    title.className = 'journal-title';
    title.textContent = item.title;
    const category = document.createElement('span');
    category.className = 'journal-tag mono';
    category.textContent = item.category || 'НОВОСТЬ';
    const summary = document.createElement('p');
    summary.className = 'journal-summary';
    summary.textContent = item.text || '';
    const copy = document.createElement('div');
    copy.className = 'journal-copy';
    const meta = document.createElement('div');
    meta.className = 'journal-meta';
    meta.append(date, category);
    copy.append(meta, title, summary);
    if (photos.length) {
      const media = document.createElement('div');
      media.className = 'journal-media';
      const cover = document.createElement('img');
      cover.src = photos[0];
      cover.alt = item.imageAlt || item.title;
      cover.loading = 'lazy';
      const mainPhoto = document.createElement('button');
      mainPhoto.type = 'button';
      mainPhoto.className = 'journal-cover';
      mainPhoto.setAttribute('aria-label', 'Открыть главное фото: ' + item.title);
      mainPhoto.append(cover);
      mainPhoto.addEventListener('click', () => openPhoto(cover.src, cover.alt));
      media.append(mainPhoto);
      if (photos.length > 1) {
        const thumbnails = document.createElement('div');
        thumbnails.className = 'journal-photos';
        for (const [position, src] of photos.entries()) {
          const button = document.createElement('button');
          button.type = 'button';
          button.setAttribute('aria-label', 'Показать фото ' + (position + 1) + ': ' + item.title);
          button.setAttribute('aria-pressed', String(position === 0));
          const image = document.createElement('img');
          image.src = src;
          image.alt = '';
          image.loading = 'lazy';
          button.append(image);
          button.addEventListener('click', () => {
            cover.src = src;
            cover.alt = item.title + ' — фото ' + (position + 1);
            thumbnails.querySelectorAll('button').forEach(tile => tile.setAttribute('aria-pressed', String(tile === button)));
          });
          thumbnails.append(button);
        }
        media.append(thumbnails);
      }
      entry.append(media);
    } else entry.classList.add('journal-without-photo');
    entry.append(copy);
    journal.append(entry);
  }
}

const galleryImages = Array.isArray(window.SITE_GALLERY) ? window.SITE_GALLERY : [];
const galleryGrid = document.getElementById('gallery-grid');
const galleryDialog = document.getElementById('gallery-dialog');
const dialogImage = galleryDialog.querySelector('img');
const dialogCaption = galleryDialog.querySelector('p');
function openPhoto(src, caption) {
  dialogImage.src = src;
  dialogImage.alt = caption;
  dialogCaption.textContent = caption;
  galleryDialog.showModal();
}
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
    openPhoto(item.src, `${item.title} · ${item.category}`);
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
