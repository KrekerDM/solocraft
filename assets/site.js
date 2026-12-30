(() => {
  const $ = (q, root = document) => root.querySelector(q), all = (q, root = document) => [...root.querySelectorAll(q)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, wait = (ms) => new Promise((r) => setTimeout(r, ms)), any = (a, b) => a + Math.random() * (b - a);

  const eye = calm ? null : new IntersectionObserver((list) => { for (const e of list) e.target.show(e.isIntersecting); }, { threshold: 0.12 });
  const seen = (el, show) => { if (el && eye) { el.show = show; eye.observe(el); } };
  const alive = (el) => seen(el, (on) => el.classList.toggle("live", on));
  all(".scene, .tile, .ink").forEach(alive);

  const spring = (el, stiff = 0.045, drag = 0.028) => {
    let a = 0, v = 0, run = 0;
    const step = () => {
      v -= a * stiff + v * drag;
      a += v;
      const still = Math.abs(a) + Math.abs(v) < 0.04;
      el.style.transform = still ? "" : `rotate(${a.toFixed(2)}deg)`;
      run = still ? 0 : requestAnimationFrame(step);
    };
    return (kick) => { v = Math.max(-2.6, Math.min(2.6, v + kick)); if (!run) run = requestAnimationFrame(step); };
  };

  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-copy]");
    if (!b) return;
    const small = $("small", b), note = small?.offsetParent ? small : $("span", b), was = note.textContent;
    if (was === b.dataset.done) return;
    b.style.minWidth = b.offsetWidth + "px";
    try { await navigator.clipboard.writeText(b.dataset.copy); } catch {
      const r = document.createRange(); r.selectNodeContents(b); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand("copy"); s.removeAllRanges();
    }
    note.textContent = b.dataset.done;
    setTimeout(() => { note.textContent = was; }, 1600);
  });

  const MSK = 3 * 3600e3, DAY = 864e5;
  const msk = (t) => new Date(t + MSK);
  const weekday = (t) => (msk(t).getUTCDay() + 6) % 7;

  const hud = $("[data-events]");
  if (hud) {
    const d = hud.dataset, events = JSON.parse(d.events), days = d.days.split(","), units = d.units.split(",");
    const start = Date.parse(d.start + "T12:00:00+03:00"), weeks = +d.weeks, end = start + weeks * 7 * DAY;
    const around = (now) => {
      const out = [];
      for (let i = -1; i < 8; i++) {
        const m = msk(now + i * DAY), wd = weekday(now + i * DAY);
        const md = m.toISOString().slice(5, 10);
        for (const e of events) if (e.days.includes(wd) && e.not !== md && (!e.only || e.only === md)) for (const t of e.times) {
          const [h, min] = t.split(":").map(Number);
          out.push({ at: Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate(), h, min) - MSK, long: e.minutes * 60000, name: e.name, time: t, in: i, wd });
        }
      }
      return out.sort((a, b) => a.at - b.at);
    };
    const up = (s) => s[0].toUpperCase() + s.slice(1);
    let share = 0, full = calm;
    seen(hud, async (on) => {
      if (!on || full) return;
      full = true;
      for (let i = 0; i <= 20; i++) { $(".bossbar i", hud).style.setProperty("--done", share * Math.round(i / 20 * 182 * share) / (182 * share || 1)); await wait(45); }
    });
    const tick = () => {
      const now = Date.now(), all = around(now), on = all.filter((e) => e.at <= now && now < e.at + e.long).pop(), e = on || all.find((e) => e.at > now);
      if (now < start || now > end || !e) return;
      const n = Math.floor((now - start) / (7 * DAY)) + 1;
      $("[data-title]", hud).textContent = d.week.replace("{n}", n).replace("{all}", weeks);
      share = n / weeks;
      if (full) $(".bossbar i", hud).style.setProperty("--done", share);
      const left = Math.floor((e.at - now) / 60000), dd = Math.floor(left / 1440), hh = Math.floor(left / 60) % 24, mm = left % 60;
      const span = dd ? `${dd} ${units[0]} ${hh} ${units[1]}` : hh ? `${hh} ${units[1]} ${mm} ${units[2]}` : `${mm} ${units[2]}`;
      const name = d.lang === "en" ? e.name : e.name[0].toLowerCase() + e.name.slice(1);
      const day = e.in === 0 ? d.today : e.in === 1 ? d.tomorrow : days[e.wd];
      const b = document.createElement("b");
      b.textContent = on ? d.since.replace("{time}", e.time) : d.left.replace("{left}", span);
      $("[data-next]", hud).replaceChildren(up((on ? d.now : d.line).replace("{day}", day).replace("{time}", e.time).replace("{event}", name)) + ", ", b);
    };
    tick();
    setInterval(tick, 20000);
  }
  const today = $(`.week [data-day="${weekday(Date.now())}"]`);
  if (today) today.classList.add("today");
  const strip = $(".week[data-only]");
  if (strip) for (const li of strip.children) {
    const now = Date.now();
    if (msk(now + (li.dataset.day - weekday(now)) * DAY).toISOString().slice(5, 10) !== strip.dataset.only) continue;
    const what = Object.assign(document.createElement("span"), { className: "what", textContent: strip.dataset.name }), at = Object.assign(document.createElement("span"), { className: "at", textContent: strip.dataset.at });
    const pics = $(".pics", li), pic = $("img", pics).cloneNode();
    pic.src = strip.dataset.pic;
    pics.replaceChildren(pic);
    li.classList.remove("two");
    li.replaceChildren($(".day", li), what, at, pics);
  }

  const disc = $(".hero .disc");
  if (disc && !calm) {
    const cv = document.createElement("canvas"), g = cv.getContext("2d");
    let on = false, last = 0, mx = 0, my = 0, pull = 0, want = 0;
    const draw = (t) => {
      if (!on) return;
      requestAnimationFrame(draw);
      if (t - last < 40) return;
      last = t;
      const n = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio)), R = n / 2 * 0.994, step = n * 20 / 1240, q = step * Math.SQRT1_2, m = Math.ceil(R * 1.5 / step);
      if (cv.width !== n) cv.width = cv.height = n;
      pull += (want - pull) * 0.12;
      g.clearRect(0, 0, n, n);
      g.fillStyle = "#e21426";
      g.beginPath();
      for (let i = -m; i <= m; i++) for (let k = -m; k <= m; k++) {
        const x = (i - k) * q, y = (i + k) * q, r = Math.hypot(x, y) / R;
        if (r >= 1) continue;
        let dot = step * 0.6 * (1 - r) ** (1 / 3.4) * (0.97 + 0.1 * Math.sin(r * 10 - t / 620));
        if (pull > 0.01) dot *= 1 + pull * 0.42 * Math.exp(-((x / R - mx) ** 2 + (y / R - my) ** 2) * 20);
        if (dot < n / 2400) continue;
        g.moveTo(n / 2 + x + dot, n / 2 + y);
        g.arc(n / 2 + x, n / 2 + y, dot, 0, 7);
      }
      g.fill();
      disc.style.visibility = "hidden";
    };
    disc.after(cv);
    seen(cv, (v) => { if (v && !on) requestAnimationFrame(draw); on = v; });
    const art = cv.parentElement;
    art.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * 2 - 1; my = (e.clientY - r.top) / r.height * 2 - 1; want = 1; }, { passive: true });
    art.addEventListener("pointerleave", () => { want = 0; });

    const kicks = all(".trio img").map((el) => {
      const kick = spring(el, 0.07, 0.06);
      el.addEventListener("pointerenter", () => kick(Math.random() < 0.5 ? 0.9 : -0.9));
      el.addEventListener("click", async () => {
        if (!el.matches(".creeper")) return kick(1.9);
        for (let i = 0; i < 3; i++) { el.style.filter = "brightness(2.4)"; await wait(110); el.style.filter = ""; await wait(110); }
        kicks.forEach((k, i) => k(i ? 2.2 : -2.2));
      });
      return kick;
    });
    const stir = () => { if (on) kicks[Math.floor(Math.random() * kicks.length)](any(-0.7, 0.7)); setTimeout(stir, any(2600, 5200)); };
    setTimeout(stir, 2600);
  }

  const lord = $(".boss[data-frames]");
  if (lord && !calm) {
    const band = lord.closest(".raid"), inner = $(".in", band);
    let on = false, going = false, blow = false, frames = null;
    const play = async () => {
      going = true;
      if (!frames) {
        try { frames = await (await fetch(lord.dataset.frames)).json(); } catch { return; }
        const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
        svg.setAttribute("class", "boss"); svg.setAttribute("viewBox", `0 0 ${frames.box.join(" ")}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", lord.alt);
        path.setAttribute("fill-rule", "evenodd"); path.setAttribute("d", frames.idle[0]);
        svg.append(path); eye.unobserve(lord); lord.replaceWith(svg);
        svg.addEventListener("click", () => { blow = true; });
        frames.put = (d) => path.setAttribute("d", d);
        seen(svg, (v) => { on = v; if (v && !going) play(); });
      }
      let n = 0, next = 6;
      while (on) {
        if (blow || n >= next) {
          blow = false;
          for (const [i, d] of frames.slam.entries()) {
            frames.put(d);
            if (i === 10) {
              band.classList.add("hit"); await wait(70); band.classList.remove("hit");
              for (const x of [6, -5, 4, -3, 2, 0]) { inner.style.transform = x ? `translate(${x}px, ${Math.abs(x)}px)` : ""; await wait(45); }
            } else await wait(i === 7 ? 260 : 70);
          }
          n = 0; next = Math.round(any(45, 70));
        }
        frames.put(frames.idle[n++ % frames.idle.length]);
        await wait(190);
      }
      going = false;
    };
    seen(lord, (v) => { on = v; if (v && !going) play(); });
  }

  const nope = $(".nope");
  if (nope && !calm) {
    nope.classList.add("wait");
    seen(nope, (on) => { if (on) nope.classList.replace("wait", "cut"); });
  }

  const screen = $(".screen");
  if (screen) {
    alive(screen);
    if (!calm) { screen.classList.add("asks"); const show = screen.show; screen.show = (on) => { show(on); if (on) setTimeout(() => screen.classList.remove("asks"), 2400); }; }
  }

  const looks = $("[data-looks]");
  if (looks) {
    const b = $("[data-look]", looks), file = $(".file", looks), names = looks.dataset.looks.split(","), full = (n) => `${b.textContent.toLowerCase()}_${names[n]}.psd`;
    let turn = 0, on = false, timer = 0;
    const next = async () => {
      const me = ++turn, n = (+b.dataset.look + 1) % names.length, was = file.textContent, will = full(n);
      clearTimeout(timer);
      if (!calm) {
        const keep = b.textContent.length + 1;
        file.classList.add("typing");
        for (let i = was.length; i > keep; i -= 2) { if (me !== turn) return; file.textContent = was.slice(0, i); await wait(24); }
        for (let i = keep; i < will.length; i++) { if (me !== turn) return; file.textContent = will.slice(0, i); await wait(46); }
        file.classList.remove("typing");
      }
      file.textContent = will;
      b.dataset.look = n;
      if (on) timer = setTimeout(next, 2600);
    };
    b.addEventListener("click", next);
    const block = looks.closest(".ink"), show = block.show;
    if (show) block.show = (v) => { show(v); on = v; clearTimeout(timer); if (v) timer = setTimeout(next, 1800); };
  }

  const nest = $("[data-egg]");
  if (nest) {
    const egg = $(".egg", nest), eyes = all(".eye", nest), lines = all(".log li", nest), rock = spring(egg);
    let run = 0, on = false;
    const look = (x, y) => {
      for (const i of eyes) {
        const r = i.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, far = Math.hypot(dx, dy) || 1, m = Math.min(1, far / 260) * r.width * 0.085;
        i.style.transform = `translate(${(dx / far * m).toFixed(1)}px, ${(dy / far * m).toFixed(1)}px)`;
      }
    };
    const blink = async () => { for (const [lid, ms] of [["half", 50], ["shut", 110], ["half", 60], ["", 0]]) { egg.dataset.lid = lid; await wait(ms); } };
    const start = async () => {
      const me = ++run;
      for (const l of lines) { l.style.visibility = "hidden"; l.classList.remove("typing"); }
      for (const l of lines) {
        await wait(l === lines[0] ? 320 : any(180, 420));
        if (me !== run) return;
        lines.forEach((o) => o.classList.toggle("typing", o === l));
        l.style.visibility = "";
      }
    };
    egg.addEventListener("click", (e) => {
      const r = egg.getBoundingClientRect();
      if (calm) return;
      rock(e.clientX && e.clientX < r.left + r.width / 2 ? 1.8 : -1.8);
      blink();
      start();
    });
    if (!calm) {
      document.addEventListener("pointermove", (e) => look(e.clientX, e.clientY), { passive: true });
      document.addEventListener("pointerdown", (e) => look(e.clientX, e.clientY), { passive: true });
      const doze = async () => { if (on) { await blink(); if (Math.random() < 0.3) { await wait(120); await blink(); } } setTimeout(doze, any(2200, 5200)); };
      const stir = async () => { if (on) { rock(0.55); await wait(260); rock(-0.75); await wait(320); rock(0.4); } setTimeout(stir, any(6500, 11000)); };
      setTimeout(doze, 1500);
      setTimeout(stir, 4200);
      let first = true;
      seen(nest, (v) => { on = v; if (v && first) { first = false; start(); } });
    }
  }

  const slang = $("[data-slang]");
  if (slang) {
    const ava = $(".ava", slang), list = $("dl", slang), words = [...list.children], NS = "http://www.w3.org/2000/svg";
    let at = 0;
    const pen = (p, [q1, tip, q2]) => {
      const n = p.length, q = (i) => p[Math.max(0, Math.min(n - 1, i))], f = (v) => v.toFixed(1), s = (v) => f(v[0]) + " " + f(v[1]);
      let d = "M" + s(p[0]);
      for (let i = 0; i < n - 1; i++) { const a = q(i - 1), b = q(i), c = q(i + 1), e = q(i + 2); d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${s(c)}`; }
      return d + `Q${s(q1)} ${s(tip)}Q${s(q2)} ${s(p[0])}Z`;
    };
    const draw = () => {
      const dt = $(".on dt", slang), r = dt.getBoundingClientRect(), a = ava.getBoundingClientRect(), w = r.width, h = r.height, down = r.top > a.bottom - 4;
      $("svg", dt)?.remove();
      const top = [w * .34, 1], left = [0, h * .5], ring = [[w - 16, 1], [w - 1, h * .2], [w - 2, h * .5], [w, h * .8], [w - 17, h], [w * .64, h - 2], [w * .32, h + 1], [17, h], [1, h * .82]];
      let shape, tail;
      if (down) {
        const tip = [a.left + a.width * .56 - r.left, a.bottom - r.top + 11], x = Math.max(34, Math.min(w - 74, tip[0] - 58));
        shape = [[x + 30, 0], ...ring, left, [2, h * .18], [17, 0], [x, 1]];
        tail = [[x + 14, tip[1] * .42], tip, [x + 42, tip[1] * .3]];
      } else {
        const tip = [a.right - r.left + 13, h * .6];
        shape = [[1, h * .36], [3, h * .16], [17, 0], top, [w * .66, -2], ...ring.slice(0, -1), [2, h * .84], [1, h * .66]];
        tail = [[tip[0] * .42, h * .72], tip, [tip[0] * .36, h * .5]];
      }
      const svg = document.createElementNS(NS, "svg");
      for (let k = 0; k < 3; k++) {
        const g = document.createElementNS(NS, "g"), shake = ([x, y]) => [x + any(-1.3, 1.3), y + any(-1.3, 1.3)], d = pen(shape.map(shake), tail.map(shake));
        for (let i = 0; i < 2; i++) { const path = document.createElementNS(NS, "path"); path.setAttribute("d", d); g.append(path); }
        svg.append(g);
      }
      dt.prepend(svg);
    };
    for (const w of words) { const dt = $("dt", w), s = document.createElement("span"); s.append(...dt.childNodes); dt.append(s); }
    list.classList.add("drawn");
    ava.addEventListener("click", () => {
      words[at].classList.remove("on", "told");
      at = (at + 1) % words.length;
      words[at].classList.add("on", ...(calm ? [] : ["told"]));
    });
    const size = new ResizeObserver(draw);
    for (const w of words) size.observe($("dt", w));
    size.observe(list);
    if (!calm) alive(slang);
  }

  if ($("[data-tip], .bench")) {
    const tip = document.createElement("div");
    tip.className = "tip";
    document.body.append(tip);
    const put = (x, y) => {
      tip.style.left = Math.min(x + 18, innerWidth - tip.offsetWidth - 14) + "px";
      tip.style.top = Math.max(10, Math.min(y - 14, innerHeight - tip.offsetHeight - 14)) + "px";
    };
    const show = (c) => { tip.replaceChildren(Object.assign(document.createElement("b"), { textContent: c.dataset.tip }), c.dataset.say || ""); tip.classList.add("on"); };
    const hide = () => tip.classList.remove("on");
    const over = (e) => { const c = e.pointerType !== "touch" && e.target.closest?.("[data-tip]"); if (c) { show(c); put(e.clientX, e.clientY); } else hide(); };
    document.addEventListener("pointermove", over, { passive: true });
    document.addEventListener("pointerdown", hide, { passive: true });
    document.addEventListener("focusin", (e) => { const c = e.target.closest?.("[data-tip]"); if (c && e.target.matches(":focus-visible")) { show(c); const r = c.getBoundingClientRect(); put(r.right, r.top); } else hide(); });
    document.addEventListener("focusout", hide);
  }

  for (const d of all(".lang, .burger")) {
    document.addEventListener("click", (e) => { if (d.open && !d.contains(e.target)) d.open = false; });
    d.addEventListener("keydown", (e) => { if (e.key === "Escape" && d.open) { d.open = false; $("summary", d).focus(); } });
  }
})();
