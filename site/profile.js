const button = document.querySelector('#language');
const home = document.querySelector('a[rel="home"]');
const readingPane = document.querySelector('main');
home.addEventListener('click', event => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (location.pathname !== '/' && location.pathname !== '/index.html') return;
  event.preventDefault();
  if (location.href !== home.href) history.pushState(null, '', home.href);
  readingPane.focus({preventScroll: true});
  readingPane.scrollTo(0, 0);
});
const translations = Array.from(document.querySelectorAll('[data-en]'), element => ({
  element, zh: element.textContent, en: element.dataset.en
}));
function setLanguage(english) {
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  home.href = english ? '/?lang=en' : '/';
  for (const link of document.querySelectorAll('a[data-site-link]')) {
    const url = new URL(link.href);
    if (english) url.searchParams.set('lang', 'en');
    else url.searchParams.delete('lang');
    link.href = url.pathname + url.search + url.hash;
  }
  for (const {element, zh, en} of translations) element.textContent = english ? en : zh;
  button.textContent = english ? '中文' : 'English';
  button.lang = english ? 'zh-CN' : 'en';
}
const params = new URL(location.href);
setLanguage(params.searchParams.get('lang') === 'en');
button.hidden = false;
button.addEventListener('click', () => {
  const english = document.documentElement.lang !== 'en';
  setLanguage(english);
  const url = new URL(location.href);
  if (english) url.searchParams.set('lang', 'en');
  else url.searchParams.delete('lang');
  history.replaceState(null, '', url);
});
