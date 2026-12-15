// wishlist.csv has no header row. Columns, in this order:
//   1 image     file name inside images/ (".png" is added if missing)
//   2 name      "Item name (https://link)" - the link in brackets is optional
//   3 desc      short description
//   4 type      want or need  (only shown when the page is opened with ?owner)
//   5 price     a number, optionally followed by a note, e.g. 140.8 ( 10% off with membership)
//   6 discount  y, n or some

const OWNER = new URLSearchParams(location.search).has('owner');
const state = { items: [], mode: 'recommended' };
const grid = document.getElementById('grid');
const summary = document.getElementById('summary');
const filterSelect = document.getElementById('filter');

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
  // skip a header row if there is one
  if (rows.length && /^(image|img|id)\b/i.test(rows[0][0].trim())) rows = rows.slice(1);

  return rows.map(r => {
    const c = i => (r[i] || '').trim();

    let image = c(0);
    if (image && !/\.(png|jpe?g|webp|gif)$/i.test(image) && !/^(https?:|data:)/i.test(image)) image += '.png';
    if (image && !/^(https?:|data:|\/|images\/)/i.test(image)) image = 'images/' + image;

    let name = c(1), link = '';
    const m = name.match(/\((https?:\/\/[^\s)]+)\)\s*$/);
    if (m) { link = m[1]; name = name.slice(0, m.index).trim(); }

    const t = c(3).toLowerCase();
    const type = t.includes('need') ? 'need' : t.includes('want') ? 'want' : 'other';

    const priceText = c(4);
    const pm = priceText.match(/^\s*\$?\s*([0-9][0-9,]*\.?[0-9]*)/);
    const price = pm ? parseFloat(pm[1].replace(/,/g, '')) : null;
    const nm = priceText.match(/\(([^)]*)\)/);
    const note = nm ? nm[1].trim() : '';

    const d = c(5).toLowerCase();
    const discount = d.startsWith('y') ? 'yes' : d.startsWith('s') ? 'some' : 'no';

    return { image, name: name || 'Untitled item', link, desc: c(2), type, price, note, discount };
  });
}

function placeholder(name) {
  const letter = (name[0] || '?').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="100%" height="100%" fill="#c9d3c4"/><text x="50%" y="58%" font-family="Georgia" font-size="96" fill="#22302a" text-anchor="middle">${letter}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const money = n => '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const typeRank = { need: 0, want: 1, other: 2 };
const saleRank = { yes: 0, some: 1, no: 2 };

function visible() {
  const mode = state.mode;
  const list = state.items.filter(i => {
    if (mode === 'sale') return i.discount !== 'no';
    if (mode === 'need' || mode === 'want') return i.type === mode;
    return true;
  });
  // items without a price always go last
  const lowKey = i => i.price === null ? Infinity : i.price;
  const highKey = i => i.price === null ? -Infinity : i.price;
  return [...list].sort((a, b) => {
    if (mode === 'low') return lowKey(a) - lowKey(b);
    if (mode === 'high') return highKey(b) - highKey(a);
    // recommended (also used by the filters): needs first, then items on sale, then cheapest
    return typeRank[a.type] - typeRank[b.type]
        || saleRank[a.discount] - saleRank[b.discount]
        || lowKey(a) - lowKey(b);
  });
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function render() {
  const list = visible();
  grid.textContent = '';
  if (!list.length) grid.appendChild(el('p', 'empty', 'No items to show.'));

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

    if (it.desc) body.appendChild(el('p', 'desc', it.desc));

    body.appendChild(el('div', 'price', it.price === null ? 'Price not listed' : money(it.price)));
    if (it.note) body.appendChild(el('div', 'note', it.note));

    const tags = el('div', 'tags');
    if (it.discount === 'yes') tags.appendChild(el('span', 'badge sale', 'On sale'));
    if (it.discount === 'some') tags.appendChild(el('span', 'badge some', 'Some items on sale'));
    if (OWNER) tags.appendChild(el('span', 'badge ' + it.type, it.type === 'need' ? 'Need' : it.type === 'want' ? 'Want' : 'Unsorted'));
    if (tags.children.length) body.appendChild(tags);

    card.append(img, body);
    grid.appendChild(card);
  }

  const known = list.filter(i => i.price !== null);
  const total = known.reduce((s, i) => s + i.price, 0);
  summary.textContent = `${list.length} item${list.length === 1 ? '' : 's'}` + (known.length ? ` · ${money(total)} listed` : '');
}

if (OWNER) {
  for (const [value, label] of [['need', 'Needs only'], ['want', 'Wants only']]) {
    const o = el('option', '', label);
    o.value = value;
    filterSelect.appendChild(o);
  }
}
filterSelect.addEventListener('change', e => { state.mode = e.target.value; render(); });

fetch('wishlist.csv')
  .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
  .then(text => { state.items = toItems(parseCSV(text)); render(); })
  .catch(() => {
    grid.textContent = '';
    grid.appendChild(el('p', 'empty', 'Could not load wishlist.csv. Open this page from your GitHub Pages link or a local server, not by double-clicking the file.'));
  });