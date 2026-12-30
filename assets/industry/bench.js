(async () => {
  'use strict';
  const root = document.getElementById('bench');
  if (!root) return;
  if (!Industry.can()) { root.querySelector('.b-none [data-copy]').dataset.copy = location.href; return; }
  const { DIR, BACK, key, add, clamp, still, Scene, sim: { ROCK, FROST } } = Industry;
  const W = JSON.parse(document.getElementById('bench-words').textContent);
  const LANG = { ru: 0, en: 1, uk: 2, be: 3, pl: 4 }[document.documentElement.lang] ?? 0;
  const $ = (s, el = root) => el.querySelector(s), $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const PHONE = matchMedia('(hover: none) and (pointer: coarse)').matches;
  root.classList.toggle('phone', PHONE);
  const SIZE = 16, TALL = 10, HOUR = 72000, STORE = 'solocraft-bench';
  const LAYERS = ['i', 'e', 'f'], KINDS = ['speed', 'efficiency', 'energy', 'fluid', 'range'];
  const num = (v) => Math.round(v).toLocaleString(document.documentElement.lang || 'ru');
  const say = (text, o = {}) => text.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const but = (text, act, cls = 'btn') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', act); return b; };

  let rules, plans;
  try {
    [rules, plans] = await Promise.all([Industry.get('rules.json'), Industry.get('plans.json'), Industry.load(), Industry.icons()]);
  } catch (e) {
    root.classList.add('off');
    $('.b-say').textContent = W.broken;
    throw e;
  }
  const M = Industry.data.machines, ITEM = new Map(rules.blocks.map(([m, i]) => [m, i]));
  const item = (id) => ITEM.get(id) || id;
  const name = (id) => { const i = item(id), n = Industry.data.names[i] || rules.names[i]; return n ? n[LANG] : i; };
  const wire = (id) => !!M[id]?.cable, NATURE = new Set(['water', 'lava', 'grass', 'dirt', 'farmland', 'wheat/7']);
  const PLACED = new Set(rules.tabs.flatMap(([, l]) => l));
  const turns = (id) => !!M[id] && !wire(id) && M[id].open !== 'FLBRUD' || ['chest', 'barrel', 'auto_fisher', 'auto_crafter'].includes(id);

  let blocks = new Map(), sel = null, hand = { kind: 'hand' }, layer = 'i', spun = 0, last = null, over = null;
  const past = [], next = [];
  const live = new Industry.Live($('canvas'), rules, {
    view: { free: true, box: [[0, 0, 0], [SIZE, 3, SIZE]], area: [0, 0, SIZE, SIZE], ground: 0, fade: false, roam: [[-2, -1, -2], [SIZE + 2, TALL, SIZE + 2]], pitch: .62, margin: .98, line: [.8, .9, 1, .34], low: .12,
      wheel: () => document.activeElement === $('canvas'), hover, tap, leave: () => { over = null; ghost(); }, moved: () => { if (over) { over = null; ghost(); } } },
    marks: (out) => marks(out), show: refresh,
  });
  const view = live.view, cv = view.cv;

  const at = (x, y, z) => blocks.get(key(x, y, z));
  const inside = (x, y, z) => x >= 0 && z >= 0 && y >= 0 && x < SIZE && z < SIZE && y < TALL;
  const taken = (x, y, z) => {
    if (at(x, y, z)) return true;
    for (let k = 1; k < 4; k++) if (at(x, y - k, z)?.id === 'wind_turbine') return true;
    return [...blocks.values()].some((b) => b.id === 'quarry' && b.y === y && within(b, x, z));
  };
  const within = (b, x, z) => { const [x1, z1, x2, z2] = Scene.pit(b); return x >= x1 && x <= x2 && z >= z1 && z <= z2; };
  const facing = () => { const v = [Math.sin(view.yaw), -Math.cos(view.yaw)]; let best = 0, top = -9; DIR.slice(0, 4).forEach((d, i) => { const k = d[0] * v[0] + d[2] * v[1]; if (k > top) { top = k; best = i; } }); return (best + spun) % 4; };

  function refuse(b) {
    if (!inside(b.x, b.y, b.z)) return 'outside';
    if (taken(b.x, b.y, b.z)) return 'taken';
    if (b.id === 'wind_turbine') { if (b.y + 3 >= TALL) return 'tall'; for (let k = 1; k < 4; k++) if (taken(b.x, b.y + k, b.z)) return 'tall'; }
    if (b.id === 'quarry') {
      const [x1, z1, x2, z2] = Scene.pit(b);
      if (x1 < 0 || z1 < 0 || x2 >= SIZE || z2 >= SIZE) return 'frame';
      if ([...blocks.values()].some((q) => q.y === b.y && within(b, q.x, q.z))) return 'frame';
    }
    return null;
  }
  const make = (id, x, y, z, f = facing()) => { const b = { id, x, y, z, f: turns(id) ? f : 0 }; if (id === 'quarry') Object.assign(b, { size: 7, small: true, legs: 0 }); return b; };

  const PLAIN = ['f', 'mode', 'up', 'sides', 'cut', 'size', 'put', 'pour', 'charge', 'vat'];
  const plain = (b) => { const o = [b.id, b.x, b.y, b.z], q = {}; for (const k of PLAIN) if (b[k] !== undefined && b[k] !== 0 && !(typeof b[k] === 'object' && !Object.keys(b[k]).length)) q[k] = b[k]; return Object.keys(q).length ? [...o, q] : o; };
  const pack = () => JSON.stringify({ v: 1, b: [...blocks.values()].map(plain) });

  function unpack(text) {
    const src = JSON.parse(text), out = [], whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
    if (src?.v !== 1 || !Array.isArray(src.b) || src.b.length > SIZE * SIZE * TALL) throw new Error('чужая запись');
    const known = (id) => typeof id === 'string' && /^[a-z_]+$/.test(id) && (Object.hasOwn(Industry.data.names, id) || Object.hasOwn(rules.names, id));
    for (const row of src.b) {
      if (!Array.isArray(row)) continue;
      const [id, x, y, z, o = {}] = row;
      if (!PLACED.has(id) || !whole(x, 0, SIZE - 1) || !whole(y, 0, TALL - 1) || !whole(z, 0, SIZE - 1) || typeof o !== 'object' || !o) continue;
      const b = make(id, x, y, z, whole(o.f, 0, 3) ? o.f : 0), m = M[id] || {};
      if (typeof o.mode === 'string' && modes(b).includes(o.mode)) b.mode = o.mode;
      if (whole(o.size, 1, 14)) b.size = o.size;
      if (o.up && m.up) { b.up = {}; for (const k of m.up) if (whole(o.up[k], 1, 10)) b.up[k] = o.up[k]; }
      if (o.sides) { b.sides = {}; for (const r of LAYERS) if (m[r] && o.sides[r]) { b.sides[r] = {}; for (let d = 0; d < 6; d++) if (allowed(b, r).includes(o.sides[r][d])) b.sides[r][d] = o.sides[r][d]; } }
      if (Array.isArray(o.cut) && wire(id)) b.cut = o.cut.filter((d) => whole(d, 0, 5)).slice(0, 6);
      if (o.vat && id === 'cobblestone_generator') { b.vat = {}; for (let d = 0; d < 6; d++) if (whole(o.vat[d], 0, 1)) b.vat[d] = o.vat[d]; }
      if (whole(o.charge, 1, 2e9)) b.charge = o.charge;
      if (o.put && typeof o.put === 'object') { b.put = {}; for (const k of ['in', 'out', 'fuel', 'all']) if (Array.isArray(o.put[k])) b.put[k] = o.put[k].filter((p) => Array.isArray(p) && known(p[0]) && whole(p[1], 1, 1e6)).slice(0, 27).map((p) => [p[0], p[1]]); }
      if (o.pour && typeof o.pour === 'object') { b.pour = {}; for (const k of ['any', 'water', 'lava']) { const p = o.pour[k]; if (Array.isArray(p) && (p[0] === 'water' || p[0] === 'lava') && whole(p[1], 1, 2e9)) b.pour[k] = [p[0], p[1]]; } }
      out.push(b);
    }
    return out;
  }

  let shot = '';
  function change(act, fresh = false) {
    const before = shot || pack();
    act();
    const now = pack();
    if (now === before && !fresh) return;
    if (now !== before) { past.push(before); if (past.length > 200) past.shift(); next.length = 0; }
    settle(fresh);
  }
  function settle(fresh = false) {
    shot = pack();
    live.set([...blocks.values()], fresh);
    if (sel && blocks.get(key(sel.x, sel.y, sel.z)) !== sel) sel = blocks.get(key(sel.x, sel.y, sel.z)) || null;
    try { localStorage.setItem(STORE, shot); } catch { }
    $('.b-pick select').value = '';
    redraw(); ghost();
  }
  function load(list) {
    const old = blocks;
    blocks = new Map();
    for (const b of list) { const k = key(b.x, b.y, b.z), was = old.get(k); if (blocks.has(k)) continue; if (was && was.id === b.id) { for (const p of PLAIN) if (b[p] === undefined) delete was[p]; else was[p] = b[p]; blocks.set(k, was); } else blocks.set(k, b); }
  }
  const back = (from, to) => { if (!from.length) return; to.push(shot); load(unpack(from.pop())); settle(); };

  function put(b) {
    const no = refuse(b);
    if (no) return tell(W.no[no]);
    change(() => blocks.set(key(b.x, b.y, b.z), b));
    last = b;
  }
  function pull(to) {
    if (!last || !at(last.x, last.y, last.z)) return put(to);
    const p = [last.x, last.y, last.z], goal = [to.x, to.y, to.z], row = [], long = Math.abs(goal[0] - p[0]) >= Math.abs(goal[2] - p[2]) ? [0, 2, 1] : [2, 0, 1];
    for (const a of long) while (p[a] !== goal[a]) { p[a] += Math.sign(goal[a] - p[a]); row.push(make(to.id, ...p, to.f)); }
    change(() => { for (const b of row) if (!refuse(b)) { blocks.set(key(b.x, b.y, b.z), b); last = b; } });
  }
  function drop(b) { change(() => blocks.delete(key(b.x, b.y, b.z))); if (sel === b) pick(null); }
  function rotate(b) {
    if (!turns(b.id)) return;
    change(() => {
      const was = b.f || 0, shift = (o) => { if (!o) return o; const n = {}; for (const d in o) n[d < 4 ? (+d + 1) % 4 : d] = o[d]; return n; };
      blocks.delete(key(b.x, b.y, b.z));
      b.f = (was + 1) % 4;
      if (b.id === 'quarry') for (let i = 0; i < 4 && refuse(b); i++) b.f = (b.f + 1) % 4;
      if (b.sides) for (const r in b.sides) b.sides[r] = shift(b.sides[r]);
      if (b.vat) b.vat = shift(b.vat);
      blocks.set(key(b.x, b.y, b.z), b);
    });
  }

  const allowed = (b, r) => { const k = M[b.id]?.[r]; return !k ? [] : k === 'buf' ? ['buf', 'in', 'out', 'no'] : [k, 'no']; };
  const side = (b, r, d) => { const m = M[b.id]; if (!m || m.cable || !m[r] || !m.open.includes('FLBRUD'[turned(b, d)])) return null; return b.sides?.[r]?.[d] || m[r]; };
  const turned = (b, d) => d < 4 ? (d - (b.f || 0) + 4) % 4 : d;
  const TWO = 'cobblestone_generator';
  function flip(b, r, d) {
    const now = side(b, r, d);
    if (!now) return tell(say(W.shut, { name: name(b.id) }));
    change(() => {
      b.sides = b.sides || {}; b.sides[r] = b.sides[r] || {};
      if (b.id === TWO && r === 'f') {
        const all = [['buf', 0], ['buf', 1], ['in', 0], ['in', 1], ['no', 0]], i = all.findIndex(([m, v]) => m === now && (m === 'no' || v === (b.vat?.[d] || 0))), [m, v] = all[(i + 1) % all.length];
        b.sides.f[d] = m; b.vat = b.vat || {}; b.vat[d] = v;
        return;
      }
      const all = allowed(b, r);
      b.sides[r][d] = all[(all.indexOf(now) + 1) % all.length];
      if (b.sides[r][d] === M[b.id][r]) delete b.sides[r][d];
    });
  }
  function snip(b, d) { change(() => { const s = new Set(b.cut || []); if (s.has(d)) s.delete(d); else s.add(d); b.cut = [...s]; }); }

  function modes(b) {
    switch (b.id) {
      case 'mechanical_press': return ['plate', 'gear'];
      case TWO: return Object.keys(ROCK);
      case 'freezer': return Object.keys(FROST);
      case 'fluid_infuser': return ['insert', 'extract'];
      case 'pump': return ['replace', 'pump'];
      case 'auto_crafter': return Object.keys(rules.craft);
    }
    return [];
  }
  const FACE = { plate: 'iron_plate', gear: 'iron_gear', insert: 'water_bucket', extract: 'bucket' };

  function take(h) {
    hand = h; spun = 0;
    root.dataset.hand = h.kind;
    for (const n of $$('[data-hand]')) n.setAttribute('aria-pressed', String(n.dataset.hand === (h.kind === 'item' ? 'item:' + h.id : h.kind)));
    if (h.kind === 'item') { pick(null); last = null; }
    $('.b-layers').hidden = h.kind !== 'wrench';
    tell(PHONE ? W.hint.phone : h.kind === 'item' ? say(W.hint.item, { name: name(h.id) }) : W.hint[h.kind]);
    ghost();
  }
  function pick(b) { sel = PHONE ? null : b; windowOf(); view.touch(); }

  let quiet = 0;
  function tell(text) { const n = $('.b-say'); n.textContent = text; n.classList.remove('new'); void n.offsetWidth; n.classList.add('new'); clearTimeout(quiet); }

  const spotOf = (p) => { if (!p) return null; const c = p.block ? add([p.block.x, p.block.y, p.block.z], DIR[p.side]) : add(p.cell, [0, 1, 0]); return c; };
  function armOf(e, p) {
    const { from, to } = view.ray(e), h = add(from, to, p.t), c = [p.block.x + .5, p.block.y + .5, p.block.z + .5], v = [h[0] - c[0], h[1] - c[1], h[2] - c[2]], a = v.reduce((m, x, i) => Math.abs(x) > Math.abs(v[m]) ? i : m, 0);
    return Math.abs(v[a]) > .15 ? DIR.findIndex((d) => d[a] === Math.sign(v[a])) : p.side;
  }

  function hover(e) { over = { p: view.pick(e, 0), e }; ghost(); }
  function tap(e) {
    if (PHONE) { over = { p: view.pick(e, 0), e }; return ghost(); }
    const p = view.pick(e, 0), right = e.button === 2;
    cv.focus({ preventScroll: true });
    if (e.button === 1) { if (p?.block) take({ kind: 'item', id: p.block.id }); return; }
    if (right || hand.kind === 'pick') { if (p?.block) drop(p.block); return after(e); }
    if (hand.kind === 'item') { const c = spotOf(p); if (c) { const b = make(hand.id, ...c); if (e.shiftKey) pull(b); else put(b); } return after(e); }
    if (!p?.block) { pick(null); return; }
    if (hand.kind === 'wrench') { if (wire(p.block.id)) snip(p.block, armOf(e, p)); else { flip(p.block, layer, p.side); pick(p.block); } return after(e); }
    pick(p.block);
  }
  const after = (e) => { if (e.pointerType === 'mouse') { over = { p: view.pick(e, 0), e }; ghost(); } else { over = null; ghost(); } };

  let aim = null;
  function ghost() {
    aim = null; view.extra = null;
    const tag = $('.b-tag'), p = over?.p;
    tag.hidden = true;
    if (hand.kind === 'item' && p) {
      const c = spotOf(p), b = make(hand.id, ...c), no = refuse(b);
      aim = { b, no };
      if (no !== 'outside' || inside(...c)) {
        const names = Industry.data.model[b.id] || [wire(b.id) ? `cable/${M[b.id].cable}/0` : b.id], turn = Industry.place(b.x + .5, b.y, b.z + .5, Industry.spin('y', -(b.f || 0) * Math.PI / 2));
        view.extra = [{ m: Industry.piece(names[0]), at: Industry.mul(turn, Industry.place(-.5, 0, -.5)), tint: no ? [1, .2, .15, .55] : [.75, .9, 1, .32], bright: true }];
      }
    } else if (p?.block) {
      const u = live.sim.of.get(p.block);
      tag.replaceChildren(el('b', '', name(p.block.id)));
      if (u) tag.append(el('span', '', words(u)));
      tag.hidden = false;
    }
    cv.style.cursor = p && (p.block || hand.kind === 'item') ? 'pointer' : 'grab';
    view.touch();
  }

  const TONE = { out: [1, .58, .16, .92], in: [.3, .58, 1, .92], buf: [.36, .85, .4, .92], no: [.35, .35, .38, .85] };
  function marks(out) {
    if (aim && (!aim.no || inside(aim.b.x, aim.b.y, aim.b.z))) {
      const { b, no } = aim, color = no ? [1, .3, .22, .95] : [1, 1, 1, .9];
      const [lo, hi] = b.id === 'quarry' ? (([x1, z1, x2, z2]) => [[x1, b.y, z1], [x2 + 1, b.y + 1, z2 + 1]])(Scene.pit(b)) : [[b.x, b.y, b.z], [b.x + 1, b.y + (b.id === 'wind_turbine' ? 4 : 1), b.z + 1]];
      Industry.frame(out, lo, hi, color, .014);
      zone(out, b, .5);
    }
    if (hand.kind === 'hand' && over?.p?.block && over.p.block !== sel) { const [lo, hi] = live.scene.bounds(over.p.block); Industry.frame(out, lo, hi, [.06, .06, .08, .75], .012); }
    if (sel) { const [lo, hi] = live.scene.bounds(sel.size && sel.id === 'quarry' ? { ...sel, small: true } : sel); Industry.frame(out, lo, hi, [1, .86, .3, 1], .022); zone(out, sel, .8); }
    if (hand.kind === 'wrench') for (const b of blocks.values()) if (M[b.id] && !wire(b.id)) DIR.forEach((d, i) => {
      const m = side(b, layer, i);
      if (!m) return;
      const c = [b.x + .5 + d[0] * .5, b.y + .5 + d[1] * .5, b.z + .5 + d[2] * .5], r = d.map((v) => v ? .02 : .2);
      Industry.bar(out, add(c, r, -1), add(c, r), TONE[m]);
      if (b.id === TWO && layer === 'f' && m !== 'no') Industry.bar(out, add(c, d.map((v) => v ? .035 : .09), -1), add(c, d.map((v) => v ? .035 : .09)), b.vat?.[i] ? [1, .45, .1, 1] : [.2, .5, 1, 1]);
    });
  }

  function zone(out, b, a) {
    const c = rules.cfg[b.id];
    if (!c?.range || b.id === 'chunk_loader') return;
    const [lo, hi] = Industry.area(b, c);
    lo[1] = Math.max(lo[1], 0); hi[1] = clamp(hi[1], lo[1] + .02, TALL);
    Industry.frame(out, lo, hi, [.55, .95, 1, a], .016);
    Industry.bar(out, [lo[0], lo[1] + .01, lo[2]], [hi[0], lo[1] + .02, hi[2]], [.45, .9, 1, .1 * a]);
  }

  function cell(tag = 'span', cls = '') {
    const n = el(tag, 'cell ' + cls);
    if (tag === 'button') n.type = 'button';
    n.append(el('i'), el('b'));
    return n;
  }
  function fill(n, id, count, tip, text) {
    const k = [id, count, tip, text].join('|');
    if (n.dataset.k === k) return n;
    n.dataset.k = k;
    const i = n.firstChild, p = id && Industry.cell(item(id));
    i.className = p ? 'it' : '';
    if (p) { i.style.setProperty('--x', p[0]); i.style.setProperty('--y', p[1]); }
    n.lastChild.textContent = !count || count === 1 ? '' : count > 9999 ? num(count / 1000) + W.thousand : count;
    if (id) { n.dataset.tip = tip || name(id); if (text) n.dataset.say = text; else delete n.dataset.say; } else { delete n.dataset.tip; delete n.dataset.say; }
    if (n.tagName === 'BUTTON') n.setAttribute('aria-label', (tip || (id ? name(id) : W.empty)) + (count > 1 ? ', ' + num(count) : ''));
    return n;
  }

  function words(u) {
    const s = live.state(u), t = u.tank.any || u.tank.water || u.tank.lava, o = {};
    if (s.code === 'makes') o.n = num(s.arg);
    if (s.code === 'runs' || s.code === 'pumps' || s.code === 'holds') o.name = name(s.arg || 'water');
    if (s.code === 'lack') o.name = s.arg.map(name).join(', ');
    if (s.code === 'charge') { o.n = num(u.e.n); o.p = num(u.e.n / u.e.cap * 100); }
    if (s.code === 'holds') o.n = num(t.n);
    if (s.code === 'stock') o.n = num(u.inv.all.count());
    return say(W.state[s.code === 'thirst' ? 'thirst_' + (s.arg || 'water') : s.code], o);
  }

  let beats = [], open = null, shown = null;
  const range = (b) => { const c = rules.cfg[b.id]; return b.id === 'quarry' ? [1, 14, 7] : b.id === 'chunk_loader' ? [0, 3, 0] : c?.range ? [Math.max(1, c.range[0]), c.range[1], c.range[2]] : null; };

  function windowOf() {
    const box = $('.b-win'), b = sel, same = shown === b, seat = same && box.contains(document.activeElement) ? [...box.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    beats = [];
    if (!same) open = null;
    shown = b;
    box.replaceChildren();
    box.hidden = !b;
    if (!b) return;
    const u = live.sim.of.get(b), m = M[b.id], head = el('header'), big = el('i', 'it big'), p = Industry.cell(item(b.id)), line = el('p', 'b-state');
    big.style.setProperty('--x', p[0]); big.style.setProperty('--y', p[1]);
    const t = el('div'); t.append(el('h2', '', name(b.id)), line);
    head.append(big, t, but('', () => pick(null), 'b-x'));
    head.lastChild.setAttribute('aria-label', W.close);
    box.append(head);
    if (wire(b.id)) {
      line.textContent = say(W.cable, { e: num(m.e_rate), i: num(m.i_rate), f: num(m.f_rate) });
      const now = el('p', 'muted'); box.append(now);
      beats.push(() => { const e = live.sim.nets.find((n) => n.r === 'e' && n.cables.includes(b)); now.textContent = e ? say(W.flow, { n: num(e.mean || 0) }) : W.noflow; });
    } else if (!u) line.textContent = W.plainblock;
    if (u) { beats.push(() => { const s = words(u); if (line.textContent !== s) line.textContent = s; }); gui(box, b, u); }
    if (u && modes(b).length) mode(box, b);
    if (range(b)) box.append(step(b.id === 'quarry' ? W.frame : W.reach, () => b.size ?? range(b)[2], range(b)[0], range(b)[1], (v) => { const q = { ...b, size: v }; blocks.delete(key(b.x, b.y, b.z)); const no = b.id === 'quarry' && refuse(q); blocks.set(key(b.x, b.y, b.z), b); if (no) return tell(W.no.frame); change(() => { b.size = v; }); windowOf(); }));
    if (m?.up) { const list = el('div', 'b-ups'); for (const k of KINDS) if (m.up.includes(k)) list.append(upgrade(b, k)); box.append(el('h3', '', W.ups), list); }
    if (m && !m.cable) sides(box, b);
    const row = el('div', 'b-row');
    if (turns(b.id)) row.append(but(W.turn, () => { rotate(b); windowOf(); }));
    row.append(but(W.remove, () => drop(b)));
    box.append(row);
    if (m) { const a = el('a', '', W.recipe); a.href = W.items + '#' + b.id; box.append(a); }
    beats.forEach((f) => f());
    if (seat >= 0) box.querySelectorAll('button')[seat]?.focus({ preventScroll: true });
  }

  function gui(box, b, u) {
    const g = el('div', 'b-gui'), entries = Object.entries(u.inv);
    if (u.e) g.append(gauge('e', () => [u.e.n, u.e.cap], () => say(W.energy, { n: num(u.e.n), m: num(u.e.cap) })));
    for (const [k, t] of Object.entries(u.tank)) if (Number.isFinite(t.cap)) g.append(gauge(() => t.kind || (k === 'lava' ? 'lava' : 'water'), () => [t.n, t.cap], () => say(W.fluid, { name: t.kind ? name(t.kind) : W.empty, n: num(t.n), m: t.cap > 1e12 ? '∞' : num(t.cap) })));
    entries.forEach(([k, q], i) => {
      if (i && entries.length > 1) { const a = el('span', 'b-arrow'); a.append(el('i')); beats.push(() => a.firstChild.style.setProperty('--p', Math.round(u.part * 16) / 16)); g.append(a); }
      g.append(slots(b, u, k, q));
    });
    if (g.childElementCount) box.append(g);
    const q = open && u.inv[open];
    if (q?.s.slice(0, 27).some((c) => !c)) shelf(b, u, open, q, g); else open = null;
    const row = el('div', 'b-row');
    if (/_power_cell$/.test(b.id)) row.append(but(W.charge, () => { change(() => { b.charge = u.e.cap; }); u.e.n = u.e.cap; beat(); }), but(W.drain, () => { change(() => { delete b.charge; }); u.e.n = 0; beat(); }));
    for (const [k, t] of Object.entries(u.tank)) if (Number.isFinite(t.cap) && !['freezer', 'electric_brewing_stand', 'sprinkler', 'pump'].includes(b.id)) {
      for (const kind of t.only) if (k === 'any' || k === kind) row.append(but(say(W.pour, { name: name(kind).toLowerCase() }), () => { const n = t.cap > 1e12 ? 1e6 : t.cap; change(() => { b.pour = { ...b.pour, [k]: [kind, n] }; }); t.kind = kind; t.n = n; beat(); }));
      if (k === 'any') row.append(but(W.drain, () => { change(() => { if (b.pour) delete b.pour[k]; }); t.kind = null; t.n = 0; beat(); }));
    }
    if (row.childElementCount) box.append(row);
    const pace = u.pace?.();
    const speed = el('p', 'muted');
    if (u.pace) { box.append(speed); beats.push(() => { const r = u.pace(); const s = !r ? '' : r.energy ? say(W.burns, { t: secs(r.ticks), n: num(r.energy) }) : say(u.night ? W.nightly : W.pace, { t: secs(r.ticks), n: num(r.n * 72000 / r.ticks), name: name(r.out) }); if (speed.textContent !== s) speed.textContent = s; }); }
    if (u.need > 0) box.append(el('p', 'muted', say(u.night ? W.eatsnight : W.eats, { n: num(Math.max(1, u.need)) })));
    if (pace === undefined && !u.pace && !u.fluids && M[b.id].e === 'in') box.append(el('p', 'muted', W.rough));
  }
  const secs = (t) => t < 1200 ? say(W.sec, { n: (t / 20).toLocaleString(document.documentElement.lang, { maximumFractionDigits: 1 }) }) : say(W.min, { n: (t / 1200).toLocaleString(document.documentElement.lang, { maximumFractionDigits: 1 }) });

  function gauge(kind, value, text) {
    const n = el('span', 'b-gauge'), i = el('i');
    n.append(i); n.tabIndex = 0;
    beats.push(() => { const [a, c] = value(), k = typeof kind === 'function' ? kind() : kind, p = a ? Math.max(1, Math.round(a / c * 32)) / 32 : 0; if (n.dataset.kind !== k) n.dataset.kind = k; i.style.setProperty('--p', p); const s = text(); if (n.dataset.tip !== s) { n.dataset.tip = s; n.setAttribute('aria-label', s); } });
    return n;
  }

  const SHELF = { fuel: () => Object.keys(rules.fuel) };
  function slots(b, u, k, q) {
    const n = Math.min(q.s.length, 27), out = k === 'out', box = el('div', 'b-slots');
    box.style.setProperty('--n', b.id === 'auto_crafter' ? 3 : n > 9 ? 9 : n > 3 ? 3 : n);
    for (let i = 0; i < n; i++) {
      const s = cell('button');
      beats.push(() => { const c = q.s[i], want = !c && k === 'in' && u.cells?.[i]; fill(s, c?.id || want || null, c?.n || 0, want ? say(W.want, { name: name(want) }) : undefined); s.classList.toggle('want', !!want); });
      s.addEventListener('click', () => {
        const c = q.s[i];
        if (c) { change(() => { const l = b.put?.[k], j = l ? l.findIndex(([id]) => id === c.id) : -1; if (j >= 0) l.splice(j, 1); }); if ('id' in q) { q.id = null; q.n = 0; } else q.s[i] = null; beat(); }
        else if (!out) { open = open === k ? null : k; shelf(b, u, k, q, box); }
      });
      box.append(s);
    }
    return box;
  }

  function shelf(b, u, k, q, near) {
    $('.b-shelf')?.remove();
    if (!open) return;
    const box = el('div', 'b-shelf'), all = SHELF[k] ? [['fuel', SHELF[k]()]] : rules.goods.map(([g, l]) => [g, l.filter((id) => !q.o?.ok || Array.from({ length: q.s.length }, (_, i) => i).some((i) => q.o.ok(id, i)))]);
    if (b.id === 'auto_crafter') all.splice(0, all.length, ['farm', [...new Set((u.cells || []).filter(Boolean))]]);
    if (b.id === 'tree_factory') all.splice(0, all.length, ['farm', Object.keys(Industry.sim.LOOT).filter((id) => Industry.cell(id))]);
    if (b.id === 'crystallizer') all.splice(0, all.length, ['star', ['star_dust_block']]);
    box.append(el('p', '', W.lay));
    const grid = el('div', 'b-goods');
    for (const [, l] of all) for (const id of l) {
      const s = fill(cell('button'), id, 0, undefined, W.laysay);
      const lay = (n) => { const was = q.count(id); q.put(id, n, false); const k2 = q.count(id) - was; if (k2 > 0) change(() => { b.put = b.put || {}; b.put[k] = b.put[k] || []; const p = b.put[k].find(([x]) => x === id); if (p) p[1] += k2; else b.put[k].push([id, k2]); }); else tell(W.nofit); beat(); };
      s.addEventListener('click', (e) => lay(e.shiftKey ? 1 : b.id === 'storage_unit' ? 1024 : 64));
      s.addEventListener('contextmenu', (e) => { e.preventDefault(); lay(1); });
      grid.append(s);
    }
    box.append(grid);
    near.closest('.b-gui').after(box);
  }

  function mode(box, b) {
    const list = modes(b), now = b.mode || (b.id === 'auto_crafter' ? null : list[0]);
    box.append(el('h3', '', b.id === 'auto_crafter' ? W.pickrecipe : W.mode));
    if (b.id === 'auto_crafter' || b.id === TWO || b.id === 'freezer') {
      const grid = el('div', 'b-goods');
      for (const id of list) { const s = fill(cell('button', now === id ? 'on' : ''), id, 0); s.addEventListener('click', () => { change(() => { b.mode = id; }); windowOf(); }); grid.append(s); }
      box.append(grid);
      return;
    }
    const row = el('div', 'b-row');
    for (const id of list) { const x = but('', () => { change(() => { b.mode = id; }); windowOf(); }); if (FACE[id]) { const s = fill(cell(), FACE[id], 0); x.append(s.firstChild); } x.append(W.modes[id]); x.setAttribute('aria-pressed', String(now === id)); row.append(x); }
    box.append(row);
  }

  function step(text, value, lo, hi, set) {
    const n = el('div', 'b-step'), v = el('output', '', value());
    const go = (k) => () => { const x = clamp(value() + k, lo, hi); if (x !== value()) set(x); };
    const a = but('−', go(-1)), b = but('+', go(1));
    a.setAttribute('aria-label', text + ' −1'); b.setAttribute('aria-label', text + ' +1');
    a.disabled = value() <= lo; b.disabled = value() >= hi;
    n.append(el('span', '', text), a, v, b);
    return n;
  }
  function upgrade(b, k) {
    const n = step(W.up[k], () => b.up?.[k] || 0, 0, 10, (v) => { change(() => { b.up = { ...b.up, [k]: v }; if (!v) delete b.up[k]; }); windowOf(); }), s = fill(cell(), k + '_upgrade', 0, undefined, W.upsay[k]);
    n.firstChild.before(s);
    return n;
  }

  function sides(box, b) {
    const has = LAYERS.filter((r) => M[b.id][r]);
    if (!has.length) return;
    if (!has.includes(layer)) setLayer(has[0]);
    const tabs = el('div', 'b-row b-lay'), net = el('div', 'b-net'), hint = el('p', 'muted');
    for (const r of has) { const x = but(W.layer[r], () => { setLayer(r); windowOf(); }); x.setAttribute('aria-pressed', String(r === layer)); tabs.append(x); }
    'FLBRUD'.split('').forEach((c, i) => {
      const d = i < 4 ? (i + (b.f || 0)) % 4 : i, m = side(b, layer, d), x = but('', () => { flip(b, layer, d); windowOf(); }, 'b-face ' + (m || 'shut'));
      const what = m ? W.modeside[m] + (b.id === TWO && layer === 'f' && m !== 'no' ? ', ' + name(b.vat?.[d] ? 'lava' : 'water').toLowerCase() : '') : W.noside;
      x.append(el('span', '', W.side[i]), el('b', '', what));
      x.style.gridArea = c; x.disabled = !m;
      net.append(x);
    });
    hint.textContent = W.sidehint;
    box.append(el('h3', '', W.sides), tabs, net, hint);
  }
  function setLayer(r) { layer = r; for (const n of $$('[data-layer]')) n.setAttribute('aria-pressed', String(n.dataset.layer === r)); view.touch(); }

  const beat = () => { beats.forEach((f) => f()); };

  function trouble() {
    const { sim, scene } = live, out = [], push = (text, b) => { if (out.length < 6) out.push([text, b]); };
    const groups = sim.power;
    for (const u of sim.units) {
      if (M[u.b.id].e === 'in' && u.need > 0 && !live.wired(u)) push(say(M[u.b.id].open === 'D' ? W.bad.below : M[u.b.id].open === 'U' ? W.bad.above : W.bad.alone, { name: name(u.b.id) }), u.b);
      if (u.b.id === 'solar_panel' && u.shut()) push(W.bad.shade, u.b);
      if (M[u.b.id].e === 'out' && !live.wired(u) && blocks.size > 1) push(say(M[u.b.id].open === 'D' ? W.bad.gives : W.bad.lone, { name: name(u.b.id) }), u.b);
    }
    for (const g of groups) {
      const make = g.mean, need = g.need;
      if (need > 0 && make > 0 && make < need * .98) push(say(W.bad.short, { a: num(make), b: num(need), p: num(make / need * 100) }), g.units.find((u) => u.need > 0)?.b);
      for (const n of g.nets) if (n.rate < Math.min(make, need) && n.cables.length) push(say(W.bad.thin, { name: name(n.cables[0].id), n: num(n.rate) }), n.cables[0]);
    }
    const seen = new Set();
    for (const b of scene.list) if (wire(b.id)) DIR.forEach((_, d) => {
      const n = scene.near(b, d);
      if (!n || b.cut?.includes(d)) return;
      if (wire(n.id)) { const k = [b.id, n.id].sort().join(); if (n.id !== b.id && !seen.has(k)) { seen.add(k); push(say(W.bad.tier, { a: name(b.id), b: name(n.id) }), b); } return; }
      if (!M[n.id] || scene.port(n, BACK[d])) return;
      const t = turned(n, BACK[d]), k = 'x' + key(n.x, n.y, n.z);
      if (seen.has(k) || scene.list.some((q) => wire(q.id) && scene.links(q).some((on, i) => on && scene.near(q, i) === n))) return;
      seen.add(k); push(say(t === 0 ? W.bad.front : W.bad.closed, { name: name(n.id) }), n);
    });
    const fed = new Set(sim.nets.filter((n) => n.r === 'f' && n.run.runs).flatMap((n) => [...n.ends.keys()]));
    for (const n of sim.nets) {
      const idle = n.r === 'f' && !n.run.runs && n.ends.size > 1 && [...n.ends.keys()].find((u) => !fed.has(u));
      if (idle) push(W.bad.both, idle.b);
      if (n.r === 'i') { const ids = [...n.ends.keys()], mill = ids.find((u) => u.b.id === 'pulverizer'), oven = ids.find((u) => u.b.id === 'electric_furnace'); if (mill && oven && n.ends.get(oven).some((d) => ['out', 'buf'].includes(oven.port[d].i)) && n.ends.get(mill).some((d) => ['in', 'buf'].includes(mill.port[d].i))) push(W.bad.loop, oven.b); }
    }
    return out;
  }

  function redraw() {
    const bad = $('.b-bad ul'), list = trouble();
    $('.b-bad').hidden = !list.length;
    bad.replaceChildren(...list.map(([text, b]) => { const li = el('li'); li.append(but(text, () => { if (hand.kind === 'item') take({ kind: 'hand' }); pick(at(b.x, b.y, b.z)); }, 'b-link')); return li; }));
    bill(); power(true); windowOf(); clock();
    for (const [k, on] of [['undo', past.length], ['redo', next.length], ['clear', blocks.size], ['share', blocks.size]]) $(`[data-do=${k}]`).disabled = !on;
  }

  function power(anew) {
    const box = $('.b-power .b-body'), groups = live.sim.power.filter((g) => g.need > 0 || g.make > 0);
    if (anew) {
      $('.b-power').hidden = !groups.length;
      box.replaceChildren(...groups.slice(0, 4).map((g, i) => {
        const n = el('div', 'b-grid'), bar = el('span', 'b-bar'), p = g.need ? Math.min(1, g.mean / g.need) : 1;
        bar.append(el('i')); bar.firstChild.style.setProperty('--p', p); bar.classList.toggle('low', p < .98);
        if (groups.length > 1) n.append(el('h3', '', say(W.net, { n: i + 1 })));
        const text = el('p');
        text.textContent = !g.need ? say(W.spare, { a: num(g.mean) }) : !g.make ? say(W.nogen, { b: num(g.need) }) : say(W.balance, { a: num(g.mean), b: num(g.need) });
        n.append(bar, text);
        if (g.units.some((u) => u.b.id === 'solar_panel')) n.append(el('p', 'muted', say(W.sunny, { n: num(g.make) })));
        if (g.units.some((u) => u.night)) n.append(el('p', 'muted', W.starry));
        return n;
      }));
    }
  }

  function bill() {
    const count = new Map(), ups = new Map();
    for (const b of blocks.values()) { if (!NATURE.has(b.id)) count.set(item(b.id), (count.get(item(b.id)) || 0) + 1); for (const [k, n] of Object.entries(b.up || {})) ups.set(k + '_upgrade', (ups.get(k + '_upgrade') || 0) + n); }
    const all = new Map([...count, ...ups]), raw = Industry.tally(all, rules.parts);
    $('.b-bill').hidden = !all.size;
    const row = (map, n) => $(n).replaceChildren(...[...map].map(([id, k]) => { const s = fill(cell(), id, k, undefined, k > 64 ? say(W.stacks, { n: num(k), s: Math.floor(k / 64), r: k % 64 }) : num(k)); s.lastChild.textContent = k; return s; }));
    row(all, '.b-need'); row(raw, '.b-raw');
  }

  let hourly = null;
  function total(anew) {
    const { sim } = live, sum = new Map(), plus = (id, n) => sum.set(id, (sum.get(id) || 0) + n);
    for (const u of sim.units) { for (const [k, n] of Object.entries(u.made)) plus(k, n); for (const [k, n] of Object.entries(u.eaten)) plus(k, -n); }
    const base = hourly?.sum || new Map(), rows = [...sum].map(([id, n]) => [id, n - (base.get(id) || 0)]).filter(([, n]) => n), box = $('.b-total');
    box.hidden = !rows.length && !anew;
    $('.b-total h2').textContent = hourly ? W.perhour : W.sofar;
    const draw = (n, list) => { n.hidden = !list.length; const at = n.lastElementChild; while (at.childElementCount > list.length) at.lastChild.remove(); list.forEach(([id, k], i) => { if (!at.children[i]) at.append(cell()); const mb = id === 'water' || id === 'lava'; fill(at.children[i], id, Math.abs(k), undefined, num(Math.abs(k)) + (mb ? ' mB' : '')); }); };
    if (hourly?.done) return;
    draw($('.b-got'), rows.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]));
    draw($('.b-gone'), rows.filter(([, n]) => n < 0).sort((a, b) => a[1] - b[1]));
    const s = say(W.spent, { a: num(sim.made - (hourly?.made || 0)), b: num(sim.spent - (hourly?.spent || 0)) }), p = $('.b-total p');
    if (p.textContent !== s) p.textContent = s;
  }
  function anHour() {
    const { sim } = live, sum = new Map(), plus = (id, n) => sum.set(id, (sum.get(id) || 0) + n), button = $('[data-do=hour]');
    for (const u of sim.units) { for (const [k, n] of Object.entries(u.made)) plus(k, n); for (const [k, n] of Object.entries(u.eaten)) plus(k, -n); }
    hourly = { sum, made: sim.made, spent: sim.spent };
    button.disabled = true;
    let left = HOUR;
    const go = () => {
      const stop = performance.now() + 24;
      while (left > 0 && performance.now() < stop) { sim.step(200); left -= 200; }
      if (left > 0 && sim === live.sim) return setTimeout(go);
      button.disabled = false; live.time = sim.time; live.flights = [];
      if (live.look()) view.rebuild();
      total(true); hourly.done = true; beat(); clock(); view.touch();
    };
    go();
  }

  function clock() {
    const { sim } = live, t = sim.tick / 20, s = t < 60 ? say(W.sec, { n: Math.floor(t) }) : t < 3600 ? say(W.minsec, { m: Math.floor(t / 60), s: String(Math.floor(t % 60)).padStart(2, '0') }) : say(W.hourmin, { h: Math.floor(t / 3600), m: String(Math.floor(t / 60) % 60).padStart(2, '0') });
    const n = $('.b-past'); if (n.textContent !== s) n.textContent = s;
    const sky = sim.units.some((u) => u.b.id === 'solar_panel' || u.b.id === 'star_collector'), wind = sim.units.some((u) => u.b.id === 'wind_turbine');
    $('.b-day').hidden = !sky; $('.b-high').hidden = !wind;
    if (sky && document.activeElement !== $('.b-day input')) $('.b-day input').value = sim.time;
    const h = (sim.time / 1000 + 6) % 24, text = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0');
    if (sky && $('.b-day output').textContent !== text) $('.b-day output').textContent = text;
    root.classList.toggle('night', sky && sim.time > 13000 && sim.time < 23000);
  }

  let ticks = 0;
  function refresh() { beat(); clock(); if (++ticks % 4 === 0) { total(); if (live.sim.units.some((u) => u.now)) power(true); } }

  const about = (id) => W.about[id] || W.plainblock;

  let tab = 'power';
  function inventory() {
    const tabs = $('.b-tabs'), grid = $('.b-cells');
    tabs.replaceChildren(...rules.tabs.map(([g, l]) => {
      const n = el('button', 'b-tab'), i = el('i', 'it'), p = Industry.cell(item(l[0]));
      n.type = 'button'; n.setAttribute('role', 'tab'); n.setAttribute('aria-selected', String(g === tab)); n.id = 'b-tab-' + g; n.setAttribute('aria-controls', 'b-cells');
      i.style.setProperty('--x', p[0]); i.style.setProperty('--y', p[1]);
      n.append(i, el('span', '', W.tabs[g]));
      n.addEventListener('click', () => { tab = g; inventory(); });
      return n;
    }));
    grid.setAttribute('aria-labelledby', 'b-tab-' + tab);
    grid.replaceChildren(...rules.tabs.find(([g]) => g === tab)[1].map((id) => {
      const n = fill(cell('button'), id, 0, undefined, about(id));
      n.dataset.hand = 'item:' + id;
      n.setAttribute('aria-pressed', String(hand.kind === 'item' && hand.id === id));
      n.addEventListener('click', () => take(hand.kind === 'item' && hand.id === id ? { kind: 'hand' } : { kind: 'item', id }));
      return n;
    }));
  }

  function fit() {
    const list = [...blocks.values()];
    let lo = [3, 0, 3], hi = [13, 2, 13];
    if (list.length) {
      lo = [99, 99, 99]; hi = [-1, -1, -1];
      for (const b of list) { const [p, q] = live.scene.bounds(b.id === 'quarry' ? { ...b, small: false } : b); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], q[a]); } }
      for (const a of [0, 2]) { const m = Math.max(0, 5.5 - (hi[a] - lo[a])) / 2; lo[a] -= m; hi[a] += m; }
      lo[1] = 0; hi[1] = Math.max(hi[1], 1.6);
    }
    view.o.room = [.02, Math.min(.3, ($('.b-say').offsetHeight + 24) / (view.cv.clientHeight || 600))];
    view.o.box = [lo, hi]; view.far = 0; view.shift = [0, 0, 0]; view.zoom = 1; view.touch();
  }

  function start(id) {
    const plan = plans.find((p) => p.id === id);
    if (!plan) return;
    const list = unpack(JSON.stringify({ v: 1, b: plan.steps.flat() }));
    live.time = plan.time ?? 6500; live.ground = plan.ground ?? 64; hourly = null;
    change(() => { blocks = new Map(list.map((b) => [key(b.x, b.y, b.z), b])); }, true);
    if (plan.look) [view.yaw, view.pitch] = plan.look;
    $('.b-high input').value = live.ground; $('.b-pick select').value = id;
    pick(null); take({ kind: 'hand' }); tell(W.plans[id]); fit(); tempo(plan.speed ?? 1);
  }

  const code = async (text) => { const s = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw')), b = new Uint8Array(await new Response(s).arrayBuffer()); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const decode = async (text) => {
    const b = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = [];
    for (let n = 0; ;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > 3e5) throw new Error('слишком большая схема'); out.push(value); }
    return new TextDecoder().decode(await new Blob(out).arrayBuffer());
  };
  async function share() {
    const url = location.origin + location.pathname + '#s=' + await code(pack());
    history.replaceState(null, '', url);
    try { await navigator.clipboard.writeText(url); tell(W.copied); } catch { tell(W.inbar); }
  }

  const DO = {
    undo: () => back(past, next), redo: () => back(next, past),
    clear: () => { change(() => { blocks = new Map(); }); pick(null); hourly = null; take(hand); },
    share, copy: async () => { try { await navigator.clipboard.writeText(location.href); tell(W.address); } catch { tell(W.inbar); } }, fit, near: () => { view.zoom = clamp(view.zoom * 1.25, .45, 5); view.touch(); }, far: () => { view.zoom = clamp(view.zoom / 1.25, .45, 5); view.touch(); },
    play: () => { live.run = !live.run; playing(); }, again: () => { hourly = null; live.set([...blocks.values()], true); redraw(); total(true); }, hour: anHour,
    turn: () => { if (sel) { rotate(sel); windowOf(); } else { spun = (spun + 1) % 4; ghost(); } },
  };
  const tempo = (n) => { live.speed = n; live.run = true; playing(); for (const b of $$('[data-speed]')) b.setAttribute('aria-pressed', String(+b.dataset.speed === n)); };
  const playing = () => { const b = $('[data-do=play]'); b.textContent = live.run ? W.pause : W.play; root.classList.toggle('paused', !live.run); view.touch(); };

  root.addEventListener('click', (e) => {
    const n = e.target.closest('[data-do], [data-speed], [data-layer], [data-tool]');
    if (!n || n.disabled) return;
    if (n.dataset.do) DO[n.dataset.do]?.();
    if (n.dataset.speed) tempo(+n.dataset.speed);
    if (n.dataset.layer) { setLayer(n.dataset.layer); if (sel) windowOf(); }
    if (n.dataset.tool) take({ kind: n.dataset.tool });
  });
  for (const n of $$('[data-tool]')) n.dataset.hand = n.dataset.tool;
  $('.b-pick select').addEventListener('change', (e) => { start(e.target.value); });
  $('.b-day input').addEventListener('input', (e) => { live.sim.time = live.time = +e.target.value; clock(); beat(); });
  $('.b-high input').addEventListener('change', (e) => { live.ground = clamp(Math.round(+e.target.value) || 64, -60, 300); e.target.value = live.ground; settle(); });
  root.addEventListener('keydown', (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.code, ctrl = e.ctrlKey || e.metaKey;
    const act = ctrl && k === 'KeyZ' && !e.shiftKey ? DO.undo : ctrl && (k === 'KeyY' || (k === 'KeyZ' && e.shiftKey)) ? DO.redo : ctrl ? null
      : k === 'KeyR' ? DO.turn : k === 'Escape' ? () => { if (hand.kind !== 'hand') take({ kind: 'hand' }); else pick(null); } : k === 'Delete' && sel ? () => drop(sel) : k === 'Space' && e.target === cv ? DO.play : null;
    if (act) { e.preventDefault(); act(); }
  });

  inventory(); setLayer('i'); playing();
  let first = null;
  if (location.hash.startsWith('#s=')) try { first = unpack(await decode(location.hash.slice(3))); } catch { tell(W.badlink); }
  if (!first && !PHONE) try { const s = localStorage.getItem(STORE); if (s) first = unpack(s); } catch { }
  const asked = location.hash.startsWith('#') && plans.some((p) => p.id === location.hash.slice(1)) ? location.hash.slice(1) : null;
  take({ kind: 'hand' });
  if (asked || !first?.length) { start(asked || plans[0].id); past.length = 0; } else { load(first); settle(true); fit(); }
  redraw();
  root.classList.add('on');
  Industry.bench = { live, pack, get blocks() { return blocks; }, get hand() { return hand; }, take, start };
})();
