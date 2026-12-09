/* Qookie plays on the giant hero word (in the reference a plate sits on the headline; here it is the Quince cat).
   Loop (≈15 s): peeks over the C, springs out and sits on it, leaps over the A onto the F, looks at the Quince cup
   standing in the middle of the E, looks at us, pushes it: the cup falls (real fall, stays centred) and lies as the
   accent of the É. Qookie jumps at the noise, plays innocent, slips behind the F, peeks over the A, ducks; a fresh cup
   drops onto the E and the loop starts again.
   How "behind" works: the cat stage drops under the letters (z-index) and is clipped along the real outline of the
   letter's top (scanned from the font on a canvas), so the cat disappears exactly behind the letter's edge.
   Poses = the approved mascot vectors (identity/assets/Quince-mascotte-vecteurs-v3.ai, kit v6 colours, crème contour). */
(() => {
  const { gsap } = window;
  const Q = window.Quince || {};
  const word = document.getElementById("hero-word"), stage = document.getElementById("qk-stage");
  const qk = document.getElementById("qk"), flipEl = qk.querySelector(".qk-flip");
  const letters = [...word.querySelectorAll(".l")];
  const cup = document.getElementById("hero-cup"), cupIn = cup && cup.querySelector(".cup-in");
  const imgs = {}; qk.querySelectorAll("img").forEach((i) => (imgs[i.dataset.p] = i));
  // display height of each pose, as a fraction of the letters' cap height
  const H = { assis: 0.92, face: 1.0, profil: 0.8, "trois-quarts": 0.9, debout: 1.15,
    "tete-reveille": 0.5, "tete-blase": 0.5, "tete-satisfait": 0.5, "tete-surpris": 0.5 };
  const anchor = {}; // x of the feet (or chin) centre, as a fraction of the image width, measured from the art
  const debug = /[?&]debug=1/.test(location.search);
  let M = null, tl = null, posesReady = null;

  /* feet centre of each pose: mean x of the opaque pixels in the bottom 5 % of the drawing */
  function measurePose(img) {
    const w = 300, h = Math.round(300 * img.naturalHeight / img.naturalWidth) || 300;
    const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
    x.drawImage(img, 0, 0, w, h); const band = Math.max(3, Math.round(h * 0.05));
    const d = x.getImageData(0, h - band, w, band).data; let sx = 0, n = 0;
    for (let y = 0; y < band; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 128) { sx += i; n++; }
    return n ? sx / n / w : 0.5;
  }
  // pre-measured with headless Chrome (feet centre); the live measure only runs if a pose is missing here
  const PRE = { assis: 0.376, face: 0.324, profil: 0.484, "trois-quarts": 0.472, debout: 0.676, dos: 0.375 };
  posesReady = Promise.all(Object.values(imgs).map((i) => (i.complete ? Promise.resolve() : new Promise((r) => (i.onload = i.onerror = r)))))
    .then(() => Object.entries(imgs).forEach(([p, i]) => {
      if (/^tete/.test(p)) anchor[p] = 0.5; else if (p in PRE) anchor[p] = PRE[p];
      else { try { anchor[p] = measurePose(i); } catch (e) { anchor[p] = 0.5; } }
    }));

  /* scan every letter: ink extents, cap top, and the "skyline" (top of the ink per column, accents ignored) */
  function measure() {
    const cs = getComputedStyle(word), size = parseFloat(cs.fontSize);
    const font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
    const c = document.createElement("canvas"), x = c.getContext("2d"); x.font = font;
    const fm = x.measureText("CAFÉ"), asc = fm.fontBoundingBoxAscent, desc = fm.fontBoundingBoxDescent;
    const lineH = parseFloat(cs.lineHeight) || size;
    const base = (lineH - (asc + desc)) / 2 + asc;             // baseline inside each letter's box
    const capTop = base - x.measureText("H").actualBoundingBoxAscent;
    const ox = word.offsetLeft - stage.offsetLeft, oy = word.offsetTop - stage.offsetTop;
    const pad = Math.ceil(size * 0.25);
    const L = letters.map((l) => {
      const bw = l.offsetWidth, cw = Math.ceil(bw + pad * 2), ch = Math.ceil(lineH + pad * 2);
      c.width = cw; c.height = ch; x.font = font; x.fillStyle = "#000"; x.textBaseline = "alphabetic";
      x.clearRect(0, 0, cw, ch); x.fillText(l.textContent, pad, pad + base);
      const d = x.getImageData(0, 0, cw, ch).data, lx = ox + l.offsetLeft - pad, ly = oy + l.offsetTop - pad;
      const sky = []; let x0 = Infinity, x1 = -Infinity, top = Infinity, peak = 0;
      const minY = pad + capTop - size * 0.04;                 // ink starting above this is an accent
      for (let i = 0; i < cw; i++) {
        let y0 = -1;
        for (let y = Math.max(0, Math.floor(minY)); y < ch; y++) if (d[(y * cw + i) * 4 + 3] > 110) { y0 = y; break; }
        if (y0 < 0) continue;
        const X = lx + i, Y = ly + y0; sky.push([X, Y]);
        if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < top) { top = Y; peak = X; }
      }
      return { x0, x1, cx: (x0 + x1) / 2, top, peak, sky };
    });
    const U = base - capTop;                                   // cap height in px
    // the real acute accent of "É" in this font: centre, length, angle (principal axis of its ink)
    let acc = null;
    { const lw = letters[3].offsetWidth, cw = Math.ceil(lw + pad * 2), ch = Math.ceil(lineH + pad * 2);
      c.width = cw; c.height = ch; x.font = font; x.fillStyle = "#000"; x.textBaseline = "alphabetic";
      x.clearRect(0, 0, cw, ch); x.fillText("É", pad, pad + base);
      const d = x.getImageData(0, 0, cw, ch).data, lim = pad + capTop - size * 0.02, P = [];
      for (let y = 0; y < lim; y++) for (let i = 0; i < cw; i++) if (d[(y * cw + i) * 4 + 3] > 128) P.push([i - pad, y - pad]);
      if (P.length > 20) {
        let mx = 0, my = 0; P.forEach(([a, b]) => { mx += a; my += b; }); mx /= P.length; my /= P.length;
        let sxx = 0, syy = 0, sxy = 0; P.forEach(([a, b]) => { sxx += (a - mx) ** 2; syy += (b - my) ** 2; sxy += (a - mx) * (b - my); });
        const phi = 0.5 * Math.atan2(2 * sxy, sxx - syy); let ux = Math.cos(phi), uy = Math.sin(phi);
        if (uy > 0) { ux = -ux; uy = -uy; }                    // point to the upper end
        let lo = 1e9, hi = -1e9; P.forEach(([a, b]) => { const t = (a - mx) * ux + (b - my) * uy; lo = Math.min(lo, t); hi = Math.max(hi, t); });
        acc = { cx: mx, cy: my, len: hi - lo, rot: Math.atan2(ux, -uy) * 180 / Math.PI, lw, capTop };
      } }
    return { L, U, W: stage.offsetWidth, Hs: stage.offsetHeight, acc, eBoxX: ox + letters[3].offsetLeft };
  }
  const skyAt = (Lt, X) => { let best = null, bd = 1e9; for (const p of Lt.sky) { const dd = Math.abs(p[0] - X); if (dd < bd) { bd = dd; best = p; } } return best ? best[1] : Lt.top; };

  /* poses and layers */
  let cur = null;
  function setPose(p, flip = 1) {
    if (cur && cur !== imgs[p]) cur.classList.remove("on");
    cur = imgs[p]; cur.classList.add("on");
    gsap.set(flipEl, { scaleX: flip, transformOrigin: `0px ${-(M ? M.U : 100) * (H[p] || 1) * 0.45}px` });
  }
  function layoutPoses() {
    for (const [p, i] of Object.entries(imgs)) {
      const h = M.U * H[p], w = h * (i.naturalWidth / i.naturalHeight || 1), a = anchor[p] ?? 0.5;
      Object.assign(i.style, { height: h + "px", width: w + "px", left: -w * a + "px", top: -h * 0.985 + "px" });
    }
  }
  function polygonFor(Lt) {
    const tuck = 1.5, flat = Lt.top + tuck, W = M.W, pts = [[0, 0], [W, 0], [W, flat], [Lt.x1, flat]];
    for (let k = Lt.sky.length - 1; k >= 0; k -= 2) pts.push([Lt.sky[k][0], Lt.sky[k][1] + tuck]);
    pts.push([Lt.x0, flat], [0, flat]);
    return "polygon(" + pts.map(([a, b]) => `${a.toFixed(1)}px ${b.toFixed(1)}px`).join(",") + ")";
  }
  function setBehind(Lt) { stage.classList.add("behind"); stage.style.clipPath = polygonFor(Lt); }
  function setFront() { stage.classList.remove("behind"); stage.style.clipPath = "none"; }

  /* the cup. Rest = the accent of the É: tilted like the font's acute accent, centred on the E, its base corner on the
     top of the letter. Before the gag it stands upright in the middle of the E. It falls like a real object on a smooth
     surface: the centre of mass drops straight down while the base corner slides on the letter (so it stays centred). */
  let CUP = null;
  function layoutCup() {
    if (!cup || !M.acc) return null;
    const a = M.acc, E = M.L[3], h = a.len * 1.32, w = h * 108 / 158;
    const cx = E.cx - M.eBoxX;                                 // middle of the E's ink, in the E's own box
    const th = Math.max(26, Math.min(60, a.rot));              // resting tilt
    const bx = w * 31.6 / 108, by = h * 75 / 158;              // base corner, measured from the cup's centre (svg)
    const depth = (deg) => { const r = deg * Math.PI / 180; return bx * Math.sin(r) + by * Math.cos(r); };
    const restCy = a.capTop - depth(th) + 0.5;
    Object.assign(cup.style, { left: cx - w / 2 + "px", top: restCy - h / 2 + "px", width: w + "px", height: h + "px" });
    gsap.set(cup, { transformOrigin: "50% 50%" });
    return { th, w, h, yAt: (deg) => a.capTop + 0.5 - depth(deg) - restCy, lidL: E.cx - w * 48 / 108 };
  }
  const cupAt = (deg) => gsap.set(cup, { x: 0, y: CUP.yAt(deg), rotation: deg });

  /* front edge of a drawing, row by row from the feet up: leftmost ink as a fraction of the width (null = no ink) */
  const profiles = {};
  function frontProfile(img) {
    try {
      const w = 300, h = Math.round(300 * img.naturalHeight / img.naturalWidth) || 300;
      const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
      x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, rows = [];
      for (let y = h - 1; y >= 0; y--) { let mn = null; for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 128) { mn = i / w; break; } rows.push(mn); }
      return rows;
    } catch (e) { return null; }
  }
  // half width of the cup's outline at a height above its base (svg units of the 108 x 158 drawing, stroke included)
  const cupHalf = (up) => { const ys = 153 - up; if (ys >= 32) return 34.6 + 9.4 * (144.5 - Math.min(144.5, ys)) / 114.5; if (ys >= 15) return 51; return ys >= 2 ? 38 : 0; };

  /* the loop, timed like a cartoon: anticipation before every move, stretch on take-off, squash on landing,
     ballistic arcs, the body following the arc, poses swapped on the squash frames, a look at the camera. */
  function build() {
    M = measure(); layoutPoses(); CUP = layoutCup();
    const [C, A, F, E] = M.L, U = M.U, hh = U * H["tete-reveille"];
    const ti = imgs["tete-reveille"], hw = hh * (ti.naturalWidth / ti.naturalHeight || 1.2);
    const hid = (Lt) => {                                       // a head this low is fully behind the letter
      let lo = Lt.top; for (const [X, Y] of Lt.sky) if (Math.abs(X - Lt.peak) <= hw * 0.55 && Y > lo) lo = Y;
      return lo + hh * 1.04;
    };
    if (debug) { drawDebug(); window.__qk = { M, CUP }; }
    if (CUP) { gsap.set(cup, { opacity: 1 }); cupAt(Q.reduce ? CUP.th : 0); }  // reduced motion: the cup IS the accent
    if (Q.reduce) { setFront(); setPose("assis"); gsap.set(qk, { x: C.peak, y: skyAt(C, C.peak) }); return null; }
    gsap.set(qk, { transformOrigin: "0px 0px" });

    const t = gsap.timeline({ repeat: -1, paused: true });
    const S = (v, at) => t.set(qk, v, at), Tq = (v, at) => t.to(qk, v, at), R = (v, at) => t.to(flipEl, v, at);
    const pose = (p, f, at) => t.call(setPose, [p, f], at);
    // landing: squash on contact (the body straightens), rebound, settle; the drawing can change on the squash frame
    const land = (at, k = 0.24, swap) => {
      Tq({ scaleY: 1 - k, scaleX: 1 + k * 0.8, duration: 0.07, ease: "power2.out" }, at);
      R({ rotation: 0, duration: 0.09, ease: "power2.out" }, at);
      if (swap) pose(swap[0], swap[1], at + 0.07);
      Tq({ scaleY: 1 + k * 0.35, scaleX: 1 - k * 0.22, duration: 0.13, ease: "power2.out" }, at + 0.07);
      Tq({ scaleY: 1, scaleX: 1, duration: 0.24, ease: "power2.inOut" }, at + 0.2);
      return at + 0.44;
    };
    // turn on the spot: squeeze, change the drawing, open again with a little overshoot
    const turn = (at, p, f) => {
      Tq({ scaleX: 0.5, duration: 0.07, ease: "power2.in" }, at); pose(p, f, at + 0.07);
      Tq({ scaleX: 1, duration: 0.18, ease: "back.out(2.2)" }, at + 0.07);
      return at + 0.25;
    };
    // jump: constant horizontal speed, parabolic height (time split by the two heights), stretch out of the
    // take-off, the body tilts with the arc (nose up, then nose down)
    const jump = (at, x1, y0, y1, apex, dur, r0, r1, onApex) => {
      const up = Math.sqrt(Math.max(1, y0 - apex)), dn = Math.sqrt(Math.max(1, y1 - apex));
      const tu = Math.max(0.14, dur * up / (up + dn));
      Tq({ x: x1, duration: dur, ease: "none" }, at);
      Tq({ y: apex, duration: tu, ease: "power2.out" }, at);
      Tq({ y: y1, duration: dur - tu, ease: "power2.in" }, at + tu);
      Tq({ scaleY: 1.2, scaleX: 0.86, duration: 0.09, ease: "power2.out" }, at);
      Tq({ scaleY: 1, scaleX: 1, duration: tu - 0.09, ease: "power1.out" }, at + 0.09);
      Tq({ scaleY: 1.07, scaleX: 0.95, duration: dur - tu, ease: "power1.in" }, at + tu);
      R({ rotation: r0, duration: 0.1, ease: "power2.out" }, at);
      R({ rotation: r1, duration: dur - 0.1, ease: "sine.inOut" }, at + 0.1);
      if (onApex) t.call(onApex, null, at + tu);
      return at + dur;
    };

    // where Qookie stands to push the cup: slide its outline (profile, facing right) towards the standing cup's
    // outline, row by row, and stop at the first row that touches
    const pi = imgs.profil, ph = U * H.profil, pw = ph * (pi.naturalWidth / pi.naturalHeight || 1.25);
    const prof = profiles.profil || (profiles.profil = frontProfile(pi));
    let pushX = E.x0;
    if (CUP && prof) {
      const ecx = E.cx; let best = Infinity;
      for (let k = 0; k <= 40; k++) {
        const up = CUP.h * 0.975 * k / 40, r = prof[Math.min(prof.length - 1, Math.round(up / ph * prof.length))];
        if (r == null) continue;
        const catFront = (anchor.profil - r) * pw, cupLeft = ecx - cupHalf(up * 158 / CUP.h) * CUP.w / 108;
        best = Math.min(best, cupLeft - catFront);
      }
      if (isFinite(best)) pushX = best + U * 0.008;
    }
    const landX = pushX - U * 0.13, yC = skyAt(C, C.peak), yF = Math.min(skyAt(F, landX), skyAt(E, landX + U * 0.2));

    // 0. start: the cup stands in the middle of the E, Qookie hides behind the C
    if (CUP) { t.set(cup, { opacity: 1, x: 0, y: CUP.yAt(0), rotation: 0 }, 0); }
    t.call(setBehind, [C], 0); pose("tete-reveille", 1, 0);
    S({ x: C.peak, y: hid(C), scaleX: 1, scaleY: 1 }, 0); t.set(flipEl, { rotation: 0 }, 0);
    // 1. peeks over the C, looks left, looks right, gets an idea, ducks
    Tq({ y: C.top + hh * 0.42, duration: 0.55, ease: "back.out(1.6)" }, 0.3);
    R({ rotation: -9, duration: 0.32, ease: "sine.inOut" }, 1.0);
    R({ rotation: 7, duration: 0.4, ease: "sine.inOut" }, 1.45);
    R({ rotation: 0, duration: 0.25, ease: "sine.inOut" }, 1.95);
    pose("tete-satisfait", 1, 2.25);
    t.fromTo(qk, { scaleX: 1.1, scaleY: 1.1 }, { scaleX: 1, scaleY: 1, duration: 0.3, ease: "back.out(2)", immediateRender: false }, 2.25);
    Tq({ y: C.top + hh * 0.32, duration: 0.12, ease: "power2.out" }, 2.8);
    Tq({ y: hid(C), duration: 0.16, ease: "power3.in" }, 2.92);
    // 2. springs out of the C (stretched), turns into a sitting cat on the squash of the landing
    pose("debout", 1, 3.3); S({ y: C.top + U * 1.25, scaleY: 1.18, scaleX: 0.88 }, 3.3);
    Tq({ y: C.top - U * 0.3, duration: 0.3, ease: "power2.out" }, 3.3);
    Tq({ scaleY: 1, scaleX: 1, duration: 0.3, ease: "power1.out" }, 3.3);
    t.call(setFront, null, 3.6);
    Tq({ y: yC, duration: 0.21, ease: "power2.in" }, 3.6);
    Tq({ scaleY: 1.05, scaleX: 0.96, duration: 0.21, ease: "power1.in" }, 3.6);
    land(3.81, 0.24, ["assis", 1]);
    Tq({ scaleY: 1.025, duration: 0.5, ease: "sine.inOut", yoyo: true, repeat: 1 }, 4.3);       // breathes
    // 3. crouches, turns in the crouch, leaps over the A and lands on the F, skids a little
    Tq({ scaleY: 0.78, scaleX: 1.14, duration: 0.24, ease: "power2.out" }, 5.35);
    pose("profil", -1, 5.55);
    const tLand = jump(5.62, landX - U * 0.05, yC, yF, Math.min(C.top, A.top, F.top) - U * 0.42, 0.64, -16, 13);
    land(tLand, 0.24);
    Tq({ x: landX, duration: 0.2, ease: "power2.out" }, tLand);
    // 4. looks at the cup … looks at us … (that look) … and pushes it with its chest
    R({ rotation: 3, duration: 0.3, ease: "sine.inOut" }, 6.75);
    R({ rotation: 0, duration: 0.2, ease: "sine.inOut" }, 7.1);
    turn(7.3, "face", 1);
    turn(8.05, "profil", -1);
    Tq({ x: landX - U * 0.06, scaleX: 0.95, duration: 0.24, ease: "power2.out" }, 8.35);           // leans back
    R({ rotation: -5, duration: 0.24, ease: "power2.out" }, 8.35);
    Tq({ x: pushX, scaleX: 1.08, scaleY: 0.95, duration: 0.11, ease: "power3.out" }, 8.62);       // shove
    R({ rotation: 6, duration: 0.11, ease: "power3.out" }, 8.62);
    Tq({ x: landX + U * 0.02, scaleX: 1, scaleY: 1, duration: 0.32, ease: "power2.inOut" }, 8.85);
    R({ rotation: 0, duration: 0.32, ease: "power2.inOut" }, 8.85);
    let tHit = 9.25;
    if (CUP) {   // tips, then falls faster and faster, hits, bounces twice on its corner and lies still: É
      const st = { d: 0 }, upd = () => cupAt(st.d);
      t.set(st, { d: 0 }, 0);
      t.to(st, { d: 7, duration: 0.12, ease: "power1.out", onUpdate: upd }, 8.7);
      t.to(st, { d: CUP.th, duration: 0.36, ease: "power3.in", onUpdate: upd }, 8.82);
      tHit = 9.18;
      t.to(st, { d: CUP.th - 7, duration: 0.11, ease: "power2.out", onUpdate: upd }, tHit);
      t.to(st, { d: CUP.th, duration: 0.1, ease: "power2.in", onUpdate: upd }, tHit + 0.11);
      t.to(st, { d: CUP.th - 2, duration: 0.06, ease: "power2.out", onUpdate: upd }, tHit + 0.21);
      t.to(st, { d: CUP.th, duration: 0.06, ease: "power2.in", onUpdate: upd }, tHit + 0.27);
    }
    // 5. jumps at the noise, turns to us with an innocent face (who, me?), then slips away behind the F
    Tq({ y: yF - U * 0.07, scaleY: 1.1, scaleX: 0.93, duration: 0.08, ease: "power2.out" }, tHit);
    Tq({ y: yF, duration: 0.1, ease: "power2.in" }, tHit + 0.08);
    land(tHit + 0.18, 0.12);
    turn(tHit + 0.5, "face", 1);
    const tGo = tHit + 1.35;
    Tq({ scaleY: 0.8, scaleX: 1.12, duration: 0.15, ease: "power2.out" }, tGo);
    pose("profil", 1, tGo + 0.13);
    const tGone = jump(tGo + 0.17, landX - U * 0.38, yF, F.top + U * 1.5, Math.min(F.top, E.top) - U * 0.28, 0.56, 12, -38, () => setBehind(F));
    // 6. peeks over the A, blasé, sees us, ducks
    const tA = tGone + 0.45;
    t.call(setBehind, [A], tA); pose("tete-reveille", 1, tA);
    S({ x: A.peak, y: hid(A), scaleX: 1, scaleY: 1 }, tA); t.set(flipEl, { rotation: 0 }, tA);
    Tq({ y: A.top + hh * 0.46, duration: 0.6, ease: "back.out(1.4)" }, tA + 0.05);
    pose("tete-blase", 1, tA + 1.0); R({ rotation: -7, duration: 0.45, ease: "sine.inOut" }, tA + 1.0);
    pose("tete-surpris", 1, tA + 1.9);
    Tq({ y: A.top + hh * 0.36, duration: 0.1, ease: "power2.out" }, tA + 1.9);
    t.fromTo(qk, { scaleX: 1.12, scaleY: 1.12 }, { scaleX: 1, scaleY: 1, duration: 0.25, ease: "back.out(2)", immediateRender: false }, tA + 1.9);
    R({ rotation: 0, duration: 0.1, ease: "power2.out" }, tA + 1.9);
    Tq({ y: hid(A), duration: 0.18, ease: "power3.in" }, tA + 2.2);
    // 7. a fresh cup is served: the old one fades, a new one drops from above onto the middle of the E
    const tR = tA + 2.6;
    if (CUP) {
      const y0 = CUP.yAt(0), bh = CUP.h * 0.07;
      t.to(cup, { opacity: 0, duration: 0.28, ease: "power1.in" }, tR);
      t.set(cup, { rotation: 0, x: 0, y: y0 - U * 1.3 }, tR + 0.3);
      t.to(cup, { opacity: 1, duration: 0.1, ease: "none" }, tR + 0.3);
      t.to(cup, { y: y0, duration: 0.4, ease: "power2.in" }, tR + 0.3);
      t.to(cup, { y: y0 - bh, duration: 0.09, ease: "power2.out" }, tR + 0.7);
      t.to(cup, { y: y0, duration: 0.09, ease: "power2.in" }, tR + 0.79);
      t.to(cup, { y: y0 - bh * 0.3, duration: 0.05, ease: "power2.out" }, tR + 0.88);
      t.to(cup, { y: y0, duration: 0.05, ease: "power2.in" }, tR + 0.93);
    }
    t.to({}, { duration: 0.01 }, tR + 1.6);
    return t;
  }

  function drawDebug() {
    let cv = document.getElementById("qk-debug");
    if (!cv) { cv = document.createElement("canvas"); cv.id = "qk-debug"; Object.assign(cv.style, { position: "absolute", left: 0, top: 0, zIndex: 9, pointerEvents: "none" }); stage.parentNode.appendChild(cv); }
    cv.width = M.W; cv.height = M.Hs; cv.style.left = stage.offsetLeft + "px"; cv.style.top = stage.offsetTop + "px";
    const x = cv.getContext("2d"); x.strokeStyle = "#0f0"; x.lineWidth = 1.5;
    M.L.forEach((Lt) => { x.beginPath(); Lt.sky.forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
      x.fillStyle = "#f0f"; x.fillRect(Lt.peak - 3, Lt.top - 3, 6, 6); });
  }

  /* The loop is driven by hand, never by the global clock: each frame advances it by at most 34 ms, so a stalled
     frame, a hidden tab or a heavy scroll makes Qookie wait instead of teleporting. It stops while the hero is off
     screen or the tab is hidden, and starts again from its first frame when the hero comes back. */
  let io = null, active = true, sizeKey = "";
  const key = () => word.offsetWidth + "x" + word.offsetHeight + "x" + stage.offsetWidth;
  function rebuild(at) { if (tl) tl.kill(); tl = build(); sizeKey = key(); if (tl) tl.totalTime(Math.max(0.001, at || 0)); }
  function start() {
    Promise.all([Q.ready, posesReady]).then(() => {
      rebuild(0);
      if (!tl) return;
      gsap.ticker.add((time, dt) => { if (tl && active && !document.hidden) tl.totalTime(tl.totalTime() + Math.min(dt, 34) / 1000); });
      if (window.ScrollTrigger) io = ScrollTrigger.create({ trigger: "#hero", start: "top bottom", end: "bottom top",
        onToggle: (s) => { active = s.isActive; if (active) rebuild(0); } });
      // the letters changed size (window resize, rotation): re-measure at once. A phone's address bar sliding
      // in or out does not change them, so nothing is rebuilt then.
      let raf = 0;
      const onSize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (M && key() !== sizeKey) rebuild(tl ? tl.time() : 0); }); };
      if (window.ResizeObserver) new ResizeObserver(onSize).observe(word); else addEventListener("resize", onSize);
    });
  }
  // place the cup as soon as the fonts are in, so the intro already shows it standing on the E
  Promise.resolve(Q.ready).then(() => { if (!cup || tl) return; M = measure(); CUP = layoutCup();
    if (CUP) cupAt(Q.reduce ? CUP.th : 0); });
  Q.heroLoop = () => tl;   // for checks: the loop's timeline
  window.addEventListener("qookie:start", start, { once: true });
})();
