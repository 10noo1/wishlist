// Intrest.csv columns, in this order (the header row is skipped):
//   1 name   shown in the menu
//   2 logo   image shown in the big middle circle
//   3-6      up to four characters shown around it. Each cell is the character's name,
//            which is also the image file name and the caption: "Kanade" -> images/Kanade.png
//            To show a different caption, write  file|Caption  (e.g. "chen|Chen Qianyu").
//            Leave a cell blank to hide that circle.
// ".png" is added to image names automatically. Names are case-sensitive on GitHub Pages.

const listEl = document.getElementById('list');
const stage = document.getElementById('stage');
const logoEl = document.getElementById('logo');
const charEls = [...document.querySelectorAll('.char')];  // <figure> elements: img + figcaption
const state = { items: [], current: -1 };

function parseCSV(text) {
  const rows = []; let row = [], field = '', inQ = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQ = false;
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(f => f.trim() !== '')) rows.push(row);
  return rows;
}

function imagePath(v) {
    v = (v || '').trim();

    if (!v) return '';

    // Add .png if no image extension exists
    if (!/\.(png|jpe?g|webp|gif|svg)$/i.test(v)
        && !/^(https?:|data:)/i.test(v)) {
        v += '.png';
    }

    // Add images/ if no folder is specified
    if (!/^(https?:|data:|\/|images\/)/i.test(v)) {
        v = 'images/' + v;
    }

    return /^(https?:|data:)/i.test(v)
        ? v
        : encodeURI(v);
}

function parseChar(cell) {
  const [file, ...rest] = (cell || '').split('|');
  const name = file.trim();
  return { src: imagePath(name), label: rest.join('|').trim() || name };
}

function toItems(rows) {
  if (rows.length && /^(name|intrest|interest)/i.test(rows[0][0].trim())) rows = rows.slice(1);
  return rows.map(r => ({
    name: (r[0] || '').trim() || 'Untitled',
    logo: imagePath(r[1]),
    chars: [2, 3, 4, 5].map(i => parseChar(r[i])),
  }));
}

function placeholder(label) {
  const letter = (label[0] || '?').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="100%" height="100%" fill="#c9d3c4"/><text x="50%" y="62%" font-family="Georgia" font-size="140" fill="#22302a" text-anchor="middle">${letter}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function setImg(img, src, label) {
  if (!src) { img.hidden = true; img.removeAttribute('src'); return; }
  img.hidden = false;
  img.alt = label;
  img.onerror = () => { img.onerror = null; img.src = placeholder(label); };
  img.src = src;
}

function show(index) {
  if (index === state.current) return;
  state.current = index;
  const it = state.items[index];

  [...listEl.querySelectorAll('.interest')].forEach((b, i) =>
    b.setAttribute('aria-current', i === index ? 'true' : 'false'));

  stage.classList.add('fade');
  setTimeout(() => {
    try {
      if (logoEl) setImg(logoEl, it.logo || placeholder(it.name), it.name + ' logo');
      charEls.forEach((el, i) => {
        const ch = it.chars[i];
        if (!ch) return;
        const label = ch.label || it.name + ' character ' + (i + 1);
        // works whether the slot is a <figure> (image + caption) or a bare <img>
        const img = el.tagName === 'IMG' ? el : el.querySelector('img');
        const cap = el.querySelector ? el.querySelector('figcaption') : null;
        el.hidden = !ch.src;
        if (img) setImg(img, ch.src, label);
        if (cap) cap.textContent = ch.label;
      });
    } catch (err) {
      console.error(err);
    } finally {
      stage.classList.remove('fade');   // never leave the stage invisible
    }
  }, 150);
}

function buildMenu() {
  listEl.textContent = '';
  state.items.forEach((it, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'interest';
    b.type = 'button';
    b.textContent = it.name;
    b.addEventListener('click', () => show(i));
    li.appendChild(b);
    listEl.appendChild(li);
  });
}

// Tries Intrest.csv first, then the older spellings (file names are case-sensitive on GitHub Pages)
const CSV_NAMES = ['Intrests.csv',];
function loadCSV(i = 0) {
  if (i >= CSV_NAMES.length) return Promise.reject(new Error('no csv'));
  return fetch(CSV_NAMES[i])
    .then(r => r.ok ? r.text() : loadCSV(i + 1))
    .catch(() => loadCSV(i + 1));
}

loadCSV()
  .then(text => {
    state.items = toItems(parseCSV(text));
    if (!state.items.length) throw new Error('empty');
    buildMenu();
    show(0);
  })
  .catch(() => {
    listEl.textContent = '';
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Could not load Intrest.csv. Open this page from your GitHub Pages link or a local server, not by double-clicking the file.';
    listEl.appendChild(li);
  });