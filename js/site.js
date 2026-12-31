{
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => x * x * (3 - 2 * x);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // every colour comes from PALETTE in content.js
  const { cream: C, dark: D, purple: P, lilac: V, green: G } = PALETTE;
  Object.entries({ page: C, deep: D, purple: P, lilac: V, olive: G }).forEach(([k, v]) => document.documentElement.style.setProperty("--" + k, v));
  // the cursor: a drop of paint whose rounded tip points. Links turn it light, drawn smaller because its dark outline shows and the cream one does not
  const drop = (fill, line, size, turn = -Math.PI / 4, tipX = 3, tipY = 3) => {
    const at = (k) => { const c = el("canvas"), x = c.getContext("2d"); c.width = c.height = 32 * k; x.scale(k, k); x.translate(tipX, tipY); x.rotate(turn); x.scale(size, size);
      const lean = Math.asin((6.8 - 1.7) / (16 - 1.5)); x.beginPath(); x.arc(0, 1.5, 1.7, Math.PI + lean, -lean); x.arc(0, 16, 6.8, -lean, Math.PI + lean); x.closePath();
      x.lineJoin = "round"; x.lineWidth = 3.4; x.strokeStyle = line; x.stroke(); x.fillStyle = fill; x.fill(); return `url("${c.toDataURL()}") ${k}x`; };
    return `image-set(${at(1)}, ${at(2)}) ${tipX} ${tipY}`;
  };
  document.documentElement.style.setProperty("--drop", drop(D, C, 1.1) + ", auto"); document.documentElement.style.setProperty("--drop-on", drop(P, D, 0.925) + ", pointer");
  // in the slideshow the drop lies on its side and points the way a click will go
  document.documentElement.style.setProperty("--drop-left", drop(P, D, 1, -Math.PI / 2, 3, 16) + ", w-resize"); document.documentElement.style.setProperty("--drop-right", drop(P, D, 1, Math.PI / 2, 29, 16) + ", e-resize");
  const HOME = [P, V, C, G, V].map(rgb), HERO = [P, V, C, G].map(rgb), TRAIL = [P, V, C, V].map(rgb), DEEP = rgb(D);
  let L = null;
  try { // only recoloured covers are drawn by the graphics chip: 3 pictures built in, plus any image files among those
    const files = new Set(PROJECTS.filter((p) => p.inks).map((p) => p.cover).filter((s) => typeof s === "string"));
    L = window.Liquid($("#liquid"), 3 + files.size); } catch (e) { console.error(e); L = null; }
  if (L) { L.paper = rgb(V); L.deep = DEEP; L.page = rgb(C); L.pal = HOME; L.inks = [C, P, V, G].map(rgb); }
  else { document.body.classList.add("no-gl"); $("#liquid").style.display = "none"; }

  // if the graphics chip gives up, stop at once and show the plain pages instead of retrying
  $("#liquid").addEventListener("webglcontextlost", () => { L = null; $("#liquid").style.display = "none"; document.body.classList.add("no-gl", "poured", "ready"); $$(".pic").forEach((d) => d._flat?.()); });

  /* ---------- pages ---------- */
  const url = (src) => typeof src === "number" ? ART[src] : src;
  const pic = (p, src, ratio) => {
    const d = el("span", "", "pic"); d.setAttribute("role", "img"); d.setAttribute("aria-label", p.title); d._p = p; d._src = src;
    if (ratio) d.style.aspectRatio = ratio;
    d._flat = () => { d.style.background = `center/cover url("${url(src)}")`; }; if (!L || !p.inks) d._flat();
    return d;
  };
  for (const p of PROJECTS) {
    const a = el("a"); a.href = "#" + p.slug; a.append(pic(p, p.cover), el("h2", p.title), el("p", p.teaser)); $("#grid").append(a);
  }
  // each piece takes as many thin rows as it is tall, so pieces of any shape pack closely
  const fitted = new ResizeObserver((es) => { const gap = parseFloat(getComputedStyle($("#wall")).columnGap) || 0; for (const { target: b } of es) if (b.offsetHeight) b.style.gridRowEnd = `span ${Math.ceil(b.offsetHeight + gap)}`; });
  // moving pieces loop silently, and only while they are on screen. With reduced motion they stay still here and get play controls in the slideshow
  const playing = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => { if (isIntersecting) v.play().catch(() => {}); else v.pause(); }));
  GALLERY.forEach((g, i) => {
    const b = el("button"), im = el(g.video ? "video" : "img"); b.type = "button"; b.setAttribute("aria-label", `View ${g.title || g.alt}, ${i + 1} of ${GALLERY.length}`);
    im.width = g.w; im.height = g.h;
    if (g.video) { im.muted = im.loop = im.playsInline = true; im.preload = "none"; im.poster = g.src; im.src = g.video; im.tabIndex = -1; im.setAttribute("aria-hidden", "true"); if (!calm) playing.observe(im); }
    else { im.loading = "lazy"; im.decoding = "async"; im.alt = ""; im.src = url(g.src); }
    b.append(im); if (g.title && !g.set) b.append(el("span", g.title)); if (g.wide) b.classList.add("wide"); b.onclick = () => view_(i);
    if (!g.set) { $("#wall").append(b); fitted.observe(b); return; }
    if (GALLERY[i - 1]?.set !== g.set) { const box = el("div", "", "set"); box.append(el("div")); if (g.title) box.append(el("span", g.title)); $("#wall").append(box); fitted.observe(box); }
    $("#wall").lastElementChild.firstElementChild.append(b);
  });

  /* ---------- gallery viewer: the piece on its own, undistorted ---------- */
  let shownArt = 0;
  const view_ = (i) => {
    shownArt = (i + GALLERY.length) % GALLERY.length; const g = GALLERY[shownArt];
    const im = $("#v-img"), v = $("#v-vid"); im.hidden = !!g.video; v.hidden = !g.video; v.pause();
    if (g.video) { v.width = g.w; v.height = g.h; v.poster = g.src; v.src = g.video; v.setAttribute("aria-label", g.alt || g.title); v.muted = true; v.controls = calm; if (!calm) v.play().catch(() => {}); }
    else { im.src = url(g.src); im.alt = g.alt || g.title; }
    $("#v-title").textContent = g.title; $("#v-count").textContent = `${shownArt + 1} / ${GALLERY.length}`;
    for (const d of [1, -1]) new Image().src = url(GALLERY[(shownArt + d + GALLERY.length) % GALLERY.length].src); // have the neighbours ready
    if (!$("#viewer").open) { $("#viewer").showModal(); $("#v-next").focus({ focusVisible: false }); }
  };
  $("#v-prev").onclick = () => view_(shownArt - 1); $("#v-next").onclick = () => view_(shownArt + 1); $("#v-close").onclick = $("#to-wall").onclick = () => $("#viewer").close(); $("#to-show").onclick = () => view_(shownArt);
  // the left half of the slideshow goes back and the right half goes on. The top bar, the title, the buttons and a video's own controls keep their usual clicks
  const sideOf = (e) => e.target.closest("button, .views, p, video[controls]") || e.clientY < 86 ? 0 : e.clientX < innerWidth / 2 ? -1 : 1;
  $("#viewer").addEventListener("pointermove", (e) => { $("#viewer").dataset.side = sideOf(e); });
  $("#viewer").addEventListener("click", (e) => { const d = sideOf(e); if (d) view_(shownArt + d); });
  $("#viewer").addEventListener("close", () => $("#v-vid").pause());
  $("#viewer").addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") view_(shownArt - 1); if (e.key === "ArrowRight") view_(shownArt + 1); });

  /* ---------- case studies: decrypted here, in the browser ---------- */
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), enc = new TextEncoder();
  let key = null, current = null;
  const open_ = async (slug) => {
    const it = LOCKED.items[slug];
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(it.iv), additionalData: enc.encode(slug) }, key, bytes(it.data))));
  };
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const im = e.target.querySelector("img"), show = () => e.target.classList.add("in"); seen.unobserve(e.target); im ? im.decode().then(show, show) : show(); } }), { rootMargin: "0px 0px -12% 0px" });
  for (const b of $$("#wall button")) { b.classList.add("rise"); seen.observe(b); } // Play: each piece drifts up once, as it scrolls into view and its picture is ready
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
  $("#pw-form").addEventListener("submit", async (e) => {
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
  /* ---------- email: the footer link, and asking for the password ---------- */
  for (const a of $$("[data-email]")) a.href = "mailto:" + EMAIL;
  const askForm = $("#ask-form"), askMsg = $("#ask-msg"), askSend = $("#ask-send");
  const askOpen = (on) => { askForm.hidden = !on; $("#ask").setAttribute("aria-expanded", on); };
  $("#ask").onclick = () => { askMsg.textContent = ""; askOpen(askForm.hidden); if (!askForm.hidden) $("#from").focus(); };
  askForm.addEventListener("submit", async (e) => {
    e.preventDefault(); if (askSend.disabled) return;
    const p = current, data = new FormData(askForm), from = data.get("email"), note = data.get("message").trim();
    data.set("message", note); data.set("case study", p.title); data.set("_subject", "Case study access: " + p.title);
    if (!note) { askMsg.textContent = "Please add a note first."; $("#note").focus(); return; } // only spaces
    askSend.disabled = true; askMsg.textContent = "Sending…";
    let ok = false;
    try { ok = (await fetch(ACCESS_FORM, { method: "POST", body: data, headers: { Accept: "application/json" }, signal: AbortSignal.timeout?.(20000) })).ok; } catch {}
    askSend.disabled = false; if (current !== p) return;
    if (ok) { askForm.reset(); askOpen(false); askMsg.textContent = `Thank you for reaching out! I will get back to you at ${from}.`; return; }
    // the note stays in the box, and goes along in the email instead
    const a = el("a", "email me instead"), text = `Hi Anya,\r\n\r\nI'd like to request access to your case study "${p.title}".\r\n\r\n${note.replace(/\r?\n/g, "\r\n")}`;
    a.href = `mailto:${EMAIL}?subject=${encodeURIComponent("Case study access: " + p.title)}&body=${encodeURIComponent(text)}`;
    askMsg.replaceChildren("Your request didn't send. Try again, or ", a, ".");
  });
  const fillProject = (p) => {
    current = p; askForm.reset(); askOpen(false); askMsg.textContent = ""; $("#p-title").textContent = p.title; $("#p-teaser").textContent = p.teaser;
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
    halt(); view = r.view; document.body.dataset.view = view;
    if ($("#viewer").open) $("#viewer").close();
    if (r.p) fillProject(r.p);
    for (const d of $$("[data-page]")) d.hidden = d.dataset.page !== view;
    pics = $$(`[data-page=${view}] .pic`).filter((d) => d._p.inks);
    scrollTo(0, view !== "work" ? 0 : toWork ? $("#projects").offsetTop : from === "project" ? workScroll : 0); toWork = false;
    for (const a of $$("header nav a")) { if (a.dataset.nav === (view === "project" ? "work" : view)) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
    loosen(); aim(); wake();
    if (from) $(`[data-page=${view}] h1`).focus({ preventScroll: true });
    if (L) { up = view === "work" && scrollY > 10 ? 1 : 0; L.clear(); L.mode = view === "work" ? 0 : 1; L.pour = 1; }
  };

  /* ---------- between pages: a quick, plain fade ---------- */
  const tween = (ms, f) => new Promise((done) => {
    const t0 = performance.now();
    const go = (now) => { const x = clamp((now - t0) / ms); f(x); x < 1 ? requestAnimationFrame(go) : done(); };
    requestAnimationFrame(go);
  });
  const fade = (from, to, ms) => tween(ms, (x) => { const o = from + (to - from) * ease(x); for (const n of [$("main"), $("#liquid")]) { n.style.transition = "none"; n.style.opacity = o === 1 ? "" : o; } });
  let busy = false, shown = location.hash, toWork = false;
  const go = async () => {
    if (busy) return;
    busy = true;
    while (location.hash !== shown) {
      shown = location.hash; const r = parse();
      await fade(1, 0, 180); show(r); await fade(0, 1, 320);
    }
    busy = false;
  };
  addEventListener("hashchange", go);
  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    // the icon starts the whole site again, opening animation included
    if ("home" in a.dataset) { e.preventDefault(); history.replaceState(null, "", location.href.split("#")[0]); location.reload(); return; }
    toWork = a.hash === "#work"; // Work goes straight to the first case study
    if (view === "work") {
      workScroll = scrollY;
      if (toWork) { e.preventDefault(); toWork = false; scrollTo({ top: $("#projects").offsetTop, behavior: calm ? "auto" : "smooth" }); }
    }
  });

  /* ---------- home: the hero follows the fingers, and holds still when they do. After it, one scroll, one stop,
     until the last project: from there to the footer it scrolls freely again.
     Touch and keys use the CSS snapping, which is switched off inside the hero ---------- */
  const SNAP = 380; // how long a snap takes, in thousandths of a second
  const LINGER = 70; // how far to scroll, in pixels, before the "I'm an artist" line gives way to the work
  let stepAt = 0, wait = 0, landed = 0, wheelAt = 0, wheelSum = 0, low = 0, first = 0, pace = 0, glide = 0, goal = null;
  let swiped = -1e9; addEventListener("touchmove", () => { swiped = performance.now(); }, { passive: true });
  addEventListener("keydown", (e) => { if ([" ", "PageDown", "ArrowDown", "End"].includes(e.key)) swiped = performance.now(); });
  // where the page moves freely: the hero, and everything from the last project down
  const ends = () => { const max = document.documentElement.scrollHeight - innerHeight; return { span: $(".hero").offsetHeight - innerHeight, last: Math.min(max, Math.round($("#grid a:last-child").getBoundingClientRect().top + scrollY)), max }; };
  let inHero = true;
  const halt = () => { glide++; goal = null; };
  const glideTo = (top, ms) => {
    const id = ++glide, y0 = scrollY, t0 = performance.now(); goal = top; document.documentElement.classList.add("free");
    const go = (now) => {
      if (id !== glide) return;
      const x = calm ? 1 : clamp((now - t0) / ms); scrollTo({ top: y0 + (top - y0) * (1 - (1 - x) ** 3), behavior: "instant" });
      if (x < 1) requestAnimationFrame(go); else { goal = null; loosen(); }
    };
    requestAnimationFrame(go);
  };
  for (const n of ["touchstart", "pointerdown", "keydown"]) addEventListener(n, () => { if (goal !== null) { halt(); loosen(); } }, { passive: true });
  const loosen = () => {
    if (view !== "work" || goal !== null) return;
    const { span, last } = ends(), was = inHero; inHero = !!L && scrollY < span - 1;
    document.documentElement.classList.toggle("free", inHero || scrollY >= last - 1);
    // a flick or a page key out of the hero stops at the line instead of flying past it. Hiding the overflow for a moment is what ends the glide
    if (was && !inHero && scrollY > span && performance.now() - swiped < 2000) {
      document.documentElement.style.overflow = "hidden"; scrollTo({ top: span, behavior: "instant" });
      setTimeout(() => { document.documentElement.style.overflow = ""; scrollTo({ top: span, behavior: "instant" }); }, 120);
    }
  };
  addEventListener("scroll", loosen, { passive: true });
  addEventListener("wheel", (e) => {
    if (view !== "work" || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = e.timeStamp, dir = Math.sign(e.deltaY), size = Math.abs(e.deltaY), gap = now - wheelAt;
    // speed rather than size, because a busy browser hands over several small moves as one big one
    const speed = (size * 16) / Math.max(gap, 8); pace = gap > 200 ? speed : pace + (speed - pace) * 0.3; wheelAt = now; if (gap > 200) wheelSum = 0;
    if (busy || !dir) return;
    const { span, last, max } = ends(), at = goal ?? scrollY, dn = dir > 0, line = dn && Math.abs(at - span) <= 1; // the line holds on longer than the other stops
    // after landing on a stop, a trackpad keeps coasting, and coasting only ever slows down. A pause, a turn, a push that
    // picks up, or one that simply keeps going is the hand asking for more
    if (landed) {
      const t = now - stepAt;
      if (t < wait && dir === landed) { low = pace; first = Math.max(first, pace); return; }
      if (t < wait && goal !== null) return;
      const push = gap > 200 || dir !== landed || pace > low * 1.5 + (line ? 6 : 2) || (t > (line ? 1000 : 550) && pace > first * 0.6); low = Math.min(low, pace);
      if (!push) return; landed = 0;
    }
    const hold = (ms) => { stepAt = now; wait = ms; landed = dir; low = first = pace; wheelSum = 0; };
    const foot = dn ? at >= last - 1 : at > last + 1;
    if (foot || (L && (dn ? at < span - 1 : at > 0 && at <= span + 1))) { // free part
      const edge = foot ? last : span, to = clamp(at + e.deltaY * [1, 16, innerHeight][e.deltaMode], foot ? last : 0, foot ? max : span);
      if (foot && gap > 60 && size > 50) glideTo(to, 200); // one notch of a mouse wheel
      else { halt(); if (foot || to < span - 1) document.documentElement.classList.add("free"); scrollTo({ top: to, behavior: "instant" }); }
      if (to === edge) hold(foot ? 250 : 500);
      return;
    }
    wheelSum += e.deltaY; if (Math.abs(wheelSum) < (line ? LINGER : 6)) return;
    const y = scrollY, stops = $$(".snap, #grid a").map((n) => Math.min(max, Math.round(n.getBoundingClientRect().top + y)));
    const to = dn ? stops.find((n) => n > y + 4) : stops.findLast((n) => n < y - 4);
    if (to !== undefined) { hold(SNAP); glideTo(to, SNAP); }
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
    blob.vx += ((blob.tx - blob.x) * 190 - blob.vx * 19) * dt; blob.x += blob.vx * dt;
    blob.vw += ((blob.tw - blob.w) * 190 - blob.vw * 19) * dt; blob.w += blob.vw * dt;
    const s = clamp(Math.abs(blob.vx) / 2200, 0, 0.3), k = calm ? 0 : 4.5, r = (i) => 50 + k * Math.sin(t * 1.6 + i * 1.9), b = $("#blob").style;
    b.width = blob.w + "px"; b.transform = `translateX(${blob.x}px) scale(${1 + s},${1 - s * 0.6})`;
    b.borderRadius = `${26 + k * Math.sin(t)}px ${24 - k * Math.sin(t * 1.3)}px ${26 + k * Math.cos(t)}px ${24 + k * Math.sin(t * 0.8)}px/${r(0)}% ${r(1)}% ${r(2)}% ${r(3)}%`;
  };

  /* ---------- logo: under the pointer the A melts into its circle, its ink folding into bold marbling for as long as you stay. Then it gathers itself again ---------- */
  const wet = { on: false, amt: 0, melt: 0, t: 0, ink: null }, mark = $(".logo"), markImg = $(".logo img"), SIDE = 116;
  const BOLD = 1.5;  // the width of the swirls: larger is bolder
  const VEIN = 0.24; // how much dark ink there is
  const SPEED = 0.9; // how fast the paint keeps moving
  mark.addEventListener("pointerenter", (e) => { if (e.pointerType === "touch" || calm || !markImg.naturalWidth) return; wet.ink ??= soak(); wet.on = true; });
  mark.addEventListener("pointerleave", () => { wet.on = false; });
  // done once, on the first hover: the A, and how far every spot lies from it
  const soak = () => {
    const c = el("canvas"), x = c.getContext("2d", { willReadFrequently: true }), n = SIDE, k = n / mark.offsetWidth, w = markImg.offsetWidth * k, h = markImg.offsetHeight * k;
    c.width = c.height = n; x.drawImage(markImg, (n - w) / 2, (n - h) / 2, w, h);
    const px = x.getImageData(0, 0, n, n).data, a = new Float32Array(n * n), far = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) { a[i] = px[i * 4 + 3] / 255; far[i] = a[i] > 0.5 ? 0 : 999; }
    const near = (i, X, Y, s) => { for (const [dx, dy, d] of [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414]]) { const q = X + dx * s, r = Y + dy * s; if (q >= 0 && r >= 0 && q < n && r < n) far[i] = Math.min(far[i], far[r * n + q] + d); } };
    for (let i = 0; i < n * n; i++) near(i, i % n, i / n | 0, 1);
    for (let i = n * n - 1; i >= 0; i--) near(i, i % n, i / n | 0, -1);
    mark.append(c); return { x, a, far, out: x.createImageData(n, n), row: new Float32Array(n), rowF: new Float32Array(n) };
  };
  // the marbling, colour by colour, with cream between them as on the hero
  const [mC, mP, mV, mG, mD] = [C, P, V, G, D].map((c) => rgb(c).map((v) => v * 255));
  const BANDS = [[-0.55, mC], [-0.3, mV], [0.28, mC], [0.42, mG], [0.74, mC]];
  const moveLogo = (dt) => {
    if (!wet.ink || (!wet.on && !wet.amt)) return;
    wet.amt += ((wet.on ? 1 : 0) - wet.amt) * (1 - Math.exp(-dt * (wet.on ? 3.2 : 4)));
    wet.melt += ((wet.on ? 1 : 0) - wet.melt) * (1 - Math.exp(-dt * (wet.on ? 1.8 : 5)));
    if (!wet.on && wet.amt < 0.01) { wet.amt = wet.melt = 0; mark.classList.remove("wet"); return; }
    mark.classList.add("wet"); wet.t += dt * SPEED;
    const { x, a, far, out, row, rowF } = wet.ink, n = SIDE, o = out.data, t = wet.t, m = wet.melt, front = wet.amt * 1.2 - 0.06;
    const read = (f, X, Y) => { X = clamp(X, 0, n - 1.01); Y = clamp(Y, 0, n - 1.01); const i = X | 0, j = Y | 0, u = X - i, v = Y - j, q = j * n + i; return (f[q] * (1 - u) + f[q + 1] * u) * (1 - v) + (f[q + n] * (1 - u) + f[q + n + 1] * u) * v; };
    for (let j = 0, i = 0; j < n; j++) for (let k = 0, last = 0, lastF = 0; k < n; k++, i += 4) {
      const u = (k + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1;
      if (u * u + v * v > 1.1) continue;
      // each fold bends what the one before it bent; ink and colour travel together
      let X = u, Y = v;
      X += m * 0.34 * Math.sin(Y * 2.3 + t * 0.9); Y += m * 0.34 * Math.cos(X * 2.1 - t * 0.7);
      X += m * 0.2 * Math.sin(Y * 4.1 - t * 1.1 + 2); Y += m * 0.2 * Math.cos(X * 3.7 + t * 0.8 + 1);
      X += m * 0.09 * Math.sin(Y * 7.3 + t * 1.3 + 4); Y += m * 0.09 * Math.cos(X * 6.7 - t + 3);
      const ax = (X + 1) * n / 2 - 0.5, ay = (Y + 1) * n / 2 - 0.5, d = read(far, ax, ay);
      // the ink: first the A, then, as it melts, dark veins that swell and taper through the marbling
      const letter = d < 1 ? read(a, ax, ay) * 2 - 1 : Math.max(-d / 6, -2), vein = VEIN + 0.2 * Math.sin(X * 2.6 - Y * 1.9 + t * 0.4) - Math.abs(Math.sin((Y * 3.6 - X * 2.4) / BOLD + 0.9 * Math.sin(X * 2.8 / BOLD - t * 0.3) + 0.6));
      const F = letter + (vein * 3 - letter) * m, wF = 2 + (clamp(Math.max(Math.abs(F - lastF), Math.abs(F - rowF[k])), 0.08, 2) - 2) * Math.min(1, m * 8), ink = clamp(F / wF + 0.5); lastF = rowF[k] = F;
      const g = Math.sin((X * 4.6 + Y * 3.1) / BOLD + 1.2 * Math.sin((Y * 3.4 - X * 1.7) / BOLD + t * 0.35) + t * 0.25), w = clamp(Math.max(Math.abs(g - last), Math.abs(g - row[k])), 0.02, 0.3); last = row[k] = g;
      const on = clamp((front - d / 45) / 0.05), rim = (1 - clamp((d - 2.2) / 1.2)) * (1 - m);
      for (let z = 0; z < 3; z++) {
        let c = mP[z]; for (const [edge, next] of BANDS) c += (next[z] - c) * clamp((g - edge) / w + 0.5);
        c += (mC[z] - c) * rim; c = mC[z] + (c - mC[z]) * on; o[i + z] = c + (mD[z] - c) * ink;
      }
      o[i + 3] = 255;
    }
    x.putImageData(out, 0, 0);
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
  // away from the hero the cursor leaves paint only on the intro line and About, never over the case studies. TRAIL has no green
  const inky = () => view === "about" || (view === "work" && scrollY < $("#projects").offsetTop - innerHeight * 0.6);
  // the footer takes paint on every page
  const footer = $("footer"), footTop = () => footer.getBoundingClientRect().top;
  const FLUID = 0.34; // how far the cursor's paint runs and curls on those two pages: 0.5 is very fluid, 0.2 holds the line you drew
  const stir = (id, x, y) => {
    wake();
    const now = performance.now(), p = uvOf(x, y), l = last.get(id); last.set(id, { p, now });
    if (!L || !l || now - l.now > 200) return;
    const dt = Math.max((now - l.now) / 1000, 0.008), asp = innerWidth / innerHeight;
    let v = [((p[0] - l.p[0]) * asp) / dt, (p[1] - l.p[1]) / dt]; const sp = Math.hypot(...v); if (!sp) return;
    const lim = Math.min(1, 2.6 / sp); const home = view === "work" && up < 1; v = v.map((c) => c * lim * (home ? 0.36 : FLUID));
    if (!home && !inky() && y < footTop()) return;
    L.push(l.p, p, v, home ? 0.06 : 0.038); turn += sp * dt;
    if (!home) L.paint(l.p, p, TRAIL[Math.floor(turn * 1.1) % 4], 0.011 + Math.min(sp, 2) * 0.005, clamp(sp * 0.3, 0, 0.45));
  };
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const c = (e.getCoalescedEvents?.() || []).slice(-3); for (const q of c.length ? c : [e]) stir("m", q.clientX, q.clientY);
    if (held) held.p = uvOf(e.clientX, e.clientY);
  }, { passive: true });
  const stage = $(".stage"), pour = (x, y) => {
    const foot = y >= footTop(); if (!foot && !inky()) return;
    // cream would not show on the cream footer, so it pours only the two purples there
    held = { p: uvOf(x, y), c: foot ? [P, V].map(rgb)[ink++ % 2] : (up > 0.5 ? TRAIL : HERO)[ink++ % 4], t: 0 }; wake();
  };
  const onLink = (e) => e.target.closest("a[href]"); // links keep their usual press
  for (const n of [stage, footer]) n.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch" && e.button === 0 && !onLink(e)) pour(e.clientX, e.clientY); });
  for (const n of ["pointerup", "pointercancel", "blur"]) addEventListener(n, (e) => { if (e.pointerType !== "touch") held = null; });
  // touch: swiping scrolls and stirs, a still press pours
  let press = 0, start = null;
  for (const n of [stage, footer]) {
  n.addEventListener("touchstart", (e) => { const q = e.touches[0]; start = [q.clientX, q.clientY]; clearTimeout(press); if (!onLink(e)) press = setTimeout(() => pour(...start), 260); }, { passive: true });
  n.addEventListener("touchmove", (e) => {
    const q = e.touches[0];
    if (held) { e.preventDefault(); held.p = uvOf(q.clientX, q.clientY); } else if (Math.hypot(q.clientX - start[0], q.clientY - start[1]) > 9) clearTimeout(press);
  }, { passive: false });
  n.addEventListener("contextmenu", (e) => { if (held || (press && !onLink(e))) e.preventDefault(); });
  }
  addEventListener("touchmove", (e) => { for (const c of e.changedTouches) stir("t" + c.identifier, c.clientX, c.clientY); }, { passive: true });
  for (const n of ["touchend", "touchcancel"]) addEventListener(n, (e) => { clearTimeout(press); held = null; for (const c of e.changedTouches) last.delete("t" + c.identifier); }, { passive: true });

  /* ---------- pictures: which layer, where on screen ---------- */
  const layers = new Map([0, 1, 2].map((i) => [i, { i, ia: 1, on: 1 }])); let nextLayer = 3;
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
      const [x, y, w, h] = spot(r), k = d._p.inks?.map(rgb) || [DEEP, DEEP, DEEP];
      out.push({ rect: [x, y, w, h], info: [l.i, l.ia, 22 / H, d._p.inks ? 1 : 0], a: k[0], b: k[1], c: k[2] });
    }
    return out;
  };

  /* ---------- portrait: printed in the palette's darkest colour on cream ---------- */
  load(PORTRAIT.src).then((im) => {
    const c = el("canvas"), x = c.getContext("2d", { willReadFrequently: true }); c.width = im.width; c.height = im.height; x.drawImage(im, 0, 0);
    const px = x.getImageData(0, 0, c.width, c.height), d = px.data, dark = rgb(D), light = rgb(C);
    for (let i = 0; i < d.length; i += 4) {
      const l = d[i] / 255, t = ease(clamp((l - 0.13) / 0.33)) * clamp((l - 0.04) / 0.88); // the darkest parts are solid ink, the wall is bare page
      for (let j = 0; j < 3; j++) d[i + j] = 255 * (dark[j] + (light[j] - dark[j]) * t);
    }
    x.putImageData(px, 0, 0); $("#me").append(c);
  }).catch((e) => console.warn("Could not load the portrait", e));

  /* ---------- main loop ---------- */
  let prev = performance.now(), lastY = 0, times = [], ready = false, odd = 0, loading = false, capped = false, born = 0, before = 0, cut = 0;
  const sharp = () => view === "work" && up < 1 ? 3.8e6 : 1.35e6;
  const fit = () => { L.budget = sharp(); if (L.budget < 2e6 && L.scale < 0.72) L.quality(0.72); L.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); };
  const size = () => { if (L) { fit(); drawName(); } blob.set = false; aim(); wake(); };
  const loop = (now) => {
    requestAnimationFrame(loop);
    const raw = (now - prev) / 1000, t = now / 1000; let dt = clamp(raw, 0.001, 0.033); prev = now;
    moveBlob(dt, t); moveLogo(dt);
    const y = scrollY, dy = y - lastY; lastY = y; if (dy) wake();
    const max = document.documentElement.scrollHeight - innerHeight;
    rail.classList.toggle("none", max < 40); rail.style.setProperty("--y", max > 0 ? clamp(y / max) : 0);
    const span = $(".hero").offsetHeight - innerHeight, p = view === "work" && span > 0 ? clamp(y / span) : 1, home = view === "work" && (p < 1 || up < 1);
    if (L) { const o = clamp((up - 0.58) / 0.24); $("#line").style.opacity = o; $("#line").style.transform = `translateY(${(1 - ease(o)) * 20}px)`; }
    if (!L || !ready || document.hidden) return;

    // rest when nobody is touching anything: half speed where paint drifts, a full stop elsewhere (home keeps drifting while it is on screen)
    const idle = now - awake;
    if (idle > 2500 && cut) { L.quality(Math.min(1, L.scale + cut)); fit(); cut = 0; times.length = 0; } // never rest halfway through a softness test
    if (idle > 2500 && !held) { if (!(home && p < 0.96) || calm) { if (idle > 4500) return; } else { odd ^= 1; if (odd) return; dt = Math.min(dt * 2, 0.033); } }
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

    // the paint is tied to the scroll: it opens as far as the page has moved, waits there, and closes again on the way up
    const want = view === "work" ? clamp(p / 0.96) : 0; const go_ = (want - up) * (calm ? 1 : 1 - Math.exp(-dt * 14)); // just enough weight to smooth out mouse wheel notches
    up += go_;
    if (Math.abs(want - up) < 0.0015) up = want; else wake(); L.lift = up; if (sharp() !== L.budget) fit();
    // on the home page the paint is thick: it stops soon after the hand does, then eases back into the name
    L.ambient = calm ? 0 : home ? 0.04 : 0.005; L.drag = !home ? 1.8 : loading ? 0.9 : 6;
    L.relax = home && p < 0.9 ? (loading ? 0.15 + 7 * ease(L.form) : 2.8) : 1.6;
    L.dyeFade = !home ? (inky() || footTop() < innerHeight ? 0.9 : 6) : loading ? (L.pour > 0.7 ? 4.5 : 0.05) : up > 0 ? 3 : 0.9;
    if (held) { held.t += dt; L.drop(held.p, (0.0035 + 0.011 * Math.min(1, held.t)) * dt, held.c); if (Math.random() < 0.25) { const a = Math.random() * 6.3; L.push(held.p, [held.p[0] + Math.cos(a) * 0.02, held.p[1] + Math.sin(a) * 0.03], [Math.cos(a) * 0.22, Math.sin(a) * 0.22], 0.03); } wake(); }
    L.flow = calm ? 0 : t; L.cards = cards(); L.frame(t, dt);
  };
  addEventListener("resize", size); document.addEventListener("visibilitychange", wake);

  /* ---------- first load: paint pours in, mixes, and settles into the name ---------- */
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const boot = async () => {
    const r = parse(), home = r.view === "work", intro = L && !calm; busy = true; shown = location.hash;
    const late = pause(4000), fonts = Promise.allSettled(['40px "Dela Gothic One"', '500 17px "Instrument Sans"'].map((f) => Promise.race([document.fonts.load(f, "Anya"), late])));
    const images = L ? [...ART.map((src, i) => [src, i])].map(([src, i]) => load(src).then((im) => [im, i])) : [];
    const upload = async (gap) => { for (const j of images) { try { const [im, i] = await j; if (!L) return; L.setLayer(i, im); } catch (e) { console.warn("Could not load a picture", e); } if (gap) await pause(gap); } wake(); };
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
      ready = true; done(); await fade(0, 1, 500);
    }
    busy = false; if (location.hash !== shown) go();
  };
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  boot();
}
