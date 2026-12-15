(() => {
  'use strict';
  const counterId = String(window.YANDEX_METRIKA_ID || '').trim();
  if (!/^[1-9]\d{4,11}$/.test(counterId)) return;
  if (!['robokbr.ru', 'www.robokbr.ru'].includes(location.hostname)) return;
  window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
  window.ym.l = Date.now();
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counterId;
  document.head.append(tag);
  window.ym(Number(counterId), 'init', { ssr: true, webvisor: true, clickmap: true, ecommerce: 'dataLayer', referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true });
  const goal = name => window.ym(Number(counterId), 'reachGoal', name);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    if (link.getAttribute('href') === '#booking') goal('booking_click');
    try {
      if (new URL(link.href).hostname === 'forms.yandex.ru') goal('form_open');
    } catch { /* Ignore malformed links. */ }
  });
  const booking = document.getElementById('booking');
  if (booking && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        goal('booking_view');
        observer.disconnect();
      }
    }, { threshold: 0.2 });
    observer.observe(booking);
  }
})();
