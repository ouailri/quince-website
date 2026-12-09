/* Quince website v1 — sections under the hero: shapes, swipe carousels, tabs, scroll reveals.
   Motion logic studied on impossiblefoods.com (../reference-analysis.md §5–9): things grow / pop in place, never slide in. */
(() => {
  const { gsap, ScrollTrigger, Draggable, SplitText } = window;
  gsap.registerPlugin(ScrollTrigger, Draggable, window.InertiaPlugin, SplitText);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = () => innerWidth <= 833;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- Shapes (objectBoundingBox paths) ---------- */
  // cushion: a soft square whose edges swell like a pillow (reference product cards sit on a dark wavy cushion)
  function cushion(n, sw, ph) {
    let d = "";
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      let r = 1 / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), 1 / 5);
      r *= 1 - sw * Math.pow(Math.abs(Math.sin(2 * a)), 2) + 0.012 * Math.sin(6 * a + ph);
      d += (i ? "L" : "M") + (0.5 + c * r * 0.5).toFixed(4) + "," + (0.5 + s * r * 0.5).toFixed(4);
    }
    return d + "Z";
  }
  function blob(n, k, amp, ph, sq) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      let r = 1 / Math.pow(Math.pow(Math.abs(c), sq) + Math.pow(Math.abs(s), sq), 1 / sq);
      r *= 1 + amp * Math.sin(k * a + ph) + amp * 0.5 * Math.sin((k + 2) * a - ph * 1.3);
      pts.push([c * r, s * r]);
    }
    let mx = 0, my = 0; pts.forEach(([x, y]) => { mx = Math.max(mx, Math.abs(x)); my = Math.max(my, Math.abs(y)); });
    return "M" + pts.map(([x, y]) => (0.5 + (x / mx) * 0.5).toFixed(4) + "," + (0.5 + (y / my) * 0.5).toFixed(4)).join("L") + "Z";
  }
  // wavy top edge; amplitude a wobbles with scroll speed (reference recipe cards)
  const waveTop = (a, ph) => {
    let d = "M0,1L0," + (0.05 + a * Math.sin(ph)).toFixed(4);
    for (let i = 1; i <= 24; i++) { const x = i / 24; d += "L" + x.toFixed(4) + "," + (0.045 + 0.022 * Math.sin(x * Math.PI * 2.2 + 0.6) + a * Math.sin(x * 9 + ph)).toFixed(4); }
    return d + "L1,1Z";
  };
  const cushionEl = $("#cushion path"), waveEl = $("#wavetop path"), blobA = $("#blob-a path"), blobB = $("#blob-b path");
  cushionEl.setAttribute("d", cushion(96, 0.035, 0));
  waveEl.setAttribute("d", waveTop(0, 0));
  const drawBlobs = (t) => { blobA.setAttribute("d", blob(72, 3, 0.04, 0.6 + t * 0.4, 3.4)); blobB.setAttribute("d", blob(72, 4, 0.035, 2.2 + t * 0.33, 3)); };
  drawBlobs(0);
  if (!reduce) {
    let wob = 0, ph = 0;
    gsap.ticker.add((t) => {
      drawBlobs(t);
      const v = window.Quince && window.Quince.lenis ? Math.abs(window.Quince.lenis.velocity || 0) : 0;
      wob += (clamp(v / 900, 0, 0.012) - wob) * 0.08; ph = t * 3;
      if (wob > 0.0004) waveEl.setAttribute("d", waveTop(wob, ph));
    });
  }

  /* ---------- Reveals (reference §5): text springs up from scaleY .25, images grow from .7, buttons pop ---------- */
  const once = (el, fn, start = "top 86%") => ScrollTrigger.create({ trigger: el, start, once: true, onEnter: fn });
  function revealText(el) {
    const split = new SplitText(el, { type: "lines", linesClass: "rl" });
    gsap.set(split.lines, { opacity: 0, scaleY: 0.25 });
    once(el, () => {
      gsap.to(split.lines, { opacity: 1, duration: 0.2, stagger: 0.08 });
      gsap.to(split.lines, { scaleY: 1, duration: 1, ease: "JorisOut", stagger: 0.08 });
    });
  }
  function revealImg(el) {
    gsap.set(el, { opacity: 0, scale: 0.7 });
    once(el, () => { gsap.to(el, { opacity: 1, duration: 0.3, ease: "power3.out", delay: 0.1 }); gsap.to(el, { scale: 1, duration: 1, ease: "JorisOut" }); });
  }
  function revealPop(els, trigger, stagger = 0.08) {
    gsap.set(els, { opacity: 0, scale: 0.6 });
    once(trigger, () => { gsap.to(els, { opacity: 1, duration: 0.4, ease: "power3.out", stagger }); gsap.to(els, { scale: 1, duration: 1, ease: "SoftElastic", stagger }); });
  }
  if (!reduce) {
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
      $$("[data-reveal=text]").forEach(revealText);
      ScrollTrigger.refresh();
    });
    $$("[data-reveal=img]").forEach(revealImg);
    $$("[data-reveal=pop]").forEach((el) => revealPop(el, el));
    $$("[data-reveal=stagger]").forEach((el) => revealPop([...el.children], el));
    $$(".car-track, .strip").forEach((tr) => revealPop([...tr.children].filter((c) => !c.hidden).slice(0, 6), tr, 0.07));
    // parallax inside masks: photo drifts slower than the page
    // data-par = drift in % (default 7, needs scale >= 1 + 2 x drift in the CSS)
    $$(".parallax img").forEach((img) => { const a = +(img.closest(".parallax").dataset.par || 7);
      gsap.fromTo(img, { yPercent: -a }, { yPercent: a, ease: "none",
        scrollTrigger: { trigger: img.closest(".parallax"), start: "top bottom", end: "bottom top", scrub: true } }); });
    // loyalty cards: the front card slides over the back one as you scroll
    gsap.fromTo(".fid-card.front", { yPercent: 14, rotate: 12 }, { yPercent: -4, rotate: 5, ease: "none",
      scrollTrigger: { trigger: ".fid-cards", start: "top bottom", end: "bottom 30%", scrub: true } });
    // footer: Qookie climbs up in front of the logotype
    gsap.fromTo("#foot-cat", { yPercent: 70 }, { yPercent: 0, ease: "none",
      scrollTrigger: { trigger: ".foot-mark", start: "top bottom", end: "bottom bottom", scrub: true } });
  }

  /* ---------- Loyalty stamps fill as you scroll through the section ---------- */
  const stamps = $$("#stamps i");
  if (reduce) gsap.set(stamps, { scale: 1, rotate: 0 });
  else {
    let shown = 0;
    ScrollTrigger.create({ trigger: "#fidelite", start: "top 75%", end: "center 30%", onUpdate: (st) => {
      const n = Math.round(st.progress * stamps.length);
      if (n === shown) return;
      stamps.forEach((s, i) => {
        if (i < n && i >= shown) gsap.to(s, { scale: 1, rotate: 0, duration: 0.8, ease: "SoftElastic", delay: (i - shown) * 0.06, overwrite: true });
        if (i >= n && i < shown) gsap.to(s, { scale: 0, rotate: -30, duration: 0.25, ease: "power2.in", overwrite: true });
      });
      shown = n;
    } });
  }

  /* ---------- Swipe track: Draggable + Inertia, arrows (expo.out .75 s), last item sticks to the end ---------- */
  function track(view, tr, opts = {}) {
    const prev = opts.prev, next = opts.next, dots = opts.dots;
    let minX = 0;
    const items = () => [...tr.children].filter((c) => !c.hidden);
    const stops = () => { const o = items().map((c) => -c.offsetLeft); return o.map((x) => Math.max(x, minX)).filter((x, i, a) => a.indexOf(x) === i); };
    const measure = () => { minX = Math.min(0, view.clientWidth - parseFloat(getComputedStyle(view).paddingLeft) * 2 - tr.scrollWidth); };
    const x = () => gsap.getProperty(tr, "x");
    function sync() {
      const cx = x();
      if (prev) prev.disabled = cx > -2;
      if (next) next.disabled = cx < minX + 2;
      if (dots) { const st = stops(); let k = 0; st.forEach((s, i) => { if (Math.abs(s - cx) < Math.abs(st[k] - cx)) k = i; });
        if (dots.children.length !== st.length) dots.innerHTML = st.map(() => "<i></i>").join("");
        [...dots.children].forEach((d, i) => d.classList.toggle("on", i === k)); }
    }
    measure();
    const drag = Draggable.create(tr, { type: "x", trigger: view, inertia: true, edgeResistance: 0.8, dragClickables: true, zIndexBoost: false,
      bounds: { minX, maxX: 0 },
      snap: opts.snap === false ? undefined : (v) => { const st = stops(); return st.reduce((b, s) => (Math.abs(s - v) < Math.abs(b - v) ? s : b), st[0]); },
      onPress() { gsap.killTweensOf(tr); }, onDrag: sync, onThrowUpdate: sync, onThrowComplete: sync })[0];
    const go = (dir) => { const st = stops(), cx = x(); let t = dir > 0 ? st.find((s) => s < cx - 4) : [...st].reverse().find((s) => s > cx + 4);
      if (t === undefined) t = dir > 0 ? minX : 0;
      gsap.to(tr, { x: clamp(t, minX, 0), duration: 0.75, ease: "expo.out", onUpdate: sync, onComplete: () => drag.update() }); };
    if (prev) prev.addEventListener("click", () => go(-1));
    if (next) next.addEventListener("click", () => go(1));
    const refresh = () => { measure(); drag.applyBounds({ minX, maxX: 0 }); gsap.set(tr, { x: clamp(x(), minX, 0) }); drag.update(); sync(); };
    addEventListener("resize", refresh);
    sync();
    return { refresh, reset: () => { gsap.set(tr, { x: 0 }); refresh(); } };
  }

  /* ---------- La carte: big tabs filter the cards (old ones shrink out, new ones pop in) ---------- */
  const car = $("#carte-car"), carTrack = $(".car-track", car), carView = $(".car-view", car);
  const dots = document.createElement("div"); dots.className = "car-dots"; car.after(dots);
  const carteTr = track(carView, carTrack, { prev: $(".car-arrow.prev", car), next: $(".car-arrow.next", car), dots });
  const cards = $$(".item", carTrack);
  const show = (cat) => cards.forEach((c) => (c.hidden = c.dataset.cat !== cat));
  show("cafes"); carteTr.reset();
  let busy = false;
  $$(".tab-big").forEach((tab) => tab.addEventListener("click", () => {
    if (busy || tab.classList.contains("is-on")) return;
    $$(".tab-big").forEach((t) => { t.classList.toggle("is-on", t === tab); t.setAttribute("aria-selected", t === tab); });
    const out = cards.filter((c) => !c.hidden);
    if (reduce) { show(tab.dataset.cat); carteTr.reset(); return; }
    busy = true;
    gsap.to(out, { opacity: 0, scale: 0.8, duration: 0.2, stagger: 0.05, ease: "power2.in", onComplete: () => {
      show(tab.dataset.cat); carteTr.reset();
      const inn = cards.filter((c) => !c.hidden);
      gsap.fromTo(inn, { opacity: 0, scale: 0.6 }, { opacity: 1, duration: 0.4, stagger: 0.07, ease: "power3.out" });
      gsap.fromTo(inn, { scale: 0.6 }, { scale: 1, duration: 1, stagger: 0.07, ease: "SoftElastic", onComplete: () => (busy = false) });
    } });
  }));

  // product hover (reference pattern, driven by GSAP like the reference): a close-up of what is inside fills the
  // cushion, the product shrinks into the lower left corner
  if (!reduce && matchMedia("(hover: hover) and (pointer: fine)").matches) cards.forEach((c) => {
    const tex = $(".tex", c), pack = $(".pack", c); if (!tex || !pack) return;
    gsap.set(tex, { opacity: 0, scale: 1.14, yPercent: 4 });
    c.addEventListener("mouseenter", () => {
      gsap.to(tex, { opacity: 1, scale: 1, yPercent: 0, duration: 0.9, ease: "expo.out", overwrite: true });
      gsap.to(pack, { xPercent: -34, yPercent: 22, scale: 0.56, duration: 0.8, ease: "expo.out", overwrite: true });
    });
    c.addEventListener("mouseleave", () => {
      gsap.to(tex, { opacity: 0, scale: 1.14, yPercent: 4, duration: 0.6, ease: "power2.out", overwrite: true });
      gsap.to(pack, { xPercent: 0, yPercent: 0, scale: 1, duration: 0.8, ease: "expo.out", overwrite: true });
    });
  });

  // menu links "Cafés / Chocolats chauds / …" open the matching tab
  $$("a[data-cat]").forEach((a) => a.addEventListener("click", () => { const t = $(`.tab-big[data-cat="${a.dataset.cat}"]`); if (t) setTimeout(() => t.click(), 500); }));

  /* ---------- Instagram strip: free throw (no snap) ---------- */
  track($(".strip-view"), $("#strip"), { snap: false });

  /* ---------- Tablettes: pill tabs swap the giant name, the box on its stage and the colours ----------
     The box falls in like a real object: gravity, lands on its base, rocks and settles; the old one is knocked off
     the stage. Stage = a deeper shade of the box colour (tone on tone), info card = a contrasting colour. No cat here:
     the cats are on the boxes. */
  const T = [
    { n: "Pistachio", ar: "فستق", d: "Praliné pistache & kunafa.", st: "#93A07E", bg: "#F2C14E", fg: "#640A35" },
    { n: "Franui", ar: "فرانوي", d: "Framboise & chocolat blanc.", st: "#4E0B23", bg: "#F7F3E0", fg: "#640A35" },
    { n: "Cannelle", ar: "قرفة", d: "Coing & clou de girofle.", st: "#E3AD38", bg: "#A8B394", fg: "#640A35" },
    { n: "Amlou", ar: "أملو", d: "Amande, argan & miel.", st: "#E6DDBF", bg: "#2A0414", fg: "#F7F3E0" },
  ];
  const nameEl = $("#tabl-name"), info = $("#tabl-info"), stage = $("#tabl-stage"), floatEl = $(".tabl-float", stage);
  const boxes = $$(".tabl-box", stage), shadow = $(".tabl-shadow", stage);
  const chars = (txt) => { nameEl.innerHTML = [...txt].map((c) => `<span class="ch">${c}</span>`).join(""); return $$(".ch", nameEl); };
  const dropIn = (el, delay = 0) => {
    gsap.killTweensOf(el); gsap.set(el, { opacity: 1, xPercent: 0, yPercent: -95, rotation: -14 });
    gsap.timeline({ delay })
      .to(el, { yPercent: 0, duration: 0.46, ease: "power2.in" }, 0)                          // falls
      .to(el, { rotation: -3, duration: 0.46, ease: "power1.in" }, 0)
      .fromTo(shadow, { scaleX: 0.35, opacity: 0.2 }, { scaleX: 1, opacity: 1, duration: 0.46, ease: "power2.in" }, 0)
      .to(el, { yPercent: -3.5, duration: 0.1, ease: "power2.out" }, 0.46)                    // small bounce
      .to(el, { yPercent: 0, duration: 0.1, ease: "power2.in" }, 0.56)
      .to(el, { rotation: 4, duration: 0.13, ease: "power2.out" }, 0.46)                       // rocks on its base …
      .to(el, { rotation: -2, duration: 0.24, ease: "sine.inOut" }, 0.59)
      .to(el, { rotation: 1, duration: 0.22, ease: "sine.inOut" }, 0.83)
      .to(el, { rotation: 0, duration: 0.3, ease: "sine.out" }, 1.05)                          // … and settles
      .fromTo(shadow, { scaleX: 1.08 }, { scaleX: 1, duration: 0.3, ease: "power2.out" }, 0.46);
  };
  const knockOff = (el, dir) => { gsap.killTweensOf(el);
    gsap.to(el, { xPercent: 70 * dir, yPercent: 8, rotation: 28 * dir, opacity: 0, duration: 0.34, ease: "power2.in" }); };
  if (reduce) gsap.set(boxes[0], { opacity: 1 });
  else {
    gsap.to(floatEl, { rotation: -2.2, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: -1 });  // breathes on its base
    ScrollTrigger.create({ trigger: stage, start: "top 72%", once: true, onEnter: () => dropIn(boxes[0], 0.2) });
    stage.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - 0.5;
      gsap.to(floatEl, { x: dx * r.width * 0.06, duration: 0.8, ease: "power3.out", overwrite: "auto" });
    });
    stage.addEventListener("pointerleave", () => gsap.to(floatEl, { x: 0, duration: 0.9, ease: "power3.out", overwrite: "auto" }));
  }
  let tIdx = 0;
  $$(".pill-tab").forEach((b) => b.addEventListener("click", () => {
    const k = +b.dataset.t; if (k === tIdx) return; const from = tIdx; tIdx = k; const t = T[k];
    $$(".pill-tab").forEach((p) => { p.classList.toggle("is-on", p === b); p.setAttribute("aria-selected", p === b); });
    const swapText = () => { $("#tabl-ar").textContent = t.ar; $("#tabl-desc").textContent = t.d; };
    if (reduce) {
      gsap.set(info, { backgroundColor: t.bg, color: t.fg }); stage.style.setProperty("--st", t.st);
      boxes.forEach((x, i) => gsap.set(x, { opacity: i === k ? 1 : 0 })); nameEl.textContent = t.n; swapText(); return;
    }
    gsap.to(info, { backgroundColor: t.bg, color: t.fg, duration: 0.6, ease: "sine.inOut" });
    gsap.to(stage, { "--st": t.st, duration: 0.6, ease: "sine.inOut" });
    knockOff(boxes[from], k > from ? -1 : 1);
    dropIn(boxes[k], 0.16);
    gsap.to(nameEl, { opacity: 0, scaleY: 0.4, transformOrigin: "50% 100%", duration: 0.18, ease: "power2.in", onComplete: () => {
      gsap.set(nameEl, { opacity: 1, scaleY: 1 });
      const cs = chars(t.n);
      gsap.fromTo(cs, { opacity: 0, scaleY: 0.25 }, { opacity: 1, scaleY: 1, duration: 0.9, ease: "JorisOut", stagger: 0.035 });
    } });
    gsap.to(["#tabl-ar", "#tabl-desc"], { opacity: 0, scale: 0.92, duration: 0.18, ease: "power2.in", onComplete: () => {
      swapText();
      gsap.fromTo(["#tabl-ar", "#tabl-desc"], { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.8, ease: "SoftElastic", stagger: 0.05 });
    } });
  }));

  /* ---------- À emporter: vertical tabs ---------- */
  $$(".vt-tab").forEach((b) => b.addEventListener("click", () => {
    if (b.classList.contains("is-on")) return;
    $$(".vt-tab").forEach((p) => { p.classList.toggle("is-on", p === b); p.setAttribute("aria-selected", p === b); });
    const nextP = $(`.vt-panel[data-v="${b.dataset.v}"]`), cur = $(".vt-panel.is-on");
    cur.classList.remove("is-on"); nextP.classList.add("is-on");
    if (!reduce) gsap.fromTo(nextP.children, { opacity: 0, scaleY: 0.4, transformOrigin: "0 100%" }, { opacity: 1, scaleY: 1, duration: 0.8, ease: "JorisOut", stagger: 0.06 });
  }));

  addEventListener("load", () => ScrollTrigger.refresh());
})();
