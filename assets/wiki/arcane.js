(() => {
  'use strict';
  const still = matchMedia('(prefers-reduced-motion: reduce)'), lang = document.documentElement.lang || 'ru', rules = new Intl.PluralRules(lang);
  const all = (q, n) => [...n.querySelectorAll(q)], one = (q, n) => n.querySelector(q);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const count = (n, list) => { const f = list.split('|'); return `${n.toLocaleString(lang)}\u00a0${f[Number.isInteger(n) ? { one: 0, few: 1, many: 2 }[rules.select(n)] ?? f.length - 1 : f.length > 3 ? 3 : 1]}`; };
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const wake = (root) => all('[data-live]', root).forEach((n) => { n.hidden = false; });
  const ease = (u) => 1 - (1 - u) ** 3, mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  const size = (q) => new Float32Array([q, 0, 0, 0, 0, q, 0, 0, 0, 0, q, 0, 0, 0, 0, 1]);
  const staged = (root, start) => { const n = one('[data-creature]', root); if (n.beast) start(n); else n.addEventListener('ready', () => start(n), { once: true }); };

  const crew = (scene, own) => {
    const { mul, place, spin } = window.Industry, { beast, view } = scene.beast, { spots, bones } = beast.data, k = beast.k;
    const at = Object.fromEntries(bones.map(([n], i) => [n, i])), room = bones.flatMap(([n], i) => (own.test(n) ? [] : [i]));
    const part = (name, m, dye) => ({ m: beast.parts[at[name]], at: m ? mul(m, beast.world[at[name]].at) : beast.world[at[name]].at, dye: dye || [1, 1, 1, 0] });
    const thing = (name, [x, y, z], q, yaw = 0, tilt = 0, dye) => part(name, mul(place(x * k, y * k, z * k, mul(spin('x', tilt), spin('y', Math.PI + yaw))), size(q)), dye);
    const glint = (t) => { const s = .5 + .5 * Math.sin(t * 2.4); return [1 - .16 * s, 1 - .3 * s, 1, 0]; };
    const c = { beast, view, spots, part, thing, glint, now: 0, draw: () => [], tick: null };
    const items = () => [...room.filter((i) => beast.parts[i]).map((i) => ({ m: beast.parts[i], at: beast.world[i].at })), ...c.draw(c.now)];
    beast.draw = items;
    Object.defineProperty(beast, 'items', { get: items });
    const before = view.o.before;
    view.o.before = (v, tick) => { c.now = tick / 20; before(v, tick); if (c.tick) c.tick(c.now); };
    c.clock = () => (still.matches ? 0 : Math.max(c.now, performance.now() / 1000));
    return c;
  };

  const library = (root) => {
    const d = JSON.parse(root.dataset.library), w = d.say, points = (n) => count(n, d.forms.points);
    const names = all('[data-book]', root), puts = one('.arc-put', root), takes = all('[data-take]', root), ten = one('[data-ten]', root), say = one('.arc-say', root);
    const s = { at: 0, got: d.books.map(() => 0), told: '' };
    let play = null, last = 1;
    const used = () => s.got.reduce((a, b) => a + b, 0), cells = () => Math.round(used() / d.room * d.cells);
    const best = (i) => { let n = 0; for (let v = 1; v <= d.books[i].top; v++) if (d.price[v] <= s.got[i]) n = v; return n; };

    const paint = () => {
      const b = d.books[s.at], got = s.got[s.at], top = best(s.at), lines = [];
      press(names, names[s.at]);
      puts.replaceChildren(...Array.from({ length: b.most }, (_, i) => {
        const n = make('button', 'slot'), img = make('img'), text = fill(w.put, { name: b.name, level: ROMAN[i + 1] });
        n.type = 'button'; n.title = text; n.setAttribute('aria-label', text);
        img.src = takes[0].firstElementChild.src; img.alt = '';
        n.append(img, make('b', '', ROMAN[i + 1]));
        n.addEventListener('click', () => { put(i + 1); puts.children[i].focus({ preventScroll: true }); });
        return n;
      }));
      takes.forEach((n, i) => {
        const text = fill(w.take, { name: b.name, level: ROMAN[i + 1], n: points(d.price[i + 1]) });
        n.disabled = i + 1 > top; n.title = text; n.setAttribute('aria-label', text);
        n.parentNode.classList.toggle('none', i + 1 > b.top);
        n.classList.toggle('best', i + 1 === top);
      });
      if (s.told) lines.push(s.told);
      if (!got) { if (!s.took) lines.push(fill(used() ? w.none : w.start, { name: b.name })); }
      else if (b.top === 1) { if (!s.took) lines.push(fill(w.single, { name: b.name, points: points(got) })); }
      else {
        if (!s.took) lines.push(fill(w.have, { name: b.name, points: points(got) }));
        lines.push(fill(w.best, { level: ROMAN[top] }));
        if (top < b.top) lines.push(fill(w.next, { level: ROMAN[top + 1], n: count(d.price[top + 1] - got, d.forms.lack) }));
      }
      s.told = ''; s.took = false;
      say.replaceChildren(make('p', '', lines.join(' ')), make('p', 'label', fill(w.room, { used: used().toLocaleString(lang), room: d.room.toLocaleString(lang), books: count(cells(), d.forms.books) })));
    };

    const put = (level) => {
      const need = d.price[level], from = cells();
      let n = 0;
      for (let i = 0; i < (ten.getAttribute('aria-pressed') === 'true' ? 10 : 1); i++) {
        if (used() + need > d.room) { s.told = fill(w.full, { n: points(need), free: d.room - used() }); break; }
        s.got[s.at] += need; n++;
      }
      last = level;
      if (n) play?.put(n, from, cells());
      paint();
    };
    const take = (level) => {
      const b = d.books[s.at], need = d.price[level];
      if (s.got[s.at] < need) return;
      s.got[s.at] -= need;
      s.told = fill(s.got[s.at] ? w.took_left : w.took, { name: b.name, level: ROMAN[level], n: points(need), left: points(s.got[s.at]) });
      s.took = true;
      play?.take(cells());
      paint();
    };

    names.forEach((b, i) => b.addEventListener('click', () => { s.at = i; last = Math.min(last, d.books[i].most); paint(); }));
    takes.forEach((b, i) => b.addEventListener('click', () => take(i + 1)));
    ten.addEventListener('click', () => ten.setAttribute('aria-pressed', String(ten.getAttribute('aria-pressed') !== 'true')));
    one('[data-clear]', root).addEventListener('click', () => { s.got.fill(0); play?.empty(); paint(); });
    one('[data-show]', root).addEventListener('click', () => {
      s.got.fill(0);
      s.at = 0; s.got[0] = d.price[5] * 4 + d.price[1];
      play?.empty(); play?.put(5, 0, cells());
      paint();
      takes[takes.length - 1].focus({ preventScroll: true });
    });

    const FLY = .6, GAP = .09;
    const stage = (scene) => {
      const c = crew(scene, /^(cell_|lid|book$)/), { spots } = c;
      let flying = [], shown = cells(), held = null, gone = null;
      c.tick = (now) => { for (const f of flying) if (now >= f.from + FLY && !f.down) { f.down = true; shown = f.after; } flying = flying.filter((f) => !f.down); };
      c.draw = (now) => {
        const out = [], open = flying.some((f) => now > f.from - .1) || held && now - held.from < .35;
        for (let i = 0; i < shown; i++) out.push(c.part('cell_' + i));
        out.push(c.part(open ? 'lid_open' : 'lid'));
        for (const f of flying) {
          const u = (now - f.from) / FLY;
          if (u <= 0) continue;
          const p = mix(spots.hand, spots.lid, ease(u));
          p[1] += Math.sin(Math.PI * u) * 9; p[2] -= Math.sin(Math.PI * u) * 6;
          out.push(c.thing('book', p, .62 - .3 * u, u * 5, 0, c.glint(now)));
        }
        const over = (t, q, u) => { const p = mix(spots.lid, [spots.anvil[0], spots.anvil[1] + 9 + Math.sin(t * 1.7) * .5, spots.anvil[2]], u); p[1] += Math.sin(Math.PI * u) * 10; p[2] -= Math.sin(Math.PI * u) * 9; return c.thing('book', p, q, t * .9 + .4, 0, c.glint(now)); };
        if (gone && now < gone.at + .2) out.push(over(gone.at - gone.from, .85 * (1 - (now - gone.at) / .2), 1));
        if (held) { const t = now - held.from, u = still.matches ? 1 : ease(Math.min(1, Math.max(0, t / .75))); if (t > 0 || still.matches) out.push(over(still.matches ? 0 : t, .3 + .55 * u, u)); }
        return out;
      };
      play = {
        put(n, from, to) {
          const now = c.clock();
          if (still.matches) shown = to;
          else for (let i = 0; i < n; i++) flying.push({ from: now + .16 + i * GAP, after: Math.round(from + (to - from) * (i + 1) / n) });
          if (!still.matches) scene.beast.go('give');
          c.view.touch();
        },
        take(left) {
          const now = c.clock();
          for (const f of flying) f.after = left;
          shown = left;
          if (held && !still.matches) gone = { from: held.from, at: now };
          held = { from: now + .05 };
          if (!still.matches) scene.beast.go('take');
          c.view.touch();
        },
        empty() { flying = []; shown = 0; if (held && !still.matches) gone = { from: held.from, at: c.clock() }; held = null; c.view.touch(); },
      };
      c.view.o.tap = () => put(last);
      c.view.o.moved = () => { c.view.yaw = Math.max(-.8, Math.min(.8, c.view.yaw)); c.view.pitch = Math.max(.02, Math.min(.9, c.view.pitch)); };
      c.view.touch();
    };

    wake(root);
    paint();
    staged(root, stage);
  };

  const mill = (root) => {
    const d = JSON.parse(root.dataset.mill), w = d.say, ranks = all('[data-rank]', root), bar = one('input', root), out = one('output', root), go = one('[data-run]', root), clear = one('[data-empty]', root);
    const say = one('.arc-say', root), slots = all('.arc-store .slot', root);
    const s = { rank: 0, n: Number(bar.value), run: null, store: [], over: 0 };
    let c = null, since = 0;
    const long = (r, n) => Math.round((r.first + r.more * (n - 1)) * 10) / 10, dust = (n) => count(n, d.forms.dust);

    const stock = () => slots.forEach((n, i) => {
      const t = s.store[i], text = t ? fill(w.cell, { name: d.ranks[t.rank].name, n: dust(t.n) }) : w.empty;
      n.title = text; n.setAttribute('role', 'img'); n.setAttribute('aria-label', text);
      if (!t) return n.replaceChildren();
      const img = make('img');
      img.src = one('img', ranks[0]).src.replace(/[^/]+(\?.*)?$/, `dust_${d.ranks[t.rank].dust}.png$1`); img.alt = '';
      n.replaceChildren(img, make('b', '', t.n));
    });
    const paint = () => {
      const r = d.ranks[s.rank], made = r.out * s.n, left = s.run && Math.max(0, s.run.long - (performance.now() / 1000 - s.run.from)), lines = [];
      press(ranks, ranks[s.rank]);
      out.textContent = fill(w.count, { n: s.n });
      bar.disabled = go.disabled = !!s.run; ranks.forEach((b) => { b.disabled = !!s.run; }); clear.disabled = !s.store.length;
      if (s.run) lines.push(fill(w.run, { time: count(Math.ceil(left), d.forms.seconds) }));
      else {
        if (s.done) lines.push(w.done);
        if (s.over) lines.push(fill(w.over, { n: dust(s.over) }));
        lines.push(fill(w.will, { gems: count(s.n, d.forms.gems), dust: `${dust(made)}`, time: count(long(r, s.n), d.forms.seconds) }));
        lines.push(made >= d.tome ? fill(w.tomes, { n: count(Math.floor(made / d.tome), d.forms.tomes) }) : w.few);
      }
      const text = lines.join(' ');
      if (say.textContent !== text) say.textContent = text;
    };
    const keep = (rank, n) => {
      for (const t of s.store) if (t.rank === rank && n) { const add = Math.min(n, d.stack - t.n); t.n += add; n -= add; }
      while (n && s.store.length < d.slots) { const add = Math.min(n, d.stack); s.store.push({ rank, n: add }); n -= add; }
      s.over = n;
    };
    const pick = (what) => { Object.assign(s, what, { done: false, over: 0 }); since = c ? c.clock() : 0; paint(); c?.view.touch(); };

    ranks.forEach((b, i) => b.addEventListener('click', () => pick({ rank: i })));
    bar.addEventListener('input', () => pick({ n: Number(bar.value) }));
    clear.addEventListener('click', () => { s.store = []; pick({}); stock(); });
    go.addEventListener('click', () => {
      const r = d.ranks[s.rank], run = { long: long(r, s.n), from: performance.now() / 1000, scene: c ? c.clock() : 0, n: s.n, rank: s.rank };
      pick({ run });
      const timer = setInterval(() => {
        if (performance.now() / 1000 - run.from < run.long) return paint();
        clearInterval(timer);
        keep(run.rank, r.out * run.n);
        s.run = null; s.done = true; since = (c ? c.clock() : 0) + .7;
        stock(); paint(); c?.view.touch();
      }, 200);
    });

    const stage = (scene) => {
      c = crew(scene, /^(anchor_|gem_|dust_)/);
      const { spots } = c, HIGH = 9, FALL = .7;
      const ring = (i, n, t) => { const a = i / n * Math.PI * 2 + (still.matches ? 0 : t * .5), r = n > 1 ? 9 + n * .55 : 0; return [Math.cos(a) * r, spots.top[1] + HIGH + (still.matches ? 0 : Math.sin(t * 1.6 + i * 1.3) * .8), Math.sin(a) * r]; };
      c.draw = (now) => {
        const items = [], run = s.run, t = run ? now - run.scene : 0, u = run ? Math.min(1, Math.max(0, t / run.long)) : 0, n = run ? run.n : s.n, rank = (run ? run.rank : s.rank) + 1;
        items.push(c.part('anchor_' + (run ? Math.min(4, Math.floor(u * 4)) : 0)));
        for (let i = 0; i < n; i++) {
          const born = still.matches ? 1 : Math.min(1, Math.max(0, (now - since - i * .02) / .3)), end = run ? run.long * (i + 1) / n - .35 : 1e9, p = ring(i, n, now);
          if (!run || t < end) items.push(c.thing('gem_' + rank, p, .46 * (run ? 1 : born), still.matches ? 0 : Math.sin(now * .8 + i * 1.7) * .7, 0));
          else if (!still.matches && t < end + FALL) { const v = (t - end) / FALL, q = mix(p, spots.lid, ease(v)); q[2] -= Math.sin(Math.PI * v) * 9; items.push(c.thing('dust_' + rank, q, .42 - .22 * v, v * 6, 0)); }
        }
        return items;
      };
      c.view.o.tap = () => { if (!s.run) go.click(); };
      c.view.o.moved = () => { c.view.pitch = Math.max(.02, Math.min(1, c.view.pitch)); };
      since = c.clock();
      c.view.touch();
    };

    wake(root);
    stock(); paint();
    staged(root, stage);
  };

  all('[data-library]', document).forEach(library);
  all('[data-mill]', document).forEach(mill);
})();
