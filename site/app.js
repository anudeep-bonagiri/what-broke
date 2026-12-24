const $ = id => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
const day = s => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const pct = x => Math.round(x * 100) + '%';
const STEP = 6;
let D, names, rows, open = null, card = null, shown = STEP;

const at = (cls, x, w) => { const s = el('span', cls); s.style.setProperty('--x', x); s.style.setProperty('--w', w); return s; };
const words = () => $('q').value.toLowerCase().split(/\s+/).filter(Boolean);

function detail(c) {
  const d = el('div', 'detail');
  if (!c.sure) d.append(el('p', 'either', `Not sure. One reading said "${names[c.main].toLowerCase()}", the other "${names[c.second].toLowerCase()}".`));
  d.append(el('p', '', c.what));
  if (c.quote) d.append(el('blockquote', '', c.quote.replace(/\*\*|`/g, '')));
  const a = el('a', '', `Read ${c.author}'s post`); a.href = c.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  d.append(a); return d;
}

function kid(c) {
  const li = el('li', 'kid'), b = el('button', ''), track = el('span', 'track', at('tick', c.at / D.posts, 1 / D.posts));
  track.setAttribute('aria-hidden', 'true');
  b.type = 'button'; b.dataset.card = c.id; b.setAttribute('aria-expanded', card === c.id);
  b.append(el('span', 't', c.title), el('span', 'by', `${c.author}, ${day(c.date)}`), track);
  li.append(b); if (card === c.id) li.append(detail(c)); return li;
}

function draw() {
  const w = words(), found = c => w.every(x => c.text.includes(x));
  let total = 0;
  $('bars').className = w.length ? 'searching' : '';
  for (const r of rows) {
    const hit = w.length ? r.cards.filter(found) : r.cards, isOpen = open === r.id && hit.length > 0; total += hit.length;
    r.li.classList.toggle('none', !hit.length);
    r.n.textContent = hit.length;
    r.button.setAttribute('aria-expanded', isOpen); r.button.disabled = !hit.length;
    r.track.replaceChildren(r.fill, ...(w.length ? hit.map(c => at('tick', c.at / D.posts, 1 / D.posts)) : []));
    r.li.querySelectorAll('.kids,.more').forEach(e => e.remove());
    if (!isOpen) continue;
    r.li.append(el('ul', 'kids', ...hit.slice(0, shown).map(kid)));
    if (hit.length > shown) { const m = el('button', 'more', `Show ${Math.min(20, hit.length - shown)} more`); m.type = 'button'; m.dataset.more = 1; r.li.append(m); }
  }
  $('count').textContent = !w.length ? 'Open a row to see its posts.' : total ? `${total} ${total === 1 ? 'post matches' : 'posts match'}, lit up below.` : 'No post matches. Try one word from the title.';
}

function build() {
  const kinds = [...D.categories].sort((a, b) => (a.id === 'other') - (b.id === 'other') || b.sure - a.sure).map(c => ({ id: c.id, name: c.name }));
  let n = 0;
  rows = [...kinds, { id: 'unsure', name: 'Not sure, its two readings disagreed' }].map(k => {
    const cards = D.cards.filter(c => k.id === 'unsure' ? !c.sure : c.sure && c.main === k.id), x = n;
    cards.forEach(c => { c.at = n++; c.row = k.id; });
    const fill = at('fill', x / D.posts, cards.length / D.posts), track = el('span', 'track', fill), num = el('span', 'n'), button = el('button', 'bar', el('span', 'caret'), el('span', 'name', k.name), num, track);
    track.style.setProperty('--x0', x / D.posts);
    button.type = 'button'; button.dataset.row = k.id;
    return { id: k.id, cards, fill, track, n: num, button, li: el('li', k.id === 'unsure' ? 'row unsure' : 'row', button) };
  });
  const most = Math.max(...rows.map(r => r.cards.length));
  rows.forEach(r => r.track.style.setProperty('--k', D.posts / most));
  $('top').textContent = `Most common: ${rows.slice(0, 2).map(r => `${r.id === 'silent_tool' ? 'a tool failed quietly' : r.id === 'wasted_tokens' ? 'too much text sent to the model' : r.name.toLowerCase()} (${r.cards.length})`).join(' and ')}.`;
  $('bars').replaceChildren(...rows.map(r => r.li));
}

$('bars').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  let again;
  if (b.dataset.row) { open = open === b.dataset.row ? null : b.dataset.row; card = null; shown = STEP; again = `[data-row="${b.dataset.row}"]`; }
  else if (b.dataset.card) { const id = +b.dataset.card; card = card === id ? null : id; again = `[data-card="${id}"]`; history.replaceState(null, '', card ? '#' + card : location.pathname); }
  else { again = null; shown += 20; }
  draw(); if (again) document.querySelector(again)?.focus({ preventScroll: true });
};

function skyline() {
  const L = D.cards.map(c => c.len).sort((a, b) => b - a), top = L[0], stop = D.first_run.stop, svg = $('cols');
  svg.setAttribute('viewBox', `0 0 ${L.length} ${top}`);
  const shape = (cls, f) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('class', cls); p.setAttribute('d', L.map(f).join('')); svg.append(p); };
  shape('read', (n, i) => `M${i} 0h.72v${Math.min(n, stop)}h-.72z`);
  shape('unread', (n, i) => n > stop ? `M${i} ${stop}h.72v${n - stop}h-.72z` : '');
  $('cut').style.top = `${stop / top * 100}%`;
  const say = run => {
    $('skyline').dataset.run = run;
    $('switch').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.run === run));
    $('missed').textContent = run === 'first'
      ? `Its first run stopped partway through ${D.first_run.cut} of these ${D.posts} posts and never saw ${pct(D.first_run.missed)} of the text. It still filled in a card for every one. That makes it a "${names.bad_data.toLowerCase()}" bug: cut off before the model saw it.`
      : `Now it gets the post in pages, and a card is refused until every page is read. All ${D.posts} posts were read to the end.`;
  };
  $('switch').onclick = e => { const b = e.target.closest('button'); if (b) say(b.dataset.run); }; say('first');
}

