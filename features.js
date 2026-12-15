(() => {
  'use strict';
  const titles = ['Робототехника', 'Программирование', '3D-моделирование', 'Лего-конструирование', 'Начальное инженерное моделирование'];
  const finder = document.getElementById('finder-form');
  finder.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(finder);
    const age = values.get('age'), interest = values.get('interest');
    if (!age || !interest) return;
    let choices = interest === 'code' ? [1] : interest === 'model' ? [2,4] : interest === 'build' ? [4,3] : [0];
    if (age === 'younger') choices = [3];
    const result = document.getElementById('finder-result'); result.replaceChildren();
    const heading = document.createElement('h3'); heading.textContent = 'Стоит познакомиться с направлением'; result.append(heading);
    const text = document.createElement('p'); text.textContent = choices.map(index => titles[index]).join(' · '); result.append(text);
    const note = document.createElement('p'); note.className = 'finder-note'; note.textContent = age === 'younger' ? 'Для младших детей начнём с лего-конструирования. Подходящий возраст и готовность к занятиям обсудим индивидуально.' : 'Это ориентир по интересам. Возрастные условия, опыт ребёнка и наличие мест уточним при общении.'; result.append(note);
    const link = document.createElement('a'); link.href = '#booking'; link.className = 'button'; link.textContent = 'Обсудить выбор и оставить заявку ↗'; result.append(link); result.hidden = false; result.focus();
  });
  const dialog = document.createElement('dialog'); dialog.className = 'news-dialog'; dialog.setAttribute('aria-labelledby','article-title');
  const close = document.createElement('button'); close.type = 'button'; close.className = 'article-close'; close.setAttribute('aria-label','Закрыть новость'); close.textContent = '×';
  const article = document.createElement('article'); dialog.append(close,article); document.body.append(dialog);
  close.addEventListener('click',()=>dialog.close()); dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  document.getElementById('journal-list').addEventListener('click', event => {
    const button = event.target.closest('[data-news-index]'); if (!button) return;
    const item = window.SITE_NEWS?.[Number(button.dataset.newsIndex)]; if (!item) return;
    article.replaceChildren();
    const meta = document.createElement('p'); meta.className='eyebrow'; meta.textContent = `${item.date} · ${item.category || 'Новость'}`;
    const heading = document.createElement('h2'); heading.id='article-title'; heading.textContent=item.title; article.append(meta,heading);
    const photos = window.newsPhotos(item);
    if (photos.length) {
      const image=document.createElement('img'); image.className='article-photo'; image.alt=item.imageAlt || item.title; image.src=photos[0]; article.append(image);
      if (photos.length>1) {
        let position=0;
        const controls=document.createElement('div'); controls.className='photo-navigation';
        const previous=document.createElement('button'); previous.type='button'; previous.textContent='←'; previous.setAttribute('aria-label','Предыдущее фото новости');
        const count=document.createElement('span'); const next=document.createElement('button'); next.type='button'; next.textContent='→'; next.setAttribute('aria-label','Следующее фото новости');
        const show=delta=>{position=(position+delta+photos.length)%photos.length; image.src=photos[position]; image.alt=item.title+' — фото '+(position+1); count.textContent=(position+1)+' / '+photos.length;};
        previous.addEventListener('click',()=>show(-1)); next.addEventListener('click',()=>show(1)); controls.append(previous,count,next); article.append(controls); show(0);
        dialog.onkeydown=event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();show(event.key==='ArrowLeft'?-1:1);}};
      } else dialog.onkeydown=null;
    } else dialog.onkeydown=null;
    const body=document.createElement('div'); body.className='article-text';
    for (const paragraph of (item.text || '').split(/\n\s*\n/)) {const p=document.createElement('p');p.textContent=paragraph;body.append(p);} article.append(body);
    dialog.showModal(); dialog.scrollTop=0; close.focus();
  });
  // Photo swipes keep vertical scrolling and pinch zoom available.
  for (const [surface, previous, next] of [[document.querySelector('#gallery-dialog > img'), () => document.getElementById('photo-prev').click(), () => document.getElementById('photo-next').click()], [article, () => article.querySelector('[aria-label="Предыдущее фото новости"]')?.click(), () => article.querySelector('[aria-label="Следующее фото новости"]')?.click()]]) {
    let start = null;
    surface.addEventListener('touchstart', event => {if(surface===article && !event.target.matches('.article-photo')){start=null;return;}start = event.touches.length === 1 ? {x:event.touches[0].clientX,y:event.touches[0].clientY} : null;}, {passive:true});
    surface.addEventListener('touchend', event => {if(!start)return;const touch=event.changedTouches[0];const dx=touch.clientX-start.x,dy=touch.clientY-start.y;start=null;if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.5){dx<0?next():previous();}}, {passive:true});
    surface.addEventListener('touchcancel', () => {start=null;}, {passive:true});
  }
  fetch('content-settings.json', {cache:'no-cache'}).then(response => response.ok ? response.json() : null).then(settings => {
    if (!settings) return;
    const labels={duration:'Продолжительность',frequency:'Как часто',groupSize:'В группе',price:'Стоимость',intro:'Первое знакомство',equipment:'Оборудование',preparation:'Подготовка'};
    const grid=document.getElementById('conditions-grid');
    for (const [key,label] of Object.entries(labels)) {
      const value=settings.conditions?.[key]; if(typeof value!=='string'||!value.trim())continue;
      const card=document.createElement('article');card.className='condition-card';const title=document.createElement('h3');title.textContent=label;const text=document.createElement('p');text.textContent=value;card.append(title,text);grid.append(card);
    }
    const details=[...document.querySelectorAll('.direction-list details')];
    (settings.directions || []).slice(0,details.length).forEach((direction,index)=>{const description=details[index].querySelector('.direction-body > p');if(description&&direction.description)description.textContent=direction.description;});
    const contact=settings.contact; const link=document.getElementById('contact-link');
    if(contact?.url){try{const url=new URL(contact.url,location.href);if(contact.url === '#booking' || ['https:','tel:'].includes(url.protocol)){link.href=contact.url;link.textContent=contact.label || 'Задать вопрос ↗';link.hidden=false;}}catch{}}
  }).catch(()=>{ /* The application form and direction descriptions stay available. */ });
})();
