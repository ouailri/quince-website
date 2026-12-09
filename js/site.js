/* Quince website v1 — page motion (Lenis smooth scroll, GSAP + ScrollTrigger), nav, hero.
   Eases copied as curves from the reference's motion system (see reference-analysis.md §2). */
(() => {
  const { gsap, ScrollTrigger, CustomEase } = window;
  gsap.registerPlugin(ScrollTrigger, CustomEase);
  CustomEase.create("JorisOut", "M0,0 C0.1,0.495 0.105,0.715 0.25,0.845 0.405,0.978 0.505,1 1,1");
  CustomEase.create("SoftElastic", "M0,0 C0.05556,0 0.10833,1.08929 0.27778,1.08929 0.38667,1.08929 0.43593,0.97619 0.53704,0.97619 0.628,0.97619 0.67231,1.00893 0.77027,1.00893 0.86676,1.00893 0.88973,1 1,1");
  CustomEase.create("SmoothInSoftLanding", "M0,0 C0.204,0 0.192,0.726 0.318,0.852 0.45,0.984 0.504,1 1,1");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const Q = (window.Quince = window.Quince || {});
  Q.reduce = reduce;

  /* ---------- Lenis smooth scroll, driven by GSAP's ticker ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  Q.lenis = lenis;
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute("href"); const el = id.length > 1 && document.querySelector(id);
    if (!el && id !== "#haut") return;
    e.preventDefault(); closeMenu();
    if (lenis) lenis.scrollTo(id === "#haut" ? 0 : el, { offset: -90, duration: 1.2 }); else (el || document.body).scrollIntoView();
  });

  /* ---------- Organic masks (hero photos): squircle + slow waves, redrawn every frame ---------- */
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
  const BLOBS = [["blob-tl", 3, 0.035, 0.0, 3.2], ["blob-tr", 5, 0.05, 1.7, 2.6], ["blob-bl", 4, 0.03, 3.1, 4], ["blob-br", 3, 0.04, 4.4, 3.6]]
    .map(([id, k, amp, ph, sq]) => ({ el: document.querySelector(`#${id} path`), k, amp, ph, sq }))
    .filter((b) => b.el);
  const drawBlobs = (t) => BLOBS.forEach((b, i) => b.el.setAttribute("d", blob(72, b.k, b.amp, b.ph + t * (0.35 + i * 0.07), b.sq)));
  drawBlobs(0);
  if (!reduce) gsap.ticker.add((t) => drawBlobs(t));

  /* badge: a scalloped seal */
  const bp = document.getElementById("badge-path");
  if (bp) { const n = 180, d = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 47 + 3 * Math.cos(a * 14);
    d.push((50 + Math.cos(a) * r).toFixed(2) + "," + (50 + Math.sin(a) * r).toFixed(2)); } bp.setAttribute("d", "M" + d.join("L") + "Z"); }

  /* ---------- Nav: mega panel (desktop) / full panel (mobile), wavy bottom edge ---------- */
  /* Reverse-engineered from the reference (C100Header): ONE svg path draws the bar and the open panel.
     Opening: the middle of the bottom edge first pulls UP (~34 px, 0.2 s), then the shape drops to full bleed
     (inset -> 0, top corners -> square) while the middle trails behind like a rubber band, overshoots and wobbles
     to rest as a shallow arch (~2 % of the width). Closing: the arch flattens, the shape rises, the middle trails
     below and snaps back past the bar before settling. The middle point is a damped spring (period ~0.22 s). */
  const nav = document.getElementById("nav"), panel = document.getElementById("nav-panel"), dim = document.getElementById("nav-dim");
  const bg = nav.querySelector(".nav-bg"), bgPath = bg.querySelector("path"), inner = panel.querySelector(".panel-inner");
  const megaBtns = [...nav.querySelectorAll("[data-mega]")], burger = nav.querySelector(".nav-burger");
  const barH = () => nav.querySelector(".nav-bar").offsetHeight;
  const restInset = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-inset")) || 20;
  const S = { h: 0, inset: 0, rt: 18, arch: 0, pull: 0 };   // tweened by GSAP
  const mid = { y: 0, v: 0 };                                   // spring, bottom-edge middle
  const RB = 18, K = 760, C = 11;                               // bottom radius, spring stiffness / damping
  let menuTl = null, isOpen = false, springOn = false;
  function drawNav() {
    nav.style.top = nav.style.left = nav.style.right = S.inset + "px";
    const w = nav.offsetWidth, h = S.h, rt = S.rt, m = mid.y;
    bgPath.setAttribute("d", `M${rt},0Q0,0 0,${rt}L0,${h - RB}Q0,${h} ${RB},${h}C${(w * .097).toFixed(1)},${h} ${(w * .194).toFixed(1)},${m.toFixed(2)} ${(w / 2).toFixed(1)},${m.toFixed(2)}S${(w * .888).toFixed(1)},${h} ${w - RB},${h}Q${w},${h} ${w},${h - RB}L${w},${rt}Q${w},0 ${w - rt},0Z`);
    bg.setAttribute("viewBox", `0 0 ${w} ${Math.max(h, 1)}`); bg.style.height = h + "px";
    panel.style.height = h + "px";
  }
  function step(t, dtMs) {
    const target = S.h - S.arch + S.pull, n = 4, dt = Math.min(dtMs, 40) / 1000 / n;
    for (let i = 0; i < n; i++) { mid.v += (K * (target - mid.y) - C * mid.v) * dt; mid.y += mid.v * dt; }
    drawNav();
    if (!(menuTl && menuTl.isActive()) && Math.abs(target - mid.y) < 0.05 && Math.abs(mid.v) < 0.5) {
      mid.y = target; mid.v = 0; drawNav(); gsap.ticker.remove(step); springOn = false;
    }
  }
  const wake = () => { if (!springOn) { springOn = true; gsap.ticker.add(step); } };
  function openMenu(btn) {
    if (isOpen) return; isOpen = true;
    const mobile = innerWidth < 834;
    nav.classList.add("mega-open"); nav.classList.toggle("open", mobile); panel.setAttribute("aria-hidden", "false");
    (btn || burger).setAttribute("aria-expanded", "true"); dim.classList.add("on");
    if (lenis) lenis.stop();
    const target = mobile ? innerHeight : Math.min(innerHeight * 0.74, 640);
    const arch = Math.min(40, Math.max(12, innerWidth * 0.021));
    const items = inner.querySelectorAll(".panel-intro, .panel-list li, .panel-mobile-extra .pill");
    const art = inner.querySelectorAll(".panel-art i");
    if (menuTl) menuTl.kill();
    if (reduce) { Object.assign(S, { h: target, inset: 0, rt: 0, arch }); mid.y = target - arch; drawNav(); gsap.set(inner, { opacity: 1 }); return; }
    wake();
    menuTl = gsap.timeline()
      .to(S, { pull: -30, duration: 0.2, ease: "sine.out" }, 0)                 // the band is pulled up…
      .to(S, { pull: 0, duration: 0.4, ease: "sine.inOut" }, 0.2)
      .to(S, { h: target, inset: 0, rt: 0, duration: 0.66, ease: "power3.inOut" }, 0.1)   // …then let go
      .to(S, { arch, duration: 0.5, ease: "power2.out" }, 0.45)
      .set(inner, { opacity: 1 }, 0.3)
      .fromTo(items, { opacity: 0, scaleY: 0.25, transformOrigin: "50% 100%", y: 14 },
        { opacity: 1, scaleY: 1, y: 0, duration: 0.8, ease: "JorisOut", stagger: 0.05 }, 0.32)
      .fromTo(art, { scale: 0, rotation: (i) => (i % 2 ? 30 : -30) },
        { scale: 1, rotation: (i) => (i % 2 ? 8 : -6), duration: 1, ease: "SoftElastic", stagger: { amount: 0.3, from: "center" } }, 0.4);
    if (mobile) menuTl.fromTo(inner.querySelectorAll(".panel-mobile-extra .pill"), { rotation: (i) => (i ? 3 : -3) }, { rotation: 0, duration: 1.2, ease: "elastic.out(1,0.4)" }, 0.5);
  }
  function closeMenu() {
    if (!isOpen) return; isOpen = false;
    megaBtns.concat(burger).forEach((b) => b.setAttribute("aria-expanded", "false"));
    dim.classList.remove("on"); nav.classList.remove("open"); panel.setAttribute("aria-hidden", "true");
    if (lenis) lenis.start();
    if (menuTl) menuTl.kill();
    if (reduce) { Object.assign(S, { h: barH(), inset: restInset(), rt: 18, arch: 0, pull: 0 }); mid.y = S.h; drawNav(); gsap.set(inner, { opacity: 0 }); nav.classList.remove("mega-open"); return; }
    wake();
    menuTl = gsap.timeline({ onComplete: () => nav.classList.remove("mega-open") })
      .to(inner, { opacity: 0, duration: 0.15 }, 0)
      .to(S, { arch: 0, pull: 0, duration: 0.14, ease: "power1.in" }, 0)       // the arch flattens…
      .to(S, { h: barH(), inset: restInset(), rt: 18, duration: 0.55, ease: "power2.inOut" }, 0.08);  // …and the band snaps back
  }
  Q.closeMenu = closeMenu;
  megaBtns.forEach((b) => b.addEventListener("click", () => (isOpen ? closeMenu() : openMenu(b))));
  burger.addEventListener("click", () => (isOpen ? closeMenu() : openMenu(null)));
  dim.addEventListener("click", closeMenu);
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  addEventListener("resize", () => { if (!isOpen) { S.h = barH(); S.inset = restInset(); mid.y = S.h; drawNav(); } });
  S.h = barH(); S.inset = restInset(); mid.y = S.h; drawNav();

  /* ---------- Hero: fit line 2 to the word, intro, scroll ---------- */
  const hero = document.getElementById("hero");
  const word = document.getElementById("hero-word"), line2 = document.getElementById("hero-line2");
  function fitLine2() {
    line2.style.setProperty("--hs2", "100px");
    const w2 = line2.firstElementChild.offsetWidth, w1 = word.offsetWidth;
    line2.style.setProperty("--hs2", (100 * w1 / w2).toFixed(2) + "px");
  }
  Q.ready = document.fonts.ready.then(() => { fitLine2(); });
  addEventListener("resize", () => fitLine2());

  Q.ready.then(() => {
    // the intro pops the inner masks, the scroll-out moves the figures: separate elements, so the scroll timeline can
    // never record the intro's opacity 0 as its start value (that made the photos vanish after the first scroll)
    const photos = hero.querySelectorAll(".hero-photo"), masks = hero.querySelectorAll(".hero-photo .ph");
    if (reduce) { window.dispatchEvent(new Event("qookie:start")); return; }
    const intro = gsap.timeline({ delay: 0.15 });
    intro
      .from(".hero-tagline, .hero-kicker", { opacity: 0, scaleY: 0.25, transformOrigin: "50% 100%", duration: 0.8, ease: "JorisOut", stagger: 0.08 }, 0)
      .from(".hero-word .l", { opacity: 0, scaleY: 0.25, duration: 0.9, ease: "JorisOut", stagger: 0.07 }, 0.1)
      .from(".hero-line2 .w", { opacity: 0, scaleY: 0.25, duration: 0.9, ease: "JorisOut" }, 0.3)
      .from(".hero-ctas .pill", { opacity: 0, duration: 0.4, ease: "power3.out", stagger: 0.08 }, 0.5)
      .from(".hero-ctas .pill", { scale: 0.6, duration: 1, ease: "SoftElastic", stagger: 0.08 }, 0.5)
      .from(".hero-badge", { scale: 0, rotation: -60, duration: 1, ease: "SoftElastic" }, 0.8)
      .from(masks, { opacity: 0, duration: 0.2, stagger: { amount: 0.3, from: "center" } }, 1.0)
      .from(masks, { scale: 0, duration: 0.8, ease: "JorisOut", stagger: { amount: 0.3, from: "center" } }, 1.0)
      .call(() => window.dispatchEvent(new Event("qookie:start")), null, 1.1);

    // scroll: the stack lifts faster than the page, the corner photos fly out (reference C101 timeline)
    const out = gsap.timeline({ scrollTrigger: { trigger: hero, start: "top top", end: () => "+=" + innerHeight * 0.9, scrub: true } });
    out.to(".hero-stack", { y: -200, ease: "none" }, 0)
      .fromTo(hero.querySelector(".hero-photo.tl"), { yPercent: 0, xPercent: 0, opacity: 1 }, { yPercent: -30, xPercent: -100, opacity: 0, ease: "none", immediateRender: false }, 0)
      .fromTo(hero.querySelector(".hero-photo.bl"), { yPercent: 0, xPercent: 0, opacity: 1 }, { yPercent: -70, xPercent: -150, opacity: 0, ease: "none", immediateRender: false }, 0)
      .fromTo(hero.querySelector(".hero-photo.tr"), { yPercent: 0, xPercent: 0, opacity: 1 }, { yPercent: -30, xPercent: 100, opacity: 0, ease: "none", immediateRender: false }, 0)
      .fromTo(hero.querySelector(".hero-photo.br"), { yPercent: 0, xPercent: 0, opacity: 1 }, { yPercent: -70, xPercent: 150, opacity: 0, ease: "none", immediateRender: false }, 0);
    // photos drift inside their masks (parallax image)
    photos.forEach((p) => gsap.fromTo(p.querySelector("img"), { yPercent: -4 }, { yPercent: 6, ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } }));
  });
})();
