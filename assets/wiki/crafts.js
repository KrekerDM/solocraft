(() => {
  'use strict';
  const root = document.querySelector('[data-bench]');
  if (!root) return;
  const d = JSON.parse(root.dataset.bench), w = d.say, still = matchMedia('(prefers-reduced-motion: reduce)');
  const all = (q, n = root) => [...n.querySelectorAll(q)], one = (q, n = root) => n.querySelector(q);
  const make = (cls, tag = 'span', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const spot = Object.fromEntries(d.order.map((k, i) => [k, i]));
  const icon = (k) => { const n = make('bench-icon', 'i'); n.style.setProperty('--x', spot[k] % 16); n.style.setProperty('--y', spot[k] >> 4); return n; };

  const pattern = (c) => {
    const at = c.flatMap((k, i) => (k ? [[i % 3, Math.floor(i / 3)]] : []));
    if (!at.length) return '';
    const [x0, y0] = [0, 1].map((a) => Math.min(...at.map((p) => p[a]))), [x1, y1] = [0, 1].map((a) => Math.max(...at.map((p) => p[a])));
    let out = '';
    for (let y = y0; y <= y1; y++) { for (let x = x0; x <= x1; x++) out += (c[y * 3 + x] || '.') + ' '; out += '/'; }
    return out;
  };
  const mirror = (c) => c.map((_, i) => c[Math.floor(i / 3) * 3 + 2 - i % 3]);
  const pile = (c) => c.filter(Boolean).sort().join(' ');
  for (const r of d.recipes) r.key = r.loose ? pile(r.cells) : pattern(r.cells);
  const find = (c) => { const shape = pattern(c), back = pattern(mirror(c)), set = pile(c); return d.recipes.find((r) => (r.loose ? r.key === set : r.key === shape || r.key === back)) || null; };
  const tally = (c) => { const n = new Map(); for (const k of c) if (k) n.set(k, (n.get(k) || 0) + 1); return n; };
  const holds = (r, need) => { const has = tally(r.cells); return [...need].every(([k, n]) => (has.get(k) || 0) >= n); };

  const s = { cells: d.recipes[0].cells.slice(), hand: null, page: 'book' };
  const cells = all('[data-cell]'), out = one('[data-out]'), said = one('.bench-say'), need = one('[data-need]'), books = all('[data-recipe]'), things = all('[data-item]'), tabs = all('[data-tab]'), held = make('bench-hand');
  held.hidden = true;
  document.body.append(held);
  let play = null, mouse = false;

  const slot = (r) => {
    const b = make('slot', 'button');
    b.type = 'button'; b.dataset.recipe = r.id; b.setAttribute('aria-label', r.title); b.title = r.title;
    b.append(icon(r.out));
    if (r.n > 1) b.append(make('', 'b', r.n));
    b.addEventListener('click', () => open(r));
    return b;
  };
  const shelf = (text, list) => {
    if (!list.length) return [make('', 'p', w.useless)];
    const n = make('bench-shelf', 'div');
    n.append(...list.map(slot));
    return [make('', 'p', text), n];
  };

  function tell(r) {
    const some = s.cells.some(Boolean);
    need.replaceChildren(...[...tally(s.cells)].map(([k, n]) => { const li = make('', 'li'); li.append(icon(k), `${r?.wide?.includes(k) ? d.any[k] : d.names[k]} ×\u00a0${n}`); return li; }));
    if (r) {
      const more = r.link ? make('', 'p') : null;
      if (more) { const a = make('', 'a', w.more); a.href = r.link; more.append(a); }
      said.replaceChildren(make('bench-title', 'p', r.title), make('label', 'p', r.tag), make('', 'p', r.text), ...more ? [more] : []);
    } else if (some) {
      const fits = d.recipes.filter((x) => holds(x, tally(s.cells)));
      said.replaceChildren(...fits.length ? shelf(w.fits, fits) : [make('', 'p', w.none)]);
    } else if (s.hand) said.replaceChildren(make('bench-title', 'p', d.names[s.hand]), ...shelf(w.uses, d.recipes.filter((x) => x.cells.includes(s.hand))));
    else said.replaceChildren(make('', 'p', w.hint));
  }

  function paint() {
    const r = find(s.cells);
    cells.forEach((b, i) => {
      const k = s.cells[i];
      b.replaceChildren(...k ? [icon(k)] : []);
      b.setAttribute('aria-label', `${fill(w.cell, { n: i + 1 })}: ${k ? d.names[k] : w.free}`);
      b.title = k ? d.names[k] : '';
    });
    out.replaceChildren(...r ? [icon(r.out), ...r.n > 1 ? [make('', 'b', r.n)] : []] : []);
    out.setAttribute('aria-label', `${w.out}: ${r ? r.title : w.free}`);
    books.forEach((b) => b.classList.toggle('on', !!r && b.dataset.recipe === r.id));
    things.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.item === s.hand)));
    held.hidden = !s.hand || !mouse;
    if (s.hand) held.replaceChildren(icon(s.hand));
    tell(r);
    play?.lay(s.cells, r);
  }

  const open = (r) => { s.hand = null; s.cells = r.cells.slice(); paint(); };
  const grab = (k) => { s.hand = s.hand === k ? null : k; if (s.hand && find(s.cells)) s.cells = Array(9).fill(null); paint(); };
  const put = (i) => { const was = s.cells[i]; if (!was && !s.hand) return; s.cells[i] = was === s.hand ? null : s.hand; if (!s.hand) s.hand = was; paint(); };
  const turn = (page) => { s.page = page; tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === page))); all('[data-page]').forEach((n) => { n.hidden = n.dataset.page !== page; }); };

  books.forEach((b) => { b.title = b.getAttribute('aria-label'); b.addEventListener('click', () => open(d.recipes.find((r) => r.id === b.dataset.recipe))); });
  things.forEach((b) => { b.title = b.getAttribute('aria-label'); b.addEventListener('click', () => grab(b.dataset.item)); });
  cells.forEach((b, i) => b.addEventListener('click', () => put(i)));
  tabs.forEach((b) => b.addEventListener('click', () => turn(b.dataset.tab)));
  one('[data-clear]').addEventListener('click', () => { s.hand = null; s.cells = Array(9).fill(null); paint(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && s.hand) { s.hand = null; paint(); } });
  for (const type of ['pointermove', 'pointerdown']) addEventListener(type, (e) => { mouse = e.pointerType === 'mouse'; held.hidden = !s.hand || !mouse; held.style.transform = `translate(${e.clientX + 6}px, ${e.clientY + 8}px)`; }, true);

  for (const card of document.querySelectorAll('.recipe[id]')) {
    const r = d.recipes.find((x) => x.id === card.id);
    if (!r) continue;
    const b = make('bench-lay', 'button', w.show);
    b.type = 'button';
    b.addEventListener('click', () => { turn('book'); open(r); root.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); });
    card.lastElementChild.append(b);
  }

  const PITCH = 3, TOP = 16, FLY = .5, STEP = .07, RISE = .55, TILT = .62;
  const ease = (u) => 1 - (1 - u) ** 3, soft = (u) => u * u * (3 - 2 * u), mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

  function stage(scene) {
    const { Industry } = window, { mul, place, spin, frame } = Industry, { beast, view } = scene.beast, { goods, spots, bones } = beast.data, k = beast.k;
    const at = Object.fromEntries(bones.map(([n], i) => [n, i])), room = bones.flatMap(([n], i) => (n.startsWith('it_') || n === 'lid' ? [] : [i]));
    const size = (s) => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]), LIE = mul(spin('x', Math.PI / 2), spin('y', Math.PI));
    let now = 0, laid = [], leaving = [], made = null, gone = null, lid = 0, busy = 0, over = null;

    const mesh = (key, m) => { const i = at['it_' + key], shine = goods[key][3] && .5 + .5 * Math.sin(now * 2.4); return { m: beast.parts[i], at: mul(m, beast.world[i].at), dye: shine ? [1 - .16 * shine, 1 - .3 * shine, 1, 0] : [1, 1, 1, 0] }; };
    const home = (i) => [(1 - i % 3) * PITCH, TOP + .02, (1 - Math.floor(i / 3)) * PITCH];
    const look = (key, small) => { const [flat, big] = goods[key]; return (small ? flat ? 2.9 : 2.15 : flat ? 8.2 : 7) / big; };

    const item = (t, u) => {
      const [flat, big, tall] = goods[t.key], e = ease(u), q = look(t.key, true) * (.45 + .55 * e), p = mix(spots.chest, home(t.i), e), roll = (1 - e) * 5;
      p[1] += Math.sin(Math.PI * e) * 8 + big * q * tall / 2;
      return mesh(t.key, mul(mul(place(p[0] * k, p[1] * k, p[2] * k), mul(spin('z', roll * .3), spin('y', roll))), mul(flat ? LIE : spin('y', 0), size(q))));
    };
    const result = (key, u, spinning) => {
      const e = ease(Math.min(1, u)), slim = view.cv.clientWidth < 480, full = look(key, false) * (slim ? .85 : 1), q = full * (.15 + .85 * e), [flat, big, tall] = goods[key], half = big * full * (flat ? .5 : tall * .5 + .18);
      const [bx, by, bz] = spots.barrel, p = mix([0, TOP + 1, 0], slim ? [0, 25 + Math.sin(spinning * 1.7) * .35, 7.4] : [bx, by + half + .9 + Math.sin(spinning * 1.7) * .35, bz], e);
      p[1] += Math.sin(Math.PI * e) * 5;
      return mesh(key, mul(place(p[0] * k, p[1] * k, p[2] * k, mul(spin('x', TILT), spin('y', (flat ? Math.PI : 0) + .5 + spinning * .8))), size(q)));
    };
    const clock = () => (still.matches ? 0 : Math.max(now, performance.now() / 1000));

    beast.draw = () => {
      const items = room.filter((i) => beast.parts[i]).map((i) => ({ m: beast.parts[i], at: beast.world[i].at }));
      const c = spots.lid.map((v) => v * k), a = lid * 78 * Math.PI / 180;
      items.push({ m: beast.parts[at.lid], at: mul(beast.world[at.chest].at, mul(mul(place(...c), spin('x', a)), place(...c.map((v) => -v)))) });
      for (const t of laid) { const u = (now - t.from) / FLY; if (u > 0 || still.matches) items.push(item(t, still.matches ? 1 : Math.min(1, u))); }
      for (const t of leaving) { const u = (now - t.from) / (FLY * .8); if (u < 1) items.push(item(t, 1 - soft(Math.max(0, u)))); }
      if (gone && now < gone.from + .2) items.push(result(gone.key, 1 - (now - gone.from) / .2, now - gone.since));
      if (made && (still.matches || now > made.from)) items.push(result(made.key, still.matches ? 1 : (now - made.from) / RISE, still.matches ? 0 : now - made.from));
      return items;
    };
    Object.defineProperty(beast, 'items', { get: () => beast.draw() });

    const before = view.o.before;
    view.o.before = (v, tick) => {
      now = tick / 20;
      before(v, tick);
      leaving = leaving.filter((t) => now < t.from + FLY * .8);
      const want = !still.matches && now < busy ? 1 : 0;
      lid += (want - lid) * .16;
    };

    play = {
      lay(list, r) {
        const next = [];
        let wait = 0, n = 0;
        now = clock();
        for (const t of laid) if (list[t.i] !== t.key && !still.matches) leaving.push({ ...t, from: now + .03 * wait++ });
        const hold = wait ? .22 : 0;
        list.forEach((key, i) => {
          if (!key) return;
          const was = laid.find((t) => t.i === i && t.key === key);
          next.push(was || { i, key, from: now + hold + STEP * n++ });
        });
        laid = next;
        const last = Math.max(now, ...laid.map((t) => t.from + FLY)), same = made && r && made.id === r.id && !n;
        if (!same) {
          if (made && now > made.from && !still.matches) gone = { key: made.key, from: now, since: made.from };
          made = r ? { id: r.id, key: r.out, from: last + .1 } : null;
        }
        if (n || wait) busy = last - .1;
        view.touch();
      },
      again() { laid = []; made = null; this.lay(s.cells, find(s.cells)); },
    };

    const under = (e) => {
      if (!view.cam) return null;
      const { from, to } = view.ray(e), t = ((TOP + .6) * k - from[1]) / to[1], x = (from[0] + to[0] * t) / k, z = (from[2] + to[2] * t) / k;
      const c = Math.floor((1.5 * PITCH - x) / PITCH), row = Math.floor((1.5 * PITCH - z) / PITCH);
      return t > 0 && c >= 0 && c < 3 && row >= 0 && row < 3 ? row * 3 + c : null;
    };
    const mark = (i) => {
      if (over === i) return;
      over = i;
      view.marks = [];
      if (i !== null) { const [x, , z] = home(i); frame(view.marks, [(x - 1.35) * k, TOP * k, (z - 1.35) * k], [(x + 1.35) * k, (TOP + .1) * k, (z + 1.35) * k], [1, 1, 1, 1], .004); }
      view.cv.style.cursor = i !== null && (s.hand || s.cells[i]) ? 'pointer' : '';
      cells.forEach((b, j) => b.classList.toggle('on', j === i));
      view.touch();
    };
    view.o.hover = (e) => mark(under(e));
    view.o.leave = () => mark(null);
    view.o.tap = (e) => { const i = under(e); if (i !== null) { put(i); mark(null); if (e.pointerType === 'mouse') mark(i); } else if (made) play.again(); };
    view.o.moved = () => { view.yaw = Math.max(-.75, Math.min(.75, view.yaw)); view.pitch = Math.max(.55, Math.min(1.35, view.pitch)); };
    play.again();
  }

  root.querySelectorAll('[data-live]').forEach((n) => { n.hidden = false; });
  turn('book');
  paint();
  const scene = one('[data-creature]');
  if (scene.beast) stage(scene); else scene.addEventListener('ready', () => stage(scene), { once: true });
})();
