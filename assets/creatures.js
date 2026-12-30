(() => {
  'use strict';
  const { Industry } = window;
  const all = (q, n = document) => [...n.querySelectorAll(q)];
  const roots = all('[data-creature]'), altars = all('[data-altar]');
  if (!Industry || !roots.length && !altars.length) return;
  const { mul, place, norm, cross, sub, clamp, still } = Industry;
  const TAG = document.currentScript.src.split('?')[1], HOME = new URL('creatures/', document.currentScript.src).href;
  const SHEET = 512, RAD = Math.PI / 180, FADE = .18;
  const file = (f) => HOME + f + (TAG ? '?' + TAG : '');

  class Zoo extends Industry.Stage {
    constructor(n) {
      super(SHEET);
      const gl = this.gl;
      this.array = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.array);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, SHEET, SHEET, n);
      for (const [p, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl['TEXTURE_' + p], gl[v]);
    }

    skin(img, layer) {
      const gl = this.gl;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.array);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, img.naturalWidth, img.naturalHeight, 1, gl.RGBA, gl.UNSIGNED_BYTE, img);
    }
  }

  const rotate = (x, y, z) => {
    const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
    return [e * c, f * c, -d, e * d * b - f * a, f * d * b + e * a, c * b, e * d * a + f * b, f * d * a - e * b, c * a];
  };
  const face = (s, [x1, y1, z1], [x2, y2, z2]) => [
    [[x2, y2, z1], [x2, y1, z1], [x1, y1, z1], [x1, y2, z1]], [[x2, y2, z2], [x2, y1, z2], [x2, y1, z1], [x2, y2, z1]],
    [[x1, y2, z2], [x1, y1, z2], [x2, y1, z2], [x2, y2, z2]], [[x1, y2, z1], [x1, y1, z1], [x1, y1, z2], [x1, y2, z2]],
    [[x1, y2, z1], [x1, y2, z2], [x2, y2, z2], [x2, y2, z1]], [[x1, y1, z2], [x1, y1, z1], [x2, y1, z1], [x2, y1, z2]]][s];

  class Beast {
    constructor(zoo, data, layer, shift = [0, 0, 0]) {
      Object.assign(this, { zoo, data, shift, k: data.scale / 16, base: Object.keys(data.anims)[0], home: Object.keys(data.anims)[0], pose: new Float32Array(data.bones.length * 9), was: null, lift: 0, turn: [0, 0], gaze: [0, 0] });
      const parts = data.bones.map(() => []);
      for (const [b, p, q, o, r, faces] of data.cubes) {
        const m = rotate(...r.map((v) => v * RAD));
        faces.forEach((uv, s) => {
          if (!uv) return;
          const v = face(s, p, q).map((c) => { const [x, y, z] = sub(c, o); return [m[0] * x + m[3] * y + m[6] * z + o[0], m[1] * x + m[4] * y + m[7] * z + o[1], m[2] * x + m[5] * y + m[8] * z + o[2]].map((w) => w * this.k); });
          const n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0]))), [u0, v0, u1, v1] = uv.map((w) => w / SHEET), e = .02 / SHEET;
          const rect = [Math.min(u0, u1) + e, Math.min(v0, v1) + e, Math.max(u0, u1) - e, Math.max(v0, v1) - e], at = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]];
          v.forEach((c, i) => parts[b].push(...c, ...at[i], layer, 1, 0, ...rect, ...n, 1, data.bones[b][4], 0));
        });
      }
      const clear = data.bones.map(([n]) => (data.clear || []).some((p) => n.startsWith(p)));
      this.parts = parts.map((p, i) => (p.length ? clear[i] ? zoo.mesh([], p) : zoo.mesh(p, []) : null));
      this.airy = data.bones.map(([n]) => (data.airy || []).some((p) => n.startsWith(p)));
      this.dress();
      this.play(this.base);
      this.was = null;
    }

    dress(look = this.suit) {
      const all = this.data.looks || {}, l = all[look] || all[Object.keys(all)[0]] || {}, has = (list, n) => list.some((p) => n.startsWith(p));
      this.worn = this.data.bones.map(([n]) => {
        if (l.hide && has(l.hide, n) || l.only && !has(l.only, n)) return null;
        const d = l.dye && l.dye.find(([p]) => n.startsWith(p));
        return d ? d[1] : [1, 1, 1, 0];
      });
    }

    static read(keys, t, loop, out, at) {
      const last = keys.length - 1;
      if (t <= keys[0][0] || !last) { for (let a = 0; a < 3; a++) out[at + a] = keys[0][a + 1]; return; }
      if (t >= keys[last][0]) { for (let a = 0; a < 3; a++) out[at + a] = keys[last][a + 1]; return; }
      let i = 0;
      while (keys[i + 1][0] < t) i++;
      const p = keys[i], q = keys[i + 1], u = (t - p[0]) / (q[0] - p[0]), bent = p[4] || q[4], wrap = loop && last > 1;
      const o = keys[i - 1] || (wrap ? keys[last - 1] : p), r = keys[i + 2] || (wrap ? keys[1] : q);
      for (let a = 1; a < 4; a++) {
        const m = (q[a] - o[a]) / 2, n = (r[a] - p[a]) / 2;
        out[at + a - 1] = bent ? ((2 * p[a] - 2 * q[a] + m + n) * u + 3 * (q[a] - p[a]) - 2 * m - n) * u * u + m * u + p[a] : p[a] + (q[a] - p[a]) * u;
      }
    }

    play(name) {
      this.was = this.pose.slice();
      this.name = name;
      this.since = null;
      this.done = false;
    }

    get move() { return this.data.anims[this.name]; }
    rise(name) { return (this.data.rise?.[name] || 0) * this.k; }

    set(now) {
      if (this.since === null || now < this.since) this.since = now;
      const [length, loop, tracks] = this.move, past = now - this.since;
      if (!loop && past > length + (this.name === 'death' ? 1.3 : .45)) { this.play(this.base); this.dress(); this.done = true; return this.set(now); }
      const p = this.pose, t = loop === 1 ? past % length : Math.min(past, length), w = this.was ? clamp(past / FADE, 0, 1) : 1;
      for (let i = 0; i < p.length; i++) p[i] = i % 9 > 5 ? 1 : 0;
      for (const [b, c, keys] of tracks) Beast.read(keys, t, loop === 1, p, b * 9 + c * 3);
      if (this.base !== this.home && this.name !== this.base) {
        const named = new Set(tracks.map((k) => k[0])), [long, , under] = this.data.anims[this.base];
        for (const [b, c, keys] of under) if (!named.has(b)) Beast.read(keys, now % long, true, p, b * 9 + c * 3);
      }
      this.lift += (this.rise(this.name) - this.lift) * .09;
      if (w < 1) for (let i = 0; i < p.length; i++) p[i] = this.was[i] + (p[i] - this.was[i]) * w; else this.was = null;
      const calm = this.name === this.base || /^(idle|walk|snore)/.test(this.name);
      for (const a of [0, 1]) this.turn[a] += ((calm ? this.gaze[a] : 0) - this.turn[a]) * .12;
      this.world = this.data.bones.map(([, up, o, rest, , head], i) => {
        const j = i * 9, r = rotate((p[j] + rest[0]) * RAD + (head ? this.turn[1] : 0), (p[j + 1] + rest[1]) * RAD + (head ? this.turn[0] : 0), (p[j + 2] + rest[2]) * RAD), s = [p[j + 6], p[j + 7], p[j + 8]], k = this.k;
        const m = new Float32Array([r[0] * s[0], r[1] * s[0], r[2] * s[0], 0, r[3] * s[1], r[4] * s[1], r[5] * s[1], 0, r[6] * s[2], r[7] * s[2], r[8] * s[2], 0, 0, 0, 0, 1]), c = o.map((v) => v * k);
        for (let a = 0; a < 3; a++) m[12 + a] = c[a] + p[j + 3 + a] * k - m[a] * c[0] - m[4 + a] * c[1] - m[8 + a] * c[2] + (up < 0 ? this.shift[a] + (a === 1 ? this.lift : 0) : 0);
        return { up, m, s };
      });
      this.world.forEach((w) => { w.at = w.up < 0 ? w.m : mul(this.world[w.up].at, w.m); w.seen = Math.min(...w.s) > .002 && (w.up < 0 || this.world[w.up].seen); });
    }

    get items() { return this.parts.flatMap((m, i) => m && this.world[i].seen && this.worn[i] ? [{ m, at: this.world[i].at, dye: this.worn[i], bright: this.airy[i] }] : []); }

    box(name = this.name) { return this.data.boxes[name].map((c) => c.map((v, a) => v * this.k + this.shift[a] + (a === 1 ? this.rise(name) : 0))); }

    look(p) {
      const i = this.data.bones.findIndex((b) => b[5]);
      if (i < 0 || !p) { this.gaze = [0, 0]; return; }
      const d = sub(p, this.data.bones[i][2].map((v, a) => v * this.k + this.shift[a]));
      this.gaze = [clamp(-Math.atan2(d[0], -d[2]), -.9, .9), clamp(Math.atan2(d[1], Math.hypot(d[0], d[2])), -.4, .4)];
    }
  }

  const rgb = (n) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(n).getPropertyValue('--ink').trim() || '#000'; const v = parseInt(c.fillStyle.slice(1), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };

  let zoo;
  const layers = new Map(), known = new Map();
  const names = [...new Set(roots.map((r) => r.dataset.creature).concat('player', altars.length ? 'altar' : [], all('[data-model]').map((r) => r.dataset.model)))];
  names.forEach((n, i) => layers.set(n, i));
  const fetched = (name) => {
    if (!known.has(name)) known.set(name, (async () => {
      Industry.must();
      const img = new Image();
      img.src = file(name + '.webp');
      const [data] = await Promise.all([fetch(file(name + '.json')).then((r) => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); }), img.decode()]);
      zoo ??= new Zoo(names.length);
      zoo.skin(img, layers.get(name));
      return data;
    })());
    return known.get(name);
  };

  async function show(root) {
    const box = root.querySelector('.beast-view'), rows = all('[data-move]', root), mate = root.querySelector('.beast-mate');
    const data = await fetched(root.dataset.creature), beast = new Beast(zoo, data, layers.get(root.dataset.creature));
    if (root.dataset.base) { beast.base = beast.home = root.dataset.base; beast.play(beast.base); beast.was = null; }
    if (root.dataset.suit) { beast.suit = root.dataset.suit; beast.dress(); }
    const cv = document.createElement('canvas'), photo = box.querySelector('img');
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', photo?.alt || root.dataset.creature); cv.tabIndex = 0;
    const leaf = root.classList.contains('kniga-leaf'), wide = !!data.frames;
    let friend = null, near = false, turn = 0;
    const goal = () => {
      if (wide) return (box.clientWidth < 480 && data.frames.slim || data.frames[beast.name] || data.frames[beast.base] || data.frames.all).flat().map((c) => c.map((v) => v * beast.k));
      const [a, b] = [beast.box(beast.base), beast.box()], lo = a[0].map((v, i) => Math.min(v, b[0][i])), hi = a[1].map((v, i) => Math.max(v, b[1][i]));
      lo[1] = Math.max(0, lo[1]);
      if (near && friend) friend.box().forEach((c, k) => c.forEach((v, i) => { if (k) hi[i] = Math.max(hi[i], v); else lo[i] = Math.min(lo[i], v); }));
      return [lo, hi];
    };
    const now = goal(), ends = () => [0, 1].map((k) => [0, 1, 2].map((a) => Math[k ? 'max' : 'min'](...now.map((c) => c[a])))), pairs = () => now.flatMap((c, i) => i % 2 ? [] : [[c, now[i + 1]]]);
    const view = new Industry.View(cv, {
      stage: zoo, rate: 3, yaw: +(root.dataset.yaw || .62), pitch: +(root.dataset.pitch || .2), low: .02, margin: wide ? .97 : .94, ground: 0, cut: -(data.deep || 0) * beast.k - .004, sink: leaf ? [.06, ...(data.feet[beast.base] || [0, 0, 0, 0]).map((v) => v * beast.k)] : undefined, line: leaf ? [0, 0, 0, 0] : [...rgb(box), .3],
      ...wide ? { box: ends(), snug: pairs(), floor: false } : { box: now },
      hover: (e) => { if (!view.cam) return; const r = view.ray(e), d = view.cam.d; beast.look(r.from.map((v, a) => v + r.to[a] * d * .55)); },
      leave: () => beast.look(null),
      tap: () => { const all = rows.length ? rows : Object.keys(data.anims).filter((n) => !data.anims[n][1]), r = all[turn++ % all.length]; go(r.dataset ? r.dataset.move : r, r.dataset && r); },
      before: (v, tick) => {
        beast.set(tick / 20);
        if (near && friend) friend.set(tick / 20);
        if (beast.done) { beast.done = false; mark(null); v.busy = false; if (still.matches) { beast.was = null; requestAnimationFrame(() => v.touch()); } }
        const to = goal();
        let moved = false;
        now.forEach((c, k) => c.forEach((x, i) => { const y = x + (to[k][i] - x) * (v.o.jump ? 1 : .14); if (Math.abs(y - x) > .002) moved = true; c[i] = y; }));
        v.o.jump = false;
        if (wide) {
          if (moved) { v.o.box = ends(); v.o.snug = pairs(); v.ends = v.snugFor = null; }
          [v.built.lo, v.built.hi] = v.o.box;
          return;
        }
        if (moved) v.far = 0;
        v.built.lo = now[0]; v.built.hi = now[1];
        const [lo, hi] = now, cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2, r = Math.max(hi[0] - cx, hi[2] - cz, (hi[1] - lo[1]) * .42) * 1.14;
        v.o.area = [cx - r, cz - r, r * 2, r * 2];
      },
    });
    const mark = (row) => { root.classList.toggle('acting', !!row); rows.forEach((r) => { r.classList.toggle('now', r === row); r.querySelector('.beast-play')?.setAttribute('aria-pressed', String(r === row)); }); };
    const go = (name, row) => {
      const { look, then } = row?.dataset || {};
      if (row?.classList.contains('now') && data.anims[name][1] && !then) { beast.dress(); beast.play(beast.base); mark(null); view.busy = false; return; }
      if (row) beast.base = then || beast.home;
      beast.dress(look); beast.play(name); view.busy = true; mark(row); view.touch();
    };
    view.o.jump = true;
    view.show({ build: () => ({ mesh: null, moving: [() => beast.items.concat(near && friend ? friend.items : [])], lo: ends()[0], hi: ends()[1], live: true }) });
    box.append(cv);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('live')));
    for (const r of rows) {
      const cell = r.cells ? r.cells[0] : r.querySelector('dd'), b = document.createElement('button');
      b.type = 'button'; b.className = 'beast-play'; b.setAttribute('aria-pressed', 'false');
      b.append(...cell.childNodes); cell.append(b);
      r.addEventListener('click', (e) => {
        if (e.target.closest('a, code')) return;
        if (r.dataset.move === beast.name && beast.move[1]) { go(beast.base); mark(null); } else go(r.dataset.move, r);
      });
    }
    mate?.addEventListener('click', async () => {
      near = !near;
      mate.setAttribute('aria-pressed', String(near));
      if (near && !friend) { const d = await fetched('player'), [lo, hi] = beast.box(beast.base); friend = new Beast(zoo, d, layers.get('player'), [Math.max(hi[0], .5) + .8, 0, Math.min(0, lo[2] * .3)]); }
      view.touch();
    });
    if (mate) mate.hidden = false;
    root.beast = { beast, view, go };
    root.dispatchEvent(new Event('ready'));
  }

  for (const book of all('.kniga')) {
    const leaves = all('.kniga-leaf', book), links = all('.kniga-list a', book), turn = book.querySelector('.kniga-turn');
    let at = Math.max(0, leaves.findIndex((l) => '#' + l.id === location.hash));
    const open = (i, far) => {
      at = (i + leaves.length) % leaves.length;
      leaves.forEach((l, k) => { l.hidden = k !== at; });
      links.forEach((a, k) => (k === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      turn.querySelector('span').textContent = `${at + 1} / ${leaves.length}`;
      if (far && matchMedia('(max-width: 759px)').matches) leaves[at].scrollIntoView({ block: 'start' });
    };
    const flip = (i, far) => { open(i, far); history.replaceState(null, '', '#' + leaves[at].id); };
    links.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); flip(k, true); }));
    turn.querySelector('.back').addEventListener('click', () => flip(at - 1));
    turn.querySelector('.on').addEventListener('click', () => flip(at + 1));
    addEventListener('hashchange', () => { const i = leaves.findIndex((l) => '#' + l.id === location.hash); if (i >= 0) open(i, true); });
    turn.hidden = false;
    open(at);
  }

  async function summon(root) {
    const box = root.querySelector('.beast-view'), cards = all('.altar-card', root), gifts = all('[name="gift"]', root), piles = all('[name="step"]', root), photo = box.querySelector('img');
    let stand = (card) => { const to = root.dataset.shots.replace('{king}', card.dataset.king); if (photo && photo.getAttribute('src') !== to) photo.src = to; };
    const pick = (tell) => {
      const gift = gifts.find((g) => g.checked), step = +piles.find((p) => p.checked).value, card = cards.find((c) => c.dataset.king === gift.value);
      cards.forEach((c) => { c.hidden = c !== card; });
      all('[data-steps]', card).forEach((n) => { n.textContent = n.dataset.steps.split('|')[step - 1]; });
      piles.forEach((p, i) => { const s = p.nextElementSibling; s.querySelector('img').src = gift.nextElementSibling.querySelector('img').src; s.querySelector('b').textContent = card.dataset.portion * [1, 2, 4][i]; });
      if (tell) history.replaceState(null, '', '#' + card.id);
      return stand(card, step, tell);
    };
    const asked = () => { const card = cards.find((c) => '#' + c.id === location.hash); if (card) gifts.find((g) => g.value === card.dataset.king).checked = true; return !!card; };
    for (const i of gifts.concat(piles)) i.addEventListener('change', () => pick(true));
    addEventListener('hashchange', () => { if (asked()) { pick(); root.scrollIntoView({ block: 'nearest' }); } });
    root.querySelector('.altar-put').hidden = false;
    asked();
    pick();
    root.classList.add('ready');

    const rock = await fetched('altar'), stone = new Beast(zoo, rock, layers.get('altar'), [1.25, 0, -.5]);
    const lo = [-2.5, 0, -1.3], hi = [1.85, 4.1, 1.3], cv = document.createElement('canvas');
    let king = null, wanted = null;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', photo?.alt || ''); cv.tabIndex = 0;
    const view = new Industry.View(cv, {
      stage: zoo, rate: 3, yaw: .5, pitch: .16, low: .02, margin: .97, ground: 0, cut: -.004, box: [lo, hi], area: [-3.2, -2.6, 5.7, 5.4], line: [...rgb(box), .3],
      hover: (e) => { if (!view.cam || !king) return; const r = view.ray(e), d = view.cam.d; king.look(r.from.map((v, a) => v + r.to[a] * d * .55)); },
      leave: () => king?.look(null),
      tap: () => { if (!king) return; const own = ['trick', 'hold'].find((n) => king.data.anims[n]); king.turn = !king.turn; king.play(king.turn && own ? own : 'attack'); view.busy = true; view.touch(); },
      before: (v, tick) => {
        stone.set(tick / 20);
        king?.set(tick / 20);
        if (king?.done) { king.done = false; v.busy = false; if (still.matches) { king.was = null; requestAnimationFrame(() => v.touch()); } }
      },
    });
    const call = async (card) => {
      wanted = card;
      const data = await fetched(card.dataset.model);
      if (wanted !== card || king?.card === card) return;
      king = new Beast(zoo, data, layers.get(card.dataset.model), [-.8, 0, .35]);
      king.card = card; king.base = king.home = 'idle';
      const up = data.anims.spawn && !still.matches;
      king.play(up ? 'spawn' : 'idle'); king.was = null;
      if (!up && !still.matches) king.lift = -king.box('idle')[1][1] - .1;
      view.touch();
    };
    stand = (card, step, tell) => {
      stone.worn = stone.data.bones.map(([n]) => n === 'altar' || n.startsWith(card.dataset.king + '_') && +n.slice(-1) <= step ? [1, 1, 1, 0] : null);
      if (king?.card === card) { if (tell) { king.play('attack'); view.busy = true; } view.touch(); }
      return call(card);
    };
    view.show({ build: () => ({ mesh: null, moving: [() => stone.items.concat(king ? king.items : [])], lo, hi, live: true }) });
    box.append(cv);
    await pick();
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('live')));
    root.altar = { stone, view, get king() { return king; } };
  }

  const seen = new IntersectionObserver((list) => { for (const q of list) if (q.isIntersecting) { seen.unobserve(q.target); ('altar' in q.target.dataset ? summon : show)(q.target).catch((e) => console.error(e)); } }, { rootMargin: '400px' });
  for (const r of roots.concat(altars)) seen.observe(r);
})();
