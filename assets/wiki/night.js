(() => {
  'use strict';
  const { Industry } = window, root = document.querySelector('[data-night]');
  if (!Industry || !root) return;
  const { mul, place, spin, clamp, still } = Industry, w = JSON.parse(root.dataset.night), scene = root.querySelector('[data-creature]');
  const one = (q) => root.querySelector(q), slots = [...root.querySelectorAll('[data-fuel]')];
  const NIGHT = 550, START = 60, FULL = 150, FAST = 15, WAVE = 45, STILL = 30;
  const top = one('.night-top p'), bar = one('.night-bar'), done = one('.night-bar i'), line = one('.hud-line'), title = one('.night-title');
  const radius = (fuel) => (fuel > 0 ? 4 + 10 * Math.min(fuel, 120) / 120 : 0);
  const many = (n) => (n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 1 : 2);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const s = {};

  const say = (text, kind) => { s.told = kind === 'hot' ? 0 : -1; if (line.textContent !== text) line.textContent = text; line.toggleAttribute('data-hot', kind === 'hot'); line.toggleAttribute('data-bad', kind === 'bad'); };
  function hud() {
    const m = Math.max(1, Math.floor(s.left / 60)), text = fill(w.bar, { n: Math.max(0, Math.ceil(s.fuel)), m: fill(w.minutes[w.minutes.length < 3 ? +(m > 1) : many(m)], { n: m }) });
    if (top.textContent !== text) top.textContent = text;
    done.style.width = Math.round(clamp(s.fuel / FULL, 0, 1) * 182) / 182 * 100 + '%';
    bar.toggleAttribute('data-low', s.fuel < 25);
  }

  scene.addEventListener('ready', () => {
    const { beast, view } = scene.beast, { bones, seat, edge } = beast.data, k = beast.k, at = Object.fromEntries(bones.map(([n], i) => [n, i]));
    const box = one('.beast-view'), heads = ['z0', 'sp', 'z1', 'z2'], reach = edge.map((v) => v * k), bench = seat.map((v) => v * k);
    const under = (i, up) => { for (; i >= 0; i = bones[i][1]) if (i === up) return true; return false; };
    const packs = heads.map((n) => bones.flatMap((_, i) => (under(i, at[n]) ? [i] : [])));
    const owner = bones.map((_, i) => packs.findIndex((p) => p.includes(i)));
    const loose = new Set(bones.flatMap(([n], i) => (n.startsWith('it_') || n === 'spark' ? [i] : []))), fire = new Set(bones.flatMap(([n], i) => (/^fire\d$/.test(n) ? [i] : [])));
    const item = { oak_log: 'it_log', oak_planks: 'it_planks', stick: 'it_stick', coal: 'it_coal', coal_block: 'it_block' };
    let now = 0, last = null, ring = radius(START), dark = 1, sky = '';
    beast.home = null;

    const spots = [[2.5, 0], [.62, 1.6], [1.62, 3.1], [3.05, 4.4]];
    const mobs = spots.map(([a, p]) => ({ a, p, on: false, d: 30, size: 1 }));
    function reset() {
      Object.assign(s, { fuel: START, left: NIGHT, on: false, over: null, wave: 0, used: new Map(), fly: null, since: 0 });
      mobs.forEach((m, n) => Object.assign(m, { on: n < 2, d: radius(START) + 1, size: 1 }));
      ring = radius(START);
      title.hidden = true; one('.night-top').hidden = false;
      say(w.ask);
      hud();
      view.touch();
    }
    function wave() {
      let room = 2;
      for (const m of mobs) if (!m.on && room) { m.on = true; m.d = ring + 8 + room * 1.5; m.size = 1; room--; }
    }
    function finish(how) {
      s.on = false; s.over = how; s.since = now;
      title.hidden = how !== 'dawn'; one('.night-top').hidden = true;
      const list = [...s.used].map(([key, n]) => `${w.names[key].toLowerCase()} ×\u00a0${n}`).join(', ');
      if (how === 'out') say(w.out, 'bad'); else say(fill(w.used, { list }));
      hud();
    }
    function pass(seconds) {
      const was = s.fuel;
      s.fuel -= seconds; s.left -= seconds; s.wave += seconds;
      if (s.wave >= WAVE) { s.wave -= WAVE; wave(); }
      if (s.left <= 0) { s.left = 0; s.fuel = Math.max(1, s.fuel); return finish('dawn'); }
      if (s.fuel <= 0) { s.fuel = 0; return finish('out'); }
      if (s.told >= 0 && (s.told += seconds) > 3 * FAST) say('');
      if (was > 20 && s.fuel <= 20) say(w.low, 'bad');
      hud();
    }
    function feed(key, gives) {
      if (s.over) return;
      if (s.fuel >= FULL - 2) { say(w.full, 'hot'); return; }
      s.fuel = Math.min(FULL, s.fuel + gives);
      s.used.set(key, (s.used.get(key) || 0) + 1);
      say(fill(w.fed, { n: Math.round(s.fuel) }), 'hot');
      if (still.matches) { pass(STILL); ring = radius(s.fuel); mobs.forEach((m) => { m.d = s.over ? 2.2 : ring + 1; }); } else {
        s.on = true;
        s.fly = { key, from: now + .2 };
        beast.play('feed');
      }
      hud();
      view.touch();
    }

    const before = view.o.before;
    view.o.before = (v, tick) => {
      now = tick / 20;
      const dt = last === null ? 0 : clamp(now - last, 0, .1);
      last = now;
      if (s.on) pass(dt * FAST);
      ring += (radius(s.fuel) - ring) * (1 - Math.exp(-dt * 5));
      if (s.over === 'out') ring = Math.max(0, ring - dt * 9);
      dark += ((s.over === 'dawn' ? 0 : 1) - dark) * (still.matches ? 1 : 1 - Math.exp(-dt * 1.8));
      const half = Math.min(.78 * (Math.max(ring, 3.4) + 1.7), box.clientWidth < 480 ? 6.4 : 10.4) / k;
      beast.data.frames = { all: [[[-half, 0, -half * .9], [half, 26, half * .95]]] };
      before(v, tick);
      for (const [n, m] of mobs.entries()) {
        if (!m.on) continue;
        if (s.over === 'dawn') m.size = Math.max(0, m.size - dt * 2);
        const a = m.a + .22 * Math.sin(now * .5 + m.p), want = s.over === 'out' ? 1.5 + .5 * n : ring + .9 + .35 * Math.sin(now * .9 + m.p), step = want - m.d;
        if (!still.matches) m.d += step < 0 ? Math.max(step, -dt * 3.4) : step * (1 - Math.exp(-dt * 7));
        const near = s.over === 'out' ? clamp(1 - (m.d - 1.5) / 6, 0, 1) : 0, cx = bench[0] * near, cz = bench[1] * near, x = cx + Math.cos(a) * m.d, z = cz + Math.sin(a) * m.d;
        const go = mul(place(x, 0, z, spin('y', Math.atan2(x - cx, z - cz))), new Float32Array([m.size, 0, 0, 0, 0, m.size, 0, 0, 0, 0, m.size, 0, 0, 0, 0, 1]));
        for (const i of packs[n]) beast.world[i].at = mul(go, beast.world[i].at);
        m.out = Math.abs(x) > reach[0] - .4 || z > reach[2] - .4 || z < reach[1] + .4;
      }
      view.o.night = dark;
      view.o.fire = [0, .8, 0, ring * (still.matches ? 1 : 1 + .025 * Math.sin(now * 11) + .02 * Math.sin(now * 17.3))];
      const c = [[13, 17, 32], [143, 184, 222]].reduce((p, q) => p.map((x, i) => Math.round(x * dark + q[i] * (1 - dark)))), next = `rgb(${c.join()})`;
      if (next !== sky) { sky = next; box.style.backgroundColor = next; }
    };

    function draw() {
      const out = [], high = clamp(.5 + s.fuel / 170, 0, 1.4);
      beast.parts.forEach((m, i) => {
        if (!m || loose.has(i) || !beast.world[i].seen || (owner[i] >= 0 && (!mobs[owner[i]].on || mobs[owner[i]].out || mobs[owner[i]].size < .05))) return;
        if (fire.has(i)) { if (s.fuel > 0) out.push({ m, at: mul(new Float32Array([high * .5 + .5, 0, 0, 0, 0, high, 0, 0, 0, 0, high * .5 + .5, 0, 0, 0, 0, 1]), beast.world[i].at), dye: [1, 1, 1, 1], bright: true }); return; }
        out.push({ m, at: beast.world[i].at });
      });
      if (ring > .5 && dark > .3) {
        const n = Math.max(20, Math.floor(ring * 5)), m = beast.parts[at.spark];
        for (let i = 0; i < n; i++) {
          const a = Math.PI * 2 * i / n, x = Math.cos(a) * ring, z = Math.sin(a) * ring, q = still.matches ? .8 : .7 + .16 * Math.sin(now * 6 + i * 2.4);
          if (Math.abs(x) > reach[0] - .2 || z > reach[2] - .2 || z < reach[1] + .2) continue;
          out.push({ m, at: place(x, .05, z, new Float32Array([q, 0, 0, 0, 0, q, 0, 0, 0, 0, q, 0, 0, 0, 0, 1])), dye: [1, 1, 1, 1], bright: true });
        }
      }
      if (s.fly) {
        const u = (now - s.fly.from) / .42;
        if (u >= 1) s.fly = null;
        else if (u > 0) out.push({ m: beast.parts[at[item[s.fly.key]]], at: place(bench[0] * .72 * (1 - u), .85 * (1 - u) + .35 * u + Math.sin(Math.PI * u) * .9, bench[1] * .72 * (1 - u), mul(spin('z', u * 7), spin('y', u * 5))) });
      }
      return out;
    }
    Object.defineProperty(beast, 'items', { get: draw });

    slots.forEach((b) => {
      b.addEventListener('click', () => feed(b.dataset.fuel, +b.dataset.gives));
      for (const type of ['pointerenter', 'focus']) b.addEventListener(type, () => { if (!s.on && !s.over) say(b.getAttribute('aria-label')); });
      for (const type of ['pointerleave', 'blur']) b.addEventListener(type, () => { if (!s.on && !s.over) say(w.ask); });
    });
    one('.night-again').addEventListener('click', reset);
    view.o.tap = () => {};
    for (const n of root.querySelectorAll('[data-live]')) n.hidden = false;
    root.night = { s, mobs, feed, reset, pass, view };
    reset();
  });
})();
