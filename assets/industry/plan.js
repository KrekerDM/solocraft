(() => {
  'use strict';
  const { Industry } = window;
  const all = (q, n = document) => [...n.querySelectorAll(q)];
  const models = all('[data-model]'), builds = all('[data-plan]');
  if (!Industry || (!models.length && !builds.length)) return;
  const canvas = (box, label) => { const c = document.createElement('canvas'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); box.append(c); return c; };
  const rgb = (n) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(n).getPropertyValue('--ink').trim() || '#000'; const v = parseInt(c.fillStyle.slice(1), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };

  function portrait(box) {
    const id = box.dataset.model, title = box.closest('.unit, .entry')?.querySelector('h2')?.textContent || id;
    const scene = new Industry.Scene([{ id, x: 0, y: 0, z: 0, f: 0, ...JSON.parse(box.dataset.dress || '{}') }]), ends = scene.reach(scene.list[0]), [lo, hi] = ends[0];
    const view = new Industry.View(canvas(box, title), { yaw: .62, pitch: .44, margin: .82, pad: .5, line: [...rgb(box), .3], first: () => box.classList.add('live'), ...(ends[1] ? { snug: ends } : { tight: true }), box: [lo.map((v) => Math.min(v, .2)), hi.map((v) => Math.max(v, .8))] });
    view.show(scene);
  }

  function steps(root, draw) {
    const bar = root.querySelector('.build-bar'), rows = all('.build-steps li', root), next = bar.querySelector('.next'), count = rows.length;
    let at = 0;
    const go = (n) => {
      at = n;
      draw(n);
      for (const b of all('[data-go]', bar)) if (b !== next) b.setAttribute('aria-pressed', String(+b.dataset.go === n));
      rows.forEach((r, i) => r.classList.toggle('now', i === n - 1));
      next.textContent = n === 0 ? next.dataset.first : n < count ? next.dataset.next : next.dataset.last;
    };
    bar.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b === next ? (at + 1) % (count + 1) : +b.dataset.go); });
    rows.forEach((r, i) => r.addEventListener('click', (e) => { if (!e.target.closest('a')) go(i + 1); }));
    bar.hidden = false;
    root.classList.add('on');
    go(0);
  }

  function album(root) {
    const img = root.querySelector('.build-view img');
    root.querySelector('.build-view canvas')?.remove();
    steps(root, (n) => { const to = root.dataset.still.replace('{n}', n); if (img.getAttribute('src') !== to) { img.loading = 'eager'; img.src = to; } });
  }

  function scheme(root, plan, rules) {
    const box = root.querySelector('.build-view'), photo = box.querySelector('img');
    const make = (n) => plan.steps.slice(0, n).flat().map(([id, x, y, z, o]) => ({ id, x, y, z, f: 0, ...JSON.parse(JSON.stringify(o || {})) }));
    const whole = new Industry.Scene(make(plan.steps.length)), ends = whole.list.flatMap((b) => whole.reach(b));
    const lo = [0, 1, 2].map((a) => Math.min(...ends.map(([p]) => p[a]))), hi = [0, 1, 2].map((a) => Math.max(...ends.map(([, q]) => q[a])));
    let fresh = [];
    const [yaw, pitch] = plan.look || [.7, .56];
    const live = new Industry.Live(canvas(box, root.dataset.title), rules, {
      speed: plan.speed || 1, time: plan.time ?? 6500, ground: plan.ground ?? 64, steady: plan.id === 'star',
      view: { yaw, pitch, box: [lo, hi], margin: .86, pad: 1.4, snug: ends, room: [.05, 0], line: [.8, .9, 1, .34], first: () => photo.remove() },
      marks: (out) => { for (const [p, q] of fresh) Industry.frame(out, p.map((v) => v - .03), q.map((v) => v + .03), [1, .86, .29, 1], .025); },
    });
    steps(root, (n) => {
      const list = make(n || plan.steps.length);
      live.set(list, true);
      const news = n ? make(n).slice(make(n - 1).length) : [];
      fresh = news.map((b) => live.scene.reach(b)[0]);
      live.view.touch();
    });
  }

  (async () => {
    try {
      const [, , rules, plans] = await Promise.all([Industry.load(), builds.length && Industry.icons(), builds.length && Industry.get('rules.json'), builds.length && Industry.get('plans.json')]);
      const seen = new IntersectionObserver((list) => { for (const q of list) if (q.isIntersecting) { seen.unobserve(q.target); portrait(q.target); } }, { rootMargin: '300px' });
      for (const m of models) seen.observe(m);
      for (const root of builds) scheme(root, plans.find((p) => p.id === root.dataset.plan), rules);
    } catch (e) { console.error(e); for (const root of builds) if (!root.classList.contains('on')) album(root); }
  })();
})();
