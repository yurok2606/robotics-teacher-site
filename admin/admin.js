(() => {
  const repo = 'yurok2606/robotics-teacher-site';
  const api = 'https://api.github.com/repos/' + repo;
  const $ = selector => document.querySelector(selector);
  $('#editor').append($('#announcements'));
  $('#editor').append($('#teacher'));
  if ($('#settings')) $('#editor').append($('#settings'));
  let token = '';
  let data = {};
  let files = {};
  const kinds = ['news', 'gallery', 'announcements'];
  const variables = { news: 'SITE_NEWS', gallery: 'SITE_GALLERY', announcements: 'SITE_ANNOUNCEMENTS' };
  let editing = { news: null, gallery: null, announcements: null };
  let busy = false;
  let retainedNewsPhotos = [];
  let teacherFile;
  const uploadedFiles = new WeakMap();
  async function loadTeacher() {
    teacherFile = await request('/contents/teacher.json');
    const profile = JSON.parse(decode(teacherFile.content));
    const preview = $('#teacher-preview');
    preview.hidden = !profile.image;
    if (profile.image) preview.src = '../' + profile.image;
  }
  if (!window.isSecureContext) {
    $('#connect').disabled = true;
    $('#token').disabled = true;
    $('#login-status').textContent = 'Для входа требуется защищённое соединение HTTPS. Дождитесь подключения сертификата сайта.';
  }
  async function request(path, options = {}) {
    const response = await fetch(api + path, { cache: 'no-store', ...options, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28', ...options.headers } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const messages = { 401: 'Ключ недействителен или срок его действия истёк', 403: 'Ключу нужен доступ Contents: Read and write к этому репозиторию. Также проверьте лимиты GitHub', 409: 'Материалы уже изменились в другой вкладке. Обновите список и повторите изменение', 404: 'Ключ не имеет доступа к репозиторию или файл отсутствует' };
      throw new Error(messages[response.status] || body.message || 'Ошибка GitHub: ' + response.status);
    }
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
    const path = kind + '.js';
    const file = await request('/contents/' + path);
    files[kind] = file;
    data[kind] = await parseFile(decode(file.content), variables[kind]);
  }
  async function save(kind) {
    const variable = variables[kind];
    const text = 'window.' + variable + ' = ' + JSON.stringify(data[kind], null, 2) + ';\n';
    await request('/contents/' + files[kind].path, { method: 'PUT', body: JSON.stringify({ message: 'Обновить ' + (kind === 'news' ? 'новости' : 'галерею'), content: encode(text), sha: files[kind].sha }) });
    // A successful write is already confirmed by GitHub. Avoid treating a
    // subsequent failed read as a failed publication and duplicating a retry.
  }
  async function upload(file) {
    if (!file || !file.size) return '';
    if (uploadedFiles.has(file)) return uploadedFiles.get(file);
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
    uploadedFiles.set(file, name);
    return name;
  }
  function render(kind) {
    const list = $('#' + kind + '-list');
    list.replaceChildren();
    if (!data[kind].length) { list.textContent = 'Пока нет публикаций.'; return; }
    data[kind].forEach((item, index) => {
      const row = document.createElement('div'); row.className = 'item';
      const imagePath = kind === 'gallery' ? item.src : kind === 'news' ? window.newsPhotos(item)[0] : item.image;
      if (imagePath) { const image = document.createElement('img'); image.src = '../' + imagePath; image.alt = ''; row.append(image); }
      const info = document.createElement('div');
      const title = document.createElement('strong'); title.textContent = item.title;
      const meta = document.createElement('small'); meta.textContent = kind === 'news' ? item.date : kind === 'gallery' ? item.category : (item.until ? 'Показывать до ' + item.until : 'Без ограничения даты');
      info.append(title, meta); row.append(info);
      const edit = document.createElement('button'); edit.textContent = 'Изменить'; edit.type = 'button'; edit.className = 'secondary';
      edit.addEventListener('click', () => {
        const form = $('#' + kind + '-form');
        resetForm(kind);
        editing[kind] = structuredClone(item);
        form.elements.title.value = item.title;
        if (kind !== 'announcements') form.elements.category.value = item.category || '';
        if (kind === 'announcements') {
          for (const name of ['label', 'text', 'button', 'href', 'theme', 'until']) form.elements[name].value = item[name] || (name === 'theme' ? 'blue' : '');
        }
        if (kind === 'news') {
          form.elements.date.value = item.date; form.elements.text.value = item.text || '';
          retainedNewsPhotos = window.newsPhotos(item);
          renderNewsPhotos();
        }
        form.elements.image.required = false;
        form.querySelector('button').textContent = 'Сохранить изменения';
        form.querySelector('[data-cancel]').hidden = false;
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
    if (busy) return;
    busy = true;
    const controls = [...document.querySelectorAll('button')];
    const previousDisabled = controls.map(element => [element, element.disabled]);
    controls.forEach(button => button.disabled = true);
    $('#status').textContent = 'Сохраняю изменения…';
    try { await action(); $('#status').textContent = success + ' Сайт обновится через несколько минут.'; }
    catch (error) { $('#status').textContent = 'Не удалось сохранить: ' + error.message; }
    finally { busy = false; previousDisabled.forEach(([element, disabled]) => element.disabled = disabled); }
  }
  $('#connect').addEventListener('click', async () => {
    token = $('#token').value.trim();
    if (!window.isSecureContext || !token) { $('#login-status').textContent = 'Введите ключ GitHub на странице HTTPS.'; return; }
    $('#connect').disabled = true;
    $('#login-status').textContent = 'Проверяю доступ…';
    try {
      const identity = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token } });
      if (!identity.ok) throw new Error('Ключ недействителен или срок его действия истёк');
      await Promise.all([...kinds.map(load), loadTeacher(), loadSettings()]);
      $('#token').value = '';
      $('#login').hidden = true; $('#editor').hidden = false; $('#login-status').textContent = '';
      kinds.forEach(render);
    } catch (error) { token = ''; $('#login-status').textContent = 'Не удалось войти: ' + error.message; }
    finally { $('#connect').disabled = false; }
  });
  $('#logout').addEventListener('click', () => { token = ''; data = {}; files = {}; kinds.forEach(kind => { resetForm(kind); $('#' + kind + '-list').replaceChildren(); }); $('#teacher-form').reset(); if ($('#settings-form')) $('#settings-form').reset(); settingsFile = null; $('#teacher-preview').hidden = true; $('#teacher-preview').removeAttribute('src'); teacherFile = null; $('#editor').hidden = true; $('#login').hidden = false; $('#status').textContent = ''; });
  document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach(tab => { const selected = tab === button; tab.setAttribute('aria-pressed', String(selected)); $('#' + tab.dataset.tab).hidden = !selected; });
  }));
  $('#news-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const original = editing.news;
    const retained = [...retainedNewsPhotos];
    perform(async () => {
      await load('news');
      const index = original ? data.news.findIndex(entry => JSON.stringify(entry) === JSON.stringify(original)) : -1;
      if (original && index < 0) throw new Error('Новость уже изменилась. Откройте её заново.');
      const image = await upload(values.get('image'));
      const photos = retained;
      if (image) photos.splice(0, 1, image);
      for (const file of values.getAll('extraImages')) {
        const path = await upload(file);
        if (path) photos.push(path);
      }
      const uniquePhotos = [...new Set(photos)];
      const item = { ...original, date: values.get('date'), category: values.get('category') || 'Новость', title: values.get('title'), text: values.get('text'), images: uniquePhotos.slice(1) };
      if (uniquePhotos.length) { item.image = uniquePhotos[0]; item.imageAlt = original?.image === item.image ? original.imageAlt || item.title : item.title; }
      else { delete item.image; delete item.imageAlt; }
      if (original) {
        data.news[index] = item;
      } else data.news.unshift(item);
      await save('news'); render('news'); resetForm('news');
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
      if (!item.src) throw new Error('Выберите фотографию');
      await save('gallery'); render('gallery'); resetForm('gallery');
    }, 'Фотография опубликована.');
  });
  function resetForm(kind) {
    const form = $('#' + kind + '-form');
    form.reset();
    editing[kind] = null;
    form.elements.image.required = kind === 'gallery';
    form.querySelector('button').textContent = { news: 'Опубликовать новость', gallery: 'Опубликовать фотографию', announcements: 'Опубликовать афишу' }[kind];
    form.querySelector('[data-cancel]').hidden = true;
    if (kind === 'news') {
      form.elements.date.value = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      retainedNewsPhotos = []; renderNewsPhotos();
    }
  }
  function renderNewsPhotos() {
    const container = $('#news-photos');
    container.replaceChildren();
    for (const [index, path] of retainedNewsPhotos.entries()) {
      const row = document.createElement('div'); row.className = 'item';
      const image = document.createElement('img'); image.src = '../' + path; image.alt = 'Сохранённое фото новости';
      const label = document.createElement('span'); label.textContent = index === 0 ? 'Главное фото' : 'Дополнительное фото';
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Убрать из новости';
      remove.addEventListener('click', () => { retainedNewsPhotos.splice(index, 1); renderNewsPhotos(); });
      row.append(image, label);
      if (index > 0) {
        const main = document.createElement('button'); main.type = 'button'; main.textContent = 'Сделать главным';
        main.addEventListener('click', () => { retainedNewsPhotos.splice(index, 1); retainedNewsPhotos.unshift(path); renderNewsPhotos(); });
        row.append(main);
      }
      row.append(remove); container.append(row);
    }
  }
  $('#teacher-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.image.files[0];
    perform(async () => {
      if (!file?.size) throw new Error('Выберите портрет');
      const expectedSha = teacherFile.sha;
      const profile = JSON.parse(decode(teacherFile.content));
      const image = await upload(file);
      const result = await request('/contents/teacher.json', { method: 'PUT', body: JSON.stringify({ message: 'Обновить портрет педагога', sha: expectedSha, content: encode(JSON.stringify({ ...profile, image }, null, 2)) }) });
      teacherFile = { path: 'teacher.json', sha: result.content.sha, content: encode(JSON.stringify({ ...profile, image })) };
      $('#teacher-preview').src = '../' + image;
      $('#teacher-preview').hidden = false;
      form.reset();
    }, 'Портрет сохранён.');
  });
  for (const kind of kinds) {
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'secondary'; cancel.dataset.cancel = '';
    cancel.textContent = 'Отменить редактирование'; cancel.hidden = true;
    cancel.addEventListener('click', () => resetForm(kind));
    $('#' + kind + '-form').append(cancel);
    resetForm(kind);
  }
  $('#announcements-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const original = editing.announcements;
    perform(async () => {
      const href = values.get('href').trim();
      const url = new URL(href, location.href);
      if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Укажите ссылку https://… или раздел сайта, например #booking');
      await load('announcements');
      const index = original ? data.announcements.findIndex(entry => JSON.stringify(entry) === JSON.stringify(original)) : -1;
      if (original && index < 0) throw new Error('Афиша уже изменилась. Откройте её заново.');
      const item = { ...original };
      for (const name of ['label', 'title', 'text', 'button', 'theme', 'until']) item[name] = values.get(name).trim();
      item.href = href;
      const image = await upload(values.get('image'));
      if (image) { item.image = image; item.imageAlt = item.title; }
      if (original) data.announcements[index] = item;
      else data.announcements.unshift(item);
      await save('announcements'); render('announcements'); resetForm('announcements');
    }, 'Афиши обновлены.');
  });
  let settingsFile = null;
  async function loadSettings() {
    const form = $('#settings-form'); if (!form) return;
    settingsFile = await request('/contents/content-settings.json');
    const settings = JSON.parse(decode(settingsFile.content));
    for (const name of ['duration','frequency','groupSize','price','intro','equipment','preparation']) form.elements[name].value = settings.conditions?.[name] || '';
    form.elements.contactLabel.value = settings.contact?.label || '';
    form.elements.contactUrl.value = settings.contact?.url || '';
    (settings.directions || []).slice(0,5).forEach((direction,index) => {form.elements['direction'+index].value = direction.description || '';});
  }
  if ($('#settings-form')) $('#settings-form').addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    perform(async () => {
      if (!settingsFile) throw new Error('Войдите заново, чтобы загрузить сведения сайта');
      const contactUrl = String(values.get('contactUrl') || '').trim();
      if (contactUrl) {const url = new URL(contactUrl, location.href); if (!['https:','tel:'].includes(url.protocol)) throw new Error('Допустимы https://…, tel:… или #booking');}
      const settings = JSON.parse(decode(settingsFile.content));
      settings.conditions = {...settings.conditions};
      for (const name of ['duration','frequency','groupSize','price','intro','equipment','preparation']) settings.conditions[name] = String(values.get(name) || '').trim();
      settings.contact = { label:String(values.get('contactLabel') || '').trim(), url:contactUrl };
      settings.directions = (settings.directions || []).map((direction,index) => ({...direction,description:String(values.get('direction'+index) || '').trim()}));
      const content = encode(JSON.stringify(settings, null, 2));
      const response = await request('/contents/content-settings.json', {method:'PUT',body:JSON.stringify({message:'Обновить условия и направления занятий',sha:settingsFile.sha,content})});
      settingsFile = {...settingsFile,sha:response.content.sha,content};
    }, 'Сведения сайта сохранены.');
  });
})();
