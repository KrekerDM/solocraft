(() => {
  'use strict';
  const HOME = new URL('industry/', document.currentScript.src).href;
  const LAYER = 64, TICK = 50, STRIDE = 18;
  const DIR = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
  const BACK = [2, 3, 0, 1, 5, 4];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const key = (x, y, z) => x + ',' + y + ',' + z;

  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const persp = (fov, asp, n, f) => {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  };
  const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const look = (eye, at) => {
    const f = norm(sub(at, eye)), s = norm(cross(f, Math.abs(f[1]) > .999 ? [0, 0, 1] : [0, 1, 0])), u = cross(s, f);
    return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1]);
  };
  const place = (x, y, z, rot = null) => {
    const m = rot ? rot.slice() : new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    m[12] += x; m[13] += y; m[14] += z;
    return m;
  };
  const spin = (axis, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array(axis === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]
      : axis === 'y' ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  };
  const IDENTITY = place(0, 0, 0);

  let TEX = [], MODEL = {}, LAYERS = 0, DATA = {};
  const FULL = {}, BOX = {};

  const VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec3 aTex;
layout(location=3) in vec4 aRect; layout(location=4) in vec3 aNor; layout(location=5) in vec3 aLit;
uniform mat4 uView, uModel, uSunView; uniform vec3 uShift;
out vec2 vUv; flat out vec3 vTex; flat out vec4 vRect; out vec3 vNor; out vec3 vLit; out vec4 vSun; out vec3 vPos;
void main() {
  vec4 p = uModel * vec4(aPos, 1.); p.xyz += uShift;
  vNor = mat3(uModel) * aNor; vUv = aUv; vTex = aTex; vRect = aRect; vLit = aLit; vPos = p.xyz;
  vSun = uSunView * vec4(p.xyz + normalize(vNor) * .035, 1.);
  gl_Position = uView * p;
}`;
  const LIGHT = `
