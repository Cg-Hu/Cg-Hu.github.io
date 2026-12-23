const button = document.querySelector('#language');
const translations = Array.from(document.querySelectorAll('[data-en]'), element => ({
  element, zh: element.textContent, en: element.dataset.en
}));
function setLanguage(english) {
  document.documentElement.lang = english ? 'en' : 'zh-CN';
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
