(() => {
  'use strict';
  const book = document.querySelector('.book');
  if (!book) return;
  const all = (q, n = book) => [...n.querySelectorAll(q)], one = (q) => book.querySelector(q);
  const tabs = all('.book-tab'), shelves = all('.shelf'), entries = new Map(all('.entry').map((n) => [n.id, n])), find = one('input'), none = one('.book-none');
  const cells = shelves.flatMap((s) => all('.slot', s).map((n) => ({ n, s, id: n.hash.slice(1), name: n.dataset.tip.toLowerCase().replaceAll('ё', 'е') })));
  let open = '', words = '';

  function shelf(g) {
    words = ''; find.value = '';
    for (const c of cells) c.n.hidden = false;
    for (const s of shelves) s.classList.toggle('show', s.dataset.shelf === g);
    for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.shelf === g));
    none.hidden = true;
  }

  function search() {
    words = find.value.trim().toLowerCase().replaceAll('ё', 'е');
    if (!words) return shelf(cells.find((c) => c.id === open).s.dataset.shelf);
    const parts = words.split(/\s+/);
    for (const c of cells) c.n.hidden = !parts.every((p) => c.name.includes(p));
    for (const s of shelves) s.classList.toggle('show', cells.some((c) => c.s === s && !c.n.hidden));
    for (const t of tabs) t.setAttribute('aria-selected', 'false');
    none.hidden = cells.some((c) => !c.n.hidden);
  }

  function show(id, turn = true) {
    if (!entries.has(id)) return;
    open = id;
    for (const [k, n] of entries) n.classList.toggle('show', k === id);
    for (const c of cells) c.n.classList.toggle('here', c.id === id);
    if (turn && !words) shelf(cells.find((c) => c.id === id).s.dataset.shelf);
    book.dispatchEvent(new CustomEvent('entry', { detail: entries.get(id) }));
  }

  book.classList.add('on');
  one('.book-top').hidden = false;
  for (const t of tabs) t.addEventListener('click', () => shelf(t.dataset.shelf));
  find.addEventListener('input', search);
  addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    show(id);
    const n = entries.get(id), r = n?.getBoundingClientRect();
    if (n && (r.top < 0 || r.top > innerHeight * .75)) n.scrollIntoView();
  });
  show(entries.has(location.hash.slice(1)) ? location.hash.slice(1) : cells[0].id);
})();
