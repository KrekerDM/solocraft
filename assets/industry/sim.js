(() => {
  'use strict';
  const { DIR, BACK, key } = Industry;
  const VANILLA = new Set(['chest', 'barrel', 'furnace', 'hopper', 'cauldron']);
  const MUCH = 2147483647, SECOND = 20, STONE = 1.5;
  const round = (v) => Math.floor(v + .5);
  let R = null;

  const gives = (m) => m === 'out' || m === 'buf', takes = (m) => m === 'in' || m === 'buf';
  const stack = (id) => R.single.includes(id) ? 1 : 64;

  class Slots {
    constructor(n, o = {}) { this.s = Array(n).fill(null); this.o = o; }
    cap(id) { return Math.min(this.o.one ? 1 : 64, stack(id)); }
    get order() { return this.o.order || this.s.keys(); }
    put(id, n, own = false) {
      const cap = this.cap(id), may = (i) => own || !this.o.ok || this.o.ok(id, i);
      for (const i of this.order) if (n > 0 && this.s[i]?.id === id && may(i)) { const k = Math.min(n, cap - this.s[i].n); if (k > 0) { this.s[i].n += k; n -= k; } }
      for (const i of this.order) if (n > 0 && !this.s[i] && may(i)) { const k = Math.min(n, cap); this.s[i] = { id, n: k }; n -= k; }
      return n;
    }
    fits(id, n) {
      const cap = this.cap(id);
      return this.s.reduce((r, c) => r + (!c ? cap : c.id === id ? cap - c.n : 0), 0) >= n;
    }
    can(i, n) { return n > 0 && !!this.s[i] && this.s[i].n >= n && !(this.o.hold && this.o.hold()); }
    take(i, n) { const c = this.s[i]; if (c && (c.n -= n) <= 0) this.s[i] = null; }
    get full() { return this.s.every((c) => c && c.n >= this.cap(c.id)); }
    get empty() { return this.s.every((c) => !c); }
    get parts() { return [this]; }
    shot(memo) { return memo(this, () => this.s.map((c) => c && { id: c.id, n: c.n })); }
    count(id) { return this.s.reduce((r, c) => r + (c && (!id || c.id === id) ? c.n : 0), 0); }
  }

  class Joint {
    constructor(list) { this.list = list; this.at = list.flatMap(([q]) => q.s.map((_, i) => [q, i])); }
    put(id, n) { for (const [q, m] of this.list) if (n > 0 && takes(m)) n = q.put(id, n); return n; }
    can(i, n) { const [q, j] = this.at[i]; return q.can(j, n); }
    take(i, n) { const [q, j] = this.at[i]; q.take(j, n); }
    get full() { return this.list.every(([q]) => q.full); }
    get empty() { return this.list.every(([q]) => q.empty); }
    get parts() { return this.list.map(([q]) => q); }
    shot(memo) { return this.list.flatMap(([q, m]) => { const s = q.shot(memo); return gives(m) ? s : s.map(() => null); }); }
  }

  class Drill {
    constructor(n, move, bite) { Object.assign(this, { n, move, bite, at: [.5, 0, .5], goal: null, part: 0, on: false, dug: new Int32Array(n * n) }); }
    next() {
      const { n, at: p } = this, bx = Math.floor(p[0]), bz = Math.floor(p[2]);
      let best = null, far = Infinity;
      for (let r = 0; ; r++) {
        const x1 = Math.max(bx - r, 0), z1 = Math.max(bz - r, 0), x2 = Math.min(bx + r, n - 1), z2 = Math.min(bz + r, n - 1);
        for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) {
          if (x !== x1 && x !== x2 && z !== z1 && z !== z2) continue;
          const y = -this.dug[x * n + z], h = (y - p[1]) * (y > p[1] ? .05 : 2), d = (x - p[0]) ** 2 + h * h + (z - p[2]) ** 2;
          if (d < far) { far = d; best = [x + .5, y + 1, z + .5]; }
        }
        if (r > 0 || !x1 && !z1 && x2 === n - 1 && z2 === n - 1) return best;
      }
    }
    step(k = 1) {
      const p = this.at;
      if (this.on) {
        this.part = Math.min(1, this.part + this.bite(k));
        p[1] = this.goal[1] + 1 - this.part;
        if (this.part < 1) return false;
        this.dug[Math.floor(p[0]) * this.n + Math.floor(p[2])]++;
        this.goal = null; this.part = 0; this.on = false;
        return true;
      }
      const g = this.goal ||= this.next(), d = g.map((v, i) => v - p[i]), s = this.move * k, hold = (v, m) => Math.max(-m, Math.min(m, v));
      if (Math.hypot(...d) <= .2) { this.at = [...g]; g[1]--; this.on = true; return false; }
      if (d[1] > 0) { p[1] += hold(d[1], s); return false; }
      const x = hold(d[0], s), z = hold(d[2], s - x);
      p[0] += x; p[2] += z;
      if (x + z === 0) p[1] += hold(d[1], s);
      return false;
    }
  }

  class Heap {
    constructor() { this.id = null; this.n = 0; }
    get s() { return [this.id ? { id: this.id, n: this.n } : null]; }
    put(id, n) { if (this.id && this.id !== id) return n; this.id = id; const k = Math.min(n, MUCH - this.n); this.n += k; return n - k; }
    can(i, n) { return this.n >= n; }
    take(i, n) { this.n -= n; if (this.n <= 0) { this.n = 0; this.id = null; } }
    get full() { return this.n >= MUCH; }
    get empty() { return !this.n; }
    get parts() { return [this]; }
    shot(memo) { return memo(this, () => this.s); }
    count(id) { return !id || this.id === id ? this.n : 0; }
  }

  class Bin {
    get s() { return [null]; }
    put(id, n) { this.eaten = (this.eaten || 0) + n; return 0; }
    can() { return false; }
    take() {}
    get full() { return false; }
    get empty() { return true; }
    get parts() { return [this]; }
    shot() { return [null]; }
    count() { return 0; }
  }

  class Tank {
    constructor(cap, only = ['water', 'lava']) { this.cap = cap; this.only = only; this.kind = null; this.n = 0; }
    put(kind, n) { const k = Math.min(n, this.cap - this.n); if (k > 0) { this.kind = kind; this.n += k; } return Math.max(0, k); }
    take(n) { const k = Math.min(n, this.n); this.n -= k; if (this.n <= 0) this.kind = null; return k; }
    fits(kind, n = 1) { return this.only.includes(kind) && (!this.kind || this.kind === kind) && this.n + n <= this.cap; }
    get full() { return this.n >= this.cap; }
    get empty() { return !this.n; }
  }
  const drain = () => ({ cap: Infinity, only: ['water', 'lava'], kind: null, n: 0, put: (k, n) => n, take: () => 0, fits: () => true, full: false, empty: true });

  const LOOT = { oak_sapling: ['oak_log', 1], spruce_sapling: ['spruce_log', 1], birch_sapling: ['birch_log', 1], jungle_sapling: ['jungle_log', 1], acacia_sapling: ['acacia_log', 1],
    dark_oak_sapling: ['dark_oak_log', 1], mangrove_propagule: ['mangrove_log', 1], crimson_fungus: ['crimson_stem', 1], warped_fungus: ['warped_stem', 1], red_mushroom: ['red_mushroom', 3], brown_mushroom: ['brown_mushroom', 3] };
  const TREE = { oak_sapling: 'oak', spruce_sapling: 'spruce', birch_sapling: 'birch', crimson_fungus: 'crimson', red_mushroom: 'red_mushroom' };
  const FROST = { ice: 1, packed_ice: 9, blue_ice: 81 }, ROCK = { cobblestone: null, stone: 'water', obsidian: 'lava' };
  const inOut = (a, b) => [[a, 'in'], [b, 'out']];

  function worker(u, c, { table, per, pace, slots, order, gap }) {
    const a = u.inv.in = new Slots(1, { ok: (id) => !!table()[id] }), b = u.inv.out = new Slots(slots, { order });
    u.items = inOut(a, b);
    let left = 0, all = 0, now = null;
    u.need = per;
    u.pace = (id) => { const r = table()[id || a.s[0]?.id]; return r && { out: r[0], n: r[1], ticks: Math.ceil(r[2] / pace) + gap }; };
    u.work = () => {
      u.on = false;
      if (u.e.n < per) return;
      if (!left) {
        const id = a.s[0]?.id, r = id && table()[id];
        if (r && b.fits(r[0], r[1])) { a.take(0, 1); u.ate(id, 1); left = all = r[2]; now = r; u.what = r[0]; }
        if (gap || !left) return;
      }
      left = Math.max(0, left - pace);
      u.spend(per); u.on = true;
      if (!left) { b.put(now[0], now[1], true); u.did(now[0], now[1]); }
      u.part = left ? 1 - left / all : 0;
    };
  }

  const idler = (u, per, every, cost) => {
    let t = 0;
    u.need = per + (every ? cost / every : 0);
    u.loose = true;
    u.work = () => { u.on = false; if (u.e.n < per) return; u.spend(per); u.on = true; if (every && ++t >= every && u.e.n >= cost) { t = 0; u.spend(cost); } };
  };

  const area = (b, c) => {
    const n = Math.min((b.size || c.range[2]) + c.far[b.up?.range || 0], 20), f = DIR[b.f || 0], m = [b.x, b.y, b.z];
    const ahead = (high, low) => {
      const side = [Math.abs(f[2]), 0, Math.abs(f[0])], p = m.map((v, i) => v + f[i] - side[i] * n), q = m.map((v, i) => v + f[i] * (2 * n + 1) + side[i] * n);
      const lo = p.map((v, i) => Math.min(v, q[i])), hi = p.map((v, i) => Math.max(v, q[i]) + 1);
      lo[1] = b.y + low; hi[1] = b.y + low + high;
      return [lo, hi];
    };
    if (b.id === 'planter' || b.id === 'fertilizer') return ahead(1, 0);
    if (b.id === 'harvester') return ahead(n * 2, 0);
    if (b.id === 'breeder' || b.id === 'mob_killer') return ahead(4, -1);
    if (b.id === 'pump') return [[b.x - n + 1, b.y - n, b.z - n + 1], [b.x + n, b.y, b.z + n]];
    if (b.id === 'sprinkler') return [[b.x - n, b.y - 1, b.z - n], [b.x + n + 1, b.y, b.z + n + 1]];
    return [[b.x - n, b.y - n, b.z - n], [b.x + n + 1, b.y + n + 1, b.z + n + 1]];
  };
  const inside = ([lo, hi], c) => c.x >= lo[0] && c.x < hi[0] && c.y >= lo[1] && c.y < hi[1] && c.z >= lo[2] && c.z < hi[2];
  const RIPE = 7, ZOMBIE = 20;
  const CATCH = [['cod', 51], ['salmon', 72], ['tropical_fish', 74], ['pufferfish', 85], ['bone', 88], ['leather', 91], ['rotten_flesh', 93], ['string', 94], ['stick', 95], ['name_tag', 97], ['nautilus_shell', 99], ['saddle', 100]];

  const KIND = {
    furnace_generator(u, c) {
      const f = u.inv.fuel = new Slots(1, { ok: (id) => !!R.fuel[id] }), k = c.burn_time_multiplier / u.lv.speed * u.lv.efficiency, per = round(c.energy_per_tick * u.lv.speed);
      u.items = [[f, 'in']];
      u.make = per;
      u.pace = (id) => { const r = R.fuel[id || f.s[0]?.id]; return r && { ticks: round(r * k), energy: round(r * k) * per }; };
      let at = 0, all = 0;
      const light = () => { const id = f.s[0]?.id; if (id && u.e.n < u.e.cap) { all = round(R.fuel[id] * k); at = 0; f.take(0, 1); u.ate(id, 1); if (id === 'lava_bucket') f.put('bucket', 1, true); } };
      u.work = () => {
        if (at >= all) light();
        u.on = at < all;
        if (u.on) { at++; u.gain(per); if (at >= all) { at = all = 0; light(); } }
        u.part = all ? 1 - at / all : 0;
      };
    },
    lava_generator(u, c) {
      const t = u.tank.lava = new Tank(round(c.fluid_capacity * u.lv.fluid), ['lava']), rate = c.burn_rate * u.lv.speed / u.lv.efficiency, per = round(c.energy_per_mb * c.burn_rate * u.lv.speed);
      u.fluids = [[t, 'buf']];
      u.make = per; u.sip = { lava: rate };
      let p = 0;
      u.work = () => {
        u.on = u.e.n < u.e.cap && !t.empty;
        if (!u.on) return;
        if (t.n >= rate) { u.gain(per); p += rate; if (p > 1) { const k = Math.trunc(p); p -= k; t.take(k); } } else { u.gain(Math.trunc(t.n * c.energy_per_mb)); t.take(t.n); }
      };
    },
    solar_panel(u, c) {
      const top = round(c.energy_per_tick * u.lv.efficiency);
      u.shut = () => u.sim.scene.list.some((b) => b.x === u.b.x && b.z === u.b.z && b.y > u.b.y && b.id !== 'glass');
      const now = (t) => t < 13000 ? round(top * (6500 - Math.abs(6500 - t)) / 6500) : 0, dark = u.shut();
      u.make = dark ? 0 : top; u.now = () => dark ? 0 : now(u.sim.time);
      let day = 0;
      for (let t = 0; t < 24000; t += 10) day += now(t);
      u.mean = dark ? 0 : day / 2400;
      u.work = () => { const k = u.now(); u.on = k > 0; u.gain(k); };
    },
    wind_turbine(u, c, sim) {
      const k = round(round(c.energy_per_tick * u.lv.efficiency) * (sim.ground + u.b.y + 64) / 383);
      u.make = k; u.on = true;
      u.work = () => u.gain(k);
    },
    lightning_exchanger(u, c) { u.make = 0; u.rare = [c.min, c.max]; u.work = () => {}; },
    mechanical_press(u, c) { worker(u, c, { table: () => R[u.b.mode === 'gear' ? 'gear' : 'plate'], per: u.use(c.energy_per_tick), pace: round(c.speed * u.lv.speed), slots: 1, gap: 0 }); },
    pulverizer(u, c) { worker(u, c, { table: () => R.pulverizer, per: u.use(c.energy_per_tick), pace: round(c.speed * u.lv.speed), slots: 3, order: [1, 0, 2], gap: 1 }); },
    electric_furnace(u, c) {
      const a = u.inv.in = new Slots(1, { ok: (id) => !!R.smelt[id] }), b = u.inv.out = new Slots(1), per = u.use(c.energy_per_tick), pace = round(c.cook_speed * u.lv.speed);
      u.items = inOut(a, b); u.need = per;
      u.pace = (id) => { const r = R.smelt[id || a.s[0]?.id]; return r && { out: r[0], n: r[1], ticks: Math.ceil(r[2] / pace) }; };
      let now = null, t = 0;
      u.work = () => {
        u.on = false;
        if (u.e.n < per) return;
        if (!now) { const id = a.s[0]?.id, r = id && R.smelt[id]; if (r && b.fits(r[0], r[1])) { now = r; u.what = r[0]; a.take(0, 1); u.ate(id, 1); } }
        if (!now) return;
        u.on = true; u.spend(per); t += pace;
        if (t >= now[2]) { b.put(now[0], now[1], true); u.did(now[0], now[1]); t = 0; now = null; }
        u.part = now ? t / now[2] : 0;
      };
    },
    fluid_infuser(u, c) {
      const pour = u.b.mode === 'extract', find = (id) => R.soak.find((r) => r[0] === pour && r[1] === id && (pour || r[2] === t.kind));
      const t = u.tank.any = new Tank(round(c.fluid_capacity * u.lv.fluid)), a = u.inv.in = new Slots(1, { ok: (id) => R.soak.some((r) => r[1] === id) }), b = u.inv.out = new Slots(1), per = u.use(c.energy_per_tick);
      u.items = inOut(a, b); u.fluids = [[t, 'buf']]; u.need = per;
      u.pace = (id) => { const r = R.soak.find((q) => q[0] === pour && q[1] === (id || a.s[0]?.id)); return r && { out: r[3], n: r[4], ticks: round(r[5] / u.lv.speed) }; };
      let r = null, p = 0;
      u.work = () => {
        u.on = false;
        if (u.e.n < per) return;
        if (!a.s[0]) r = null;
        if (!r && a.s[0]) r = find(a.s[0].id);
        if (!r) return;
        if ((pour ? t.fits(r[2], r[6]) : t.n >= r[6]) && b.fits(r[3], r[4])) {
          u.on = true; u.spend(per);
          if (++p >= round(r[5] / u.lv.speed)) {
            u.ate(a.s[0].id, 1); a.take(0, 1); b.put(r[3], r[4], true); u.did(r[3], r[4]);
            if (pour) t.put(r[2], r[6]); else t.take(r[6]);
            r = null; p = 0;
          }
          u.part = r ? p / round(r[5] / u.lv.speed) : 0;
        } else p = 0;
      };
    },
    freezer(u, c) {
      const t = u.tank.water = new Tank(round(c.water_capacity * u.lv.fluid), ['water']), b = u.inv.out = new Slots(9), per = u.use(c.energy_per_tick), mb = round(c.mb_per_tick * u.lv.speed), id = FROST[u.b.mode] ? u.b.mode : 'ice', all = 1000 * FROST[id];
      u.items = [[b, 'out']]; u.fluids = [[t, 'in']]; u.need = per; u.sip = { water: mb };
      u.pace = () => ({ out: id, n: 1, ticks: Math.ceil(all / mb) });
      let used = 0;
      u.work = () => {
        const k = Math.min(mb, all - used);
        u.on = t.n >= k && u.e.n >= per && b.fits(id, 1);
        if (!u.on) return;
        u.spend(per); used += k; t.take(k);
        if (used >= all) { used = 0; b.put(id, 1, true); u.did(id, 1); }
        u.part = used / all;
      };
    },
    cobblestone_generator(u, c) {
      const w = u.tank.water = new Tank(round(c.water_capacity * u.lv.fluid), ['water']), l = u.tank.lava = new Tank(round(c.lava_capacity * u.lv.fluid), ['lava']), b = u.inv.out = new Slots(3),
        per = u.use(c.energy_per_tick), mb = round(c.mb_per_tick * u.lv.speed), id = u.b.mode in ROCK ? u.b.mode : 'cobblestone', eats = ROCK[id];
      u.items = [[b, 'out']]; u.fluids = [[w, 'buf'], [l, 'buf']]; u.need = per; if (eats) u.sip = { [eats]: mb };
      u.pace = () => ({ out: id, n: 1, ticks: Math.ceil(1000 / mb) });
      let used = 0;
      u.work = () => {
        const k = Math.min(mb, 1000 - used);
        u.on = w.n >= k && l.n >= k && u.e.n >= per && b.fits(id, 1);
        if (!u.on) return;
        u.spend(per); used += k; if (eats) u.tank[eats].take(k);
        if (used >= 1000) { used = 0; b.put(id, 1, true); u.did(id, 1); }
        u.part = used / 1000;
      };
    },
    crystallizer(u, c) {
      let p = 0;
      const a = u.inv.in = new Slots(1, { one: true, ok: (id) => !!R.crystallizer[id], hold: () => !!R.crystallizer[a.s[0]?.id] }), per = u.use(c.energy_per_tick);
      u.items = [[a, 'buf']]; u.need = per;
      u.pace = (id) => { const r = R.crystallizer[id || a.s[0]?.id]; return r && { out: r[0], n: 1, ticks: Math.ceil(r[2] / u.lv.speed) }; };
      u.work = () => {
        const r = R.crystallizer[a.s[0]?.id];
        u.on = !!r && u.e.n >= per;
        if (!r) p = 0;
        if (!u.on) return;
        u.spend(per); p += u.lv.speed / r[2];
        if (p >= 1) { u.ate(a.s[0].id, 1); a.s[0] = { id: r[0], n: 1 }; u.did(r[0], 1); p = 0; }
        u.part = p;
      };
    },
    auto_crafter(u, c) {
      const r = R.craft[u.b.mode], cells = !r ? Array(9).fill(null) : r.any ? Array.from({ length: 9 }, (_, i) => r.any[i] || null) : [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => r.grid[y]?.[x] || null));
      const a = u.inv.in = new Slots(9, { one: true, ok: (id, i) => cells[i] === id }), b = u.inv.out = new Slots(9), per = u.use(c.energy_per_tick), all = round(c.crafting_time / u.lv.speed);
      u.items = inOut(a, b); u.need = per; u.cells = cells;
      u.pace = () => r && { out: u.b.mode, n: r.n, ticks: all + 1 };
      let t = 0;
      u.work = () => {
        u.on = !!r && cells.every((id, i) => !id || a.s[i]) && u.e.n >= per;
        if (!u.on) return;
        u.spend(per);
        if (t++ >= all) { t = 0; if (b.fits(u.b.mode, r.n)) { cells.forEach((id, i) => { if (id) { a.take(i, 1); u.ate(id, 1); } }); b.put(u.b.mode, r.n, true); u.did(u.b.mode, r.n); } }
        u.part = t / all;
      };
    },
    star_collector(u, c) {
      const b = u.inv.out = new Slots(1), idle = u.use(c.energy_per_tick_idle), per = u.use(c.energy_per_tick_collecting), wait = round(c.idle_time / u.lv.speed), all = round(c.collection_time / u.lv.speed);
      u.items = [[b, 'out']]; u.need = per; u.night = true; u.day = (idle * wait + per * all) / (wait + all) * 10001 / 24000;
      u.pace = () => ({ out: 'star_dust', n: 1, ticks: wait + all });
      let w = 0, t = -1;
      u.work = () => {
        u.on = false;
        if (!(u.sim.time >= 13000 && u.sim.time <= 23000) && t < 0) return;
        if (t >= 0) {
          if (u.e.n < per) return;
          u.spend(per); u.on = true;
          if (++t >= all) { w = 0; t = -1; u.lay(b, 'star_dust', 1); }
        } else if (u.e.n >= idle) { u.spend(idle); if (++w >= wait) t = 0; }
        u.part = t >= 0 ? t / all : 0;
      };
    },
    tree_factory(u, c) {
      const a = u.inv.in = new Slots(1, { one: true, ok: (id) => !!LOOT[id] }), b = u.inv.out = new Slots(9), per = u.use(c.energy_per_tick), step = c.progress_per_tick * u.lv.speed, rest = round(c.idle_time / u.lv.speed);
      u.items = inOut(a, b); u.need = per;
      u.pace = (id) => { const l = LOOT[id || a.s[0]?.id]; return l && { out: l[0], n: l[1], ticks: Math.ceil(1 / step - 1e-6) + rest }; };
      let g = 0, w = 0;
      u.work = () => {
        const id = a.s[0]?.id, l = LOOT[id];
        u.tree = TREE[id]; u.on = !!l && u.e.n >= per;
        if (!u.on) return;
        u.spend(per);
        if (!w) { g = Math.min(1, g + step); if (g >= 1 - 1e-6) w = rest; } else if (!--w) { g = 0; u.lay(b, l[0], l[1]); }
        u.part = g;
      };
    },
    pump(u, c) {
      const t = u.tank.any = new Tank(round(c.fluid_capacity * u.lv.fluid)), per = u.use(c.energy_per_tick), wait = round(c.idle_time / u.lv.speed), far = (u.b.size || c.range[2]) + c.far[u.b.up?.range || 0], keep = u.b.mode === 'pump';
      u.fluids = [[t, 'out']]; u.need = per / wait;
      const wet = (b) => (b?.id === 'water' || b?.id === 'lava') && !u.sim.dry.has(key(b.x, b.y, b.z)), pool = () => u.sim.scene.list.filter((b) => wet(b) && Math.abs(b.x - u.b.x) < far && Math.abs(b.z - u.b.z) < far && b.y < u.b.y && b.y >= u.b.y - far && t.fits(b.id));
      u.pool = pool;
      const endless = (b) => b.id === 'water' && [0, 1, 2, 3].filter((d) => { const q = u.sim.scene.near(b, d); return q?.id === 'water' && wet(q); }).length > 1;
      let w = 0;
      u.work = () => {
        u.on = false;
        if (u.e.n < per || !(t.n + 1000 <= t.cap)) return;
        u.on = true;
        if (--w > 0) return;
        const all = pool().sort((p, q) => Math.hypot(p.x - u.b.x, p.y - u.b.y, p.z - u.b.z) - Math.hypot(q.x - u.b.x, q.y - u.b.y, q.z - u.b.z)), b = all[0];
        if (!b) { w = 1200; u.on = false; return; }
        if (!keep || !endless(b)) u.sim.dry.add(key(b.x, b.y, b.z));
        t.put(b.id, 1000); u.did(b.id, 1000); u.spend(per); w = wait;
      };
    },
    quarry(u, c) {
      const b = u.inv.out = new Slots(9), size = u.b.size || 10, per = round(c.base_energy_consumption + size * size * c.energy_consumption_per_square_block * u.lv.speed / u.lv.efficiency);
      u.items = [[b, 'out']]; u.need = per; u.loose = true;
      const bite = (k) => Math.min(c.drill_speed_clamp, round(1000 * c.drill_speed_multiplier * u.lv.speed * k / STONE / 30) / 1000);
      const arm = u.drill = new Drill(size, c.move_speed * u.lv.speed, bite), test = new Drill(size, c.move_speed * u.lv.speed, bite);
      const some = size * size * 3;
      let ticks = 0;
      for (let n = 0; n < some; ticks++) if (test.step()) n++;
      u.pace = () => ({ out: 'cobblestone', n: 1, ticks: ticks / some });
      u.work = () => {
        u.on = u.e.n > 0;
        if (!u.on) return;
        const k = Math.min(1, u.e.n / per);
        u.spend(Math.min(per, u.e.n));
        if (arm.step(k)) u.lay(b, 'cobblestone', 1);
      };
    },
    planter(u, c) {
      const q = u.inv.in = new Slots(6, { ok: (id) => id === 'wheat_seeds' || id.endsWith('_sapling') }), hoe = u.inv.hoe = new Slots(1, { one: true, ok: (id) => id.endsWith('_hoe') });
      u.items = [[q, 'in'], [hoe, 'in']];
      const per = u.use(c.energy_per_tick), cost = u.use(c.energy_per_plant), wait = round(c.idle_time / u.lv.speed) + 1, zone = area(u.b, c);
      let t = 0;
      u.loose = true; u.need = per + cost / wait;
      u.work = () => {
        u.on = false;
        if (u.e.n < per) return;
        u.spend(per);
        if (u.e.n < cost || ++t < wait) return;
        t = 0;
        const i = q.s.findIndex((s) => s?.id === 'wheat_seeds'), bed = i >= 0 && u.sim.beds.find((d) => inside(zone, d) && !u.sim.crops.has(d.k));
        if (!bed) return;
        q.take(i, 1); u.ate('wheat_seeds', 1); u.spend(cost); u.on = true;
        u.sim.sow(bed);
      };
    },
    harvester(u, c) {
      const b = u.inv.out = new Slots(12), tools = u.inv.tool = new Slots(3, { one: true, ok: (id, i) => [id === 'shears', id.endsWith('_axe'), id.endsWith('_hoe')][i] });
      u.items = [[b, 'out'], [tools, 'in']];
      const per = u.use(c.energy_per_tick), cost = u.use(c.energy_per_break), wait = round(c.idle_time / u.lv.speed) + 1, zone = area(u.b, c);
      let t = 0, rest = 0, todo = [];
      u.loose = true; u.need = per + cost / wait;
      u.work = () => {
        const { sim } = u;
        u.on = false;
        if (u.e.n < per) return;
        u.spend(per);
        if (u.e.n < cost) return;
        rest--;
        if (++t < wait) return;
        t = 0;
        if (!todo.length && rest <= 0) { rest = 100; todo = [...sim.crops.values()].filter((p) => p.age === RIPE && inside(zone, p)); }
        let p;
        while ((p = todo.shift()) && sim.crops.get(p.k) !== p);
        if (!p) return;
        sim.crops.delete(p.k); u.on = true; u.spend(cost);
        u.lay(b, 'wheat', 1);
        u.lay(b, 'wheat_seeds', 1 + [0, 1, 2].filter(() => sim.dice() < 4 / 7).length);
      };
    },
    fertilizer(u, c) {
      const q = u.inv.in = new Slots(12, { ok: (id) => id === 'bone_meal' });
      u.items = [[q, 'in']];
      const per = u.use(c.energy_per_tick), cost = u.use(c.energy_per_fertilize), wait = round(c.idle_time / u.lv.speed) + 1, zone = area(u.b, c);
      let t = 0;
      u.loose = true; u.need = per + cost / wait;
      u.work = () => {
        const { sim } = u;
        u.on = false;
        if (u.e.n < per) return;
        u.spend(per);
        if (u.e.n < cost || ++t < wait) return;
        t = 0;
        const i = q.s.findIndex(Boolean), p = i >= 0 && [...sim.crops.values()].filter((p) => p.age < RIPE && inside(zone, p)).sort((a, b) => a.x - b.x || a.z - b.z)[0];
        if (!p) return;
        q.take(i, 1); u.ate('bone_meal', 1); u.spend(cost); u.on = true;
        p.age = Math.min(RIPE, p.age + 2 + Math.floor(sim.dice() * 4)); sim.ripen(p);
      };
    },
    breeder(u, c) { u.inv.in = new Slots(9); u.items = [[u.inv.in, 'in']]; idler(u, u.use(c.energy_per_tick), round(c.idle_time / u.lv.speed) + 1, u.use(c.energy_per_breed) * c.breed_limit); },
    mob_killer(u, c) {
      const per = u.use(c.energy_per_tick), cost = u.use(c.energy_per_damage), wait = round(c.idle_time / u.lv.speed) + 1, zone = area(u.b, c);
      let t = 0;
      u.loose = true; u.need = per;
      u.work = () => {
        const { sim } = u;
        u.on = false;
        if (u.e.n < per) return;
        u.spend(per); u.on = true;
        if (++t < wait) return;
        t = 0;
        for (const m of sim.mobs.filter((m) => inside(zone, m)).slice(0, c.kill_limit)) {
          if (u.e.n < cost) break;
          u.spend(cost); m.hp -= c.damage; m.hurt = sim.tick;
          if (m.hp > 0) continue;
          sim.mobs.splice(sim.mobs.indexOf(m), 1);
          const n = Math.floor(sim.dice() * 3);
          if (n) { u.did('rotten_flesh', n); sim.litter(m, 'rotten_flesh', n); }
        }
      };
    },
    mob_duplicator(u, c) {
      const q = u.inv.in = new Slots(1, { one: true, ok: (id) => id === 'mob_catcher' }), per = u.use(c.energy_per_tick), wait = round(c.idle_time / u.lv.speed) + 1;
      u.items = [[q, 'buf']]; u.loose = true; u.need = per;
      let t = 0;
      u.work = () => {
        u.on = false;
        if (q.empty || u.e.n < per) return;
        u.spend(per); u.on = true;
        if (++t >= wait) { t = 0; if (u.sim.mobs.length <= c.entity_limit) u.sim.mobs.push({ x: u.b.x, y: u.b.y + 1, z: u.b.z, f: u.b.f || 0, hp: ZOMBIE }); }
      };
    },
    auto_fisher(u, c) {
      const b = u.inv.out = new Slots(12), rod = u.inv.rod = new Slots(1, { one: true, ok: (id) => id === 'fishing_rod' }), per = u.use(c.energy_per_tick), wait = round(c.idle_time / u.lv.speed);
      u.items = [[b, 'out'], [rod, 'in']]; u.loose = true; u.need = per;
      u.wet = () => { const w = u.sim.scene.near(u.b, 5); return w?.id === 'water' && !u.sim.dry.has(key(w.x, w.y, w.z)); };
      let t = 0, worn = 0;
      u.work = () => {
        u.on = false;
        if (u.e.n < per || rod.empty || !u.wet()) return;
        u.spend(per); u.on = true;
        if (++t < wait) return;
        t = 0;
        const k = u.sim.dice() * 100;
        u.lay(b, CATCH.find(([, n]) => k < n)[0], 1);
        if (++worn >= 64) { worn = 0; rod.take(0, 1); u.ate('fishing_rod', 1); }
      };
    },
    chunk_loader(u, c) { idler(u, round(c.energy_per_chunk * ((u.b.size || 0) * 2 + 1) ** 2 / u.lv.efficiency)); },
    block_breaker(u, c) { u.inv.out = new Slots(9); u.items = [[u.inv.out, 'out']]; idler(u, u.use(c.energy_per_tick)); },
    block_placer(u) { u.inv.in = new Slots(9); u.items = [[u.inv.in, 'in']]; u.loose = true; u.need = 0; },
    electric_brewing_stand(u, c) {
      u.tank.water = new Tank(round(c.fluid_capacity * u.lv.fluid), ['water']); u.fluids = [[u.tank.water, 'in']];
      u.inv.in = new Slots(27); u.inv.out = new Slots(3); u.items = inOut(u.inv.in, u.inv.out);
      idler(u, u.use(c.energy_per_tick));
    },
    charger(u) { u.inv.in = new Slots(1, { one: true, ok: (id) => id.endsWith('jetpack') }); u.items = [[u.inv.in, 'buf']]; u.loose = true; u.need = 0; },
    wireless_charger(u) { u.loose = true; u.need = 0; },
    sprinkler(u, c) { u.tank.water = new Tank(round(c.water_capacity * u.lv.fluid), ['water']); u.fluids = [[u.tank.water, 'buf']]; },
    storage_unit(u) { u.inv.all = new Heap(); u.items = [[u.inv.all, 'buf']]; },
    vacuum_chest(u) { u.inv.all = new Slots(9); u.items = [[u.inv.all, 'out']]; },
    trash_can(u) { u.items = [[u.inv.all = new Bin(), 'in']]; u.fluids = [[u.tank.any = drain(), 'in']]; },
    fluid_storage_unit(u) { u.fluids = [[u.tank.any = new Tank(Number.MAX_SAFE_INTEGER), 'buf']]; },
    cauldron(u) { u.fluids = [[u.tank.any = new Tank(1000), 'buf']]; },
    chest(u) { u.items = [[u.inv.all = new Slots(27), 'buf']]; },
    barrel(u) { u.items = [[u.inv.all = new Slots(27), 'buf']]; },
  };
  for (const t of ['basic', 'advanced', 'elite', 'ultimate']) {
    KIND[t + '_power_cell'] = () => {};
    KIND[t + '_fluid_tank'] = (u, c) => { u.fluids = [[u.tank.any = new Tank(c.capacity), 'buf']]; };
  }

  const sign = (b) => JSON.stringify([b.id, b.x, b.y, b.z, b.mode, b.up, b.size]);
  const FRESH = new Set(['solar_panel', 'wind_turbine']);

  class Unit {
    constructor(sim, b) {
      const c = R.cfg[b.id] || {}, up = (k) => R.levels[k][b.up?.[k] || 0], cap = c.capacity ?? c.energy_capacity ?? c.max_energy;
      Object.assign(this, { b, sim, inv: {}, tank: {}, items: null, fluids: null, need: 0, make: 0, on: false, part: 0, made: {}, eaten: {}, plus: 0, minus: 0 });
      this.lv = { speed: up('speed'), efficiency: up('efficiency'), energy: up('energy'), fluid: up('fluid') };
      this.e = Industry.data.machines[b.id].e ? { n: 0, cap: round(cap * this.lv.energy) } : null;
      KIND[b.id](this, c, sim);
      this.whole = this.items && (this.items.length > 1 ? new Joint(this.items) : this.items[0][0]);
      for (const [k, list] of Object.entries(b.put || {})) if (this.inv[k]) for (const [id, n] of list) this.inv[k].put(id, n);
      for (const [k, [kind, n]] of Object.entries(b.fill ? { [Object.keys(this.tank)[0]]: [b.liquid || 'water', Math.round(b.fill * (this.tank[Object.keys(this.tank)[0]]?.cap || 0))] } : {})) this.tank[k]?.put(kind, n);
      for (const [k, [kind, n]] of Object.entries(b.pour || {})) this.tank[k]?.put(kind, n);
      if (b.charge && this.e) this.e.n = Math.min(this.e.cap, b.charge);
    }
    inherit(w) {
      if (this.e && w.e) this.e.n = Math.min(this.e.cap, w.e.n);
      for (const k in this.inv) { const q = this.inv[k], p = w.inv[k]; if (!p?.s) continue; q.s = q instanceof Slots ? q.s.map((_, i) => p.s[i] || null) : q.s; if (q instanceof Heap) { q.id = p.id; q.n = p.n; } }
      for (const k in this.tank) { const q = this.tank[k], p = w.tank[k]; if (q instanceof Tank && p instanceof Tank) { q.n = Math.min(q.cap, p.n); q.kind = q.n ? p.kind : null; } }
      this.made = w.made; this.eaten = w.eaten;
    }
    use(v) { return round(v * this.lv.speed / this.lv.efficiency); }
    gain(n) { const k = Math.min(n, this.e.cap - this.e.n); this.e.n += k; this.sim.made += k; this.lost = n - k; }
    spend(n) { const k = Math.min(n, this.e.n); this.e.n -= k; this.sim.spent += k; }
    lay(q, id, n) { const k = q.put(id, n, true); if (k) { this.sim.spilt.set(id, (this.sim.spilt.get(id) || 0) + k); this.spill = this.sim.tick; } this.did(id, n); }
    did(id, n) { this.made[id] = (this.made[id] || 0) + n; this.sim.moves.push({ at: this, id, n }); }
    ate(id, n) { this.eaten[id] = (this.eaten[id] || 0) + n; }
    vat(d) { return this.fluids?.[this.b.vat?.[d] || 0]?.[0]; }
  }

  function evenly(energy, list, off, room, move) {
    let rest = energy;
    while (rest > 0) {
      const n = list.length - off.size;
      if (!n) break;
      const each = Math.floor(rest / n);
      if (each <= 0) break;
      for (const u of list) { if (off.has(u)) continue; const k = Math.min(each, room(u)); move(u, k); rest -= k; if (room(u) <= 0) off.add(u); }
    }
    for (const u of list) { if (rest <= 0) break; if (off.has(u)) continue; const k = Math.min(rest, room(u)); move(u, k); rest -= k; }
    return energy - rest;
  }

  class Energy {
    constructor(net) {
      const kind = (faces, u) => { const m = faces.map((d) => u.port[d].e); return [m.some(gives), m.some(takes)]; };
      Object.assign(this, { net, from: [], to: [], hold: [], flow: 0 });
      for (const [u, faces] of net.ends) { const [g, t] = kind(faces, u); (g && t ? this.hold : g ? this.from : this.to).push(u); }
    }
    tick() {
      const { from, to, hold, net } = this, give = (u, k) => { u.e.n += k; u.plus += k; }, take = (u, k) => { u.e.n -= k; u.minus += k; }, room = (u) => u.e.cap - u.e.n, has = (u) => u.e.n, sum = (l) => l.reduce((s, u) => s + u.e.n, 0);
      let left = net.rate;
      const off = new Set(), fed = new Set(), pass = (a, b, offA, offB) => {
        if (left <= 0 || !a.length || !b.length) return;
        const k = evenly(Math.min(left, sum(a)), b, offB, room, give);
        evenly(k, a, offA, has, take);
        left -= k;
      };
      pass(from, to, off, fed);
      pass(hold, to, new Set(), fed);
      pass(from, hold, off, new Set());
      if (hold.length > 1 && left > 0) this.level(left, hold, give, take);
      this.flow = net.rate === Infinity ? 0 : net.rate - left;
    }
    level(left, hold, give, take) {
      const goal = hold.reduce((s, u) => s + u.e.n, 0) / hold.reduce((s, u) => s + u.e.cap, 0), f = (u) => u.e.n / u.e.cap, list = hold.slice();
      while (left > 0 && list.length > 1) {
        list.sort((a, b) => f(a) - f(b));
        const lo = list[0], hi = list[list.length - 1];
        if (f(hi) <= f(lo)) break;
        const can = Math.trunc((f(hi) - goal) * hi.e.cap), want = Math.trunc((goal - f(lo)) * lo.e.cap);
        if (can <= 0 || want <= 0) { if (can <= 0) list.pop(); if (want <= 0) list.shift(); continue; }
        const k = Math.min(left, can, want);
        take(hi, k); give(lo, k); left -= k;
      }
    }
  }

  class Fluid {
    constructor(net) {
      this.net = net; this.flow = 0;
      const seen = new Map();
      for (const [u, faces] of net.ends) for (const d of faces) {
        const t = u.vat(d), m = u.port[d].f, w = seen.get(t);
        seen.set(t, w && w !== m ? 'buf' : m);
      }
      this.all = [...seen.keys()];
      const of = (k) => [...seen].filter(([, m]) => m === k).map(([t]) => t);
      this.to = of('in'); this.from = of('out'); this.hold = of('buf');
      this.runs = this.from.length ? this.to.length + this.hold.length > 0 : this.to.length > 0 && this.hold.length > 0;
    }
    get kind() {
      const kinds = new Set(this.all.filter((t) => !t.empty).map((t) => t.kind));
      if (kinds.size !== 1) return null;
      const [k] = kinds;
      return this.all.every((t) => t.only.includes(k)) ? k : null;
    }
    tick() {
      this.flow = 0;
      if (!this.runs) return;
      const kind = this.kind;
      if (!kind) return;
      let left = this.net.rate;
      let to = this.to.filter((t) => !t.full), from = this.from.filter((t) => !t.empty);
      const pass = () => {
        const all = Math.min(left, from.reduce((s, t) => s + t.n, 0), to.reduce((s, t) => s + t.cap - t.n, 0));
        if (!all || all === Infinity) return;
        let rest = all;
        while (rest && to.length) { const cut = Math.floor(rest / to.length); if (!cut) { for (const t of to) rest -= t.put(kind, rest); break; } to = to.filter((t) => { rest -= t.put(kind, cut); return !t.full; }); }
        let due = all - rest;
        left -= due; this.flow += due;
        while (due && from.length) { const cut = Math.floor(due / from.length); if (!cut) { for (const t of from) due -= t.take(due); break; } from = from.filter((t) => { const k = t.take(cut); due -= k; return k > 0; }); }
      };
      pass();
      if (left && !to.length !== !from.length) { if (!to.length) to = this.hold.filter((t) => !t.full); else from = this.hold.filter((t) => !t.empty); pass(); }
    }
  }

  class Goods {
    constructor(net) {
      this.net = net; this.flow = 0; this.i = 0;
      this.to = []; this.from = [];
      for (const [u, faces] of net.ends) for (const d of faces) {
        const m = u.port[d].i, q = { u, d, box: u.whole };
        if (takes(m)) this.to.push(q);
        if (gives(m)) this.from.push(q);
      }
      this.next = this.to.map(() => 0);
      this.bad = this.to.map((t) => new Set(this.from.filter((f) => f.box === t.box || f.box.parts.some((p) => t.box.parts.includes(p)))));
    }
    tick(shots, moves) {
      const { to, from } = this;
      let left = this.net.rate;
      this.flow = 0;
      if (!to.length || !from.length) return;
      const log = (f, t, id, n) => { this.flow += n; moves.push({ net: this.net, from: f.u, to: t.u, id, n }); };
      if (to.length === 1 && from.length === 1) {
        const t = to[0], f = from[0];
        if (this.bad[0].has(f) || t.box.full || f.box.empty) return;
        shots.get(f.box).forEach((c, i) => {
          if (left <= 0 || !c || !c.n) return;
          const want = Math.min(c.n, left);
          if (!f.box.can(i, want)) return;
          const k = want - t.box.put(c.id, want);
          if (k > 0) { f.box.take(i, k); c.n -= k; left -= k; log(f, t, c.id, k); }
        });
        return;
      }
      const done = new Set(to.keys().filter((i) => to[i].box.full)), dry = this.bad.map((s) => new Set(s));
      while (left > 0 && done.size < to.length) {
        this.i = (this.i + 1) % to.length;
        if (done.has(this.i)) continue;
        const t = to[this.i], out = dry[this.i];
        let fed = false;
        while (!fed && out.size < from.length) {
          const j = this.next[this.i] = (this.next[this.i] + 1) % from.length, f = from[j];
          if (out.has(f)) continue;
          const shot = shots.get(f.box);
          let gave = false;
          for (let i = 0; i < shot.length && !gave; i++) {
            const c = shot[i];
            if (!c || !c.n || !f.box.can(i, 1) || t.box.put(c.id, 1)) continue;
            f.box.take(i, 1); c.n--; left--; gave = fed = true;
            log(f, t, c.id, 1);
          }
          if (!gave) out.add(f);
        }
        if (!fed) done.add(this.i);
      }
    }
  }

  const RUN = { e: Energy, f: Fluid, i: Goods }, RATE = { e: 'e_rate', f: 'f_rate', i: 'i_rate' };

  class Sim {
    constructor(scene, rules, o = {}) {
      R = rules;
      const was = o.from, same = new Map(was?.units.map((u) => [u.sign, u])), spot = new Map(was?.units.map((u) => [u.b.id + key(u.b.x, u.b.y, u.b.z), u]));
      Object.assign(this, { scene, tick: 0, time: o.time ?? 6500, still: o.still ?? false, ground: o.ground ?? 64, dry: new Set(), spilt: new Map(), moves: [], made: 0, spent: 0, r: 9, crops: new Map(), cut: new Set(), mobs: [] });
      if (was) Object.assign(this, { tick: was.tick, time: was.time, dry: was.dry, spilt: was.spilt, r: was.r, mobs: was.mobs, made: was.made, spent: was.spent });
      this.units = scene.list.filter((b) => KIND[b.id]).map((b) => {
        const s = sign(b), old = same.get(s);
        if (old && !FRESH.has(b.id)) return Object.assign(old, { sim: this, b });
        const u = new Unit(this, b), before = spot.get(b.id + key(b.x, b.y, b.z));
        u.sign = s;
        if (before) u.inherit(before);
        return u;
      });
      this.of = new Map(this.units.map((u) => [u.b, u]));
      for (const u of this.units) u.port = DIR.map((_, d) => { const { e, f, i } = scene.port(u.b, d) || {}; return { e: u.e && e, f: u.fluids && f, i: u.items && i }; });
      this.field(was);
      this.nets = [];
      for (const r of ['e', 'f', 'i']) this.wire(r);
      this.group();
    }

    dice() {
      this.r = this.r + 0x6D2B79F5 | 0;
      let t = Math.imul(this.r ^ this.r >>> 15, 1 | this.r);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }

    field(was) {
      const { scene } = this, stands = new Map();
      this.beds = [];
      for (const b of scene.list) {
        if (b.id === 'farmland' || b.id === 'soil') this.beds.push({ x: b.x, y: b.y + 1, z: b.z, k: key(b.x, b.y + 1, b.z) });
        else if (b.id.startsWith('wheat/')) stands.set(key(b.x, b.y, b.z), b);
      }
      this.beds.sort((a, b) => a.x - b.x || a.z - b.z);
      const soil = new Set(this.beds.map((d) => d.k));
      if (was) this.cut = was.cut;
      for (const [k, p] of was?.crops || []) if (p.own ? stands.has(k) : soil.has(k) && !scene.at(p.x, p.y, p.z)) this.crops.set(k, p);
      for (const [k, b] of stands) if (!this.crops.has(k) && !this.cut.has(k)) this.sow({ x: b.x, y: b.y, z: b.z, k }, +b.id.slice(6), true);
      this.cut = new Set(stands.keys());
      this.water = this.units.filter((u) => u.b.id === 'sprinkler').map((u) => [u, area(u.b, R.cfg.sprinkler)]);
    }
    sow(d, age = 0, own = false) { const p = { x: d.x, y: d.y, z: d.z, k: d.k, age, own }; this.crops.set(d.k, p); this.ripen(p); }
    ripen(p) {
      p.due = Infinity;
      if (p.age >= RIPE) return;
      const { scene } = this, soil = (x, z) => { const b = scene.at(x, p.y - 1, z); return b && (b.id === 'farmland' || b.id === 'soil') ? b : null; };
      if (!soil(p.x, p.z)) return;
      const wet = (b) => scene.list.some((w) => w.id === 'water' && Math.abs(w.x - b.x) < 5 && Math.abs(w.z - b.z) < 5 && (w.y === b.y || w.y === b.y + 1)) || this.water?.some(([u, zone]) => u.tank.water.n > 0 && inside(zone, b));
      let f = 1;
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const b = soil(p.x + i, p.z + j); if (b) f += (wet(b) ? 3 : 1) / (i || j ? 4 : 1); }
      const like = (i, j) => this.crops.has(key(p.x + i, p.y, p.z + j)), row = like(1, 0) || like(-1, 0), rank = like(0, 1) || like(0, -1);
      if ((row && rank) || like(1, 1) || like(1, -1) || like(-1, 1) || like(-1, -1)) f /= 2;
      const odds = 3 / 4096 / (Math.floor(25 / f) + 1);
      p.due = this.tick + Math.ceil(Math.log(1 - this.dice()) / Math.log(1 - odds));
    }
    litter(at, id, n) {
      for (const u of this.units) if (u.b.id === 'vacuum_chest' && n > 0 && inside(area(u.b, R.cfg.vacuum_chest), at)) n = u.inv.all.put(id, n);
      if (n > 0) this.spilt.set(id, (this.spilt.get(id) || 0) + n);
    }

    wire(r) {
      const { scene } = this, cables = Industry.data.machines, seen = new Set();
      const add = (net) => { if (net.ends.size) { net.run = new RUN[r](net); this.nets.push(net); } };
      for (const b of scene.list) {
        if (!cables[b.id]?.cable || seen.has(b)) continue;
        const net = { r, cables: [], ends: new Map(), rate: cables[b.id][RATE[r]] }, todo = [b];
        seen.add(b);
        while (todo.length) {
          const c = todo.pop();
          net.cables.push(c);
          scene.links(c).forEach((on, d) => {
            const n = on && scene.near(c, d);
            if (!n) return;
            if (cables[n.id].cable) { if (!seen.has(n)) { seen.add(n); todo.push(n); } return; }
            const u = this.of.get(n);
            if (u?.port[BACK[d]][r]) net.ends.set(u, [...(net.ends.get(u) || []), BACK[d]]);
          });
        }
        add(net);
      }
      const lazy = (u, m) => m === 'buf' && (u.b.id === 'storage_unit' || u.b.id === 'vacuum_chest');
      for (const u of this.units) for (const d of [1, 2, 4]) {
        const v = this.of.get(scene.near(u.b, d)), a = u.port[d][r], b = v?.port[BACK[d]][r];
        if (!a || !b || (VANILLA.has(u.b.id) && VANILLA.has(v.b.id)) || (a === b && a !== 'buf') || (lazy(u, a) && lazy(v, b))) continue;
        add({ r, cables: [], ends: new Map([[u, [d]], [v, [BACK[d]]]]), rate: Infinity });
      }
    }

    group() {
      const goods = this.nets.filter((n) => n.r === 'i'), of = new Map(), root = (n) => { while (of.get(n) !== n) n = of.get(n); return n; };
      goods.forEach((n) => of.set(n, n));
      const first = new Map();
      for (const n of goods) for (const u of n.ends.keys()) { if (first.has(u)) of.set(root(n), root(first.get(u))); else first.set(u, n); }
      const all = new Map();
      for (const n of goods) { const k = root(n); all.set(k, [...(all.get(k) || []), n]); }
      this.groups = [...all.values()].map((list) => ({ list, i: 0 }));
    }

    step(n = 1) {
      while (n-- > 0) {
        this.moves.length = 0;
        for (const u of this.units) u.plus = u.minus = 0;
        for (const k of this.nets) if (k.r !== 'i') k.run.tick();
        if (this.tick % SECOND === 0) {
          const memo = new Map(), once = (q, f) => { if (!memo.has(q)) memo.set(q, f()); return memo.get(q); }, shots = new Map();
          for (const g of this.groups) for (const k of g.list) for (const f of k.run.from) if (!shots.has(f.box)) shots.set(f.box, f.box.shot(once));
          for (const g of this.groups) { g.i = (g.i + 1) % g.list.length; for (let i = 0; i < g.list.length; i++) g.list[(g.i + i) % g.list.length].run.tick(shots, this.moves); }
        }
        for (const u of this.units) u.work?.();
        for (const p of this.crops.values()) if (this.tick >= p.due) { p.age++; this.ripen(p); }
        this.tick++;
        if (!this.still) this.time = (this.time + 1) % 24000;
      }
      return this;
    }

    get power() {
      const first = new Map(), of = new Map(), root = (u) => { while (of.get(u) !== u) u = of.get(u); return u; };
      const list = this.units.filter((u) => u.e);
      list.forEach((u) => of.set(u, u));
      for (const n of this.nets) if (n.r === 'e') { const ends = [...n.ends.keys()]; for (const u of ends) of.set(root(u), root(ends[0])); }
      for (const u of list) { const k = root(u); if (!first.has(k)) first.set(k, { units: [], make: 0, mean: 0, need: 0, store: 0, nets: [] }); const g = first.get(k); g.units.push(u); g.make += u.make; g.mean += u.mean ?? u.make; g.need += u.day ?? u.need; if (/_power_cell$/.test(u.b.id)) g.store += u.e.cap; }
      for (const n of this.nets) if (n.r === 'e') first.get(root([...n.ends.keys()][0])).nets.push(n);
      return [...first.values()];
    }
  }

  Industry.Sim = Sim;
  Industry.area = area;
  Industry.sim = { gives, takes, VANILLA, LOOT, FROST, ROCK, KIND };
})();
