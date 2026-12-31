{
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => x * x * (3 - 2 * x);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // every colour comes from PALETTE in content.js
  const { cream: C, dark: D, purple: P, lilac: V, green: G } = PALETTE;
  Object.entries({ page: C, deep: D, purple: P, lilac: V, olive: G }).forEach(([k, v]) => document.documentElement.style.setProperty("--" + k, v));
  const HOME = [P, V, C, G, V].map(rgb), HERO = [P, V, C, G].map(rgb), DEEP = rgb(D);
  // marbled ink on the way into each page: darkest to lightest, then the vein colour
  const POUR = {
    work: [D, P, V, C, G], play: [D, P, G, C, V],
    about: [D, P, G, V, C], project: [D, P, V, C, G]
  };

  let L = null, flood = null;
  try { // only reserve graphics memory for pictures that exist: 5 built in, plus any image files
    const files = new Set([...PROJECTS.map((p) => p.cover), ...GALLERY.map((g) => g.src)].filter((s) => typeof s === "string"));
    L = window.Liquid($("#liquid"), 5 + files.size); flood = window.Flood($("#flood")); } catch (e) { console.error(e); L = null; }
  if (L) { L.paper = rgb(V); L.deep = DEEP; L.page = rgb(C); L.pal = HOME; L.inks = [C, P, V, G].map(rgb); }
  else { document.body.classList.add("no-gl"); $("#liquid").style.display = "none"; }

  // if the graphics chip gives up, stop at once and show the plain pages instead of retrying
  $("#liquid").addEventListener("webglcontextlost", () => { L = null; flood = null; $("#flood").style.display = $("#liquid").style.display = "none"; document.body.classList.add("no-gl", "poured", "ready"); $$(".pic").forEach((d) => d._flat?.()); });

  /* ---------- pages ---------- */
  const url = (src) => typeof src === "number" ? ART[src] : src;
  const pic = (p, src, ratio) => {
    const d = el("span", "", "pic"); d.setAttribute("role", "img"); d.setAttribute("aria-label", p.title); d._p = p; d._src = src;
    if (ratio) d.style.aspectRatio = ratio;
    d._flat = () => { d.style.background = `center/cover url("${url(src)}")`; }; if (!L) d._flat();
    return d;
  };
  for (const p of PROJECTS) {
    const a = el("a"); a.href = "#" + p.slug; a.append(pic(p, p.cover), el("h2", p.title), el("p", p.teaser)); $("#grid").append(a);
  }
  GALLERY.forEach((g, i) => {
    const b = el("button"); b.type = "button"; b.setAttribute("aria-label", `View ${g.title}, ${i + 1} of ${GALLERY.length}`);
    b.append(pic(g, g.src, `${g.w}/${g.h}`)); b.onclick = () => view_(i); $("#wall").append(b);
  });

  /* ---------- gallery viewer: the piece on its own, undistorted ---------- */
  let shownArt = 0;
  const view_ = (i) => {
    shownArt = (i + GALLERY.length) % GALLERY.length; const g = GALLERY[shownArt];
    $("#v-img").src = url(g.src); $("#v-img").alt = g.title; $("#v-title").textContent = g.title;
    if (!$("#viewer").open) $("#viewer").showModal();
  };
  $("#v-prev").onclick = () => view_(shownArt - 1); $("#v-next").onclick = () => view_(shownArt + 1); $("#v-close").onclick = () => $("#viewer").close();
  $("#viewer").addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") view_(shownArt - 1); if (e.key === "ArrowRight") view_(shownArt + 1); });

  /* ---------- case studies: decrypted here, in the browser ---------- */
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), enc = new TextEncoder();
  let key = null, current = null;
  const open_ = async (slug) => {
    const it = LOCKED.items[slug];
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(it.iv), additionalData: enc.encode(slug) }, key, bytes(it.data))));
  };
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px" });
  const tell = (c) => {
    const s = $("#story"), rise = (e) => { e.classList.add("rise"); seen.observe(e); return e; };
    const facts = el("dl", "", "facts"); for (const [k, v] of c.facts) { const d = el("div"); d.append(el("dt", k), el("dd", v)); facts.append(d); }
    s.replaceChildren(rise(el("p", c.opening, "opening")), rise(facts), ...c.chapters.map((h) => {
      const sec = el("section", "", "chapter"), text = el("div", "", "text"); text.append(...h.body.map((b) => el("p", b)));
      sec.append(rise(el("h2", h.big)), rise(text));
      if (h.steps) { const ol = el("ol", "", "steps"); ol.append(...h.steps.map((x) => el("li", x))); sec.append(rise(ol)); }
      if (h.data || h.screen) {
        const f = el("figure", "", "screen" + (h.data ? "" : " empty"));
        if (h.data) { const im = el("img"); im.src = h.data; im.alt = h.screen || h.big; f.append(im); }
        f.append(el("figcaption", (h.data ? "" : "Screen to add: ") + (h.screen || ""))); sec.append(rise(f));
      }
      return sec;
    }));
    $("#lock").hidden = true;
  };
  $("#lock").addEventListener("submit", async (e) => {
    e.preventDefault(); const msg = $("#pw-msg"), p = current;
    if (!window.LOCKED?.items[p.slug]) { msg.textContent = "This case study isn't ready yet."; return; }
    if (!globalThis.crypto?.subtle) { msg.textContent = "This browser can't open it here. Try the site's https address."; return; }
    msg.textContent = "Opening…";
    try {
      const base = await crypto.subtle.importKey("raw", enc.encode($("#pw").value), "PBKDF2", false, ["deriveKey"]);
      key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(LOCKED.salt), iterations: LOCKED.iter }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      const c = await open_(p.slug); $("#pw").value = ""; msg.textContent = ""; if (current === p) tell(c);
    } catch { key = null; msg.textContent = "That password didn't work. Check it and try again."; }
  });
  const fillProject = (p) => {
    current = p; $("#p-title").textContent = p.title; $("#p-teaser").textContent = p.teaser;
    $("#story").replaceChildren(); $("#lock").hidden = false; $("#pw-msg").textContent = "";
    if (key) open_(p.slug).then((c) => current === p && tell(c)).catch(() => {});
    const next = PROJECTS[(PROJECTS.indexOf(p) + 1) % PROJECTS.length];
    $("#p-next").textContent = "Next: " + next.title; $("#p-next").href = "#" + next.slug;
  };

  let view = "", workScroll = 0, pics = [], up = 0;
  const parse = () => {
    const h = location.hash.slice(1), p = PROJECTS.find((x) => x.slug === h);
    return p ? { view: "project", p } : { view: ["about", "play"].includes(h) ? h : "work" };
  };
  const show = (r) => {
    const from = view;
    view = r.view; document.body.dataset.view = view;
    if ($("#viewer").open) $("#viewer").close();
    if (r.p) fillProject(r.p);
    for (const d of $$("[data-page]")) d.hidden = d.dataset.page !== view;
    pics = $$(`[data-page=${view}] .pic`);
    scrollTo(0, view === "work" && from === "project" ? workScroll : 0);
    for (const a of $$("header nav a")) { if (a.dataset.nav === (view === "project" ? "work" : view)) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
    aim(); wake();
    if (from) $(`[data-page=${view}] h1`).focus({ preventScroll: true });
    if (L) { up = view === "work" && scrollY > 10 ? 1 : 0; L.clear(); L.mode = view === "work" ? 0 : view === "about" ? 1 : 2; L.pour = 1; }
  };

  /* ---------- paint between pages ---------- */
  const fl = { pour: 0, lift: 0, t: 0, inks: POUR.work.map(rgb), seed: 0 };
  const tween = (ms, f) => new Promise((done) => {
    const t0 = performance.now();
    const go = (now) => { const x = clamp((now - t0) / ms); f(x); x < 1 ? requestAnimationFrame(go) : done(); };
    requestAnimationFrame(go);
  });
  const mix_ = (v) => { fl.inks = POUR[v].map(rgb); fl.seed = Math.random() * 40; fl.lift = 0; };
  let busy = false, shown = location.hash;
  const go = async () => {
    if (busy) return;
    busy = true;
    while (location.hash !== shown) {
      shown = location.hash; const r = parse();
      if (!flood || calm) {
        const m = $("main"); m.style.opacity = 0; await new Promise((k) => setTimeout(k, calm ? 250 : 0)); show(r); m.style.opacity = ""; continue;
      }
      mix_(r.view);
      await tween(1250, (x) => { fl.pour = Math.max(x, 1e-4); });
      show(r);
      await tween(1300, (x) => { fl.lift = x; });
      fl.pour = 0;
    }
    busy = false;
  };
  addEventListener("hashchange", go);
  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#"]'); if (!a) return;
    if (view === "work") {
      workScroll = scrollY;
      if (a.hash === "#work") { e.preventDefault(); scrollTo({ top: "home" in a.dataset ? 0 : $("#projects").offsetTop, behavior: calm ? "auto" : "smooth" }); }
    }
  });

  /* ---------- home: one scroll, one stop. Touch and keys use the CSS snapping ---------- */
  let stepAt = 0, wheelAt = 0, wheelWas = 0, wheelSum = 0;
  addEventListener("wheel", (e) => {
    if (view !== "work" || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now(), size = Math.abs(e.deltaY), quiet = now - wheelAt > 160;
    // a trackpad keeps coasting after the fingers leave: only a pause or a fresh, stronger push counts as a new scroll
    const fresh = quiet || size > wheelWas * 1.6 + 12; wheelAt = now; wheelWas = size;
    if (quiet) wheelSum = 0;
    if (busy || now - stepAt < 800 || (!fresh && now - stepAt < 1600)) return;
    wheelSum += e.deltaY; if (Math.abs(wheelSum) < 8) return;
    const max = document.documentElement.scrollHeight - innerHeight, y = scrollY, down = wheelSum > 0; wheelSum = 0;
    const stops = [...$$(".snap, #grid a").map((n) => Math.min(max, Math.round(n.getBoundingClientRect().top + y))), max];
    const to = down ? stops.find((n) => n > y + 4) : stops.findLast((n) => n < y - 4);
    if (to !== undefined) { stepAt = now; scrollTo({ top: to, behavior: calm ? "auto" : "smooth" }); }
  }, { passive: false });

  /* ---------- nav droplet: a spring that stretches as it travels ---------- */
  const blob = { x: 0, w: 60, vx: 0, vw: 0, tx: 0, tw: 60, set: false };
  function aim(a = $('header nav a[aria-current="page"]')) {
    if (!a) return;
    blob.tx = a.offsetLeft; blob.tw = a.offsetWidth;
    if (!blob.set || calm) { blob.x = blob.tx; blob.w = blob.tw; blob.set = true; }
    for (const n of $$("header nav a")) n.classList.toggle("on", n === a);
  }
  for (const a of $$("header nav a")) { a.addEventListener("pointerenter", () => aim(a)); a.addEventListener("focus", () => aim(a)); a.addEventListener("blur", () => aim()); }
  $("header nav").addEventListener("pointerleave", () => aim());
  const moveBlob = (dt, t) => {
    blob.vx += ((blob.tx - blob.x) * 190 - blob.vx * 17) * dt; blob.x += blob.vx * dt;
    blob.vw += ((blob.tw - blob.w) * 190 - blob.vw * 17) * dt; blob.w += blob.vw * dt;
    const s = clamp(Math.abs(blob.vx) / 1600, 0, 0.45), k = calm ? 0 : 6, r = (i) => 50 + k * Math.sin(t * 1.6 + i * 1.9), b = $("#blob").style;
    b.width = blob.w + "px"; b.transform = `translateX(${blob.x}px) scale(${1 + s},${1 - s * 0.6})`;
    b.borderRadius = `${26 + k * Math.sin(t)}px ${24 - k * Math.sin(t * 1.3)}px ${26 + k * Math.cos(t)}px ${24 + k * Math.sin(t * 0.8)}px/${r(0)}% ${r(1)}% ${r(2)}% ${r(3)}%`;
  };

  /* ---------- scroll line ---------- */
  const rail = $("#rail"), railTo = (e) => scrollTo(0, clamp(e.clientY / innerHeight) * (document.documentElement.scrollHeight - innerHeight));
  rail.addEventListener("pointerdown", (e) => { e.preventDefault(); rail.setPointerCapture(e.pointerId); rail.classList.add("on"); railTo(e); });
  rail.addEventListener("pointermove", (e) => { if (rail.classList.contains("on")) railTo(e); });
  for (const n of ["pointerup", "pointercancel"]) rail.addEventListener(n, () => rail.classList.remove("on"));

  /* ---------- the name, painted into the liquid ---------- */
  const drawName = () => {
    const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, 2), c = el("canvas"); c.width = w * k; c.height = h * k;
    const x = c.getContext("2d"); x.scale(k, k); x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
    const lines = ["Anya", "Pawar"], font = (s) => { x.font = `${s}px "Dela Gothic One", Impact, sans-serif`; }; let size = Math.min(h * 0.21, 230);
    font(size); size *= Math.min(1, (w * 0.62) / Math.max(...lines.map((l) => x.measureText(l).width))); font(size);
    x.globalCompositeOperation = "lighter"; x.textAlign = "center"; x.lineJoin = "round";
    // red: the letters, blurred so the shader can cut them out again with rounded corners. green: a wide glow the marbling bends around. blue: a thin rim
    const top = h / 2 + size * 0.36 - size * 0.475, put = (color, blur) => { x.fillStyle = x.shadowColor = color; x.shadowBlur = blur * k; lines.forEach((l, i) => x.fillText(l, w / 2, top + i * size * 0.95)); };
    put("#0f0", size * 0.22); put("#0f0", size * 0.1); put("#00f", size * 0.035);
    x.fillStyle = x.shadowColor = "#f00"; x.shadowBlur = size * 0.05 * k; x.shadowOffsetX = w * 2 * k; // only the shadow lands on the canvas
    lines.forEach((l, i) => x.fillText(l, w / 2 - w * 2, top + i * size * 0.95));
    L.setText(c); L.bake(w, h, k);
  };

  /* ---------- stirring and pouring ---------- */
  const last = new Map(); let turn = 0, held = null, ink = 0, awake = 0;
  const wake = () => { awake = performance.now(); };
  const uvOf = (x, y) => [x / innerWidth, 1 - y / innerHeight];
  const stir = (id, x, y) => {
    wake();
    const now = performance.now(), p = uvOf(x, y), l = last.get(id); last.set(id, { p, now });
    if (!L || !l || now - l.now > 200) return;
    const dt = Math.max((now - l.now) / 1000, 0.008), asp = innerWidth / innerHeight;
    let v = [((p[0] - l.p[0]) * asp) / dt, (p[1] - l.p[1]) / dt]; const sp = Math.hypot(...v); if (!sp) return;
    const lim = Math.min(1, 2.6 / sp); const home = view === "work" && up < 1; v = v.map((c) => c * lim * (home ? 0.36 : 0.5));
    if (view === "project") return;
    L.push(l.p, p, v, home ? 0.06 : 0.038); turn += sp * dt;
    if (view !== "play" && !home) L.paint(l.p, p, HOME[Math.floor(turn * 1.1) % 5], 0.011 + Math.min(sp, 2) * 0.005, clamp(sp * 0.3, 0, 0.45));
  };
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const c = (e.getCoalescedEvents?.() || []).slice(-3); for (const q of c.length ? c : [e]) stir("m", q.clientX, q.clientY);
    if (held) held.p = uvOf(e.clientX, e.clientY);
  }, { passive: true });
  const stage = $(".stage"), pour = (x, y) => { held = { p: uvOf(x, y), c: HERO[ink++ % 4], t: 0 }; wake(); };
  stage.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch" && e.button === 0) pour(e.clientX, e.clientY); });
  for (const n of ["pointerup", "pointercancel", "blur"]) addEventListener(n, (e) => { if (e.pointerType !== "touch") held = null; });
  // touch: swiping scrolls and stirs, a still press pours
  let press = 0, start = null;
  stage.addEventListener("touchstart", (e) => { const q = e.touches[0]; start = [q.clientX, q.clientY]; clearTimeout(press); press = setTimeout(() => pour(...start), 260); }, { passive: true });
  stage.addEventListener("touchmove", (e) => {
    const q = e.touches[0];
    if (held) { e.preventDefault(); held.p = uvOf(q.clientX, q.clientY); } else if (Math.hypot(q.clientX - start[0], q.clientY - start[1]) > 9) clearTimeout(press);
  }, { passive: false });
  addEventListener("touchmove", (e) => { for (const c of e.changedTouches) stir("t" + c.identifier, c.clientX, c.clientY); }, { passive: true });
  for (const n of ["touchend", "touchcancel"]) addEventListener(n, (e) => { clearTimeout(press); held = null; for (const c of e.changedTouches) last.delete("t" + c.identifier); }, { passive: true });
  stage.addEventListener("contextmenu", (e) => { if (held || press) e.preventDefault(); });

  /* ---------- pictures: which layer, where on screen ---------- */
  const layers = new Map([0, 1, 2].map((i) => [i, { i, ia: 1, on: 1 }])); let nextLayer = 5;
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const layerOf = (src) => {
    if (!layers.has(src)) {
      const l = { i: nextLayer++, ia: 1, on: 0 }; layers.set(src, l);
      if (l.i < L.maxLayers) load(src).then((im) => { L.setLayer(l.i, im); l.ia = im.width / im.height; l.on = 1; wake(); }).catch(() => console.warn("Could not load", src));
    }
    return layers.get(src);
  };
  const spot = (r) => [(r.left + r.width / 2 - innerWidth / 2) / innerHeight, 0.5 - (r.top + r.height / 2) / innerHeight, r.width / 2 / innerHeight, r.height / 2 / innerHeight];
  const cards = () => {
    const H = innerHeight, out = [];
    for (const d of pics) {
      const r = d.getBoundingClientRect(); if (r.bottom < -80 || r.top > H + 400) continue;
      const l = layerOf(d._src); if (!l.on || r.top > H + 80) continue;
      // each picture swells up out of the ink the first time it is seen
      if (r.top < H * 0.92 && (d._in || 0) < 1) { d._in = Math.min(1, (d._in || 0) + (calm ? 1 : 0.022)); wake(); }
      const g = 1 - (1 - (d._in || 0)) ** 3; if (g <= 0) continue;
      const [x, y, w, h] = spot(r), k = d._p.inks?.map(rgb) || [DEEP, DEEP, DEEP];
      out.push({ rect: [x, y, w * g, h * g], info: [l.i, l.ia, Math.min(w, h) * g * (1 - g) + 22 / H, d._p.inks ? 1 : 0], a: k[0], b: k[1], c: k[2] });
    }
    return out;
  };

  /* ---------- main loop ---------- */
  let prev = performance.now(), lastY = 0, times = [], ready = false, odd = 0, loading = false, capped = false, born = 0, before = 0, cut = 0;
  const fit = () => { L.budget = view === "work" && up < 1 ? 3.8e6 : 1.35e6; if (L.budget < 2e6 && L.scale < 0.72) L.quality(0.72); L.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); };
  const size = () => { if (L) { fit(); drawName(); } blob.set = false; aim(); wake(); };
  const loop = (now) => {
    requestAnimationFrame(loop);
    const raw = (now - prev) / 1000, t = now / 1000; let dt = clamp(raw, 0.001, 0.033); prev = now;
    moveBlob(dt, t); fl.t = t; flood?.draw(fl);
    const y = scrollY, dy = y - lastY; lastY = y; if (dy) wake();
    const max = document.documentElement.scrollHeight - innerHeight;
    rail.classList.toggle("none", max < 40); rail.firstElementChild.style.transform = `scaleY(${max > 0 ? clamp(y / max) : 0})`;
    const span = $(".hero").offsetHeight - innerHeight, p = view === "work" && span > 0 ? clamp(y / span) : 1, home = view === "work" && (p < 1 || up < 1);
    if (L) { const o = clamp((up - 0.58) / 0.24); $("#line").style.opacity = o; $("#line").style.transform = `translateY(${(1 - ease(o)) * 20}px)`; }
    if (!L || !ready || document.hidden) return;

    // rest when nobody is touching anything: half speed where paint drifts, a full stop elsewhere (home keeps drifting while it is on screen)
    const idle = now - awake;
    if (idle > 2500 && cut) { L.quality(Math.min(1, L.scale + cut)); fit(); cut = 0; times.length = 0; } // never rest halfway through a softness test
    if (idle > 2500 && !held) { if (!((home && p < 0.85) || view === "about") || calm) { if (idle > 4500) return; } else { if (idle > 20000 && !home) return; odd ^= 1; if (odd) return; dt = Math.min(dt * 2, 0.033); } }
    // if the machine struggles, soften slightly rather than drop frames. If softening does not help (some screens and
    // battery modes simply run at 30 frames a second) go back to sharp and leave it there
    else if (!capped && (born ||= now) && now - born > 700) {
      // the middle of the last frames, so a hiccup while pictures load does not count
      times.push(raw); if (times.length > 45) times.shift();
      if (times.length >= 30 && (cut || times.slice().sort((a, b) => a - b)[times.length >> 1] > 0.024)) {
        const slow = times.slice().sort((a, b) => a - b)[times.length >> 1];
        if (cut && slow > before * 0.9) { capped = true; L.quality(Math.min(1, L.scale + cut)); fit(); }
        else if (slow > 0.024 && L.scale > (home ? 0.6 : 0.8)) { before = slow; cut = L.scale > 0.95 ? 0.25 : 0.1; L.quality(L.scale - cut); fit(); }
        else cut = 0;
        times.length = 0;
      }
    }

    // the paint follows the scroll with a little weight, and flows back into the name on the way up
    const want = view === "work" ? clamp(p / 0.82) : 0; let go_ = (want - up) * (calm ? 1 : 1 - Math.exp(-dt * (want < up ? 6 : 4)));
    if (!calm && y < span + innerHeight * 0.25) go_ = clamp(go_, -1.2 * dt, 0.75 * dt);
    up += go_;
    if (Math.abs(want - up) < 0.0015) up = want; else wake(); L.lift = up; if ((up < 1 && view === "work") !== L.budget > 2e6) fit();
    // on the home page the paint is thick: it stops soon after the hand does, then eases back into the name
    L.ambient = calm || view === "about" ? 0 : home ? 0.04 : 0.008; L.drag = !home ? 1.1 : loading ? 0.9 : 6;
    L.relax = home && p < 0.9 ? (loading ? 0.15 + 7 * ease(L.form) : 2.8) : view === "about" ? 0.75 : 1.6;
    L.dyeFade = !home ? 0.9 : loading ? (L.pour > 0.7 ? 4.5 : 0.05) : up > 0 ? 3 : 0.9;
    if (held) { held.t += dt; L.drop(held.p, (0.0035 + 0.011 * Math.min(1, held.t)) * dt, held.c); if (Math.random() < 0.25) { const a = Math.random() * 6.3; L.push(held.p, [held.p[0] + Math.cos(a) * 0.02, held.p[1] + Math.sin(a) * 0.03], [Math.cos(a) * 0.22, Math.sin(a) * 0.22], 0.03); } wake(); }
    L.me = view === "about" ? spot($("#me").getBoundingClientRect()) : [0, 0, 0, 0];
    L.flow = calm ? 0 : t; L.cards = cards(); L.frame(t, dt);
  };
  addEventListener("resize", size); document.addEventListener("visibilitychange", wake);

  /* ---------- first load: paint pours in, mixes, and settles into the name ---------- */
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const boot = async () => {
    const r = parse(), home = r.view === "work", intro = L && flood && !calm; busy = true; shown = location.hash;
    const late = pause(4000), fonts = Promise.allSettled(['40px "Dela Gothic One"', '500 17px "Instrument Sans"'].map((f) => Promise.race([document.fonts.load(f, "Anya"), late])));
    const images = L ? [...ART.map((src, i) => [src, i]), [PORTRAIT.src, 3], [PORTRAIT.hold, 4]].map(([src, i]) => load(src).then((im) => [im, i])) : [];
    const upload = async (gap) => { for (const j of images) { try { const [im, i] = await j; if (!L) return; L.setLayer(i, im); if (i < 3) flood?.setArt(i, im); } catch (e) { console.warn("Could not load a picture", e); } if (gap) await pause(gap); } wake(); };
    const done = () => document.body.classList.add("poured", "ready");
    size(); requestAnimationFrame(loop);
    fonts.then(size); // the letters are repainted in the right typeface while the pour still hides them
    if (!home || !intro) { await Promise.all([fonts, upload(0)]); size(); }
    show(r);
    if (!intro) { ready = true; done(); }
    else if (home) {
      L.pour = 1e-4; L.form = 0; loading = true; ready = true; document.body.classList.add("poured");
      // each stream enters from off screen and swoops: start, bend, end, colour, when, how long, how thick
      const streams = [
        [[-0.12, 1.02], [0.75, 1.0], [0.3, 0.34], 1, 0, 0.3, 0.085], [[1.12, 0.1], [0.55, -0.05], [0.7, 0.72], 0, 0.07, 0.3, 0.095],
        [[0.2, -0.15], [-0.08, 0.6], [0.48, 0.62], 3, 0.16, 0.27, 0.075], [[0.85, 1.15], [1.08, 0.4], [0.5, 0.25], 2, 0.22, 0.28, 0.085],
        [[-0.12, 0.3], [0.5, 0.05], [0.95, 0.5], 4, 0.3, 0.27, 0.08], [[0.4, 1.15], [0.1, 0.75], [0.12, 0.12], 0, 0.36, 0.26, 0.1], [[1.12, 0.85], [0.6, 0.98], [0.2, 0.7], 1, 0.4, 0.26, 0.1]];
      const heads = [];
      await tween(3000, (x) => {
        if (!L) return;
        L.pour = clamp(x / 0.78, 1e-4); L.form = ease(clamp((x - 0.6) / 0.36)); wake();
        streams.forEach(([a, b, c, ink, at, span, r], i) => {
          const u = (x - at) / span; if (u <= 0 || u >= 1) return;
          const e = 1 - (1 - u) ** 1.6, q = [0, 1].map((k) => (1 - e) ** 2 * a[k] + 2 * e * (1 - e) * b[k] + e * e * c[k]), was = heads[i] || q; heads[i] = q;
          const asp = innerWidth / innerHeight, v = [(q[0] - was[0]) * asp, q[1] - was[1]].map((k) => clamp(k * 14, -0.5, 0.5));
          L.paint(was, q, HERO[ink % 4], r * Math.min(1, (1 - u) * 5) * Math.min(1, asp), 0.9); L.push(was, q, v, r);
        });
        if (x > 0.84) document.body.classList.add("ready");
      });
      loading = false; if (L) L.pour = L.form = 1; done(); await upload(90);
    } else {
      mix_(r.view); await tween(1700, (x) => { fl.pour = Math.max(x, 1e-4); });
      ready = true; done(); await tween(1300, (x) => { fl.lift = x; }); fl.pour = 0;
    }
    busy = false; if (location.hash !== shown) go();
  };
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  boot();
}