fetch('cards.json').then(r => { if (!r.ok) throw r.status; return r.json(); }).then(d => {
  D = d; names = Object.fromEntries(d.categories.map(c => [c.id, c.name]));
  d.cards.forEach(c => { c.text = `${c.title} ${c.author} ${c.what} ${c.quote} ${names[c.main]}`.toLowerCase(); });
  $('n-posts').textContent = d.posts; build(); skyline();
  $('unsure-note').replaceChildren(el('span', 'wide', 'Each bar starts where the last one ended, like spans in a trace. '), `The agent read every post twice. Only the ${d.sure} where it gave the same answer both times are counted by kind.`);
  const e = d.example, c = d.check, v = d.versions;
  $('v1-share').textContent = pct(e.v1.share); $('v2-share').textContent = 'all'; $('v1-what').textContent = e.v1.what; $('v2-what').textContent = e.v2.what;
  $('ex-link').textContent = e.title; $('ex-link').href = e.url;
  $('twist').textContent = `On ${c.posts} test posts it named the same main problem as a stronger model ${v.same[0]} times before the fix and ${v.same[1]} times after. It corrected ${v.fixed} answers and broke ${v.broke}. What helped was asking twice.`;
  $('checks').replaceChildren(...[[c.agree.right, c.agree.n, 'matched when its two readings agreed'], [c.not_sure.first_answer_right, c.not_sure.n, 'first answers matched when they disagreed']].map(([a, n, text]) => {
    const cells = el('div', 'cells', ...Array.from({ length: n }, (_, i) => el('i', i < a ? 'on' : ''))); cells.setAttribute('aria-hidden', 'true');
    return el('li', '', el('b', '', `${a} of ${n}`), text, cells);
  }));
  $('read-on').textContent = `Posts up to ${day(d.read_on)}, 2026.`;
  $('q').oninput = () => { card = null; shown = STEP; const w = words(); open = w.length ? (rows.find(r => r.cards.some(c => w.every(x => c.text.includes(x)))) || {}).id ?? null : null; draw(); };
  const linked = d.cards.find(c => c.id === +location.hash.slice(1));
  if (linked) { open = linked.row; card = linked.id; shown = Math.max(STEP, rows.find(r => r.id === open).cards.indexOf(linked) + 1); }
  draw(); if (linked) document.querySelector(`[data-card="${card}"]`).scrollIntoView({ block: 'center' });
}).catch(() => { $('count').textContent = 'The cards did not load. Reload the page to try again.'; });
