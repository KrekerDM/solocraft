(() => {
  'use strict';
  const { Industry } = window, root = document.querySelector('[data-fires]');
  if (!Industry || !root) return;
  const { norm, cross, sub, clamp, mul, place, spin, still, STRIDE, DIR } = Industry, { VERT, LIGHT } = Industry.shade;
  const TAG = document.currentScript.src.split('?')[1], HOME = new URL('.', document.currentScript.src).href;
  const file = (f) => HOME + f + (TAG ? '?' + TAG : ''), $ = (q) => root.querySelector(q), $$ = (q) => [...root.querySelectorAll(q)];
  const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', REACH = [12, 20, 32], APART = 48, MOST = 8, TILE = 16;
  const words = JSON.parse(root.dataset.fires), rules = new Intl.PluralRules(document.documentElement.lang);
  const count = (n, forms) => { const f = forms.split('|'), k = { one: 0, few: 1, many: 2, other: f.length - 1 }[rules.select(n)]; return n.toLocaleString(document.documentElement.lang).replace(/\u00a0/g, '\u202f') + '\u00a0' + f[Math.min(k, f.length - 1)]; };

  const FRAG = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform float uSlice, uLow; uniform vec4 uTint, uDye, uFires[${MOST}], uPlot;
in vec2 vUv; flat in vec3 vTex; flat in vec4 vRect; in vec3 vNor; in vec3 vLit; in vec4 vSun; in vec3 vPos;
out vec4 oCol;${LIGHT}
void main() {
  if (vPos.z > uSlice || vPos.y < uLow) discard;
  vec4 c = textureGrad(uTex, vec3(clamp(vUv, vRect.xy, vRect.zw), vTex.x), dFdx(vUv), dFdy(vUv));
  if (c.a < .5) discard;
  c.rgb /= c.a;
  vec3 n = normalize(vNor), cell = floor(vPos - n * .02) + .5;
  float warm = 0., near = 0.;
  for (int i = 0; i < ${MOST}; i++) {
    if (uFires[i].w <= 0.) continue;
    float d = distance(cell, uFires[i].xyz);
    if (d <= uFires[i].w) warm = 1.;
    near = max(near, exp(-d * .17));
  }
  float face = min(n.x * n.x * .62 + n.y * n.y * ((3. + n.y) / 4.) + n.z * n.z * .82, 1.);
  float open = vLit.y > 1.5 || dot(n, uSun) < .02 ? 1. : sun(vSun);
  vec3 lamp = mix(vec3(.34, .42, .74), vec3(1.04, .92, .72), warm) + vec3(.9, .55, .2) * near;
  if (uDye.a > .5) lamp = max(lamp, vec3(.7, .76, .88));
  vec3 col = c.rgb * uDye.rgb * face * vLit.x * mix(.6, 1., open) * lamp;
  if (vLit.y > .5 && vLit.y < 1.5) col = c.rgb * 1.08;
  vec2 k = abs(cell.xz - uPlot.xy) - uPlot.zw;
  if (vLit.z > .5 && n.y > .5 && max(k.x, k.y) > -1. && max(k.x, k.y) < 0.) col = min(k.x, k.y) > -2. ? vec3(1., .86, .52) : mix(col, vec3(.96, .74, .2), .8);
  oCol = vec4(min(mix(col, uTint.rgb, uTint.a), vec3(1.)), 1.);
}`;
  const DEPTH = `#version 300 es
precision highp float; precision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uSlice, uLow;
in vec2 vUv; flat in vec3 vTex; flat in vec4 vRect; in vec3 vNor; in vec3 vLit; in vec4 vSun; in vec3 vPos;
void main() { if (vPos.z > uSlice || vPos.y < uLow || texture(uTex, vec3(clamp(vUv, vRect.xy, vRect.zw), vTex.x)).a < .5) discard; }`;

  class Land extends Industry.Stage {
    constructor(sheet, n) {
      super(TILE);
      this.prog = this.program(VERT, FRAG);
      this.depth = this.program(VERT, DEPTH);
      this.slice = 1e6; this.low = -1e6; this.fires = new Float32Array(MOST * 4); this.plot = [0, 0, 0, 0];
      const gl = this.gl, cv = document.createElement('canvas'), cx = cv.getContext('2d');
      cv.width = cv.height = TILE;
      this.array = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.array);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 5, gl.RGBA8, TILE, TILE, n);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      for (let i = 0; i < n; i++) {
        cx.clearRect(0, 0, TILE, TILE);
        cx.drawImage(sheet, i % 16 * TILE, (i >> 4) * TILE, TILE, TILE, 0, 0, TILE, TILE);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TILE, TILE, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      }
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      for (const [p, v] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl['TEXTURE_' + p], gl[v]);
    }

    render(s, w, h) {
      const gl = this.gl;
      for (const p of [this.depth, this.prog]) { gl.useProgram(p.p); gl.uniform1f(p.u.uSlice, this.slice); gl.uniform1f(p.u.uLow, this.low); }
      gl.uniform4fv(this.prog.u['uFires[0]'], this.fires);
      gl.uniform4fv(this.prog.u.uPlot, this.plot);
      return super.render(s, w, h);
    }
  }

  const FACE = [[[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]], [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]], [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
    [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]]];
  const UV = [[0, 0], [0, 1], [1, 1], [1, 0]], DARK = [.5, .68, .85, 1];

  class Quads {
    constructor(n = 4096) { this.a = new Float32Array(n * 4 * STRIDE); this.n = 0; }
    face(side, lo, hi, tile, { light = [1, 1, 1, 1], glow = 0, ground = 0, shift = 0, whole = false } = {}) {
      if (this.n + 4 * STRIDE > this.a.length) { const a = new Float32Array(this.a.length * 2); a.set(this.a); this.a = a; }
      const u = side === 4 || side === 5 ? [lo[0], lo[2], hi[0], hi[2]] : [lo[side & 1 ? 2 : 0], 1 - hi[1], hi[side & 1 ? 2 : 0], 1 - lo[1]];
      const b = [0, 0, 1, 1], e = .5 / TILE;
      if (!whole) for (const i of [0, 1]) { const w = Math.min(1, u[i + 2] - u[i]), at = u[i] - Math.floor(u[i] + 1e-6); b[i] = w > .999 ? 0 : clamp(at, 0, 1); b[i + 2] = Math.min(1, b[i] + w); }
      const n = DIR[side], turn = light[0] + light[2] < light[1] + light[3] ? [1, 2, 3, 0] : [0, 1, 2, 3];
      for (const i of turn) {
        const c = FACE[side][i], t = UV[i];
        this.a.set([lo[0] + c[0] * (hi[0] - lo[0]), lo[1] + c[1] * (hi[1] - lo[1]), lo[2] + c[2] * (hi[2] - lo[2]) + shift, b[t[0] * 2], b[t[1] * 2 + 1], tile, 1, 0, b[0] + e, b[1] + e, b[2] - e, b[3] - e, n[0], n[1], n[2], light[i], glow, ground], this.n);
        this.n += STRIDE;
      }
    }
    get list() { return this.a.subarray(0, this.n); }
  }

  class World {
    constructor(d) {
      Object.assign(this, d);
      const { n, low, high, land, blocks } = d, tall = high - low, v = this.v = new Uint8Array(n * n * tall), code = {};
      [...SIGNS].forEach((c, i) => { code[c] = i; });
      for (let z = 0, i = 0; z < n; z++) for (let x = 0; x < n; x++) for (let y = 0; y < tall; i += 2) {
        const id = code[land[i]], k = code[land[i + 1]];
        if (id) for (let j = 0; j < k; j++) v[((y + j) * n + z) * n + x] = id;
        y += k;
      }
      const is = (f) => blocks.map((b, i) => i > 0 && f(b[0], b));
      this.leaf = is((s) => s.endsWith('_leaf')); this.full = is((s, b) => !b[3]); this.soil = is((s) => /^(grass|path|sand|gravel|dirt|stone|slate|cobble)$/.test(s)); this.wet = is((s) => s === 'water');
      this.floor = is((s, b) => /^(path|farm)$/.test(s) || !b[3] && !/_leaf$|^(oak|spruce|birch|roof|window|planks)$/.test(s));
      this.ground = new Int8Array(n * n); this.roof = new Int8Array(n * n); this.meadow = []; this.caves = [];
      const [hx, hz, hx2, hz2] = this.house;
      for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
        const i = z * n + x;
        let y = high - 1, id;
        while (y > low && (!(id = this.at(x, y, z)) || this.leaf[id])) y--;
        this.roof[i] = y + 1;
        while (y > low && !this.soil[id = this.at(x, y, z)] && !this.wet[id]) y--;
        this.ground[i] = x > hx && x < hx2 && z > hz && z < hz2 ? 1 : y + 1;
        const g = this.ground[i];
        if (g > -3 && this.soil[this.at(x, g - 1, z)] && !this.at(x, g, z) && !this.at(x, g + 1, z)) this.meadow.push([x, g, z]);
        for (let c = low + 1; c < g - 4; c++) if (this.full[this.at(x, c - 1, z)] && !this.at(x, c, z) && !this.at(x, c + 1, z)) this.caves.push([x, c, z]);
      }
    }
    at(x, y, z) { const { n, low, high } = this; return x < 0 || z < 0 || x >= n || z >= n || y < low || y >= high ? 0 : this.v[((y - low) * n + z) * n + x]; }
    stand(x, y, z) {
      for (const dy of [0, 1, -1]) if (this.floor[this.at(x, y + dy - 1, z)] && !this.at(x, y + dy, z) && !this.at(x, y + dy + 1, z)) return y + dy;
      return null;
    }

    mesh() {
      const { n, low, high, blocks, full, leaf } = this, q = new Quads(24000), AXIS = [[0, 1], [2, 1], [0, 1], [2, 1], [0, 2], [0, 2]];
      for (let y = low; y < high; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
        const id = this.at(x, y, z);
        if (!id) continue;
        const [, faces, glow, boxes] = blocks[id], here = [x, y, z];
        for (let s = 0; s < 6; s++) {
          const [dx, dy, dz] = DIR[s], next = this.at(x + dx, y + dy, z + dz);
          if (full[next] || s === 5 && y === low) continue;
          if (!boxes) {
            const light = FACE[s].map((c) => {
              const [a, b] = AXIS[s], p = [x + dx, y + dy, z + dz], da = c[a] * 2 - 1, db = c[b] * 2 - 1;
              const i = p.slice(), j = p.slice(), k = p.slice();
              i[a] += da; j[b] += db; k[a] += da; k[b] += db;
              const u = full[this.at(...i)], v = full[this.at(...j)];
              return DARK[u && v ? 0 : 3 - (u ? 1 : 0) - (v ? 1 : 0) - (full[this.at(...k)] ? 1 : 0)];
            });
            q.face(s, here, [x + 1, y + 1, z + 1], faces[s], { light, glow, ground: leaf[id] || y < this.ground[z * n + x] - 1 ? 0 : 1 });
          } else if (next !== id || s === 4) for (const [a, b, c, d, e, f] of boxes) q.face(s, [x + a, y + b, z + c], [x + d, y + e, z + f], faces[s], { glow, ground: 1 });
        }
      }
      return q.list;
    }

    wall(k) {
      const q = new Quads(2048);
      for (let y = this.low; y < this.high; y++) for (let x = 0; x < this.n; x++) { const id = this.at(x, y, k); if (this.full[id]) q.face(2, [x, y, k], [x + 1, y + 1, k + 1], this.blocks[id][1][2], { glow: this.blocks[id][2] || 2, shift: .004 }); }
      return q.list;
    }
  }

  const KINDS = ['zombie', 'zombie', 'skeleton', 'creeper', 'spider'], pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  class Guest {
    constructor(world, cell, kind, tick) { Object.assign(this, { world, kind, at: cell.slice(), pos: [cell[0] + .5, cell[1], cell[2] + .5], yaw: Math.random() * 6.28, turn: 0, born: tick, dies: tick + 190 + Math.random() * 190, way: null }); this.face = this.yaw; }
    step(tick) {
      if (tick - this.born < 12) return;
      if (!this.way && Math.random() < .05) this.go(pickOne([0, 1, 2, 3]));
      if (this.way) {
        const w = this.way;
        w.k += .075;
        const k = Math.min(1, w.k), up = w.to[1] - w.from[1];
        this.pos = [w.from[0] + (w.to[0] - w.from[0]) * k + .5, w.from[1] + (up > 0 ? up * Math.min(1, k * 2.4) : up * Math.max(0, k * 2 - 1)) + Math.abs(Math.sin(k * Math.PI * 2)) * .07, w.from[2] + (w.to[2] - w.from[2]) * k + .5];
        if (k === 1) { this.at = w.to; this.way = null; if (Math.random() < .78) this.go(w.side); }
      }
      this.yaw += Math.atan2(Math.sin(this.face - this.yaw), Math.cos(this.face - this.yaw)) * .25;
    }
    go(side) {
      const [dx, , dz] = DIR[side], [x, y, z] = this.at, up = this.world.stand(x + dx, y, z + dz);
      if (up === null) return;
      this.face = [0, -Math.PI / 2, Math.PI, Math.PI / 2][side];
      this.way = { from: this.at, to: [x + dx, up, z + dz], k: 0, side };
    }
  }

  async function start() {
    const get = async (f) => { const r = await fetch(file(f)); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }, sheet = new Image();
    sheet.src = file('home.png');
    const [data, book] = await Promise.all([get('home.json'), get('plans.json'), sheet.decode()]);
    const world = new World(data), land = new Land(sheet, data.tiles), N = data.n, MID = N / 2, box = $('.fires-view'), cv = document.createElement('canvas');
    const pieces = {}, mesh = (list) => land.mesh(list, []);
    for (const [name, parts] of Object.entries(data.mobs)) {
      const q = new Quads(48);
      for (const [a, b, c, d, e, f, tiles] of parts) for (let s = 0; s < 6; s++) q.face(s, [a / 16, b / 16, c / 16], [d / 16, e / 16, f / 16], tiles[s], { whole: true });
      pieces[name] = mesh(q.list);
    }
    const body = mesh(world.mesh()), top = (x, z) => world.ground[clamp(z, 0, N - 1) * N + clamp(x, 0, N - 1)];
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', $('.fires-view img')?.alt || ''); cv.tabIndex = 0;

    const state = { w: 48, d: 32, fires: [], active: 0, cut: false, own: false };
    let guests = [], wall = null, wallAt = null, clock = -1, tellUntil = 0, aim = null;
    const heart = (f) => [f.x + .5, top(f.x, f.z) + .5, f.z + .5], bounds = () => [MID - state.w / 2, MID - state.d / 2, MID + state.w / 2, MID + state.d / 2];
    const safe = ([x, y, z]) => state.fires.some((f) => { const c = heart(f); return Math.hypot(x + .5 - c[0], y - c[1], z + .5 - c[2]) <= REACH[f.t - 1]; });
    const clear = (x, z, but) => state.fires.every((f) => { if (f === but) return true; const a = heart(f), b = heart({ x, z }); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > APART; });
    const inside = ([x, , z]) => { const [a, b, c, d] = bounds(); return x >= a && x < c && z >= b && z < d; };
    const tell = (text) => { $('.fires-bar').textContent = text; tellUntil = performance.now() + 3200; setTimeout(() => { if (performance.now() >= tellUntil - 60) $('.fires-bar').textContent = ''; }, 3260); };

    const PLAN = { yaw: Math.PI - .62, pitch: .66, zoom: 1.13, lift: -2.5, deep: 0, low: -7 }, CUT = { yaw: Math.PI, pitch: .17, lift: -7, low: data.low }, now = { ...PLAN };
    const whole = () => view.far * Math.tan(.2) / Math.max((MID + 2) * cv.clientHeight / cv.clientWidth, 28);
    const view = new Industry.View(cv, {
      stage: land, yaw: PLAN.yaw, pitch: PLAN.pitch, zoom: PLAN.zoom, low: .12, margin: 1, floor: false, box: [[0, -7, 0], [N, 7, N]],
      before: (v, tick) => {
        land.fires.fill(0);
        state.fires.forEach((f, i) => land.fires.set([...heart(f), REACH[f.t - 1]], i * 4));
        land.plot = [MID, MID, state.w / 2, state.d / 2];
        const a = state.fires[state.active], k = state.cut && a ? a.z : null;
        if (k !== wallAt) { if (wall) land.free(wall); wall = k === null ? null : mesh(world.wall(k)); wallAt = k; guests = guests.filter((g) => !g.deep); }
        land.slice = k === null ? 1e6 : k + 1.006;
        if (aim) {
          let far = 0;
          now.yaw = v.yaw; now.pitch = v.pitch;
          for (const p in aim) { const d = aim[p] - now[p]; now[p] = still.matches ? aim[p] : now[p] + d * .16; far = Math.max(far, Math.abs(d) / (p === 'low' || p === 'lift' || p === 'deep' ? 9 : 1)); }
          if (far < .004) { Object.assign(now, aim); aim = null; }
          v.yaw = now.yaw; v.pitch = now.pitch; v.zoom = now.zoom; v.shift = [0, now.lift, now.deep];
        }
        land.low = now.low;
        night(tick);
      },
      after: () => { stars(); mark(); if (aim) requestAnimationFrame(() => view.touch()); },
      tap: () => cv.focus({ preventScroll: true }),
    });

    const spare = (deep) => { const list = deep ? world.caves : world.meadow; for (let i = 0; i < 24; i++) { const c = pickOne(list); if (!safe(c) && (!deep || c[2] <= wallAt && c[2] > wallAt - 9) && !guests.some((g) => Math.hypot(g.pos[0] - c[0], g.pos[2] - c[2]) < 4)) return c; } return null; };
    const night = (tick) => {
      const want = 40;
      if (still.matches) { guests = guests.filter((g) => !safe(g.at)); for (let i = guests.length; i < want * (wall ? 1.4 : 1); i++) { const deep = wall && i % 3 === 0, c = spare(deep); if (c) guests.push(Object.assign(new Guest(world, c, pickOne(KINDS), -99), { deep })); } return; }
      if (clock < 0) { clock = tick; for (let i = 0; i < want; i++) { const c = spare(false); if (c) guests.push(new Guest(world, c, pickOne(KINDS), tick - 20 - Math.random() * 120)); } }
      for (let n = Math.min(4, tick - clock); n > 0; n--) for (const g of guests) g.step(tick);
      clock = tick;
      guests = guests.filter((g) => tick < g.dies + 8);
      for (const deep of wall ? [false, true] : [false]) if (guests.filter((g) => !!g.deep === deep).length < (deep ? 14 : want) && Math.random() < .3) { const c = spare(deep); if (c) guests.push(Object.assign(new Guest(world, c, pickOne(KINDS), tick), { deep })); }
    };

    const spark = (out, p, w, h, c) => {
      const { eye, mid } = view.cam, f = norm(sub(mid, eye)), s = norm(cross(f, [0, 1, 0])), u = cross(s, f);
      const at = (a, b) => [0, 1, 2].map((i) => p[i] + s[i] * a * w + u[i] * b * h), q = [at(-.5, 0), at(.5, 0), at(.5, 1), at(-.5, 1)];
      for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i], ...c);
    };
    view.pulses = (out, tick) => {
      const hash = (i) => { const v = Math.sin(i * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
      state.fires.forEach((f, j) => {
        const c = heart(f), r = REACH[f.t - 1], n = Math.round(2 * Math.PI * r / 1.25);
        const flame = (p, i) => {
          const t = hash(i + j * 500 + Math.floor((tick + i * 3) / 5)), h = .95 + t * .4, c = [1, .5 + t * .14, .1, 1];
          spark(out, p, .82, h * .56, c); spark(out, p, .5, h * .82, c); spark(out, p, .2, h, c); spark(out, p, .4, h * .42, [1, .9, .45, 1]);
        };
        for (let i = 0; i < n; i++) {
          const a = i / n * 2 * Math.PI, x = c[0] + Math.cos(a) * r, z = c[2] + Math.sin(a) * r;
          if (x < 0 || z < 0 || x >= N || z >= N || z > land.slice) continue;
          let y = world.roof[Math.floor(z) * N + Math.floor(x)];
          if (Math.abs(y - 1 - c[1] + .5) > 8) y = c[1] + .5;
          flame([x, y + .25, z], i);
        }
        const dz = land.slice - c[2], s = r * r - dz * dz;
        if (land.slice < 1e5 && s > 0) for (let i = 0, k = Math.round(2 * Math.PI * Math.sqrt(s) / 1.25); i < k; i++) {
          const a = i / k * 2 * Math.PI, x = c[0] + Math.cos(a) * Math.sqrt(s), y = c[1] + Math.sin(a) * Math.sqrt(s);
          if (x >= 0 && x < N && y > data.low && y < world.ground[Math.floor(wallAt) * N + Math.floor(x)] - .4) flame([x, y - .4, land.slice + .12], i + 300);
        }
      });
      const [sx, sy, sz] = data.smoke;
      if (sz < land.slice) for (let i = 0; i < 5; i++) { const k = ((still.matches ? 0 : tick / 40) + i / 5) % 1; spark(out, [sx + .5 + Math.sin(i * 9 + k * 3) * .5 + k * 2, sy + k * 6, sz + .5], .7 + k, .7 + k, [.42, .46, .56, .55 * (1 - k)]); }
      for (const g of guests) if (g.pos[2] < land.slice) { const k = tick - g.born, e = tick - g.dies; if (k >= 0 && k < 12 || e >= 0) for (let i = 0; i < 5; i++) spark(out, [g.pos[0] + Math.sin(i * 2.4 + g.born) * .7, g.pos[1] + .2 + i * .34, g.pos[2] + Math.cos(i * 2.4 + g.born) * .7], .6, .6, [.72, .76, .86, .8 * (1 - (e >= 0 ? e / 8 : k / 12))]); }
    };
    const people = (tick) => guests.filter((g) => (still.matches || tick - g.born > 5 && tick < g.dies + 3) && g.pos[2] < land.slice).map((g) => ({ m: pieces[g.kind], at: mul(place(...g.pos), spin('y', g.yaw)), dye: [1.12, 1.12, 1.12, 1] }))
      .concat(data.sheep.filter(([, z]) => z < land.slice).map(([x, z], i) => ({ m: pieces.sheep, at: mul(place(x + .5, 1, z + .5), spin('y', i * 1.7 + Math.sin((still.matches ? 0 : tick) / 70 + i) * .5)), dye: [1.1, 1.1, 1.1, 0] })))
      .concat(wall ? [{ m: wall, at: place(0, 0, 0) }] : []);

    const sky = Array.from({ length: 70 }, (_, i) => [(Math.sin(i * 12.9) * 43758.5) % 1, (Math.sin(i * 78.2) * 12543.1) % 1].map(Math.abs));
    const stars = () => {
      const c = view.cx, k = cv.width / cv.clientWidth, s = Math.round(2 * k);
      c.globalCompositeOperation = 'destination-over';
      sky.forEach(([x, y], i) => { c.fillStyle = i % 4 ? '#5d6c94' : '#c3cfee'; c.fillRect(Math.round(x * cv.clientWidth) * k, Math.round(y * cv.clientHeight) * k, s, s); });
      c.globalCompositeOperation = 'source-over';
    };

    const lamps = [], corners = $$('.fires-corner'), sides = $$('.fires-side');
    const pin = (node, p, z = 1, gap = 0) => { let [x, y] = view.screen(p); if (gap) x = clamp(x, gap, box.clientWidth - gap); node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; node.style.zIndex = z; return y; };
    const half = new Map(), wide = (n) => { if (!half.get(n)) { const r = document.createRange(); r.selectNodeContents(n); half.set(n, r.getBoundingClientRect().width / 2); } return half.get(n); };
    const mark = () => {
      state.fires.forEach((f, i) => { const c = heart(f); lamps[i].hidden = c[2] > land.slice; pin(lamps[i], [c[0], c[1] + .6, c[2]], 20 + i); });
      const [a, b, c, d] = bounds();
      corners.forEach((n, i) => { const x = i & 1 ? c - 1 : a, z = i & 2 ? d - 1 : b; n.hidden = state.cut; pin(n, [x + .5, top(x, z), z + .5], 10); });
      sides.forEach((n, i) => { const [x, z] = [[MID, -4], [N + 4, MID], [MID, N + 4], [-4, MID]][i]; n.hidden = state.cut && i !== 1 && i !== 3; pin(n, state.cut ? [clamp(x, 5, N - 5), 15, wallAt] : [x, 0, z], 1, wide(n) + 6); });
    };

    const table = $('.fires-list tbody'), sliders = $$('.rule input');
    const paint = () => {
      const { fires } = state, [a, b] = bounds();
      while (lamps.length < fires.length) lamps.push(lamp());
      while (lamps.length > fires.length) lamps.pop().remove();
      table.replaceChildren(...fires.map((f, i) => {
        const tr = $('template').content.firstElementChild.cloneNode(true), cells = tr.cells;
        lamps[i].querySelector('img').src = words.lamp.replace('{n}', f.t);
        lamps[i].setAttribute('aria-label', words.fire.replace('{n}', i + 1).replace('{t}', 'I'.repeat(f.t)));
        lamps[i].classList.toggle('now', i === state.active);
        tr.classList.toggle('now', i === state.active);
        cells[0].querySelector('img').src = words.lamp.replace('{n}', f.t);
        cells[0].querySelector('b').textContent = i + 1;
        cells[0].querySelector('button').addEventListener('click', () => { state.active = i; paint(); });
        cells[1].querySelectorAll('button').forEach((n, k) => { n.setAttribute('aria-pressed', String(f.t === k + 1)); n.addEventListener('click', () => { f.t = k + 1; state.own = true; state.active = i; paint(); }); });
        cells[2].textContent = count(f.x - a, words.blocks); cells[3].textContent = count(f.z - b, words.blocks);
        cells[4].querySelector('button').hidden = fires.length < 2;
        cells[4].querySelector('button').addEventListener('click', () => { fires.splice(i, 1); state.active = 0; state.own = true; paint(); });
        return tr;
      }));
      const bare = world.meadow.filter((c) => inside(c) && !safe(c)).length, n = fires.length, up = (t) => fires.filter((f) => f.t >= t).length;
      $('.fires-sum').innerHTML = '';
      $('.fires-sum').append(words.plot.replace('{w}', state.w).replace('{d}', state.d).replace('{n}', count(state.w * state.d, words.blocks)) + ' ', Object.assign(document.createElement('b'), { textContent: bare ? words.bare.replace('{n}', count(bare, words.blocks)) : words.whole }));
      $$('[data-costs] li').forEach((li) => { const k = { iron: 4 * n, gold: 4 * n, torch: n, gem: up(2), scrap: up(3) }[li.dataset.cost]; li.hidden = !k; li.querySelector('b').textContent = k; });
      $('[data-act="again"]').hidden = !state.own;
      $('[data-act="cut"]').setAttribute('aria-pressed', String(state.cut));
      if (still.matches) guests = [];
      else for (const g of guests) if (safe(g.at)) g.dies = Math.min(g.dies, clock + 8 + Math.random() * 30);
      if (state.cut && !(aim && aim.deep === fires[state.active].z + 1 - MID)) aim = { ...CUT, yaw: view.yaw > Math.PI / 2 && view.yaw < Math.PI * 1.5 && wall ? view.yaw : CUT.yaw, zoom: whole(), deep: fires[state.active].z + 1 - MID };
      view.touch();
    };
    const plan = () => {
      const { w, d } = state, turned = d > w, list = book.plans[turned ? `${d}x${w}` : `${w}x${d}`];
      state.fires = list.map(([x, z, t]) => (turned ? { x: MID + z, z: MID + x, t } : { x: MID + x, z: MID + z, t }));
      state.active = 0; state.own = false;
    };
    const size = (w, d) => {
      const even = (v) => clamp(Math.round(v / 2) * 2, 10, 80);
      w = even(w); d = even(d);
      if (w === state.w && d === state.d && state.fires.length) return;
      Object.assign(state, { w, d });
      [w, d].forEach((v, i) => { sliders[i].value = v; sliders[i].nextElementSibling.textContent = words.axis[i] + ': ' + count(v, words.blocks); });
      plan(); paint();
    };

    const cell = (e, from, lift) => {
      const r = view.ray({ clientX: e.clientX - from[0], clientY: e.clientY - from[1] });
      if (state.cut) { const t = (wallAt + .5 - r.from[2]) / r.to[2]; return [Math.floor(r.from[0] + r.to[0] * t), wallAt]; }
      let x = 0, z = 0, y = lift;
      for (let i = 0; i < 5; i++) { const t = (y - r.from[1]) / r.to[1]; x = Math.floor(r.from[0] + r.to[0] * t); z = Math.floor(r.from[2] + r.to[2] * t); y = top(x, z) + lift; }
      return [x, z];
    };
    const hold = (node, p, lift, move, tap) => {
      let from = null, far = 0, was = null;
      node.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        const r = cv.getBoundingClientRect(), [x, y] = view.screen(p());
        node.setPointerCapture(e.pointerId); from = [e.clientX - r.left - x, e.clientY - r.top - y]; was = [e.clientX, e.clientY]; far = 0;
        node.classList.add('held');
      });
      node.addEventListener('pointermove', (e) => { if (!from) return; far = Math.max(far, Math.hypot(e.clientX - was[0], e.clientY - was[1])); if (far > 4) move(...cell(e, from, lift)); });
      const up = (e) => { if (!from) return; from = null; node.classList.remove('held'); if (e.type === 'pointerup' && far <= 4) tap?.(); };
      node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
    };
    const shift = (f, x, z) => {
      const [a, b, c, d] = bounds();
      x = clamp(x, a, c - 1); z = clamp(z, b, d - 1);
      if (x === f.x && z === f.z) return;
      if (!clear(x, z, f)) { tell(words.close); return; }
      Object.assign(f, { x, z }); state.own = true; state.active = state.fires.indexOf(f); paint();
    };
    function lamp() {
      const n = document.createElement('button');
      n.type = 'button'; n.className = 'fires-lamp'; n.append(new Image(32, 32));
      n.firstChild.alt = ''; n.firstChild.draggable = false;
      const mine = () => state.fires[lamps.indexOf(n)];
      const grow = () => { const f = mine(); state.active = lamps.indexOf(n); f.t = f.t % 3 + 1; state.own = true; tell(words.lit.replace('{n}', count(REACH[f.t - 1], words.blocks))); paint(); };
      hold(n, () => { const c = heart(mine()); return [c[0], c[1] + .6, c[2]]; }, 1.1, (x, z) => shift(mine(), x, z), grow);
      n.addEventListener('keydown', (e) => {
        const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], f = mine();
        if (k) { e.preventDefault(); shift(f, f.x + k[0], f.z + k[1]); }
      });
      n.addEventListener('click', (e) => { if (!e.detail) grow(); });
      box.append(n);
      return n;
    }
    corners.forEach((n, i) => hold(n, () => { const [a, b, c, d] = bounds(), x = i & 1 ? c - 1 : a, z = i & 2 ? d - 1 : b; return [x + .5, top(x, z), z + .5]; }, 0, (x, z) => size(Math.abs(x + .5 - MID) * 2, state.cut ? state.d : Math.abs(z + .5 - MID) * 2)));
    sliders.forEach((n, i) => n.addEventListener('input', () => size(i ? state.w : +n.value, i ? +n.value : state.d)));
    $('[data-act="again"]').addEventListener('click', () => { plan(); paint(); });
    $('[data-act="cut"]').addEventListener('click', () => { state.cut = !state.cut; if (!state.cut) aim = PLAN; paint(); });
    $('[data-act="add"]').addEventListener('click', () => {
      const [a, b, c, d] = bounds();
      let best = null;
      if (state.fires.length < MOST) for (let z = b; z < d; z += 2) for (let x = a; x < c; x += 2) {
        if (!clear(x, z)) continue;
        const f = { x, z, t: 3 }, h = heart(f), gain = world.meadow.filter((m) => inside(m) && !safe(m) && Math.hypot(m[0] + .5 - h[0], m[1] - h[1], m[2] + .5 - h[2]) <= 32).length;
        if (!best || gain > best.gain) best = { f, gain };
      }
      if (!best) { tell(words.full); return; }
      state.fires.push(best.f); state.active = state.fires.length - 1; state.own = true;
      tell(words.lit.replace('{n}', count(32, words.blocks))); paint();
    });

    view.show({ build: () => ({ mesh: body, moving: [people], lo: [0, data.low, 0], hi: [N, data.high, N], live: true }) });
    box.append(cv);
    size(48, 40); plan(); paint();
    for (const n of $$('[hidden][data-live]')) n.hidden = false;
    root.fires = { view, state, world, land, size, paint, get guests() { return guests; } };
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('live')));
  }

  const seen = new IntersectionObserver((list) => { if (list.some((q) => q.isIntersecting)) { seen.disconnect(); start().catch((e) => console.error(e)); } }, { rootMargin: '500px' });
  seen.observe(root);
})();
