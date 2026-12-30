(() => {
  'use strict';
  const all = (q, n = document) => [...n.querySelectorAll(q)], one = (q, n = document) => n.querySelector(q);
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const still = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 559px)');

  function chart(root) {
    const { told, names, page } = JSON.parse(root.dataset.goals), box = one('.goals-window', root), tip = one('.goals-tip', root), name = one('.goals-name', root);
    const tabs = all('[data-tab]', root), trees = Object.fromEntries(all('[data-tree]', root).map((n) => [n.dataset.tree, n])), nodes = new Map(all('[data-goal]', root).map((n) => [n.dataset.goal, n]));
    let now = tabs[0].dataset.tab, held = null, over = null, pull = null, moved = false;
    const wide = (n) => n.scrollWidth > n.clientWidth + 1;
    const chain = (n) => { const out = []; for (; n; n = nodes.get(n.dataset.up)) out.push(n); return out; };

    function put(n) {
      const w = box.clientWidth, a = box.getBoundingClientRect(), b = n.getBoundingClientRect(), x = b.left - a.left, y = b.top - a.top;
      const pad = small.matches ? 8 : 0, right = w - x + 6, left = x + 58, back = !small.matches && right < Math.max(230, one('b', tip).offsetWidth + 78) && left > right;
      tip.toggleAttribute('data-back', back);
      tip.style.setProperty('--room', Math.min(340, Math.max(right, left)) + 'px');
      tip.style.left = tip.style.right = tip.style.top = tip.style.bottom = '';
      if (small.matches) tip.style.left = tip.style.right = pad + 'px';
      else if (back) tip.style.right = w - x - 58 + 'px';
      else tip.style.left = x - 6 + 'px';
      const tall = tip.offsetHeight, up = y + 6 + tall > box.clientHeight - 8 && y + 46 - tall > 0;
      tip.toggleAttribute('data-up', up);
      const low = small.matches ? 62 : 6;
      if (up) tip.style.bottom = box.clientHeight - y - 46 + (small.matches ? 56 : 0) + 'px';
      else tip.style.top = y + low + 'px';
    }

    function show() {
      const n = over || held;
      tip.hidden = !n;
      box.toggleAttribute('data-dim', !!over && over !== held);
      if (!n) return;
      const [title, text, need, url, where] = told[n.dataset.goal], mine = n === held, { kind } = n.dataset;
      const bar = make('div', 'goals-bar'), say = make('div', 'goals-say'), frame = make('i', 'goal-frame');
      frame.dataset.kind = kind;
      frame.toggleAttribute('data-lit', n.hasAttribute('data-lit'));
      bar.append(frame, one('.goal-thing', n).cloneNode(true), make('b', '', title));
      if (text) { const p = make('p', 'goals-text', text); p.dataset.kind = kind; say.append(p); }
      if (need) say.append(make('p', '', need));
      if (mine && url) { const p = make('p'), a = make('a', '', where || page); a.href = url; p.append(`${page}: `, a); say.append(p); }
      tip.toggleAttribute('data-held', mine);
      tip.replaceChildren(bar, ...say.childNodes.length ? [say] : []);
      put(n);
    }

    function hold(n) {
      held = held === n ? null : n;
      over = null;
      const way = chain(held);
      nodes.forEach((o) => o.toggleAttribute('data-lit', !o.dataset.up || way.includes(o)));
      nodes.forEach((o) => o.setAttribute('aria-pressed', String(o === held)));
      for (const t of Object.values(trees)) one('.lit', t).setAttribute('d', t.contains(held) ? way.map((o) => o.dataset.way || '').join('') : '');
      show();
    }

    function turn(id) {
      if (held) hold(held);
      now = id;
      tabs.forEach((b) => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      for (const [k, t] of Object.entries(trees)) t.hidden = k !== id;
      name.textContent = names[id];
      size();
    }

    function size() {
      const t = trees[now], far = wide(t);
      t.toggleAttribute('data-wide', far);
      one('[data-drag]', root).hidden = !far;
      show();
    }

    tabs.forEach((b, i) => {
      b.addEventListener('click', () => turn(b.dataset.tab));
      b.addEventListener('keydown', (e) => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const next = tabs[(to + tabs.length) % tabs.length];
        turn(next.dataset.tab);
        next.focus();
      });
    });

    const step = (n, key) => {
      if (key === 'ArrowLeft') return nodes.get(n.dataset.up);
      const same = all('.goal', trees[now]);
      if (key === 'ArrowRight') return same.find((o) => o.dataset.up === n.dataset.goal);
      const col = same.filter((o) => o.offsetLeft === n.offsetLeft).sort((a, b) => a.offsetTop - b.offsetTop);
      return col[col.indexOf(n) + { ArrowUp: -1, ArrowDown: 1 }[key]];
    };
    nodes.forEach((n) => {
      n.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !pull) { over = n; show(); } });
      n.addEventListener('pointerleave', () => { if (over === n) { over = null; show(); } });
      n.addEventListener('focus', () => { if (n.matches(':focus-visible')) { over = n; show(); } });
      n.addEventListener('blur', () => { if (over === n) { over = null; show(); } });
      n.addEventListener('click', () => { if (!moved) hold(n); });
      n.addEventListener('keydown', (e) => {
        if (!e.key.startsWith('Arrow')) return;
        e.preventDefault();
        const to = step(n, e.key);
        if (to) { all('.goal', trees[now]).forEach((o) => { o.tabIndex = o === to ? 0 : -1; }); to.focus({ focusVisible: true }); }
      });
    });

    for (const t of Object.values(trees)) {
      t.addEventListener('pointerdown', (e) => { moved = false; if (e.pointerType === 'mouse' && !e.button && wide(t)) pull = [e.clientX, t.scrollLeft]; });
      t.addEventListener('scroll', () => { if (!tip.hidden) put(over || held); }, { passive: true });
      t.addEventListener('dragstart', (e) => e.preventDefault());
    }
    addEventListener('pointermove', (e) => {
      if (!pull) return;
      const far = e.clientX - pull[0], t = trees[now];
      if (!moved && Math.abs(far) > 4) { moved = true; over = null; t.setAttribute('data-held', ''); show(); }
      if (moved) t.scrollLeft = pull[1] - far;
    });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { pull = null; trees[now].removeAttribute('data-held'); });
    addEventListener('click', (e) => { if (held && !moved && !e.target.closest('.goal, .goals-tip')) hold(held); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && held) hold(held); });
    addEventListener('resize', size);
    for (const n of all('[data-live]', root)) n.hidden = false;
    turn(now);
    root.goals = { hold, turn, nodes, get held() { return held; } };
  }

  function fitting(root) {
    const chips = all('.title-chip', root), worn = all('[data-worn]', root), nicks = all('[data-nick]', root), said = one('.titles-chat [data-phrase]', root), plate = one('.titles-plate', root);
    const input = one('input', root), scene = one('[data-creature]', root), glad = ['wave', 'cheer', 'greet'];
    let tone = [1, 1, 1], turn = 0, play = null;
    const dye = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

    const fit = () => plate.toggleAttribute('data-long', plate.textContent.length > 30);

    function wear(chip, quiet) {
      chips.forEach((b) => b.setAttribute('aria-pressed', String(b === chip)));
      const colour = chip.style.getPropertyValue('--tone').trim();
      for (const n of worn) { n.textContent = chip.textContent; n.style.setProperty('--tone', colour); n.toggleAttribute('data-bold', chip.hasAttribute('data-bold')); }
      said.textContent = chip.closest('table').dataset.phrase;
      tone = dye(colour);
      fit();
      play?.(quiet ? null : glad[turn++ % glad.length]);
    }
    chips.forEach((b) => b.addEventListener('click', () => wear(b)));
    input.addEventListener('input', () => {
      const nick = input.value.replace(/[^A-Za-z0-9_]/g, '');
      if (nick !== input.value) input.value = nick;
      nicks.forEach((n) => { n.textContent = nick || input.defaultValue; });
      fit();
      play?.(null);
    });

    scene.addEventListener('ready', () => {
      const { beast, view } = scene.beast, who = beast.data.bones.findIndex(([n]) => n === 'who'), box = one('.beast-view', scene), over = 43 * beast.k;
      beast.dress = () => { beast.worn = beast.data.bones.map(([n]) => (n.startsWith('cloth_') ? [...tone, 0] : [1, 1, 1, 0])); };
      play = (move) => {
        beast.dress();
        if (move && !still.matches) beast.play(move);
        view.touch();
      };
      view.o.tap = () => play(glad[turn++ % glad.length]);
      view.o.after = () => {
        const m = beast.world[who].at, [x, y] = view.screen([m[4] * over + m[12], m[5] * over + m[13], m[6] * over + m[14]]), w = plate.offsetWidth / 2 + 2;
        plate.style.transform = `translate(${Math.round(Math.max(w, Math.min(box.clientWidth - w, x)))}px, ${Math.round(Math.max(26, y))}px) translate(-50%, -100%)`;
      };
      play(null);
    });
    for (const n of all('[data-live]', root)) n.hidden = false;
    wear(one(`[data-title="${root.dataset.titles}"]`, root), true);
    root.titles = { wear };
  }

  for (const n of all('[data-goals]')) chart(n);
  for (const n of all('[data-titles]')) fitting(n);
})();
