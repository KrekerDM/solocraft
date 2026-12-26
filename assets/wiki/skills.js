(() => {
  'use strict';
  const root = document.querySelector('[data-skills]');
  if (!root) return;
  const d = JSON.parse(root.dataset.skills), w = d.words, still = matchMedia('(prefers-reduced-motion: reduce)');
  const all = (q, n = document) => [...n.querySelectorAll(q)], one = (q, n = root) => n.querySelector(q);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const make = (cls, tag = 'div') => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const lang = document.documentElement.lang || 'ru', TOP = 100;
  const num = (v, digits = 2) => {
    const [a, b] = String(Math.round(v * 10 ** digits) / 10 ** digits).split('.');
    const big = a.replace(/\B(?=(\d{3})+$)/g, lang === 'en' ? ',' : '\u00a0');
    return b ? big + (lang === 'en' ? '.' : ',') + b : big;
  };
  const forms = (n, list) => { const [a, b, c] = list.split('|'), t = n % 100, u = n % 10; return u === 1 && t !== 11 ? a : u > 1 && u < 5 && !(t > 11 && t < 15) ? b : c ?? b; };

  const cost = (n) => 100 * (n - 1) ** 2 + 100;
  const worth = ([start, every, base, per], level) => Math.round((base + per * Math.max(0, Math.floor((level - start) / every))) * 1e4) / 1e4;
  const points = ([, value, every], level) => value * Math.ceil(level / every);
  const state = { at: d.ids[0], level: Object.fromEntries(d.ids.map((s) => [s, 0])), got: Object.fromEntries(d.ids.map((s) => [s, 0])), goal: 30, week: false };
  const pace = (s, level) => (1 + (level >= d.grow[s][0] ? worth(d.grow[s], level) / 100 : 0)) * (state.week ? 2 : 1);
  const many = (s, xp, low, high) => { let sum = 0; for (let n = low + 1; n <= high; n++) sum += cost(n) / (xp * pace(s, n - 1)); return Math.ceil(sum - 1e-9); };
  const total = () => {
    const t = d.trait, sums = {};
    for (const s of d.ids) for (const stat of d.stats[s]) sums[stat[0]] = (sums[stat[0]] || 0) + points(stat, state.level[s]);
    const g = (k) => sums[k] || 0, hp = 20 + g('health') * t.health;
    const hearts = Math.max(...Object.keys(t.hearts).filter((k) => t.hearts[k] <= hp + 1e-9).map(Number));
    return {
      hp, hearts, damage: g('strength') * t.damage, taken: 100 * (1 - t.toughBase ** (-g('toughness') * t.tough)), crit: g('crit_chance'), force: g('crit_damage'), heal: g('regeneration') * t.regen,
      luck: g('luck') * t.luck, mana: t.manaBase + g('wisdom') * t.mana, flow: t.manaRegenBase + g('regeneration') * t.manaRegen, xp: g('wisdom') * t.xp, anvil: 100 * (1 - t.anvilBase ** (-g('wisdom') * t.anvil)),
    };
  };
  const DIGITS = { heal: 2, flow: 2, taken: 1, crit: 1, force: 1, xp: 1, anvil: 1, damage: 1 };

  const cells = all('[data-id]', root), slider = one('.rule input'), said = one('.rule output'), sums = all('[data-sum]', root), shelf = one('.skills-hearts');
  const doer = one('[data-mana]'), hint = doer.nextElementSibling, sections = all('.skill');
  let scene = null;

  const label = (s) => fill(w.level, { name: d.names[s], n: state.level[s] });

  function paintSums() {
    const got = total();
    for (const row of sums) {
      row.querySelector('dd').textContent = d.sums[row.dataset.sum].replace(/\{(\w+)\}/g, (m, k) => (k === 'hearts' ? `${got.hearts} ${forms(got.hearts, w.hearts)}` : num(got[k], DIGITS[k] || 0))).replace(/^[+−]0(?=\u00a0?%)/, '0');
    }
    if (shelf.children.length !== got.hearts) shelf.replaceChildren(...Array.from({ length: got.hearts }, () => make('', 'i')));
  }

  function paintSection() {
    const s = state.at, level = state.level[s];
    for (const n of sections) n.hidden = n.dataset.skill !== s;
    const box = sections.find((n) => n.dataset.skill === s);
    if (!box) return;
    all('[data-level]', box).forEach((n) => { n.textContent = level; });
    for (const row of all('[data-from]', box)) {
      const from = +row.dataset.from, rule = JSON.parse(row.dataset.rule), open = level >= from, at = Math.max(level, from);
      row.classList.toggle('shut', !open);
      all('[data-v]', row).forEach((n) => { if (!n.closest('[data-spend]')) n.textContent = num(worth(rule[n.dataset.v], at)); });
      const spend = row.querySelector('[data-spend]');
      if (spend) { const r = JSON.parse(spend.dataset.spend); all('[data-v]', spend).forEach((n) => { n.textContent = num(worth(r[n.dataset.v], at)); }); }
      const step = from + rule[0][1] * (Math.floor((at - from) / rule[0][1]) + 1), v = rule.map((r) => num(worth(r, step)));
      const later = row.querySelector('.skill-later');
      later.hidden = !open;
      later.textContent = step > TOP ? w.last : fill(w.next, { n: step, what: fill(row.dataset.brief, { value: v[0], value_2: v[1], duration: v[1] }) });
    }
    const spot = box.querySelector('[data-count]');
    if (count.parentNode !== spot) spot.append(count);
    if (state.goal <= level) state.goal = Math.min(TOP, Math.floor(level / 10) * 10 + 10);
    const done = level >= TOP;
    aim.parentNode.hidden = done; twice.hidden = done; full.hidden = !done;
    aim.min = Math.min(TOP, level + 1); aim.value = state.goal; aimed.textContent = fill(w.goal, { n: state.goal });
    twice.setAttribute('aria-pressed', String(state.week));
    all('[data-goal]', box).forEach((n) => { n.textContent = state.goal; });
    for (const row of all('[data-x]', box)) { const n = row.querySelector('[data-n]'); n.textContent = done ? '' : num(many(s, +row.dataset.x, level, state.goal)); }
    box.querySelectorAll('.skill-xp').forEach((t) => t.classList.toggle('done', done));
  }

  function paint() {
    const s = state.at;
    for (const b of cells) {
      const id = b.dataset.id;
      b.setAttribute('aria-pressed', String(id === s));
      b.setAttribute('aria-label', fill(w.cell, { name: d.names[id], n: state.level[id] }));
      b.querySelector('b').textContent = state.level[id];
    }
    slider.value = state.level[s];
    said.textContent = label(s); slider.setAttribute('aria-valuetext', label(s));
    const m = d.mana[s];
    doer.hidden = !m || !scene; hint.textContent = m ? m.how + '.' : w.none + '.';
    if (m) doer.textContent = fill(w.show, { name: m.name });
    paintSums(); paintSection();
  }

  const count = make('skill-goal'), rule = make('rule'), aim = make('', 'input'), aimed = make('', 'output'), twice = make('btn', 'button'), full = make('muted', 'p');
  aim.type = 'range'; aim.min = 1; aim.max = TOP; twice.type = 'button'; twice.textContent = w.week; full.textContent = w.top + '.'; full.hidden = true;
  rule.append(aim, aimed); count.append(rule, twice, full);
  aim.setAttribute('aria-label', fill(w.goal, { n: '' }).trim());
  aim.addEventListener('input', () => { state.goal = +aim.value; paintSection(); });
  twice.addEventListener('click', () => { state.week = !state.week; paintSection(); });

  const choose = (s, tell) => {
    state.at = s;
    scene?.play(s);
    if (tell) history.replaceState(null, '', '#' + s);
    paint();
  };
  cells.forEach((b) => b.addEventListener('click', () => choose(b.dataset.id, true)));
  slider.addEventListener('input', () => { state.level[state.at] = +slider.value; state.got[state.at] = 0; scene?.quiet(); paint(); });
  all('[data-all]', root).forEach((b) => b.addEventListener('click', () => { for (const s of d.ids) { state.level[s] = +b.dataset.all; state.got[s] = 0; } scene?.quiet(); paint(); }));

  function stage(host) {
    const { beast, view, go } = host.beast, box = host.querySelector('.beast-view');
    const top = make('skills-top'), text = make('skills-gain', 'p'), bar = make('skills-bar'), full = make('', 'i'), title = make('skills-title'), name = make('', 'b'), step = make('', 'span'), hud = make('screen-hud'), line = make('hud-line', 'p');
    bar.append(full); top.append(text, bar); title.append(name, step); line.setAttribute('role', 'status'); hud.append(line); box.append(top, title, hud);
    const clocks = {}, later = (k, n, f) => { clearTimeout(clocks[k]); clocks[k] = setTimeout(f, n); };
    const tell = (t, hot, keep) => { line.textContent = t; line.toggleAttribute('data-hot', !!hot); if (keep) later('line', keep, () => { line.textContent = ''; }); };
    let last = null, ran = null;

    const gain = (s) => {
      if (state.level[s] >= TOP) return;
      const plus = d.hit[s] * pace(s, state.level[s]), was = state.level[s];
      state.got[s] += plus;
      while (state.level[s] < TOP && state.got[s] >= cost(state.level[s] + 1)) { state.got[s] -= cost(state.level[s] + 1); state.level[s]++; }
      const part = state.level[s] < TOP ? state.got[s] / cost(state.level[s] + 1) : 1;
      text.textContent = ''; top.style.setProperty('--row', d.bars[s]); full.style.setProperty('--done', part);
      const [head, tail] = fill(d.line, { skill: d.names[s], xp_gained: '+' + num(plus, 1), percent: num(part * 100) }).split(/(?= \()/), grey = make('', 'span');
      grey.textContent = tail || ''; text.append(head, grey);
      top.classList.add('on'); later('top', 3000, () => top.classList.remove('on'));
      if (state.level[s] !== was) {
        name.textContent = d.names[s]; step.textContent = `${was} ➜ ${state.level[s]}`;
        title.classList.add('on'); later('title', 4000, () => title.classList.remove('on'));
        paint();
      }
    };

    const before = view.o.before;
    view.o.before = (v, tick) => {
      before(v, tick);
      const s = beast.name, hits = beast.data.gain[s];
      if (s !== ran || beast.since === null) { ran = s; last = null; }
      const t = (tick / 20 - beast.since) % beast.move[0];
      if (hits && s === state.at && last !== null) for (const h of hits.slice(2)) if (last <= t ? last < h && h <= t : h > last || h <= t) gain(s);
      last = t;
    };

    doer.addEventListener('click', () => {
      const m = d.mana[state.at];
      if (!m) return;
      const price = num(worth(m.price, Math.max(6, state.level[state.at]))), length = beast.data.anims[m.id][0] * 1000;
      go(m.id);
      const on = fill(m.on, { mana: price, percent: num(worth(m.price, Math.max(6, state.level[state.at])) * worth(m.value, Math.max(6, state.level[state.at]))) });
      if (still.matches) { tell(on, true, 4000); return; }
      if (m.up) tell(m.up);
      later('on', m.up ? 950 : 500, () => tell(on, true, m.off ? 0 : 2600));
      if (m.off) later('off', length + 200, () => tell(m.off, false, 1600));
    });

    scene = {
      play: (s) => {
        beast.base = beast.home = s; beast.dress(); beast.play(s); view.busy = false;
        if (still.matches) beast.was = null;
        clearTimeout(clocks.on); clearTimeout(clocks.off); tell('');
        scene.quiet();
        view.touch();
      },
      quiet: () => { top.classList.remove('on'); title.classList.remove('on'); },
      gain,
    };
    choose(state.at);
  }

  const DAY = 864e5, since = Date.parse(d.week.since + 'T00:00:00+03:00'), turn = Math.floor((Date.now() - since) / (7 * DAY)), current = turn >= 0 ? turn % d.week.order.length : -1;
  const asked = () => d.ids.find((s) => '#' + s === location.hash);
  for (const list of all('.skill-weeks')) {
    const li = list.children[current], mark = make('', 'b');
    if (li) { li.setAttribute('aria-current', 'true'); mark.textContent = list.dataset.now; li.append(mark); }
  }
  state.at = asked() || d.week.order[Math.max(0, current)];
  for (const n of all('[data-live]', root)) n.hidden = false;
  for (const n of all('[data-plain]', root)) n.hidden = true;
  paint();
  if (asked()) requestAnimationFrame(() => document.getElementById(state.at).scrollIntoView());
  addEventListener('hashchange', () => { const s = asked(); if (s) { choose(s); document.getElementById(s).scrollIntoView(); } });
  const host = one('[data-creature]');
  if (host.beast) stage(host); else host.addEventListener('ready', () => stage(host), { once: true });
  root.skills = { state, total, choose, many, paint, get scene() { return scene; } };
})();
