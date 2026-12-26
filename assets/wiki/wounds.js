(() => {
  'use strict';
  const { Industry } = window, root = document.querySelector('[data-tracks]');
  if (!Industry || !root) return;
  const { still } = Industry, words = JSON.parse(root.dataset.tracks), scene = root.querySelector('[data-creature]');
  const say = root.querySelector('.tracks-say'), rows = [...root.querySelectorAll('.tracks-list button')], said = words.start;

  scene.addEventListener('ready', () => {
    const { beast, view } = scene.beast, { ways, pins } = beast.data, box = scene.querySelector('.beast-view'), k = beast.k;
    const find = () => ways.find((w) => w.pass.every(([i, v]) => said[i] === v));
    let way = null;

    const wear = () => {
      beast.worn = beast.data.bones.map(([n]) => {
        const fork = /^(?:lever|turn)(\d)_(\d)$/.exec(n);
        if (fork) return said[fork[1] - 1] === +fork[2] ? [1, 1, 1, 0] : null;
        return n.startsWith('lit_') && !way.lit.includes(n) ? null : [1, 1, 1, 0];
      });
    };
    beast.dress = wear;

    const ride = () => {
      beast.base = 'end_' + way.end;
      beast.play(still.matches ? beast.base : way.move);
      beast.was = null;
      view.touch();
    };
    const paint = (first) => {
      const next = find(), same = next === way;
      way = next;
      wear();
      const met = way.pass.map(([i]) => i), hurt = way.hurt !== null && way.end !== 'raised' ? 'hurt_' : '';
      rows.forEach((b, i) => { b.setAttribute('aria-checked', String(!!said[i])); b.classList.toggle('idle', !met.includes(i)); });
      say.textContent = words.fates[hurt + way.end];
      if (same && !first) view.touch(); else ride();
    };
    const pull = (i) => { said[i] = +!said[i]; paint(); };

    const tag = (cls, text, p, node = document.createElement('span')) => {
      node.className = cls; node.textContent = text;
      node.setAttribute('aria-hidden', 'true');
      box.append(node);
      return { node, p: p.map((v) => v * k) };
    };
    const levers = pins.forks.map((p, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.tabIndex = -1;
      b.addEventListener('click', () => pull(i));
      return tag('tracks-pin', i + 1, p, b);
    });
    const ends = Object.entries(words.ends).map(([name, text]) => { const t = Object.assign(tag('tracks-end', text, pins[name]), { name }); t.node.dataset.end = name; return t; });
    const half = new Map(), pin = ({ node, p }, gap, up = 0) => {
      let [x, y] = view.screen([p[0], p[1] + up, p[2]]);
      if (gap) { if (!half.get(node)) half.set(node, node.offsetWidth / 2); const w = half.get(node) + 2; x = Math.max(w, Math.min(box.clientWidth - w, x)); }
      node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    addEventListener('resize', () => half.clear());

    view.o.tap = ride;
    view.o.after = (v, tick) => {
      const past = beast.name === way.move ? tick / 20 - beast.since : 1e3;
      levers.forEach((l) => pin(l));
      for (const l of ends) {
        const mine = l.name === way.end, wound = l.name === 'hurt' && way.hurt !== null, now = mine && past >= way.stop || wound && past >= way.hurt && past < way.hurt + 1.5;
        l.node.classList.toggle('on', mine || wound);
        l.node.classList.toggle('now', now);
        pin(l, true, now && l.name === 'bed' ? 2.1 : 0);
      }
      let last = -1;
      way.pass.forEach(([i, , t]) => { if (past >= t - .15) last = i; });
      rows.forEach((b, i) => b.classList.toggle('now', past < 1e3 && i === last));
    };

    rows.forEach((b, i) => b.addEventListener('click', () => pull(i)));
    for (const n of root.querySelectorAll('[data-live]')) n.hidden = false;
    root.querySelector('[data-plain]').hidden = true;
    root.tracks = { beast, view, said, pull, get way() { return way; } };
    paint(true);
  });
})();
