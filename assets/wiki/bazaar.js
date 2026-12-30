(() => {
  'use strict';
  const store = document.getElementById('goods');
  if (!store) return;
  const d = JSON.parse(store.textContent), w = d.say, GEM = d.things.indexOf('emerald');
  const lang = document.documentElement.lang || 'ru', rules = new Intl.PluralRules(lang);
  const all = (q, n) => [...n.querySelectorAll(q)], one = (q, n) => n.querySelector(q);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const count = (n, list) => { const f = list.split('|'); return `${n.toLocaleString(lang)}\u00a0${f[Number.isInteger(n) ? { one: 0, few: 1, many: 2 }[rules.select(n)] ?? f.length - 1 : f.length > 3 ? 3 : 1]}`; };
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const wake = (root) => [root, ...all('[data-live]', root)].forEach((n) => { n.hidden = false; });
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
  const low = (text) => text.toLowerCase().replace(/ё/g, 'е').trim();
  const title = (b, v) => (b[1] > 1 ? `${b[0]} ${ROMAN[v]}` : b[0]);
  const gems = (n) => count(n, d.forms.gems), span = (a, b) => (a === b ? String(a) : `${a}–${b}`);

  const range = (o) => (o.k === 'book' ? [5, 64] : o.k === 'tool' ? [o.w[1] + 5, Math.min(64, o.w[2] + 19)] : [o.w[1], o.w[2]]);

  const pile = (i, n) => {
    const s = make('span', 'bz-pile'), p = make('i', 'ware');
    p.style.setProperty('--x', i % d.cols); p.style.setProperty('--y', Math.floor(i / d.cols));
    s.append(p);
    if (n !== '1') s.append(make('b', '', n));
    return s;
  };
  const arrow = () => { const s = make('span', 'bz-arrow'); s.setAttribute('aria-hidden', 'true'); return s; };

  const market = (root) => {
    const jobs = all('[data-job]', root), lands = all('[data-land]', root), deals = one('[data-deals]', root), say = one('.bz-say', root);
    const again = one('[data-again]', root), rest = one('[data-wait]', root), pick = one('select', root), levels = one('.bz-levels', root), seek = one('[data-seek]', root);
    const s = { job: 0, land: 0, times: 1, level: 0, xp: 0, offers: [], out: 0, got: 0, dealt: false, told: '' };
    let go = null, timer = 0;
    const job = () => d.jobs[s.job];
    const cost = (r) => Math.max(1, Math.min(64, r.base + Math.max(0, Math.floor(r.base * r.want * .05 * (r.o.m ?? 1)))));
    const roll = (o) => {
      const r = { o, base: rnd(o.w[1], o.w[2]), n: rnd(o.g[1], o.g[2]), uses: 0, want: 0 };
      if (o.k === 'tool') r.base = Math.min(64, r.base + rnd(5, 19));
      if (o.k === 'book') {
        const b = d.books[rnd(0, d.books.length - 1)], v = rnd(1, b[1]);
        r.book = [b, v];
        r.base = Math.min(64, (2 + rnd(0, 4 + 10 * v) + 3 * v) * (b[2] ? 2 : 1));
      }
      return r;
    };
    const draw = (level) => {
      const [most, pool] = job().levels[level], left = pool.filter((o) => !o.c || o.c.includes(s.land)), out = [];
      while (out.length < most && left.length) out.push(roll(left.splice(rnd(0, left.length - 1), 1)[0]));
      return out.map((r) => ({ ...r, level }));
    };
    const fresh = () => { s.level = 0; s.xp = 0; s.dealt = false; s.offers = draw(0); };
    const name = (r) => (r.book ? title(...r.book) : d.names[r.o.g[0] === GEM ? r.o.w[0] : r.o.g[0]]);
    const thing = (i, n) => (i === GEM ? gems(n) : n > 1 ? fill(w.many, { name: d.names[i], n }) : d.names[i]);

    const row = (r) => {
      const b = make('button', 'bz-deal'), { o } = r, now = cost(r), off = r.uses >= o.u, text = make('span', 'bz-name', name(r)), pay = make('span', 'bz-pay');
      b.type = 'button';
      pay.append(pile(o.w[0], String(now)));
      if (o.a) pay.append(pile(o.a[0], String(o.a[1])));
      text.append(make('small', '', [o.k === 'tool' ? w.tool : '', off ? w.none : fill(w.stock, { n: o.u - r.uses })].filter(Boolean).join(', ')));
      b.append(pay, arrow(), pile(o.g[0], String(r.n)), text);
      b.classList.toggle('off', off); b.classList.toggle('dear', now > r.base);
      const give = o.a ? fill(w.and, { a: thing(o.w[0], now), b: thing(o.a[0], o.a[1]).toLowerCase() }) : thing(o.w[0], now);
      b.setAttribute('aria-label', fill(w.row, { give, take: r.book ? title(...r.book) : thing(o.g[0], r.n), stock: off ? w.none : fill(w.stock, { n: o.u - r.uses }) }));
      b.addEventListener('click', () => { const at = all('.bz-deal', deals).indexOf(b); trade(r); all('.bz-deal', deals)[at]?.focus({ preventScroll: true }); });
      return b;
    };

    const paint = () => {
      const top = d.steps[s.level + 1], from = d.steps[s.level];
      press(jobs, jobs[s.job]); press(lands, lands[s.land]);
      one('[data-for="land"]', root).hidden = !job().levels.some(([, pool]) => pool.some((o) => o.c));
      one('[data-for="book"]', root).hidden = job().id !== 'librarian';
      one('[data-name]', root).textContent = job().name;
      one('[data-rank]', root).textContent = d.ranks[s.level];
      one('.bz-bar i', root).style.width = `${top ? Math.min(100, (s.xp - from) / (top - from) * 100) : 100}%`;
      deals.replaceChildren(...Array.from({ length: s.level + 1 }, (_, n) => {
        const box = make('div', 'bz-pair');
        box.append(make('p', 'bz-rank', d.ranks[n]), ...s.offers.filter((r) => r.level === n).map(row));
        return box;
      }));
      again.textContent = s.dealt ? w.other : w.again;
      rest.disabled = !s.offers.some((r) => r.uses);
      const lines = [make('p', '', s.told || w.start)], tail = [];
      if (s.out || s.got) tail.push(fill(w.sum, { out: s.out, got: s.got }));
      if (top && s.dealt) tail.push(fill(w.left, { n: top - s.xp }));
      if (tail.length) lines.push(make('p', 'label', tail.join(' ')));
      say.replaceChildren(...lines);
    };

    const act = (move) => go?.(move);
    const swap = (how) => {
      clearTimeout(timer);
      act('lose');
      const next = () => { timer = 0; how(); act('take'); paint(); };
      if (go) timer = setTimeout(next, 650); else next();
    };
    const trade = (r) => {
      if (timer) return;
      const { o } = r, now = cost(r);
      if (r.uses >= o.u) { s.told = w.out; act('no'); return paint(); }
      s.told = s.dealt ? w.deal : `${w.deal} ${w.tied}`;
      s.dealt = true; r.uses++; s.xp += o.x;
      if (o.w[0] === GEM) s.out += now; else if (o.g[0] === GEM) s.got += r.n;
      if (s.level < 4 && s.xp >= d.steps[s.level + 1]) {
        s.level++;
        s.offers.push(...draw(s.level));
        s.told = fill(w.grow, { rank: d.rise[s.level - 1] });
        act('grow');
      } else act('deal');
      paint();
    };
    const begin = (told) => { s.times = 1; s.out = s.got = 0; s.told = told || ''; fresh(); };

    jobs.forEach((b, i) => b.addEventListener('click', () => { if (i === s.job && !timer) return; clearTimeout(timer); timer = 0; s.job = i; begin(); act('take'); paint(); }));
    lands.forEach((b, i) => b.addEventListener('click', () => { if (i === s.land) return; clearTimeout(timer); timer = 0; s.land = i; begin(); act('take'); paint(); }));
    again.addEventListener('click', () => {
      const times = s.dealt ? 1 : s.times + 1;
      swap(() => { if (s.dealt) begin(); else { s.times = times; fresh(); s.told = fill(w.fresh, { n: count(times, d.forms.times) }); } });
    });
    rest.addEventListener('click', () => {
      const before = s.offers.map(cost);
      s.offers.forEach((r) => { r.want += r.uses - (r.o.u - r.uses); r.uses = 0; });
      const dear = s.offers.filter((r, i) => cost(r) > before[i]).length;
      s.told = dear ? w.dear : w.full;
      act('take'); paint();
    });

    let level = d.books[+pick.value][1];
    const books = () => {
      const top = d.books[+pick.value][1];
      level = Math.min(level, top);
      levels.hidden = top < 2;
      levels.replaceChildren(...Array.from({ length: top }, (_, i) => {
        const b = make('button', 'btn', ROMAN[i + 1]);
        b.type = 'button'; b.setAttribute('aria-pressed', String(i + 1 === level));
        b.addEventListener('click', () => { level = i + 1; press(all('button', levels), b); });
        return b;
      }));
    };
    pick.addEventListener('change', () => { level = d.books[+pick.value][1]; books(); });
    books();
    seek.addEventListener('click', () => {
      const b = d.books[+pick.value];
      swap(() => {
        let n = 0, hit;
        begin();
        do { fresh(); n++; hit = s.offers.find((r) => r.book && r.book[0] === b && r.book[1] === level); } while (!hit && n < 1e5);
        s.times = n;
        s.told = [fill(w.found, { book: title(b, level), n: n.toLocaleString(lang) }), fill(w.price, { price: gems(cost(hit)) }), fill(w.mean, { n: count(Math.round(1.5 * d.books.length * b[1]), d.forms.times) })].join(' ');
      });
    });

    fresh(); paint();
    const stage = one('[data-creature]', root), start = () => {
      const { beast, go: play } = stage.beast;
      go = (move) => { if (move !== 'lose') beast.suit = job().id; else beast.suit = 'none'; play(move); };
    };
    if (stage.beast) start(); else stage.addEventListener('ready', start, { once: true });
  };

  const finder = (root) => {
    const field = one('input', root), quick = all('[data-word]', root), out = one('.bz-found', root);
    const tomes = d.books.map((b) => b[0]), names = [...new Set([...d.names, ...tomes, ...d.secret])];
    const line = (j, level, o) => {
      const box = make('div', 'bz-deal'), pay = make('span', 'bz-pay'), [a, b] = range(o), text = make('span', 'bz-name', j.name);
      const buys = o.g[0] === GEM;
      pay.append(pile(o.w[0], span(a, b)));
      if (o.a) pay.append(pile(o.a[0], String(o.a[1])));
      text.append(make('small', '', d.ranks[level] + (o.c ? `. ${fill(w.lands, { list: o.c.map((n) => d.lands[n].toLowerCase()).join(', ') })}` : '')));
      box.append(pay, arrow(), pile(o.g[0], span(o.g[1], o.g[2])), text);
      return { box, buys };
    };
    const show = (i) => {
      const buys = [], sells = [];
      d.jobs.forEach((j) => j.levels.forEach(([, pool], level) => pool.forEach((o) => {
        if (o.w[0] === i && i !== GEM || o.a && o.a[0] === i && i !== GEM) buys.push(line(j, level, o).box);
        else if (o.g[0] === i && i !== GEM) sells.push(line(j, level, o).box);
      })));
      return [[w.buy, buys], [w.sell, sells]].filter(([, list]) => list.length).map(([head, list]) => { const n = make('div', 'bz-window'), rows = make('div', 'bz-pair'); rows.append(...list); n.append(make('p', 'bz-title', fill(head, { name: d.names[i] })), rows); return n; });
    };
    const tome = (b) => {
      const n = make('div', 'bz-window'), rows = make('div', 'bz-pair'), k = b[2] ? 2 : 1;
      let home = null;
      const ranks = [];
      d.jobs.forEach((j) => j.levels.forEach(([, pool], level) => { if (pool.some((o) => o.k === 'book')) { home = j; ranks.push(level ? d.rise[level - 1] : d.ranks[0].toLowerCase()); } }));
      for (let v = 1; v <= b[1]; v++) {
        const box = make('div', 'bz-deal'), pay = make('span', 'bz-pay'), text = make('span', 'bz-name', title(b, v));
        pay.append(pile(GEM, span((2 + 3 * v) * k, Math.min(64, (6 + 13 * v) * k))), pile(d.things.indexOf('book'), '1'));
        text.append(make('small', '', home.name));
        box.append(pay, arrow(), pile(d.things.indexOf('enchanted_book'), '1'), text);
        rows.append(box);
      }
      n.append(make('p', 'bz-title', fill(w.sell, { name: fill(w.book, { book: b[0] }) })), rows);
      const list = new Intl.ListFormat(lang, { type: 'disjunction' }).format(ranks);
      return [n, make('p', '', fill(w.luck, { n: String(d.books.length), ranks: list }))];
    };
    const hidden = () => {
      const p = make('p', '', `${w.secret} `), a = make('a', '', w.where);
      a.href = '#knigi';
      p.append(a);
      return [p];
    };
    const look = () => {
      const q = low(field.value);
      quick.forEach((b) => b.setAttribute('aria-pressed', String(low(b.dataset.word) === q)));
      if (!q) return out.replaceChildren(make('p', '', w.ask));
      const exact = names.filter((n) => low(n) === q), near = exact.length ? exact : names.filter((n) => low(n).startsWith(q)).concat(names.filter((n) => !low(n).startsWith(q) && low(n).includes(q)));
      if (!near.length) return out.replaceChildren(make('p', '', w.nobody));
      if (near.length > 1) {
        const box = make('p', 'bz-more');
        box.append(...near.slice(0, 12).map((n) => { const b = make('button', 'btn', tomes.includes(n) || d.secret.includes(n) ? fill(w.book, { book: n }) : n); b.type = 'button'; b.addEventListener('click', () => { field.value = n; look(); }); return b; }));
        return out.replaceChildren(box);
      }
      if (tomes.includes(near[0])) return out.replaceChildren(...tome(d.books[tomes.indexOf(near[0])]));
      if (d.secret.includes(near[0])) return out.replaceChildren(...hidden());
      const parts = d.names.flatMap((n, i) => (n === near[0] ? show(i) : []));
      out.replaceChildren(...(parts.length ? parts : [make('p', '', near[0] === d.names[GEM] ? w.gem : w.nobody)]));
    };
    field.addEventListener('input', look);
    quick.forEach((b) => b.addEventListener('click', () => { field.value = b.dataset.word; look(); }));
    field.value = quick[0].dataset.word;
    look();
  };

  all('[data-stall]', document).forEach((n) => { wake(n); market(n); });
  all('[data-find]', document).forEach((n) => { wake(n); finder(n); });
})();
