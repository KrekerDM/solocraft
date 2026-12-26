(() => {
  'use strict';
  const still = matchMedia('(prefers-reduced-motion: reduce)'), all = (q, n = document) => [...n.querySelectorAll(q)];
  const rules = new Intl.PluralRules(document.documentElement.lang), PX = 2;
  const say = (n, forms) => { const f = forms.split('|'); return n + ' ' + (f[{ one: 0, few: 1, many: 2 }[rules.select(n)] ?? f.length - 1] ?? f[f.length - 1]); };
  const noise = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

  const run = (node, ms, work) => {
    let id = 0;
    new IntersectionObserver(([q]) => { clearInterval(id); if (q.isIntersecting) { work(false); if (!still.matches) id = setInterval(() => work(true), ms); } }).observe(node);
  };

  const PILOT = ['..cccc.', 'ccccccc', '.d.hhd.', '..dsdd.', '...s...', '...p...'], TREE = ['.g.', 'ggg', 'ggg', '.r.'], RIDER = ['...hh...', '...ff...', '..sss...', '..spppr.', 'r.rrrr.r', '.rrrrrr.'];
  const TINT = { c: '#d2b07c', d: '#5b4430', h: '#5b3a26', f: '#b98a6c', s: '#0b8f8f', p: '#3b3794', r: '#8a5a2e', g: '#3f6b2c' };
  const LAND = { grass: ['#5d8a34', '#74a343'], snow: ['#dbe8f2', '#ffffff'], dirt: ['#6b4a30', '#866043'], stone: ['#6a6a6a', '#7e7e7e'] };
  const speck = (c, x, y, kind) => { c.fillStyle = LAND[kind][noise(x, y) < .35 ? 0 : 1]; c.fillRect(x, y, 1, 1); };
  const figure = (c, rows, x, y, drop) => rows.forEach((row, j) => [...row].forEach((p, i) => { if (TINT[p]) { c.fillStyle = TINT[p]; c.fillRect(x + i, y + j + (drop ? drop(i) : 0), 1, 1); } }));

  for (const root of all('[data-flight]')) {
    const put = root.querySelector('input'), out = root.querySelector('output'), cv = document.createElement('canvas'), c = cv.getContext('2d'), land = document.createElement('canvas'), l = land.getContext('2d');
    const marks = document.createElement('div'), css = getComputedStyle(root), ways = all('tr[data-way]', root).map((r) => ({ way: r.dataset.way, ahead: +r.dataset.ahead, down: +r.dataset.down, cells: r.cells }));
    const LONG = 790, HIGH = 75, SOIL = 8, WALL = 13, FAST = 6, name = put.getAttribute('aria-label');
    let w = 0, k = 1, t = 0;
    marks.className = 'flight-marks';
    cv.setAttribute('aria-hidden', 'true');

    const ground = (high) => {
      const g = HIGH - SOIL, top = g - Math.round(high * k);
      land.width = w; land.height = HIGH;
      for (let x = 0; x < w; x++) {
        const from = x < WALL ? top : g;
        for (let y = from; y < HIGH; y++) {
          const deep = y - from;
          speck(l, x, y, deep < 2 ? 'grass' : deep < 7 ? 'dirt' : 'stone');
        }
      }
      for (let i = 0; i < 16; i++) figure(l, TREE, Math.round(WALL + 8 + (i + noise(i, 9) * .8) * (w - WALL - 12) / 16), g - TREE.length);
      const link = css.getPropertyValue('--link').trim(), ink = css.getPropertyValue('--ink').trim();
      for (const q of ways) {
        l.fillStyle = q.way === 'fly' ? link : ink;
        const far = Math.round(high / q.down * q.ahead * k);
        for (let x = 0; x < far; x++) if (q.way === 'fly' || (q.way === 'soar' ? x % 4 < 2 : x % 7 < 5)) l.fillRect(WALL + x, Math.round(top - 1 + x * q.down / q.ahead), 1, q.way === 'fly' ? 2 : 1);
      }
    };

    const draw = (go) => {
      const high = +put.value, end = Math.max(...ways.map((q) => high / q.down)) + 6;
      if (go) t = t + FAST / 10 > end ? 0 : t + FAST / 10;
      const at = still.matches ? end : t, top = HIGH - SOIL - high * k;
      c.clearRect(0, 0, w, HIGH);
      c.drawImage(land, 0, 0);
      for (const q of ways) {
        const s = Math.min(at, high / q.down);
        figure(c, PILOT, Math.round(WALL + s * q.ahead * k) - 3, Math.round(top + s * q.down * k) - 5);
      }
    };

    const count = () => {
      const high = +put.value;
      out.textContent = `${name}: ${say(high, root.dataset.blocks)}`;
      put.setAttribute('aria-valuetext', say(high, root.dataset.blocks));
      for (const q of ways) {
        const s = high / q.down;
        q.cells[1].textContent = say(Math.round(s * q.ahead), root.dataset.blocks);
        q.cells[2].textContent = say(Math.round(s), root.dataset.seconds);
      }
      ground(high);
      draw(false);
    };

    const fit = () => {
      const now = Math.floor(cv.clientWidth / PX);
      if (!now || now === w) return;
      w = cv.width = now; cv.height = HIGH; k = (w - WALL - 6) / LONG;
      marks.replaceChildren(...[100, 200, 300, 400, 500, 600, 700].filter((d) => w > 250 || d % 200 === 0).map((d) => { const s = document.createElement('span'); s.textContent = d; s.style.left = (WALL + d * k) * PX + 'px'; return s; }));
      count();
    };

    for (const p of all('p[hidden]', root)) p.hidden = false;
    put.parentNode.after(cv, marks);
    root.classList.add('live');
    put.addEventListener('input', () => { t = 0; count(); });
    new ResizeObserver(fit).observe(cv);
    fit();
    run(root, 100, draw);
  }

  for (const root of all('[data-slopes]')) {
    const hills = all('td', root).map((d) => ({ down: +d.dataset.down, fast: +d.dataset.fast })), cv = document.createElement('canvas'), c = cv.getContext('2d'), land = document.createElement('canvas'), l = land.getContext('2d');
    const SLOW = .45;
    let B = 3, FLAT = 2, w = 0, h = 0, wide = 0, run_ = 0, t = 0;
    cv.setAttribute('aria-hidden', 'true');
    const low = (q) => q.down ? Math.floor(run_ / q.down) : 0, top = (q) => h - (2 + low(q)) * B;
    const level = (q, i) => i < FLAT || !q.down ? 0 : Math.min(low(q), Math.floor((i - FLAT) / q.down) + 1);

    const ground = () => {
      land.width = w; land.height = h;
      hills.forEach((q, n) => {
        const x0 = Math.round(n * w / hills.length), all_ = run_ + FLAT * 2;
        for (let i = 0; i < all_ * B; i++) {
          const from = top(q) + level(q, Math.floor(i / B)) * B;
          for (let y = from; y < h; y++) speck(l, x0 + i, y, y - from < B ? 'snow' : y - from < 3 * B ? 'dirt' : 'stone');
        }
      });
    };

    const draw = (go) => {
      const way = (run_ + FLAT * 2) * B - RIDER[0].length, pace = hills.map((q) => q.fast / 3.6 * B * SLOW), end = way / Math.min(...pace) + 1.4;
      if (go) t = t + .05 > end ? 0 : t + .05;
      c.clearRect(0, 0, w, h);
      c.drawImage(land, 0, 0);
      hills.forEach((q, n) => {
        const x = Math.round(still.matches ? way * .45 : Math.min(way, t * pace[n]));
        const under = (i) => { let s = 0; for (let d = -4; d <= 4; d++) s += level(q, Math.max(0, Math.floor((x + i + d) / B))); return Math.round(s / 9 * B); };
        figure(c, RIDER, Math.round(n * w / hills.length) + x, top(q) - RIDER.length, under);
      });
    };

    const fit = () => {
      const now = Math.floor(cv.clientWidth / PX);
      if (!now || now === w) return;
      w = cv.width = now;
      wide = Math.floor(w / hills.length);
      [B, FLAT] = wide < 40 ? [2, 1] : [3, 2];
      run_ = Math.floor((wide - 4) / B) - FLAT * 2;
      h = cv.height = run_ * B + 2 * B + RIDER.length + 4;
      cv.style.height = h * PX + 'px';
      ground();
      draw(false);
    };
    root.prepend(cv);
    new ResizeObserver(fit).observe(cv);
    fit();
    run(root, 50, draw);
  }

  for (const root of all('[data-hands]')) {
    const word = JSON.parse(root.dataset.hands), sides = word.sides.split('|'), parts = word.parts.split('|'), line = root.querySelector('.hands-line'), bar = root.querySelector('.hands-bar');
    const cells = all('.hands-slot', bar), cv = document.createElement('canvas'), c = cv.getContext('2d'), WAY = { compass: 200, bound: 22, recovery: 305 }, ROW = { clock: 0, compass: 1, bound: 1, recovery: 2 };
    const held = ['bound', 'clock', 'compass', 'recovery', '', '', '', '', '', ''], DEG = 3.2, UP = 2.2;
    let yaw = 44, minute = 17 * 60 + 50, hand = 1, w = 0, h = 0, from = null;

    const turn = () => { const d = (minute / 60 - 12 + 24) / 24 % 1; return (d * 2 + .5 - Math.cos(d * Math.PI) / 2) / 3; };
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), rgb = (v) => `rgb(${v.map((q) => Math.round(Math.max(0, Math.min(255, q)))).join()})`, off = (a, b) => ((a - b + 540) % 360) - 180;
    const wave = (a, list) => list.reduce((s, [n, p, z]) => s + z * Math.sin(a * n * Math.PI / 180 + p), 0);

    const draw = () => {
      const sun = turn(), high = Math.cos(sun * 2 * Math.PI), day = Math.max(0, Math.min(1, high * 2 + .5)), g = Math.round(h * .5), B = 4;
      const glow = Math.abs(high) < .4 ? (1 - (1 - Math.sin((high / .8 + .5) * Math.PI)) * .99) ** 2 : 0, red = [high * 95 + 217, 51 + (high / .8 + .5) ** 2 * 178, 51];
      const sky = mix([9, 12, 26], [120, 167, 255], day), low = mix([20, 25, 46], [192, 216, 255], day);
      for (let x = 0; x < w; x += B) {
        const a = yaw + (x + B / 2 - w / 2) / DEG, west = Math.max(0, 1 - Math.abs(off(a, 90)) / 95);
        for (let y = 0; y < g + 14; y += B) {
          const e = Math.max(0, 1 - y / g);
          c.fillStyle = rgb(mix(mix(low, sky, Math.min(1, e * 1.5)), red, glow * west * Math.max(0, 1 - e * 1.7)));
          c.fillRect(x, y, B, B);
        }
      }
      if (day < .5) for (let i = 0; i < 260; i++) {
        const x = Math.round(w / 2 + off(noise(i, 3) * 360, yaw) * DEG), y = Math.round(noise(i, 7) * g);
        c.fillStyle = `rgba(255,255,255,${(.5 - day) * (noise(i, 11) + .4)})`;
        c.fillRect(x, y, 1, 1);
      }
      const orb = (at, tall, colour, core) => { const x = Math.round(w / 2 + off(at, yaw) * DEG) - 7, y = Math.round(g - tall * UP) - 7; c.fillStyle = colour; c.fillRect(x, y, 14, 14); c.fillStyle = core; c.fillRect(x + 2, y + 2, 10, 10); };
      orb(90, 90 - sun * 360, '#ffe27a', '#fffbe0');
      orb(270, sun * 360 - 90, '#8f97ab', '#d8dee9');
      const light = .3 + .7 * day, far = rgb(mix([18, 24, 40], [112, 138, 168], day)), near = [86, 125, 62].map((v) => v * light), dark = [52, 82, 48].map((v) => v * light);
      for (let x = 0; x < w; x++) {
        const a = yaw + (x - w / 2) / DEG, hill = Math.round(g - 7 - wave(a, [[3, 1, 5], [7, 2, 3], [11, .4, 2]])), low_ = Math.round(g + 7 - wave(a, [[2, 2, 4], [5, .7, 2]]));
        c.fillStyle = far; c.fillRect(x, hill, 1, low_ - hill);
        c.fillStyle = rgb(near); c.fillRect(x, low_, 1, 2);
        c.fillStyle = rgb(dark); c.fillRect(x, low_ + 2, 1, h - low_);
      }
      const spot = (a) => [Math.round(w / 2 + off(a, yaw) * DEG), Math.round(g + 7 - wave(a, [[2, 2, 4], [5, .7, 2]]))];
      for (let i = 0; i < 46; i++) {
        const a = i * 360 / 46 + noise(i, 1) * 5, [x, y] = spot(a), tall = 6 + Math.floor(noise(i, 5) * 6);
        if (x < -9 || x > w + 9 || Math.abs(off(a, WAY.bound)) < 7) continue;
        c.fillStyle = rgb([36, 58, 38].map((v) => v * light));
        for (let j = 0; j < tall; j++) { const r = 1 + Math.floor(j * .5) - (j % 3 === 2 ? 1 : 0); c.fillRect(x - r, y - tall + j, r * 2 + 1, 1); }
        c.fillStyle = rgb([70, 50, 32].map((v) => v * light)); c.fillRect(x, y, 1, 2);
      }
      const [x, y] = spot(WAY.bound);
      c.fillStyle = rgb([112, 82, 52].map((v) => v * light)); c.fillRect(x - 3, y - 17, 7, 19);
      c.fillStyle = rgb([84, 60, 38].map((v) => v * light)); c.fillRect(x - 5, y - 20, 11, 3); c.fillRect(x - 1, y - 17, 1, 19);
      c.fillStyle = '#ffb648'; c.fillRect(x - 1, y - 24, 3, 4);
    };

    const icon = (name) => {
      if (name === 'clock') return Math.round(turn() * 64) % 64;
      return (name === 'bound' ? 32 : 0) + (16 + Math.round(((WAY[name] - yaw) / 360 % 1 + 1) % 1 * 32)) % 32;
    };

    const tell = () => {
      const both = [held[hand], held[0]], out = [], hour = Math.floor(minute / 60), way = both.find((n) => WAY[n] !== undefined), side = word.look.replace('{s}', sides[Math.round(((yaw % 360) + 360) % 360 / 45) % 8]);
      if (both.includes('clock')) out.push(`${hour}:${String(minute % 60).padStart(2, '0')}, ${parts[hour >= 5 && hour < 12 ? 1 : hour >= 12 && hour < 18 ? 2 : hour >= 18 && hour < 23 ? 3 : 0]}`);
      if (way) out.push(side + (way === 'bound' ? ', ' + word.stone.replace('{n}', say(214, word.blocks)) : way === 'recovery' ? ', ' + word.grave.replace('{n}', say(1644, word.blocks)) : ''));
      line.textContent = out.join('  ·  ').replace(/-/g, '\u2060-\u2060');
      cells.forEach((b, i) => {
        const n = held[i];
        b.setAttribute('aria-pressed', String(i === hand));
        b.setAttribute('aria-label', (i ? '' : word.left + ', ') + (n ? word[n] : word.none).toLowerCase());
        b.title = n ? word[n] : '';
        if (!n) { b.replaceChildren(); return; }
        const pic = b.firstElementChild || b.appendChild(document.createElement('i'));
        pic.style.backgroundPosition = `${-icon(n) * 32}px ${-ROW[n] * 32}px`;
      });
      cv.setAttribute('aria-valuenow', Math.round(((yaw % 360) + 360) % 360));
      cv.setAttribute('aria-valuetext', side);
    };

    const show = () => { if (w) draw(); tell(); };
    const swap = () => { [held[0], held[hand]] = [held[hand], held[0]]; show(); };
    cells.forEach((b, i) => b.addEventListener('click', () => { if (i) { hand = i; show(); } else swap(); }));
    cv.tabIndex = 0;
    for (const [k, v] of [['role', 'slider'], ['aria-label', word.look.replace('{s}', '…')], ['aria-valuemin', 0], ['aria-valuemax', 359]]) cv.setAttribute(k, v);
    cv.addEventListener('pointerdown', (e) => { from = [e.clientX, yaw]; cv.setPointerCapture(e.pointerId); cv.classList.add('held'); });
    cv.addEventListener('pointermove', (e) => { if (from) { yaw = from[1] - (e.clientX - from[0]) / PX / DEG; show(); } });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { from = null; cv.classList.remove('held'); });
    let over = false;
    root.addEventListener('pointerenter', () => { over = true; });
    root.addEventListener('pointerleave', () => { over = false; });
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !over && !root.contains(document.activeElement)) return;
      if (e.code === 'KeyF') swap();
      else if (/^Digit[1-9]$/.test(e.code)) { hand = +e.code.slice(5); show(); }
      else if (document.activeElement === cv && /^Arrow(Left|Right)$/.test(e.key)) { yaw += e.key === 'ArrowLeft' ? -15 : 15; show(); }
      else return;
      e.preventDefault();
    });
    root.prepend(cv);
    root.classList.add('live');
    bar.hidden = root.previousElementSibling.hidden = false;
    new ResizeObserver(() => { w = cv.width = Math.floor(root.clientWidth / PX); h = cv.height = Math.floor(root.clientHeight / PX); show(); }).observe(root);
    run(root, 1000 * 5 / 6, (go) => { if (go) minute = (minute + 1) % 1440; show(); });
  }
})();
