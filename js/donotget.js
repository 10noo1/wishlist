// donotget.csv columns, in this order (a header row is fine, it gets skipped):
//   1 image   file name inside images/ (".png" is added if missing)
//   2 name    "Item name" or "Item name (https://link)" - the link is optional
//   3 reason  why it is on the list

const state = { items: [], sort: 'csv' };
const grid = document.getElementById('grid');
const summary = document.getElementById('summary');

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

function toItems(rows) {
  if (rows.length && /^(image|img|id)\b/i.test(rows[0][0].trim())) rows = rows.slice(1);

  return rows.map(r => {
    const c = i => (r[i] || '').trim();

    let image = c(0);
    if (image && !/\.(png|jpe?g|webp|gif)$/i.test(image) && !/^(https?:|data:)/i.test(image)) image += '.png';
    if (image && !/^(https?:|data:|\/|images\/)/i.test(image)) image = 'images/' + image;

    let name = c(1), link = '';
    const m = name.match(/\((https?:\/\/[^\s)]+)\)\s*$/);
    if (m) { link = m[1]; name = name.slice(0, m.index).trim(); }

    return { image, name: name || 'Untitled item', link, reason: c(2) };
  });
}

function placeholder(name) {
  const letter = (name[0] || '?').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="100%" height="100%" fill="#c9d3c4"/><text x="50%" y="58%" font-family="Georgia" font-size="96" fill="#22302a" text-anchor="middle">${letter}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function visible() {
  const list = [...state.items];
  if (state.sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name));
  if (state.sort === 'za') list.sort((a, b) => b.name.localeCompare(a.name));
  return list;
}

function render() {
  const list = visible();
  grid.textContent = '';
  if (!list.length) grid.appendChild(el('p', 'empty', 'Nothing on the list.'));

  for (const it of list) {
    const card = el('article', 'item');

    const img = el('img');
    img.alt = it.name;
    img.loading = 'lazy';
    img.src = it.image || placeholder(it.name);
    img.onerror = () => { img.onerror = null; img.src = placeholder(it.name); };

    const body = el('div', 'body');
    const h2 = el('h2');
    if (it.link) {
      const a = el('a', '', it.name);
      a.href = it.link; a.target = '_blank'; a.rel = 'noopener';
      h2.appendChild(a);
    } else h2.textContent = it.name;
    body.appendChild(h2);
    if (it.reason) body.appendChild(el('p', 'desc', it.reason));

    card.append(img, body);
    grid.appendChild(card);
  }
  summary.textContent = `${list.length} item${list.length === 1 ? '' : 's'}`;
}

document.getElementById('sort').addEventListener('change', e => { state.sort = e.target.value; render(); });

fetch('donotget.csv')
  .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
  .then(text => { state.items = toItems(parseCSV(text)); render(); })
  .catch(() => {
    grid.textContent = '';
    grid.appendChild(el('p', 'empty', 'Could not load donotget.csv. Open this page from your GitHub Pages link or a local server, not by double-clicking the file.'));
  });