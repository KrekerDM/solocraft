(() => {
  'use strict';
  const root = document.querySelector('[data-album]'), store = document.getElementById('atlas');
  if (!root || !store) return;
  const all = (q, n = root) => [...n.querySelectorAll(q)], one = (q, n = root) => n.querySelector(q);
  const items = all('.album-item'), parts = all('.album-part'), tabs = all('.album-sets [data-tab]'), stage = one('.album-stage'), photo = one('.album-photo'), say = one('.album-say'), many = one('[data-many]', stage), lands = one('[data-lands]');
  const kinds = new Map(JSON.parse(store.textContent).kinds.map((k) => [`b-${k.key}`, k.lands]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let now = null;
  const group = (item) => item.closest('.album-part');
  const near = (item, by) => { const list = all('.album-item', group(item)); return list[(list.indexOf(item) + by + list.length) % list.length]; };

  const open = (part) => {
    parts.forEach((p) => p.toggleAttribute('data-off', p !== part));
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === part.dataset.tab)));
  };
  const show = (item) => {
    now = item; open(group(item));
    const link = one('a', item), name = one('b', item).textContent, list = all('.album-item', group(item));
    items.forEach((i) => { i.classList.toggle('on', i === item); });
    photo.style.backgroundImage = `url("${one('img', item).src}")`; photo.src = link.href; photo.alt = name;
    say.replaceChildren(Object.assign(document.createElement('h3'), { textContent: name }), ...[...one('.album-text', item).children].map((n) => n.cloneNode(true)));
    many.textContent = root.dataset.many.replace('{n}', list.indexOf(item) + 1).replace('{all}', list.length);
    lands.hidden = !kinds.get(item.id)?.length;
    const next = new Image(); next.src = one('a', near(item, 1)).href;
  };
  const look = () => {
    const r = stage.getBoundingClientRect();
    if (r.top < 70 || r.top > innerHeight * .55) stage.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
  };
  const deep = () => { const item = location.hash.startsWith('#b-') && document.getElementById(location.hash.slice(1)); if (item) { show(item); requestAnimationFrame(() => stage.scrollIntoView({ block: 'start' })); } return item; };

  tabs.forEach((b) => b.addEventListener('click', () => show(one('.album-item', parts.find((p) => p.dataset.tab === b.dataset.tab)))));
  items.forEach((i) => one('a', i).addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); show(i); look(); }));
  all('[data-go]').forEach((b) => b.addEventListener('click', () => show(near(now, +b.dataset.go))));
  one('.album-bar').addEventListener('keydown', (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); show(near(now, by)); } });
  lands.addEventListener('click', () => document.dispatchEvent(new CustomEvent('atlas', { detail: { lands: kinds.get(now.id), title: one('b', now).textContent } })));
  let from = null;
  photo.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; photo.setPointerCapture(e.pointerId); });
  photo.addEventListener('pointerup', (e) => { if (!from) return; const x = e.clientX - from.x, y = e.clientY - from.y; from = null; if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) show(near(now, x < 0 ? 1 : -1)); else if (Math.hypot(x, y) < 6) show(near(now, 1)); });
  photo.addEventListener('pointercancel', () => { from = null; });
  photo.addEventListener('dragstart', (e) => e.preventDefault());
  document.addEventListener('album', (e) => { const item = document.getElementById(`b-${e.detail}`); if (item) { show(item); stage.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' }); } });
  addEventListener('hashchange', deep); addEventListener('load', () => { deep(); }, { once: true });
  if (!deep()) show(items[0]);
})();
