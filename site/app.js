const $ = id => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
const day = s => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const pct = x => Math.round(x * 100) + '%';
const STEP = 6, PEEK = innerWidth < 832 ? 1 : 2;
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
  const li = el('li', 'kid'), b = el('button', '');
  b.type = 'button'; b.dataset.card = c.id; b.setAttribute('aria-expanded', card === c.id);
  b.append(el('span', 't', c.title), el('span', 'by', `${c.author}, ${day(c.date)}`), el('span', 'did', c.what));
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
    if (hit.length > shown) { const m = el('button', 'more', `Show ${Math.min(20, hit.length - shown)} more of ${hit.length}`); m.type = 'button'; m.dataset.more = 1; r.li.append(m); }
  }
  $('count').textContent = !w.length ? 'Open a row to see its posts, or a post to see its full card.' : total ? `${total} ${total === 1 ? 'post matches' : 'posts match'}, lit up below.` : 'No post matches. Try one word from the title.';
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
    return { id: k.id, name: k.name, cards, fill, track, n: num, button, li: el('li', k.id === 'unsure' ? 'row unsure' : 'row', button) };
  });
  const most = Math.max(...rows.map(r => r.cards.length));
  rows.forEach(r => r.track.style.setProperty('--k', D.posts / most));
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

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function openCard(id) {
  const c = D.cards.find(x => x.id === id); $('q').value = ''; open = c.row; card = id; shown = Math.max(STEP, rows.find(r => r.id === open).cards.indexOf(c) + 1);
  draw(); history.replaceState(null, '', '#' + id);
  const b = document.querySelector(`[data-card="${id}"]`); b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true });
}

