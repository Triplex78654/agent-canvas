const root = document.documentElement;
const button = document.getElementById('lang');
function show(lang) {
  root.lang = lang;
  button.textContent = lang === 'fr' ? 'English' : 'Français';
}
show(navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en');
button.addEventListener('click', () => show(root.lang === 'fr' ? 'en' : 'fr'));
// The former web version left a worker that would keep showing the old page.
navigator.serviceWorker?.getRegistrations().then((list) => list.forEach((r) => r.update()));
