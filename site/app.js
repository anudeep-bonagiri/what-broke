const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const day = s => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const pct = x => Math.round(x * 100) + '%';
const PAGE = 20;
let D, kind = null, shown = PAGE;

function card(c, names) {
  const li = el('li', c.sure ? 'card' : 'card unsure'); li.dataset.id = c.id;
  const a = el('a', 'title', c.title); a.href = c.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  li.append(a, el('p', 'by', `${c.author}, ${day(c.date)}`));
  const k = el('p', c.sure ? 'kind' : 'kind unsure');
  k.textContent = c.sure ? names[c.main] : `Not sure: ${names[c.main]}, or ${names[c.second].toLowerCase()}`;
  li.append(k, el('p', 'what', c.what));
  if (c.quote) li.append(el('blockquote', '', c.quote));
  return li;
}

function draw() {
  const names = Object.fromEntries(D.categories.map(c => [c.id, c.name]));
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = D.cards.filter(c => (!kind || (kind === 'unsure' ? !c.sure : c.sure && c.main === kind)) &&
    words.every(w => `${c.title} ${c.author} ${c.what} ${c.quote} ${names[c.main]}`.toLowerCase().includes(w)));
  $('cards').replaceChildren(...hit.slice(0, shown).map(c => card(c, names)));
  const what = kind === 'unsure' ? ' where the two readings disagreed' : kind ? `: ${names[kind].toLowerCase()}` : '';
  $('count').textContent = hit.length ? `${hit.length} ${hit.length === 1 ? 'entry' : 'entries'}${what}` : 'No entry matches. Try one word from the title.';
  $('more').hidden = hit.length <= shown;
  $('clear').hidden = !kind;
  document.querySelectorAll('#bars button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === kind));
}

function pick(k) { kind = kind === k ? null : k; shown = PAGE; draw(); if (kind) $('find').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }

function bars() {
  const rows = [...D.categories].sort((a, b) => (a.id === 'other') - (b.id === 'other') || b.sure - a.sure).map(c => ({ id: c.id, name: c.name, n: c.sure }));
  rows.push({ id: 'unsure', name: 'Its two readings disagreed', n: D.not_sure });
  // Each bar starts where the one above ended, so the rows step across all the posts read. The axis counts posts, not time.
  const all = rows.reduce((s, r) => s + r.n, 0) || 1; let at = 0;
  $('axis-end').textContent = `${all} posts`;
  $('bars').replaceChildren(...rows.map(r => {
    const li = el('li'), b = el('button', r.id === 'unsure' ? 'bar unsure' : 'bar'); b.type = 'button'; b.dataset.kind = r.id;
    const track = el('span', 'track'), fill = el('span', 'fill');
    fill.style.setProperty('--x', at / all); fill.style.setProperty('--w', r.n / all); at += r.n; track.append(fill);
    b.append(el('span', 'name', r.name), el('span', 'n', r.n), track); b.onclick = () => pick(r.id); li.append(b); return li;
  }));
}

fetch('cards.json').then(r => { if (!r.ok) throw r.status; return r.json(); }).then(d => {
  D = d; const c = d.check, e = d.example;
  $('n-posts').textContent = d.posts;
  bars();
  $('unsure-note').textContent = `The agent gave the same answer twice for ${d.sure} of ${d.posts} posts. Only those are counted by kind. Each bar starts where the last one ended, like spans in a trace.`;
  $('accuracy').textContent = `On ${c.posts} test posts we compared it with a stronger model that read each post in full.`;
  $('checks').replaceChildren(...[[c.agree.right, c.agree.n, 'matched when its two readings agreed', ''], [c.not_sure.first_answer_right, c.not_sure.n, 'first answers matched when they differed', 'unsure']].map(([a, n, text, cls]) => {
    const li = el('li'), p = el('p'), track = el('span', 'track'), fill = el('span', cls ? 'fill ' + cls : 'fill');
    p.append(el('b', '', `${a} of ${n}`), ' ' + text); fill.style.setProperty('--w', n ? a / n : 0); track.setAttribute('aria-hidden', 'true'); track.append(fill);
    li.append(p, track); return li;
  }));
  $('v1-share').textContent = pct(e.v1.share); $('v2-share').textContent = pct(e.v2.share);
  $('v1-bar').style.setProperty('--w', e.v1.share); $('v2-bar').style.setProperty('--w', e.v2.share);
  $('v1-what').textContent = e.v1.what; $('v2-what').textContent = e.v2.what;
  $('ex-link').textContent = e.title; $('ex-link').href = e.url;
  $('twist').textContent = `Reading everything fixed this card. It did not make the agent better overall: on the ${c.posts} test posts it corrected ${d.versions.fixed} answers and broke ${d.versions.broke}. It did reach the failure section in ${d.versions.section[1]} of ${d.versions.section[2]} posts instead of ${d.versions.section[0]}, and every quote is now really in its post.`;
  $('read-on').textContent = `Posts up to ${day(d.read_on)}, 2026.`;
  $('q').oninput = () => { shown = PAGE; draw(); };
  $('more').onclick = () => { shown += PAGE; draw(); };
  $('clear').onclick = () => { kind = null; shown = PAGE; draw(); };
  $('go-find').onclick = ev => { ev.preventDefault(); $('find').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('q').focus({ preventScroll: true }); };
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { $('dock').hidden = es[0].isIntersecting; }).observe($('q'));
  draw();
}).catch(() => { $('count').textContent = 'The cards did not load. Reload the page to try again.'; });
