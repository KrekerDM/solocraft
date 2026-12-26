(() => {
  'use strict';
  const { Industry } = window, still = matchMedia('(prefers-reduced-motion: reduce)');
  const lang = document.documentElement.lang, plural = new Intl.PluralRules(lang);
  const all = (q, n) => [...n.querySelectorAll(q)];
  const fill = (text, d) => text.replace(/\{(\w+)\}/g, (m, k) => d[k] ?? m);
  const live = (root) => { for (const n of all('[data-live]', root)) n.hidden = false; for (const n of all('[data-plain]', root)) n.hidden = true; };
  const make = (cls, tag = 'span', text = '') => { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; };
  const icon = (i) => { const n = make('smith-icon', 'i'); n.style.setProperty('--i', i); return n; };

  const smithy = document.querySelector('[data-smithy]');
  if (Industry && smithy) smithy.querySelector('[data-creature]').addEventListener('ready', () => train(smithy));

  function train(root) {
    const rule = JSON.parse(root.dataset.smithy), [FROM, TO, AGAIN] = rule.beat, HELD = 200;
    const scene = root.querySelector('[data-creature]'), { beast, view } = scene.beast, box = scene.querySelector('.beast-view');
    const $ = (q) => root.querySelector(q), beat = $('.smith-beat'), needle = beat.querySelector('i'), sum = $('.smith-sum'), button = $('.smith-hit'), hint = $('[data-hint]'), noise = $('[data-sound]');
    const hud = make('smith-hud', 'div'), line = make('smith-line', 'p'), level = make('smith-level', 'p'), bar = make('smith-bar', 'div');
    const slots = Array.from({ length: 9 }, () => { const n = make('smith-slot'); bar.append(n); return n; });
    const [named, look] = $('.smith-top').children;
    hud.append(line, level, bar); hud.setAttribute('aria-hidden', 'true'); box.append(hud);
    let mode = 'mend', s = null, sound = null, hold = 0;

    const put = (slot, i, n, worn) => {
      slot.replaceChildren(icon(i));
      if (n > 1) slot.append(make('', 'b', n));
      if (worn > 0) { const w = make('smith-worn', 'u'); w.style.setProperty('--left', Math.round(13 * (1 - worn)) * 2 + 'px'); w.style.setProperty('--hue', Math.round((1 - worn) * 120)); slot.append(w); }
    };
    const wear = () => {
      const tool = mode === 'mend' ? 'hammer' : 'pick', other = mode === 'mend' ? 'pick' : 'hammer';
      beast.worn = beast.data.bones.map(([n]) => n === other || /^anvil\d$/.test(n) && n !== 'anvil' + s.anvil ? null : [1, 1, 1, 0]);
      return tool;
    };
    beast.dress = wear;
    const paint = () => {
      const p = rule.pay[mode];
      slots.forEach((n, i) => { n.replaceChildren(); n.classList.toggle('on', !i); });
      put(slots[0], p.tool, 1, p.max ? s.worn / p.max : 0);
      if (s.many) put(slots[1], p.thing, s.many);
      if (p.spare) put(slots[2], p.spare, 1);
      level.textContent = p.levels ? s.levels : '';
      look.style.setProperty('--i', rule.tops + s.anvil); if (named.textContent !== rule.anvils[s.anvil]) named.textContent = rule.anvils[s.anvil];
      wear();
      view.touch();
    };
    const tell = (text, kind) => { line.textContent = text; line.dataset.kind = kind; };
    const move = (name) => {
      beast.base = s.over ? 'stand' : (mode === 'mend' ? '' : 'low_') + 'rest';
      beast.play(still.matches ? beast.base : (mode === 'mend' ? '' : 'low_') + name);
      beast.was = null;
      view.touch();
    };
    const begin = (next = mode) => {
      const p = rule.pay[mode = next];
      s = { anvil: next === 'mend' ? 2 : 0, many: p.many, levels: p.levels, worn: p.max ? p.max - 1 : 0, hits: 0, good: 0, paid: 0, lost: 0, spent: 0, slips: 0, last: null, first: null, over: false };
      for (const b of all('[data-mode]', root)) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
      for (const m of all('b', beat)) m.remove();
      button.disabled = false;
      tell('', ''); sum.textContent = rule.say.tip;
      beast.base = 'stand'; beast.play('stand'); beast.was = null;
      paint();
    };

    const parts = [[0, FROM], [FROM, TO], [TO, AGAIN]], wide = [.28, .3, .24];
    const place = (gap) => { let x = 0; for (const [i, [a, b]] of parts.entries()) { if (gap <= b) return x + (gap - a) / (b - a) * wide[i]; x += wide[i]; } return x + (1 - x) / 2; };
    const zone = (gap) => (gap < FROM ? 0 : gap <= TO ? 1 : gap <= AGAIN ? 2 : 3);
    const mark = (gap) => {
      const m = make('', 'b');
      m.dataset.zone = zone(gap); m.style.left = place(gap) * 100 + '%';
      beat.append(m);
      const old = all('b', beat);
      if (old.length > 6) old[0].remove();
    };

    const ring = (kind) => {
      if (!sound) return;
      const t = sound.currentTime, out = sound.createGain(), bad = kind === 'off', long = bad ? .16 : .8;
      out.gain.setValueAtTime(.14, t); out.gain.exponentialRampToValueAtTime(.0005, t + long); out.connect(sound.destination);
      for (const [f, a] of bad ? [[176, 1], [249, .8]] : [[920, 1], [1503, .55], [2417, .35], [4066, .15]]) {
        const o = sound.createOscillator(), g = sound.createGain();
        o.type = bad ? 'square' : 'sine'; o.frequency.value = f * (kind === 'done' ? 1.19 : 1); g.gain.value = a * (bad ? .3 : 1);
        o.connect(g).connect(out); o.start(t); o.stop(t + long);
      }
    };

    const finish = () => {
      s.over = true; button.disabled = true;
      sum.textContent = fill(rule.say[mode], { hits: s.hits, paid: s.paid, lost: s.lost, levels: s.spent, time: ((s.last - s.first) / 1000).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });
    };
    const hit = (at, held) => {
      if (s.over) return;
      const p = rule.pay[mode], w = rule.words[mode];
      if (s.many < 1) { tell(fill(w.none, { what: p.what }), 'bad'); sum.textContent = rule.say.none; return; }
      if (p.levels && s.levels < rule.forge.levels) { tell(fill(w.poor, { n: rule.forge.levels }), 'bad'); return; }
      const gap = s.last === null ? null : at - s.last, got = gap === null ? 'start' : gap > AGAIN ? 'resume' : gap >= FROM && gap <= TO ? 'ok' : 'off';
      if (gap !== null) mark(gap);
      s.first ??= at; s.last = at; s.hits++;
      if (got === 'ok' || got === 'off') { s.many--; s.paid++; }
      if (got === 'off') { s.lost++; s.slips++; if (s.slips > 1) sum.textContent = held ? rule.say.hold : rule.say.wait; } else if (got === 'ok') s.slips = 0;
      let kind = got === 'off' ? 'bad' : 'gold', text = w[got], sum_up = false;
      if (got === 'ok') {
        s.good++;
        if (mode === 'mend') {
          text = fill(w.ok, { n: s.good, most: rule.hits });
          if (s.good === rule.hits) { s.anvil--; s.good = 0; text = w.done; kind = 'good'; if (s.anvil) { s.last = null; sum.textContent = rule.say.half; } else sum_up = true; }
        } else {
          s.levels -= rule.forge.levels; s.spent += rule.forge.levels;
          s.worn = Math.max(0, s.worn - Math.max(1, Math.floor(p.max / rule.forge.hits)));
          text = fill(w.ok, { n: Math.floor(s.worn * 100 / p.max) });
          if (!s.worn) { sum_up = true; kind = 'good'; text = w.done; if (Math.random() * 100 < rule.forge.chip) { s.anvil = 1; text = w.chip; kind = 'gold'; } }
        }
      }
      tell(text, kind);
      ring(kind === 'good' ? 'done' : got);
      if (sum_up) { s.last = at; finish(); }
      move(got === 'off' ? 'slip' : 'hit');
      paint();
    };

    const release = () => { clearInterval(hold); hold = 0; };
    button.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      hit(e.timeStamp); release();
      hold = setInterval(() => (button.disabled ? release() : hit(performance.now(), true)), HELD);
    });
    for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, release);
    let typed = 0;
    button.addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) { typed = e.timeStamp; hit(e.timeStamp); } });
    button.addEventListener('click', (e) => { if (!e.detail && e.timeStamp - typed > 400) hit(e.timeStamp); });
    button.addEventListener('contextmenu', (e) => e.preventDefault());
    view.o.tap = (e) => hit(e.timeStamp);
    view.o.after = () => {
      const gap = s.last === null || s.over || still.matches ? null : performance.now() - s.last;
      needle.hidden = gap === null;
      if (gap === null) { delete beat.dataset.zone; return; }
      beat.dataset.zone = zone(gap);
      needle.style.left = place(gap) * 100 + '%';
    };

    for (const b of all('[data-mode]', root)) b.addEventListener('click', () => begin(b.dataset.mode));
    $('[data-again]').addEventListener('click', () => begin());
    hint.addEventListener('click', () => { const on = hint.getAttribute('aria-pressed') !== 'true'; hint.setAttribute('aria-pressed', String(on)); beat.classList.toggle('blind', !on); });
    noise.addEventListener('click', () => { const on = !sound; if (on) sound = new AudioContext(); else { sound.close(); sound = null; } noise.setAttribute('aria-pressed', String(on)); if (on) ring('start'); });
    live(root);
    begin();
    root.smithy = { beast, view, hit, begin, get state() { return s; } };
  }

  const form = (n, last) => ({ one: 0, few: 1, many: 2 }[plural.select(n)] ?? last);
  const lore = (box, name, kind, lines) => {
    const head = make('lore-name', 'b', name);
    head.dataset.kind = kind;
    box.replaceChildren(head, ...lines.map(([text, tail, look = '']) => { const p = make(look, 'span', text); if (tail) p.append(make('', 'em', tail)); return p; }));
  };
  const rows = (root, q, pick) => {
    const list = all(q, root).map((row) => {
      const cell = row.cells[0], b = make('beast-play', 'button');
      b.type = 'button'; b.append(...cell.childNodes); cell.append(b);
      row.addEventListener('click', () => choose(row));
      return { row, b };
    });
    const choose = (row) => { for (const l of list) { l.row.classList.toggle('now', l.row === row); l.b.setAttribute('aria-pressed', String(l.row === row)); } pick(row.dataset); };
    choose(list[0].row);
    return choose;
  };

  const mend = document.querySelector('[data-mend]');
  if (mend) {
    const { things, icons, words, hits, levels, per } = JSON.parse(mend.dataset.mend), picks = all('.mend-thing', mend), rules = all('.rule input', mend), said = {};
    const count = (n, key) => { const f = words[key].split('|'); return n.toLocaleString(lang) + '\u00a0' + f[form(n, f.length - 1)]; };
    const pay = (key, n) => { const p = make('mend-pay'); p.append(icon(icons[key]), count(n, key)); return p; };
    const show = (key, ...parts) => mend.querySelector(`[data-row="${key}"] div`).replaceChildren(...parts);
    let id = 'netherite_pickaxe';
    const paint = () => {
      for (const r of rules) {
        const n = said[r.dataset.ask] = +r.value, f = words[r.dataset.ask].split('|');
        r.nextElementSibling.textContent = fill(f.length < 2 || !n ? f[0] : f[1 + form(n, f.length - 2)], { n });
      }
      const t = things[id], worn = Math.min(t.max - 1, Math.round(t.max * said.wear / 100));
      for (const b of picks) {
        b.setAttribute('aria-pressed', String(b.dataset.id === id));
        b.querySelector('u')?.remove();
        if (b.dataset.id === id) { const u = make('smith-worn', 'u'), left = 1 - worn / t.max; u.style.setProperty('--left', Math.round(13 * left) * 2 + 'px'); u.style.setProperty('--hue', Math.round(left * 120)); b.append(u); }
      }
      mend.querySelector('.mend-name').textContent = t.name;
      const blows = Math.ceil(worn / Math.max(1, Math.floor(t.max / hits)));
      if (t.hammer) show('hammer', pay(t.hammer, blows), make('mend-pay', 'span', count(blows * levels, 'level')), make('mend-note', 'span', count(blows, 'blow'))); else show('hammer', words.no);
      show('smith', pay('amber', Math.max(1, Math.ceil(t.smith * worn / t.max * (1 + per * said.charms)))));
      const units = Math.ceil(worn / Math.floor(t.max / 4)), cost = units + 2 ** said.times - 1;
      if (!t.anvil) show('anvil', words.two); else if (cost > 39) show('anvil', words.dear); else show('anvil', pay(t.anvil, units), make('mend-pay', 'span', count(cost, 'level')));
    };
    for (const b of picks) b.addEventListener('click', () => { id = b.dataset.id; paint(); });
    for (const r of rules) r.addEventListener('input', paint);
    mend.hidden = false;
    paint();
  }

  const tomes = document.querySelector('[data-tomes]');
  if (tomes) {
    const { charms, words } = JSON.parse(tomes.dataset.tomes), [pick, book] = all('.lore', tomes), more = tomes.querySelector('[data-more]');
    let kind = 'crude';
    const take = () => {
      const half = charms.map((c, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).slice(0, Math.ceil(charms.length / 2)).map((c) => c[1]);
      const goes = charms.map(([, bad], i) => (kind === 'crude' ? half.includes(i) : kind === 'refined' || !bad)), look = (bad) => (bad ? 'curse' : '');
      lore(pick, words.thing, kind === 'perfect' ? 'plain' : 'gone', charms.map(([text, bad], i) => [text, '', `${look(bad)} ${goes[i] ? 'went' : 'lost'}`]).concat([[kind === 'perfect' ? words.bare : words.gone, '', 'last']]));
      lore(book, words.book, 'book', charms.filter((c, i) => goes[i]).map(([text, bad]) => [text, '', look(bad)]));
      more.parentNode.hidden = kind !== 'crude';
    };
    live(tomes);
    rows(tomes, '[data-tome]', (d) => { kind = d.tome; take(); });
    more.addEventListener('click', take);
  }

  const story = document.querySelector('[data-stories]');
  if (story) {
    const things = JSON.parse(story.dataset.stories), slot = story.querySelector('.slot'), box = story.querySelector('.lore');
    live(story);
    rows(story, '[data-story]', (d) => { const [name, i, lines] = things[d.story]; slot.replaceChildren(icon(i)); lore(box, name, 'plain', lines.map(([a, b]) => [a + ': ', b])); });
  }
})();
