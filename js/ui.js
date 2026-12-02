const $ = (s) => document.querySelector(s);
let toastTimer;
export function toast(msg, ms = 4000) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
export function confirmBox(text, yesLabel = 'Remove') {
  return new Promise((resolve) => {
    const box = $('#confirm');
    $('#confirm-text').textContent = text;
    $('#confirm-yes').textContent = yesLabel;
    box.hidden = false;
    const done = (v) => { box.hidden = true; box.onclick = null; resolve(v); };
    box.onclick = (e) => {
      if (e.target.id === 'confirm-yes') done(true);
      else if (e.target.id === 'confirm-no' || e.target.classList.contains('veil')) done(false);
    };
  });
}
export const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