// The story: scrolling picks a step, each step gives every page a new place.
function story() {
  const pages = [...D.cards].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id), N = pages.length, stage = $('stage'), wall = $('wall'), panels = [...document.querySelectorAll('.panel')];
  let S = null; try { S = Scene(wall, N); } catch (e) { console.warn(e); }
  if (!S) { document.body.classList.add('flat'); return; }
  const longest = Math.max(...pages.map(c => c.len)), stop = D.first_run.stop, byLen = pages.map((_, i) => i).sort((a, b) => pages[b].len - pages[a].len), ranks = []; byLen.forEach((i, r) => { ranks[i] = r; });
  let step = -1, W, H, wide, box, read = 0;

  const area = () => {
    if (wide) return { x: W * .46, y: H * .1, w: W * .54 - W * .05, h: H * .8 };
    const p = panels[step], top = p.offsetTop + p.offsetHeight + 18; return { x: 18, y: top, w: W - 36, h: H - top - (step === 0 ? 14 : 112) };
  };
  const wallOf = b => {
    const r = wide ? { x: b.x - W * .01, y: -H * .06, w: W * .66, h: H * 1.12 } : { x: -14, y: b.y, w: W + 28, h: H - b.y + 30 };
    let cols = 1; while (Math.ceil(N / cols) * (r.w / cols) / .74 > r.h) cols++;
    const s = r.w / cols; return pages.map((_, i) => [r.x + (i % cols + .5) * s, r.y + (Math.floor(i / cols) + .5) * s / .74, s * .8, s / .74 * .84, 1]);
  };
  const pilesOf = b => {
    const rh = b.h / rows.length, side = wide ? 268 : 0, head = wide ? 0 : 17, lines = wide ? 4 : 2, most = Math.max(...rows.map(r => r.cards.length)), strip = b.w - side - (wide ? 44 : 0), step_ = strip / Math.ceil(most / lines), lh = Math.min((rh - head - (wide ? 10 : 5)) / lines, step_ * 1.7), out = [], where = new Map(pages.map((c, i) => [c.id, i]));
    $('labels').replaceChildren(...rows.flatMap((r, k) => {
      const y = b.y + k * rh, mid = y + head + (rh - head) / 2;
      r.cards.forEach((c, j) => { out[where.get(c.id)] = [b.x + side + (Math.floor(j / lines) + .5) * step_, mid + (j % lines - (lines - 1) / 2) * lh, step_ * .76, lh * .84, k === rows.length - 1 ? (j % 2 ? 1 : 0) : 1]; });
      const name = el('span', '', k === rows.length - 1 ? 'Not sure' : r.name), n = el('span', '', el('b', '', String(r.cards.length)));
      name.style.cssText = `left:${b.x}px;top:${wide ? mid - 9 : y}px`;
      n.style.cssText = wide ? `left:${b.x + side + Math.ceil(r.cards.length / lines) * step_ + 10}px;top:${mid - 8}px` : `right:${W - b.x - b.w}px;top:${y + 1}px`;
      return [name, n];
    })); return out;
  };
  const columnsOf = (b, all) => {
    const w = b.w / N; $('line').style.cssText = `left:${b.x}px;width:${b.w}px;top:${b.y + stop / longest * b.h}px`;
    return pages.map((c, i) => { const h = c.len / longest * b.h; return [b.x + (ranks[i] + .5) * w, b.y + h / 2, Math.max(w * .8, .7), h, all ? 1 : Math.min(1, stop / c.len)]; });
  };
  const touch = matchMedia('(hover: none)').matches; let beat = -1, found = '';
  const say = () => {
    if (Math.floor(read / N * 7) !== beat) { beat = Math.floor(read / N * 7); const c = pages[Math.min(read, N - 1)]; found = c.sure ? `\u201c${c.title.length > 58 ? c.title.slice(0, 56).trim() + '\u2026' : c.title}\u201d ${names[c.main]}.` : found; }
    $('found').textContent = step ? '' : read < N ? found : `${touch ? 'Tap' : 'Point at'} any page to see what broke.`;
    $('says').firstChild.data = [read < N ? `Reading ${read} of ${N}` : `Read all ${N}`, 'Sorted by what broke', 'I only got this far', 'Every page, this time'][step];
  };
  const face = () => {
    const m = document.querySelector('#leaf #mouth path'), p = document.querySelector('#leaf .p'); if (!m) return;
    m.setAttribute('d', step === 2 ? 'M106 116 Q116 107 126 116' : 'M106 110 Q116 120 126 110');
    if (step) p.style.transform = step === 2 ? 'translate(-5px,3px)' : 'translate(4px,0)';
  };
  const show = (n, jump) => {
    step = n; stage.dataset.step = n; panels.forEach((p, i) => { p.classList.toggle('on', i === n); p.inert = i !== n; }); hide(); say(); face();
    box = area(); const middle = [box.x + box.w / 2, box.y + box.h / 2];
    S.go(n === 0 ? wallOf(box) : n === 1 ? pilesOf(box) : columnsOf(box, n === 3), { angle: n === 0 ? (wide ? [.1, .3] : [.16, .1]) : [0, 0], middle, jump: jump || calm });
    if (n) S.skip();
  };
  const at = () => Math.min(3, Math.max(0, Math.floor((scrollY - $('story').offsetTop) / (($('story').offsetHeight - H) / 3.6) + .15)));
  const fit = () => { const w = stage.clientWidth, h = stage.clientHeight; if (w === W && Math.abs(h - H) < 90 && step >= 0) return; W = w; H = h; wide = W >= 832; S.size(W, H); show(at(), true); };

  const tip = $('tip'); let picked = -1;
  function hide() { tip.hidden = true; picked = -1; wall.classList.remove('over'); S.light(null); }
  const point = e => {
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (e.pointerType === 'mouse') S.lean(x / W * 2 - 1, y / H * 2 - 1);
    const i = S.hit(x, y); if (i < 0) return hide(); if (i !== picked) { picked = i; const c = pages[i]; S.light(new Set([i])); tip.children[0].textContent = c.title; tip.children[1].textContent = `${c.author}, ${day(c.date)}`; tip.children[2].textContent = c.what; tip.hidden = false; wall.classList.add('over'); }
    tip.style.left = Math.max(18, Math.min(W - tip.offsetWidth - 18, x + 18)) + 'px'; tip.style.top = Math.max(12, Math.min(H - tip.offsetHeight - 12, y + 18)) + 'px';
  };
  wall.onpointermove = e => { if (e.pointerType === 'mouse') point(e); };
  wall.onpointerleave = e => { if (e.pointerType === 'mouse') hide(); };
  wall.onclick = e => { if (e.pointerType === 'mouse' || e.pointerType === undefined) { if (picked >= 0) openCard(pages[picked].id); } else point(e); };
  tip.onclick = () => { if (picked >= 0) openCard(pages[picked].id); };

  fetch(new URL('leaf.svg', here)).then(r => r.text()).then(s => { $('leaf-art').innerHTML = s; face(); }); // our own drawing, not a stranger's text
  S.watch(n => { read = n; if (step === 0) { say(); const p = document.querySelector('#leaf .p'), b = p && box; if (b) { const a = n / N * 60; p.style.transform = `translate(${Math.sin(a) * 4}px,${n / N * 3 - 1}px)`; } } });
  addEventListener('scroll', () => { const n = at(); if (n !== step) show(n); }, { passive: true });
  addEventListener('resize', fit); new IntersectionObserver(e => S.see(e[0].isIntersecting)).observe(stage);
  fit(); if (calm) S.skip(); document.fonts.ready.then(() => { if (!wide) show(at(), true); });
}

