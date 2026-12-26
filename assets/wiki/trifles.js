(() => {
  'use strict';
  const { Industry } = window, still = matchMedia('(prefers-reduced-motion: reduce)');
  const all = (q, n) => [...n.querySelectorAll(q)];
  const fill = (text, d) => text.replace(/\{(\w+)\}/g, (m, k) => d[k] ?? m);
  const make = (cls, tag = 'span', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };
  const FEET = .5, REACH = .62, TALL = 2.15;

  function stand(root) {
    const d = JSON.parse(root.dataset.stand), scene = root.querySelector('[data-creature]'), box = scene.querySelector('.beast-view'), { beast, view } = scene.beast;
    const at = Object.fromEntries(d.order.map((k, i) => [k, i])), low = root.querySelector('[data-low]'), quick = all('[data-pose]', root);
    const s = { at: 0, low: false, arms: true, plate: true, pose: 3, bag: ['feather', 'stick', 'bow', null, null, null, null, null, null], on: { head: 'iron_helmet', chest: 'iron_chestplate', legs: 'iron_leggings', feet: 'iron_boots', main: 'iron_sword', off: 'shield' } };

    const hud = make('screen-hud', 'div'), line = make('hud-line', 'p'), belt = make('hud-bar', 'div');
    line.setAttribute('role', 'status');
    const slots = s.bag.map((_, i) => { const b = make('hud-slot', 'button'); b.type = 'button'; b.addEventListener('click', () => take(i)); belt.append(b); return b; });
    hud.append(line, belt); box.append(hud);
    const tell = (text, hot) => { line.textContent = text; line.toggleAttribute('data-hot', !!hot); };

    const PARTS = { head: ['helmet'], chest: ['chest', 'chest_r', 'chest_l'], legs: ['legs', 'legs_r', 'legs_l'], feet: ['boots_r', 'boots_l'], off: ['shield'] };
    const wear = () => {
      const gone = new Set([...s.plate ? [] : ['plate'], ...s.arms ? [] : ['wood_r', 'wood_l'], ...['iron_sword', 'bow'].filter((k) => k !== s.on.main), ...Object.keys(PARTS).filter((k) => !s.on[k]).flatMap((k) => PARTS[k])]);
      beast.worn = beast.data.bones.map(([n]) => (gone.has(n) ? null : [1, 1, 1, 0]));
    };
    const paint = () => {
      slots.forEach((b, i) => {
        const k = s.bag[i], n = make('trifle-icon', 'i');
        n.style.setProperty('--i', at[k]);
        b.replaceChildren(...k ? [n] : []);
        b.classList.toggle('on', i === s.at);
        b.setAttribute('aria-pressed', String(i === s.at)); b.setAttribute('aria-label', `${i + 1}. ${k ? d.names[k] : d.act.slot}`);
      });
      quick.forEach((b, i) => b.setAttribute('aria-pressed', String(i === s.pose)));
      low.setAttribute('aria-pressed', String(s.low));
      wear(); view.touch();
    };
    const take = (i) => { s.at = i; tell(s.bag[i] ? d.names[s.bag[i]] : ''); paint(); };
    const pose = (i) => {
      s.pose = (i + d.poses.length) % d.poses.length; s.arms = true;
      beast.base = beast.home = 'p' + s.pose; beast.play(beast.base);
      if (still.matches) beast.was = null;
      tell(fill(d.say.pose, { name: d.poses[s.pose], n: s.pose + 1, all: d.poses.length }), true); paint();
    };

    const under = (y) => {
      const on = s.on;
      return y >= .1 && y < .55 && on.feet ? 'feet' : y >= .9 && y < 1.6 && on.chest ? 'chest' : y >= .4 && y < 1.2 && on.legs ? 'legs' : y >= 1.6 && on.head ? 'head' : !on.main && on.off ? 'off' : 'main';
    };
    const use = (y, sneak) => {
      const k = s.bag[s.at];
      if (k === 'feather') { pose(s.pose + (sneak ? -1 : 1)); return; }
      if (k === 'stick') {
        if (sneak) { s.plate = !s.plate; tell(d.say[s.plate ? 'plate' : 'off']); } else if (s.arms && (s.on.main || s.on.off)) tell(d.say.busy);
        else { s.arms = !s.arms; tell(d.say[s.arms ? 'arms' : 'bare']); }
        paint(); return;
      }
      const place = k ? d.places[k] : under(y);
      if (k && !s.arms && (place === 'main' || place === 'off')) { tell(d.act.armless); return; }
      if (!k && !s.on[place]) { tell(d.act.nothing); return; }
      [s.bag[s.at], s.on[place]] = [s.on[place] || null, k || null];
      tell(s.bag[s.at] ? d.names[s.bag[s.at]] : ''); paint();
    };

    const hit = (e) => {
      const { from, to } = view.ray(e), flat = Math.hypot(to[0], to[2]), nx = -to[0] / flat, nz = -to[2] / flat;
      const t = ((nx * .25 - from[0]) * nx + (nz * .25 - from[2]) * nz) / (to[0] * nx + to[2] * nz), p = from.map((v, i) => v + to[i] * t), y = p[1] - FEET;
      return Math.abs(p[0] * nz - p[2] * nx) < REACH && y > -.05 && y < TALL ? Math.max(0, y) : null;
    };
    view.o.tap = (e) => { const y = hit(e); if (y !== null) use(y, s.low || e.shiftKey); };
    const look = view.o.hover;
    view.o.hover = (e) => { look?.(e); if (view.cam) box.classList.toggle('stand-near', hit(e) !== null); };
    low.addEventListener('click', () => { s.low = !s.low; paint(); });
    quick.forEach((b, i) => b.addEventListener('click', () => pose(i)));
    root.addEventListener('keydown', (e) => {
      if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.altKey && !e.metaKey) { take(+e.key - 1); e.preventDefault(); }
      if (e.key === 'Enter' && e.target.tagName === 'CANVAS') {
        const top = { head: 1.8, chest: 1.3, legs: .7, feet: .3, main: 0, off: 0 }, next = Object.keys(top).find((k) => s.on[k]);
        use(next ? top[next] : 1, s.low || e.shiftKey); e.preventDefault();
      }
    });
    beast.dress = wear;
    if (still.matches) beast.was = null;
    paint();
    for (const n of all('[data-live]', root)) n.hidden = false;
    for (const n of all('[data-plain]', root)) n.hidden = true;
    root.stand = { s, use, pose, take, hit };
  }

  for (const root of all('[data-stand]', document)) {
    const scene = root.querySelector('[data-creature]');
    if (scene.beast) stand(root); else scene.addEventListener('ready', () => stand(root), { once: true });
  }
})();
