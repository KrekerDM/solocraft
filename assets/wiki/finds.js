(() => {
  'use strict';
  const { Industry } = window, still = matchMedia('(prefers-reduced-motion: reduce)');
  const lang = document.documentElement.lang, plural = new Intl.PluralRules(lang);
  const all = (q, n) => [...n.querySelectorAll(q)];
  const fill = (text, d) => text.replace(/\{(\w+)\}/g, (m, k) => d[k] ?? m);
  const make = (cls, tag = 'span', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const live = (root) => { for (const n of all('[data-live]', root)) n.hidden = false; };
  const dice = (n) => Math.floor(Math.random() * n), pick = (list) => list[dice(list.length)];
  const icon = (i) => { const n = make('find-icon', 'i'); n.style.setProperty('--i', i); return n; };

  const screen = (box, bar) => {
    const root = make('screen-hud', 'div'), chat = make('hud-chat', 'p'), line = make('hud-line', 'p'), belt = make('hud-bar', 'div'), lines = [];
    chat.setAttribute('role', 'status');
    root.append(chat, line);
    const slots = bar ? Array.from({ length: 9 }, (_, i) => { const n = make('hud-slot' + (i ? '' : ' on')); belt.append(n); return n; }) : [];
    if (bar) root.append(belt);
    box.append(root);
    return {
      slots, root,
      say(text, kind = '') { lines.push([text, kind]); while (lines.length > 3) lines.shift(); chat.replaceChildren(...lines.map(([t, k]) => { const n = make('', 'span', t); n.dataset.kind = k; return n; })); },
      tell(...parts) { line.replaceChildren(...parts); },
      clear() { lines.length = 0; chat.replaceChildren(); line.replaceChildren(); },
    };
  };
  const mover = ({ beast, view }) => (name, base) => {
    if (base) beast.base = beast.home = base;
    beast.play(still.matches ? beast.base : name);
    if (still.matches) beast.was = null;
    view.touch();
  };
  const heap = (cell, i, n) => { cell.replaceChildren(...n ? [icon(i), ...n > 1 ? [make('', 'b', n)] : []] : []); };

  function trade(root) {
    const d = JSON.parse(root.dataset.trade), scene = root.querySelector('[data-creature]'), box = scene.querySelector('.beast-view'), play = mover(scene.beast), hud = screen(box, true);
    const w = d.say, act = d.act, at = Object.fromEntries(d.order.map((k, i) => [k, i])), button = Object.fromEntries(all('[data-act]', root).map((b) => [b.dataset.act, b])), rule = root.querySelector('.rule'), range = rule.querySelector('input'), count = rule.querySelector('output');
    const s = { n: +range.value, offers: [], deal: null, bag: [], seen: 0, busy: 0 };

    const need = (gift, many, ware) => Math.ceil(d.costs[gift] * many / d.pays[ware] - 1e-9), cap = (ware) => (d.pays[ware] >= 1 ? 16 : 128);
    const gifts = () => d.rewards.filter(([from]) => s.n >= from).map(([, k]) => k);
    const fits = (ware, gift) => !(ware === 'iron_ingot' && gift === 'iron_block' || ware === 'diamond' && gift.startsWith('diamond') || d.pays[ware] >= 1 && gift === 'iron_block') && need(gift, 1, ware) <= cap(ware);
    const bring = () => {
      const what = pick(d.tiers.filter(([from]) => s.n >= from).pop()[1]), list = gifts().filter((g) => fits(what, g)), gift = list.length ? pick(list) : 'experience_bottle';
      let many = 1 + dice(1 + Math.min(3, Math.floor(s.n / 8)));
      while (many > 1 && need(gift, many, what) > cap(what)) many--;
      return { kind: 'bring', what, need: need(gift, many, what), gift, many };
    };
    const labor = () => { const purse = Math.min(12, 4 + s.n / 3), gift = pick(gifts().filter((g) => d.costs[g] <= purse)); return { gift, many: Math.max(1, Math.floor(purse / d.costs[gift])) }; };
    const roll = () => {
      s.offers = [bring(), { kind: 'hunt', what: pick(d.hunts.slice(0, 4 + Math.floor(s.n / 2))), need: 8 + dice(13) + Math.floor(s.n / 3), ...labor() }, { kind: 'look', need: 400 + dice(500), ...labor() }];
    };
    const title = (o) => (o.kind === 'look' ? w.look : fill(w[o.kind], { what: o.kind === 'bring' ? d.given[o.what] : d.preys[o.what], need: o.need }));
    const pay = (o) => fill(w.pay, { what: d.given[o.gift], n: o.many });

    const most = (k) => (d.small.includes(k) ? 16 : 64);
    const put = (k, n) => {
      for (const c of s.bag) if (c && c.k === k && n) { const m = Math.min(n, most(k) - c.n); c.n += m; n -= m; }
      for (let i = 0; i < 36 && n; i++) if (!s.bag[i]) { const m = Math.min(n, most(k)); s.bag[i] = { k, n: m }; n -= m; }
    };
    const has = (k) => s.bag.reduce((a, c) => a + (c && c.k === k ? c.n : 0), 0);
    const drop = (k, n) => { s.bag.forEach((c, i) => { if (c && c.k === k && n) { const m = Math.min(n, c.n); c.n -= m; n -= m; if (!c.n) s.bag[i] = null; } }); };

    const win = make('trade', 'div'), tip = make('lore trade-tip', 'div');
    const spot = (n, x, y) => { n.style.setProperty('--x', x); n.style.setProperty('--y', y); win.append(n); return n; };
    win.hidden = true; win.setAttribute('role', 'group'); win.setAttribute('aria-label', act.window);
    const picks = [44, 80, 116].map((x) => { const b = spot(make('trade-slot', 'button'), x, 36); b.type = 'button'; return b; });
    const cells = Array.from({ length: 36 }, (_, i) => spot(make('trade-cell'), 8 + 18 * (i % 9), i < 9 ? 143 : 67 + 18 * Math.floor(i / 9)));
    win.append(tip); box.append(win);

    const done = () => { const o = s.deal; return o && (o.kind === 'bring' ? has(o.what) : o.have) >= o.need; };
    const menu = () => {
      const o = s.deal;
      if (!o) return s.offers.map((x) => ({ i: at[{ bring: 'paper', hunt: 'iron_sword', look: 'compass' }[x.kind]], name: title(x), more: [[pay(x)], [w.take, 'faint']], go: () => take(x) }));
      const line = o.kind === 'bring' ? fill(w.have, { n: Math.min(o.need, has(o.what)), need: o.need }) : fill(w.done, o.kind === 'look' ? { n: 0, need: 1 } : { n: o.have, need: o.need });
      return [{ i: at.barrier, name: w.refuse, more: [[w.refused]], go: refuse }, { i: at.writable_book, name: title(o), more: [[line], [pay(o)]] }, ...done() ? [{ i: at.emerald, name: w.settle, more: [[w.settled]], go: settle }] : []];
    };
    const choose = (i) => {
      const list = menu(), m = list[s.seen = Math.min(i, list.length - 1)];
      picks.forEach((b, k) => b.classList.toggle('on', k === s.seen));
      tip.hidden = !m;
      if (m) tip.replaceChildren(make('lore-name', 'b', m.name), ...m.more.map(([t, cls]) => make(cls || '', 'span', t)));
    };
    const paint = () => {
      const list = menu();
      picks.forEach((b, i) => {
        const m = list[i];
        b.hidden = !m; b.replaceChildren(...m ? [icon(m.i)] : []);
        if (m) b.setAttribute('aria-label', [m.name, ...m.more.map(([t]) => t)].join('. '));
      });
      for (const [i, c] of cells.entries()) heap(c, at[s.bag[i]?.k], s.bag[i]?.n || 0);
      hud.slots.forEach((c, i) => heap(c, at[s.bag[i]?.k], s.bag[i]?.n || 0));
      choose(s.deal ? done() ? 2 : 1 : s.seen);
      count.textContent = fill(act.count, { n: s.n }); range.value = s.n;
      const o = s.deal;
      button.talk.textContent = win.hidden ? act[o ? 'back' : 'go'] : act.shut;
      button.work.hidden = !o || done(); if (o) button.work.textContent = act[o.kind];
      button.talk.disabled = button.work.disabled = button.next.disabled = !!s.busy;
    };
    const open = (on) => {
      if (on && !s.deal && !s.offers.length) { hud.say(w.empty); play('no'); on = false; }
      win.hidden = !on; hud.root.hidden = on; s.seen = 0; paint();
    };
    const came = () => { roll(); hud.say(fill(w.came, { n: 24 + dice(10) }), 'gold'); };
    const take = (o) => { s.offers.splice(s.offers.indexOf(o), 1); s.deal = { ...o, have: 0 }; hud.tell(); hud.say(fill(w.taken, { what: title(o) }), 'gold'); open(false); play('deal'); };
    const refuse = () => { const { have, ...o } = s.deal; s.offers.push(o); s.deal = null; hud.tell(); hud.say(w.off); open(false); play('no'); };
    const reward = (text) => {
      const o = s.deal, [a, b] = fill(act.season, { n: d.season }).split('{coin}');
      put(o.gift, o.many); s.deal = null; s.n++;
      const coin = make('find-coin', 'i'); coin.setAttribute('role', 'img'); coin.setAttribute('aria-label', act.amber);
      hud.tell(a, coin, b); hud.say(text, 'gold');
    };
    const settle = () => { const o = s.deal; if (o.kind === 'bring') drop(o.what, o.need); reward(fill(w.paid, { n: s.n + 1 })); open(false); play('pay_' + o.gift); };

    const count_up = (total, long, step, end) => {
      if (still.matches) { end(); return; }
      const from = performance.now();
      clearInterval(s.busy);
      s.busy = setInterval(() => { const k = Math.min(1, (performance.now() - from) / long); if (k < 1) { step(Math.floor(k * total)); return; } clearInterval(s.busy); s.busy = 0; end(); }, 60);
      paint();
    };
    const work = () => {
      const o = s.deal;
      if (!win.hidden) open(false);
      if (o.kind === 'bring') { put(o.what, o.need - has(o.what)); paint(); return; }
      if (o.kind === 'hunt') {
        let told = 0;
        const five = (n) => { o.have = n; for (; told + 5 <= n && told + 5 < o.need; told += 5) hud.say(fill(w.part, { n: told + 5, need: o.need })); };
        count_up(o.need, o.need * 130, five, () => { five(o.need); hud.say(w.ready, 'gold'); paint(); });
      } else count_up(o.need, 3200, (n) => hud.tell(fill(w.scout, { n: o.need - n })), () => { reward(w.seen); paint(); });
    };

    picks.forEach((b, i) => {
      let before = 0;
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') choose(i); });
      b.addEventListener('pointerdown', () => { before = s.seen; });
      b.addEventListener('focus', () => choose(i));
      b.addEventListener('click', (e) => { if (e.pointerType === 'touch' && before !== i) { choose(i); return; } menu()[i].go?.(); if (win.hidden) button.talk.focus({ preventScroll: true }); });
    });
    button.talk.addEventListener('click', () => open(win.hidden));
    button.work.addEventListener('click', work);
    button.next.addEventListener('click', () => { came(); paint(); });
    range.addEventListener('input', () => { clearInterval(s.busy); s.busy = 0; s.n = +range.value; if (s.deal) { s.deal = null; hud.tell(); } roll(); paint(); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !win.hidden) { open(false); button.talk.focus({ preventScroll: true }); } });
    scene.beast.view.o.tap = () => { if (!s.busy) open(win.hidden); };
    came(); paint();
    root.trade = { s, roll, take, refuse, settle, work, open, menu, need, paint };
  }

  function cache(root) {
    const d = JSON.parse(root.dataset.cache), scene = root.querySelector('[data-creature]'), box = scene.querySelector('.beast-view'), { beast, view } = scene.beast, play = mover(scene.beast), hud = screen(box, false);
    const w = d.say, act = d.act, at = Object.fromEntries(d.order.map((k, i) => [k, i])), button = root.querySelector('[data-act]'), range = root.querySelector('.rule input'), count = root.querySelector('.rule output');
    const [far, mid, near] = d.limits, hint = (n) => (n > far ? fill(w.far, { n }) : n > mid ? fill(w.mid, { n }) : n > near ? fill(w.near, { n }) : w.here);
    const card = make('lore find-card', 'div'), loot = make('loot', 'div'), head = make('', 'p', act.chest), shut = make('btn', 'button', act.shut), grid = make('', 'div');
    let step = 'read', timer = 0, left = 0;
    card.append(icon(at.note), make('lore-name', 'b', w.name), make('', 'span', w.lore), make('faint', 'span', w.use));
    shut.type = 'button'; head.append(shut); loot.append(head, grid); loot.hidden = true;
    const cells = Array.from({ length: 27 }, () => { const slot = make('slot'), c = make('loot-cell'); slot.append(c); grid.append(slot); return c; });
    box.append(card, loot);

    const roll = () => {
      const t = +range.value, got = new Map();
      for (const x of d.loot) if (t >= (x.since || 0) && Math.random() < x.chance) got.set(x.item, (got.get(x.item) || 0) + x.add + x.per * t + dice(x.more + 1));
      const list = [...got];
      cells.forEach((c, i) => { const g = list[i]; c.hidden = !g; heap(c, at[g?.[0]], g?.[1] || 0); if (g) c.title = d.names[g[0]]; else c.removeAttribute('title'); });
      return list;
    };
    const go = (next) => { step = next; button.textContent = act[next === 'find' ? 'open' : next]; };
    const start = () => {
      clearInterval(timer); hud.clear(); card.hidden = false; loot.hidden = true; go('read');
      const a = Math.random() * 7, [lo, hi] = d.far;
      left = lo + dice(hi - lo); root.spot = [Math.round(Math.cos(a) * left) + 300, Math.round(Math.sin(a) * left) - 200];
      play('read', 'read');
    };
    const read = () => { card.hidden = true; hud.say(fill(w.read, { x: root.spot[0], z: root.spot[1] }), 'gold'); hud.say(w.walk); hud.tell(hint(left)); go('walk'); };
    const open = () => { roll(); loot.hidden = false; hud.tell(); go('again'); };
    const arrive = () => { hud.tell(); hud.say(w.found, 'gold'); go('find'); play('find', 'open'); if (still.matches) open(); };
    const walk = () => {
      if (still.matches) { arrive(); return; }
      const from = performance.now(), total = left;
      button.disabled = true;
      timer = setInterval(() => { const k = Math.min(1, (performance.now() - from) / 4200); if (k < 1) { hud.tell(hint(Math.max(7, Math.round(total * (1 - k) ** 1.4)))); return; } clearInterval(timer); button.disabled = false; arrive(); }, 90);
    };
    const press = () => ({ read, walk, find: () => { play('open', 'open'); open(); }, again: start })[step]();
    button.addEventListener('click', press);
    shut.addEventListener('click', () => { loot.hidden = true; button.focus({ preventScroll: true }); });
    range.addEventListener('input', () => { count.textContent = fill(act.step, { n: range.value }); if (!loot.hidden) roll(); });
    view.o.tap = () => { if (step === 'again') loot.hidden = !loot.hidden; else if (!button.disabled) press(); };
    view.o.after = () => { if (step === 'find' && beast.name === 'open') open(); };
    start();
    root.cache = { roll, press, get step() { return step; } };
  }

  function sponge(root) {
    const d = JSON.parse(root.dataset.sponge), scene = root.querySelector('[data-creature]'), box = scene.querySelector('.beast-view'), play = mover(scene.beast), hud = screen(box, false);
    const w = d.say, act = d.act, sum = root.querySelector('.find-sum'), again = root.querySelector('[data-again]'), spots = new Map(all('[data-n]', root.querySelector('table')).map((n) => [n.dataset.n, n]));
    let broke = 0, got = new Map(), timer = 0, last = null;
    const between = ([a, b]) => a + dice(b - a + 1);
    const lot = () => {
      const q = Math.random(), [good, plain] = d.share, r = Math.random();
      if (q < good) { const x = d.good.find((g) => r < g.till); return { move: 'good', item: x.item, n: between(x.n) }; }
      if (q < good + plain) return { move: 'plain', item: pick(d.plain.items), n: between(d.plain.n), exp: between(d.plain.exp) };
      return { move: Object.keys(d.bad).find((k) => r < d.bad[k]) };
    };
    const has = (k) => got.get(k) || 0;
    const paint = () => {
      for (const [k, n] of spots) n.textContent = has(k) || '';
      sum.textContent = broke ? fill(act.sum, { n: broke, gold: broke * d.cost.gold_ingot, gem: broke * d.cost.diamond, gold_back: has('gold_ingot'), gem_back: has('diamond') + 9 * has('diamond_block') }) : '';
      again.hidden = !broke;
    };
    const flush = () => { clearTimeout(timer); if (last) { const f = last; last = null; f(); } };
    const smash = (n) => {
      flush();
      const lots = Array.from({ length: n }, lot), end = lots[n - 1];
      hud.tell();
      last = () => {
        broke += n;
        for (const l of lots) { const k = l.item || l.move; got.set(k, has(k) + (l.item ? l.n : 1)); }
        paint();
        if (end.move !== 'plain') hud.say(end.move === 'good' ? w.good : w.bad, end.move === 'good' ? 'good' : 'bad');
        const [name, top] = pick(d.books), roman = ['I', 'II', 'III', 'IV', 'V'];
        hud.tell(!end.item ? d.hurts[end.move] : end.item === 'enchanted_book' ? fill(act.book, { what: `${name} ${roman[Math.max(1, dice(top + 1)) - 1]}` }) : `${d.names[end.item]} × ${end.n}${end.exp ? ' ' + fill(act.exp, { n: end.exp }) : ''}`);
      };
      play(end.move);
      if (still.matches) flush(); else timer = setTimeout(flush, 960);
    };
    for (const b of all('button[data-n]', root)) b.addEventListener('click', () => smash(+b.dataset.n));
    again.addEventListener('click', () => { flush(); broke = 0; got = new Map(); hud.clear(); paint(); root.querySelector('button[data-n]').focus({ preventScroll: true }); });
    scene.beast.view.o.tap = () => smash(1);
    paint();
    root.sponge = { smash, lot, flush, get got() { return got; } };
  }

  for (const root of all('[data-amber]', document)) {
    const edge = +root.dataset.amber, range = root.querySelector('input'), out = root.querySelector('output'), forms = root.dataset.blocks.split('|'), cells = all('td[data-n]', root).map((n) => [n, n.dataset.n.split(' ').map(Number)]);
    const paint = () => {
      const n = +range.value, far = 1 + .5 * Math.min(1, n / edge);
      out.textContent = fill(root.dataset.text, { n: `${n.toLocaleString(lang)} ${forms[{ one: 0, few: 1, many: 2 }[plural.select(n)] ?? forms.length - 1]}` });
      for (const [cell, v] of cells) cell.textContent = v.map((x) => Math.round(x * far)).join('–');
    };
    range.addEventListener('input', paint);
    live(root); paint();
  }

  if (!Industry) return;
  for (const [mark, run] of [['trade', trade], ['cache', cache], ['sponge', sponge]]) {
    for (const root of all(`[data-${mark}]`, document)) root.querySelector('[data-creature]').addEventListener('ready', () => { live(root); run(root); });
  }
})();
