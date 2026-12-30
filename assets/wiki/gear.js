(() => {
  'use strict';
  const store = document.getElementById('gear-goods');
  if (!store) return;
  const d = JSON.parse(store.textContent), w = d.say;
  const lang = document.documentElement.lang || 'ru', rules = new Intl.PluralRules(lang);
  const all = (q, n = document) => [...n.querySelectorAll(q)], one = (q, n) => n.querySelector(q);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const count = (n, list) => { const f = d.forms[list].split('|'); return `${n.toLocaleString(lang)}\u00a0${f[{ one: 0, few: 1, many: 2 }[rules.select(n)] ?? f.length - 1]}`; };
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const wake = (root) => [root, ...all('[data-live]', root)].forEach((n) => { n.hidden = false; });
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'], MOST = 5;
  const num = (v) => String(Math.round(v * 100) / 100).replace('.', lang === 'en' ? '.' : ','), span = (a, b) => (a === b ? num(a) : `${num(a)}–${num(b)}`);
  const ware = (i) => { const n = make('i', 'gear-ware'); n.style.setProperty('--x', i % d.cols); n.style.setProperty('--y', Math.floor(i / d.cols)); return n; };
  const grade = (r) => `rarity r-${d.rarity[r][0]}`;
  const badge = (r) => make('span', grade(r), d.rarity[r][1]);
  const gem = (g, t) => d.gems[0].icon + g + (t - 1) * d.gems.length;

  const line = (p, lv, r, own) => {
    const roll = p.roll && (p.byrare ? [p.roll[0][0][r]] : p.roll[lv - 1]);
    return p.line[lv - 1].replace(/\{(\d)\}/g, (m, k) => (own ? num(own[k]) : span(...roll[k])));
  };
  const white = (box, text) => text.split(/((?:[+−-])?\d+(?:[.,–]\d+)*(?:-[йы]|th)?(?:\s?%)?)/).forEach((s, i) => { if (s) box.append(i % 2 ? make('b', '', s) : s); });

  const lore = (box, it) => {
    box.replaceChildren();
    if (!it) { box.append(make('span', 'gl-off', w.none)); return; }
    const name = make('b', it.r === undefined ? 'gl-name' : `gl-name r-${d.rarity[it.r][0]}`, it.t ?? d.names[it.i]);
    box.append(name);
    for (const [e, v] of it.e || []) box.append(make('span', d.ench[e][1] ? 'curse' : '', v === 1 && d.ench[e][2] ? d.ench[e][0] : `${d.ench[e][0]} ${ROMAN[v] || v}`));
    if (it.note) it.note.forEach((t) => box.append(make('span', '', t)));
    if (it.r === undefined) return;
    if (it.p.length) {
      box.append(make('span', 'gl-head', w.perks));
      for (const [n, lv, own] of it.p) {
        const p = d.perks[n], row = make('span', 'gl-perk'), top = Math.max(...p.top) > 1;
        row.append(make('i', '', p.name));
        if (top) row.append(' ', make('em', '', ROMAN[lv]));
        row.append(': ');
        white(row, line(p, lv, it.r, own));
        box.append(row);
      }
    }
    if (it.s) {
      box.append(make('span', 'gl-head', w.slots));
      for (let i = 0; i < it.s; i++) {
        const g = it.g && it.g[i], row = make('span', g ? 'gl-gem' : 'gl-off', g ? `${d.gems[g[0]].name} ${ROMAN[g[1]]}` : w.empty);
        if (g) row.prepend(ware(gem(...g)));
        box.append(row);
      }
    }
    if (it.a) {
      const kind = d.kinds[it.k], mail = ['helmet', 'chest', 'legs', 'boots', 'horse'].includes(kind.id);
      box.append(make('span', 'gl-when', kind.id === 'boots' ? w.foot : mail ? w.worn : w.hand));
      for (const [s, v] of it.a) box.append(make('span', v < 0 ? 'curse' : mail ? 'gl-mail' : 'gl-good', `${v < 0 ? '−' : '+'}${num(Math.abs(v))} ${d.stats[s]}`));
    }
  };

  const halls = [];

  const chest = (root) => {
    const cells = all('.gc-grid .slot', root), tip = one('.lore', root), name = one('.gc-name', root), open = one('[data-open]', root), take = one('[data-take]', root);
    const places = all('[data-place]', root), title = one('[data-title]', root), tally = one('.gc-tally', root), seen = [0, 0, 0, 0, 0];
    const turns = d.places.map(() => 0);
    let place = 0, now = null, on = null, chests = 0;
    const show = (it, cell) => {
      on = it;
      cells.forEach((c) => c.classList.toggle('on', c === cell));
      if (it && it.g && it.r === undefined) { const g = d.gems[it.g[0]]; lore(tip, { t: `${g.name} ${ROMAN[it.g[1]]}`, note: [g.tiers[it.g[1] - 1]] }); name.textContent = g.fit; } else {
        lore(tip, it);
        name.textContent = !it ? '' : it.n ? fill(w.find, { name: d.names[it.i], n: it.n }) : d.names[it.i];
        if (it && it.r !== undefined) name.append(' ', badge(it.r));
      }
      take.hidden = !it || it.r === undefined || it.k < 0;
    };
    const lay = () => {
      cells.forEach((c, i) => {
        const it = now && now[i];
        c.replaceChildren(); c.disabled = !it; c.className = 'slot'; c.removeAttribute('aria-label'); c.style.setProperty('--n', i);
        if (!it) return;
        const stone = it.g && it.r === undefined;
        c.append(ware(stone ? gem(...it.g) : it.i));
        if (it.n > 1) c.append(make('b', '', it.n));
        if (it.r !== undefined) c.classList.add(`r-${d.rarity[it.r][0]}`, 'rare');
        c.setAttribute('aria-label', stone ? `${d.gems[it.g[0]].name} ${ROMAN[it.g[1]]}` : it.t ?? d.names[it.i]);
      });
      title.textContent = `${w.title}: ${d.places[place].name}`;
      const best = now ? Object.entries(now).filter(([, it]) => it.r !== undefined).sort((a, b) => b[1].r - a[1].r)[0] : null;
      show(best ? best[1] : null, best ? cells[best[0]] : null);
    };
    const count_ = () => {
      open.textContent = chests ? w.more : w.open;
      tally.replaceChildren();
      if (!chests) return;
      tally.append(fill(chests === 1 ? w.first : w.tally, { chests: count(chests, 'chests'), rare: count(seen.reduce((a, b) => a + b), 'rare') }));
      seen.forEach((n, r) => { if (n) tally.append(' ', make('span', grade(r), fill(w.split, { name: d.rarity[r][1], n }))); });
    };
    const next = () => {
      const list = d.places[place].chests;
      now = list[turns[place]++ % list.length];
      chests++;
      for (const it of Object.values(now)) if (it.r !== undefined) seen[it.r]++;
      root.classList.remove('fresh'); void root.offsetWidth; root.classList.add('fresh');
      lay(); count_();
    };
    open.addEventListener('click', next);
    places.forEach((b) => b.addEventListener('click', () => { place = +b.dataset.place; press(places, b); next(); }));
    cells.forEach((c, i) => ['click', 'pointerenter', 'focus'].forEach((t) => c.addEventListener(t, () => { if (now && now[i]) show(now[i], c); })));
    take.textContent = w.take;
    take.addEventListener('click', () => { const h = halls[0]; if (h && on) { h.take(on); h.root.scrollIntoView({ block: 'start' }); } });
    wake(root);
    take.hidden = true;
    lay(); count_();
  };

  const hall = (root) => {
    const kinds = all('[data-kind]', root), ranks = all('[data-rank]', root), list = one('.gh-list ul', root), tip = one('.lore', root), name = one('.gc-name', root), about = one('.gh-about', root);
    const sockets = one('[data-sockets]', root), stones = one('[data-gems]', root), price = one('.gh-price', root), held = one('.gh-count', root), scene = one('[data-creature]', root);
    const s = { k: d.kinds.findIndex((k) => k.id === 'sword'), r: 2, p: new Map(), s: 3, g: [], from: null, last: null };
    let stage = null;
    const core = d.gems.findIndex((g) => g.id === 'socket_core');
    const fits = (g) => {
      const k = d.kinds[s.k].id, id = d.gems[g].id, mail = ['helmet', 'chest', 'legs', 'boots'].includes(k), arms = ['sword', 'axe', 'mace', 'trident', 'spear', 'bow'].includes(k);
      if (id === 'socket_core') return true;
      if (id === 'pyrite') return mail || k === 'shield';
      if (id === 'obsidian') return k === 'shield';
      if (id === 'quartz') return ['pickaxe', 'axe', 'shovel', 'hoe'].includes(k);
      if (id === 'topaz') return k === 'bow' || k === 'trident';
      if (id === 'amber') return arms && k !== 'bow';
      if (['ruby', 'onyx', 'garnet', 'magnetite'].includes(id)) return arms;
      if (['aquamarine', 'peridot'].includes(id)) return k === 'boots';
      if (id === 'emerald') return k === 'chest';
      return mail;
    };
    const cost = () => {
      const had = s.from ? s.from.had : new Map();
      let sum = 0;
      for (const [n, lv] of s.p) sum += had.has(n) ? Math.max(0, lv - had.get(n)) * d.price.raise : d.price.write + (lv - 1) * d.price.raise;
      for (const n of had.keys()) if (!s.p.has(n)) sum += d.price.drop;
      return sum;
    };
    const play = (move) => { if (stage) { stage.beast.play(move); stage.view.busy = true; stage.view.touch(); } };
    const tell = (n) => { s.last = n; about.textContent = ''; if (n === null) return; const p = d.perks[n], lv = s.p.get(n) || 1; about.append(make('b', '', p.name), `${p.own ? ` (${p.own})` : ''}. `, p.about[lv - 1] ?? p.about[0]); };
    const step = (text, label, off, act) => { const b = make('button', 'btn', text); b.type = 'button'; b.disabled = off; b.title = label; b.setAttribute('aria-label', label); b.addEventListener('click', act); return b; };
    list.addEventListener('click', () => root.classList.add('used'));
    const draw = (focus) => {
      const kind = d.kinds[s.k], most = d.most[s.r], full = s.p.size >= most;
      list.replaceChildren();
      for (const n of kind.perks) {
        const p = d.perks[n], top = p.top[s.r], lv = s.p.get(n) || 0;
        if (!top && !lv) continue;
        const foe = (p.not || []).concat(d.perks.filter((q) => (q.not || []).includes(p.id)).map((q) => q.id)).map((id) => d.perks.findIndex((q) => q.id === id)).find((q) => s.p.has(q));
        const row = make('li', lv ? 'on' : ''), b = make('button', 'gh-name', p.name), roof = Math.max(top, lv);
        b.type = 'button'; b.setAttribute('aria-pressed', String(s.last === n)); b.addEventListener('click', () => { tell(n); draw(`name${n}`); }); b.dataset.at = `name${n}`;
        const why = lv ? (lv >= roof ? w.top : fill(w.up, { name: p.name, level: ROMAN[lv + 1] })) : foe !== undefined ? fill(w.clash, { name: d.perks[foe].name }) : full ? w.full : fill(w.add, { name: p.name });
        const minus = step('−', fill(w.drop, { name: p.name }), !lv, () => { s.p.delete(n); tell(n); draw(`up${n}`); play('drop'); });
        const plus = step('+', why, lv ? lv >= roof : foe !== undefined || full, () => { s.p.set(n, lv + 1); tell(n); draw(`up${n}`); play('add'); });
        plus.dataset.at = `up${n}`;
        row.append(b, minus, make('span', 'gh-lv', lv ? ROMAN[lv] : ''), plus);
        list.append(row);
      }
      held.textContent = fill(s.p.size > most ? w.over : w.holds, { n: s.p.size, most });
      const own = s.from && s.from.it, it = { i: own ? own.i : kind.icon, k: s.k, r: s.r, t: own ? own.t : kind.name, p: [...s.p].map(([n, lv]) => [n, lv, own && s.from.had.get(n) === lv ? s.from.own.get(n) : undefined]), s: s.s, g: s.g, e: own && own.e, a: own && own.a };
      lore(tip, it);
      if (!s.p.size) { const q = make('span', 'gl-off', w.bare); one('.gl-head', tip).before(q); }
      name.replaceChildren(own ? d.names[own.i] : kind.name, ' ', badge(s.r));
      sockets.replaceChildren(...Array.from({ length: s.s }, (_, i) => {
        const g = s.g[i], b = make('button', 'slot'), text = g ? fill(g[1] < 3 ? w.gemon : w.gemoff, { name: d.gems[g[0]].name, rank: ROMAN[g[1]] }) : w.slot;
        b.type = 'button'; b.disabled = !g; b.title = text; b.setAttribute('aria-label', text); b.dataset.at = `slot${i}`;
        if (g) { b.append(ware(gem(...g))); b.addEventListener('click', () => { if (g[1] < 3) g[1]++; else s.g.splice(i, 1); speak(g[1] <= 3 && s.g[i] === g ? g : null); draw(`slot${i}`); play('add'); }); }
        return b;
      }));
      stones.replaceChildren(...d.gems.flatMap((g, n) => {
        if (!fits(n)) return [];
        const grows = n === core, off = grows ? s.s >= MOST : s.g.length >= s.s, b = make('button', 'slot'), text = fill(w.gem, { name: g.name, rank: 'I', text: g.tiers[0] });
        b.type = 'button'; b.title = off && !grows ? w.gemfull : text; b.setAttribute('aria-label', text); b.disabled = off; b.dataset.at = `gem${n}`;
        b.append(ware(gem(n, 1)));
        b.addEventListener('click', () => { if (grows) s.s++; else s.g.push([n, 1]); speak([n, 1]); draw(`gem${n}`); play('add'); });
        return [b];
      }));
      const sum = cost(), l = (v) => v.toLocaleString(lang);
      price.textContent = '';
      if (s.from) price.append(w.found, ' ');
      if (sum) price.append(fill(s.from ? w.paid : w.price, { n: l(sum) }), ' ', fill(w.worth, { a: count(Math.ceil(sum / d.gives[4]), 'mythic'), b: count(Math.ceil(sum / d.gives[0]), 'common') }));
      if (focus) { const n = one(`[data-at="${focus}"]`, root); if (n && !n.disabled) n.focus({ preventScroll: true }); }
    };
    const speak = (g) => { about.textContent = ''; s.last = null; if (g) { const { name: word, own, tiers } = d.gems[g[0]]; about.append(make('b', '', `${word} ${ROMAN[g[1]]}`), `${own ? ` (${own})` : ''}. `, tiers[g[1] - 1]); } };
    const show = () => {
      press(kinds, kinds[s.k]); press(ranks, ranks[s.r]);
      if (!stage) return;
      const { beast, view } = stage, move = `pick_${d.kinds[s.k].id}`;
      beast.suit = d.rarity[s.r][0]; beast.dress();
      if (beast.base !== move) { beast.base = move; beast.play(move); }
      view.busy = true; view.touch();
    };
    const pick = (k) => { if (k === s.k && !s.from) return; Object.assign(s, { k, p: new Map(), g: [], s: 3, from: null }); speak(null); show(); draw(); };
    kinds.forEach((b) => b.addEventListener('click', () => pick(+b.dataset.kind)));
    ranks.forEach((b) => b.addEventListener('click', () => {
      s.r = +b.dataset.rank; s.from = null;
      for (const [n, lv] of [...s.p]) { const top = d.perks[n].top[s.r]; if (!top) s.p.delete(n); else if (lv > top) s.p.set(n, top); }
      while (s.p.size > d.most[s.r]) s.p.delete([...s.p.keys()].pop());
      show(); draw();
    }));
    const take = (it) => {
      const had = new Map(it.p.map(([n, lv]) => [n, lv])), own = new Map(it.p.map(([n, , v]) => [n, v]));
      Object.assign(s, { k: it.k, r: it.r, p: new Map(had), s: it.s, g: [], from: { it, had, own } });
      speak(null); show(); draw();
    };
    halls.push({ root, take, s });
    wake(root);
    show(); draw();
    if (s.p.size === 0) { const n = d.kinds[s.k].perks[0]; s.p.set(n, 1); tell(n); draw(); }
    const start = () => {
      stage = scene.beast;
      const { view, beast } = stage, spots = beast.data.spots;
      const aim = (e) => {
        if (!view.cam) return -1;
        const r = view.ray(e), k = beast.k;
        let best = -1, far = 9;
        d.kinds.forEach((kind, i) => {
          const [x, y, z, a, b] = spots[kind.id], t = (z * k - r.from[2]) / r.to[2], dx = Math.abs(r.from[0] + r.to[0] * t - x * k) / (a * k / 2), dy = Math.abs(r.from[1] + r.to[1] * t - y * k) / (b * k / 2), m = Math.max(dx, dy);
          if (m < 1.08 && m < far) { far = m; best = i; }
        });
        return best;
      };
      view.o.tap = (e) => { const i = aim(e); if (i >= 0) pick(i); };
      view.o.hover = (e) => { const i = aim(e); view.cv.style.cursor = i >= 0 ? 'pointer' : ''; view.cv.title = i >= 0 ? d.kinds[i].name : ''; };
      show();
    };
    if (scene.beast) start(); else scene.addEventListener('ready', start, { once: true });
  };

  all('.gear-hall').forEach(hall);
  all('.gear-chest').forEach(chest);
})();
