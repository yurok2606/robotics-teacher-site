(() => {
  const repo = 'yurok2606/robotics-teacher-site';
  const api = 'https://api.github.com/repos/' + repo;
  const $ = selector => document.querySelector(selector);
  let token = '';
  let data = {};
  let files = {};
  let editing = { news: null, gallery: null };
  if (!window.isSecureContext) {
    $('#connect').disabled = true;
    $('#token').disabled = true;
    $('#login-status').textContent = 'Для входа требуется защищённое соединение HTTPS. Дождитесь подключения сертификата сайта.';
  }
  async function request(path, options = {}) {
    const response = await fetch(api + path, { ...options, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28', ...options.headers } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Ошибка GitHub: ' + response.status);
    return body;
  }
  function decode(base64) {
    return new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, '')), char => char.charCodeAt(0)));
  }
  function encode(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }
  // Existing data files contain an array literal with comments. Extract it using a
  // JavaScript parser in an isolated sandboxed iframe, without access to this page.
  async function parseFile(text, variable) {
    const iframe = document.createElement('iframe');
    iframe.sandbox = 'allow-scripts';
    iframe.hidden = true;
    document.body.append(iframe);
    const result = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { window.removeEventListener('message', receive); reject(new Error('Не удалось прочитать данные сайта')); }, 4000);
      function receive(event) {
        if (event.source !== iframe.contentWindow) return;
        clearTimeout(timeout);
        window.removeEventListener('message', receive);
        event.data.error ? reject(new Error(event.data.error)) : resolve(event.data.value);
      }
      window.addEventListener('message', receive);
      iframe.srcdoc = '<script>try {' + text.replace(/<\/script/gi, '<\\/script') + '; parent.postMessage({value:window.' + variable + '}, "*")} catch(e) {parent.postMessage({error:e.message},"*")}<\/script>';
    }).finally(() => iframe.remove());
    if (!Array.isArray(result)) throw new Error('Неверный формат данных сайта');
    return result;
  }
  async function load(kind) {
    const path = kind === 'news' ? 'news.js' : 'gallery.js';
    const file = await request('/contents/' + path);
    files[kind] = file;
    data[kind] = await parseFile(decode(file.content), kind === 'news' ? 'SITE_NEWS' : 'SITE_GALLERY');
  }
  async function save(kind) {
    const variable = kind === 'news' ? 'SITE_NEWS' : 'SITE_GALLERY';
    const text = 'window.' + variable + ' = ' + JSON.stringify(data[kind], null, 2) + ';\n';
    await request('/contents/' + files[kind].path, { method: 'PUT', body: JSON.stringify({ message: 'Обновить ' + (kind === 'news' ? 'новости' : 'галерею'), content: encode(text), sha: files[kind].sha }) });
    await load(kind);
  }
  async function upload(file) {
    if (!file || !file.size) return '';
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Выберите изображение JPG, PNG или WebP');
    if (file.size > 8 * 1024 * 1024) throw new Error('Размер изображения должен быть не больше 8 МБ');
    const suffix = { 'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp' }[file.type];
    const name = 'assets/photo-' + crypto.randomUUID() + '.' + suffix;
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(new Error('Не удалось прочитать фотографию'));
      reader.readAsDataURL(file);
    });
    await request('/contents/' + name, { method: 'PUT', body: JSON.stringify({ message: 'Добавить фотографию', content: base64 }) });
    return name;
  }
  function render(kind) {
    const list = $('#' + kind + '-list');
    list.replaceChildren();
    if (!data[kind].length) { list.textContent = 'Пока нет публикаций.'; return; }
    data[kind].forEach((item, index) => {
      const row = document.createElement('div'); row.className = 'item';
      const imagePath = kind === 'news' ? item.image : item.src;
      if (imagePath) { const image = document.createElement('img'); image.src = '../' + imagePath; image.alt = ''; row.append(image); }
      const info = document.createElement('div');
      const title = document.createElement('strong'); title.textContent = item.title;
      const meta = document.createElement('small'); meta.textContent = kind === 'news' ? item.date : item.category;
      info.append(title, meta); row.append(info);
      const edit = document.createElement('button'); edit.textContent = 'Изменить'; edit.type = 'button'; edit.className = 'secondary';
      edit.addEventListener('click', () => {
        const form = $('#' + kind + '-form');
        editing[kind] = structuredClone(item);
        form.elements.title.value = item.title;
        form.elements.category.value = item.category || '';
        if (kind === 'news') { form.elements.date.value = item.date; form.elements.text.value = item.text || ''; }
        form.elements.image.required = false;
        form.querySelector('button').textContent = 'Сохранить изменения';
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      row.append(edit);
      const remove = document.createElement('button'); remove.textContent = 'Удалить'; remove.type = 'button';
      remove.addEventListener('click', () => {
        if (!confirm('Удалить публикацию «' + item.title + '» с сайта?')) return;
        perform(async () => { await load(kind); const match = data[kind].findIndex(entry => JSON.stringify(entry) === JSON.stringify(item)); if (match < 0) throw new Error('Запись уже изменилась. Обновите страницу.'); data[kind].splice(match, 1); await save(kind); render(kind); }, 'Публикация удалена.');
      });
      row.append(remove); list.append(row);
    });
  }
  async function perform(action, success) {
    const controls = [...document.querySelectorAll('button')];
    controls.forEach(button => button.disabled = true);
    $('#status').textContent = 'Сохраняю изменения…';
    try { await action(); $('#status').textContent = success + ' Сайт обновится через несколько минут.'; }
    catch (error) { $('#status').textContent = 'Не удалось сохранить: ' + error.message + '. Проверьте ключ и попробуйте снова.'; }
    finally { controls.forEach(button => button.disabled = false); }
  }
  $('#connect').addEventListener('click', async () => {
    token = $('#token').value.trim();
    $('#login-status').textContent = 'Проверяю доступ…';
    try {
      await Promise.all([load('news'), load('gallery')]);
      $('#token').value = '';
      $('#login').hidden = true; $('#editor').hidden = false; $('#login-status').textContent = '';
      render('news'); render('gallery');
    } catch (error) { token = ''; $('#login-status').textContent = 'Не удалось войти: ' + error.message; }
  });
  $('#logout').addEventListener('click', () => { token = ''; data = {}; files = {}; editing = { news: null, gallery: null }; document.querySelectorAll('form').forEach(form => form.reset()); $('#editor').hidden = true; $('#login').hidden = false; $('#status').textContent = ''; });
  document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach(tab => { const selected = tab === button; tab.setAttribute('aria-selected', String(selected)); $('#' + tab.dataset.tab).hidden = !selected; });
  }));
  $('#news-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    perform(async () => {
      const values = new FormData(form); await load('news');
      const image = await upload(values.get('image'));
      const item = { date: values.get('date'), category: values.get('category') || 'Новость', title: values.get('title'), text: values.get('text') };
      if (image) { item.image = image; item.imageAlt = item.title; }
      if (editing.news) {
        const index = data.news.findIndex(entry => JSON.stringify(entry) === JSON.stringify(editing.news));
        if (index < 0) throw new Error('Новость уже изменилась. Обновите страницу.');
        if (!image && editing.news.image) { item.image = editing.news.image; item.imageAlt = editing.news.imageAlt || item.title; }
        data.news[index] = item;
      } else data.news.unshift(item);
      await save('news'); render('news'); form.reset(); editing.news = null; form.querySelector('button').textContent = 'Опубликовать новость';
    }, 'Новость опубликована.');
  });
  $('#gallery-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    perform(async () => {
      const values = new FormData(form); await load('gallery');
      const src = await upload(values.get('image'));
      const item = { src: src || editing.gallery?.src, title: values.get('title'), category: values.get('category') };
      if (editing.gallery) {
        const index = data.gallery.findIndex(entry => JSON.stringify(entry) === JSON.stringify(editing.gallery));
        if (index < 0) throw new Error('Фотография уже изменилась. Обновите страницу.');
        data.gallery[index] = item;
      } else data.gallery.unshift(item);
      await save('gallery'); render('gallery'); form.reset(); editing.gallery = null; form.elements.image.required = true; form.querySelector('button').textContent = 'Опубликовать фотографию';
    }, 'Фотография опубликована.');
  });
  $('#news-form [name=date]').value = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
})();
