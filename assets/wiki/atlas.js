(() => {
  'use strict';
  const store = document.getElementById('atlas');
  if (!store) return;
  const d = JSON.parse(store.textContent), w = d.say;
  const lang = document.documentElement.lang || 'ru', rules = new Intl.PluralRules(lang);
  const all = (q, n = document) => [...n.querySelectorAll(q)], one = (q, n) => n.querySelector(q);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const count = (n, list) => { const f = d.forms[list].split('|'); return `${n.toLocaleString(lang)}\u00a0${f[{ one: 0, few: 1, many: 2 }[rules.select(n)] ?? f.length - 1]}`; };
  const wake = (root) => all('[data-live]', root).forEach((n) => { n.hidden = false; });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const TAN = Math.tan(14 * Math.PI / 180), HOME = { yaw: -.3, pitch: .78 }, VOXEL = 1 / 96;

  const picture = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(url)); i.src = url; });
  const cells = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url);
    const at = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    return { n: Math.sqrt(at.length), at };
  };

  const VERTEX = `attribute vec3 a; attribute vec3 b; uniform mat4 m; uniform vec4 k; varying vec2 uv; varying vec4 side;
void main() { float y = (a.z - k.x) * k.y * k.z; gl_Position = m * vec4(a.x - .5, y, a.y - .5, 1.); uv = a.xy; side = vec4(b.y, y, (b.x - k.x) * k.y * k.z, b.z); }`;
  const FRAGMENT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D map, lands, pick, tiles; uniform vec4 to; uniform vec4 k; uniform float dim, cell; varying vec2 uv; varying vec4 side;
