// Page slider, "Back to page X", and Contents, inside the reading menu.
const $ = (s) => document.querySelector(s);
let reader = null;
let dragging = false;

export function bindNav(r) {
  reader = r;
  render();
}

export function render() {
  if (!reader) return;
  const info = reader.pageInfo();
  const slider = $('#nav-slider');
  if (!info.total || info.page == null) {
    slider.disabled = true;
    $('#nav-page').textContent = 'Counting pages…';
    $('#nav-chap').textContent = '';
  } else {
    slider.disabled = false;
    slider.max = String(info.total);
    if (!dragging) {
      slider.value = String(info.page);
      label(info.page, info);
    }
  }
  const back = $('#nav-back');
  back.hidden = info.backPage == null;
  if (info.backPage != null) back.textContent = `‹ Back to page ${info.backPage}`;
}

function label(n, info = reader.pageInfo()) {
  $('#nav-page').textContent = `Page ${n} of ${info.total}`;
  $('#nav-chap').textContent = info.chapterAt(n);
}

export function initNav() {
  const slider = $('#nav-slider');
  // While dragging, fold the settings away so the page underneath stays visible.
  slider.addEventListener('input', () => { dragging = true; $('#settings-body').hidden = true; label(Number(slider.value)); });
  slider.addEventListener('change', async () => {
    dragging = false;
    $('#settings-body').hidden = false;
    if (reader) await reader.goToPage(Number(slider.value));
    render();
  });
  $('#nav-back').addEventListener('click', async () => { if (reader) await reader.goBack(); render(); });
  $('#toc-open').addEventListener('click', openToc);
  $('#toc-close').addEventListener('click', () => { $('#toc').hidden = true; });
  $('#toc .veil').addEventListener('click', () => { $('#toc').hidden = true; });
}

function openToc() {
  if (!reader) return;
  const list = $('#toc-list');
  const items = [];
  const walk = (entries, depth) => entries.forEach((t) => { items.push([t, depth]); if (t.subitems?.length && depth < 1) walk(t.subitems, depth + 1); });
  walk(reader.pageInfo().toc, 0);
  list.replaceChildren(...items.map(([t, depth]) => {
    const li = document.createElement('li');
    if (depth) li.className = 'sub';
    const b = document.createElement('button');
    b.type = 'button';
    const name = document.createElement('span');
    name.textContent = t.label.trim();
    b.append(name);
    b.addEventListener('click', async () => {
      $('#toc').hidden = true;
      $('#menu').hidden = true;
      await reader.goToHref(t.href);
      render();
    });
    li.append(b);
    return li;
  }));
  if (!items.length) {
    const li = document.createElement('li');
    li.textContent = 'This book has no table of contents.';
    list.replaceChildren(li);
  }
  $('#toc').hidden = false;
}
