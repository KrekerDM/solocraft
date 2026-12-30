(() => {
  'use strict';
  const root = document.querySelector('[data-sieve]');
  if (!root) return;
  const TAG = document.currentScript.src.split('?')[1], HOME = new URL('.', document.currentScript.src).href;
  const lang = document.documentElement.lang, still = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (q) => root.querySelector(q), $$ = (q) => [...root.querySelectorAll(q)];
  const words = JSON.parse(root.dataset.sieve), rules = new Intl.PluralRules(lang);
  const count = (n) => { const f = words.things.split('|'), k = { one: 0, few: 1, many: 2, other: f.length - 1 }[rules.select(n)]; return n.toLocaleString(lang).replace(/\u00a0/g, '\u202f') + '\u00a0' + f[k]; };
  const field = $('.sieve-name input'), funnel = $('.sieve-name img'), sum = $('[data-sum]'), found = $('.sieve-found'), long = $('.sieve-long'), tip = $('.sieve-tip'), copy = $('[data-copy]');
  const up = $$('.sieve-up .slot'), down = $$('.sieve-down .slot'), things = $$('.sieve-thing'), MOST = +field.maxLength;
  let names = new Map(things.map((n) => [n.dataset.id, n.getAttribute('aria-label')])), whole = false, wait = 0, falling = 0;

  const parts = (text) => text.toLowerCase().split('|').map((w) => w.trim()).filter(Boolean);
  const split = (w) => (w.length > 1 && w[1] === ':' ? [w[0], w.slice(2)] : ['', w]);
  const read = (list) => {
    const yes = [], no = [];
    for (const w of list) {
      const [kind, rest] = split(w);
      if (kind === 's') yes.push((id) => id.startsWith(rest));
      else if (kind === 'c') yes.push((id) => id.includes(rest));
      else if (kind === 'x') no.push((id) => id === rest);
      else if (kind === 'n') no.push((id) => id.includes(rest));
      else yes.push((id) => id === w);
    }
    return (id) => !no.some((f) => f(id)) && (!yes.length || yes.some((f) => f(id)));
  };

  function fly(n, slot, below) {
    const a = n.getBoundingClientRect(), c = funnel.getBoundingClientRect();
    slot.append(n);
    n.dataset.below = below ? '1' : '';
    if (still.matches || !a.width) return;
    const b = n.getBoundingClientRect(), to = (r) => `translate(${r.left - b.left}px, ${r.top - b.top}px)`;
    n.classList.add('fly');
    n.animate([{ transform: to(a) }, { transform: to(c), offset: .5 }, { transform: 'none' }], { duration: below ? 480 : 260, easing: `steps(${below ? 12 : 6})` }).finished.then(() => n.classList.remove('fly'), () => {});
  }
  function pour() {
    clearInterval(falling);
    const pass = read(parts(field.value));
    things.forEach((n, i) => { if (n.dataset.below && !pass(n.dataset.id)) fly(n, up[i], false); });
    const next = things.filter((n) => !n.dataset.below && pass(n.dataset.id));
    const one = () => { const n = next.shift(); if (n) fly(n, down.find((s) => !s.firstElementChild), true); if (!next.length) clearInterval(falling); };
    if (still.matches) while (next.length) one(); else { one(); falling = setInterval(one, 130); }
  }

  const list = (ids) => { const all = [...new Set(ids.map((id) => names.get(id)))].sort((a, b) => a.length - b.length); return all.length > 8 ? all.slice(0, 7).join(', ') + ' ' + words.more.replace('{n}', (all.length - 7).toLocaleString(lang)) : all.join(', ') + '.'; };
  function tell() {
    const have = parts(field.value), pass = read(have), ids = [...names.keys()], yes = ids.filter(pass), no = ids.length - yes.length;
    const lost = whole ? have.map(split).filter(([kind, w]) => (!kind || kind === 'x') && !names.has(w)).map(([, w]) => words.lost.replace('{w}', w)) : [];
    const say = !have.length ? words.free : !yes.length ? words.none : !no ? words.all : yes.length > no ? words.but.replace('{n}', count(no)).replace('{list}', list(ids.filter((id) => !pass(id)))) : words.some.replace('{n}', count(yes.length)).replace('{list}', list(yes));
    sum.textContent = [say, ...lost].join(' ');
    long.textContent = words.long.replace('{n}', field.value.length).replace('{most}', MOST);
    root.classList.toggle('full', field.value.length >= MOST);
  }

  const plain = (s) => s.toLowerCase().replace(/ё/g, 'е');
  const spot = () => { const at = field.selectionStart ?? field.value.length, a = field.value.lastIndexOf('|', at - 1) + 1, b = field.value.indexOf('|', at); return [a, b < 0 ? field.value.length : b]; };
  function hint() {
    const [a, b] = spot(), [kind, w] = split(field.value.slice(a, b).trim()), q = plain(w), own = /[^\x00-\x7f]/.test(q);
    let best = [];
    if (whole && q.length > 1 && !names.has(w.toLowerCase()) && (own || !'scn'.includes(kind || '-'))) {
      const rank = ([id, name]) => { const t = plain(name), i = t.indexOf(q), j = id.indexOf(q.replace(/ /g, '_')); return i === 0 || j === 0 ? 0 : i > 0 && t[i - 1] === ' ' || j > 0 ? 1 : i > 0 ? 2 : 3; };
      best = [...names].map((r) => [rank(r), r]).filter(([k]) => k < 3).sort((x, y) => x[0] - y[0] || x[1][1].length - y[1][1].length).slice(0, 6).map(([, r]) => r);
    }
    found.replaceChildren(...best.map(([id, name]) => {
      const li = document.createElement('li'), n = document.createElement('button'), code = document.createElement('span');
      n.type = 'button'; code.className = 'mono-inline'; code.textContent = id;
      n.append(name + ' ', code);
      n.addEventListener('click', () => { const put = (kind && !own ? kind + ':' : kind === 'x' ? 'x:' : '') + id; write(field.value.slice(0, a) + put + field.value.slice(b)); field.focus(); });
      li.append(n);
      return li;
    }));
    found.hidden = !best.length;
  }
  function write(text) {
    if (text.length > MOST) { sum.textContent = words.full.replace('{most}', MOST); return false; }
    field.value = text;
    change(0);
    return true;
  }
  function change(ms) { clearTimeout(wait); tell(); hint(); wait = setTimeout(pour, ms); }

  function toggle(id) {
    let have = parts(field.value);
    const goes = () => read(have)(id);
    if (goes()) {
      have = have.filter((w) => w !== id);
      if (goes()) have.push('x:' + id);
    } else {
      have = have.filter((w) => w !== 'x:' + id);
      const bars = have.filter((w) => w.startsWith('n:') && id.includes(w.slice(2)));
      if (bars.length) have = have.filter((w) => !bars.includes(w)).concat(things.map((n) => n.dataset.id).filter((t) => t !== id && bars.some((w) => t.includes(w.slice(2)))).map((t) => 'x:' + t));
      if (!goes()) have.push(id);
    }
    write(have.join('|'));
  }
  const show = (n) => {
    tip.replaceChildren(n.getAttribute('aria-label'), Object.assign(document.createElement('span'), { textContent: 'minecraft:' + n.dataset.id }));
    tip.hidden = false;
    const a = n.getBoundingClientRect(), b = tip.offsetParent.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(b.width - w, a.left - b.left + 20)) + 'px';
    tip.style.top = a.top - b.top - tip.offsetHeight - 6 + 'px';
  };
  for (const n of things) {
    n.addEventListener('click', () => { tip.hidden = true; toggle(n.dataset.id); });
    n.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(n); });
    n.addEventListener('focus', () => { if (n.matches(':focus-visible')) show(n); });
    for (const k of ['pointerleave', 'blur']) n.addEventListener(k, () => { tip.hidden = true; });
  }
  field.addEventListener('input', () => change(350));
  for (const k of ['click', 'keyup']) field.addEventListener(k, hint);
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !found.hidden) { e.preventDefault(); found.querySelector('button').click(); } });
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(field.value); copy.textContent = words.copied; } catch { field.select(); }
    setTimeout(() => { copy.textContent = words.copy; }, 1600);
  });
  for (const cell of document.querySelectorAll('[data-names] tbody .mono-inline')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sieve-try'; b.textContent = cell.textContent;
    b.addEventListener('click', () => { write(b.textContent); const r = root.getBoundingClientRect(); if (r.bottom < 200 || r.top > innerHeight - 200) root.scrollIntoView({ block: 'center' }); });
    cell.replaceWith(b);
  }

  root.hidden = false;
  tell();
  const seen = new IntersectionObserver((on) => {
    if (!on.some((q) => q.isIntersecting)) return;
    seen.disconnect();
    pour();
    fetch(`${HOME}things-${lang}.json${TAG ? '?' + TAG : ''}`).then((r) => { if (!r.ok) throw new Error('things ' + r.status); return r.json(); }).then((rows) => { names = new Map(rows); whole = true; tell(); hint(); }).catch((e) => console.error(e));
  }, { threshold: .4 });
  seen.observe(root);
  root.sieve = { write, toggle, get names() { return names; } };
})();
