(() => {
  'use strict';
  const { DIR, BACK, key, add, sub, norm, cross, clamp, still, sim: { gives, takes } } = Industry;
  const CELL = 64, COLS = 16;
  const TANK = /_fluid_tank$|^fluid_storage_unit$/, LIT = new Set(['furnace_generator', 'lava_generator', 'electric_furnace', 'star_collector']);
  const SHOW = ['on', 'fill', 'liquid', 'water', 'lava', 'tree', 'grown', 'gone', 'alive'];
  const EAR = [0, 0, 2, 2, 4, 4, 6, 7];
  const PULSE = { e: [1, .84, .32, .96], water: [.36, .66, 1, .96], lava: [1, .48, .14, .96] };
  const STEP = { e: .13, f: .08, i: .11 }, GAP = { e: 1.3, f: .9 };

  let sheet = null, cells = null, reading = null;
  const icons = () => reading || (reading = (async () => {
    const [list, picture] = await Promise.all([Industry.get('items.json'), Industry.picture('items.webp')]);
    sheet = picture; cells = new Map(list.map((id, i) => [id, [i % COLS, Math.floor(i / COLS)]]));
  })());

  const SIGN = {
    bolt: ['....##...', '...##....', '..##.....', '.######..', '...##....', '..##.....', '.##......', '.#.......', '.........'],
    plug: ['..#...#..', '..#...#..', '.#######.', '.#######.', '.#######.', '..#####..', '...###...', '....#....', '....#....'],
    slot: ['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#########'],
    flame: ['....#....', '...##....', '...###...', '..####...', '..#####..', '.###.###.', '.##...##.', '.##...##.', '..#####..'],
    drop: ['....#....', '....#....', '...###...', '...###...', '..#####..', '.#######.', '.#######.', '.#######.', '..#####..'],
    full: ['....#....', '...###...', '..#####..', '....#....', '....#....', '#.......#', '#.......#', '#.......#', '#########'],
  };
  const INK = { bolt: '#ffd23f', plug: '#ffd23f', slot: '#d9d2c6', flame: '#ff8c32', drop: '#69b1ff', full: '#ff6f5b' };
  const BUBBLE = { plug: 'plug', bolt: 'bolt', fuel: 'flame', empty: 'slot', lack: 'slot', recipe: 'slot', spill: 'full', thirst: 'drop', dry: 'drop', full: 'full', flood: 'full', shut: 'bolt' };

  class Live {
    constructor(canvas, rules, o = {}) {
      Object.assign(this, { rules, o, speed: o.speed || 1, run: o.run ?? true, time: o.time ?? 6500, steady: o.steady ?? false, ground: o.ground ?? 64, tick: -1, beat: 0, flights: [], pops: new Map(), roads: new Map(), heat: new Map(), walls: [] });
      this.view = new Industry.View(canvas, { ...o.view, after: (v, tick) => this.after(v, tick) });
      this.view.pulses = (marks, tick) => this.pulse(marks, tick);
      setInterval(() => { if (still.matches && this.sim && this.view.seen && this.run) { this.advance(10 * this.speed); this.look() && this.view.rebuild(); this.view.touch(); this.o.show?.(this); } }, 500);
    }

    set(list, fresh = false) {
      if (fresh) for (const b of list) for (const k of SHOW) delete b[k];
      const scene = new Industry.Scene(list), was = !fresh && this.sim;
      if (was) this.time = was.time;
      this.sim = new Industry.Sim(scene, this.rules, { from: was || undefined, time: this.time, still: this.steady, ground: this.ground });
      this.scene = this.view.scene = scene;
      this.flights = []; this.roads.clear(); this.pops.clear();
      if (fresh) this.heat = new Map();
      this.walls = list.filter((b) => !Industry.data.machines[b.id]?.cable && b.id !== 'glass' && b.id !== 'water').map((b) => scene.bounds(b.id === 'quarry' ? { ...b, small: true } : b));
      this.look();
      this.view.rebuild();
      return this;
    }

    hot(u, n = 20) { const t = this.heat.get(u.b); return t !== undefined && this.sim.tick - t <= n; }

    look() {
      let news = false;
      const { sim } = this, set = (b, k, v) => { if ((b[k] || 0) !== (v || 0)) { b[k] = v; news = true; } }, share = (t, n) => t.n ? Math.max(1, Math.round(t.n / t.cap * n)) / n : 0;
      for (const u of sim.units) {
        const { b, tank } = u;
        if (LIT.has(b.id)) set(b, 'on', this.hot(u, 24));
        if (TANK.test(b.id)) { const t = tank.any; set(b, 'fill', b.id === 'fluid_storage_unit' ? (t.n ? clamp(t.n / 1e6, .12, 1) : 0) : share(t, 24)); if (t.kind) set(b, 'liquid', t.kind); }
        if (b.id === 'cobblestone_generator') { set(b, 'water', share(tank.water, 8)); set(b, 'lava', share(tank.lava, 8)); }
        if (b.id === 'tree_factory') { set(b, 'tree', u.tree); b.grown = Math.max(.02, u.part); }
      }
      for (const b of sim.scene.list) {
        if (b.id === 'water' || b.id === 'lava') set(b, 'gone', sim.dry.has(key(b.x, b.y, b.z)));
        if (b.id.startsWith('wheat/')) { set(b, 'alive', true); set(b, 'gone', !sim.crops.has(key(b.x, b.y, b.z))); }
      }
      this.view.living = [...sim.crops.values()].map((p) => ({ m: Industry.piece('wheat/' + EAR[p.age]), at: Industry.place(p.x, p.y, p.z) }))
        .concat(sim.mobs.slice(0, 6).map((m, i) => ({ m: Industry.piece('zombie'), at: Industry.mul(Industry.place(m.x + .5, m.y, m.z + .5), Industry.mul(Industry.spin('y', -m.f * Math.PI / 2 + i * .7), Industry.place(-.5, 0, -.5))), ...(sim.tick - m.hurt < 10 ? { tint: [1, .3, .25, .45] } : {}) })));
      return news;
    }

    advance(n) {
      const { sim } = this;
      while (n-- > 0) {
        sim.step();
        for (const m of sim.moves) this.fly(m);
        for (const u of sim.units) { if (u.on) this.heat.set(u.b, sim.tick); u.came = (u.came || 0) * .92 + u.plus; u.left = (u.left || 0) * .92 + u.minus; }
        for (const k of sim.nets) if (k.r !== 'i') { k.mean = (k.mean || 0) * .92 + k.run.flow * .08; }
      }
      this.time = sim.time;
    }

    faces(net, u) { return net.ends.get(u) || []; }
    road(net, a, b) {
      let own = this.roads.get(net);
      if (!own) this.roads.set(net, own = new Map());
      const k = key(a.b.x, a.b.y, a.b.z) + '>' + key(b.b.x, b.b.y, b.b.z);
      if (!own.has(k)) own.set(k, this.route(net, a, b));
      return own.get(k);
    }

    route(net, a, b) {
      const mid = (q) => [q.x + .5, q.y + .5, q.z + .5];
      if (!net.cables.length) {
        const top = (u) => { const [, hi] = this.scene.bounds(u.b.size ? { ...u.b, small: true } : u.b); return [u.b.x + .5, Math.min(hi[1], u.b.y + 1) + .12, u.b.z + .5]; }, p = top(a), q = top(b), up = Math.abs(a.b.y - b.b.y) > 0;
        if (up) { const out = [.62, 0, -.3]; return [add(mid(a.b), out), add(mid(b.b), out)]; }
        const c = add(p, sub(q, p), .5); c[1] = Math.max(p[1], q[1]) + .3;
        return [p, add(p, sub(c, p), .6), c, add(q, sub(c, q), .6), q];
      }
      const set = new Set(net.cables), came = new Map(), todo = [];
      for (const d of this.faces(net, a)) { const c = this.scene.near(a.b, d); if (set.has(c) && !came.has(c)) { came.set(c, { from: null, d }); todo.push(c); } }
      for (let i = 0; i < todo.length; i++) {
        const c = todo[i], end = this.faces(net, b).find((d) => this.scene.near(b.b, d) === c);
        if (end !== undefined) {
          const pts = [add(mid(b.b), DIR[end], .5)];
          let q = c, w = came.get(c);
          for (;;) { pts.push(mid(q)); if (!w.from) break; q = w.from; w = came.get(q); }
          pts.push(add(mid(a.b), DIR[w.d], .5));
          return pts.reverse();
        }
        this.scene.links(c).forEach((on, d) => { const n = on && this.scene.near(c, d); if (n && set.has(n) && !came.has(n)) { came.set(n, { from: c }); todo.push(n); } });
      }
      return null;
    }

    along(pts, s) {
      for (let i = 1; i < pts.length; i++) {
        const v = sub(pts[i], pts[i - 1]), l = Math.hypot(...v);
        if (s <= l || i === pts.length - 1) return [add(pts[i - 1], v, clamp(s / l, 0, 1)), v.map((x) => x / l)];
        s -= l;
      }
    }
    long(pts) { return pts.reduce((s, p, i) => i ? s + Math.hypot(...sub(p, pts[i - 1])) : 0, 0); }

    pulse(marks, tick) {
      const { sim } = this;
      this.o.marks?.(marks, tick);
      if (!sim || still.matches) return;
      const done = new Set();
      for (const net of sim.nets) {
        if (net.r === 'i' || (net.mean || 0) < .5) continue;
        const ends = [...net.ends.keys()], m = (u) => this.faces(net, u).map((d) => u.port[d][net.r]);
        let pairs = [], color = PULSE.e;
        if (net.r === 'e') {
          const from = ends.filter((u) => u.left > .5 && m(u).some(gives)), to = ends.filter((u) => u.came > .5 && m(u).some(takes));
          for (const t of to) { const f = from.filter((u) => u !== t && u.left - u.came > (t.left > t.came ? t.left - t.came : -1)).map((u) => [u, this.road(net, u, t)]).filter(([, r]) => r).sort((p, q) => p[1].length - q[1].length)[0]; if (f) pairs.push(f[1]); }
        } else {
          const kind = net.run.kind || net.last; if (!kind) continue;
          net.last = kind; color = PULSE[kind];
          const from = ends.filter((u) => m(u).some(gives)), to = ends.filter((u) => m(u).some(takes));
          for (const t of to) for (const f of from) if (f !== t && !(m(f).includes('buf') && m(t).includes('out'))) { const r = this.road(net, f, t); if (r && (m(f).includes('out') || m(t).includes('in'))) { pairs.push(r); break; } }
        }
        const step = STEP[net.r], gap = GAP[net.r], wide = net.cables.length ? .152 : .05, long = net.r === 'e' ? .07 : .13;
        for (const pts of pairs) {
          const all = this.long(pts);
          for (let s = (tick * step) % gap; s < all; s += gap) {
            const [p, v] = this.along(pts, s), id = p.map((x) => x.toFixed(2)).join() + net.r;
            if (done.has(id)) continue;
            done.add(id);
            const r = v.map((x) => Math.abs(x) > .7 ? long : wide);
            Industry.bar(marks, sub(p, r), add(p, r), color);
          }
        }
      }
    }

    fly(m) {
      if (still.matches || !sheet || this.speed > 20) return;
      if (m.at) { if (!this.pops.has(m.at) && cells.has(m.id)) this.pops.set(m.at, { id: m.id, t: this.tick }); return; }
      if (this.flights.length > 70 || !cells.has(m.id)) return;
      const pts = this.road(m.net, m.from, m.to);
      if (!pts) return;
      const n = Math.min(m.n, this.speed > 1 ? 1 : 3), busy = this.flights.filter((f) => f.pts === pts).length;
      for (let i = 0; i < n && busy + i < 9; i++) this.flights.push({ pts, id: m.id, t: this.tick + (busy + i) * 3, all: this.long(pts) });
    }

    after(v, tick) {
      const past = this.tick < 0 ? 0 : clamp(tick - this.tick, 0, 20);
      this.tick = tick;
      if (this.sim) this.paint(v, tick);
      if (this.sim && this.run && past) this.advance(past * this.speed);
      this.o.after?.(v, tick);
      if (past && ++this.beat % 5 === 0) { if (this.look()) v.rebuild(); this.o.show?.(this); }
    }

    behind(p) {
      const eye = this.view.cam.eye, d = sub(p, eye), end = 1 - .1 / Math.hypot(...d);
      return this.walls.some(([lo, hi]) => {
        let a = 0, z = end;
        for (let i = 0; i < 3; i++) {
          if (Math.abs(d[i]) < 1e-9) { if (eye[i] < lo[i] || eye[i] > hi[i]) return false; continue; }
          const q = (lo[i] - eye[i]) / d[i], w = (hi[i] - eye[i]) / d[i];
          a = Math.max(a, Math.min(q, w)); z = Math.min(z, Math.max(q, w));
          if (a > z) return false;
        }
        return z - a > .002;
      });
    }

    paint(v, tick) {
      const c = v.cx, k = v.cv.width / (v.cv.clientWidth || v.cv.width), f = norm(sub(v.cam.mid, v.cam.eye)), right = norm(cross(f, [0, 1, 0]));
      const spot = (p) => { const [x, y] = v.screen(p), [x2, y2] = v.screen(add(p, right, .5)); return [x * k, y * k, Math.hypot(x2 - x, y2 - y) * 2 * k]; };
      const stamp = (id, p, size, alpha = 1) => {
        const at = cells?.get(id);
        if (!at || this.behind(p)) return;
        const [x, y, one] = spot(p), s = Math.round(clamp(one * size, 13 * k, 34 * k));
        c.globalAlpha = alpha; c.drawImage(sheet, at[0] * CELL, at[1] * CELL, CELL, CELL, Math.round(x - s / 2), Math.round(y - s / 2), s, s); c.globalAlpha = 1;
      };
      this.flights = this.flights.filter((q) => (tick - q.t) * STEP.i < q.all);
      for (const q of this.flights) if (tick >= q.t) stamp(q.id, this.along(q.pts, (tick - q.t) * STEP.i)[0], .46);
      for (const [u, q] of this.pops) {
        const age = tick - q.t;
        if (age > 14) { this.pops.delete(u); continue; }
        stamp(q.id, [u.b.x + .5, u.b.y + 1.1 + Math.min(age, 8) * .045, u.b.z + .5], .5, age > 11 ? .5 : 1);
      }
      if (this.o.signs === false) return;
      for (const u of this.sim.units) {
        const s = this.state(u), sign = BUBBLE[s.code];
        if (!sign) { u.sick = 0; continue; }
        u.sick = Math.min((u.sick || 0) + 1, 99);
        if (u.sick < 24 && this.run) continue;
        const [, hi] = this.scene.bounds(u.b.size ? { ...u.b, small: true } : u.b), p = [u.b.x + .5, Math.min(hi[1], u.b.y + 1) + .42, u.b.z + .5];
        if (this.behind(p)) continue;
        const [x, y, one] = spot(p), dot = Math.max(1, Math.round(clamp(one * .5, 15 * k, 27 * k) / 13)), left = Math.round(x - dot * 6.5), top = Math.round(y - dot * 6.5 - (tick % 24 < 12 ? 0 : dot));
        c.fillStyle = '#17110d'; c.fillRect(left, top, dot * 13, dot * 13); c.fillRect(left + dot * 5, top + dot * 13, dot * 3, dot); c.fillRect(left + dot * 6, top + dot * 14, dot, dot);
        c.fillStyle = s.arg === 'lava' ? '#ff7a28' : INK[sign];
        SIGN[sign].forEach((row, j) => { for (let i = 0; i < 9; i++) if (row[i] === '#') c.fillRect(left + (i + 2) * dot, top + (j + 2) * dot, dot, dot); });
      }
    }

    wired(u, r = 'e') { return this.sim.nets.some((n) => n.r === r && n.ends.has(u) && n.ends.size > 1); }

    state(u) {
      const { b, e, inv, tank } = u, id = b.id, m = Industry.data.machines[id], hot = this.hot(u), first = (q) => q?.s.find(Boolean)?.id, say = (code, arg) => ({ code, arg });
      const make = u.pace?.();
      if (m.e === 'out') {
        if (id === 'solar_panel') return u.shut() ? say('shut') : u.now() <= 0 ? say('night') : e.n >= e.cap && !u.minus ? say('brim') : say('makes', u.now());
        if (id === 'lightning_exchanger') return say('storm');
        if (id === 'wind_turbine') return e.n >= e.cap && !u.minus ? say('brim') : say('makes', u.make);
        if (hot) return say('makes', u.make);
        if (e.n >= e.cap) return say('brim');
        return id === 'lava_generator' ? say('thirst', 'lava') : say('fuel');
      }
      const per = Math.max(1, id === 'pump' ? 250 : u.loose ? 1 : u.need);
      if (m.e === 'in' && u.need > 0 && e.n < per && !hot) return say(this.wired(u) ? 'bolt' : 'plug');
      const full = make && inv.out && !inv.out.fits(make.out, make.n);
      if (u.spill !== undefined && this.sim.tick - u.spill < 1200 && full) return say('spill');
      switch (id) {
        case 'mechanical_press': case 'pulverizer': case 'electric_furnace':
          return hot ? say('runs', u.what || make?.out) : full ? say('full') : first(inv.in) ? say('waits') : say('empty');
        case 'crystallizer': return hot ? say('runs', make?.out) : first(inv.in) ? say('full') : say('empty');
        case 'tree_factory': return hot ? say('runs', make?.out) : !first(inv.in) ? say('empty') : say('waits');
        case 'fluid_infuser': {
          if (hot) return say('runs', make?.out);
          if (!first(inv.in)) return say('empty');
          const r = this.rules.soak.find((q) => q[0] === (b.mode === 'extract') && q[1] === first(inv.in) && (q[0] || !tank.any.kind || q[2] === tank.any.kind));
          return !r ? say('wrong') : !inv.out.fits(r[3], r[4]) ? say('full') : r[0] ? say('flood') : say('thirst', r[2]);
        }
        case 'freezer': return hot ? say('runs', make.out) : full ? say('full') : say('thirst', 'water');
        case 'cobblestone_generator': return hot ? say('runs', make.out) : full ? say('full') : !tank.water.n ? say('thirst', 'water') : say('thirst', 'lava');
        case 'auto_crafter': {
          if (!make) return say('recipe');
          const lack = [...new Set(u.cells.filter((x, i) => x && !inv.in.s[i]))];
          return hot && !lack.length ? say('runs', make.out) : full ? say('full') : lack.length ? say('lack', lack) : say('runs', make.out);
        }
        case 'star_collector': return hot ? say('runs', 'star_dust') : this.sim.time >= 13000 && this.sim.time <= 23000 ? say('aims') : say('day');
        case 'pump': return tank.any.n + 1000 > tank.any.cap ? say('flood') : u.pool().length ? say('pumps', tank.any.kind) : say('dry');
        case 'quarry': return say('digs');
        case 'planter': return hot || this.sim.tick - (this.heat.get(b) ?? -1e9) < 100 ? say('sows') : !first(inv.in) ? say('empty') : say('sown');
        case 'harvester': return this.sim.tick - (this.heat.get(b) ?? -1e9) < 100 ? say('reaps') : say('grows');
        case 'fertilizer': return this.sim.tick - (this.heat.get(b) ?? -1e9) < 100 ? say('feeds') : !first(inv.in) ? say('empty') : say('grows');
        case 'auto_fisher': return hot ? say('fishes') : !u.wet() ? say('land') : say('rod');
        case 'mob_duplicator': return hot ? say('breeds') : say('catcher');
        case 'mob_killer': return this.sim.mobs.length ? say('hits') : say('mobless');
        case 'trash_can': return say('bin');
        case 'sprinkler': return tank.water.n ? say('waters') : say('thirst', 'water');
        case 'chunk_loader': return say('keeps');
      }
      if (/_power_cell$/.test(id)) return say('charge');
      if (tank.any) return say(tank.any.n ? 'holds' : 'void', tank.any.kind);
      if (inv.all) return say('stock');
      return say('rough');
    }
  }

  function tally(want, parts) {
    const deep = new Map(), depth = (id) => {
      if (!parts[id]) return 0;
      if (!deep.has(id)) { deep.set(id, 0); deep.set(id, 1 + Math.max(0, ...Object.keys(parts[id][1]).map(depth))); }
      return deep.get(id);
    };
    const need = new Map(want), raw = new Map();
    for (;;) {
      const next = [...need].sort((a, b) => depth(b[0]) - depth(a[0]))[0];
      if (!next) break;
      const [id, n] = next, r = parts[id];
      need.delete(id);
      if (!r) { raw.set(id, (raw.get(id) || 0) + n); continue; }
      const times = Math.ceil(n / r[0]);
      for (const [p, k] of Object.entries(r[1])) need.set(p, (need.get(p) || 0) + k * times);
    }
    return new Map([...raw].sort((a, b) => b[1] - a[1]));
  }

  Industry.Live = Live;
  Industry.icons = icons;
  Industry.cell = (id) => cells?.get(id);
  Industry.tally = tally;
})();