float on(vec2 p) { return texture2D(pick, vec2((floor(texture2D(lands, p).r * 255. + .5) + .5) / 128., .5)).r; }
void main() {
  vec3 c;
  if (side.w > 0.) {
    vec2 q = vec2(side.x, side.y) / ${VOXEL.toFixed(8)}; float down = floor((side.z - side.y) / ${VOXEL.toFixed(8)}), high = side.y / (k.y * k.z) + k.x;
    float r = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453), t = high < 0. ? (r < .03 ? 7. : r < .055 ? 6. : 2.) : (r < .035 ? 4. : r < .06 ? 5. : 1.);
    if (down < 3.) t = 0.;
    if (q.y < 1.) t = 3.;
    c = down < 1. ? texture2D(map, uv).rgb : texture2D(tiles, vec2((t + clamp(fract(q.x), .04, .96)) / 8., 1. - fract(q.y))).rgb;
    c *= side.w;
    c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * .8, dim * .7);
  } else {
    c = texture2D(map, uv).rgb;
    if (dim > 0.) {
      vec2 p = uv * to.xy + to.zw; float me = on(p), s = cell;
      float edge = me * (4. - on(p + vec2(s, 0.)) - on(p - vec2(s, 0.)) - on(p + vec2(0., s)) - on(p - vec2(0., s)));
      vec3 far = mix(vec3(dot(c, vec3(.3, .59, .11))), vec3(.72, .64, .52), .45) * .66;
      c = mix(c, me > .5 ? (edge > .5 ? vec3(1., .86, .28) : c * 1.06) : far, dim);
    }
  }
  gl_FragColor = vec4(c, 1.);
}`;

  const relief = (canvas) => {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
    if (!gl) { document.documentElement.classList.add('no3d'); return null; }
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      gl.attachShader(program, s);
    }
    gl.linkProgram(program); gl.useProgram(program);
    const u = (n) => gl.getUniformLocation(program, n), place = { a: gl.getAttribLocation(program, 'a'), b: gl.getAttribLocation(program, 'b') };
    const where = Object.fromEntries(['m', 'k', 'to', 'dim', 'cell', 'map', 'lands', 'pick', 'tiles'].map((n) => [n, u(n)]));
    ['map', 'lands', 'pick', 'tiles'].forEach((n, i) => gl.uniform1i(where[n], i));
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    const texture = (unit, img, smooth) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      if (img.at) gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, img.n, img.n, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, img.at);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (smooth) {
        gl.generateMipmap(gl.TEXTURE_2D);
        const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
      return t;
    };
    const picks = new Uint8Array(128); let pickTexture = null;
    const choose = (set) => {
      picks.fill(0); if (set) for (const i of set) picks[i] = 255;
      gl.activeTexture(gl.TEXTURE2);
      if (!pickTexture) { pickTexture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, pickTexture); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); }
      gl.bindTexture(gl.TEXTURE_2D, pickTexture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 128, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, picks);
    };
    choose(null);
    const build = (map, heights) => {
      const n = heights.n, h = (x, z) => d.low + heights.at[z * n + x] * d.step, v = [], order = [];
      for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) v.push(x / (n - 1), z / (n - 1), h(x, z), 0, 0, 0);
      for (let z = 0; z < n - 1; z++) for (let x = 0; x < n - 1; x++) { const i = z * n + x; order.push(i, i + n, i + 1, i + 1, i + n, i + n + 1); }
      for (const [at, light] of [[(i) => [i, n - 1], .86], [(i) => [n - 1, i], .66], [(i) => [i, 0], .6], [(i) => [0, i], .74]]) {
        const from = v.length / 6;
        for (let i = 0; i < n; i++) { const [x, z] = at(i), t = h(x, z), s = i / (n - 1); v.push(x / (n - 1), z / (n - 1), t, t, s, light, x / (n - 1), z / (n - 1), d.low, t, s, light); }
        for (let i = 0; i < n - 1; i++) { const k = from + i * 2; order.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
      }
      const vb = gl.createBuffer(), ib = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
      return { vb, ib, many: order.length };
    };
    const maps = new Map(); let now = null, wide = 1, tall = 1, cam = null;
    const high = (x, z) => {
      const g = now.heights, n = g.n, a = clamp(x, 0, 1) * (n - 1), b = clamp(z, 0, 1) * (n - 1), i = Math.min(n - 2, a | 0), j = Math.min(n - 2, b | 0), s = a - i, t = b - j;
      const q = (p, r) => g.at[r * n + p];
      return ((q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t) * d.step * now.scale * cam.grow;
    };
    const aim = (c) => {
      const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
      const right = [cy, 0, sy], forward = [sy * cp, -sp, -cy * cp], up = [sy * sp, cp, -cy * sp];
      const tx = wide / tall * TAN, ty = TAN, peak = (d.sea - d.low) * now.scale * c.grow * 1.25, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      let far = 3, shift = 0;
      const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [(i & 1) - .5, i & 2 ? peak : 0, (i >> 2 & 1) - .5]);
      for (let t = 0; t < 9; t++) {
        let x = 0, lo = 9, hi = -9;
        for (const p of corners) { const z = far + dot(p, forward), y = dot(p, up) / z / ty; x = Math.max(x, Math.abs(dot(p, right)) / z / tx); lo = Math.min(lo, y); hi = Math.max(hi, y); }
        far *= Math.max(x / .97, (hi - lo) / 2 / c.room); shift = -(hi + lo) / 2 - (1 - c.room) * .55;
      }
      const near = 1 / c.zoom, spot = c.spot, k = 1 - near, mid = [spot[0] * k, high(spot[0] + .5, spot[1] + .5) * k, spot[1] * k];
      far *= near; shift *= near;
      const eye = [0, 1, 2].map((i) => mid[i] - forward[i] * far);
      cam = { ...c, right, up, forward, eye, tx, ty, shift, far };
      const a = .02, b = 9, e = (v) => -dot(v, eye);
      const x = right.map((v) => v / tx), y = up.map((v) => v / ty), f = forward;
      return new Float32Array([x[0], y[0] + shift * f[0], f[0] * (b + a) / (b - a), f[0], x[1], y[1] + shift * f[1], f[1] * (b + a) / (b - a), f[1], x[2], y[2] + shift * f[2], f[2] * (b + a) / (b - a), f[2],
        e(x), e(y) + shift * e(f), e(f) * (b + a) / (b - a) - 2 * a * b / (b - a), e(f)]);
    };
    const self = {
      flat: false,
      size(a, b) { wide = a; tall = b; const k = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(a * k); canvas.height = Math.round(b * k); },
      common(lands, tiles) { texture(1, lands, false); texture(3, tiles, false); },
      add(name, img, heights) { const m = d.maps[name]; maps.set(name, { ...build(m, heights), heights, texture: texture(0, img, true), scale: m.lift / m.size, m }); },
      has: (name) => maps.has(name),
      sharpen(name, img) { const m = maps.get(name); gl.deleteTexture(m.texture); m.texture = texture(0, img, true); gl.bindTexture(gl.TEXTURE_2D, now.texture); },
      slide(x, y) { const s = cam.far * cam.tx * 2 / wide, k = 1 - 1 / cam.zoom, a = x * s, b = y * s / Math.sin(cam.pitch), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw); return [(b * sy - a * cy) / k, -(a * sy + b * cy) / k]; },
      use(name) {
        now = maps.get(name); cam ??= { grow: 1 };
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, now.texture);
        gl.bindBuffer(gl.ARRAY_BUFFER, now.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, now.ib);
        gl.enableVertexAttribArray(place.a); gl.enableVertexAttribArray(place.b);
        gl.vertexAttribPointer(place.a, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(place.b, 3, gl.FLOAT, false, 24, 12);
        const l = d.lands, span = l.step * l.cells;
        gl.uniform4f(where.to, now.m.size / span, now.m.size / span, (now.m.x - l.from) / span, (now.m.z - l.from) / span);
        gl.uniform1f(where.cell, 1 / l.cells);
      },
      choose,
      draw(c, dim) {
        c = { ...c, grow: c.grow / (1 + (c.zoom - 1) * (now.m.lift - 1) * .11) }; cam = { ...cam, grow: c.grow };
        const m = aim(c);
        gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(where.m, false, m); gl.uniform4f(where.k, d.low, now.scale, Math.max(.001, c.grow), 0); gl.uniform1f(where.dim, dim);
        gl.drawElements(gl.TRIANGLES, now.many, gl.UNSIGNED_SHORT, 0);
      },
      point(x, z) {
        const p = [x - .5, high(x, z), z - .5].map((v, i) => v - cam.eye[i]), dot = (a) => a[0] * p[0] + a[1] * p[1] + a[2] * p[2], far = dot(cam.forward);
        return [(dot(cam.right) / far / cam.tx + 1) / 2 * wide, (1 - dot(cam.up) / far / cam.ty - cam.shift) / 2 * tall, far];
      },
      ray(px, py) {
        const x = (px / wide * 2 - 1) * cam.tx, y = (1 - py / tall * 2 - cam.shift) * cam.ty, to = [0, 1, 2].map((i) => cam.forward[i] + cam.right[i] * x + cam.up[i] * y);
        const peak = 255 * d.step * now.scale * cam.grow + .001;
        let from = Math.max(0, (peak - cam.eye[1]) / to[1]), end = -cam.eye[1] / to[1], before = null;
        for (let i = 0; i <= 260; i++) {
          const t = from + (end - from) * i / 260, a = cam.eye[0] + to[0] * t + .5, b = cam.eye[2] + to[2] * t + .5;
          if (a < 0 || a > 1 || b < 0 || b > 1) { if (before) return null; continue; }
          if (cam.eye[1] + to[1] * t <= high(a, b) + 1e-5) return before || i === 0 || a > .002 && a < .998 && b > .002 && b < .998 ? [a, b] : null;
          before = t;
        }
        return null;
      }
    };
    return self;
  };

  const flat = (view, canvas) => {
    let now = null, wide = 1, tall = 1, set = null, grid = null;
    const box = one('.atlas-flat', view), img = one('img', box);
    box.append(canvas);
    return {
      flat: true,
      size(a, b) { wide = a; tall = b; }, common() {}, add() {}, has: () => true,
      ground(g) { grid = g; },
      use(name) { now = d.maps[name]; const u = d.maps[name].small; if (img.getAttribute('src') !== u) { img.removeAttribute('srcset'); img.src = u; } },
      choose(s) { set = s ? new Set(s) : null; },
      draw() {
        const g = canvas.getContext('2d'), n = 340, l = d.lands; canvas.width = canvas.height = n;
        if (!set || !grid) return;
        const out = g.createImageData(n, n), id = (x, z) => grid.at[clamp(((now.z + (z + .5) / n * now.size - l.from) / l.step) | 0, 0, l.cells - 1) * l.cells + clamp(((now.x + (x + .5) / n * now.size - l.from) / l.step) | 0, 0, l.cells - 1)];
        const mine = new Uint8Array(n * n), away = (x, z) => x >= 0 && z >= 0 && x < n && z < n && !mine[z * n + x];
        for (let i = 0; i < n * n; i++) mine[i] = set.has(id(i % n, (i / n) | 0));
        for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
          if (!mine[z * n + x]) out.data.set([92, 80, 62, 185], (z * n + x) * 4);
          else if (away(x - 1, z) || away(x + 1, z) || away(x, z - 1) || away(x, z + 1)) out.data.set([255, 219, 71, 255], (z * n + x) * 4);
        }
        g.putImageData(out, 0, 0);
      },
      point(x, z) { const s = box.clientWidth; return [(wide - s) / 2 + x * s, (tall - s) / 2 + z * s, 1]; },
      ray(px, py) { const s = box.clientWidth, a = (px - (wide - s) / 2) / s, b = (py - (tall - s) / 2) / s; return a >= 0 && a <= 1 && b >= 0 && b <= 1 ? [a, b] : null; }
    };
  };

  let early = null;
  const start = async (root) => {
    const view = one('.atlas-view', root), canvas = one('canvas', view), pins = all('.atlas-pin', view), tip = one('.atlas-tip', view), card = one('.atlas-card', root), rose = one('.atlas-rose', view);
    const cam = { ...HOME, zoom: 1, spot: [0, 0], grow: 1, room: .9 };
    let draw = relief(canvas), name = 'world', goal = null, chosen = null, ground = null, dim = 0, asked = false, held = null, busy = false;

    const landAt = (at) => {
      if (!ground || !at) return -1;
      const m = d.maps[name], l = d.lands, cell = (v, from) => clamp(Math.floor((from + v * m.size - l.from) / l.step), 0, l.cells - 1);
      return ground.at[cell(at[1], m.z) * l.cells + cell(at[0], m.x)];
    };
    const sharp = async () => {
      const m = d.maps[name], at = name;
      if (draw.flat || !m.close || m.asked) return;
      m.asked = true;
      try { draw.sharpen(at, await picture(m.close)); ask(); } catch (e) { m.asked = false; }
    };
    const spot = (p) => { const m = d.maps[name]; return [(p.x - m.x) / m.size, (p.z - m.z) / m.size]; };
    const label = () => {
      const own = view.getBoundingClientRect(), seen = pins.filter((q) => !q.hidden), box = (of, n) => { const r = n.getBoundingClientRect(); return { of, left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
      for (const p of pins) p.classList.remove('named', 'to-right', 'to-left', 'below');
      const rects = seen.map((p) => box(p, one('i', p)));
      if (own.width < 460) { chosen?.pin?.classList.add('named'); return; }
      for (const p of seen.sort((a, b) => (b === chosen?.pin) - (a === chosen?.pin) || d.places[b.dataset.place].rank - d.places[a.dataset.place].rank)) {
        p.classList.add('named');
        for (const side of ['', 'to-right', 'to-left', 'below', null]) {
          p.classList.remove('to-right', 'to-left', 'below');
          if (side === null) { p.classList.remove('named'); break; }
          if (side) p.classList.add(side);
          const r = box(p, one('span', p));
          if (r.left < own.left + 2 || r.right > own.right - 2 || r.top < own.top || r.bottom > own.bottom || rects.some((q) => q.of !== p && r.left < q.right + 3 && r.right > q.left - 3 && r.top < q.bottom + 1 && r.bottom > q.top - 1)) continue;
          rects.push(r); break;
        }
      }
    };
    const paint = () => {
      asked = false;
      if (goal) {
        const t = clamp((performance.now() - goal.from) / goal.time, 0, 1), e = 1 - (1 - t) ** 3;
        for (const k of ['yaw', 'pitch', 'zoom', 'grow']) cam[k] = goal.was[k] + (goal.to[k] - goal.was[k]) * e;
        cam.spot = [0, 1].map((i) => goal.was.spot[i] + (goal.to.spot[i] - goal.was.spot[i]) * e);
        dim = goal.was.dim + (goal.to.dim - goal.was.dim) * Math.min(1, e * 1.6);
        if (t === 1) { goal = null; if (!dim) draw.choose(null); } else ask();
      }
      draw.draw(cam, dim);
      for (const p of pins) {
        if (p.hidden) continue;
        const [x, y, far] = draw.point(...spot(d.places[p.dataset.place]));
        p.style.translate = `${Math.round(x)}px ${Math.round(y)}px`; p.style.zIndex = p === chosen?.pin ? 99 : Math.round(60 - far * 9);
      }
      if (!goal || goal.quiet) label();
      view.classList.toggle('close', cam.zoom > 1.05); if (cam.zoom > 1.2) sharp();
      rose.style.setProperty('--turn', ((Math.round(16 - cam.yaw / Math.PI * 16) % 32) + 32) % 32);
    };
    const ask = () => { if (!asked) { asked = true; requestAnimationFrame(paint); } };
    const move = (to, time = 420, quiet = false) => {
      const full = { yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom, grow: cam.grow, spot: cam.spot, dim, ...goal?.to, ...to };
      goal = { from: performance.now(), time: calm.matches ? 1 : time, was: { ...cam, spot: [...cam.spot], dim }, to: full, quiet }; ask();
    };

    const show = (body) => { card.replaceChildren(...body); };
    const tell = (title, lines, extra = []) => {
      const h = make('h3', '', title), out = [h];
      for (const l of lines.filter(Boolean)) { const p = make('p'); if (typeof l === 'string') p.textContent = l; else p.append(...l); out.push(p); }
      show([...out, ...extra]);
    };
    const drop = () => { visit('gorod'); };
    const away = () => { const b = make('button', 'btn', w.clear); b.type = 'button'; b.addEventListener('click', drop); return b; };

    const land = (i, at) => {
      const [title, fresh, part] = d.lands.list[i];
      pins.forEach((p) => p.classList.remove('on')); chosen = { land: i, at }; draw.choose([i]);
      const share = part < .1 ? w.tiny : fill(w.share, { n: part.toLocaleString(lang, { maximumFractionDigits: 1 }) });
      const kinds = d.kinds.filter((k) => k.lands.includes(i)), row = make('div', 'atlas-kinds');
      for (const k of kinds.slice(0, 12)) {
        const b = make('button', 'atlas-kind'), m = make('img'); b.type = 'button'; m.src = k.thumb; m.width = 100; m.height = 56; m.alt = ''; m.loading = 'lazy';
        b.append(m, make('span', '', k.name)); b.addEventListener('click', () => document.dispatchEvent(new CustomEvent('album', { detail: k.key }))); row.append(b);
      }
      const tools = make('div', 'atlas-row'); tools.append(away());
      const view = d.views.list[i];
      if (view) {
        const body = make('div', 'atlas-place'), img = make('img'), text = make('div');
        img.src = d.views.file.replace('{}', view); img.width = 640; img.height = 360; img.alt = '';
        text.append(make('h3', '', title), make('p', '', share), make('p', '', fresh ? w.fresh : w.old), tools); body.append(img, text);
        const under = make('p', 'atlas-may', kinds.length ? w.stand : w.empty); show(kinds.length ? [body, under, row] : [body, under]);
      } else tell(title, [`${share} ${fresh ? w.fresh : w.old}`, kinds.length ? w.stand : w.empty], kinds.length ? [row, tools] : [tools]);
      move({ dim: 1, ...(at && cam.zoom > 1.05 ? { spot: [at[0] - .5, at[1] - .5] } : {}) }, 300);
    };
    const visit = (key) => {
      const p = d.places[key], pin = pins.find((q) => q.dataset.place === key);
      if (!p.on.includes(name)) turn(p.on[0]);
      pins.forEach((q) => q.classList.toggle('on', q === pin)); chosen = { pin }; draw.choose(null);
      const body = make('div', 'atlas-place'), img = make('img'), text = make('div'), way = make('p');
      img.src = p.photo; img.width = 300; img.height = 169; img.alt = p.alt;
      if (p.far) way.append(fill(w.way, { n: count(p.far, 'blocks'), side: p.side }), ' ');
      if (p.mark) way.append(w.mark, ' ', make('code', '', `/mark ${p.mark}`), '.');
      const a = make('a', '', p.link); a.href = p.href;
      const more = make('p'); more.append(a);
      text.append(make('h3', '', p.name), make('p', '', p.text), way, more); body.append(img, text); show([body]);
      move({ dim: 0, ...(cam.zoom > 1.05 ? { spot: spot(p).map((v) => v - .5) } : {}) }, 320);
    };
    const lands = (list, title) => {
      if (!list.length) return;
      if (name !== 'world') turn('world');
      pins.forEach((p) => p.classList.remove('on')); chosen = { lands: list }; draw.choose(list);
      const part = list.reduce((s, i) => s + d.lands.list[i][2], 0), names = list.slice().sort((a, b) => d.lands.list[b][2] - d.lands.list[a][2]).map((i) => d.lands.list[i][0]);
      const uniq = [...new Set(names)], text = uniq.length > 9 ? fill(w.andmore, { list: uniq.slice(0, 8).join(', '), n: count(uniq.length - 8, 'lands') }) : `${uniq.join(', ')}.`;
      const tools = make('div', 'atlas-row'); tools.append(away());
      tell(title, [fill(w.may, { n: Math.max(1, Math.round(part)) }), text], [tools]);
      move({ dim: 1, zoom: 1, spot: [0, 0] }, 420);
      root.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    };

    const turn = async (to) => {
      if (busy || to === name && draw.has(to)) return;
      busy = true; view.setAttribute('aria-busy', 'true');
      try {
        if (!draw.has(to)) { const m = d.maps[to], [img, high] = await Promise.all([picture(m.map), cells(m.heights)]); draw.add(to, img, high); }
        const first = name === to; name = to; draw.use(to);
        all('[data-map]', root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.map === to)));
        pins.forEach((p) => { p.hidden = !d.places[p.dataset.place].on.includes(to); });
        cam.zoom = 1; cam.spot = [0, 0];
        if (!first) { if (chosen?.pin?.hidden || chosen?.lands) drop(); goal = null; cam.grow = calm.matches ? 1 : .15; move({ grow: 1, zoom: 1, spot: [0, 0] }, 620); }
        ask();
      } finally { busy = false; view.removeAttribute('aria-busy'); }
    };

    const size = () => { const r = view.getBoundingClientRect(); if (!r.width) return; cam.room = r.width < 460 ? .84 : .9; draw.size(r.width, r.height); ask(); };
    const local = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const name2 = (e) => {
      const p = local(e), i = held?.moved ? -1 : landAt(draw.ray(...p));
      tip.hidden = i < 0; if (i < 0) return;
      tip.textContent = d.lands.list[i][0]; const wide = tip.offsetWidth, r = view.clientWidth;
      tip.style.translate = `${Math.round(clamp(p[0] + 14, 0, r - wide - 2))}px ${Math.round(Math.max(0, p[1] - 34))}px`;
    };
    view.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('a, button')) return; held = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, spot: cam.spot, slide: cam.zoom > 1.05 && !e.shiftKey, moved: false, id: e.pointerId }; });
    view.addEventListener('pointermove', (e) => {
      if (held && held.id === e.pointerId) {
        const x = e.clientX - held.x, y = e.clientY - held.y;
        if (!held.moved && Math.hypot(x, y) > 5) { held.moved = true; if (!draw.flat) { view.setPointerCapture(e.pointerId); view.classList.add('held'); } tip.hidden = true; }
        if (held.moved && !draw.flat) { 
          if (goal) { cam.grow = goal.to.grow; dim = goal.to.dim; goal = null; }
          if (held.slide) { const go = draw.slide(x, y); cam.spot = [0, 1].map((i) => clamp(held.spot[i] + go[i], -.5, .5)); }
          else { cam.yaw = held.yaw + x * .0075; cam.pitch = clamp(held.pitch + (e.pointerType === 'touch' ? 0 : y * .006), .36, 1.5); }
          ask();
        }
      } else if (e.pointerType === 'mouse' && !e.target.closest('a, button')) name2(e); else tip.hidden = true;
    });
    view.addEventListener('pointerleave', () => { tip.hidden = true; });
    view.addEventListener('pointercancel', () => { held = null; view.classList.remove('held'); });
    view.addEventListener('pointerup', (e) => {
      const was = held; held = null; view.classList.remove('held');
      if (!was || was.moved) { if (was) label(); return; }
      const at = draw.ray(...local(e)), i = landAt(at);
      if (i < 0 || chosen?.land === i) { if (chosen) drop(); } else land(i, at);
    });
    canvas.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: ['yaw', .26], ArrowRight: ['yaw', -.26], ArrowUp: ['pitch', .16], ArrowDown: ['pitch', -.16] }[e.key];
      if (!step || draw.flat) return;
      e.preventDefault(); const was = goal?.to[step[0]] ?? cam[step[0]]; move({ [step[0]]: step[0] === 'pitch' ? clamp(was + step[1], .36, 1.5) : was + step[1] }, 260);
    });
    pins.forEach((p) => p.addEventListener('click', (e) => { e.preventDefault(); visit(p.dataset.place); }));
    all('[data-map]', root).forEach((b) => b.addEventListener('click', () => turn(b.dataset.map)));
    const nearer = (by) => {
      const was = goal?.to.zoom ?? cam.zoom, zoom = clamp(was * by, 1, d.maps[name].most), at = chosen?.pin ? spot(d.places[chosen.pin.dataset.place]) : chosen?.at;
      move({ zoom, spot: zoom < 1.05 ? [0, 0] : was < 1.05 && at ? at.map((v) => v - .5) : cam.spot }, 320);
    };
    all('[data-zoom]', root).forEach((b) => b.addEventListener('click', () => nearer(b.dataset.zoom === 'in' ? 1.5 : 1 / 1.5)));
    view.addEventListener('wheel', (e) => { if (e.ctrlKey && !draw.flat) { e.preventDefault(); nearer(e.deltaY < 0 ? 1.25 : .8); } }, { passive: false });
    rose.addEventListener('click', () => { const full = Math.round(cam.yaw / Math.PI / 2) * Math.PI * 2; move({ yaw: full, pitch: Math.abs(cam.yaw - full) < .05 ? (cam.pitch > 1.2 ? HOME.pitch : 1.5) : HOME.pitch }, 420); });

    ground = await cells(d.files.lands).catch(() => null);
    let ready = false;
    if (draw && ground) try {
      const m = d.maps.world, [tiles, img, high] = await Promise.all([picture(d.files.wall), picture(m.map), cells(m.heights)]);
      draw.common(ground, tiles); draw.add('world', img, high); draw.use('world'); ready = true;
    } catch (e) { ready = false; }
    const plain = () => { const c = make('canvas'); canvas.remove(); draw = flat(view, c); draw.ground(ground); draw.use(name); if (chosen?.land >= 0) draw.choose([chosen.land]); else if (chosen?.lands) draw.choose(chosen.lands); };
    const dress = () => { root.classList.toggle('plain', draw.flat); root.classList.toggle('relief', !draw.flat); all('[data-relief]', root).forEach((n) => { n.hidden = draw.flat; }); size(); };
    if (!ready) plain();
    wake(root); dress(); new ResizeObserver(size).observe(view);
    visit('gorod'); goal = null;
    document.addEventListener('atlas', (e) => lands(e.detail.lands, e.detail.title));
    if (early) { const e = early; early = null; lands(e.lands, e.title); } else if (!draw.flat && !calm.matches) { cam.yaw = 0; cam.pitch = 1.5; cam.grow = .02; move(HOME.yaw ? { ...HOME, grow: 1 } : { grow: 1 }, 1300); }
    canvas.addEventListener('webglcontextlost', () => { goal = null; plain(); dress(); });
  };

  for (const root of all('[data-atlas]')) {
    const go = () => { eye.disconnect(); document.removeEventListener('atlas', call); start(root).catch(() => {}); };
    const call = (e) => { early = e.detail; go(); };
    const eye = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) go(); }, { rootMargin: '300px' });
    eye.observe(root); document.addEventListener('atlas', call);
  }
})();
