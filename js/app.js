const $ = (s) => document.querySelector(s);
function route() {
  $('#library').hidden = false;
}
window.addEventListener('hashchange', route);
route();
