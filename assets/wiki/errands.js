(() => {
  'use strict';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== '') n.textContent = text; return n; };

  document.querySelectorAll('[data-errands]').forEach((root) => {
    const d = JSON.parse(root.dataset.errands), board = root.querySelector('.err-board'), way = root.querySelector('.err-way'), tabs = [...root.querySelectorAll('[data-pool]')];
    const own = Object.fromEntries(Object.entries(d.pools).map(([k, p]) => [k, [...p.first]]));
    const order = d.places.map(([k]) => k), called = Object.fromEntries(d.places);
    let pool = 'daily';
    const all = () => d.pools[pool].quests, by = (id) => all().find((q) => q.id === id);

    const deal = () => {
      own[pool] = Object.entries(d.pools[pool].deal).flatMap(([level, many]) => {
        const left = all().filter((q) => q.level === level).map((q) => q.id), fresh = left.filter((id) => !own[pool].includes(id)), from = fresh.length >= many ? fresh : left;
        return Array.from({ length: many }, () => from.splice(Math.floor(Math.random() * from.length), 1)[0]);
      });
    };

    const route = () => {
      const has = (id) => own[pool].includes(id), trips = new Map(), hell = own[pool].some((id) => by(id).place === 'nether');
      for (const id of own[pool]) { const at = id === 'gold' && hell ? 'nether' : by(id).place; trips.set(at, [...(trips.get(at) || []), by(id).means || by(id).name]); }
      const last = (k) => Number(k === 'home' || k === 'road');
      const list = [...trips].sort(([a, x], [b, y]) => last(a) - last(b) || y.length - x.length || order.indexOf(a) - order.indexOf(b));
      way.replaceChildren(...list.map(([at, names]) => {
        const n = make('li'), more = d.pools[pool].links.filter(([need, some, but, where]) => where === at && need.every(has) && (!some.length || some.some(has)) && !but.some(has));
        n.append(make('b', '', called[at] + '.'), ' ' + names.join(', ') + '.' + more.map((l) => ' ' + l[4]).join(''));
        return n;
      }));
    };

    const note = (id, i, fall) => {
      const q = by(id), n = make('div', 'err-note'), pic = make('span', 'err-pic'), name = make('p', 'err-name'), list = make('select');
      n.dataset.level = q.level;
      pic.style.setProperty('--x', q.pic % d.cols); pic.style.setProperty('--y', Math.floor(q.pic / d.cols)); pic.style.setProperty('--s', '48px');
      list.setAttribute('aria-label', `${d.pick}. ${d.levels[q.level]}`);
      for (const o of all()) {
        if (o.level !== q.level) continue;
        const option = make('option', '', o.name);
        option.value = o.id; option.selected = o.id === id; option.disabled = o.id !== id && own[pool].includes(o.id);
        list.append(option);
      }
      list.addEventListener('change', () => { own[pool][i] = list.value; paint(); board.children[i].querySelector('select').focus({ preventScroll: true }); });
      name.append(list);
      n.append(pic, name, ...(q.means ? [make('p', 'err-means', q.means)] : []), make('p', 'err-task', q.task), make('p', 'err-tip', q.tip), make('p', 'err-gift', q.gifts));
      if (fall && !still.matches) { n.classList.add('falls'); n.style.animationDelay = `${i * .07}s`; }
      return n;
    };

    const paint = (fall) => {
      tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pool === pool)));
      board.replaceChildren(...own[pool].map((id, i) => note(id, i, fall)));
      route();
    };

    tabs.forEach((b) => b.addEventListener('click', () => { pool = b.dataset.pool; paint(true); }));
    root.querySelector('[data-deal]').addEventListener('click', () => { deal(); paint(true); });
    root.querySelectorAll('[data-live]').forEach((n) => { n.hidden = false; });
    paint();
  });
})();
