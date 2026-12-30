(() => {
  'use strict';
  const store = document.getElementById('fishing-goods');
  if (!store) return;
  const d = JSON.parse(store.textContent), w = d.say;
  const lang = document.documentElement.lang || 'ru', rules = new Intl.PluralRules(lang);
  const all = (q, n = document) => [...n.querySelectorAll(q)], one = (q, n = document) => n.querySelector(q);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const count = (n, list) => { const f = d.forms[list].split('|'); return `${n.toLocaleString(lang)}\u00a0${f[{ one: 0, few: 1, many: 2 }[rules.select(n)] ?? f.length - 1]}`; };
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const wake = (root) => [root, ...all('[data-live]', root)].forEach((n) => { n.hidden = false; });
  const ware = (i) => { const n = make('i', 'fish-ware'); n.style.setProperty('--x', i % d.cols); n.style.setProperty('--y', Math.floor(i / d.cols)); return n; };
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const pick = (list, weight) => { let u = Math.random() * sum(list.map(weight)); return list.find((x) => (u -= weight(x)) < 0) ?? list[list.length - 1]; };
  const whole = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const span = (s) => { if (s < 60) return fill(w.second, { n: Math.round(s) }).replace(' ', '\u00a0'); const m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60), t = [h && fill(w.hour, { n: h }), (m % 60 || !h) && fill(w.minute, { n: m % 60 })]; return t.filter(Boolean).join(' ').replace(/ /g, '\u00a0'); };
  const size = (v) => fill(w.cm, { n: v.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });

  const set = { place: 0, day: true, bait: null, lure: 0, luck: 0 };
  const lives = (f, s) => (!f.where || d.places[s.place].sets.includes(f.where)) && (s.day || !f.day);
  const ranks = (s) => d.rarity.map((r, i) => r.weight * (s.bait !== null && d.baits[s.bait].rarity?.includes(i) ? 2 : 1));
  const heft = (i, s) => (s.bait !== null && d.baits[s.bait].fish?.includes(i) ? 2 : 1);
  const mates = (r, s) => d.fish.map((f, i) => i).filter((i) => d.fish[i].r === r && lives(d.fish[i], s));
  const pools = (s) => { const p = Object.fromEntries(Object.entries(d.pools).map(([k, [v, q]]) => [k, Math.max(0, v + q * s.luck)])), n = sum(Object.values(p)); return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v / n])); };
  const chance = (i, s) => {
    const f = d.fish[i], rs = ranks(s), near = mates(f.r, s);
    return near.includes(i) ? pools(s).fish * (1 - d.bait / 100) * rs[f.r] / sum(rs) * heft(i, s) / sum(near.map((k) => heft(k, s))) : 0;
  };
  const pace = (lure) => ((lure ? (1 + d.wait[1] - 100 * lure) / 2 : (d.wait[0] + d.wait[1]) / 2) + 50) / 20 + 2;

  const draw = () => {
    const p = pools(set), u = Math.random();
    if (u < p.junk) return { kind: 'junk', i: d.junk.indexOf(pick(d.junk.filter((x) => !x.where || x.where === d.places[set.place].key), (x) => x.weight)) };
    if (u < p.junk + p.treasure) return { kind: 'treasure', i: d.treasure.indexOf(pick(d.treasure, (x) => x.weight)) };
    if (Math.random() * 100 < d.bait) return { kind: 'bait', i: d.baits.indexOf(pick(d.baits, (b) => b.found)) };
    const rs = ranks(set), r = pick([0, 1, 2, 3], (k) => rs[k]), i = pick(mates(r, set), (k) => heft(k, set)), long = d.rarity[r].size;
    const b = set.bait === null ? null : d.baits[set.bait];
    return { kind: 'fish', i, long: long ? Math.round((long[0] + Math.random() * (long[1] - long[0])) * 10) / 10 : 0, ate: !!b && !b.endless && !!(b.rarity?.includes(r) || b.fish?.includes(i)) };
  };
  const LISTS = { fish: d.fish, bait: d.baits, junk: d.junk, treasure: d.treasure };
  const what = (g) => LISTS[g.kind][g.i];
  const rank = (g) => (g.kind === 'fish' ? [40, 20, 10, 0][d.fish[g.i].r] : { bait: 30, treasure: 35, junk: 50 }[g.kind]);

  const lore = (box, g, range) => {
    box.replaceChildren();
    if (!g) { box.append(make('span', 'fl-none', w.none)); return; }
    const it = what(g), fish = g.kind === 'fish', name = make('b', fish ? `lore-name fl-${it.r}` : 'lore-name', it.name);
    if (it.id === 'RainbowTrout') { name.textContent = ''; const hues = ['#ff5555', '#ffaa00', '#ffff55', '#55ff55', '#55ffff', '#5555ff', '#ff55ff']; let n = 0; for (const c of it.name) { const s = make('i', '', c); if (c !== ' ') s.style.color = hues[n++ % 7]; name.append(s); } }
    box.append(name);
    if (it.own) { const s = make('span', 'fl-own', `(${it.own})`); s.lang = 'ru'; box.append(s); }
    const pair = (a, b) => { const s = make('span', '', `${a}: `); s.append(make('b', '', b)); box.append(s); };
    if (!fish) {
      if (g.kind === 'bait') { box.append(make('span', 'fl-mark', w.bait), make('span', '', `${w.holds}: ${(it.rarity ? it.rarity.map((r) => d.rarity[r].name) : it.fish.map((i) => d.fish[i].name)).join(', ').toLowerCase()}`)); if (it.endless) box.append(make('span', '', w.keeps)); }
      else box.append(make('span', 'fl-mark', w[g.kind]));
      return;
    }
    const long = d.rarity[it.r].size;
    if (long) { pair(w.by, w.you); pair(g.n > 1 ? w.top : w.long, range ? fill(w.cm, { n: long.map((v) => v.toLocaleString(lang)).join('–') }) : size(g.long)); }
    for (const t of it.lore || []) box.append(make('i', 'fl-tale', t));
    box.append(make('span', `fl-rank fl-${it.r}`, d.rarity[it.r].name));
  };

  const books = [];

  const pond = (root) => {
    const cast = one('[data-cast]', root), many = one('[data-many]', root), now = one('.pd-now', root), tip = one('.pd-tip .lore', root), grid = one('.pd-grid', root), tally = one('.pd-tally', root);
    const places = all('[data-place]', root), hours = all('[data-hour]', root), hooks = all('[data-bait]', root), charms = all('[data-charm]', root), hook = one('.pd-hook', root), odds = all('.pd-odds dd', root);
    const scene = one('[data-creature]', root), haul = new Map(), done = { bites: 0, time: 0, spent: 0 };
    let phase = 'idle', since = 0, timer = 0, plan = null, on = null, text = w.idle;
    one('.pd-chest p', root).textContent = w.haul;
    many.textContent = w.many;

    const tell = () => { cast.textContent = phase === 'idle' ? w.cast : w.pull; cast.disabled = phase === 'pull'; cast.classList.toggle('now', phase === 'bite'); now.textContent = text; root.classList.toggle('bite', phase === 'bite'); };
    const turn = (name, ms, next, word = w[name]) => {
      clearTimeout(timer);
      phase = name; since = performance.now(); text = word;
      if (next) timer = setTimeout(next, ms);
      tell();
      scene.beast?.view.touch();
    };
    const calm = () => !!window.Industry && Industry.still.matches;

    const clock = () => { let a; do a = whole(...d.wait) - 100 * set.lure; while (a <= 0); return { wait: a, near: whole(20, 80), bite: whole(20, 40) }; };
    const add = (g) => { const key = g.kind + g.i, was = haul.get(key); haul.set(key, { ...g, n: (was?.n || 0) + 1, long: Math.max(was?.long || 0, g.long || 0) }); if (g.ate) done.spent++; done.bites++; return key; };

    const drift = (word = w.wait) => {
      plan = { t: clock(), got: null };
      turn('wait', plan.t.wait * 50 / 6, () => {
        plan.got = draw();
        turn('near', plan.t.near * 50 / 2, () => turn('bite', plan.t.bite * 50, () => { done.time += sum(Object.values(plan.t)) / 20; drift(w.lost); }));
      }, word);
    };
    const act = () => {
      if (phase === 'idle') { if (!calm()) scene.beast?.beast.play('cast'); turn('fly', calm() ? 0 : 900, () => drift()); return; }
      if (phase === 'pull') return;
      if (phase !== 'bite') { turn('idle', 0, null, w.early); return; }
      if (!calm()) scene.beast?.beast.play('pull');
      done.time += (plan.t.wait + plan.t.near) / 20 + 2;
      const key = add(plan.got);
      turn('pull', calm() ? 0 : 750, () => { turn('idle', 0, null, text); show(key); }, `${what(plan.got).name}.`);
    };
    const hundred = () => {
      let top = null;
      for (let i = 0; i < 100; i++) { const t = clock(), g = draw(), key = add(g); done.time += (t.wait + t.near) / 20 + 2; if (!top || rank(g) < rank(haul.get(top))) top = key; }
      turn('idle', 0, null, fill(w.best, { name: what(haul.get(top)).name }));
      show(top);
    };

    const show = (key) => {
      if (key) on = key;
      const list = [...haul].sort((a, b) => rank(a[1]) - rank(b[1]) || b[1].n - a[1].n), cells = Math.max(27, Math.ceil(list.length / 9) * 9);
      grid.replaceChildren(...Array.from({ length: cells }, (_, i) => {
        const [k, g] = list[i] || [], b = make('button', 'slot');
        b.type = 'button';
        if (!g) { b.disabled = true; return b; }
        b.append(ware(what(g).icon));
        if (g.n > 1) b.append(make('b', '', g.n));
        if (g.kind === 'fish' && what(g).r) b.classList.add(`fs-${what(g).r}`);
        b.classList.toggle('on', k === on);
        b.setAttribute('aria-label', `${what(g).name}, ${g.n}`);
        b.addEventListener('click', () => { on = k; all('.slot', grid).forEach((c) => c.classList.toggle('on', c === b)); lore(tip, g); });
        return b;
      }));
      lore(tip, haul.get(on));
      tally.hidden = !done.bites;
      if (done.bites) tally.textContent = fill(w.tally, { bites: count(done.bites, 'bites'), time: span(done.time) }) + (done.spent ? ' ' + fill(w.spent, { n: done.spent }) : '');
      books.forEach((b) => b(haul));
    };

    const tune = () => {
      root.toggleAttribute('data-night', !set.day);
      press(places, places[set.place]); press(hours, hours[set.day ? 0 : 1]); press(hooks, hooks[set.bait === null ? 0 : set.bait + 1]);
      charms.forEach((b) => b.setAttribute('aria-pressed', String(!!set[b.dataset.charm])));
      hook.textContent = set.bait === null ? '' : d.baits[set.bait].name;
      const p = pools(set), rs = ranks(set), n = sum(rs), ours = p.fish * (1 - d.bait / 100), v = [...rs.map((r) => ours * r / n), p.fish * d.bait / 100, p.treasure, p.junk];
      odds.forEach((c, i) => { const x = v[i] * 100, k = x < 1 ? 2 : x < 10 ? 1 : 0; c.textContent = `${x.toLocaleString(lang, { minimumFractionDigits: x ? k : 0, maximumFractionDigits: k })}${/^(en|pl)/.test(lang) ? '' : '\u00a0'}%`; });
      if (phase !== 'idle') turn('idle', 0, null);
      if (scene.beast) { const { beast, view } = scene.beast; beast.suit = d.places[set.place].key; beast.dress(); view.o.night = set.day ? 0 : .8; view.touch(); }
    };
    cast.addEventListener('click', act);
    many.addEventListener('click', hundred);
    places.forEach((b, i) => b.addEventListener('click', () => { set.place = i; tune(); }));
    hours.forEach((b, i) => b.addEventListener('click', () => { set.day = !i; tune(); }));
    hooks.forEach((b, i) => b.addEventListener('click', () => { set.bait = i ? i - 1 : null; tune(); }));
    charms.forEach((b) => b.addEventListener('click', () => { set[b.dataset.charm] = set[b.dataset.charm] ? 0 : 3; tune(); }));

    const WATER = 62, FLOAT = [-60, WATER, 0], HAND = [2, 90, 2], NIGHT = [.34, .4, .56];
    const stage = () => {
      const { beast, view } = scene.beast, { mul, place, spin } = Industry, k = beast.k, ids = new Map(beast.data.bones.map(([n], i) => [n, i])), named = (p) => [...ids].filter(([n]) => p.test(n)).map(([, i]) => i);
      const school = named(/^f_.*[a-z0-9]$/).filter((i) => !beast.data.bones[i][0].endsWith('_t')), waves = named(/^wave/), threads = named(/^line/), drops = named(/^drop/), plants = named(/^p_/), hooked = named(/^(c_|loot_)/);
      const rod = ids.get('rod'), wound = ids.get('wound'), bob = ids.get('float'), dress = beast.dress.bind(beast);
      view.o.fire = [3.2, 6.2, .3, 3.2];
      beast.dress = (look) => { dress(look); if (!set.day) beast.worn = beast.worn.map((c, i) => (c && /^(water|wave|deep)/.test(beast.data.bones[i][0]) ? [c[0] * NIGHT[0], c[1] * NIGHT[1], c[2] * NIGHT[2], c[3]] : c)); };
      const at = (p, q = null, s = [1, 1, 1]) => { const m = place(p[0] * k, p[1] * k, p[2] * k, q); for (let a = 0; a < 3; a++) for (let r = 0; r < 3; r++) m[a * 4 + r] *= s[a]; return m; };
      const put = (i, m) => { beast.world[i].at = m; beast.world[i].seen = true; };
      const hide = (i) => { beast.world[i].seen = false; };
      const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
      const facing = (v) => mul(spin('y', Math.atan2(-v[0], -v[2])), spin('x', Math.atan2(v[1], Math.hypot(v[0], v[2]))));
      const swimmer = (i, p, v, t, tilt = null) => {
        const wag = Math.sin(t * 12 + i), body = at(p, tilt || mul(facing(v), spin('y', wag * .07)));
        put(i, body);
        const tail = ids.get(beast.data.bones[i][0] + '_t');
        if (tail === undefined) return;
        const o = beast.data.bones[tail][2];
        put(tail, mul(body, mul(at(o, spin('y', -wag * .42)), at(o.map((c) => -c)))));
      };
      const DEEP = [20, 44, 33, 51, 27], WIDE = [30, 46, 34, 42, 31], MID = [45, 56, 48, 58, 44], FIRST = [3.7, .6, 2.4, 5.2, .9];
      const path = (n, t) => { const j = n % 5, a = t * (.24 + .05 * (n * 3 % 4)) * (n % 2 ? -1 : 1) + FIRST[j]; return [-(MID[j] + Math.cos(a) * WIDE[j]), DEEP[j] + Math.sin(a * 1.6 + n) * 2, Math.sin(a) * (15 - n % 2 * 5)]; };
      const spray = { at: null, t: 0, power: 1 };
      const splash = (p, power, t) => { spray.at = p; spray.t = t; spray.power = power; };
      const cords = (from, to) => threads.forEach((b, i) => {
        const n = threads.length, spot = (f) => [to[0] + (from[0] - to[0]) * f, to[1] + (from[1] - to[1]) * (f * f + f) / 2, to[2] + (from[2] - to[2]) * f], a = spot(i / n), c = spot((i + 1) / n), v = c.map((x, j) => x - a[j]), len = Math.hypot(...v);
        put(b, at(a, mul(spin('y', Math.atan2(v[0], v[2])), spin('x', Math.acos(v[1] / (len || 1)))), [1, len, 1]));
      });
      const come = (u) => { const e = u * u * (3 - 2 * u), a = [-116, 20, 12]; return [a[0] + (FLOAT[0] - a[0]) * e, a[1] + (WATER - 12 - a[1]) * Math.max(0, e * 1.4 - .4), a[2] * (1 - e) + Math.sin(u * 9) * 3 * (1 - u)]; };
      let seen = '', born = 0;
      const pose = (t) => {
        const clock_ = performance.now(), ms = clock_ - since, still = calm();
        if (seen !== phase) { if (phase === 'bite' || phase === 'pull' || phase === 'wait' && seen === 'fly') splash([FLOAT[0], WATER, FLOAT[2]], phase === 'bite' ? .8 : 1, clock_); if (phase === 'idle') spray.at = null; seen = phase; born = clock_; }
        waves.forEach((b, i) => { if (i !== Math.floor(t / .4) % waves.length) hide(b); });
        school.filter((i) => beast.worn[i]).forEach((i, n) => { const p = path(n, t), q = path(n, t + .06); swimmer(i, p, q.map((c, a) => c - p[a]), t); });
        plants.forEach((i, n) => { const o = beast.data.bones[i][2]; put(i, mul(at(o, spin('z', Math.sin(t * 1.3 + n * 1.7) * (o[1] < WATER ? .07 : .02))), at(o.map((c) => -c)))); });
        hooked.forEach(hide); drops.forEach(hide); threads.forEach(hide); hide(bob);
        const idle = phase === 'idle', m = beast.world[rod].at, q = beast.data.tip.map((c) => c * k), end = [0, 1, 2].map((a) => (m[a] * q[0] + m[4 + a] * q[1] + m[8 + a] * q[2] + m[12 + a]) / k);
        hide(idle ? rod : wound);
        if (!idle) {
          let p = [FLOAT[0], WATER + .8 + Math.sin(t * 2.4) * .5, FLOAT[2]];
          if (phase === 'fly' && !still) { const u = Math.max(0, (ms - 260) / 600); p = u >= 1 ? p : mix(end, p, u); if (u < 1) p[1] += 40 * u * (1 - u); }
          if (phase === 'bite') p[1] -= 3.4 + (still ? 0 : Math.sin(clock_ / 45) * 1.1);
          if (phase === 'pull') { const u = Math.min(1, ms / 420); p = mix(p, end, u); p[1] += 26 * u * (1 - u); }
          put(bob, at(p, spin('z', phase === 'fly' ? ms / 90 : Math.sin(t * 1.9) * .1)));
          cords(end, [p[0], p[1] + 3, p[2]]);
        }
        const got = plan?.got, shape = got && phase !== 'idle' ? (got.kind === 'fish' ? what(got).shape : what(got).shape) : '', live = shape && !shape.startsWith('loot_'), body = shape ? ids.get(live ? 'c_' + shape : shape) : undefined;
        if (phase === 'near') {
          const u = Math.min(1, ms / (plan.t.near * 25)), p = come(u), v = come(Math.min(1, u + .02)).map((c, a) => c - p[a]);
          if (live) swimmer(body, p, v, t * 1.5);
          drops.forEach((b, i) => { const back = u - i * .035; if (back <= 0 || still) return; const s = come(back); put(b, at([s[0], WATER + .4 + Math.sin(i * 7 + t * 20) * .5, s[2] + (i % 3 - 1) * 2], null, [1 - i / 16, .7, 1 - i / 16])); });
        }
        if (phase === 'bite' && live) swimmer(body, [FLOAT[0], WATER - 13 + (still ? 0 : Math.sin(clock_ / 45) * 1.1), 0], [.2, 1, 0], t * 2);
        if (phase === 'pull' && body !== undefined) {
          const u = Math.min(1, ms / 700), p = mix([FLOAT[0], WATER - 4, 0], HAND, u);
          p[1] += 64 * u * (1 - u);
          if (u < 1) { if (live) swimmer(body, p, [1, .9 - 1.5 * u, 0], t * 2); else put(body, at(p, spin('y', ms / 500 - .6))); }
        }
        if (spray.at && !still && phase !== 'near') {
          const age = (clock_ - spray.t) / 1000;
          if (age < .6) drops.forEach((b, i) => { const a = i * 2.4, f = (9 + i * 5 % 7) * spray.power, y = (30 + i * 11 % 17) * spray.power * age - 75 * age * age; if (y > -1) put(b, at([spray.at[0] + Math.cos(a) * f * age * 1.6, spray.at[1] + y, spray.at[2] + Math.sin(a) * f * age * 1.6])); });
        }
      };
      const before = view.o.before;
      view.o.before = (v, tick) => { before(v, tick); pose(tick / 20); };
      view.o.tap = act;
      tune();
    };
    if (scene.beast) stage(); else scene.addEventListener('ready', stage);
    root.pond = { set, tune, act, hundred, haul, chance, draw, get phase() { return phase; } };
    wake(root);
    tell(); tune(); show();
  };

  const journal = (root, pier) => {
    const rows = all('[data-fish]', root), box = one('.lore', root), facts = one('dl', root), go = one('[data-go]', root), top = d.fish.findIndex((f) => f.id === 'TsarFish');
    const row = (a, b) => { const n = make('div'); n.append(make('dt', '', a), make('dd', '', b)); return n; };
    let at = top, home = null;
    const card = one('.fj-card', root), narrow = matchMedia('(max-width: 759px)');
    const open = (i) => {
      at = i;
      if (narrow.matches) rows.find((b) => +b.dataset.fish === i).closest('.fj-group').after(card);
      press(rows, rows.find((b) => +b.dataset.fish === i));
      const f = d.fish[i];
      home = { place: f.best, day: true, bait: null, lure: 0, luck: 0 };
      const plain = chance(i, home), best = d.baits.map((b, n) => [n, chance(i, { ...home, bait: n })]).sort((a, b) => b[1] - a[1])[0], helps = best[1] > plain * 1.05, tell = (p) => Math.round(1 / p).toLocaleString(lang);
      lore(box, { kind: 'fish', i, long: 0 }, true);
      facts.replaceChildren(row(w.place, d.where[f.where || 'all']), row(w.time, f.day ? w.day : w.always), row(w.bare, fill(w.chance, { n: tell(plain) })));
      if (helps) facts.append(row(fill(w.with, { name: d.baits[best[0]].name }), fill(w.chance, { n: tell(best[1]) })));
      facts.append(row(w.pace, span(pace(3) / (helps ? best[1] : plain))));
      if (helps) home.bait = best[0];
    };
    rows.forEach((b) => b.addEventListener('click', () => open(+b.dataset.fish)));
    go.textContent = w.go;
    go.hidden = !pier;
    go.addEventListener('click', () => { Object.assign(pier.pond.set, home, { lure: 3 }); pier.pond.tune(); (document.getElementById('pristan') || pier).scrollIntoView({ block: 'start' }); one('[data-cast]', pier).focus({ preventScroll: true }); });
    books.push((haul) => rows.forEach((b) => { const g = haul.get('fish' + b.dataset.fish); one('b', b).textContent = g ? `×${g.n}` : ''; b.classList.toggle('got', !!g); }));
    root.journal = { open };
    wake(root);
    open(at);
  };

  const next = (box) => {
    const DAY = 864e5, HOUR = 36e5;
    const tick = () => {
      const now = Date.now(), msk = new Date(now + 3 * HOUR), dawn = Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate()) - 3 * HOUR;
      const at = (i) => { const start = dawn + i * DAY + 21 * HOUR, day = (msk.getUTCDay() + 6 + i) % 7, c = d.contests.find((x) => x.days.includes(day)); return { start, end: start + c.minutes * 6e4, big: c.minutes > 15 }; };
      let i = 0, c = at(0);
      if (now >= c.end) c = at(i = 1);
      const mine = new Date(c.start), b = make('b');
      if (now >= c.start) { box.replaceChildren(fill(w.now, { time: span((c.end - now) / 1000) })); return; }
      b.textContent = fill(w.left, { time: span((c.start - now) / 1000) });
      box.replaceChildren((i ? w.tomorrow : w.today) + (mine.getTimezoneOffset() === -180 ? '' : fill(w.yours, { time: mine.toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }) })) + '. ', b, ' ' + (c.big ? w.big : w.usual));
    };
    tick();
    setInterval(tick, 2e4);
  };

  const pier = one('.pond');
  if (pier) pond(pier);
  all('.fj').forEach((n) => journal(n, pier));
  all('.fish-next').forEach(next);
})();