uniform highp sampler2DShadow uShadow; uniform vec3 uSun; uniform float uShade;
float sun(vec4 at) {
  vec3 p = at.xyz * .5 + .5; if (uShade < .5 || p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return 1.;
  float s = 0.; vec2 px = 1.1 / vec2(textureSize(uShadow, 0));
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(uShadow, vec3(p.xy + vec2(i, j) * px, p.z - .0012));
  return s / 9.;
}`;
  const FRAG = (size) => `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform float uTick, uBlend, uCrisp, uCut, uNight; uniform vec4 uTint, uDye, uFire;
in vec2 vUv; flat in vec3 vTex; flat in vec4 vRect; in vec3 vNor; in vec3 vLit; in vec4 vSun; in vec3 vPos;
out vec4 oCol;${LIGHT}
void main() {
  if (vPos.y < uCut) discard;
  float layer = vTex.x + floor(mod(uTick / max(vTex.z, 1.), max(vTex.y, 1.)));
  vec2 t = vUv * ${size}., w = max(abs(dFdx(t)) + abs(dFdy(t)), vec2(1e-4)), seam = floor(t + .5);
  vec2 uv = uCrisp > .5 ? (floor(t) + .5) / ${size}. : (seam + clamp((t - seam) / w, -.5, .5)) / ${size}.;
  uv = clamp(uv, vRect.xy, vRect.zw);
  vec4 c = uCrisp > .5 ? textureLod(uTex, vec3(uv, layer), 0.) : textureGrad(uTex, vec3(uv, layer), dFdx(vUv), dFdy(vUv));
  if (uBlend < .5) { if (c.a < .5) discard; c /= c.a; }
  vec3 n = normalize(vNor);
  float face = min(n.x * n.x * .62 + n.y * n.y * ((3. + n.y) / 4.) + n.z * n.z * .82, 1.);
  float open = dot(n, uSun) > .02 ? sun(vSun) : 1.;
  vec3 lit = mix(vec3(.5, .55, .7), vec3(1.), open) * face * vLit.x;
  c.rgb *= uDye.rgb * mix(lit * 1.12, vec3(1.08), max(vLit.y, uDye.a));
  if (uNight > 0.) {
    float warm = uFire.w > 0. ? 1. - smoothstep(.25, 1.1, distance(vPos, uFire.xyz) / uFire.w) : 0.;
    float grey = dot(c.rgb, vec3(.3, .59, .11));
    vec3 gone = mix(mix(c.rgb, vec3(grey), .5) * vec3(.25, .32, .52), mix(c.rgb, vec3(grey), .34) * vec3(1.42, .98, .58), warm);
    c.rgb = mix(c.rgb, gone, uNight * (1. - max(vLit.y, uDye.a)));
  }
  c.rgb = mix(c.rgb, uTint.rgb * c.a, uTint.a);
  oCol = vec4(min(c.rgb, vec3(c.a)), c.a);
}`;
  const DEPTH = `#version 300 es
precision highp float; precision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uTick, uCut;
in vec2 vUv; flat in vec3 vTex; flat in vec4 vRect; in vec3 vNor; in vec3 vLit; in vec4 vSun; in vec3 vPos;
void main() { if (vPos.y < uCut || texture(uTex, vec3(clamp(vUv, vRect.xy, vRect.zw), vTex.x)).a < .5) discard; }`;
  const GROUND_VERT = `#version 300 es
layout(location=0) in vec2 aPos; uniform mat4 uView, uSunView; uniform vec4 uArea; uniform float uY; out vec3 vPos; out vec4 vSun;
void main() { vPos = vec3(uArea.x + aPos.x * uArea.z, uY, uArea.y + aPos.y * uArea.w); vSun = uSunView * vec4(vPos, 1.); gl_Position = uView * vec4(vPos, 1.); }`;
  const GROUND = `#version 300 es
precision highp float; uniform vec4 uLine, uField, uArea; uniform float uFade; in vec3 vPos; in vec4 vSun; out vec4 oCol;${LIGHT}
void main() {
  vec2 g = abs(fract(vPos.xz + .5) - .5), w = fwidth(vPos.xz);
  vec2 l = 1. - smoothstep(w * .45, w * 1.35, g);
  vec2 c = uArea.xy + uArea.zw * .5, r = uArea.zw * .5;
  vec2 k = abs(vPos.xz - c) / r;
  float edge = uFade > .5 ? 1. - smoothstep(.45, 1., length(k)) : 1.;
  float a = max(l.x, l.y) * uLine.a * edge;
  float dark = (1. - sun(vSun)) * .42 * edge;
  vec4 base = uField * edge;
  vec3 rgb = mix(base.rgb * base.a, uLine.rgb, a) * (1. - dark);
  oCol = vec4(rgb, 1. - (1. - base.a) * (1. - a) * (1. - dark));
}`;
  const PLAIN_VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCol; uniform mat4 uView; out vec4 vCol;
void main() { vCol = aCol; gl_Position = uView * vec4(aPos, 1.); }`;
  const PLAIN = `#version 300 es
precision mediump float; in vec4 vCol; out vec4 oCol; void main() { oCol = vec4(vCol.rgb * vCol.a, vCol.a); }`;

  let able = null, spare = null;
  const field = () => { const cv = document.createElement('canvas'); return [cv, cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true })]; };
  const can = () => {
    if (able === null) { spare = field(); able = !!spare[1]; document.documentElement.classList.toggle('no3d', !able); }
    return able;
  };
  const must = () => { if (!can()) throw new Error('webgl2'); };

  class Stage {
    constructor(layer = LAYER) {
      must();
      const [cv, gl] = spare || field();
      spare = null;
      if (!gl) throw new Error('webgl2');
      this.canvas = cv; this.gl = gl;
      this.prog = this.program(VERT, FRAG(layer));
      this.depth = this.program(VERT, DEPTH);
      this.ground = this.program(GROUND_VERT, GROUND);
      this.plain = this.program(PLAIN_VERT, PLAIN);
      this.square = gl.createVertexArray();
      gl.bindVertexArray(this.square);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.lines = gl.createVertexArray();
      this.linesBuf = gl.createBuffer();
      gl.bindVertexArray(this.lines);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.linesBuf);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
      const N = this.shadowSize = 1536;
      this.shadow = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shadow);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      for (const [p, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + p], gl[v]);
      this.shadowBuf = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuf);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadow, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    program(vs, fs) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const o = gl.createShader(t);
        gl.shaderSource(o, s); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
        gl.attachShader(p, o);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    }

    textures(img) {
      const gl = this.gl, cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
      cv.width = cv.height = LAYER;
      cx.imageSmoothingEnabled = false;
      this.array = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.array);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 7, gl.RGBA8, LAYER, LAYER, LAYERS);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      for (const t of TEX) for (let i = 0; i < t.frames; i++) {
        cx.clearRect(0, 0, LAYER, LAYER);
        cx.drawImage(img, t.at[i * 2], t.at[i * 2 + 1], t.size, t.size, 0, 0, LAYER, LAYER);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, t.layer + i, LAYER, LAYER, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      }
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    mesh(solid, glass) {
      const gl = this.gl, m = { solid: solid.length / STRIDE / 4, glass: glass.length / STRIDE / 4, glassData: glass };
      const all = new Float32Array(solid.length + glass.length);
      all.set(solid); all.set(glass, solid.length);
      m.vao = gl.createVertexArray();
      gl.bindVertexArray(m.vao);
      m.vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
      let o = 0;
      [3, 2, 3, 4, 3, 3].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, o); o += n * 4; });
      m.ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
      const n = m.solid + m.glass, ix = new Uint32Array(n * 6);
      for (let i = 0; i < n; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      m.mid = [];
      for (let i = 0; i < m.glass; i++) {
        const p = [0, 0, 0];
        for (let v = 0; v < 4; v++) for (let a = 0; a < 3; a++) p[a] += glass[(i * 4 + v) * STRIDE + a] / 4;
        m.mid.push(p);
      }
      return m;
    }

    free(m) {
      if (!m) return;
      this.gl.deleteVertexArray(m.vao); this.gl.deleteBuffer(m.vbo); this.gl.deleteBuffer(m.ibo);
    }

    sortGlass(m, eye) {
      if (!m.glass) return;
      const gl = this.gl, far = m.mid.map((p, i) => [Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]), i]).sort((a, b) => b[0] - a[0]);
      const ix = new Uint32Array(m.glass * 6);
      far.forEach(([, i], j) => { const q = (m.solid + i) * 4; ix.set([q, q + 1, q + 2, q, q + 2, q + 3], j * 6); });
      gl.bindVertexArray(m.vao);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, m.solid * 24, ix);
    }

    render(s, w, h) {
      const gl = this.gl;
      if (this.canvas.width < w || this.canvas.height < h) {
        this.canvas.width = Math.max(this.canvas.width, w);
        this.canvas.height = Math.max(this.canvas.height, h);
      }
      const { eye, view } = s, sun = s.sun, r = s.reach, mid = s.middle;
      const sunView = mul(ortho(r, r, .1, r * 6), look(add(mid, sun, r * 3), mid));
      const items = [{ m: s.mesh, at: IDENTITY }, ...s.moving];
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.array);
      if (s.shade) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuf);
        gl.viewport(0, 0, this.shadowSize, this.shadowSize);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
        gl.useProgram(this.depth.p);
        gl.uniform1i(this.depth.u.uTex, 0); gl.uniform1f(this.depth.u.uCut, s.cut ?? -1e6);
        gl.uniformMatrix4fv(this.depth.u.uView, false, sunView);
        for (const i of items) if (i.m && i.m.solid && !i.bright) {
          gl.uniformMatrix4fv(this.depth.u.uModel, false, i.at);
          gl.bindVertexArray(i.m.vao);
          gl.drawElements(gl.TRIANGLES, i.m.solid * 6, gl.UNSIGNED_INT, 0);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadow); gl.activeTexture(gl.TEXTURE0);
      gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (s.floor) {
        const g = this.ground, f = s.floor;
        gl.disable(gl.CULL_FACE); gl.depthMask(false);
        gl.useProgram(g.p);
        gl.uniformMatrix4fv(g.u.uView, false, view); gl.uniformMatrix4fv(g.u.uSunView, false, sunView);
        gl.uniform4fv(g.u.uArea, f.area); gl.uniform1f(g.u.uY, f.y); gl.uniform4fv(g.u.uLine, f.line); gl.uniform4fv(g.u.uField, f.field); gl.uniform1f(g.u.uFade, f.fade ? 1 : 0);
        gl.uniform1i(g.u.uShadow, 1); gl.uniform3fv(g.u.uSun, sun); gl.uniform1f(g.u.uShade, s.shade ? 1 : 0);
        gl.bindVertexArray(this.square); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.depthMask(true);
      }
      const p = this.prog;
      gl.enable(gl.CULL_FACE);
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u.uView, false, view); gl.uniformMatrix4fv(p.u.uSunView, false, sunView);
      gl.uniform1i(p.u.uTex, 0); gl.uniform1i(p.u.uShadow, 1); gl.uniform1f(p.u.uTick, s.tick); gl.uniform3fv(p.u.uSun, sun);
      gl.uniform1f(p.u.uShade, s.shade ? 1 : 0); gl.uniform1f(p.u.uCrisp, s.crisp ? 1 : 0); gl.uniform1f(p.u.uCut, s.cut ?? -1e6);
      gl.uniform1f(p.u.uNight, s.night || 0); gl.uniform4fv(p.u.uFire, s.fire || [0, 0, 0, 0]);
      for (const pass of [0, 1]) {
        gl.uniform1f(p.u.uBlend, pass);
        if (pass) gl.depthMask(false);
        for (const i of items) {
          const n = i.m && (pass ? i.m.glass : i.m.solid);
          if (!n) continue;
          if (pass) this.sortGlass(i.m, i.at === IDENTITY ? eye : sub(eye, [i.at[12], i.at[13], i.at[14]]));
          gl.uniformMatrix4fv(p.u.uModel, false, i.at);
          gl.uniform4fv(p.u.uTint, i.tint || [0, 0, 0, 0]);
          gl.uniform4fv(p.u.uDye, i.dye || [1, 1, 1, 0]);
          gl.bindVertexArray(i.m.vao);
          gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, pass ? i.m.solid * 24 : 0);
        }
      }
      gl.depthMask(true);
      if (s.marks && s.marks.length) {
        gl.disable(gl.CULL_FACE); gl.depthMask(false);
        gl.useProgram(this.plain.p);
        gl.uniformMatrix4fv(this.plain.u.uView, false, view);
        gl.bindVertexArray(this.lines);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.linesBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.marks), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, s.marks.length / 7);
        gl.depthMask(true);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.bindVertexArray(null);
      return this.canvas;
    }
  }

  function put(solid, glass, name, x, y, z, turn = 0, o = {}) {
    const m = MODEL[name];
    if (!m) throw new Error('нет модели ' + name);
    for (const q of m) {
      const side = q.side < 4 ? (q.side + turn) % 4 : q.side;
      if (side < 6 && o.hide && o.hide(side)) continue;
      const t = TEX[q.tex], out = t.kind === 2 || o.glass ? glass : solid, p = [];
      for (let i = 0; i < 4; i++) {
        let a = q.p[i * 3], b = q.p[i * 3 + 1], c = q.p[i * 3 + 2];
        if (o.level !== undefined) b = Math.min(b, BOX[name][0][1] + (BOX[name][1][1] - BOX[name][0][1]) * o.level);
        if (o.tilt === 4) [b, c] = [c, 1 - b]; else if (o.tilt === 5) [b, c] = [1 - c, b];
        for (let r = 0; r < turn; r++) [a, c] = [1 - c, a];
        p.push([a + x, b + y, c + z]);
      }
      const n = norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
      const e = .5 / LAYER;
      const rect = [Math.min(q.u[0], q.u[4], q.u[2]) + e, Math.min(q.u[1], q.u[5], q.u[3]) + e, Math.max(q.u[0], q.u[4], q.u[2]) - e, Math.max(q.u[1], q.u[5], q.u[3]) - e];
      const ao = side < 6 && o.corner ? o.corner(side, p) : null;
      const order = ao && ao[0] + ao[2] < ao[1] + ao[3] ? [1, 2, 3, 0] : [0, 1, 2, 3];
      for (const i of order) out.push(p[i][0], p[i][1], p[i][2], q.u[i * 2], q.u[i * 2 + 1], t.layer, t.frames, t.ticks, ...rect, ...n, ao ? ao[i] : 1, o.glow || t.glow ? 1 : 0, 0);
    }
  }

  function bar(out, a, b, c) {
    const [x1, y1, z1] = a, [x2, y2, z2] = b;
    const P = [[x1, y1, z1], [x2, y1, z1], [x2, y2, z1], [x1, y2, z1], [x1, y1, z2], [x2, y1, z2], [x2, y2, z2], [x1, y2, z2]];
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) for (const i of [0, 1, 2, 0, 2, 3]) out.push(...P[f[i]], ...c);
  }
  function frame(out, a, b, c, t = .02) {
    const q = [a, b];
    for (let axis = 0; axis < 3; axis++) for (const i of [0, 1]) for (const j of [0, 1]) {
      const o = [(axis + 1) % 3, (axis + 2) % 3], from = [], to = [];
      from[axis] = a[axis] - t; to[axis] = b[axis] + t;
      from[o[0]] = q[i][o[0]] - t; to[o[0]] = q[i][o[0]] + t;
      from[o[1]] = q[j][o[1]] - t; to[o[1]] = q[j][o[1]] + t;
      bar(out, from, to, c);
    }
  }

  const cable = (b) => b && !!DATA.machines[b.id]?.cable;
  const model = (b) => { const m = DATA.model[b.id]; return m ? m[b.on && m[1] ? 1 : 0] : b.id; };
  const turned = (b, d) => d < 4 ? (d - (b.f || 0) + 4) % 4 : d;
  const TANK = /_fluid_tank$|^fluid_storage_unit$/;

  class Scene {
    constructor(list = []) {
      this.map = new Map();
      for (const b of list) this.add(b);
    }

    add(b) { this.map.set(key(b.x, b.y, b.z), b); return b; }
    at(x, y, z) { return this.map.get(key(x, y, z)); }
    near(b, d) { return this.at(b.x + DIR[d][0], b.y + DIR[d][1], b.z + DIR[d][2]); }
    get list() { return [...this.map.values()]; }

    port(b, d) {
      const m = DATA.machines[b.id];
      if (!m || m.cable || !m.open.includes('FLBRUD'[turned(b, d)])) return null;
      const p = {};
      for (const r of ['e', 'i', 'f']) { const k = b.sides?.[r]?.[d] || m[r]; if (k && k !== 'no') p[r] = k; }
      return p.e || p.i || p.f ? p : null;
    }

    links(b) {
      return DIR.map((_, d) => {
        const n = this.near(b, d);
        if (!n || b.cut?.includes(d)) return false;
        return cable(n) ? n.id === b.id && !n.cut?.includes(BACK[d]) : !!this.port(n, BACK[d]);
      });
    }

    solid(x, y, z) { const b = this.at(x, y, z); return !!b && !cable(b) && FULL[model(b)]?.every(Boolean); }

    draw(b, solid, glass, moving) {
      if (b.gone || b.alive) return;
      const { x, y, z } = b, f = b.f || 0, on = (name, o, turn = f) => put(solid, glass, name, x, y, z, turn, o);
      if (cable(b)) {
        const t = DATA.machines[b.id].cable, l = this.links(b), bits = l.reduce((s, v, d) => s + (v ? 1 << d : 0), 0);
        const straight = bits === 5 || bits === 10 || bits === 48;
        on(`cable/${t}/${straight ? bits : 0}`, {}, 0);
        if (!straight) l.forEach((v, d) => { if (v) on(`cable/${t}/${1 << d}`, {}, 0); });
        l.forEach((v, d) => {
          const p = v && this.near(b, d), q = p && !cable(p) && this.port(p, BACK[d]);
          if (!q || !(q.i || q.f)) return;
          const has = (k, w) => k === w || k === 'buf';
          const n = (has(q.f, 'in') ? 1 : 0) + (has(q.f, 'out') ? 2 : 0) + (has(q.i, 'in') ? 4 : 0) + (has(q.i, 'out') ? 8 : 0);
          on('plate/' + n, { tilt: d > 3 ? d : 0 }, d < 4 ? (d + 2) % 4 : 0);
        });
        return;
      }
      const m = model(b);
      const hide = (d) => {
        const n = this.near(b, d);
        if (!n || n.gone || cable(n)) return false;
        const w = FULL[model(n)];
        return !!w && (w[turned(n, BACK[d])] || (n.id === b.id && (b.id === 'glass' || b.id === 'water' || b.id === 'lava')));
      };
      const corner = (d, p) => p.map((v) => {
        const axis = DIR[d].findIndex(Boolean), at = [x, y, z], o = [0, 1, 2].filter((a) => a !== axis), c = [x + DIR[d][0], y + DIR[d][1], z + DIR[d][2]];
        const s = o.map((a) => v[a] - at[a] > .5 ? 1 : -1), move = (i, j) => { const q = c.slice(); q[o[0]] += i * s[0]; q[o[1]] += j * s[1]; return this.solid(...q); };
        const one = move(1, 0), two = move(0, 1);
        return one && two ? .56 : [1, .82, .69, .56][one + two + move(1, 1)];
      });
      on(m, { hide, corner, glow: b.id === 'torch' || b.id === 'lava' });
      if (b.fill && TANK.test(b.id)) on(b.id === 'fluid_storage_unit' ? 'fluid_tank/' + (b.liquid || 'water') : 'fluid_tank/' + (b.liquid || 'water'), { level: b.fill, glow: b.liquid === 'lava' });
      if (b.id === 'cobblestone_generator') for (const l of ['water', 'lava']) if (b[l]) on('cobblestone_generator/' + l, { level: b[l], glow: l === 'lava' });
      if (b.id === 'wind_turbine') moving.push((tick) => {
        const at = mul(place(x + .5, y + 3.5, z + .5, spin('y', -f * Math.PI / 2)), IDENTITY), a = -(b.calm ? .3 : tick * .09);
        return [0, 1, 2, 3].map((i) => ({ m: piece(i ? 'wind_turbine/rotor_blade' : 'wind_turbine/rotor_middle'), at: mul(mul(at, spin('z', a + i * Math.PI * 2 / 3)), place(-.5, -.5, -.5)) }));
      });
      if (b.id === 'star_collector') moving.push(() => [{ m: piece(b.on ? 'star_collector/rod_on' : 'star_collector/rod_off'), at: new Float32Array([1, 0, 0, 0, 0, .869, 0, 0, 0, 0, 1, 0, x, y + .498, z, 1]) }]);
      if (b.id === 'tree_factory' && b.tree) moving.push((tick) => {
        const g = b.grown || clamp((tick % 394) * .003, .02, 1);
        return [{ m: piece('tree/' + b.tree), at: new Float32Array([g, 0, 0, 0, 0, g, 0, 0, 0, 0, g, 0, x + .5 - g / 2, y + .0625, z + .5 - g / 2, 1]) }];
      });
      if (b.id === 'quarry' && b.size) this.quarry(b, solid, glass, moving);
    }

    static pit(b) {
      const back = DIR[((b.f || 0) + 2) % 4], right = DIR[((b.f || 0) + 3) % 4], n = b.size + 1;
      const xs = [b.x, b.x + (back[0] + right[0]) * n], zs = [b.z, b.z + (back[2] + right[2]) * n];
      return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    }

    quarry(b, solid, glass, moving) {
      const [x1, z1, x2, z2] = Scene.pit(b), y = b.y, s = 'scaffolding/', on = (n, x, yy, z, turn = 0) => put(solid, glass, s + n, x, yy, z, turn);
      for (let x = x1 + 1; x < x2; x++) for (const z of [z1, z2]) on('full_horizontal', x, y, z, 1);
      for (let z = z1 + 1; z < z2; z++) for (const x of [x1, x2]) on('full_horizontal', x, y, z, 0);
      for (const [x, z, t] of [[x1, z1, 2], [x2, z1, 3], [x2, z2, 0], [x1, z2, 1]]) {
        if (x !== b.x || z !== b.z) on('corner_down', x, y, z, t);
        for (let k = 1; k <= (b.legs ?? 1); k++) on('full_vertical', x, y - k, z);
      }
      moving.push((tick) => {
        const n = b.size, step = 34, cell = Math.floor(tick / step) % (n * n), part = (tick % step) / step, row = Math.floor(cell / n), col = cell % n;
        const px = x1 + 1.5 + (row % 2 ? n - 1 - col : col), pz = z1 + 1.5 + row, py = y - .4 - Math.sin(Math.PI * clamp(part * 1.3 - .15, 0, 1)) * (b.dig ?? .6);
        const out = [], at = (m, x, yy, z, turn = 0) => out.push({ m: piece(s + m), at: mul(place(x, yy, z, spin('y', -turn * Math.PI / 2)), place(-.5, -.5, -.5)) });
        for (let x = x1 + 1; x < x2; x++) at('full_horizontal', x + .5, y + .5, pz, 1);
        for (let z = z1 + 1; z < z2; z++) at('full_horizontal', px, y + .5, z + .5, 0);
        at('slim_vertical_down', px, y + .5, pz);
        for (let k = y; k > py + .5; k--) at('full_slim_vertical', px, k - .5, pz);
        out.push({ m: piece('netherite_drill'), at: mul(place(px, py, pz, spin('y', tick * .5)), place(-.5, -.5, -.5)) });
        return out;
      });
    }

    build() {
      const solid = [], glass = [], moving = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const b of this.map.values()) {
        this.draw(b, solid, glass, moving);
        const [p, q] = this.bounds(b);
        for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], q[a]); }
      }
      let live = moving.length > 0;
      for (let i = 6; i < solid.length && !live; i += STRIDE * 4) live = solid[i] > 1;
      for (let i = 6; i < glass.length && !live; i += STRIDE * 4) live = glass[i] > 1;
      if (!this.map.size) { lo.fill(0); hi.fill(1); }
      return { mesh: stage.mesh(solid, glass), moving, lo, hi, live };
    }

    bounds(b) {
      const at = [b.x, b.y, b.z];
      if (cable(b)) {
        const l = this.links(b), lo = [6 / 16, 6 / 16, 6 / 16], hi = [10 / 16, 10 / 16, 10 / 16];
        l.forEach((v, d) => { if (v) { const a = DIR[d].findIndex(Boolean); if (DIR[d][a] > 0) hi[a] = 1; else lo[a] = 0; } });
        return [add(at, lo), add(at, hi)];
      }
      if (b.id === 'quarry' && b.size && !b.small) { const [x1, z1, x2, z2] = Scene.pit(b); return [[x1, b.y - (b.legs ?? 1), z1], [x2 + 1, b.y + 1, z2 + 1]]; }
      let [lo, hi] = BOX[model(b)];
      if (b.id === 'wind_turbine') [lo, hi] = [[0, 0, 0], [1, 3.94, 1]];
      lo = lo.map((v) => clamp(v, 0, 9)); hi = hi.map((v, a) => a === 1 ? v : clamp(v, 0, 1));
      let p = lo, q = hi;
      for (let r = 0; r < (b.f || 0); r++) { const a = [1 - q[2], p[1], p[0]], c = [1 - p[2], q[1], q[0]]; p = a; q = c; }
      return [add(at, p), add(at, q)];
    }

    reach(b) {
      const all = [this.bounds(b.id === 'quarry' ? { ...b, small: true } : b)];
      if (b.id === 'wind_turbine') for (const [w, h] of [[1.45, .4], [1.1, 1.1], [.4, 1.45]]) {
        const c = [b.x + .5, b.y + 3.5, b.z + .5], r = b.f % 2 ? [.5, h, w] : [w, h, .5];
        all.push([sub(c, r), add(c, r)]);
      }
      return all;
    }
  }

  const PIECES = {};
  function piece(name) {
    if (!PIECES[name]) { const s = [], g = []; put(s, g, name, 0, 0, 0); PIECES[name] = stage.mesh(s, g); }
    return PIECES[name];
  }

  const views = new Set();
  let raf = 0;
  const wake = () => { if (!raf) raf = requestAnimationFrame(turnover); };
  function turnover(now) {
    raf = 0;
    let more = false;
    for (const v of views) if (v.seen && v.step(now)) more = true;
    if (more) wake();
  }
  const watch = new IntersectionObserver((all) => { for (const e of all) { const v = [...views].find((x) => x.cv === e.target); if (v) { v.seen = e.isIntersecting; v.dirty = true; } } wake(); }, { rootMargin: '80px' });
  const resized = new ResizeObserver((all) => { for (const e of all) for (const v of views) if (v.cv === e.target) v.dirty = true; wake(); });

  const FOV = .4;
  class View {
    constructor(canvas, o = {}) {
      this.cv = canvas;
      this.cx = canvas.getContext('2d');
      this.o = o;
      this.yaw = o.yaw ?? .66;
      this.pitch = o.pitch ?? .5;
      this.zoom = o.zoom ?? 1;
      this.shift = [0, 0, 0];
      this.marks = [];
      this.dirty = true;
      this.last = -1;
      this.pulses = null;
      views.add(this);
      watch.observe(canvas);
      resized.observe(canvas);
      if (o.turn !== false) this.handle();
    }

    get stage() { return this.o.stage || stage; }
    show(scene) { this.scene = scene; this.rebuild(); return this; }

    rebuild() {
      if (this.built) this.stage.free(this.built.mesh);
      this.built = this.scene.build();
      this.touch();
    }

    touch() { this.dirty = true; wake(); }
    drop() { views.delete(this); watch.unobserve(this.cv); resized.unobserve(this.cv); if (this.built) this.stage.free(this.built.mesh); }

    get box() { return this.o.box || [this.built.lo, this.built.hi]; }

    camera(w, h) {
      const [lo, hi] = this.box, mid = add(this.o.mid || [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2), this.shift), asp = w / h, t = Math.tan(FOV / 2), m = this.o.margin ?? .86, [top, low] = this.o.room || [0, 0];
      const see = (yaw, p) => { const c = Math.cos(p); return [Math.sin(yaw) * c, Math.sin(p), -Math.cos(yaw) * c]; };
      if (this.o.snug) this.snug(see(this.yaw, this.pitch), t, asp, m, 1 - top - low);
      else if (!this.far || this.farFor !== asp + this.pitchFor + top + low + (this.o.box ? 1 : this.built.lo.join() + this.built.hi.join())) {
        const p0 = this.pitchFor = this.o.pitch ?? .5;
        let far = 0;
        for (const yaw of this.o.tight ? [this.o.yaw ?? .66] : [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i * Math.PI / 4)) {
          const f = see(yaw, p0), s = norm(cross(f, [0, 1, 0])), u = cross(s, f);
          for (let i = 0; i < 8; i++) {
            const c = sub([i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]], [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2)), z = dot(c, f);
            far = Math.max(far, Math.abs(dot(c, s)) / (t * asp * m) + z, Math.abs(dot(c, u)) / (t * m * (1 - top - low)) + z);
          }
        }
        this.far = far;
        this.farFor = asp + this.pitchFor + top + low + (this.o.box ? 1 : this.built.lo.join() + this.built.hi.join());
      }
      const dir = see(this.yaw, this.pitch), d = this.far / this.zoom, eye = add(mid, dir, d);
      const V = look(eye, mid), P = this.o.flat ? ortho(this.o.flat * asp, this.o.flat, .1, d * 4) : persp(FOV, asp, Math.max(.05, d * .02), d * 6 + 60), side = this.aim?.[0] || 0, lift = this.o.sink === undefined ? low - top + (this.aim?.[1] || 0) : this.sink(mid, dir, d, t);
      if (this.o.flat) P[13] += lift; else { P[8] -= side; P[9] -= lift; }
      return { eye, mid, d, lift, side, view: mul(P, V) };
    }

    sink(mid, f, d, t) {
      const [at, x0, z0, x1, z1] = this.o.sink, u = cross(f, norm(cross([0, 1, 0], f))), g = (this.o.ground ?? this.box[0][1]) - mid[1];
      const low = Math.min(...[x0, x1].flatMap((x) => [z0, z1].map((z) => { const c = [x - mid[0], g, z - mid[2]]; return dot(c, u) / ((d - dot(c, f)) * t); })));
      return clamp(2 * at - 1 - low, -.7, .06);
    }

    snug(f, t, asp, m, tall) {
      const key = [...f, asp, tall].join();
      if (this.snugFor === key) return;
      this.snugFor = key;
      const [lo, hi] = this.box, mid = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2), s = norm(cross([0, 1, 0], f)), u = cross(f, s);
      this.ends ??= [...new Set(this.o.snug.flatMap((e) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [0, 1, 2].map((a) => e[i >> a & 1][a]).join())))].map((k) => k.split(',').map(Number));
      const q = this.ends.map((e) => { const c = sub(e, mid); return [dot(c, s), dot(c, u), dot(c, f)]; });
      const span = (far) => {
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        for (const [x, y, z] of q) { const d = (far - z) * t, a = x / d / asp, b = y / d; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
        return [x0, x1, y0, y1];
      };
      let near = Math.max(...q.map((c) => c[2])) + .1, far = near + 400;
      for (let i = 0; i < 30; i++) { const at = (near + far) / 2, [a, b, c, d] = span(at); if (b - a > 2 * m || d - c > 2 * m * tall) near = at; else far = at; }
      const [a, b, c, d] = span(far);
      this.far = far;
      this.aim = [-(a + b) / 2, -(c + d) / 2];
    }

    step(now) {
      const calm = (still.matches && !this.busy) || this.o.still, rate = this.o.rate || 1, tick = calm ? 0 : Math.floor(now / TICK * rate) / rate;
      const live = (this.built?.live || this.pulses) && !calm;
      if (this.slide && !this.held) { this.yaw += this.slide; this.slide *= .9; if (Math.abs(this.slide) < .0008) this.slide = 0; this.dirty = true; }
      if (this.built && (this.dirty || (live && tick !== this.last))) { this.draw(tick); this.dirty = false; this.last = tick; }
      return live || this.dirty || !!this.slide;
    }

    draw(tick) {
      this.o.before?.(this, tick);
      const k = this.o.scale || Math.min(devicePixelRatio || 1, 2), w = Math.round(this.cv.clientWidth * k) || this.cv.width, h = Math.round(this.cv.clientHeight * k) || this.cv.height;
      if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
      const c = this.cam = this.camera(w, h), [lo, hi] = [this.built.lo, this.built.hi];
      const mid = [0, 1, 2].map((a) => (lo[a] + hi[a]) / 2), reach = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 1.2;
      const moving = this.built.moving.flatMap((f) => f(tick)).concat(this.living || [], this.extra || []);
      const marks = this.marks.slice();
      if (this.pulses) this.pulses(marks, tick);
      const pad = this.o.pad ?? 1.6, fl = this.o.floor === false ? null : {
        area: this.o.area || [lo[0] - pad, lo[2] - pad, hi[0] - lo[0] + pad * 2, hi[2] - lo[2] + pad * 2], y: (this.o.ground ?? lo[1]) - .002,
        line: this.o.line || [.82, .9, 1, .38], field: this.o.field || [0, 0, 0, 0], fade: this.o.fade !== false };
      const pic = this.stage.render({ mesh: this.built.mesh, moving, eye: c.eye, view: c.view, sun: norm(this.o.sun || [-.42, .82, -.46]), reach, middle: mid, floor: fl, tick, crisp: this.o.crisp, cut: this.o.cut, night: this.o.night, fire: this.o.fire, shade: this.o.shade !== false, marks }, w, h);
      this.cx.clearRect(0, 0, w, h);
      this.cx.drawImage(pic, 0, pic.height - h, w, h, 0, 0, w, h);
      this.o.after?.(this, tick);
      if (this.o.first) { this.o.first(); this.o.first = null; }
    }

    screen(p) {
      const m = this.cam.view, q = [0, 1, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
      return [(q[0] / q[2] * .5 + .5) * this.cv.clientWidth, (.5 - q[1] / q[2] * .5) * this.cv.clientHeight];
    }

    ray(e) {
      const r = this.cv.getBoundingClientRect(), nx = ((e.clientX - r.left) / r.width) * 2 - 1 - (this.cam.side || 0), ny = 1 - ((e.clientY - r.top) / r.height) * 2 - (this.cam.lift || 0);
      const { eye, mid } = this.cam, f = norm(sub(mid, eye)), s = norm(cross(f, [0, 1, 0])), u = cross(s, f), t = Math.tan(FOV / 2);
      return { from: eye, to: norm(add(add(f, s, nx * t * (r.width / r.height)), u, ny * t)) };
    }

    pick(e, floor = null) {
      const { from, to } = this.ray(e);
      let best = null;
      for (const b of this.scene.map.values()) {
        if (b.gone) continue;
        const [lo, hi] = this.scene.bounds(b);
        let a = 0, z = 1e9, side = -1;
        for (let i = 0; i < 3 && a <= z; i++) {
          if (Math.abs(to[i]) < 1e-9) { if (from[i] < lo[i] || from[i] > hi[i]) z = -1; continue; }
          const p = (lo[i] - from[i]) / to[i], q = (hi[i] - from[i]) / to[i], n = Math.min(p, q);
          if (n > a) { a = n; side = [[3, 1], [5, 4], [0, 2]][i][to[i] > 0 ? 0 : 1]; }
          z = Math.min(z, Math.max(p, q));
        }
        if (a <= z && side >= 0 && (!best || a < best.t)) best = { t: a, block: b, side };
      }
      if (floor !== null && to[1] < 0) {
        const t = (floor - from[1]) / to[1];
        if (t > 0 && (!best || t < best.t)) { const p = add(from, to, t); return { t, block: null, side: 4, cell: [Math.floor(p[0]), floor - 1, Math.floor(p[2])] }; }
      }
      if (best) best.cell = [best.block.x, best.block.y, best.block.z];
      return best;
    }

    handle() {
      const cv = this.cv, fingers = new Map();
      let moved = 0, gap = 0;
      cv.addEventListener('pointerdown', (e) => {
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
        cv.setPointerCapture(e.pointerId);
        moved = 0; this.slide = 0; this.held = true;
        if (fingers.size === 2) { const [a, b] = [...fingers.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); }
        cv.classList.add('held');
      });
      cv.addEventListener('pointermove', (e) => {
        const was = fingers.get(e.pointerId);
        if (!was) { if (e.pointerType === 'mouse') this.o.hover?.(e); return; }
        const dx = e.clientX - was[0], dy = e.clientY - was[1];
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
        moved += Math.hypot(dx, dy);
        if (moved < 5) return;
        if (fingers.size === 2 && this.o.free) {
          const [a, b] = [...fingers.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]);
          this.zoom = clamp(this.zoom * g / (gap || g), .45, 5); gap = g;
          this.slip(dx / 2, dy / 2);
        } else if (this.o.free && (e.shiftKey || e.buttons === 4 || e.buttons === 2)) this.slip(dx, dy);
        else {
          this.slide = still.matches ? 0 : dx * .0045;
          this.yaw += dx * .0085;
          this.pitch = clamp(this.pitch + dy * .007, this.o.low ?? .06, 1.45);
        }
        this.o.moved?.(e);
        this.touch();
      });
      const up = (e) => {
        if (!fingers.delete(e.pointerId)) return;
        if (!fingers.size) { this.held = false; cv.classList.remove('held'); }
        if (e.type === 'pointerup' && moved < 5) { this.slide = 0; this.o.tap?.(e); }
        wake();
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
      cv.addEventListener('pointerleave', (e) => { if (!fingers.size) this.o.leave?.(e); });
      if (this.o.free) {
        cv.addEventListener('wheel', (e) => { if (this.o.wheel && !this.o.wheel(e)) return; e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * .0012), .45, 5); this.touch(); }, { passive: false });
        cv.addEventListener('contextmenu', (e) => e.preventDefault());
      }
      cv.addEventListener('keydown', (e) => {
        const k = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
        if (!k || e.altKey || e.ctrlKey) return;
        e.preventDefault();
        this.yaw += k[0]; this.pitch = clamp(this.pitch + k[1], .06, 1.45); this.touch();
      });
    }

    slip(dx, dy) {
      const { eye, mid, d } = this.cam, f = norm(sub(mid, eye)), s = norm(cross(f, [0, 1, 0])), k = d * 2 * Math.tan(FOV / 2) / this.cv.clientHeight, g = norm([f[0], 0, f[2]]);
      this.shift = add(add(this.shift, s, -dx * k), g, dy * k / Math.max(.35, Math.sin(this.pitch)));
      const [lo, hi] = this.box, [p, q] = this.o.roam || [add(lo, [1, 1, 1], -1), add(hi, [1, 1, 1])];
      this.shift = this.shift.map((v, a) => { const c = (lo[a] + hi[a]) / 2; return clamp(v, p[a] - c, q[a] - c); });
      this.touch();
    }
  }

  const TAG = document.currentScript.src.split('?')[1], url = (f) => HOME + f + (TAG ? '?' + TAG : '');
  const again = async (act, n = 3) => { for (;;) try { return await act(); } catch (e) { if (--n < 1) throw e; await new Promise((go) => setTimeout(go, 500)); } };
  const get = (f) => again(async () => { const r = await fetch(url(f)); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
  const picture = (f) => again(async () => { const i = new Image(); i.src = url(f); await i.decode(); return i; });

  let ready, stage;
  function load() {
    return ready || (ready = (async () => {
      must();
      const [data, facts, sheet] = await Promise.all([get('models.json'), get('data.json'), picture('textures.png')]);
      DATA = facts;
      TEX = data.tex.map(([size, ticks, kind, ...at]) => { const t = { size, ticks, kind, at, frames: at.length / 2, layer: LAYERS }; LAYERS += t.frames; return t; });
      for (const [name, a] of Object.entries(data.models)) {
        const list = [];
        for (let i = 0; i < a.length; i += 22) list.push({ tex: a[i], side: a[i + 1], p: a.slice(i + 2, i + 14).map((v) => v / 1600), u: a.slice(i + 14, i + 22).map((v) => v / 1600) });
        MODEL[name] = list;
        const at = (a) => list.flatMap((q) => [0, 1, 2, 3].map((i) => q.p[i * 3 + a]));
        BOX[name] = [[0, 1, 2].map((a) => Math.min(...at(a))), [0, 1, 2].map((a) => Math.max(...at(a)))];
        FULL[name] = DIR.map((_, d) => list.some((q) => q.side === d && !TEX[q.tex].kind && Math.abs(size(q)) > .995));
      }
      stage = new Stage();
      stage.textures(sheet);
      return Industry;
    })());
  }
  const size = (q) => { const p = [0, 1, 2].map((i) => [q.p[i * 3], q.p[i * 3 + 1], q.p[i * 3 + 2]]); const c = cross(sub(p[1], p[0]), sub(p[2], p[0])); return Math.hypot(...c); };

  const Industry = { can, must, load, get, picture, put, bar, frame, place, spin, mul, persp, ortho, look, add, sub, dot, cross, norm, clamp, key, DIR, BACK, STRIDE, still, TICK, home: HOME, shade: { VERT, LIGHT },
    Scene, View, Stage, piece, wake, views, get stage() { return stage; }, set stage(s) { stage = s; }, get models() { return MODEL; }, get full() { return FULL; }, get data() { return DATA; }, set data(d) { DATA = d; } };
  window.Industry = Industry;
})();
