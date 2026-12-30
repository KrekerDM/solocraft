(() => {
  'use strict';
  const own = document.currentScript.src, root = document.querySelector('[data-dig]'), store = document.getElementById('dig');
  if (!root || !store) return;
  const file = (f) => { const u = new URL('rock/' + f, own); u.search = new URL(own).search; return u.href; };
  const d = JSON.parse(store.textContent), w = d.say, lang = document.documentElement.lang || 'ru', rules = new Intl.PluralRules(lang);
  const one = (q, n = root) => n.querySelector(q), all = (q, n = root) => [...n.querySelectorAll(q)];
  const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const num = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString(lang), show = (v) => num(v >= 9.95 ? Math.round(v) : Math.round(v * 10) / 10);
  const count = (n, list) => { const f = list.split('|'); return `${num(n)}\u00a0${f[{ one: 0, few: 1, many: 2 }[rules.select(n)] ?? f.length - 1]}`; };
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const W = 128, H = 160, T = 16, CELL = 32, AIR = 0, WATER = 1, LAVA = 2;
  const K = Object.fromEntries(d.kinds.map((k, i) => [k, i])), OPEN = (k) => k <= LAVA, TREE = (k) => k === K.leaves || k === K.log;
  const ORE = d.kinds.map((k) => k.replace(/^deep_/, ''));
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), TINT = d.colours.map((c) => rgb('#' + c));
  const COLOUR = Object.fromEntries(Object.values(d.yields).flatMap((y) => y.ores.map((o) => [o.id, rgb(o.colour)])));
  const SKY = [120, 167, 255], PATH = [255, 246, 226];

  const code = (s, i) => { const c = s.charCodeAt(i); return c > 92 ? c - 36 : c - 35; };
  const grid = (s) => { const g = new Uint8Array(W * H); for (let i = 0, at = 0; i < s.length; i += 2) { const n = code(s, i + 1) + 1; g.fill(code(s, i), at, at + n); at += n; } return g; };
  const read = (raw, dim) => {
    const cut = grid(raw.cut), back = grid(raw.back), top = new Int16Array(W).fill(H);
    if (dim !== 'the_nether') for (let x = 0; x < W; x++) { let y = H - 1; while (y > 0 && (OPEN(cut[y * W + x]) || TREE(cut[y * W + x]))) y--; top[x] = y; }
    if (dim !== 'the_nether') {
      const held = new Uint8Array(W * H), q = [];
      for (let x = 0; x < W; x++) { const i = (top[x] + 1) * W + x; if (TREE(cut[i])) { held[i] = 1; q.push(i); } }
      for (let k = 0; k < q.length; k++) for (const by of [1, -1, W, -W]) { const j = q[k] + by; if (j >= 0 && j < W * H && !held[j] && TREE(cut[j])) { held[j] = 1; q.push(j); } }
      for (let i = 0; i < W * H; i++) if (TREE(cut[i]) && !held[i] && Math.floor(i / W) > top[i % W]) cut[i] = AIR;
    }
    const veins = raw.veins.map(([ore, size, cells]) => {
      const spots = [];
      for (let i = 0; i < cells.length; i += 3) { const n = (code(cells, i) * 91 + code(cells, i + 1)) * 91 + code(cells, i + 2); spots.push([Math.floor(n / H / 5), n % H, Math.floor(n / H) % 5]); }
      return { ore, size, spots };
    });
    const solid = (y) => { let n = 0; for (let x = 0; x < W; x++) if (!OPEN(cut[y * W + x])) n++; return n; };
    let high = H - 6;
    while (high > 12 && solid(high) < W * .55) high--;
    return { low: raw.low, cut, back, top, veins, min: raw.low === 64 ? 1 : 5, max: high };
  };

  const places = new Map(), sheet = new Image(), miner = new Image();
  const load = (name) => { if (!places.has(name)) places.set(name, fetch(file(name + '.json')).then((r) => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); })); return places.get(name); };
  const picture = (img, name) => new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = file(name); });

  const cutBox = one('.dig-cut'), nearBox = one('.dig-near'), line = one('.dig-line'), map = one('[data-cut]'), near = one('[data-near]'), say = one('.dig-say'), bagBox = one('.dig-bag'), go = one('[data-go]');
  const mapInk = map.getContext('2d'), ink = near.getContext('2d'), pixels = mapInk.createImageData(W, H);
  const st = { set: 'plain', n: 1, tool: 'pick', want: -53, bag: {}, way: 0, work: null, run: false, done: false };
  const at = {}, tall = () => (st.tool === 'hammer' ? 3 : 2), dim = () => d.yields[d.sets[st.set].dim];
  let p = null, cells = [], lum = new Uint8Array(W * H), dirty = true, painted = true, torches = [], bits = [], tags = [], flash = [];
  const man = { x: 0, y: 0, swing: 0, aim: 0, step: 0, hit: null };

  const shine = () => {
    lum.fill(0);
    const q = [], put = (i, v) => { if (v > lum[i]) { lum[i] = v; q.push(i); } };
    for (let i = 0; i < W * H; i++) { if (p.cut[i] === LAVA || (p.cut[i] === AIR && p.back[i] === LAVA)) put(i, 15); else if (Math.floor(i / W) > p.top[i % W]) put(i, 15); }
    torches.forEach(([x, y]) => put(y * W + x, 14));
    const mx = Math.max(0, Math.min(W - 1, Math.round(man.x)));
    put((man.y + 1) * W + mx, 12);
    for (let k = 0; k < q.length; k++) {
      const i = q[k], v = lum[i] - 1, x = i % W;
      if (v < 1) continue;
      if (x && OPEN(p.cut[i - 1])) put(i - 1, v);
      if (x < W - 1 && OPEN(p.cut[i + 1])) put(i + 1, v);
      if (i >= W && OPEN(p.cut[i - W])) put(i - W, v);
      if (i < W * (H - 1) && OPEN(p.cut[i + W])) put(i + W, v);
    }
    dirty = false;
  };
  const bright = (l) => .22 + .78 * (l / 15) ** 1.1;

  const paint = () => {
    const nether = d.sets[st.set].dim === 'the_nether';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, k = p.cut[i], b = p.back[i], o = ((H - 1 - y) * W + x) * 4;
      let c = TINT[k], v = 1;
      if (p.path[i]) c = PATH;
      else if (k === LAVA) c = [255, 122, 26];
      else if (k === WATER) c = [63, 111, 216];
      else if (k === AIR) { if (y > p.top[x]) c = SKY; else { c = b === AIR ? (nether ? [52, 14, 14] : [14, 15, 18]) : b === LAVA ? [255, 122, 26] : TINT[b]; v = b === AIR || b === LAVA ? 1 : .4; } }
      else if (COLOUR[ORE[k]]) c = COLOUR[ORE[k]];
      pixels.data[o] = c[0] * v; pixels.data[o + 1] = c[1] * v; pixels.data[o + 2] = c[2] * v; pixels.data[o + 3] = 255;
    }
    const mx = Math.round(man.x);
    for (let y = man.y; y < man.y + 2; y++) for (let x = mx - 1; x < mx + 1; x++) if (x >= 0 && x < W) { const o = ((H - 1 - y) * W + x) * 4; [pixels.data[o], pixels.data[o + 1], pixels.data[o + 2]] = [255, 255, 255]; }
    mapInk.putImageData(pixels, 0, 0);
    const wide = cutBox.clientWidth / 2, shift = Math.max(0, Math.min(W - wide, mx - wide / 2));
    cutBox.style.setProperty('--shift', `${-Math.round(shift) * 2}px`);
    painted = true;
  };

  const tile = (g, i, x, y, s) => g.drawImage(sheet, (i % d.cols) * T, Math.floor(i / d.cols) * T, T, T, x, y, s, s);
  const shade = (g, b, x, y, s) => { if (b < .995) { g.fillStyle = `rgba(4,5,8,${(1 - b).toFixed(3)})`; g.fillRect(x, y, s, s); } };

  const draw = (now) => {
    const ratio = Math.min(2, window.devicePixelRatio || 1), s = Math.round(CELL * ratio), cw = near.width, ch = near.height;
    const vw = cw / s, vh = ch / s, frame = still.matches ? 0 : Math.floor(now / 140) % d.frames;
    if (dirty) shine();
    const cx = Math.max(0, Math.min(W - vw, man.x + 1.3 - vw / 2)), cy = Math.max(0, Math.min(H - vh, man.y + 1.4 - vh / 2));
    const ox = Math.round(cx * s), oy = Math.round(cy * s), X = (x) => Math.round(x * s) - ox, Y = (y) => ch - (Math.round((y + 1) * s) - oy);
    ink.imageSmoothingEnabled = false;
    const nether = d.sets[st.set].dim === 'the_nether';
    for (let y = Math.max(0, Math.floor(cy)); y <= Math.min(H - 1, Math.floor(cy + vh)); y++) for (let x = Math.max(0, Math.floor(cx)); x <= Math.min(W - 1, Math.floor(cx + vw)); x++) {
      const i = y * W + x, k = p.cut[i], b = p.back[i], l = lum[i], px = X(x), py = Y(y);
      if (OPEN(k)) {
        if (y > p.top[x]) { ink.fillStyle = 'rgb(120,167,255)'; ink.fillRect(px, py, s, s); continue; }
        if (k !== LAVA) {
          const far = b === AIR || p.deep[i], wall = b > LAVA ? b : nether ? K.netherrack : y + p.low < 0 ? K.deepslate : K.stone;
          tile(ink, b === LAVA ? d.lava + frame : wall, px, py, s);
          if (b !== LAVA) shade(ink, bright(l) * (far ? .32 : .6), px, py, s);
          ink.fillStyle = 'rgba(0,0,0,.34)';
          const e = Math.max(2, Math.round(s / 10));
          if (y < H - 1 && !OPEN(p.cut[i + W])) ink.fillRect(px, py, s, e);
          if (y && !OPEN(p.cut[i - W])) ink.fillRect(px, py + s - e, s, e);
          if (x && !OPEN(p.cut[i - 1])) ink.fillRect(px, py, e, s);
          if (x < W - 1 && !OPEN(p.cut[i + 1])) ink.fillRect(px + s - e, py, e, s);
        }
        if (k === WATER) { ink.globalAlpha = .72; tile(ink, d.water + frame % d.frames, px, py, s); ink.globalAlpha = 1; }
        if (k === LAVA) tile(ink, d.lava + frame, px, py, s);
      } else {
        const by = Math.max(x ? lum[i - 1] : 0, x < W - 1 ? lum[i + 1] : 0, y ? lum[i - W] : 0, y < H - 1 ? lum[i + W] : 0);
        if (k === K.leaves) { ink.fillStyle = y > p.top[x] ? 'rgb(120,167,255)' : '#0c0d10'; ink.fillRect(px, py, s, s); }
        tile(ink, k, px, py, s);
        shade(ink, Math.max(COLOUR[ORE[k]] ? .9 : .62, by > 1 ? bright(by - 1) : 0), px, py, s);
      }
    }
    torches.forEach(([x, y]) => { const part = d.miner[8]; ink.drawImage(miner, part[0], 0, part[1], part[2], X(x), Y(y) - s * .1, s, s); });
    flash.forEach((f) => { ink.globalAlpha = Math.min(1, f.left * 3); tile(ink, f.kind, X(f.x), Y(f.y), s); ink.strokeStyle = '#fff'; ink.lineWidth = Math.max(1, ratio); ink.strokeRect(X(f.x) + .5, Y(f.y) + .5, s - 1, s - 1); ink.globalAlpha = 1; });
    if (man.hit && man.hit.stage > 0) tile(ink, d.crack + Math.min(d.cracks - 1, Math.floor(man.hit.stage * d.cracks)), X(man.hit.x), Y(man.hit.y), s);
    if (man.hit && man.hit.wide && man.hit.stage > 0) for (const v of [-1, 1]) tile(ink, d.crack + Math.min(d.cracks - 1, Math.floor(man.hit.stage * d.cracks)), X(man.hit.x), Y(man.hit.y + v), s);
    figure(X, Y, s);
    bits.forEach((b) => { ink.fillStyle = b.fill; const z = Math.max(2, Math.round(s * .1)); ink.fillRect(X(b.x), Y(b.y) + s - z, z, z); });
    ink.textAlign = 'center'; ink.textBaseline = 'middle';
    tags.forEach((t) => {
      const x = X(t.x) + s / 2, y = Y(t.y) + s / 2 - (1 - t.left / t.life) * s * .9;
      ink.globalAlpha = Math.min(1, t.left * 3); ink.font = `400 ${Math.round(24 * ratio)}px "Solo Pixel", monospace`;
      ink.fillStyle = '#1b1513'; ink.fillText(t.text, x + 2 * ratio, y + 2 * ratio); ink.fillStyle = '#ffe9a8'; ink.fillText(t.text, x, y); ink.globalAlpha = 1;
    });
  };

  const figure = (X, Y, s) => {
    const u = s * .9 / 16, fx = X(man.x) + s / 2, fy = Y(man.y) + s, swing = man.swing, walk = Math.sin(man.step * Math.PI * 2) * .55;
    const l = Math.max(.42, bright(lum[(man.y + 1) * W + Math.max(0, Math.min(W - 1, Math.round(man.x)))]));
    const part = (n, px, py, turn, gx, gy, k = 1) => {
      const [sx, sw, sh] = d.miner[n], z = u / d.unit * k;
      ink.save(); ink.translate(fx + px * u, fy - py * u); ink.rotate(turn); ink.drawImage(miner, sx, 0, sw, sh, -gx * u * k, -gy * u * k, sw * z, sh * z); ink.restore();
    };
    ink.save();
    ink.imageSmoothingEnabled = true; ink.imageSmoothingQuality = 'high';
    if (l < .97) ink.filter = `brightness(${l.toFixed(2)})`;
    const hit = Math.sin(Math.min(1, swing) * Math.PI), arm = -(.55 + man.aim * .55 + hit * -.1) - (swing > 0 ? .95 * (1 - swing) * (1 - swing) : 0) + (swing > 0 ? 0 : .3), lean = swing > 0 ? .06 : 0;
    part(3, 0, 22, walk * .7 + .1, 3, 3);
    part(5, 0, 12, walk, 3, 1);
    part(1, 0, 24, lean, 3, 1);
    part(4, 0, 12, -walk, 3, 1);
    part(0, .5, 24, Math.max(-.5, Math.min(.5, -man.aim * .35)), 5, 9);
    const hx = -Math.sin(arm) * 9.5, hy = 22 - Math.cos(arm) * 9.5, tool = swing > 0 ? Math.PI / 4 - man.aim * .6 - 1.5 * (1 - swing) ** 2 : -.1;
    part(st.tool === 'hammer' ? 7 : 6, hx, hy, tool, 4.2, 11.8, .95);
    part(2, 0, 22, arm, 3, 3);
    ink.restore();
  };

  const mark = () => {
    const y = st.y - p.low;
    line.style.setProperty('--at', `${(H - y) * 2}px`);
    one('span', line).textContent = num(st.y);
    line.setAttribute('aria-valuemin', p.low + p.min); line.setAttribute('aria-valuemax', p.low + p.max); line.setAttribute('aria-valuenow', st.y); line.setAttribute('aria-valuetext', fill(w.level, { y: num(st.y) }));
    const y0 = dim(), row = y0[st.tool], here = st.y - y0.low;
    y0.ores.forEach((o, i) => {
      const usual = row[i][here] ?? 0, got = st.bag[o.id] || 0, c = at[o.id], top = bestHere(i);
      c.mean.textContent = usual ? show(usual) : '0'; c.got.textContent = got || '';
      c.box.classList.toggle('none', !usual && !got); c.box.setAttribute('aria-pressed', String(top === st.y));
      c.box.setAttribute('aria-label', fill(w.bag, { ore: o.name, got: num(got), mean: show(usual), best: num(top) }));
    });
    go.textContent = st.run ? w.stop : w.dig;
  };
  const bestHere = (i) => {
    const y = dim(), row = y[st.tool][i];
    let top = p.low + p.min, value = -1;
    for (let v = p.low + p.min; v <= p.low + p.max; v++) if ((row[v - y.low] ?? 0) > value) { value = row[v - y.low] ?? 0; top = v; }
    return top;
  };
  const bag = () => {
    bagBox.textContent = ''; Object.keys(at).forEach((k) => delete at[k]);
    const list = dim().ores;
    bagBox.style.setProperty('--n', list.length);
    list.forEach((o, i) => {
      const box = make('button', 'dig-ore'), slot = make('span', 'slot'), icon = make('i', 'rock'), got = make('b'), mean = make('span', 'dig-mean'), k = d.kinds.indexOf(o.id);
      box.type = 'button'; box.title = o.name; icon.style.setProperty('--x', k % d.cols); icon.style.setProperty('--y', Math.floor(k / d.cols));
      slot.append(icon, got); box.append(slot, mean); bagBox.append(box); at[o.id] = { box, got, mean };
      box.addEventListener('click', () => height(bestHere(i)));
    });
  };

  const cutAt = (x, y) => (x < 0 || x >= W || y < 0 || y >= H ? K.bedrock : p.cut[y * W + x]);
  const open = (x, y, burst = true) => {
    const i = y * W + x, k = p.cut[i];
    if (burst && !OPEN(k) && !st.fast) for (let n = 0; n < 6; n++) bits.push({ x: x + .2 + Math.random() * .6, y: y + .2 + Math.random() * .6, vx: (Math.random() - .7) * 3, vy: Math.random() * 3, left: .35, fill: `rgb(${TINT[k].map((c) => Math.round(c * (.55 + Math.random() * .45))).join()})` });
    p.cut[i] = AIR; p.path[i] = 1; dirty = true; painted = false;
  };
  const plug = (list, i) => { list[i] = d.sets[st.set].dim === 'the_nether' ? K.blackstone : K.cobblestone; dirty = true; painted = false; };
  const tell = (key, v = {}) => { say.textContent = fill(w[key], v); };
  function* strike(x, y, time, wide) {
    man.aim = Math.max(-1, Math.min(1, y - man.y - .5)); man.hit = { x, y, wide, stage: 0 };
    yield { time, tick: (t) => { man.swing = t % 1 || .001; man.hit.stage = t; } };
    man.swing = 0; man.hit = null; man.aim = 0;
  }
  function* take(v, x, y, s) {
    v.out = true;
    const o = dim().ores[v.ore];
    st.bag[o.id] = (st.bag[o.id] || 0) + v.size;
    tell('vein', { ore: o.of, n: num(v.size) });
    tags.push({ x, y, text: `+${v.size}`, left: 1.1, life: 1.1 });
    if (s > 2) flash.push({ x, y, kind: K[o.id], left: .7 });
    mark();
    const spots = v.spots.filter((c) => c[2] === 2 || c[2] === 1).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y)), time = Math.min(.12, .8 / Math.max(1, spots.length));
    if (!spots.length) { man.aim = y > man.y + 1 ? 1 : 0; yield { time: .3, tick: (t) => { man.swing = t || .001; } }; man.swing = 0; man.aim = 0; return; }
    for (const [cx, cy, cs] of spots) {
      man.aim = Math.max(-1, Math.min(1, cy - man.y - .5));
      yield { time, tick: (t) => { man.swing = (.3 + t * .7) % 1 || .001; } };
      const i = cy * W + cx;
      if (cs === 2) { if (!OPEN(p.cut[i])) { open(cx, cy); p.path[i] = 0; } } else if (!OPEN(p.back[i])) { p.deep[i] = 1; p.back[i] = p.low + cy < 0 && d.sets[st.set].dim !== 'the_nether' ? K.deepslate : d.sets[st.set].dim === 'the_nether' ? K.netherrack : K.stone; dirty = true; }
    }
    man.swing = 0; man.aim = 0;
  }
  function* job() {
    const y = man.y, t = tall(), hammer = t === 3, sees = (vy, s) => (hammer ? (s > 0 && s < 4 ? vy >= y - 1 && vy <= y + 3 : vy >= y && vy <= y + 2) : s === 2 ? vy >= y - 1 && vy <= y + 2 : (s === 1 || s === 3) && vy >= y && vy <= y + 1);
    let wet = -9, hole = -9, end = W - 1;
    if (d.sets[st.set].dim !== 'the_nether') while (end > p.from + 3 && y > p.top[end]) end--;
    for (let x = p.from; x <= end; x++) {
      const face = [];
      for (let v = y + t - 1; v >= y; v--) {
        const i = v * W + x;
        if (p.cut[i] === LAVA || p.cut[i] === WATER) { if (x - wet > 3) { tell(p.cut[i] === LAVA ? 'lava' : 'water'); wet = x; yield { time: .5 }; } wet = x; plug(p.cut, i); }
        if (!OPEN(p.cut[i])) face.push(v);
      }
      if (face.length) {
        st.way++;
        if (hammer) { yield* strike(x, y + 1, .5, true); face.forEach((v) => open(x, v)); }
        else for (const v of face) { yield* strike(x, v, .24); open(x, v); }
      }
      for (let v = y; v < y + t; v++) { p.path[v * W + x] = 1; if (hammer) p.deep[v * W + x] = 1; }
      for (const [i, list] of [[(y + t) * W + x, p.cut], [(y - 1) * W + x, p.cut], ...Array.from({ length: t }, (_, v) => [(y + v) * W + x, p.back])]) if (list[i] === LAVA || list[i] === WATER) {
        if (x - wet > 3) { tell(list[i] === LAVA ? 'lava' : 'water'); wet = x; yield { time: .5 }; }
        wet = x; plug(list, i);
      }
      if (cutAt(x, y - 1) === AIR) { if (x - hole > 3 && !face.length) tell(y > p.top[x] ? 'air' : 'cave'); hole = x; plug(p.cut, (y - 1) * W + x); }
      if ((x - p.from) % 7 === 0 && x > p.from && y <= p.top[x]) { torches.push([x, y + 1]); dirty = true; }
      const from = man.x;
      if (x - 1 > from) { yield { time: face.length ? .16 : .13, tick: (k) => { man.x = from + (x - 1 - from) * k; man.step = (x + k) / 2; } }; man.x = x - 1; dirty = true; painted = false; }
      for (const [v, vy, s] of p.byX[x]) if (!v.out && sees(vy, s)) yield* take(v, x, vy, s);
      for (const i of [x - 1, x]) if (cutAt(i, y - 1) === AIR) plug(p.cut, (y - 1) * W + i);
    }
  }

  const reset = () => {
    p = read(p.raw, d.sets[st.set].dim); p.raw = st.raw; p.path = new Uint8Array(W * H); p.deep = new Uint8Array(W * H);
    p.byX = Array.from({ length: W }, () => []);
    p.veins.forEach((v) => v.spots.forEach(([x, y, s]) => p.byX[x].push([v, y, s])));
    torches = []; bits = []; tags = []; flash = [];
    st.y = Math.max(p.low + p.min, Math.min(p.low + p.max, st.want)); st.run = false; st.done = false; st.work = null; st.now = null;
    const y = st.y - p.low;
    const rock = (x) => { for (let i = x; i < x + 3; i++) for (let v = y; v < y + tall(); v++) { const k = p.cut[v * W + i]; if (OPEN(k) || TREE(k)) return false; } return d.sets[st.set].dim === 'the_nether' || p.top[x + 1] > y + tall(); };
    p.from = 0;
    while (p.from < W - 8 && !rock(p.from)) p.from++;
    if (p.from >= W - 8) p.from = 0;
    Object.assign(man, { x: p.from + 1, y, swing: 0, aim: 0, step: 0, hit: null });
    for (let x = p.from; x < p.from + 3; x++) {
      for (let v = y; v < y + tall(); v++) { open(x, v, false); if (tall() === 3) p.deep[v * W + x] = 1; }
      if (cutAt(x, y - 1) === AIR) plug(p.cut, (y - 1) * W + x);
    }
    for (let x = p.from - 1; x >= 0 && x > p.from - 5; x--) {
      const wall = []; for (let v = y; v < y + tall(); v++) if (!OPEN(p.cut[v * W + x])) wall.push(v);
      if (!wall.length) break;
      wall.forEach((v) => open(x, v, false));
    }
    torches.push([p.from, y + 1]);
    dirty = true; painted = false;
  };
  const empty = () => { st.bag = {}; st.way = 0; };
  const height = (y) => {
    const v = Math.max(p.low + p.min, Math.min(p.low + p.max, y));
    if (v === st.y && !st.work) { tell('ready', { y: num(v) }); return; }
    st.want = v; empty(); reset(); mark(); tell(y > p.low + p.max ? 'sky' : 'ready', { y: num(v) }); touch();
  };
  const finish = () => {
    st.run = false; st.done = true; st.work = null;
    const list = dim().ores.filter((o) => st.bag[o.id]).map((o) => `${o.name.toLowerCase()} ${num(st.bag[o.id])}`), way = count(st.way, w.way);
    if (list.length) tell('end', { way, got: list.join(', ') }); else tell('none', { way });
    mark();
  };
  const advance = (dt) => {
    let left = dt;
    while (st.run && left > 0) {
      if (!st.now) { const n = st.work.next(); if (n.done) { finish(); return; } st.now = { ...n.value, gone: 0 }; }
      const c = st.now, use = Math.min(left, c.time - c.gone);
      c.gone += use; left -= use; c.tick?.(Math.min(1, c.gone / c.time));
      if (c.gone >= c.time - 1e-6) st.now = null;
    }
  };
  const start = () => { st.work ??= job(); st.run = true; tell('go', { y: num(st.y) }); mark(); };
  const through = () => {
    if (!st.work) st.work = job();
    st.fast = true; st.run = true;
    if (st.now) { st.now.tick?.(1); st.now = null; }
    for (let n = st.work.next(); !n.done; n = st.work.next()) n.value.tick?.(1);
    st.fast = false; bits = []; tags = []; flash = [];
    finish(); dirty = true; painted = false; touch();
  };

  const enter = async (n) => {
    const name = `${st.set}-${n}`;
    st.n = n; st.run = false;
    try { const raw = await load(name); if (name !== `${st.set}-${st.n}`) return false; st.raw = raw; p = { raw }; } catch { tell('lack'); return false; }
    reset(); mark(); touch();
    return true;
  };
  const next = () => enter(st.n % d.sets[st.set].count + 1);

  let seen = false, loop = 0, last = 0;
  const busy = () => st.run || bits.length || tags.length || flash.length;
  const frame = (now) => {
    loop = 0;
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (st.run) advance(dt);
    bits = bits.filter((b) => { b.left -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 14 * dt; return b.left > 0; });
    tags = tags.filter((t) => (t.left -= dt) > 0); flash = flash.filter((f) => (f.left -= dt) > 0);
    draw(now); if (!painted) paint();
    if (seen && (busy() || !still.matches)) wake(busy() ? 0 : 120);
  };
  let nap = 0;
  const wake = (rest = 0) => { if (loop || !seen) return; clearTimeout(nap); if (rest) nap = setTimeout(() => { if (!loop && seen) loop = requestAnimationFrame(frame); }, rest); else loop = requestAnimationFrame(frame); };
  const touch = () => { if (seen) wake(); else if (p?.path) { draw(performance.now()); paint(); } };
  const size = () => { const r = Math.min(2, window.devicePixelRatio || 1), b = nearBox.getBoundingClientRect(); near.width = Math.max(1, Math.round(b.width * r)); near.height = Math.max(1, Math.round(b.height * r)); painted = false; if (p?.path) { draw(performance.now()); paint(); } };

  const spot = (e) => { const b = cutBox.getBoundingClientRect(); height(p.low + H - 1 - Math.floor((e.clientY - b.top) / 2)); };
  cutBox.addEventListener('pointerdown', (e) => { if (!p?.path) return; e.preventDefault(); cutBox.setPointerCapture(e.pointerId); line.focus({ preventScroll: true }); spot(e); });
  cutBox.addEventListener('pointermove', (e) => { if (p?.path && cutBox.hasPointerCapture(e.pointerId)) spot(e); });
  line.addEventListener('keydown', (e) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 8, PageDown: -8 }[e.key];
    if (by) height(st.y + by); else if (e.key === 'Home') height(p.low + p.min); else if (e.key === 'End') height(p.low + p.max); else return;
    e.preventDefault();
  });
  all('[data-for]').forEach((set) => set.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.id === st[set.dataset.for]) return;
    all('button', set).forEach((n) => n.setAttribute('aria-pressed', String(n === b)));
    st[set.dataset.for] = b.dataset.id; empty();
    if (set.dataset.for === 'set') { st.want = { plain: -53, peaks: 130, nether: 15 }[st.set]; bag(); await enter(1); } else { reset(); mark(); touch(); }
    tell('ready', { y: num(st.y) });
  }));
  go.addEventListener('click', async () => {
    if (st.run) { st.run = false; mark(); return; }
    if (st.done && !await next()) return;
    if (still.matches) through(); else { start(); touch(); }
  });
  one('[data-all]').addEventListener('click', async () => { if (st.done && !await next()) return; through(); });
  one('[data-next]').addEventListener('click', async () => { if (await next()) tell('ready', { y: num(st.y) }); });

  Promise.all([picture(sheet, 'rock.webp'), picture(miner, 'miner.webp'), load('plain-1')]).then(async () => {
    all('[data-live]').forEach((n) => { n.hidden = false; }); one('[data-still]').hidden = true;
    bag(); await enter(1); size(); tell('start');
    new ResizeObserver(size).observe(nearBox);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = performance.now(); if (seen) wake(); }).observe(root);
    root.dispatchEvent(new Event('ready'));
  }).catch(() => {});
  root.dig = { st, height, through, start, enter, get place() { return p; } };

  all('[data-bands]', document).forEach((box) => {
    const inside = one('.bands-in', box), rule = one('.bands-line', box), y = d.yields.overworld, low = y.low, rows = +getComputedStyle(box).getPropertyValue('--rows'), names = all('.band', box), tip = one('span', rule);
    const rest = names.map((n) => one('b', n).textContent);
    all('[data-live]', box).forEach((n) => { n.hidden = false; });
    const look = (e) => {
      const b = one('.band-box', box).getBoundingClientRect(), v = Math.floor((b.bottom - e.clientY) / b.height * rows);
      if (v < 0 || v >= rows) { rule.hidden = true; names.forEach((n, i) => { one('b', n).textContent = rest[i]; }); return; }
      rule.hidden = false; rule.style.setProperty('--at', v); tip.textContent = num(v + low); box.dataset.on = '';
      names.forEach((n, i) => { const o = y.pick[i][v]; one('b', n).textContent = o ? show(o) : '0'; });
    };
    inside.addEventListener('pointerdown', look); inside.addEventListener('pointermove', look);
    inside.addEventListener('pointerleave', () => { rule.hidden = true; delete box.dataset.on; names.forEach((n, i) => { one('b', n).textContent = rest[i]; }); });
  });
})();
