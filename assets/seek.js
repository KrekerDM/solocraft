(() => {
  'use strict';
  const CYR = /(?:иями|ями|ами|ого|его|ому|ему|ыми|ими|иях|ях|ах|ией|ить|ться|ть|ов|ев|їв|ів|ей|ой|ый|ий|ая|яя|ое|ее|ые|ие|ом|ем|ам|ям|ую|юю|ою|ею|ых|их|ия|ию|ии|ью|[аяоеиыуюьйіїєэў])$/;
  const LAT = /(?:ing|ies|ach|ami|ego|emu|ów|om|em|ie|ia|es|ed|[syeaiouęą])$/;
  const IDLE = new Set('а в во где до для за и из или к как какая какие какой ко когда ли мне мой мои моя можно на надо не ни но нужно о об он от по почему при с сделать сделал сколько со та так то у уже чем что чтобы это этот я де до з і й коли мені моя мої на не про та чи чому що як як у зробити калі мне мой мая на навошта пра што як у зрабіць gdzie i jak co czy do dla mój moje na nie po się w we z za że zrobić a an and are can do does for how i in is it make my of on or the to what when where why with'.split(' '));
  const KEYS = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,.`', RUS = 'йцукенгшщзхъфывапролджэячсмитьбюё';

  const flat = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[\u00ad\u0301]/g, '');
  const split = (s) => flat(s).match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) || [];
  const stem = (w) => {
    const cut = w.replace(/[а-яіїєў]$/.test(w) ? CYR : LAT, '');
    return cut.length >= 3 ? cut : w;
  };

  class Finder {
    constructor(data) {
      this.pages = data.pages;
      this.spots = data.spots.map(([page, at, head, lines, more]) => ({
        page, at, head, flat: flat(head), more: flat(more || ''),
        lines: lines.map((l) => (typeof l === 'string' ? { name: '', text: l, at } : { name: l[0], text: l[1], at: l[2] || at })),
      }));
      this.titles = this.pages.map((p) => flat(p[1]));
      for (const s of this.spots) for (const l of s.lines) { l.n = flat(l.name); l.t = flat(l.text); }
    }

    keys(query) {
      const all = [...new Set(split(query))], real = all.filter((w) => !IDLE.has(w));
      return (real.length ? real : all).map((word) => {
        const root = stem(word);
        return { word, root, find: new RegExp('(^|[^\\p{L}\\p{N}])(' + root + '[\\p{L}\\p{N}]*)', 'u') };
      });
    }

    hit(text, key, some, full) {
      const m = text && key.find.exec(text);
      return !m ? 0 : m[2] === key.word || stem(m[2]) === key.root ? full : m[2].startsWith(key.word) ? some : some * .6;
    }

    look(query) {
      const keys = this.keys(query), out = [];
      if (!keys.length) return out;
      const whole = flat(query).trim(), size = keys.reduce((a, k) => a + k.root.length, 0);
      this.spots.forEach((s, order) => {
        const over = keys.map((k) => Math.max(this.hit(s.flat, k, 10, 16), this.hit(s.more, k, 9, 20.5), this.hit(this.titles[s.page], k, 5, 8)));
        const add = (line, got) => {
          const lost = got.filter((v) => !v).length;
          if (lost === keys.length) return;
          const name = line && line.n || (line ? '' : s.flat), named = keys.filter((k) => name && k.find.test(name)).length;
          let v = got.reduce((a, b) => a + b, 0) / keys.length;
          if (named) v += 7 * Math.min(1, size / name.replace(/[^\p{L}\p{N}]/gu, '').length) * named / keys.length;
          if (keys.length > 1 && (name.includes(whole) || s.more.includes(whole))) v += 6;
          if (!line && s.head === this.pages[s.page][1]) v += 3;
          out.push({ s, line, v: v - lost * 14, lost, order });
        };
        add(null, over);
        for (const line of s.lines) {
          const own = keys.map((k) => Math.max(this.hit(line.n, k, 7, 11), this.hit(line.t, k, 2, 3)));
          if (own.some(Boolean)) add(line, own.map((v, i) => Math.max(v, over[i] / 2)));
        }
      });
      const least = Math.min(...out.map((o) => o.lost));
      return this.thin(out.filter((o) => o.lost === least).sort((a, b) => b.v - a.v || a.order - b.order));
    }

    thin(list) {
      const seen = new Set(), text = new Set();
      return list.filter(({ s, line }) => {
        const name = line && line.n, id = s.page + '#' + (line ? line.at : s.at) + '|' + (name || s.flat);
        if (seen.has(id) || !name && line && text.has(s.flat + s.page)) return false;
        seen.add(id);
        text.add(s.flat + s.page);
        return true;
      });
    }

    vocabulary() {
      if (!this.words) {
        this.words = new Set();
        for (const s of this.spots) {
          for (const w of [...split(s.head), ...split(s.more)]) this.words.add(w);
          for (const l of s.lines) if (l.name.length < 60) for (const w of split(l.name)) this.words.add(w);
        }
        for (const t of this.titles) for (const w of split(t)) this.words.add(w);
      }
      return this.words;
    }

    guess(query) {
      const swap = [...query.toLowerCase()].map((c) => (KEYS.includes(c) ? RUS[KEYS.indexOf(c)] : c)).join('');
      if (/[a-z]/i.test(query) && swap !== query.toLowerCase() && this.look(swap).some((o) => !o.lost)) return swap;
      const words = [...this.vocabulary()];
      let changed = false;
      const out = split(query).map((w) => {
        if (IDLE.has(w) || w.length < 4 || words.some((q) => q.startsWith(stem(w)))) return w;
        const limit = w.length < 8 ? 1 : 2;
        let best = null, far = limit + 1;
        for (const q of words) {
          if (Math.abs(q.length - w.length) > limit) continue;
          const d = apart(w, q, far);
          if (d < far) { far = d; best = q; }
        }
        changed ||= !!best;
        return best || w;
      });
      return changed ? out.join(' ') : null;
    }
  }

  function apart(a, b, limit) {
    let one = [], two = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(two[j] + 1, row[j - 1] + 1, two[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], one[j - 2] + 1);
      }
      if (Math.min(...row) >= limit) return limit;
      one = two;
      two = row;
    }
    return two[b.length];
  }

  if (typeof document === 'undefined') { module.exports = { Finder }; return; }

  const all = (q, root = document) => [...root.querySelectorAll(q)], one = (q, root = document) => root.querySelector(q);
  const make = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text ? { textContent: text } : {});
  const LAST = 'solocraft-seek', bare = (s) => flat(s).replace(/[^\p{L}\p{N}]+/gu, '');
  let load = null;
  const index = (from) => (load ||= fetch(from).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => new Finder(d)).catch((e) => { load = null; throw e; }));

  const marked = (text, keys) => {
    const cut = [], low = flat(text);
    if (low.length !== text.length) return [text];
    for (const k of keys) {
      const all = new RegExp(k.find.source, 'gu');
      for (let m; (m = all.exec(low));) { cut.push([m.index + m[1].length, m.index + m[0].length]); all.lastIndex = m.index + m[0].length; }
    }
    cut.sort((a, b) => a[0] - b[0]);
    const out = [];
    let at = 0;
    for (const [a, b] of cut) {
      if (a < at) continue;
      out.push(text.slice(at, a), make('mark', '', text.slice(a, b)));
      at = b;
    }
    return [...out, text.slice(at)];
  };

  const short = (text, keys, room = 120) => {
    text = text.replace(/\u00ad/g, '');
    if (text.length <= room) return text;
    const low = flat(text), hits = keys.map((k) => k.find.exec(low)).filter(Boolean).map((m) => m.index);
    let from = hits.length ? Math.max(0, Math.min(...hits) - 34) : 0;
    if (from) from = text.indexOf(' ', from) + 1;
    let to = from + room;
    if (to < text.length) to = Math.max(from + room / 2, text.lastIndexOf(' ', to));
    return (from ? '… ' : '') + text.slice(from, to).replace(/[\s,.;:]+$/, '') + (to < text.length ? ' …' : '');
  };

  function show(line) {
    const main = one('main'), from = document.getElementById(decodeURIComponent(location.hash.slice(1))) || main, want = bare(line);
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), starts = new Map();
    let text = '', since = from === main ? 0 : -1;
    for (let n; (n = walk.nextNode());) {
      const piece = /^(?:script|style|template)$/i.test(n.parentElement.tagName) ? '' : bare(n.data);
      if (!piece) continue;
      if (since < 0 && from.compareDocumentPosition(n) & (Node.DOCUMENT_POSITION_FOLLOWING | Node.DOCUMENT_POSITION_CONTAINED_BY)) since = text.length;
      starts.set(text.length, n.parentElement);
      text += piece;
    }
    const seen = (el) => el && (el.getClientRects().length || el.closest('details:not([open])'));
    const next = (at, end) => {
      for (let i = text.indexOf(want, at); i >= 0 && i < end; i = text.indexOf(want, i + 1)) if (seen(starts.get(i))) return starts.get(i);
      return null;
    };
    const word = want && (next(Math.max(since, 0), Infinity) || next(0, Math.max(since, 0))), hit = word ? word.closest('tr,li,dl > div,dt,dd,p,h2,h3,h4,summary,figcaption,caption,.spec > div') || word : from;
    if (hit === main || !seen(hit)) return null;
    for (let d = hit.closest('details:not([open])'); d; d = d.parentElement.closest('details:not([open])')) d.open = true;
    const box = hit.getBoundingClientRect();
    if (hit !== from || box.top < 80 || box.bottom > innerHeight) scrollBy({ top: box.top - Math.max(96, innerHeight * .3), behavior: 'instant' });
    hit.classList.remove('ask-hit');
    void hit.offsetWidth;
    hit.classList.add('ask-hit');
    setTimeout(() => hit.classList.remove('ask-hit'), 3200);
    return word ? hit : null;
  }
  const arrive = () => {
    let last = null;
    try { last = JSON.parse(sessionStorage.getItem(LAST)); sessionStorage.removeItem(LAST); } catch { return; }
    if (last && last.to === location.pathname + location.hash) show(last.line);
  };

  function start(root) {
    const field = one('input', root), out = one('.ask-out', root), say = one('.ask-say', root), list = one('ul', root), more = one('.ask-more', root), tries = one('.ask-try', root);
    const word = JSON.parse(root.dataset.say), from = root.dataset.seek;
    let keep = [], shown = 8, total = 0;
    const count = (n) => { const f = word.found, m = n % 100, k = n % 10; return n + ' ' + (f.length < 3 ? f[n === 1 ? 0 : 1] : m > 10 && m < 20 ? f[2] : k === 1 ? f[0] : k > 1 && k < 5 ? f[1] : f[2]); };
    const close = () => { out.hidden = true; field.setAttribute('aria-expanded', 'false'); };
    const row = (o, keys, finder) => {
      const page = finder.pages[o.s.page], at = o.line ? o.line.at : o.s.at, name = o.line && o.line.name || o.s.head;
      const first = o.line || o.s.lines[0], text = !first ? '' : o.line && o.line.name ? first.text : first.name ? first.name + (first.text ? '. ' + first.text : '') : first.text;
      const a = make('a'), icon = make('i', 'ask-icon'), img = make('img'), trail = [page[1], o.s.head].filter((v, i, l) => v && v !== name && l.indexOf(v) === i).join(', ');
      a.href = page[0] + (at ? '#' + at : '');
      a.dataset.line = o.line ? o.line.name || o.line.text.slice(0, 60) : o.s.at ? o.s.head : '';
      Object.assign(img, { src: page[2], alt: '', width: 24, height: 24 });
      icon.append(img);
      const top = make('b');
      top.append(...marked(short(name, keys, 90), keys));
      a.append(icon, top);
      if (trail) a.append(make('small', '', trail));
      if (text) { const p = make('span'); p.append(...marked(short(text, keys), keys)); a.append(p); }
      const li = make('li');
      li.append(a);
      return li;
    };
    const draw = (finder, query) => {
      const keys = finder.keys(query);
      list.replaceChildren(...keep.slice(0, shown).map((o) => row(o, keys, finder)));
      more.hidden = keep.length <= shown;
    };
    const run = async () => {
      const query = field.value.trim(), blank = query.length < 2;
      tries.hidden = !blank;
      if (blank) {
        keep = [];
        say.textContent = '';
        list.replaceChildren();
        more.hidden = true;
        out.hidden = document.activeElement !== field;
        return;
      }
      let finder;
      try { finder = await index(from); } catch { say.textContent = word.fail; list.replaceChildren(); more.hidden = true; out.hidden = false; return; }
      if (query !== field.value.trim()) return;
      keep = finder.look(query);
      total = keep.length;
      keep = keep.slice(0, 60);
      shown = 8;
      if (keep.length && !keep[0].lost) say.textContent = count(total);
      else {
        const other = finder.guess(query);
        say.textContent = keep.length ? word.part : word.none;
        if (other) {
          const b = make('button', '', other);
          b.type = 'button';
          b.onclick = () => { field.value = other; field.focus(); run(); };
          say.append(' ' + word.maybe + ' ', b, '?');
        }
      }
      draw(finder, query);
      out.hidden = false;
      out.scrollTop = 0;
      field.setAttribute('aria-expanded', 'true');
    };
    more.onclick = async () => { shown += 12; draw(await index(from), field.value.trim()); };
    field.addEventListener('focus', () => { index(from).catch(() => {}); if (out.hidden) run(); });
    field.addEventListener('input', run);
    root.addEventListener('submit', (e) => { e.preventDefault(); run().then(() => { const a = one('a', list); if (a && !out.hidden) a.click(); }); });
    root.addEventListener('keydown', (e) => {
      const links = all('a', list), i = links.indexOf(document.activeElement);
      if (e.key === 'Escape') { if (document.activeElement !== field) field.focus(); field.value = ''; close(); } else if (e.key === 'ArrowDown' && !out.hidden && links.length) links[Math.min(i + 1, links.length - 1)].focus();
      else if (e.key === 'ArrowUp' && i >= 0) (i ? links[i - 1] : field).focus();
      else return;
      e.preventDefault();
    });
    list.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      try { sessionStorage.setItem(LAST, JSON.stringify({ to: a.pathname + a.hash, line: a.dataset.line })); } catch { return; }
      if (a.pathname === location.pathname) { close(); setTimeout(arrive, 60); }
    });
    document.addEventListener('pointerdown', (e) => { if (!root.contains(e.target)) close(); });
    all('[data-try]', root).forEach((b) => (b.onclick = () => { field.value = b.textContent; field.focus(); run(); }));
    root.hidden = false;
    root.show = show;
    return { field, run };
  }

  const boxes = all('.ask').map(start);
  const asked = new URLSearchParams(location.search).get('q');
  if (asked && boxes.length) { boxes[0].field.value = asked; boxes[0].run(); }
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' && e.code !== 'Slash' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || /^(?:input|textarea|select)$/i.test(e.target.tagName) || e.target.isContentEditable) return;
    if (boxes.length) { e.preventDefault(); boxes[0].field.focus(); boxes[0].field.select(); }
  });
  addEventListener('pageshow', () => setTimeout(arrive, 120));
})();
