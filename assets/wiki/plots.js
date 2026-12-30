(() => {
  'use strict';
  const store = document.getElementById('plots');
  if (!store) return;
  const d = JSON.parse(store.textContent), w = d.say;
  const lang = document.documentElement.lang || 'ru', rules = new Intl.PluralRules(lang);
  const all = (q, n = document) => [...n.querySelectorAll(q)], one = (q, n) => n.querySelector(q);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const count = (n, list) => { const f = d.forms[list].split('|'); return `${n.toLocaleString(lang)}\u00a0${f[{ one: 0, few: 1, many: 2 }[rules.select(n)] ?? f.length - 1]}`; };
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const wake = (root) => all('[data-live]', root).forEach((n) => { n.hidden = false; });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ROT = 0, POS = 1, SIZE = 2, ONE = [1, 1, 1], NIL = [0, 0, 0];

  const field = (root) => {
    const scene = one('[data-creature]', root), { beast, view, go } = scene.beast, data = beast.data, yard = data.yard, [W, D] = yard.size;
    const ids = new Map(data.bones.map((b, i) => [b[0], i]));
    beast.data = { ...data, anims: { ...data.anims } };
    beast.home = '';
    const spot = (x, z, y = 0) => [(W / 2 - x) * 16, y, (z - D / 2) * 16];
    const track = (bone, kind, keys) => [ids.get(bone), kind, keys.map(([t, v, soft = 0]) => [t, ...v, soft])];
    const fixed = (bone, kind, v) => track(bone, kind, [[0, v]]);
    const set = (name, length, loop, tracks) => { beast.data.anims[name] = [length, loop, tracks]; };
    const yaw = (dx, dz) => Math.atan2(dx, -dz) * 180 / Math.PI;
    const near = (a, was) => a + 360 * Math.round((was - a) / 360);
    const cell = (x, y) => {
      const r = view.ray({ clientX: x, clientY: y }), t = -r.from[1] / r.to[1];
      return t > 0 ? [Math.floor(W / 2 - r.from[0] - r.to[0] * t), Math.floor(r.from[2] + r.to[2] * t + D / 2)] : null;
    };
    const ambient = (own) => data.anims.wait[2].filter(([b]) => !own.some((n) => data.bones[b][0].startsWith(n)));
    return { scene, data, beast, view, go, yard, W, D, spot, track, fixed, set, yaw, near, cell, ambient };
  };

  const mark = (root) => {
    const f = field(root), { view, yard, W, D } = f, still = f.ambient(['m_', 'host']).concat(f.data.anims.wait[2].filter(([b]) => /^host_/.test(f.data.bones[b][0])));
    const sets = all('[data-set]', root), box = one('.beast-view', root), put = (k, text) => { one(`[data-${k}]`, root).textContent = text; };
    const [hx, hz] = yard.host.map((v) => v + .5), chat = one('.plot-chat', root);
    let ends = [[0, 6], [9, 15]], face = -16, moved = false;

    const measure = () => {
      const x = ends.map((c) => c[0]).sort((a, b) => a - b), z = ends.map((c) => c[1]).sort((a, b) => a - b), wide = x[1] - x[0] + 1, long = z[1] - z[0] + 1;
      return { x, z, wide, long, area: wide * long, state: Math.min(wide, long) < d.side ? 'narrow' : wide * long < d.least ? 'small' : wide * long > d.start ? 'dear' : 'done' };
    };
    const signs = ({ x, z, state }) => {
      if (state === 'narrow' || state === 'small') return { glow: [], gold: [], gem: [ends[0]] };
      const gold = new Map(), add = (a, b) => gold.set(a + ':' + b, [a, b]);
      for (const c of z) { add(x[0] + 1, c); add(x[1] - 1, c); for (let n = x[0] + 10; n < x[1] - 5; n += 10) add(n, c); }
      for (const c of x) { add(c, z[0] + 1); add(c, z[1] - 1); for (let n = z[0] + 10; n < z[1] - 5; n += 10) add(c, n); }
      return { glow: x.flatMap((a) => z.map((b) => [a, b])), gold: [...gold.values()], gem: [] };
    };
    const time = (n) => {
      const m = Math.ceil(n / d.step) * d.every, h = Math.floor(m / 60);
      return [h && count(h, 'hours'), m % 60 && count(m % 60, 'minutes')].filter(Boolean).join(' ');
    };
    const lay = () => {
      const m = measure(), found = signs(m), tracks = [f.fixed('host', ROT, [0, face, 0])];
      for (const [kind, most] of [['glow', 4], ['gold', yard.marks], ['gem', 1]]) for (let n = 0; n < most; n++) {
        const c = found[kind][n], bone = `m_${kind}${n}`;
        if (c) tracks.push(f.fixed(bone, POS, f.spot(c[0] + .5, c[1] + .5, yard.tops[c[1]][c[0]])));
        tracks.push(f.fixed(bone, SIZE, c ? ONE : NIL));
      }
      f.set('wait', 8, 1, still.concat(tracks));
      put('size', `${m.wide} × ${m.long}`); put('area', count(m.area, 'blocks'));
      put('wait', m.state === 'dear' ? time(m.area - d.start) : m.state === 'done' ? w.now : '—');
      chat.textContent = fill(w[m.state], { n: (m.area - d.start).toLocaleString(lang) });
      chat.classList.toggle('no', m.state !== 'done');
      const now = sets.find((b) => { const v = b.dataset.set.split(',').map(Number); return v[0] === m.x[0] && v[1] === m.z[0] && v[2] === m.x[1] && v[3] === m.z[1]; });
      press(sets, now);
      view.touch();
    };
    const swing = (c) => {
      const to = f.near(f.yaw(c[0] + .5 - hx, c[1] + .5 - hz), face);
      if (!calm.matches) f.set('tap', .6, 0, [f.track('host', ROT, [[0, [0, face, 0]], [.16, [0, to, 0]]]), f.track('host_arm_r', ROT, [[0, NIL], [.16, [70, 0, 0], 1], [.28, [28, -8, 0], 1], [.6, NIL, 1]])]);
      face = to;
      lay();
      if (!calm.matches) f.go('tap');
    };

    const pegs = ends.map((_, i) => {
      const b = make('button', 'plot-peg');
      b.type = 'button'; b.setAttribute('aria-label', `${w.peg} ${i + 1}`);
      if (i) b.dataset.hint = w.pull;
      b.append(make('i'));
      box.append(b);
      const to = (c) => {
        const v = [Math.max(0, Math.min(W - 1, c[0])), Math.max(0, Math.min(D - 1, c[1]))];
        if (v.join() === ends[i].join()) return false;
        ends[i] = v; moved = true; root.classList.add('used');
        lay();
        return true;
      };
      let hold = null;
      b.addEventListener('pointerdown', (e) => { if (e.button) return; const r = box.getBoundingClientRect(), p = seen(ends[i], 0); hold = [e.clientX - r.left - p[0], e.clientY - r.top - p[1]]; b.setPointerCapture(e.pointerId); b.classList.add('held'); });
      b.addEventListener('pointermove', (e) => { if (!hold) return; const c = f.cell(e.clientX - hold[0], e.clientY - hold[1]); if (c) to(c); });
      const drop = () => { if (!hold) return; hold = null; b.classList.remove('held'); if (moved) swing(ends[i]); moved = false; };
      b.addEventListener('pointerup', drop); b.addEventListener('pointercancel', drop);
      b.addEventListener('keydown', (e) => {
        const want = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!want || e.altKey || e.ctrlKey) return;
        e.preventDefault();
        const here = at(i), best = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((s) => { const p = seen([ends[i][0] + s[0], ends[i][1] + s[1]]), v = [p[0] - here[0], p[1] - here[1]]; return [(v[0] * want[0] + v[1] * want[1]) / Math.hypot(...v), s]; }).sort((a, b) => b[0] - a[0])[0][1];
        if (to([ends[i][0] + best[0], ends[i][1] + best[1]])) { moved = false; swing(ends[i]); }
      });
      return b;
    });
    const seen = (c, y = (yard.tops[c[1]]?.[c[0]] || 0) / 16) => view.screen([W / 2 - c[0] - .5, y, c[1] + .5 - D / 2]);
    const at = (i) => seen(ends[i]);
    view.o.after = () => pegs.forEach((b, i) => { const [x, y] = at(i); b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; b.classList.toggle('left', x > box.clientWidth - 46); });
    view.o.tap = () => {};
    sets.forEach((b) => b.addEventListener('click', () => { const v = b.dataset.set.split(',').map(Number); ends = [[v[0], v[1]], [v[2], v[3]]]; swing(ends[1]); }));
    wake(root);
    lay();
    root.plot = { f, get ends() { return ends; } };
  };

  const visit = (root) => {
    const f = field(root), { view, beast, yard, W, D, track, fixed, spot } = f, levels = all('[data-level]', root), tiles = all('[data-thing]', root), box = one('.beast-view', root);
    const chat = one('.plot-chat', root), need = one('.plot-need', root), tip = make('span', 'plot-tip'), SPEED = 6.4;
    const me = { at: yard.guest.map((v) => v + .5), face: 180, boat: false };
    let level = 0, on = null, where = null, timers = [];

    const state = {
      door: (v) => [['door', ROT, [0, v * 86, 0]]],
      gate: (v) => [['gate_a', ROT, [0, v * -88, 0]], ['gate_b', ROT, [0, v * 88, 0]]],
      lever: (v) => [['lever', ROT, [v * 90 - 45, 0, 0]], ['lamp_on', SIZE, v > .5 ? ONE : NIL]],
      chest: (v) => [['chest_lid', ROT, [v * 80, 0, 0]]],
      wheat: (v) => [['corn', SIZE, v > .5 ? NIL : ONE]],
      berry: (v) => [['berry', SIZE, v > .5 ? NIL : ONE], ['twigs', SIZE, v > .5 ? ONE : NIL]],
      wall: (v) => [['brick', SIZE, v > .5 ? NIL : ONE]],
      stand: (v) => [['dummy_vest', SIZE, v > .5 ? NIL : ONE]],
      loot: (v) => [['loot', SIZE, v > .5 ? NIL : ONE]],
      put: (v) => [['put', SIZE, v > .5 ? ONE : NIL]],
    };
    const bones = [...new Set(Object.values(state).flatMap((s) => s(0).map((t) => t[0])))], still = f.ambient(['guest', ...bones, 'put', 'lamp_on', 'twigs']).concat(f.data.anims.wait[2].filter(([b]) => f.data.bones[b][0] === 'loot_gem'));
    const boat = [W / 2 - f.data.bones.find((b) => b[0] === 'boat')[2][0] / 16, f.data.bones.find((b) => b[0] === 'boat')[2][2] / 16 + D / 2];
    const SIT = { guest_leg_r: [81, -18, 4], guest_leg_l: [81, 18, -4], guest_arm_r: [36, 0, 2], guest_arm_l: [36, 0, -2] }, STANDS = { guest_leg_r: NIL, guest_leg_l: NIL, guest_arm_r: [2, 0, 2], guest_arm_l: [-2, 0, -2] };
    const seat = () => spot(boat[0], boat[1], -9.6), DRY = 28 + 90;
    const afloat = (kind, from) => { const [, , keys] = f.data.anims.wait[2].find(([b, k]) => k === kind && f.data.bones[b][0] === 'boat'); return [f.data.bones.findIndex((b) => b[0] === 'guest'), kind, keys.map(([t, ...v]) => [t, ...v.slice(0, 3).map((a, i) => a + from[i]), v[3]])]; };

    const shift = (name, keys) => state[name](0).map(([bone, kind], i) => track(bone, kind, keys.flatMap(([t, v], n) => {
      const value = state[name](v)[i][2], back = n && kind === SIZE ? state[name](keys[n - 1][1])[i][2] : null;
      return back ? [[Math.max(keys[n - 1][0], t - .01), back], [t, value]] : [[t, value]];
    })));
    const settle = () => {
      const pose = me.boat ? SIT : STANDS, at = me.boat ? seat() : spot(...me.at), tracks = [];
      for (const name of Object.keys(state)) tracks.push(...state[name](name === on ? 1 : 0).map(([b, k, v]) => fixed(b, k, v)));
      if (where) tracks.push(fixed('put', POS, spot(where[0] + .5, where[1] + .5)));
      tracks.push(...me.boat ? [afloat(POS, at), afloat(ROT, [0, me.face, 0])] : [fixed('guest', POS, at), fixed('guest', ROT, [0, me.face, 0])]);
      for (const [b, v] of Object.entries(pose)) tracks.push(b.includes('arm') ? track(b, ROT, [[0, v, 1], [4, v.map((a, i) => a + (i ? 0 : 3)), 1], [8, v, 1]]) : fixed(b, ROT, v));
      tracks.push(track('guest_head', ROT, [[0, NIL, 1], [2.4, [2, 14, 0], 1], [5.2, [-2, -12, 0], 1], [8, NIL, 1]]));
      f.set('stay', 8, 1, still.concat(tracks));
    };

    const free = (x, z) => x >= 0 && z >= 0 && x < W && z < D && yard.walk[z][x] === '.';
    const clear = ([x0, z0], [x1, z1]) => {
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 6) || 1;
      for (let i = 0; i <= n; i++) for (const a of [-.3, .3]) for (const b of [-.3, .3]) if (!free(Math.floor(x0 + (x1 - x0) * i / n + a), Math.floor(z0 + (z1 - z0) * i / n + b))) return false;
      return true;
    };
    const way = (from, to) => {
      const id = (c) => c[1] * W + c[0], s = from.map(Math.floor), e = to.map(Math.floor), was = new Map([[id(s), null]]), line = [s];
      for (let i = 0; i < line.length && !was.has(id(e)); i++) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = [line[i][0] + x, line[i][1] + z];
        if (free(...c) && !was.has(id(c))) { was.set(id(c), line[i]); line.push(c); }
      }
      if (!was.has(id(e))) return null;
      const cells = [], out = [from];
      for (let c = e; c; c = was.get(id(c))) cells.unshift([c[0] + .5, c[1] + .5]);
      cells[0] = from;
      for (let i = 0; i < cells.length - 1;) { let k = cells.length - 1; while (k > i + 1 && !clear(cells[i], cells[k])) k--; out.push(cells[k]); i = k; }
      return out;
    };

    const rise = (kind, n, t, [x, z], y, { high = 12, spread = 9, long = .85, gap = .07, up = 5, blast = 0, fall = 0 } = {}) => [...Array(n).keys()].flatMap((i) => {
      const a = i * 2.4, s = t + i * gap, far = spread * (.55 + i * 7 % 5 / 9), from = y + high * (i * 3 % 8) / 8, [mx, , mz] = spot(x, z), go = (q) => [mx - Math.cos(a) * far * (1 + blast * q), from + up * q - fall * q * q, mz + Math.sin(a) * far * (1 + blast * q)];
      return [track(kind + i, POS, [[0, go(0)], [s, go(0)], [s + long * .35, go(.35)], [s + long * .7, go(.7)], [s + long, go(1)]]), track(kind + i, SIZE, [[0, NIL], [s, NIL], [s + .04, ONE], [s + long * .8, ONE], [s + long, NIL]])];
    });

    const say = (thing, ok) => {
      chat.hidden = ok;
      chat.textContent = ok ? '' : fill(w[thing.no], { who: w.who });
      need.textContent = ok ? thing.yes : '';
      if (!ok) need.append(...w.need.split('{cmd}').flatMap((t, i) => (i ? [make('code', '', d.commands[thing.level]), t] : [t])));
    };
    const whole = f.data.frames.all, frame = (to) => { f.data.frames.act = f.data.frames.stay = to; view.touch(); }, close = (a, b, aim) => {
      const x = [a[0], b[0], aim[0]], z = [a[1], b[1], aim[1]], mid = [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...z) + Math.max(...z)) / 2], hx = Math.max(5, (Math.max(...x) - Math.min(...x)) / 2 + 2.6), hz = Math.max(3.4, (Math.max(...z) - Math.min(...z)) / 2 + 2);
      const [p, q] = [spot(mid[0] + hx, mid[1] - hz, -8), spot(mid[0] - hx, mid[1] + hz, 38)];
      return [[p, q], [p, q]];
    };

    const act = (name, cell) => {
      const thing = d.things[name], place = yard.spots[name], ok = level >= thing.level, target = name === 'put' ? cell : null;
      let stand, aim;
      if (target) {
        aim = [target[0] + .5, target[1] + .5];
        const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [target[0] + a, target[1] + b]).filter((c) => free(...c)).map((c) => [c[0] + .5, c[1] + .5]).map((c) => [way(me.at, c), c]).filter((v) => v[0]);
        const long = (p) => p.slice(1).reduce((s, c, i) => s + Math.hypot(c[0] - p[i][0], c[1] - p[i][1]), 0);
        if (!sides.length) return;
        stand = sides.sort((a, b) => long(a[0]) - long(b[0]))[0][1];
      } else { stand = place.stand.map((v) => v + .5); aim = place.aim; }
      const path = way(me.at, stand);
      if (!path) return;
      timers.forEach(clearTimeout);

      const tracks = [], pos = [], rot = [[0, [0, me.face, 0]]], legs = [[0, 0]], arms = [];
      let t = 0, face = me.face;
      if (me.boat) { pos.push([0, seat()], [.18, [(seat()[0] + spot(...me.at)[0]) / 2, 8, (seat()[2] + spot(...me.at)[2]) / 2]]); t = .36; }
      pos.push([t, spot(...path[0])]);
      const from = t;
      path.slice(1).forEach((c, i) => {
        const p = path[i], far = Math.hypot(c[0] - p[0], c[1] - p[1]);
        if (far < .05) return;
        const long = far / SPEED, n = Math.max(1, Math.round(far * 1.45));
        face = f.near(f.yaw(c[0] - p[0], c[1] - p[1]), face);
        rot.push([t, rot[rot.length - 1][1]], [t + Math.min(.14, long / 3), [0, face, 0]]);
        for (let k = 0; k < n; k++) legs.push([t + long * (k + .5) / n, 36 * (-1) ** (k + legs.length)]);
        t += long;
        legs.push([t, 0]);
        pos.push([t, spot(...c)]);
      });
      const walked = t > from;
      if (Math.hypot(aim[0] - stand[0], aim[1] - stand[1]) > .2) face = f.near(f.yaw(aim[0] - stand[0], aim[1] - stand[1]), face);
      rot.push([t, rot[rot.length - 1][1]], [t + .14, [0, face, 0]]);
      const digs = name === 'wall' && ok ? 3 : 1, hit = t + .34 + (digs - 1) * .26, end = hit + (ok ? 1.05 : .85);

      tracks.push(track('guest', ROT, rot));
      const sit = (b) => (me.boat ? [[0, SIT[b], 1], [.3, STANDS[b], 1]] : [[0, STANDS[b], 1]]);
      for (const [b, sign] of [['guest_leg_r', 1], ['guest_leg_l', -1]]) tracks.push(track(b, ROT, sit(b).concat(legs.filter(([s]) => s > (me.boat ? .3 : 0)).map(([s, v]) => [s, [v * sign, 0, 0], 1]))));
      if (walked) for (const [s, v] of legs) if (s > from) arms.push([s, v]);
      const right = arms.map(([s, v]) => [s, [2 - v * .7, 0, 2], 1]), left = arms.map(([s, v]) => [s, [-2 + v * .7, 0, -2], 1]);
      if (name !== 'loot' && name !== 'boat') for (let k = 0; k < digs; k++) { const h = hit - (digs - 1 - k) * .26; right.push([h - .13, [84, -10, 0], 1], [h, [48, -16, 0], 1]); }
      if (name !== 'boat' || !ok) right.push([hit + .22, [2, 0, 2], 1]);
      tracks.push(track('guest_arm_r', ROT, sit('guest_arm_r').concat(right)), track('guest_arm_l', ROT, sit('guest_arm_l').concat(left)));
      tracks.push(track('guest_head', ROT, ok ? [[0, NIL, 1], [Math.max(.02, hit - .3), NIL, 1], [hit, [-6, 0, 0], 1], [end, NIL, 1]] : [[0, NIL, 1], [hit + .05, NIL, 1], [hit + .18, [4, 24, 0], 1], [hit + .36, [4, -24, 0], 1], [hit + .54, [4, 18, 0], 1], [hit + .8, NIL, 1]]));

      const door = yard.door.map((v) => v + .5), through = [];
      for (let i = 1; i < pos.length; i++) for (let k = 0; k <= 8; k++) {
        const s = pos[i - 1][0] + (pos[i][0] - pos[i - 1][0]) * k / 8, x = W / 2 - (pos[i - 1][1][0] + (pos[i][1][0] - pos[i - 1][1][0]) * k / 8) / 16, z = (pos[i - 1][1][2] + (pos[i][1][2] - pos[i - 1][1][2]) * k / 8) / 16 + D / 2;
        if (Math.abs(x - door[0]) < 1 && Math.abs(z - door[1]) < 1.1 && path.some((c, n) => n && (path[n - 1][1] < 8.4) !== (c[1] < 8.4))) through.push(s);
      }
      for (const other of Object.keys(state)) {
        const was = on === other ? 1 : 0, keys = [[0, was]];
        if (was) keys.push([.05, 1], [.24, 0]);
        if (other === 'door' && through.length) { const a = Math.max(.02, through[0] - .1), b = through[through.length - 1] + .12; if (!was || a > .3) keys.push([a, 0]); else keys.splice(1); keys.push([a + .12, 1], [b, 1], [b + .16, 0]); }
        if (other === name && ok) keys.push([Math.max(hit, keys[keys.length - 1][0] + .02), 0], [Math.max(hit, keys[keys.length - 1][0] + .02) + .14, 1]);
        tracks.push(...shift(other, keys));
      }
      if (target || where) tracks.push(track('put', POS, target && where ? [[0, spot(where[0] + .5, where[1] + .5)], [.26, spot(where[0] + .5, where[1] + .5)], [.27, spot(...aim)]] : [[0, spot(...(target ? aim : [where[0] + .5, where[1] + .5]))]]));

      if (ok) {
        const top = { cow: 22, man: 32, boat: 12, loot: 8, bed: 10, door: 26, lever: 30, stand: 24, wall: 10, berry: 12 }[name] ?? 17;
        if (name === 'cow') tracks.push(...rise('heart', 5, hit, aim, top - 4, { high: 14, spread: 11, long: 1, gap: .1, up: 9 }));
        else if (name === 'wall') tracks.push(...rise('bit', 8, hit, aim, 2, { high: 12, spread: 6, long: .7, gap: .01, up: 16, blast: 1.3, fall: 26 }));
        else tracks.push(...rise('joy', 8, hit, aim, top - 6));
        if (name === 'man') tracks.push(track('man_head', ROT, [[0, NIL, 1], [hit, NIL, 1], [hit + .16, [-14, 0, 0], 1], [hit + .36, [4, 0, 0], 1], [hit + .54, [-10, 0, 0], 1], [end, NIL, 1]]));
      }
      const boards = name === 'boat' && ok;
      if (boards) {
        const dry = spot(...stand), wet = seat();
        pos.push([hit - .1, dry], [hit + .1, [(dry[0] + wet[0]) / 2, 10, (dry[2] + wet[2]) / 2]], [hit + .3, wet]);
        face = f.near(DRY, face);
        rot.push([hit - .1, rot[rot.length - 1][1]], [hit + .3, [0, face, 0]]);
        for (const b of ['guest_leg_r', 'guest_leg_l', 'guest_arm_r', 'guest_arm_l']) { const own = tracks.find((q) => q === legsOf(b)); own?.[2].push([hit + .05, ...STANDS[b], 1], [hit + .3, ...SIT[b], 1]); }
        tracks[0] = track('guest', ROT, rot);
      }
      tracks.push(track('guest', POS, pos));
      f.set('act', end, 0, tracks);

      me.at = stand; me.face = face; me.boat = boards;
      on = ok && state[name] ? name : null;
      where = target || where;
      settle();
      frame(calm.matches ? whole : close(path[0], stand, aim));
      press(tiles, tiles.find((b) => b.dataset.thing === name));
      chat.hidden = true; chat.textContent = need.textContent = '';
      if (calm.matches) { say(thing, ok); view.touch(); return; }
      f.go('act');
      timers = [[() => frame(close(stand, stand, aim)), hit - .6], [() => say(thing, ok), hit], [() => frame(whole), end + 1]].map(([go, s]) => setTimeout(go, s * 1000));

      function legsOf(b) { const id = f.data.bones.findIndex((q) => q[0] === b); return tracks.find((q) => q[0] === id && q[1] === ROT); }
    };

    const under = (e) => {
      const { from, to } = view.ray(e);
      let best = null, far = 1e9;
      for (const [name, { box: [lo, hi] }] of Object.entries(yard.spots)) {
        let a = 0, z = 1e9;
        for (let i = 0; i < 3; i++) { const p = (lo[i] - from[i]) / to[i], q = (hi[i] - from[i]) / to[i]; a = Math.max(a, Math.min(p, q)); z = Math.min(z, Math.max(p, q)); }
        if (a <= z && a < far) { far = a; best = name; }
      }
      const c = f.cell(e.clientX, e.clientY);
      return best ? [best] : c && free(...c) ? ['put', c] : null;
    };
    const canvas = one('canvas', box);
    tip.hidden = true;
    box.append(tip);
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || e.buttons) { tip.hidden = true; return; }
      const got = under(e), known = got && got[0] !== 'put';
      canvas.style.cursor = got ? 'pointer' : '';
      tip.hidden = !known;
      if (!known) return;
      const [lo, hi] = yard.spots[got[0]].box, [x, y] = view.screen([(lo[0] + hi[0]) / 2, hi[1] + .25, (lo[2] + hi[2]) / 2]);
      tip.textContent = d.things[got[0]].name;
      tip.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -100%)`;
    });
    canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
    view.o.tap = (e) => { const got = under(e); if (got) act(...got); };
    const back = () => { if (box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); };
    tiles.forEach((b) => b.addEventListener('click', () => { act(b.dataset.thing, b.dataset.thing === 'put' ? [12, 9] : undefined); back(); }));
    levels.forEach((b) => b.addEventListener('click', () => { level = +b.dataset.level; press(levels, b); const now = tiles.find((n) => n.getAttribute('aria-pressed') === 'true'); if (now) now.click(); }));

    settle();
    beast.base = 'stay'; beast.play('stay'); beast.was = null;
    tiles.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    wake(root);
    chat.hidden = true; chat.classList.add('no'); need.textContent = w.hello;
    view.touch();
    root.visit = { f, act, me, set level(v) { level = v; } };
  };

  for (const [q, start] of [['[data-plot]', mark], ['[data-visit]', visit]]) for (const root of all(q)) {
    const scene = one('[data-creature]', root);
    if (scene.beast) start(root); else scene.addEventListener('ready', () => start(root), { once: true });
  }

  for (const root of all('[data-fight]')) {
    const input = one('input', root), out = one('output', root), rows = all('[data-till]', root);
    const tell = () => {
      const s = +input.value;
      out.textContent = s ? fill(w.after, { n: count(s, 'seconds') }) : w.zero;
      for (const r of rows) { const left = r.dataset.till - s, cell = r.cells[1]; cell.textContent = left > 0 ? fill(r.dataset.no, { n: left }) : r.dataset.yes; r.classList.toggle('no', left > 0); }
    };
    input.addEventListener('input', tell);
    wake(root);
    tell();
  }
})();
