(() => {
  'use strict';
  const store = document.getElementById('world-rules');
  if (!store) return;
  const d = JSON.parse(store.textContent), w = d.say, r = d.rules;
  const lang = document.documentElement.lang || 'ru', kinds = new Intl.PluralRules(lang);
  const all = (q, n = document) => [...n.querySelectorAll(q)], one = (q, n = document) => n.querySelector(q);
  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const make = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
  const num = (v) => Math.abs(v).toLocaleString(lang, { maximumFractionDigits: 1 });
  const count = (n, list) => { const f = d.forms[list].split('|'); return `${num(n)}\u00a0${f[{ one: 0, few: 1, many: 2 }[kinds.select(n)] ?? f.length - 1]}`; };
  const deg = (v) => `${Math.round(v) < 0 ? '−' : ''}${Math.abs(Math.round(v))}°`;
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const LEVEL = ['I', 'II', 'III', 'IV', 'V', 'VI'];

  const warmth = (s) => {
    const land = d.lands[s.land], year = d.seasons[s.season], rows = [];
    let t = 0;
    const add = (name, v) => { t += v; if (Math.abs(v) > .04) rows.push([name, v]); };
    add(land.name, land.base);
    add(year.name, year.add);
    add(s.day ? w.day : w.night, s.day ? r.hour + r.light[+s.storm] : -r.hour);
    add(s.storm ? w.storm : w.clear, s.storm ? -r.weather : r.weather);
    add(w.height, -Math.max(0, s.y - r.high) * r.step);
    add(w.armour, d.armour[s.armour].add);
    const air = t, toward = (name, by) => add(name, by > 0 ? Math.max(0, Math.min(r.comfort - t, by)) : Math.min(0, Math.max(r.comfort - t, by)));
    if (s.fire) toward(w.fire, r.fire);
    if (s.drink !== null) toward(d.drinks[s.drink].name, d.drinks[s.drink].add);
    return { t, air, rows };
  };
  const state = (t) => (t < r.hurt ? 'hurt' : t <= r.cold ? 'cold' : t < r.hot ? 'fine' : t < r.hot + 20 / r.burn ? 'hot' : 'burn');

  const globe = (root) => {
    const scene = one('[data-creature]', root), set = { land: 1, season: 3, day: false, storm: false, y: d.lands[1].high, armour: 0, fire: false, drink: null };
    const lands = all('[data-land]', root), seasons = all('[data-season]', root), hours = all('[data-hour]', root), skies = all('[data-storm]', root), suits = all('[data-armour]', root), drinks = all('[data-drink]', root), fire = one('[data-fire]', root);
    const slide = one('.rule input', root), layer = one('.rule output', root), year = one('[data-year]', root), hot = one('[data-deg]', root), sum = one('.wg-sum', root), said = one('.wg-say', root);
    const calm = () => !!window.Industry && Industry.still.matches, big = make('b', '');
    let now = warmth(set);
    big.setAttribute('aria-hidden', 'true');
    one('.beast-view', root).append(big);
    const tune = () => {
      if (set.season === 1) set.storm = false;
      now = warmth(set);
      const what = state(now.t), level = LEVEL[Math.min(r.most, Math.round(Math.abs(now.t - (now.t < 0 ? r.cold : r.hot)) * r.level))], text = [];
      press(lands, lands[set.land]); press(seasons, seasons[set.season]); press(hours, hours[+!set.day]); press(skies, skies[+set.storm]); press(suits, suits[set.armour]); press(drinks, drinks[set.drink]);
      fire.setAttribute('aria-pressed', String(set.fire));
      skies[1].disabled = set.season === 1;
      slide.value = set.y;
      layer.textContent = fill(w.layer, { n: set.y });
      year.textContent = d.seasons[set.season].name;
      hot.textContent = deg(now.t);
      const tone = now.t >= r.hot || now.t <= r.hurt ? ' red' : now.t >= 40 || now.t <= r.cold ? ' gold' : '';
      hot.className = tone.trim();
      big.textContent = hot.textContent;
      big.className = 'wg-big' + tone;
      sum.replaceChildren(...now.rows.map(([name, v]) => { const n = document.createElement('div'); n.append(make('dt', name), make('dd', `${v < 0 ? '−' : '+'}${num(v)}`)); return n; }));
      text.push(fill(w[what === 'fine' && now.air < 0 ? 'frost' : what], { level, hearts: count(Math.round((r.hurt - now.t) * r.bite * 10) / 10, 'hearts') }));
      if (what !== 'fine') {
        const cold = now.t < 0, ways = [...cold && !set.fire ? [['with_fire', { fire: true }]] : [], ...d.drinks.flatMap((x, i) => (x.add > 0 === cold && set.drink !== i ? [[`with_${x.key}`, { drink: i }]] : []))];
        const better = ways.map(([k, v]) => [k, warmth({ ...set, ...v }).t]).filter(([, t]) => Math.abs(t - r.comfort) < Math.abs(now.t - r.comfort) - .5);
        if (better.length) text.push(better.map(([k, t], i) => (i ? `${w[k]} ${deg(t)}` : fill(w.would, { what: w[k][0].toUpperCase() + w[k].slice(1), t: deg(t) }))).join(', ') + '.');
      }
      if (set.storm && !d.lands[set.land].fall) text.push(w.dry);
      if (set.season === 1) text.push(w.summer);
      said.textContent = text.join(' ');
      root.toggleAttribute('data-night', !set.day);
      if (scene.beast) { scene.beast.beast.dress(); scene.beast.view.o.night = set.day ? (set.storm ? .28 : 0) : .66; scene.beast.view.o.fire = set.fire ? [-1.25, .7, -1, 3.6] : [0, 0, 0, 0]; scene.beast.view.touch(); }
    };
    lands.forEach((b, i) => b.addEventListener('click', () => { set.land = i; set.y = d.lands[i].high; tune(); }));
    seasons.forEach((b, i) => b.addEventListener('click', () => { set.season = i; tune(); }));
    hours.forEach((b, i) => b.addEventListener('click', () => { set.day = !i; tune(); }));
    skies.forEach((b, i) => b.addEventListener('click', () => { set.storm = !!i; tune(); }));
    suits.forEach((b, i) => b.addEventListener('click', () => { set.armour = i; tune(); }));
    drinks.forEach((b, i) => b.addEventListener('click', () => { set.drink = set.drink === i ? null : i; tune(); }));
    fire.addEventListener('click', () => { set.fire = !set.fire; tune(); });
    slide.addEventListener('input', () => { set.y = +slide.value; tune(); });

    const MID = 30, REACH = 53, EYES = [10, 25.5, -14], MATE = ['zombie', 'husk', 'zombie', 'stray'];
    const stage = () => {
      const { beast, view } = scene.beast, { mul, place, spin } = Industry, k = beast.k, names = beast.data.bones.map(([n]) => n), named = (p) => names.flatMap((n, i) => (p.test(n) ? [i] : []));
      const rain = named(/^rain/), flakes = named(/^flake/), frost = named(/^frost/), burns = named(/^burn/), ring = names.indexOf('ring'), badges = named(/^badge/), mercury = names.indexOf('mercury'), body = named(/^(man|head|arm_.|leg_.|a_.*)$/);
      const [COLD, STEP] = beast.data.gauge, dress = beast.dress.bind(beast), plain = [1, 1, 1, 0], hurt = [1, .42, .38, 0], dusk = [.5, .56, .74, 0];
      const at = (p, q = null, s = [1, 1, 1]) => { const m = place(p[0] * k, p[1] * k, p[2] * k, q); for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) m[a * 4 + c] *= s[a]; return m; };
      const put = (i, m) => { beast.world[i].at = m; beast.world[i].seen = true; };
      const hide = (i) => { beast.world[i].seen = false; };
      const chance = (i, n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
      beast.dress = () => {
        dress(d.lands[set.land].key);
        const suit = d.armour[set.armour].key, drink = set.drink === null ? null : d.drinks[set.drink].key, mate = MATE[set.season], stand = drink ? 'hold' : 'idle';
        if (beast.base !== stand) { beast.base = beast.home = stand; beast.play(stand); }
        names.forEach((n, i) => {
          const on = n.startsWith('a_') ? suit && n.startsWith('a_' + suit) : n.startsWith('drink_') ? n === 'drink_' + drink : n === 'm_gourd' ? !set.day && set.season === 2 : n.startsWith('m_') ? !set.day && n.startsWith('m_' + mate)
            : n === 'drift' ? set.season === 3 && d.lands[set.land].fall !== 'snow' : n === 'fire' ? set.fire : undefined;
          if (on !== undefined) beast.worn[i] = on ? plain : null;
          if (/^(rain|flake|frost)/.test(n)) beast.worn[i] = set.day ? plain : dusk;
          if (n.startsWith('burn')) beast.worn[i] = plain;
        });
      };
      const spots = (list, salt) => list.map((_, i) => { const a = chance(i, salt) * Math.PI * 2, f = Math.sqrt(chance(i, salt + 1)) * 39; return { a, f, x: Math.cos(a) * f, z: Math.sin(a) * f, top: MID + Math.sqrt(REACH * REACH - f * f), p: chance(i, salt + 2) }; });
      const drops = spots(rain, 1), snows = spots(flakes, 5);
      let turned = -set.season * 90, risen = now.t, shaken = -9;
      const pose = (t) => {
        const still = calm(), near = (a, b, f) => (still || Math.abs(b - a) < .02 ? b : a + (b - a) * f);
        const goal = -set.season * 90, way = ((goal - turned) % 360 + 540) % 360 - 180;
        turned = near(turned, turned + way, .14);
        risen = near(risen, Math.max(COLD, Math.min(65, now.t)), .16);
        const wheel = at([0, 0, 0], spin('y', turned * Math.PI / 180));
        put(ring, wheel);
        badges.forEach((i) => put(i, mul(wheel, beast.world[i].m)));
        const o = beast.data.bones[mercury][2], tall = 2 + (risen - COLD) * STEP;
        put(mercury, mul(at(o, null, [1, tall, 1]), at(o.map((c) => -c))));
        const fall = set.storm ? d.lands[set.land].fall : '', age = performance.now() / 1000 - shaken, swirl = age < 3.4 && !still;
        drops.forEach((s, i) => { if (fall !== 'rain') return hide(rain[i]); const y = s.top - ((t * 84 + s.p * s.top) % s.top); put(rain[i], at([s.x, Math.max(0, y - 6), s.z])); });
        snows.forEach((s, i) => {
          if (swirl) {
            const u = Math.max(0, Math.min(1, (age - s.p * .4) / 2.9)), y = (20 + 52 * chance(i, 9)) * 4 * u * (1 - u), f = Math.min(s.f, Math.sqrt(Math.max(0, REACH * REACH - (y - MID) ** 2)) - 3), a = s.a + 5 * u;
            return u > 0 && u < 1 ? put(flakes[i], at([Math.cos(a) * f, y, Math.sin(a) * f], spin('y', a * 3), [1.2, 1.2, 1.2])) : hide(flakes[i]);
          }
          if (fall !== 'snow') return hide(flakes[i]);
          const y = s.top - ((t * 13 + s.p * s.top) % s.top);
          put(flakes[i], at([s.x + Math.sin(t * 1.1 + i) * 2.4, y, s.z + Math.cos(t * .9 + i * 2) * 2.4], spin('y', t + i)));
        });
        frost.forEach((b, i) => { if (now.air >= 0) return hide(b); const a = i / frost.length * Math.PI * 2 + t * .7; put(b, at([EYES[0] + Math.cos(a) * 8.6, EYES[1] + Math.sin(t * 2 + i * 1.9) * .7, EYES[2] + Math.sin(a) * 8.6], spin('y', a))); });
        const what = state(now.t), fires = /^(hot|burn)$/.test(what) && (still || t % 2 < (what === 'burn' ? 1.1 : .45));
        burns.forEach((b, i) => { if (!fires || i !== Math.floor(t * 9) % burns.length) hide(b); });
        const red = !still && /^(hurt|burn)$/.test(what) && t % 2 < .34;
        body.forEach((i) => { if (beast.worn[i]) beast.worn[i] = red ? hurt : plain; });
      };
      const marks = [r.hot, r.cold, r.hurt].map((t) => { const n = make('b', deg(t)); n.className = 'wg-mark'; n.setAttribute('aria-hidden', 'true'); one('.beast-view', root).append(n); return [n, [-81, 2 + (t - COLD) * STEP - 12, -2.5].map((c) => c * k)]; });
      const after = view.o.after;
      view.o.after = (v, tick) => { after?.(v, tick); marks.forEach(([n, p]) => { const [x, y] = v.screen(p); n.style.transform = `translate(${x.toFixed(1)}px, ${(y - 10).toFixed(1)}px)`; }); };
      const before = view.o.before;
      view.o.before = (v, tick) => { before(v, tick); pose(tick / 20); };
      view.o.tap = () => { shaken = performance.now() / 1000; view.touch(); };
      root.globe = { set, tune, warmth, state, shake: view.o.tap, get now() { return now; } };
      tune();
    };
    if (scene.beast) stage(); else scene.addEventListener('ready', stage);
    all('[data-live]', root).forEach((n) => { n.hidden = false; });
    root.classList.add('on');
    tune();
  };
  all('.wg').forEach(globe);
})();