// Two real traces of one post. Starts and lengths, in seconds, are read from the Sentry waterfall.
const RUNS = [
  { name: 'First version', secs: 7.01, share: 'v1', status: 'card taken', spans: [['chat', 0, .818], ['read_post', .818, 0], ['chat', .82, 4.56], ['submit_card', 5.38, 0], ['chat', 5.38, 1.24]] },
  { name: 'After the fix', secs: 5.10, share: 'v2', status: 'card taken', spans: [['chat', 0, 1.06], ['read_post', .82, 0], ['read_post', .97, 0], ['read_post', 1.06, 0], ['chat', 1.06, 2.23], ['submit_card', 3.29, 0], ['chat', 3.29, 1.43]] }];
function replay() {
  const top = 7.01, parts = RUNS.map(r => {
    const e = D.example[r.share], reads = r.spans.filter(s => s[0] === 'read_post').map(s => s[1]), done = r.spans.find(s => s[0] === 'submit_card')[1];
    const pages = [0, 1, 2].map(() => el('i', '')), num = el('span', ''), card = el('p', 'card', e.what);
    const bars = r.spans.map(([n, s, w]) => { const i = el('i', ''), li = el('li', n === 'chat' ? '' : 'tool', n, el('span', 't', i)); i.style.setProperty('--s', s / top); i.style.setProperty('--w', w / top); return { li, i, s, w }; });
    const at = t => {
      bars.forEach(b => { b.li.classList.toggle('no', t < b.s); b.i.style.setProperty('--p', b.w ? Math.min(1, Math.max(0, (t - b.s) / b.w)) : 1); });
      const n = reads.filter(s => t >= s).length, got = r.share === 'v1' ? (n ? e.share : 0) : n / 3; // three pages in all; the first version got one cut at 5,000 characters
      pages.forEach((p, k) => p.style.setProperty('--got', Math.min(1, Math.max(0, got * 3 - k)))); num.textContent = `share_loaded ${got === 1 ? 1 : got.toFixed(2)}`; card.classList.toggle('wait', t < done);
    };
    return { at, node: el('article', 'run', el('h3', '', r.name, num), el('div', 'pages', ...pages), el('ol', 'spans', ...bars.map(b => b.li)), card) };
  });
  $('runs').replaceChildren(...parts.map(p => p.node)); parts.forEach(p => p.at(99));
  let run = 0; $('play').onclick = () => { const id = ++run, t0 = performance.now(); if (calm) return parts.forEach(p => p.at(99)); const tick = now => { if (id !== run) return; const t = (now - t0) / 1000; parts.forEach(p => p.at(t)); if (t < top + .2) requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
}

const here = document.currentScript.src;
fetch(new URL('cards.json', here)).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(d => {
  D = d; names = Object.fromEntries(d.categories.map(c => [c.id, c.name]));
  d.cards.forEach(c => { c.text = `${c.title} ${c.author} ${c.what} ${c.quote} ${names[c.main]}`.toLowerCase(); });
  build();
  const n = { posts: d.posts, first: `${rows[0].name.toLowerCase()} (${rows[0].cards.length})`, second: `${rows[1].name.toLowerCase()} (${rows[1].cards.length})`, missed: pct(d.first_run.missed), read: d.posts };
  document.querySelectorAll('[data-n]').forEach(e => { e.textContent = n[e.dataset.n]; });
  const e = d.example, c = d.check, v = d.versions;
  $('ex-link').textContent = e.title; $('ex-link').href = e.url; replay();
  $('twist').textContent = `On ${c.posts} test posts it named the same main problem as a stronger model ${v.same[0]} times before the fix and ${v.same[1]} times after. It corrected ${v.fixed} answers and broke ${v.broke}. What helped was asking twice.`;
  $('checks').replaceChildren(...[[c.agree.right, c.agree.n, 'matched when its two readings agreed'], [c.not_sure.first_answer_right, c.not_sure.n, 'first answers matched when they disagreed']].map(([a, n, text]) => {
    const cells = el('div', 'cells', ...Array.from({ length: n }, (_, i) => el('i', i < a ? 'on' : ''))); cells.setAttribute('aria-hidden', 'true');
    return el('li', '', el('b', '', `${a} of ${n}`), text, cells);
  }));
  $('read-on').textContent = `Posts up to ${day(d.read_on)}, 2026.`;
  $('q').oninput = () => { card = null; shown = STEP; const w = words(); open = w.length ? (rows.find(r => r.cards.some(c => w.every(x => c.text.includes(x)))) || {}).id ?? null : null; draw(); };
  document.querySelector('.go').onclick = () => setTimeout(() => $('q').focus({ preventScroll: true }), 60);
  open = rows[0].id; shown = PEEK; draw(); story();
  const linked = d.cards.find(c => c.id === +location.hash.slice(1)); if (linked) openCard(linked.id);
}).catch(e => { console.error(e); $('count').textContent = 'The cards did not load. Reload the page to try again.'; });
