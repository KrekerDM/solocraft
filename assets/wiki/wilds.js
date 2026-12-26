(() => {
  'use strict';
  const { Industry } = window, roots = [...document.querySelectorAll('[data-wild]')];
  if (!Industry || !roots.length) return;
  const { norm, cross, sub, clamp, mul, place, spin, still, frame, STRIDE, DIR } = Industry, { VERT, LIGHT } = Industry.shade;
  const TAG = document.currentScript.src.split('?')[1], HOME = new URL('.', document.currentScript.src).href, file = (f) => HOME + f + (TAG ? '?' + TAG : '');
  const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', TILE = 16, GLOWS = 6, WALK = .2159, SIZE = .9375 / 16;
  const hash = (i) => { const v = Math.sin(i * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); }, any = (a) => a[Math.floor(Math.random() * a.length)];
  const lang = document.documentElement.lang, rules = new Intl.PluralRules(lang);
  const count = (n, forms) => { const f = forms.split('|'), k = { one: 0, few: 1, many: 2, other: f.length - 1 }[rules.select(n)]; return n.toLocaleString(lang) + '\u00a0' + f[Math.min(k, f.length - 1)]; };
  const say = (text, o) => text.replace(/\{(\w+)\}/g, (_, k) => o[k]), scale = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
  const chain = (...m) => m.reduce(mul);

  const FRAG = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform float uSlice; uniform vec4 uTint, uDye, uGlows[${GLOWS}]; uniform vec3 uSky, uRay, uLamp;
in vec2 vUv; flat in vec3 vTex; flat in vec4 vRect; in vec3 vNor; in vec3 vLit; in vec4 vSun; in vec3 vPos;
out vec4 oCol;${LIGHT}
void main() {
  if (vPos.z > uSlice) discard;
  vec4 c = textureGrad(uTex, vec3(clamp(vUv, vRect.xy, vRect.zw), vTex.x), dFdx(vUv), dFdy(vUv));
  if (c.a < .5) discard;
  c.rgb /= c.a;
  vec3 n = normalize(vNor), col;
  float face = min(n.x * n.x * .62 + n.y * n.y * ((3. + n.y) / 4.) + n.z * n.z * .82, 1.);
  float open = dot(n, uSun) > .02 ? sun(vSun) : 1.;
  vec3 lamp = uLamp * vLit.y * sqrt(vLit.y);
  for (int i = 0; i < ${GLOWS}; i++) if (uGlows[i].w > 0.) { float d = distance(vPos, uGlows[i].xyz) / uGlows[i].w; lamp += uLamp * max(0., 1. - d) * max(0., 1. - d); }
  col = c.rgb * uDye.rgb * face * vLit.x * min(mix(uSky, uRay, open) * vLit.z + lamp, vec3(1.12));
  if (vLit.y > 1.5) col = c.rgb * vec3(.40, .42, .46) * vLit.x;
  else if (vLit.y > 1.1 || uDye.a > .5) col = c.rgb * uDye.rgb * 1.06;
  oCol = vec4(min(mix(col, uTint.rgb, uTint.a), vec3(1.)), 1.);
}`;
  const DEPTH = `#version 300 es
precision highp float; precision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uSlice;
in vec2 vUv; flat in vec3 vTex; flat in vec4 vRect; in vec3 vNor; in vec3 vLit; in vec4 vSun; in vec3 vPos;
void main() { if (vPos.z > uSlice || texture(uTex, vec3(clamp(vUv, vRect.xy, vRect.zw), vTex.x)).a < .5) discard; }`;

  const MOODS = {
    dusk: { sky: [.50, .47, .60], ray: [1.02, .80, .60], lamp: [1.10, .74, .36], sun: [-.62, .55, .50], back: '#4b3a44' },
    day: { sky: [.60, .66, .80], ray: [1.05, 1.02, .96], lamp: [1.05, .86, .58], sun: [-.42, .82, .46], back: '#7fa6d6' },
    wind: { sky: [.58, .64, .76], ray: [1.04, 1.0, .92], lamp: [1.05, .86, .58], sun: [-.55, .72, .34], back: '#9cc0dc' },
    night: { sky: [.35, .41, .60], ray: [.72, .80, 1.0], lamp: [.86, .78, .56], sun: [.40, .80, .44], back: '#18273d' },
  };

  let BLOCKS, FULL, PASS, EXTRA, BOOK;

  class Stage extends Industry.Stage {
    constructor(sheet, n) {
      super(TILE);
      this.prog = this.program(VERT, FRAG);
      this.depth = this.program(VERT, DEPTH);
      this.slice = 1e6; this.mood = MOODS.day; this.glows = new Float32Array(GLOWS * 4);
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
      const gl = this.gl, m = this.mood;
      for (const p of [this.depth, this.prog]) { gl.useProgram(p.p); gl.uniform1f(p.u.uSlice, this.slice); }
      const u = this.prog.u;
      gl.uniform3fv(u.uSky, m.sky); gl.uniform3fv(u.uRay, m.ray); gl.uniform3fv(u.uLamp, m.lamp); gl.uniform4fv(u['uGlows[0]'], this.glows);
      return super.render(s, w, h);
    }
  }

  const DARK = [.5, .68, .85, 1], EVEN = [1, 1, 1, 1];
  class Quads {
    constructor(n = 2048) { this.a = new Float32Array(n * 4 * STRIDE); this.n = 0; }
    add(f, x, y, z, light, k = 1 / 16) {
      if (this.n + 4 * STRIDE > this.a.length) { const a = new Float32Array(this.a.length * 2); a.set(this.a); this.a = a; }
      const p = [0, 1, 2, 3].map((i) => [f[2 + i * 5] * k + x, f[3 + i * 5] * k + y, f[4 + i * 5] * k + z]), u = [5, 10, 15, 20].map((i) => f[i] / 16), v = [6, 11, 16, 21].map((i) => f[i] / 16), e = .5 / TILE;
      let n = norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
      if (n.filter((c) => Math.abs(c) > .01).length > 1) n = [0, 1, 0];
      const rect = [Math.min(...u) + e, Math.min(...v) + e, Math.max(...u) - e, Math.max(...v) - e], sum = light.map((l) => l[0] * (l[1] + l[2] + .1));
      for (const i of sum[0] + sum[2] < sum[1] + sum[3] ? [1, 2, 3, 0] : [0, 1, 2, 3]) { this.a.set([...p[i], u[i], v[i], f[0], 1, 0, ...rect, ...n, ...light[i]], this.n); this.n += STRIDE; }
    }
    get list() { return this.a.subarray(0, this.n); }
  }

  class Place {
    constructor(d) {
      Object.assign(this, d);
      const [nx, ny, nz] = this.size = d.hi.map((v, i) => v - d.lo[i]), code = {};
      [...SIGNS].forEach((c, i) => { code[c] = i; });
      this.first = new Uint16Array(nx * ny * nz);
      for (let z = 0, i = 0; z < nz; z++) for (let x = 0; x < nx; x++) for (let y = 0; y < ny; i += 2) {
        const id = d.states[code[d.land[i]]], k = code[d.land[i + 1]];
        if (id) for (let j = 0; j < k; j++) this.first[((y + j) * nz + z) * nx + x] = id;
        y += k;
      }
      this.reset();
    }
    reset() { this.v = this.first.slice(); this.old = true; this.ways = new Map(); }
    index(x, y, z) { const [nx, ny, nz] = this.size, [a, b, c] = this.lo; x -= a; y -= b; z -= c; return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? -1 : (y * nz + z) * nx + x; }
    at(x, y, z) { const i = this.index(x, y, z); return i < 0 ? 0 : this.v[i]; }
    set(x, y, z, id) { this.v[this.index(x, y, z)] = id; this.old = true; this.ways.clear(); }

    light() {
      const { v, lo, hi, size: [nx, ny, nz] } = this, step = [-nx, 1, nx, -1, nx * nz, -nx * nz], sky = this.sky = new Uint8Array(v.length), lamp = this.lamp = new Uint8Array(v.length);
      const flow = (map, list) => {
        for (let i = 0; i < list.length; i++) {
          const at = list[i], l = map[at] - 1, x = at % nx, z = Math.floor(at / nx) % nz, y = Math.floor(at / nx / nz);
          if (l > 0) for (let s = 0; s < 6; s++) {
            const [dx, dy, dz] = DIR[s], to = at + step[s];
            if (x + dx < 0 || x + dx >= nx || y + dy < 0 || y + dy >= ny || z + dz < 0 || z + dz >= nz || FULL[v[to]] || map[to] >= l) continue;
            map[to] = l; list.push(to);
          }
        }
      };
      const above = [], near = [];
      for (let z = lo[2]; z < hi[2]; z++) for (let x = lo[0]; x < hi[0]; x++) for (let y = hi[1] - 1, l = 15; y >= lo[1]; y--) {
        const i = this.index(x, y, z), b = BLOCKS[v[i]];
        if (FULL[v[i]]) break;
        if (b && b[0].endsWith('leaves')) l = Math.max(1, l - 1);
        sky[i] = l; above.push(i);
      }
      v.forEach((id, i) => { const n = id && BLOCKS[id][2]; if (n) { lamp[i] = n; near.push(i); } });
      for (const [x, y, z, n] of this.lamps) { const i = this.index(x, y, z); lamp[i] = n; near.push(i); }
      flow(sky, above); flow(lamp, near.sort((a, b) => lamp[b] - lamp[a]));
      this.old = false;
    }

    corners(x, y, z, side, f) {
      const [dx, dy, dz] = DIR[side], p = [x + dx, y + dy, z + dz], [a, b] = [[0, 1], [2, 1], [0, 1], [2, 1], [0, 2], [0, 2]][side], move = (i, j) => { const q = p.slice(); q[a] += i; q[b] += j; return q; };
      return [0, 1, 2, 3].map((i) => {
        const da = f[2 + i * 5 + a] > 8 ? 1 : -1, db = f[2 + i * 5 + b] > 8 ? 1 : -1, all = [p, move(da, 0), move(0, db), move(da, db)], hard = all.map((c) => FULL[this.at(...c)]), shut = hard[1] && hard[2];
        let sky = 0, lamp = 0, n = 0;
        all.forEach((c, k) => { if (hard[k] || k === 3 && shut) return; const at = this.index(...c); sky += at < 0 ? 15 : this.sky[at]; lamp += at < 0 ? 0 : this.lamp[at]; n++; });
        return [DARK[shut ? 0 : 3 - hard[1] - hard[2] - hard[3]], lamp / n / 15, sky / n / 15];
      });
    }

    mesh() {
      if (this.old) this.light();
      const { lo, hi } = this, q = new Quads(8192);
      for (let y = lo[1]; y < hi[1]; y++) for (let z = lo[2]; z < hi[2]; z++) for (let x = lo[0]; x < hi[0]; x++) {
        const i = this.index(x, y, z), id = this.v[i];
        if (!id) continue;
        const [, , shine, , faces] = BLOCKS[id];
        for (const f of faces) {
          const side = f[1];
          if (side >= 0) { const [dx, dy, dz] = DIR[side]; if (FULL[this.at(x + dx, y + dy, z + dz)] || side === 5 && y < 0) continue; }
          q.add(f, x, y, z, shine ? Array(4).fill([1, 1.2, 1]) : side >= 0 ? this.corners(x, y, z, side, f) : Array(4).fill([1, this.lamp[i] / 15, this.sky[i] / 15]));
        }
      }
      return q.list;
    }

    wall(k) {
      const q = new Quads(512);
      for (let y = this.lo[1]; y < this.hi[1]; y++) for (let x = this.lo[0]; x < this.hi[0]; x++) { const id = this.at(x, y, k); if (FULL[id]) for (const f of BLOCKS[id][4]) if (f[1] === 2) q.add(f, x, y, k + .004, Array(4).fill([1, 2, 1])); }
      return q.list;
    }

    floors(x, z) {
      const key = x + ',' + z;
      if (!this.ways.has(key)) {
        const out = [];
        if (this.index(x, 0, z) >= 0) for (let y = this.lo[1]; y < this.hi[1]; y++) { const id = this.at(x, y, z), s = id ? BLOCKS[id][3] : 0; if (s && PASS[this.at(x, y + 1, z)] && PASS[this.at(x, y + 2, z)]) out.push(y + s); }
        this.ways.set(key, out);
      }
      return this.ways.get(key);
    }
    free(x, h, z) { const y = Math.floor(h + .01); return PASS[this.at(x, y, z)] || BLOCKS[this.at(x, y, z)][3] === .5 ? PASS[this.at(x, y + 1, z)] : false; }

    route(from, done) {
      const seen = new Set(), list = [[0, from[0], from[1], from[2], null]];
      while (list.length) {
        const q = list.shift(), [d, x, h, z] = q, key = x + ',' + h + ',' + z;
        if (seen.has(key)) continue;
        seen.add(key);
        if (done(x, h, z)) { const out = []; for (let n = q; n; n = n[4]) out.unshift([n[1], n[2], n[3]]); return out; }
        for (let dx = -1; dx < 2; dx++) for (let dz = -1; dz < 2; dz++) {
          if (!dx && !dz) continue;
          for (const f of this.floors(x + dx, z + dz)) {
            const up = f - h, top = Math.max(f, h);
            if (up > 1 || up < -3 || !this.free(x, top, z) || !this.free(x + dx, top, z + dz)) continue;
            if (dx && dz && (up || !this.floors(x + dx, z).includes(h) || !this.floors(x, z + dz).includes(h))) continue;
            const n = [d + Math.hypot(dx, dz) + Math.abs(up) * .4, x + dx, f, z + dz, q];
            let i = list.length;
            while (i > 0 && list[i - 1][0] > n[0]) i--;
            list.splice(i, 0, n);
          }
        }
      }
      return null;
    }

    hit({ from, to }, slice = 1e6) {
      let near = 0, far = 1e9;
      for (let a = 0; a < 3; a++) { const p = (this.lo[a] - from[a]) / to[a], q = (Math.min(this.hi[a], a === 2 ? slice : 1e6) - from[a]) / to[a]; near = Math.max(near, Math.min(p, q)); far = Math.min(far, Math.max(p, q)); }
      if (near >= far) return null;
      const at = from.map((v, a) => v + to[a] * (near + 1e-4)), cell = at.map(Math.floor), go = to.map(Math.sign), next = at.map((v, a) => (cell[a] + (go[a] > 0 ? 1 : 0) - v) / to[a]), each = to.map((v) => Math.abs(1 / v));
      let side = 4;
      for (let i = 0; i < 160; i++) {
        const id = this.at(...cell);
        if (id && !PASS[id]) return { cell, side };
        const a = next.indexOf(Math.min(...next));
        if (near + next[a] > far) return null;
        cell[a] += go[a]; next[a] += each[a]; side = [[3, 1], [5, 4], [0, 2]][a][go[a] > 0 ? 0 : 1];
      }
      return null;
    }
  }

  class Walker {
    constructor(land, x, z, yaw = 0) { this.land = land; this.put(x, z, yaw); this.held = null; this.trip = 0; this.speed = 0; this.act = null; this.nod = 0; this.on = true; }
    put(x, z, yaw) { const f = this.land.floors(x, z); this.cell = [x, f.reduce((a, b) => (Math.abs(b - 1) < Math.abs(a - 1) ? b : a), f[0] ?? 1), z]; this.pos = [x + .5, this.cell[1], z + .5]; this.yaw = this.face = yaw; this.way = null; }
    go(route, then) {
      this.act = null;
      if (still.matches || route.length < 2) { this.cell = route[route.length - 1]; this.pos = [this.cell[0] + .5, this.cell[1], this.cell[2] + .5]; this.way = null; then?.(); return; }
      this.way = { route, i: 0, k: 0, then };
    }
    look(x, z) { this.face = Math.atan2(x - this.pos[0], z - this.pos[2]); if (still.matches) this.yaw = this.face; }
    step(dt) {
      const w = this.way;
      this.speed += ((w ? 1 : 0) - this.speed) * Math.min(1, dt * .4);
      if (w) {
        let left = WALK * dt;
        while (left > 0 && this.way) {
          const a = w.route[w.i], b = w.route[w.i + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), move = Math.min(left, (1 - w.k) * len);
          w.k = Math.min(1, w.k + move / len); left -= Math.max(move, 1e-4); this.trip += move;
          const up = b[1] - a[1], y = up > .6 ? up * Math.min(1, w.k * 1.9) + Math.sin(Math.min(1, w.k) * Math.PI) * .28 : up < -.6 ? (w.k < .5 ? 0 : up * ((w.k - .5) * 2) ** 2) : up * w.k;
          this.pos = [a[0] + (b[0] - a[0]) * w.k + .5, a[1] + y, a[2] + (b[2] - a[2]) * w.k + .5];
          this.face = Math.atan2(b[0] - a[0], b[2] - a[2]);
          if (w.k > 1 - 1e-6) { w.k = 0; this.cell = b; if (++w.i >= w.route.length - 1) { this.pos = [b[0] + .5, b[1], b[2] + .5]; this.way = null; w.then?.(); } }
        }
      }
      this.yaw += Math.atan2(Math.sin(this.face - this.yaw), Math.cos(this.face - this.yaw)) * Math.min(1, dt * .45);
    }
    parts(clock) {
      if (!this.on) return [];
      const s = this.speed, t = this.trip * 2.65, idle = Math.sin(clock * .067) * .05, hold = !!this.held, a = { head: [this.nod, 0, 0], body: [0, 0, 0], leg_r: [-Math.cos(t) * 1.1 * s, 0, 0], leg_l: [Math.cos(t) * 1.1 * s, 0, 0], arm_l: [-Math.cos(t) * .8 * s - idle, 0, -.05 - idle * .5], arm_r: [Math.cos(t) * .8 * s + idle, 0, .05 + idle * .5] };
      if (hold) a.arm_r = [a.arm_r[0] * .5 - .314, 0, .05];
      this.act?.(a, clock);
      const root = chain(place(...this.pos), spin('y', this.yaw), scale(SIZE, SIZE, SIZE)), out = [];
      for (const [name, pivot, mesh] of BOOK.body) {
        const [x, y, z] = a[name], m = chain(root, place(...pivot), spin('z', z), spin('y', y), spin('x', x));
        out.push({ m: mesh, at: m, dye: this.dye });
        if (name === 'arm_r' && hold) out.push({ m: BOOK.thing(this.held), at: mul(m, BOOK.grip[{ brush: 'brush', shovel: 'shovel' }[this.held] || 'thing']), dye: this.dye });
      }
      return out;
    }
  }

  function solid(stage, tile, mask) {
    const bits = [...mask].flatMap((c) => [8, 4, 2, 1].map((b) => parseInt(c, 16) & b)), q = new Quads(64), on = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && bits[y * 16 + x], put = (p) => q.add([tile, -1, ...p.flat()], 0, 0, 0, Array(4).fill([1, 0, 1]), 1);
    put([[0, 16, 8.5, 0, 0], [0, 0, 8.5, 0, 16], [16, 0, 8.5, 16, 16], [16, 16, 8.5, 16, 0]]);
    put([[16, 16, 7.5, 16, 0], [16, 0, 7.5, 16, 16], [0, 0, 7.5, 0, 16], [0, 16, 7.5, 0, 0]]);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (!on(x, y)) continue;
      const a = 16 - y, b = 15 - y, u = x + .5, v = y + .5, side = (...p) => put(p.map((c) => [...c, u, v]));
      if (!on(x - 1, y)) side([x, a, 7.5], [x, b, 7.5], [x, b, 8.5], [x, a, 8.5]);
      if (!on(x + 1, y)) side([x + 1, a, 8.5], [x + 1, b, 8.5], [x + 1, b, 7.5], [x + 1, a, 7.5]);
      if (!on(x, y - 1)) side([x, a, 7.5], [x, a, 8.5], [x + 1, a, 8.5], [x + 1, a, 7.5]);
      if (!on(x, y + 1)) side([x, b, 8.5], [x, b, 7.5], [x + 1, b, 7.5], [x + 1, b, 8.5]);
    }
    return stage.mesh(q.list, []);
  }

  const spark = (view, out, p, w, h, c) => {
    const { eye, mid } = view.cam, f = norm(sub(mid, eye)), s = norm(cross(f, [0, 1, 0])), u = cross(s, f), at = (a, b) => [0, 1, 2].map((i) => p[i] + s[i] * a * w + u[i] * b * h), q = [at(-.5, -.5), at(.5, -.5), at(.5, .5), at(-.5, .5)];
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i], ...c);
  };

  class Scene {
    constructor(root, stage, mood, o) {
      this.root = root; this.stage = stage; this.mood = MOODS[mood]; this.name = root.dataset.wild; this.words = JSON.parse(root.dataset.words); this.land = new Place(BOOK.places[this.name]);
      this.box = root.querySelector('.wild-view'); this.line = root.querySelector('.hud-line'); this.chat = root.querySelector('.hud-chat'); this.slice = 1e6; this.glows = []; this.dust = []; this.last = 0; this.clock = 0;
      this.narrow = this.box.clientWidth < 400;
      if (this.narrow && o.room) o.room = [0, o.room[1] + .1];
      const cv = this.cv = document.createElement('canvas');
      cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', root.querySelector('.wild-view img').alt); cv.tabIndex = 0;
      this.view = new Industry.View(cv, { stage, floor: false, rate: 3, margin: 1, low: .12, sun: this.mood.sun, ...o,
        before: (v) => {
          const now = performance.now(), dt = still.matches ? 0 : Math.min(3, (now - this.last) / 50);
          this.last = now; this.clock += dt;
          this.walker.step(dt); this.each?.(dt);
          stage.mood = this.mood; stage.slice = this.slice; stage.glows.fill(0);
          this.glows.slice(0, GLOWS).forEach((g, i) => stage.glows.set(g, i * 4));
        },
        after: (v) => { this.sky(v.cx, cv.width, cv.height, cv.width / cv.clientWidth); this.over?.(v); },
        tap: (e) => { cv.focus({ preventScroll: true }); const h = this.pick(e); if (h) this.press(h, e); },
        hover: (e) => { const h = this.pick(e), c = h && this.can?.(h.cell); this.aim = c ? h.cell : null; cv.style.cursor = c ? 'pointer' : ''; this.view.touch(); },
        leave: () => { this.aim = null; this.view.touch(); } });
      this.view.pulses = (out) => {
        if (this.aim) frame(out, this.aim, this.aim.map((v) => v + 1), [0, 0, 0, .8], .012);
        this.marks?.(out);
        for (const d of this.dust) { const k = (this.clock - d.at) / d.life; if (k >= 0 && k < 1) spark(this.view, out, [d.p[0] + d.v[0] * k, d.p[1] + d.v[1] * k - (d.fall || 0) * k * k, d.p[2] + d.v[2] * k], d.size * (d.shrink ? 1 - k : 1), d.size * (d.shrink ? 1 - k : 1), [...d.c, d.shrink ? 1 : 1 - k * k]); }
        this.dust = this.dust.filter((d) => this.clock < d.at + d.life);
      };
    }
    pick(e) { return this.view.cam ? this.land.hit(this.view.ray(e), this.slice) : null; }
    show() {
      const moving = [() => this.walker.parts(this.clock), () => this.more?.() || []];
      this.view.show({ build: () => ({ mesh: this.stage.mesh(this.land.mesh(), []), moving, lo: this.land.lo, hi: this.land.hi, live: true }) });
      this.box.prepend(this.cv);
      for (const n of this.root.querySelectorAll('[data-live]')) n.hidden = false;
      for (const n of this.root.querySelectorAll('[data-plain]')) n.hidden = true;
      this.root.wild = this;
      requestAnimationFrame(() => requestAnimationFrame(() => { this.root.classList.add('live'); this.root.dispatchEvent(new Event('ready')); }));
    }
    redraw() { if (this.view.scene) this.view.rebuild(); }
    tell(text, hot = false) { this.line.textContent = text; this.line.toggleAttribute('data-hot', hot); }
    speak(text) { this.chat.textContent = text; }
    puff(n, make) { if (!still.matches) for (let i = 0; i < n; i++) this.dust.push({ at: this.clock, life: 14, size: .1, v: [0, 0, 0], ...make(i) }); }
    sky(c, w, h) { c.globalCompositeOperation = 'destination-over'; this.back?.(c, w, h); c.fillStyle = this.mood.back; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; }
    reach(cell, then, far = 1.6, tall = 2.1) {
      const [x, y, z] = cell, near = (a, h, c) => { const d = Math.hypot(a - x, c - z); return d <= far && d > .5 && Math.abs(h - y - .5) <= tall; };
      const way = this.land.route(this.walker.cell, near);
      if (!way) return false;
      this.walker.go(way, () => { this.walker.look(x + .5, z + .5); then?.(); });
      return true;
    }
    walk([x, y, z]) {
      const way = this.land.route(this.walker.cell, (a, h, c) => a === x && c === z && Math.abs(h - y - 1) < 1.1) || this.land.route(this.walker.cell, (a, h, c) => Math.hypot(a - x, c - z) < 2 && Math.abs(h - y - 1) < 2);
      if (way) this.walker.go(way);
      return !!way;
    }
    act(name, f) { this.root.querySelector(`[data-act="${name}"]`)?.addEventListener('click', f); }
  }

  const crumbs = (s, cell, n, colors, up = .5) => s.puff(n, () => ({ p: [cell[0] + .5 + (Math.random() - .5) * .8, cell[1] + 1, cell[2] + .5 + (Math.random() - .5) * .8], v: [(Math.random() - .5) * 1.4, up + Math.random() * .6, (Math.random() - .5) * 1.4], fall: 1.5, size: .09 + Math.random() * .07, c: any(colors), shrink: true, life: 9 + Math.random() * 8 }));

  function ashes(root, stage) {
    const s = new Scene(root, stage, 'dusk', { yaw: 2.5, pitch: .66, zoom: 1.36, room: [0, .1], box: [[-10, 0, -9], [11, 5, 10]] }), { land, words } = s, w = s.walker = new Walker(land, 3, 5, Math.PI);
    const bar = [...root.querySelectorAll('.wild-slot')], card = root.querySelector('.lore');
    let day, busy = false, told = -99;
    w.held = 'brush';
    const mound = ([x, y, z]) => land.mounds.findIndex((m) => m[0] === x && m[2] === z && Math.abs(m[1] - y) < 1);
    const bag = () => {
      const list = [['brush', 1], ...day.bag];
      bar.forEach((n, i) => { const [key, k] = list[i] || []; n.hidden = !key; n.firstElementChild.style.setProperty('--i', key ? words.order.indexOf(key) : 0); n.lastElementChild.textContent = k > 1 ? k : ''; });
    };
    const fresh = () => {
      land.reset(); land.mounds.forEach((m) => land.set(...m, EXTRA.gravel0));
      day = { heir: Math.floor(Math.random() * land.mounds.length), bag: [], left: land.mounds.map(() => 0), found: false };
      day.thing = any(words.things); day.family = any(words.families);
      card.hidden = true; busy = false; w.act = null; w.nod = 0; s.speak(''); s.tell(words.hello); told = s.clock + 50; bag(); s.redraw();
    };
    const got = (key, n) => { const old = day.bag.find((b) => b[0] === key); if (old) old[1] += n; else day.bag.push([key, n]); bag(); };
    const brush = (i) => {
      const m = land.mounds[i];
      if (busy || day.left[i] > 9) return;
      busy = true; w.nod = .5;
      w.act = (a, t) => { a.arm_r = [-.75 + Math.sin(t * .9) * .09, 0, .12 + Math.sin(t * .9) * .3]; a.arm_l[0] = -.2; };
      const stroke = () => {
        if (!busy) return;
        const k = ++day.left[i];
        crumbs(s, m, 7, [[.42, .40, .40], [.34, .32, .32], [.55, .52, .50]], .2);
        if (k > 9) {
          land.set(...m, EXTRA.gravel); busy = false; w.act = null; w.nod = 0;
          if (i === day.heir) {
            day.found = true; got(day.thing.item, 1); s.tell(''); s.speak(say(words.found, { thing: day.thing.name }));
            card.hidden = false; card.children[0].textContent = day.thing.name; card.children[1].textContent = say(words.lore, { family: day.family });
          } else { const key = any(words.ash), n = 1 + Math.floor(Math.random() * 3); got(key, n); }
          s.redraw();
        } else {
          const look = k < 3 ? 1 : k < 6 ? 2 : 3;
          if (land.at(...m) !== EXTRA['gravel' + look]) { land.set(...m, EXTRA['gravel' + look]); s.redraw(); }
          if (still.matches) stroke(); else next = s.clock + 6;
        }
      };
      let next = s.clock + 6;
      s.beat = () => { if (busy && s.clock >= next) stroke(); };
      if (still.matches) stroke();
    };
    s.can = (cell) => mound(cell) >= 0 && day.left[mound(cell)] < 10 || land.floors(cell[0], cell[2]).length > 0;
    s.press = ({ cell }) => {
      const i = mound(cell);
      busy = false; w.act = null; w.nod = 0;
      if (i >= 0 && day.left[i] < 10) s.reach(land.mounds[i], () => brush(i)); else s.walk(cell);
      if (still.matches) { hint(true); s.view.touch(); }
    };
    const heat = () => { const m = land.mounds[day.heir], h = Math.hypot(w.pos[0] - m[0] - .5, w.pos[2] - m[2] - .5); return words.hot.findIndex(([d]) => d === null || h < d); };
    const hint = (now) => {
      if (day.found || !now && s.clock < told) return;
      told = s.clock + 20;
      const k = heat(), feet = [w.pos[0], w.pos[1] + .1, w.pos[2]], some = (n, f) => s.puff(n, () => ({ p: [feet[0] + (Math.random() - .5) * 1.2, feet[1], feet[2] + (Math.random() - .5) * 1.2], ...f() }));
      s.tell(say(words.line, { word: words.hot[k][1] }), k < 2);
      if (k < 2) { some(k ? 6 : 12, () => ({ v: [0, .5 + Math.random() * .4, 0], size: .17, c: any([[1, .62, .12], [1, .82, .30], [1, .45, .08]]), shrink: true, life: 16 + Math.random() * 10 })); some(k ? 1 : 3, () => ({ v: [(Math.random() - .5) * 1.4, 1.6, (Math.random() - .5) * 1.4], fall: 2.2, size: .13, c: [1, .34, .05], life: 18 })); } else if (k < 4) some(k < 3 ? 14 : 7, () => ({ v: [(Math.random() - .5) * .6, .5, (Math.random() - .5) * .6], size: .06, c: [.70, .68, .70], life: 26 }));
    };
    s.each = () => { s.beat?.(); hint(); };
    s.more = () => {
      const i = day.left.findIndex((k, n) => k > 0 && k < 10 && n === day.heir);
      if (i < 0) return [];
      const m = land.mounds[i], up = day.left[i] / 10;
      return [{ m: BOOK.thing(day.thing.item), at: chain(place(m[0] + .5, m[1] + .72 + up * .42, m[2] + .5), spin('y', .6), scale(.5 / 16, .5 / 16, .5 / 16), place(-8, 0, -8)) }];
    };
    s.back = (c, W, H) => {
      const u = Math.round(W / 60);
      c.fillStyle = '#57444c';
      for (let i = 0; i < 9; i++) { const y = H * (.04 + i * .1), x = ((hash(i) * 1.6 + (still.matches ? 0 : s.clock * .00016 * (1 + hash(i + 9)))) % 1.5 - .25) * W, n = 5 + Math.floor(hash(i + 4) * 7); for (let k = 0; k < n; k++) c.fillRect(Math.round(x / u + k * 1.5) * u, Math.round(y / u + Math.sin(k * .9 + i) * 1.2) * u, u * 2, u); }
    };
    s.act('again', fresh);
    fresh();
    s.fresh = fresh; Object.defineProperty(s, 'day', { get: () => day });
    return s;
  }

  function cave(root, stage) {
    const IN = { yaw: Math.PI, pitch: .07, w: 17, h: 14.5, x: .5, y: 4.6, z: -12, k: -11 }, OUT = { yaw: Math.PI - .32, pitch: .78, w: 29, h: 19.5, x: .5, y: 0, z: 7, k: 19 }, DIG = { pitch: 1.2, w: 13, h: 10, x: 3.5, y: .3, z: 12.6 };
    const s = new Scene(root, stage, 'day', { yaw: IN.yaw, pitch: IN.pitch, low: .05, box: [[-15, 0, -8], [16, 6, 19]] }), { land, words } = s, w = s.walker = new Walker(land, 0, 3, .2);
    s.mood = { ...s.mood, lamp: [1.5, 1.24, .88] };
    const [cx, cy, cz] = land.cache, [ax, ay, az, bx, by, bz] = land.dig, loot = root.querySelector('.loot'), map = root.querySelector('.wild-map'), door = root.querySelector('[data-act="door"]');
    const now = { ...IN };
    let aim = null, wall = null, wallAt = null, open = false, rolled = null, close = false;
    w.held = 'shovel'; s.inside = true;
    const cx2 = map.getContext('2d');
    cx2.imageSmoothingEnabled = false;
    for (let y = 1; y < 8; y++) for (let x = -6; x < 7; x++) { const f = BLOCKS[land.at(x, y, -15)][4].find((q) => q[1] === 2); cx2.drawImage(BOOK.sheet, f[0] % 16 * TILE, (f[0] >> 4) * TILE, TILE, TILE, (x + 6) * 16, (7 - y) * 16, 16, 16); }
    const cut = (k) => {
      if (k === wallAt) return;
      stage.free(wall); wallAt = k;
      wall = k < 18 ? stage.mesh(land.wall(k), []) : null;
      s.slice = k < 18 ? k + 1.006 : 1e6;
    };
    const out = () => ({ ...OUT, w: (s.cv.clientWidth || 680) < 500 ? 23 : OUT.w });
    const settle = (v) => {
      const W = s.cv.clientWidth || 680, H = s.cv.clientHeight || 460, t = Math.tan(.2) * 2;
      if (!v.far && v.built) v.camera(W, H);
      v.zoom = (v.far || 60) / Math.max(now.h / t, now.w / t * H / W); v.shift = [now.x - .5, now.y - 3, now.z - 5.5]; cut(Math.floor(now.k));
    };
    s.each = (dt) => {
      s.beat?.();
      if (aim) {
        let far = 0;
        now.yaw = s.view.yaw; now.pitch = s.view.pitch;
        for (const p in aim) { const d = aim[p] - now[p]; now[p] = still.matches ? aim[p] : now[p] + d * (1 - .87 ** (dt * (p === 'k' ? .55 : 1))); far = Math.max(far, Math.abs(d) / (p === 'yaw' || p === 'pitch' ? 1 : 20)); }
        if (far < .004) { Object.assign(now, aim); aim = null; }
        s.view.yaw = now.yaw; s.view.pitch = now.pitch;
      }
      settle(s.view);
    };
    s.more = () => (wall ? [{ m: wall, at: place(0, 0, 0) }] : []);
    const step = (inside) => {
      s.inside = inside; close = false; aim = inside ? { ...IN } : out(); aim.yaw += Math.round((s.view.yaw - aim.yaw) / 2 / Math.PI) * 2 * Math.PI;
      door.textContent = inside ? words.out : words.in; map.hidden = inside; shut(); s.tell(inside ? words.wall : ''); s.view.touch();
    };
    const roll = () => {
      const d = words.chest, far = 1 + Math.random(), pile = [['amber', Math.floor((d.amber[0] + Math.floor(Math.random() * (d.amber[1] - d.amber[0] + 1))) * far + .5)]];
      for (const g of d.goods) if (Math.random() < d.chance) pile.push([any(g), d.stack[0] + Math.floor(Math.random() * (d.stack[1] - d.stack[0] + 1))]);
      if (Math.random() < d.diamond) pile.push(['diamond', 1]);
      const at = [...Array(27).keys()].sort(() => Math.random() - .5);
      return pile.map(([key, n], i) => [at[i], key, n]);
    };
    const shut = () => { loot.hidden = true; };
    const lift = () => {
      land.set(cx, cy, cz, EXTRA.open); s.redraw(); w.act = null; w.nod = 0;
      if (!rolled) { rolled = roll(); s.speak(say(words.found, {})); }
      const slots = [...loot.querySelectorAll('.loot-cell')];
      slots.forEach((n) => { n.hidden = true; });
      for (const [i, key, n] of rolled) { slots[i].hidden = false; slots[i].title = words.names[key]; slots[i].firstElementChild.style.setProperty('--i', words.order.indexOf(key)); slots[i].lastElementChild.textContent = n > 1 ? n : ''; }
      loot.hidden = false; open = true; s.tell('');
    };
    const lit = () => { s.glows = land.at(cx, cy + 1, cz) ? [] : [[cx + .5, cy + 1.5, cz + .5, 1.9]]; };
    const lean = (near) => { if (close === near) return; close = near; aim = near ? { ...DIG } : out(); if (!near) delete aim.yaw; s.view.touch(); };
    const fresh = () => { land.reset(); open = false; rolled = null; shut(); lit(); if (!s.inside) lean(false); s.speak(''); s.tell(s.inside ? words.wall : ''); w.act = null; w.nod = 0; s.redraw(); };
    const dig = (cell) => {
      const [x, y, z] = cell, mine = x >= ax && x <= bx && y >= ay && y <= by && z >= az && z <= bz && !(y === cy && x === cx && z === cz), from = s.clock;
      w.nod = .75;
      w.act = (a, t) => { const k = Math.sin(((t - from) % 7) / 7 * Math.PI); a.arm_r = [-.55 - k * 1.1, 0, -.1 + k * .35]; a.arm_l[0] = -.25; a.body = [0, 0, 0]; };
      const soil = [[.47, .33, .22], [.40, .28, .18], [.36, .50, .20]];
      s.beat = () => {
        if (!still.matches && s.clock < from + 13) { if (Math.floor(s.clock * 3) % 10 === 0) crumbs(s, cell, 1, soil, .7); return; }
        s.beat = null; w.act = null; w.nod = 0;
        if (mine) { land.set(...cell, 0); crumbs(s, cell, 12, soil, .8); s.tell(''); s.redraw(); lean(true); lit(); } else s.tell(words.no);
      };
      if (still.matches) s.beat();
    };
    s.can = (cell) => !s.inside && (land.floors(cell[0], cell[2]).length > 0 || cell[1] < 1);
    const deep = ({ cell, side }) => {
      let [x, y, z] = cell.map((v, i) => v + DIR[side][i]);
      if (side === 4 || y > 0 || x < ax || x > bx || z < az || z > bz) return cell;
      while (y > ay && !land.at(x, y, z)) y--;
      return [x, y, z];
    };
    s.press = (h) => {
      if (s.inside) return;
      const cell = deep(h), [x, y, z] = cell;
      shut(); s.beat = null; w.act = null; w.nod = 0;
      if (Math.hypot(x - cx, z - cz) > 4) lean(false);
      if (x === cx && y === cy && z === cz) { s.reach(cell, lift, 2.3, 3); return; }
      if (!s.reach(cell, () => dig(cell), y < 0 ? 2.3 : 1.6)) s.tell(words.no);
    };
    s.back = clouds(s, '#93b6e0', .0011);
    door.addEventListener('click', () => step(!s.inside));
    root.querySelector('[data-act="shut"]').addEventListener('click', shut);
    s.act('again', fresh);
    map.hidden = true; s.tell(words.wall); settle(s.view);
    s.step = step; s.fresh = fresh; s.open = () => open;
    return s;
  }

  const clouds = (s, color, drift) => (c, W, H) => {
    const u = Math.round(W / 48);
    c.fillStyle = color;
    for (let i = 0; i < 8; i++) {
      const y = H * (.03 + i * .118), at = hash(i * 3) * 1.6 + (still.matches ? 0 : s.clock * (typeof drift === 'function' ? drift() : drift) * (.6 + hash(i + 9) * .6)), x = (((at % 1.6) + 1.6) % 1.6 - .3) * W, n = 3 + Math.floor(hash(i + 4) * 4);
      for (let k = 0; k < n; k++) c.fillRect(Math.round(x / u + k * 2) * u, Math.round(y / u - hash(i * 7 + k) * 1.8) * u, u * (2 + Math.floor(hash(i + k * 5) * 3)), u * (1 + Math.floor(hash(i * 5 + k) * 2)));
    }
  };

  function mill(root, stage) {
    const s = new Scene(root, stage, 'wind', { yaw: 2.35, pitch: .34, zoom: 1.2, room: [0, .23], box: [[-10, 0, -10], [11, 25, 11]] }), { land, words } = s, w = s.walker = new Walker(land, 1, -8, 0), EIGHTH = Math.PI / 4;
    const [px, py, pz] = land.cap, out = land.hub_out, up = land.hub_up, len = land.sail, tail = land.tail_r, bins = [...root.querySelectorAll('.wild-slot b')], sides = [...root.querySelectorAll('.wild-side')];
    const cubes = {}, cube = (k) => cubes[k] || (cubes[k] = (() => { const q = new Quads(6); for (const f of BLOCKS[EXTRA[k]][4]) q.add(f, -.5, -.5, -.5, Array(4).fill([1, 0, 1])); return stage.mesh(q.list, []); })());
    const box = (k, base, c, turn, x, y, z) => ({ m: cube(k), at: chain(base, place(...c), turn, scale(x, y, z)) }), none = spin('x', 0);
    let wind = 6, cap = 0, turn = 0, blades = .3, wheat = 64, loaves = 0, ground = 0, gusts = [];
    const foot = (a) => [.5 - Math.sin(a) * tail, 1, .5 - Math.cos(a) * tail], caught = () => cap === wind;
    s.more = () => {
      const base = mul(place(px, py, pz), spin('y', turn)), list = [
        box('cap', base, [0, .7, 0], none, 2.6, 1.4, 3), box('roof', base, [-.72, 1.72, 0], spin('z', 33 * Math.PI / 180), 1.9, .22, 3.4), box('roof', base, [.72, 1.72, 0], spin('z', -33 * Math.PI / 180), 1.9, .22, 3.4),
        box('shaft', base, [0, up, (1.5 + out) / 2], none, .36, .36, out - 1.4), box('hub', base, [0, up, out], none, .8, .8, .5)];
      for (let i = 0; i < 4; i++) {
        const q = mul(place(0, up, out), spin('z', blades + Math.PI / 2 * i)), arm = mul(base, q);
        list.push(box('whip', arm, [0, len / 2, .16], none, .24, len, .24), box('cloth', arm, [.86, len * .6, .22], none, 1.5, len * .72, .06), box('whip', arm, [1.62, len * .6, .22], none, .12, len * .72, .12));
      }
      const y0 = 1, z0 = -1.8, y1 = -(py - 1) + .4, z1 = -tail, dy = y1 - y0, dz = z1 - z0;
      list.push(box('tail', base, [0, (y0 + y1) / 2, (z0 + z1) / 2], spin('x', Math.atan2(-dy, dz)), .3, .3, Math.hypot(dy, dz)));
      const flap = still.matches ? 0 : Math.sin(s.clock * .5) * .12;
      list.push({ m: cube('flag'), at: chain(place(...land.vane), spin('y', EIGHTH * wind + Math.PI + flap), place(0, .25, .55), scale(.06, .5, 1)) });
      return list;
    };
    const count2 = () => { bins[0].textContent = wheat || ''; bins[1].textContent = loaves || ''; };
    const follow = () => {
      const [x, , z] = foot(EIGHTH * cap), a = Math.atan2(x - .5, z - .5) + .55, way = land.route(w.cell, (cx, h, cz) => Math.hypot(cx + .5 - x, cz + .5 - z) < 2 && Math.hypot(cx, cz) > 5.4 && Math.abs(h - 1) < 1) || land.route(w.cell, (cx, h, cz) => Math.hypot(cx + .5 - x, cz + .5 - z) < 2.8);
      if (way) w.go(way, () => w.look(x, z)); else w.face = a;
    };
    const spun = (by) => {
      cap = (cap + by + 8) % 8; ground = s.clock + 100;
      s.tell(say(caught() ? words.caught : words.turned, { from: words.from[wind], to: words.to[cap] }), caught());
      if (still.matches) { turn = EIGHTH * cap; follow(); } else {
        const from = s.clock;
        w.act = (a, t) => { const k = Math.sin(clamp((t - from) / 6, 0, 1) * Math.PI); a.arm_r = [-.2 - k * 1.3, -.35 * k, 0]; };
        s.beat = () => { if (s.clock > from + 6) { s.beat = null; w.act = null; follow(); } };
      }
      s.view.touch();
    };
    const near = (e) => { const r = s.cv.getBoundingClientRect(), a = EIGHTH * cap, [x, y, z] = foot(a), top = [px - Math.sin(a) * 1.8, py + 1, pz - Math.cos(a) * 1.8]; for (let k = 0; k <= .5; k += .05) { const p = s.view.screen([x + (top[0] - x) * k, y + .6 + (top[1] - y - .6) * k, z + (top[2] - z) * k]); if (Math.hypot(e.clientX - r.left - p[0], e.clientY - r.top - p[1]) < (e.pointerType === 'touch' ? 26 : 16)) return true; } return false; };
    const tap = s.view.o.tap, hover = s.view.o.hover;
    s.view.o.tap = (e) => { if (near(e)) spun(e.shiftKey ? -1 : 1); else tap(e); };
    s.view.o.hover = (e) => { if (near(e)) { s.aim = null; s.cv.style.cursor = 'pointer'; s.view.touch(); } else hover(e); };
    s.cv.addEventListener('contextmenu', (e) => { if (near(e)) e.preventDefault(); });
    s.can = (cell) => land.floors(cell[0], cell[2]).length > 0;
    s.press = ({ cell }) => s.walk(cell);
    s.each = (dt) => {
      s.beat?.();
      const d = Math.atan2(Math.sin(EIGHTH * cap - turn), Math.cos(EIGHTH * cap - turn));
      turn += d * (1 - .78 ** dt);
      if (caught()) {
        blades += 3 * Math.PI / 180 * dt;
        if (s.clock >= ground && !still.matches) { ground = s.clock + 100; if (wheat > 1) { wheat -= 2; loaves++; count2(); } }
      }
      if (Math.random() < dt * .34) gusts.push(gust([Math.random() - .5, Math.random(), Math.random() - .5], s.clock));
    };
    const gust = ([x, y, z], at) => { const a = EIGHTH * wind, d = [-Math.sin(a), 0, -Math.cos(a)]; return { at, d, p: [x * 22 - d[0] * 7, 3 + y * 17, z * 22 - d[2] * 7], long: 2 + y * 3, life: 34 + x * 16 }; };
    s.marks = (out) => {
      const { eye, mid } = s.view.cam, f = norm(sub(mid, eye)), list = still.matches ? [...Array(9).keys()].map((i) => ({ ...gust([hash(i) - .5, hash(i + 20), hash(i + 40) - .5], 0), k: .5 })) : gusts = gusts.filter((g) => s.clock < g.at + g.life);
      for (const g of list) {
        const k = g.k ?? (s.clock - g.at) / g.life, n = norm(cross(f, g.d)), end = g.p.map((v, i) => v + g.d[i] * k * 14), q = [[0, -1], [1, -1], [1, 1], [0, 1]].map(([a, b]) => [0, 1, 2].map((i) => end[i] - g.d[i] * g.long * (1 - a) + n[i] * b * .07));
        for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i], 1, 1, 1, i === 1 || i === 2 ? Math.sin(k * Math.PI) * .85 : 0);
      }
    };
    s.back = clouds(s, '#b6d2e8', () => Math.sin(EIGHTH * wind + s.view.yaw) * .0024);
    s.over = (v) => sides.forEach((n, i) => { const [x, y] = v.screen([[.5, 1, -11], [12, 1, .5], [.5, 1, 12], [-11, 1, .5]][i]); n.style.transform = `translate(${Math.round(clamp(x, 14, s.cv.clientWidth - 14))}px, ${Math.round(y)}px)`; });
    s.act('turn', (e) => spun(e.shiftKey ? -1 : 1)); s.act('back', () => spun(-1));
    s.act('wind', () => { wind = (wind + any([1, 7, 1, 7, 2, 6]) + 8) % 8; ground = s.clock + 100; s.tell(say(caught() ? words.caught : words.hello, { from: words.from[wind], to: words.to[cap] }), caught()); s.view.touch(); });
    s.tell(say(words.hello, { from: words.from[wind], to: words.to[cap] })); count2(); follow();
    s.spun = spun; s.wind = (v) => { wind = v; }; s.look = () => ({ wind, cap, turn, wheat, loaves });
    return s;
  }

  function oak(root, stage) {
    const s = new Scene(root, stage, 'night', { yaw: Math.PI - .47, pitch: .2, zoom: 1.12, room: [0, .22], box: [[-7, 0, -3], [8, 11, 10]] }), { land, words } = s, START = [3, 7], w = s.walker = new Walker(land, ...START, Math.PI);
    const bar = [...root.querySelectorAll('.wild-slot')].filter((n, i) => !(n.hidden = s.narrow && i > 6)), dark = root.querySelector('.wild-dark');
    let set, done, bag, busy = false, wob = 0;
    const edge = [];
    land.route(w.cell, (x, h, z) => { if (z > 0) edge.push([x, z]); return false; });
    edge.splice(0, Math.floor(edge.length * .9));
    const voice = (t) => s.speak(words.name + ' ' + t);
    const paint = () => bar.forEach((n, i) => { const it = bag[i]; n.disabled = !it || busy; n.firstElementChild.style.setProperty('--i', it ? words.order.indexOf(it[0]) : 0); n.firstElementChild.hidden = !it; n.lastElementChild.textContent = it && it[1] > 1 ? it[1] : ''; n.setAttribute('aria-pressed', String(!!it && w.held === it[0])); n.setAttribute('aria-label', it ? words.names[it[0]] : words.empty); n.title = it ? words.names[it[0]] : ''; });
    const ask = () => voice((done ? '' : words.ask + ' ') + words.riddles[set[done]].text);
    const fresh = () => {
      const all = [...words.riddles.keys()].sort(() => Math.random() - .5);
      set = all.slice(0, 3); done = 0; busy = false; w.held = null; w.act = null; dark.hidden = true;
      bag = all.slice(0, bar.length).sort(() => Math.random() - .5).map((i) => [words.riddles[i].show, 1]);
      w.on = true; w.put(...START, Math.PI); s.tell(''); ask(); paint(); s.view.touch();
    };
    const later = [];
    const wait = (t, f) => { if (still.matches) f(); else later.push([s.clock + t, f]); };
    const show = (i) => {
      const it = bag[i];
      if (!it || busy) return;
      if (done > 2) { w.held = it[0]; paint(); voice(words.over); return; }
      const r = words.riddles[set[done]], right = r.things.includes(it[0]);
      busy = true; w.held = it[0]; paint(); s.tell('');
      const verdict = () => {
        w.act = null;
        if (right) {
          done++; bag[i] = it[0] === 'water_bucket' ? ['bucket', 1] : null; w.held = null; busy = false;
          s.puff(16, () => ({ p: [(Math.random() - .5) * 4 + .5, 7 + Math.random() * 2, 3.6 + Math.random()], v: [0, -3, .4], size: .12, c: [.52, .76, .36], life: 40 }));
          if (done < 3) voice(say(words.right, {}) + ' ' + words.riddles[set[done]].text);
          else { const g = any(words.gifts); bag = bag.map((b) => b); const spot = bag.findIndex((b) => !b); bag[spot] = [g.item, g.n]; voice(words.done); }
          paint(); return;
        }
        voice(words.wrong); dark.hidden = false;
        const far = 28 + Math.floor(Math.random() * 21);
        wait(30, () => { w.on = false; s.tell(say(words.lost, { n: count(far, words.blocks) })); });
        wait(62, () => {
          dark.hidden = true; w.held = null; wob = 90;
          w.put(...any(edge), 0); w.on = true;
          const way = land.route(w.cell, (a, h, c) => a === START[0] && c === START[1]);
          const home = () => { w.look(.5, 3); busy = false; paint(); };
          if (way) w.go(way, home); else { w.put(...START, Math.PI); home(); }
          paint();
        });
      };
      const up = () => { const from = s.clock; w.act = (a, t) => { const k = Math.min(1, (t - from) / 5); a.arm_r = [-1.35 * k, 0, .1]; }; wait(16, verdict); };
      if (w.cell[0] === START[0] && w.cell[2] === START[1]) up(); else { const way = land.route(w.cell, (a, h, c) => a === START[0] && c === START[1]); if (way) w.go(way, () => { w.look(.5, 3); up(); }); else up(); }
    };
    bar.forEach((n, i) => n.addEventListener('click', () => show(i)));
    s.can = ([x, y, z]) => Math.abs(x) < 4 && Math.abs(z) < 5 && y < 9 || land.floors(x, z).length > 0;
    s.press = ({ cell }) => { if (busy) return; if (cell[1] > 0 && Math.abs(cell[0]) < 4 && Math.abs(cell[2]) < 5) { if (done > 2) voice(words.over); else ask(); } else s.walk(cell); };
    s.each = (dt) => {
      for (let i = later.length - 1; i >= 0; i--) if (s.clock >= later[i][0]) later.splice(i, 1)[0][1]();
      if (Math.random() < dt * .06) s.puff(1, () => ({ p: [(Math.random() - .5) * 16, 1.6 + Math.random() * 4, 2 + Math.random() * 9], v: [(Math.random() - .5) * 3, .8, (Math.random() - .5) * 3], size: .09, c: [.86, .96, .42], life: 70 }));
      if (wob > 0) { wob -= dt; s.view.yaw += Math.cos(s.clock * .35) * .0045 * Math.min(1, wob / 40) * dt; }
    };
    s.marks = (out) => {
      for (const [x, y, z] of land.eyes) {
        const t = still.matches ? 0 : Math.floor(s.clock / 4), p = [x + .5, y + .5, z + 1.08];
        spark(s.view, out, p, .52, .4, [.16, .55, .42, .5]); spark(s.view, out, p, .3, .24, [.55, .98, .74, 1]);
        for (let i = 0; i < 2; i++) spark(s.view, out, [p[0] + (hash(t + i * 7 + x) - .5) * .5, p[1] + (hash(t + i * 3 + x) - .5) * .5, p[2] + .06], .09, .09, [.45, .95, .72, .9]);
      }
    };
    s.glows = land.eyes.map(([x, y, z]) => [x + .5, y + .5, z + 1.6, 4.2]);
    s.back = (c, W, H) => {
      const u = Math.max(3, Math.round(W / 96)), rows = Math.ceil(H / u), span = Math.ceil(W / u / 2) * 2 + 24, wrap = (v) => ((v % span) + span) % span - 12;
      const row = (n, k, wide, color, seed, crown, grass) => {
        const slip = Math.round(s.view.yaw * k * span);
        c.fillStyle = color;
        for (let i = 0; i < n; i++) {
          const x = wrap(Math.round((i + hash(i + seed) * .6) / n * span) - slip), w2 = wide + Math.floor(hash(i * 3 + seed) * 2);
          c.fillRect(x * u, 0, w2 * u, H); c.fillRect((x - 1) * u, (rows - grass - 3) * u, (w2 + 2) * u, H);
          for (let j = 0; j < 8; j++) {
            const h = hash(i * 13 + j * 5 + seed), y = Math.floor((.12 + j * .1 + h * .06) * rows), out = 1 + Math.floor(hash(i * 7 + j * 3 + seed) * 4), left = hash(i + j * 11 + seed) < .5;
            if (h < .35) continue;
            c.fillRect((left ? x - out : x + w2) * u, y * u, out * u, u);
            if (out > 1) c.fillRect((left ? x - out : x + w2 + out - 1) * u, (y - out + 1) * u, u, out * u);
          }
        }
        for (let i = 0; i * 2 < span; i++) { const x = wrap(i * 2 - slip); c.fillRect(x * u, 0, 2 * u, (crown + Math.floor(hash(i * 3 + seed) * 6)) * u); c.fillRect(x * u, H - (grass + Math.floor(hash(i * 5 + seed) * 4)) * u, 2 * u, H); }
      };
      row(6, .2, 4, '#0a121e', 2, 3, 3); row(10, .12, 2, '#101b2c', 30, 7, 7);
    };
    s.act('again', fresh);
    fresh();
    s.show3 = show; s.now = () => ({ set, done, bag, busy });
    return s;
  }

  const KINDS = { pepelische: ashes, rospis: cave, melnica: mill, dub: oak };

  let ready;
  const load = () => ready || (ready = (async () => {
    Industry.must();
    const sheet = new Image(), r = await fetch(file('wilds.json'));
    if (!r.ok) throw new Error('wilds.json ' + r.status);
    sheet.src = file('wilds.png');
    const [data] = await Promise.all([r.json(), sheet.decode()]);
    BLOCKS = data.blocks; EXTRA = data.extra; BOOK = data;
    FULL = BLOCKS.map((b) => (b && b[1] ? 1 : 0)); PASS = BLOCKS.map((b) => !b || !b[3]);
    const stage = new Stage(sheet, data.tiles), things = {};
    BOOK.sheet = sheet;
    BOOK.body = data.walker.map(([name, pivot, faces]) => { const q = new Quads(16); for (const f of faces) q.add(f, 0, 0, 0, Array(4).fill([1, 0, 1]), 1); return [name, pivot, stage.mesh(q.list, [])]; });
    BOOK.thing = (key) => things[key] || (things[key] = key in data.held ? solid(stage, data.held[key], data.masks[key]) : (() => { const q = new Quads(6); for (const f of BLOCKS[EXTRA[key]][4]) q.add(f.map((v, i) => (i < 2 || (i - 2) % 5 > 2 ? v : v * .72)), 2.2, 2.2, 2.2, Array(4).fill([1, 0, 1]), 1); return stage.mesh(q.list, []); })());
    BOOK.grip = Object.fromEntries(Object.entries(data.grip).map(([k, v]) => [k, new Float32Array(v)]));
    return stage;
  })());

  const seen = new IntersectionObserver((list) => { for (const q of list) if (q.isIntersecting) { seen.unobserve(q.target); load().then((stage) => KINDS[q.target.dataset.wild](q.target, stage).show()).catch((e) => console.error(e)); } }, { rootMargin: '500px' });
  for (const r of roots) if (KINDS[r.dataset.wild]) seen.observe(r);
})();
