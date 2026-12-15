const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }
}, { threshold: 0.12 });

document.querySelectorAll('.section-heading, .skill-card, .class-card, .project-card, .teacher-copy, .process-steps, .booking-panel, .direction-list details, .teacher-credentials, .hero-photo').forEach((element, index) => {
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
document.addEventListener('keydown', event => {if(event.key === 'Escape' && nav.classList.contains('is-open')){menuButton.click();menuButton.focus();}});

document.getElementById('year').textContent = new Date().getFullYear();

fetch('teacher.json')
  .then(response => response.ok ? response.json() : null)
  .then(profile => {
    if (!profile?.image) return;
    document.querySelectorAll('[data-teacher-photo]').forEach(image => {
      const portrait = new Image();
      portrait.onload = () => { image.src = profile.image; };
      portrait.src = profile.image;
    });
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
    summary.textContent = (item.text || '').length > 190 ? item.text.slice(0, 187).trimEnd() + '…' : item.text || '';
    const copy = document.createElement('div');
    copy.className = 'journal-copy';
    const meta = document.createElement('div');
    meta.className = 'journal-meta';
    meta.append(date, category);
    copy.append(meta, title, summary);
    const read = document.createElement('button'); read.type = 'button'; read.className = 'text-link news-read'; read.textContent = 'Читать полностью ↗'; read.dataset.newsIndex = index; copy.append(read);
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
      mainPhoto.addEventListener('click', () => openPhoto(cover.src, cover.alt, photos.map(src => ({src, title:item.title}))));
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
let photoCollection = [];
let photoPosition = 0;
function showPhoto() {
  const item = photoCollection[photoPosition];
  if (!item) return;
  dialogImage.src = item.src; dialogImage.alt = item.title || '';
  dialogCaption.textContent = item.title || '';
  document.getElementById('photo-counter').textContent = `${photoPosition + 1} / ${photoCollection.length}`;
  document.getElementById('photo-prev').disabled = photoCollection.length < 2;
  document.getElementById('photo-next').disabled = photoCollection.length < 2;
}
function openPhoto(src, caption, collection = [{src, title:caption}]) {
  photoCollection = collection;
  photoPosition = Math.max(0, collection.findIndex(item => item.src === src));
  showPhoto(); if (!galleryDialog.open) galleryDialog.showModal();
}
function movePhoto(direction) {
  if (!photoCollection.length) return;
  photoPosition = (photoPosition + direction + photoCollection.length) % photoCollection.length; showPhoto();
}
document.getElementById('photo-prev').addEventListener('click', () => movePhoto(-1));
document.getElementById('photo-next').addEventListener('click', () => movePhoto(1));
galleryDialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); movePhoto(event.key === 'ArrowLeft' ? -1 : 1); }
});
function renderGallery(category = '') {
  galleryGrid.replaceChildren();
  const visible = galleryImages.filter(item => !category || (item.category || 'Без категории') === category);
  for (const item of visible) {
    const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'gallery-item';
    tile.setAttribute('aria-label', `Открыть фото: ${item.title}`);
    const image = document.createElement('img'); image.src = item.src; image.alt = item.title; image.loading = 'lazy';
    const caption = document.createElement('span'); caption.className = 'gallery-caption';
    const title = document.createElement('span'); title.textContent = item.title;
    const label = document.createElement('small'); label.textContent = item.category || '';
    caption.append(title, label); tile.append(image, caption);
    tile.addEventListener('click', () => openPhoto(item.src, item.title, visible)); galleryGrid.append(tile);
  }
  if (!visible.length) { const empty = document.createElement('p'); empty.textContent = 'Фотографии скоро появятся.'; galleryGrid.append(empty); }
}
const filterBar = document.getElementById('gallery-filters');
for (const category of ['', ...new Set(galleryImages.map(item => item.category || 'Без категории'))]) {
  const button = document.createElement('button'); button.type = 'button'; button.textContent = category || 'Все фотографии'; button.setAttribute('aria-pressed', String(!category));
  button.addEventListener('click', () => { filterBar.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button))); renderGallery(category); }); filterBar.append(button);
}
renderGallery();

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

// Native scrolling stays under the visitor's control; decorative layers follow it.
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const backgroundObjects = [...document.querySelectorAll('.background-object')];
const smallScreen = window.matchMedia('(max-width: 760px)');
const scrollProgress = document.querySelector('.scroll-progress');
let scrollFrame = 0;
function paintScrollScene() {
  scrollFrame = 0;
  if (motionPreference.matches) {
    backgroundObjects.forEach(element => { element.style.transform = ''; });
    return;
  }
  const offset = window.scrollY;
  const range = document.documentElement.scrollHeight - window.innerHeight;
  if (scrollProgress) scrollProgress.style.transform = `scaleX(${range > 0 ? Math.min(1, Math.max(0, offset / range)) : 0})`;
  backgroundObjects.forEach(element => {
    const depth = Number(element.dataset.depth) || 0;
    const travel = smallScreen.matches ? 0 : Math.sin(offset / 1100) * depth * 700;
    const rotation = smallScreen.matches ? 0 : offset * depth * 0.045;
    element.style.transform = `translate3d(0, ${travel}px, 0) rotate(${rotation}deg)`;
  });
}
function scheduleScrollScene() {
  if (!scrollFrame) scrollFrame = window.requestAnimationFrame(paintScrollScene);
}
window.addEventListener('scroll', scheduleScrollScene, { passive: true });
window.addEventListener('resize', scheduleScrollScene, { passive: true });
motionPreference.addEventListener('change', scheduleScrollScene);
paintScrollScene();
