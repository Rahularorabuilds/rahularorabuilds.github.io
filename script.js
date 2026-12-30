// =========================================================
// Rahul Arora · cinematic scroll story
// =========================================================
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
// ---------- Glide: the page eases to where you scroll, and the scenes ease a touch behind it ----------
let viewY = scrollY;                       // the eased position every scene animates from
const glide = (() => {
  let pos = scrollY, target = scrollY, active = false, tween = null, running = false, last = 0, stops = () => [], rides = () => [], hold = null, passed = -1, lastWheel = 0;
  const subs = [];
  const maxY = () => document.documentElement.scrollHeight - innerHeight;
  const frame = (now) => {
    const dt = Math.min(50, Math.max(1, now - last)); last = now;
    if (tween) {
      const t = clamp((now - tween.t0) / tween.d), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      pos = tween.from + (tween.to - tween.from) * e; target = pos; scrollTo(0, pos);
      if (t >= 1) { tween = null; active = false; }
    } else if (active) {
      let step = (target - pos) * (1 - Math.exp(-dt / 170));
      // Sideways rides play at a watchable speed, however hard the scroll
      const ride = step > 0 && rides().find((q) => pos >= q.from - 1 && pos < q.to - 1);
      if (ride) { step = Math.min(step, (ride.to - ride.from) / 2600 * dt); target = Math.min(target, pos + innerHeight * .9); }
      pos += step;
      if (hold && !hold.at && pos > hold.y - 8) hold.at = now;
      if (Math.abs(target - pos) < .4) { pos = target; active = false; }
      scrollTo(0, pos);
    }
    const want = active || tween ? pos : scrollY;
    viewY = reduceMotion ? want : viewY + (want - viewY) * (1 - Math.exp(-dt / 90));
    if (Math.abs(want - viewY) < .3) viewY = want;
    subs.forEach((f) => f());
    if (active || tween || viewY !== want) requestAnimationFrame(frame); else running = false;
  };
  const wake = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  const stop = () => { tween = null; active = false; hold = null; pos = target = scrollY; };
  // Leave the wheel alone inside anything that scrolls by itself
  const ownScroll = (el, dy) => {
    for (; el && el !== document.body && el.nodeType === 1; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY) && (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return true;
    }
    return false;
  };
  addEventListener('wheel', (e) => {
    if (reduceMotion || e.defaultPrevented || e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || document.body.classList.contains('locked') || ownScroll(e.target, e.deltaY)) return;
    e.preventDefault();
    if (tween || !active) { tween = null; pos = target = scrollY; active = true; }
    // One flick can't fly past a section: it lands there, and the next scroll carries on
    const now = performance.now(), fresh = now - lastWheel > 140, dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1); lastWheel = now;
    if (dy < 0) { hold = null; passed = -1; }
    else if (hold && hold.at) {
      const held = now - hold.at;
      if (!hold.ready() || !(held > 650 || (fresh && held > 120))) { wake(); return; }
      passed = hold.y; hold = null;
    }
    target = clamp(target + dy, 0, maxY());
    if (dy > 0) {
      if (!hold) { const from = Math.max(pos, passed) + 10, g = stops().find((q) => q.y > from); if (g && target >= g.y) hold = { y: g.y, ready: g.ready || (() => true), at: 0 }; }
      if (hold) target = Math.min(target, hold.y);
    }
    wake();
  }, { passive: false });
  ['touchstart', 'pointerdown', 'keydown'].forEach((n) => addEventListener(n, () => { if (active || tween) stop(); }, { passive: true }));
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { stop(); wake(); });
  return {
    on: (f) => subs.push(f), wake,
    plan: (a, b) => { stops = a; rides = b; },
    to: (y) => {
      y = clamp(y, 0, maxY());
      if (reduceMotion) { scrollTo(0, y); return; }
      active = false; hold = null; passed = -1; pos = scrollY; tween = { from: pos, to: y, t0: performance.now(), d: clamp(500 + Math.abs(y - pos) * .12, 700, 1800) }; wake();
    },
  };
})();
// Menu links glide too
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey) return;
  const id = a.getAttribute('href').slice(1), el = id && document.getElementById(id); if (!el) return;
  e.preventDefault(); history.pushState(null, '', '#' + id); glide.to(id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY);
});
// Only touch the page when a value really changed
const lastVal = new WeakMap();
const sv = (el, k, v) => { let m = lastVal.get(el); if (!m) lastVal.set(el, m = {}); if (m[k] !== v) { m[k] = v; el.style.setProperty(k, v); } };
const st = (el, v) => { if (el.textContent !== v) el.textContent = v; };

// Section positions are measured once (and again when the page size changes), not on every scroll frame
const geoCache = new Map(); let geoDirty = true;
const markGeo = () => { geoDirty = true; };
addEventListener('resize', markGeo); addEventListener('load', markGeo);
if ('ResizeObserver' in window) new ResizeObserver(markGeo).observe(document.documentElement);
const rectOf = (el) => {
  if (geoDirty) { geoCache.clear(); geoDirty = false; }
  let g = geoCache.get(el);
  if (!g) { const r = el.getBoundingClientRect(); g = { top: r.top + scrollY, h: r.height }; geoCache.set(el, g); }
  const top = g.top - viewY; return { top, bottom: top + g.h, height: g.h };
};
const progressOf = (el) => { const r = rectOf(el); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
const inView = (el) => { const r = rectOf(el); return r.bottom > 0 && r.top < innerHeight; };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- Mobile menu ----------
const menuBtn = $('#menu-btn'), menu = $('#menu');
const setMenu = (open) => { menu.hidden = !open; menuBtn.setAttribute('aria-expanded', open); menuBtn.textContent = open ? 'Close' : 'Menu'; document.body.style.overflow = open ? 'hidden' : ''; };
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
$$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));

// ---------- Words that light up as you scroll ----------
$$('[data-lit]').forEach((p) => { p.innerHTML = p.textContent.trim().split(/\s+/).map((w) => `<span class="lw">${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join(' '); });
const litCache = new Map();
const litWords = (el, amount) => { let ws = litCache.get(el); if (!ws) litCache.set(el, ws = $$('.lw', el)); const n = amount * ws.length; ws.forEach((w, i) => w.classList.toggle('on', i < n)); };

// =========================================================
// 01 Opener: gold confetti ball assembles (loader) → enter → name
// =========================================================
const open = $('#top');
const cv = $('#st-ball');
let burst = 0, asm = 0, asmTo = 0, ballOn = true, mx = 0, my = 0;
(() => {
  const ctx = cv.getContext('2d');
  const N = innerWidth < 700 ? 2000 : 3400;
  const golds = ['#d9bf7c', '#c9ab63', '#ecd99c', '#d0b36c', '#f4e6b4', '#dcc587'], darks = ['#2b2722', '#38322a', '#211e1b'];
  // Each colour in six strengths, so the ball can be lit from above
  const shades = (h) => [.62, .74, .86, .96, 1.04, 1.12].map((k) => 'rgb(' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(h.substr(i, 2), 16) * k))).join(',') + ')');
  const GS = golds.map(shades), DS = darks.map(shades);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Football geometry: 12 pentagon centres, 20 hexagon centres, and the 30 seams between hexagons
  const g = (1 + Math.sqrt(5)) / 2, pent = [], hex = [], seams = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) pent.push(norm([0, a, b]), norm([a, b, 0]), norm([b, 0, a]));
  const near = (a, b) => dot(a, b) > .4 && dot(a, b) < .5;
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) if (near(pent[i], pent[j])) { seams.push([pent[i], pent[j]]); for (let k = j + 1; k < 12; k++) if (near(pent[i], pent[k]) && near(pent[j], pent[k])) hex.push(norm(pent[i].map((v, n) => v + pent[j][n] + pent[k][n]))); }
  const isDark = (p) => Math.max(...pent.map((n) => dot(p, n))) / 2.32744 > Math.max(...hex.map((n) => dot(p, n))) / 2.26728;
  const flakes = [];
  const add = (p, dark, along, w, h) => {
    const a = Math.random() * Math.PI * 2, d = 1.4 + Math.random() * 1.6;
    let u = along || norm(cross(p, Math.abs(p[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), v = cross(p, u);
    if (!along) { const q = Math.random() * Math.PI, c = Math.cos(q), n = Math.sin(q), t = u; u = t.map((x, i) => x * c + v[i] * n); v = v.map((x, i) => x * c - t[i] * n); }
    flakes.push({ x: p[0], y: p[1], z: p[2], u, v, w, h, s: 3 + Math.random() * 5, r: Math.random() * Math.PI, c: golds[flakes.length % golds.length], cs: dark ? DS[flakes.length % 3] : GS[(Math.random() * 6) | 0],
      j: along || Math.random() > .05 ? .985 + Math.random() * .03 : 1.04 + Math.random() * .1, d: 1.5 + Math.random() * 3.5, spin: (Math.random() - .5) * 4, sx: Math.cos(a) * d, sy: Math.sin(a) * d, lag: Math.random() * .5 });
  };
  const fit = Math.sqrt(3400 / N), later = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * 2.399963, p = [Math.cos(th) * rad, y, Math.sin(th) * rad], w = (.056 + Math.random() * .03) * fit;
    if (isDark(p)) later.push([p, true, null, w * .95, w * .8]); else add(p, false, null, w, w * .72);
  }
  later.forEach((l) => add(...l));
  for (const [a, b] of seams) for (let i = 0; i <= 12; i++) { const t = 1 / 3 + i / 36, p = norm(a.map((v, n) => v + (b[n] - v) * t)), e = b.map((v, n) => v - a[n]), k = dot(e, p); add(p, true, norm(e.map((v, n) => v - p[n] * k)), .04, .021); }
  let W = 0, H = 0, dpr = 1;
  const size = () => { dpr = Math.min(1.5, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  let rot = 0, last = performance.now(), tx = 0, ty = 0; const out = flakes.map((f) => ({ x: 0, y: 0, z: 0, nz: 0, ny: 0, nx: 0, l: 0, f })), sorted = out.slice();
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const draw = (now) => {
    const dt = Math.min(50, now - last); last = now;
    if (ballOn) {
      if (!reduceMotion) rot += dt * .00025 * (1 + burst * 3 + (1 - asm) * 4);
      asm = reduceMotion ? asmTo : asm + (asmTo - asm) * (1 - Math.exp(-dt / 120)); tx += (mx - tx) * (1 - Math.exp(-dt / 140)); ty += (my - ty) * (1 - Math.exp(-dt / 140));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      // Ball sits in the space above the name, never behind it
      const nameTop = H - (innerWidth <= 900 ? 82 : 104) - Math.min(W * .15, H * .19) * .9;
      const R = Math.min(W * (W < 700 ? .34 : .24), (nameTop - 112) / 2.24), cx = W / 2, cy = (nameTop + 82) / 2;
      if (Math.abs(R - (cv._r || 0)) > .5 || Math.abs(cy - (cv._y || 0)) > .5) { cv._r = R; cv._y = cy; open.style.setProperty('--br', R.toFixed(1)); open.style.setProperty('--by', cy.toFixed(1)); open.style.setProperty('--bx', cx.toFixed(1)); }
      const ry = rot + tx * .6, rx = .25 + ty * .4, cyR = Math.cos(ry), syR = Math.sin(ry), cxR = Math.cos(rx), sxR = Math.sin(rx);
      for (const o of out) {
        const f = o.f;
        let x = f.x * cyR - f.z * syR, z = f.x * syR + f.z * cyR, y = f.y * cxR - z * sxR; z = f.y * sxR + z * cxR;
        const k = f.j + burst * f.d, a = ease(clamp((asm - f.lag * (1 - asm)) / (1 - f.lag * .5)));
        const ox = (x * k) * a + f.sx * (1 - a), oy = (y * k) * a + f.sy * (1 - a), oz = z * k * a;
        o.x = ox; o.y = oy; o.z = oz; o.nx = x; o.ny = y; o.nz = z; o.l = Math.min(1, (1 - a) + burst * 2.5);
      }
      // Whole ball: only the near side shows, flat pieces first and dark panels on top. Flying apart: sort by depth.
      const whole = asm > .97 && burst < .02, list = whole ? out : sorted.sort((p, q) => p.z - q.z), small = W < 700 ? .8 : 1;
      for (const { x, y, z, nx, ny, nz, l, f } of list) {
        const persp = 2.6 / Math.max(1.2, 2.6 - z * .9), show = l + (1 - l) * clamp((nz - .16) * 9);
        const al = clamp((1 - l) + l * (.35 + (z + 1) * .4)) * show * clamp(1 - burst * 1.05);
        if (al <= .01) continue;
        const px = cx + x * R * persp, py = cy + y * R * persp;
        // Lying on the ball, a piece follows the surface; in the air, it tumbles
        const u = f.u, v = f.v, S = R * persp * (1 - l), T = Math.min(14, f.s * persp * small) * l, an = f.r + rot * f.spin + burst * f.spin * 2, c = Math.cos(an) * T, n = Math.sin(an) * T;
        const uz = u[0] * syR + u[2] * cyR, vz = v[0] * syR + v[2] * cyR;
        const a1 = (u[0] * cyR - u[2] * syR) * f.w * S + c, b1 = (u[1] * cxR - uz * sxR) * f.w * S + n, c1 = (v[0] * cyR - v[2] * syR) * f.h * S - n * .66, d1 = (v[1] * cxR - vz * sxR) * f.h * S + c * .66;
        const lit = (nz * .55 - ny * .6 - nx * .4 + .55) / 1.35;
        ctx.globalAlpha = al; ctx.fillStyle = f.cs[l > .6 ? 3 : Math.max(0, Math.min(5, (lit * 6) | 0))];
        ctx.setTransform(a1 * dpr, b1 * dpr, c1 * dpr, d1 * dpr, px * dpr, py * dpr); ctx.fillRect(-.5, -.5, 1, 1);
      }
      // On the second screen a few pieces keep drifting down behind the text
      if (burst > .35) for (let i = 0; i < flakes.length; i += Math.floor(flakes.length / (W < 700 ? 40 : 73))) {
        const f = flakes[i], sp = .012 + f.d * .006, fy = ((f.y + 1) / 2 + rot * sp * 6) % 1.1, fx = (f.lag * 2 + Math.sin(rot * 1.5 + i) * .02 + 1) % 1;
        const w = f.s * 1.1, an = f.r + rot * f.spin * 1.5, c = Math.cos(an) * dpr, n = Math.sin(an) * dpr;
        ctx.globalAlpha = (W < 900 ? .28 : .5) * clamp((burst - .35) / .5) * clamp((1.1 - fy) * 5) * clamp(fy * 8); ctx.fillStyle = f.c;
        ctx.setTransform(c, n, -n, c, fx * W * dpr, fy * H * dpr); ctx.fillRect(-w / 2, -w / 3, w, w * .66);
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

// Loader: confetti gathers, then the site opens by itself
(() => {
  const pct = $('#st-pct'), load = $('#st-load');
  const enter = () => {
    try { sessionStorage.setItem('ra-entered', '1'); } catch (e) {}
    load.classList.add('done'); open.classList.add('on'); document.body.classList.remove('locked');
    requestAnimationFrame(() => window.raTick && window.raTick());
  };
  let seen = false; try { seen = sessionStorage.getItem('ra-entered') === '1'; } catch (e) {}
  if (seen || new URLSearchParams(location.search).has('skipintro')) { asm = asmTo = 1; enter(); return; }
  let p = 0, loaded = document.readyState === 'complete';
  addEventListener('load', () => { loaded = true; });
  setTimeout(() => { loaded = true; }, 5000);          // never keep a visitor waiting on a slow connection
  const step = () => {
    p = Math.min(100, p + (loaded ? 1.6 : (p < 88 ? 1.2 : 0)));
    asmTo = p / 100; pct.textContent = Math.round(p); load.style.setProperty('--lp', (p / 100).toFixed(3));
    if (p < 100) setTimeout(step, reduceMotion ? 5 : 30); else enter();
  };
  step();
})();
// Stagger the letters of the name
$$('.st-name .w').forEach((w, wi) => [...w.children].forEach((i, n) => { i.style.transitionDelay = `${(n + wi * 5) * .06}s`; }));

// =========================================================
// Scene wiring
// =========================================================
const words = $$('.st-manifesto .lw'), cities = $$('.st-cities span');
const nb = $('#numbers'), nbItems = $$('.nb-it'), nbFlag = $$('.nb-flag i');
const fmt = (it, t) => { const to = +it.dataset.to, v = Math.round(to * t); return `${it.dataset.pre}${v}${it.dataset.suf}`; };
const tk = $('#toolkit'), wk = $('#work'), wkPs = $$('.wk-p');
const cs = $('#case'), csS = $$('.cs-s'), csBars = $$('.cs-bar');
const mdRows = $$('.md-row'), mdNote = $('.md-note'), bdRows = $$('.bd-row');
const drift = $('.drift'), tv = $('#travel'), ct = $('#contact'), ctLit = $('.ct-in .lit'), ctBig = $('.ct-big');
const navLinks = $$('.bar-nav a'), navTargets = navLinks.map((a) => $(a.getAttribute('href')));

const tkTrack = $('.tsr-track'), tvTrack = $('.tv-track');
// Scenes play on a clock, not on scroll distance: scrolling only picks the scene, so nothing can stop halfway
const plays = new Map();
const play = (el, on, ms, paint, once) => {
  let a = plays.get(el); if (!a) { plays.set(el, a = { on: false, done: false, id: 0 }); paint(0); }
  if (on === a.on) return; a.on = on;
  if (!on || (once && a.done)) return;
  a.done = true; const id = ++a.id;
  if (reduceMotion) { paint(1); return; }
  let t = 0, last = performance.now(); paint(0);
  const step = (now) => { if (id !== a.id) return; t = Math.min(1, t + Math.min(50, Math.max(0, now - last)) / ms); last = now; paint(1 - Math.pow(1 - t, 2.2)); if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
};
// Which scene of a pinned section is showing, and has the section arrived yet
const scene = (sec, n) => { const r = rectOf(sec); return { i: Math.min(n - 1, Math.floor(progressOf(sec) * n)), here: r.top < innerHeight * .45 && r.bottom > innerHeight * .3 }; };

// Opener: the first small scroll plays the whole change to "Built to build" by itself; scrolling back to the top reverses it
let intro = 0, introTo = 0, introRunning = false;
const paintIntro = () => {
  const e = intro * intro * (3 - 2 * intro);
  burst = seg(e, .12, .9) ** 1.6;
  sv(open, '--nd', seg(e, 0, .45).toFixed(4));
  sv(open, '--dk', seg(e, .2, .65).toFixed(4));
  sv(open, '--mf', seg(e, .55, 1).toFixed(4));
  open.classList.toggle('dk', e > .45);
  cities.forEach((c, i) => c.classList.toggle('on', i <= Math.floor(e * cities.length * .999)));
};
const playIntro = () => {
  if (introRunning || intro === introTo) { if (!introRunning) paintIntro(); return; }
  introRunning = true; let last = performance.now();
  const step = (now) => {
    const d = Math.min(50, Math.max(0, now - last)) / 1100; last = now;
    intro = introTo > intro ? Math.min(introTo, intro + d) : Math.max(introTo, intro - d);
    paintIntro();
    if (intro !== introTo) requestAnimationFrame(step); else introRunning = false;
  };
  requestAnimationFrame(step);
};
// ---------- Journey: four boxes on one screen, each with its own dancing shirt ----------
const jr = $('#journey'), jrBoxes = $$('.jb', jr);
const shirts = (() => {
  const cv = $('#jr-shirts'), slots = $$('.jb-j', jr);
  const kits = [{ n: '1', c: '#c92b1c', c2: '#4d140d', k: 'stripes', t: '#f2eee5' }, { n: '2', c: '#ec8420', c2: '#3d2108', k: 'hoops', t: '#1c1c1f' }, { n: '3', c: '#3c62ee', c2: '#0c1a4d', k: 'sash', t: '#f2eee5' }, { n: '4', c: '#c9a552', c2: '#3a2c0c', k: 'plain', t: '#1c1c1f' }];
  let gl = null, U = {}, tex = [], spots = [], state = 'idle', on = false, slow = 0;
  const VS = 'attribute vec2 a;uniform vec4 box;varying vec2 v;void main(){v=a;gl_Position=vec4(box.xy+a*box.zw,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D tex;uniform float T,ph;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float fold(vec2 p){p+=ph*7.;vec2 q=R(.62)*p;q+=.55*vec2(ns(q*.8+vec2(T*.16,0.)),ns(q*.9+vec2(4.,-T*.13)))-.27;
 float a=ns(vec2(q.x*2.1+T*.22,q.y*.45)),b=ns(vec2(q.x*4.6-T*.18+a*1.6,q.y*.8+9.)),d=ns(vec2(q.x*9.+a*3.,q.y*1.5-T*.2));
 a=1.-sqrt((2.*a-1.)*(2.*a-1.)+.004);return a*a*.62+b*.3+d*.08;}
vec3 nrm(vec2 p,float k){float e=.012,h=fold(p);return normalize(vec3((h-fold(p+vec2(e,0.)))/e*k,(h-fold(p+vec2(0.,e)))/e*k,1.));}
void main(){
 // The dance: shoulders sway, the hem swings behind them, sleeves flap, the body turns a little
 vec2 p=v;float b=T*3.1+ph*1.7,down=.5-p.y*.5;
 p.y-=abs(sin(b))*.035-.02;p.x-=sin(b)*.055*(.35+down*down*1.5)+sin(b*.5+down*4.)*.018*down;
 p=R(sin(b)*.045)*p;p.x/=.93+.07*cos(b*.5);
 float sl=smoothstep(.42,.95,abs(p.x));p.y-=sl*sin(b*2.+sign(p.x)*1.2)*.05;p.x+=sin(p.y*7.-T*4.+ph)*.011*smoothstep(.1,1.,down);
 vec3 n=nrm(p*1.05,.34);p+=n.xy*.014;vec2 uv=vec2(p.x*.5+.5,.5-p.y*.5);vec4 t=texture2D(tex,clamp(uv,0.,1.));float al=t.a;if(al<.01)discard;t.rgb/=max(al,.001);
 vec3 L=normalize(vec3(-.55,.6,.62)),H=normalize(L+vec3(0,0,1));float df=max(dot(n,L),0.),sp=pow(max(dot(n,H),0.),22.);
 vec3 c=t.rgb*(.34+df*1.05)+(t.rgb*.4+.2)*sp*.22;c+=(hs(gl_FragCoord.xy+fract(T))-.5)*.03;gl_FragColor=vec4(clamp(c,0.,1.)*al,al);}`;
  // The back of a plain, unbranded shirt
  const sew = (k) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 1024;
const body=new Path2D('M372 120 C420 150 604 150 652 120 L742 158 C772 172 790 190 806 222 L914 420 L786 492 L738 410 C732 560 742 760 750 930 C600 962 424 962 274 930 C282 760 292 560 286 410 L238 492 L110 420 L218 222 C234 190 252 172 282 158 Z');
 x.fillStyle=k.c;x.fill(body);x.save();x.clip(body);x.fillStyle=k.c2;
 if(k.k==='stripes')for(let i=-1;i<9;i++)x.fillRect(268+i*74,0,30,1024);if(k.k==='hoops')for(let i=0;i<7;i++)x.fillRect(0,180+i*120,1024,46);
 if(k.k==='sash'){x.translate(512,512);x.rotate(-.7);x.fillRect(-800,-70,1600,140);x.rotate(.7);x.translate(-512,-512)}
 if(k.k==='plain'){x.globalAlpha=.35;for(let i=0;i<26;i++)x.fillRect(80+i*36,0,4,1024);x.globalAlpha=1}
 x.fillStyle=k.k==='plain'||k.k==='hoops'?'#1c1c1f':k.c2;x.lineWidth=0;
 x.strokeStyle=k.t;x.lineWidth=20;x.beginPath();x.moveTo(110,420);x.lineTo(238,492);x.moveTo(914,420);x.lineTo(786,492);x.stroke();x.lineWidth=16;x.beginPath();x.moveTo(270,926);x.quadraticCurveTo(512,964,754,926);x.stroke();
 x.strokeStyle='rgba(0,0,0,.32)';x.lineWidth=5;x.beginPath();x.moveTo(284,160);x.quadraticCurveTo(268,300,287,420);x.moveTo(740,160);x.quadraticCurveTo(756,300,737,420);x.stroke();
 x.strokeStyle=k.t;x.lineWidth=26;x.beginPath();x.moveTo(366,118);x.quadraticCurveTo(512,172,658,118);x.stroke();
 if(k.k==='stripes'||k.k==='hoops'){x.fillStyle=k.c;x.beginPath();x.roundRect(330,205,364,520,30);x.fill()}
 x.fillStyle=k.t;x.textAlign='center';x.textBaseline='middle';x.font='92px Anton';x.fillText('A R O R A',512,268);x.font='370px Anton';x.fillText(k.n,512,520);x.restore();return c; };
  // Without WebGL the shirts still show, they just hang still
  const still = (cs) => { state = 'off'; cv.hidden = true; slots.forEach((s, i) => { cs[i].className = 'jb-still'; s.append(cs[i]); }); };
  const init = () => {
    if (state !== 'idle') return; state = 'loading';
    document.fonts.load('100px Anton').catch(() => {}).then(() => {
      const cs = kits.map(sew); gl = cv.getContext('webgl', { alpha: true, antialias: false }); if (!gl) return still(cs);
      cv.addEventListener('webglcontextlost', () => still(cs));
      const P = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); gl.attachShader(P, o); }
      gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return still(cs);
      gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      ['box', 'T', 'ph'].forEach((k) => { U[k] = gl.getUniformLocation(P, k); });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      tex = cs.map((c) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); return t; });
      state = 'ready'; lay(); if ('ResizeObserver' in window) new ResizeObserver(lay).observe(cv); addEventListener('resize', lay); draw(2.3); run();
    });
  };
  const lay = () => {
    const d = Math.min(1.5, devicePixelRatio || 1) * (slow > 40 ? .65 : 1), C = cv.getBoundingClientRect(); if (!C.width) return;
    cv.width = Math.round(C.width * d); cv.height = Math.round(C.height * d); gl.viewport(0, 0, cv.width, cv.height);
    spots = slots.map((s) => { let x = 0, y = 0, e = s; while (e && e !== cv.offsetParent) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } const w = s.offsetWidth, h = s.offsetHeight, q = Math.min(w * 1.28, h * 1.14);
      return [(x + w / 2) / C.width * 2 - 1, 1 - (y + h / 2) / C.height * 2, q / C.width, q / C.height]; });
    if (reduceMotion) draw(2.3);
  };
  const draw = (T) => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); spots.forEach((b, i) => { gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform4fv(U.box, b); gl.uniform1f(U.T, T); gl.uniform1f(U.ph, i); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }); };
  let T = 2.3, last = 0, going = false;
  const step = (now) => { if (!on || state !== 'ready') { going = false; return; } const dt = now - last; last = now; if (dt > 26 && dt < 200 && ++slow === 41) lay(); T += Math.min(50, dt) / 1000; draw(T); requestAnimationFrame(step); };
  const run = () => { if (going || !on || state !== 'ready' || reduceMotion) return; going = true; last = performance.now(); requestAnimationFrame(step); };
  return { init, show: (v) => { if (v !== on) { on = v; run(); } } };
})();

// Where a flick may land: the end of the opener, the top of every section, and the end of each sideways ride
const landings = ['journey', 'numbers', 'toolkit', 'work', 'case', 'play', 'method', 'pitch', 'travel', 'contact'].map((id) => $('#' + id));
const topOf = (el) => rectOf(el).top + viewY, endOf = (el) => topOf(el) + rectOf(el).height - innerHeight;
glide.plan(
  () => [{ y: endOf(open), ready: () => intro === 1 }, ...landings.map((el) => ({ y: topOf(el) })),
    // each product gets its own stop, once its picture and text are in
    ...wkPs.map((x, k) => ({ y: topOf(wk) + (endOf(wk) - topOf(wk)) * (k + .4) / wkPs.length, ready: () => +x.style.getPropertyValue('--cap') > .6 })).slice(1), { y: endOf(tk) }, { y: endOf(tv) }].sort((a, b) => a.y - b.y),
  () => [tk, tv].map((el) => ({ from: topOf(el), to: endOf(el) })));
// On a phone, the same flick that opens "Built to build" waits there until everything has appeared
let byTouch = false, touchHold = false;
addEventListener('touchstart', () => { byTouch = true; }, { passive: true }); addEventListener('wheel', () => { byTouch = false; }, { passive: true });
const holdOpener = () => {
  if (!byTouch || touchHold || reduceMotion) return; touchHold = true;
  const y = endOf(open), keep = () => { if (scrollY > y) scrollTo(0, y); };
  document.body.style.overflow = 'hidden'; scrollTo(0, y); addEventListener('scroll', keep);
  setTimeout(() => { removeEventListener('scroll', keep); if (menu.hidden) document.body.style.overflow = ''; touchHold = false; }, 1500);
};

const tick = () => {
  const vh = innerHeight;
  // Opener
  { ballOn = inView(open); const y = -rectOf(open).top;
    if (y > 30) { if (!introTo && y < innerHeight * 1.5) holdOpener(); introTo = 1; } else if (y < 10) introTo = 0;
    document.body.classList.toggle('on-opener', rectOf(open).bottom > vh * .5 && !introTo);
    if (reduceMotion || !ballOn) { intro = introTo; paintIntro(); } else playIntro(); }
  // Journey: all four boxes arrive together, a beat apart
  { const top = rectOf(jr).top; if (top < vh * 3) shirts.init(); shirts.show(inView(jr)); jrBoxes.forEach((x, k) => play(x, top < vh * .85, 900 + k * 130, (t) => { sv(x, '--in', seg(t, k * .07, 1).toFixed(4)); if (!k) sv(jr, '--shirts', seg(t, .25, .8).toFixed(3)); }, true)); }
  // Numbers
  // All five boxes arrive together, a beat apart, and count up on their own
  { const here = rectOf(nb).top < vh * .85; nbItems.forEach((it, k) => play(it, here, 1100 + k * 130, (t) => { const g = seg(t, k * .06, 1); sv(it, '--in', g.toFixed(4)); st($('b', it), fmt(it, g)); }, true)); }
  // Toolkit
  sv(tkTrack, '--p', progressOf(tk).toFixed(5));
  // Products
  { const { i, here } = scene(wk, wkPs.length);
    wkPs.forEach((x, k) => { x.classList.toggle('on', k === i); play(x, here && k === i, 1100, (t) => { sv(x, '--t', t.toFixed(4)); sv(x, '--in', seg(t, 0, .75).toFixed(4)); sv(x, '--wipe', seg(t, .15, .85).toFixed(4)); sv(x, '--cap', seg(t, .45, 1).toFixed(4)); }); }); }
  // Case study: the four steps and the chart arrive together
  { const here = rectOf(cs).top < vh * .8; csS.forEach((x, k) => play(x, here, 700 + k * 100, (t) => sv(x, '--in', seg(t, k * .07, 1).toFixed(4)), true));
    csBars.forEach((b, k) => play(b, here, 900 + k * 150, (t) => sv(b, '--g', seg(t, k * .2, 1).toFixed(4)), true)); }
  // Method rows slide in from alternating sides
  mdRows.forEach((r) => { const b = rectOf(r); play(r, b.top < vh * .98, 700, (t) => sv(r, '--in', t.toFixed(4)), true); r.classList.toggle('hit', b.top < vh * .5 && b.bottom > vh * .2); });
  litWords(mdNote, rectOf(mdNote).top < vh * .95 ? 1 : 0);
  bdRows.forEach((r) => { const b = rectOf(r); r.classList.toggle('hit', b.top < vh * .55 && b.bottom > vh * .3); });
  if (drift) sv(drift, '--p', progressOf(drift).toFixed(4));
  sv(tvTrack, '--p', progressOf(tv).toFixed(5));
  { const b = rectOf(ct); litWords(ctLit, b.top < vh * .6 ? 1 : 0); play(ctBig, b.top < vh * .5, 900, (t) => sv(ctBig, '--in', t.toFixed(4)), true); if (b.top < vh * .4) burstOnce(); }
  // Top-bar highlight
  let cur = -1; navTargets.forEach((t, k) => { if (t && rectOf(t).top < vh * .5) cur = k; });
  navLinks.forEach((a, k) => a.classList.toggle('on', k === cur));
};
glide.on(() => tick());
addEventListener('resize', tick);

// ---------- Contact: gold confetti burst ----------
let burstDone = false;
function burstOnce() {
  if (burstDone || reduceMotion) return; burstDone = true;
  const c = $('#ct-burst'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  const W = c.clientWidth, H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; x.scale(dpr, dpr);
  const golds = ['#c9b37a', '#e3cf8f', '#f0de9e', '#a8884a', '#e0321f', '#f2eee5'];
  const ps = Array.from({ length: 260 }, () => ({ x: W * .5, y: H * .55, vx: (Math.random() - .5) * 18, vy: -Math.random() * 18 - 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, s: 4 + Math.random() * 7, c: golds[Math.floor(Math.random() * golds.length)] }));
  let f = 0;
  const step = () => {
    x.clearRect(0, 0, W, H); f++;
    ps.forEach((p) => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.globalAlpha = clamp(1.6 - f / 110); x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); x.restore(); });
    if (f < 180) requestAnimationFrame(step); else x.clearRect(0, 0, W, H);
  };
  step();
}
window.raTick = tick;
tick();

// ---------- Penalty game ----------
const FACTS = [
  { cat: 'Excel', text: 'One Excel sheet holds 1,048,576 rows and 16,384 columns. Before Excel 2007 the limit was just 65,536 rows.' },
  { cat: 'Excel', text: 'In 2020, scientists renamed 27 human genes (SEPT1 became SEPTIN1, MARCH1 became MARCHF1) because Excel kept turning them into dates.' },
  { cat: 'Excel', text: 'Excel thinks 29 February 1900 existed. It didn\'t. The bug was copied on purpose to stay compatible with Lotus 1-2-3.' },
  { cat: 'Excel', text: 'Excel stores dates as numbers: in the default system, day 1 is 1 January 1900. Format any date as a number to see it.' },
  { cat: 'Excel', text: 'Excel keeps only 15 significant digits. Type a 16-digit card number and the last digit quietly becomes a zero.' },
  { cat: 'Excel', text: 'A single Excel formula can be up to 8,192 characters long and nest up to 64 functions. Please don\'t.' },
  { cat: 'Excel', text: 'XLOOKUP only arrived in 2019. For decades, VLOOKUP couldn\'t look to its left.' },
  { cat: 'Excel', text: 'Competitive Excel is a real esport. The Microsoft Excel World Championship has been streamed live, with commentators.' },
  { cat: 'Spreadsheets', text: 'VisiCalc, released in 1979, was the first spreadsheet for personal computers, and people bought Apple IIs just to run it.' },
  { cat: 'Data', text: 'In 2020, nearly 16,000 UK COVID cases went unreported because the data passed through the old .xls format, which stops at 65,536 rows.' },
  { cat: 'Data', text: 'Benford\'s law: in many real datasets about 30% of numbers start with a 1. Auditors use it to spot made-up figures.' },
  { cat: 'Data', text: 'Anscombe\'s quartet (1973) is four datasets with near-identical averages and correlations that look completely different when plotted. Always chart your data.' },
  { cat: 'Data', text: 'SQL was born at IBM in the 1970s as SEQUEL, and it is still one of the most used languages in data today.' },
  { cat: 'Financial Modelling', text: 'In a DCF, the terminal value often makes up more than half of the total valuation. Small changes to the long-term growth rate move everything.' },
  { cat: 'Financial Modelling', text: 'The Rule of 72: divide 72 by the annual return to estimate how many years it takes money to double. At 8%, about 9 years.' },
  { cat: 'Financial Modelling', text: 'A 2010 paper on government debt and growth had a spreadsheet error that left out five countries. A grad student found it in 2013.' },
  { cat: 'Financial Modelling', text: 'JPMorgan\'s 2012 "London Whale" losses of about $6 billion were linked partly to a risk model run in spreadsheets with a formula error.' },
  { cat: 'Dashboards', text: 'A "dashboard" was originally a board on horse-drawn carriages that stopped mud being dashed up by the horses\' hooves.' },
  { cat: 'Dashboards', text: 'Florence Nightingale\'s 1858 diagrams showed more soldiers died of preventable disease than wounds, and helped change army health policy.' },
  { cat: 'Dashboards', text: 'Charles Minard\'s 1869 chart of Napoleon\'s march on Moscow shows six variables in one picture. It is often called the best statistical graphic ever drawn.' },
  { cat: 'Dashboards', text: 'DAX, the formula language behind Power BI, first shipped in 2010 with Power Pivot for Excel.' },
  { cat: "Consulting framework", q: "What does MECE mean?", text: "Mutually Exclusive, Collectively Exhaustive: split a problem into buckets that don't overlap and together cover everything." },
  { cat: "Consulting framework", q: "What is an issue tree?", text: "A big question broken into smaller sub-questions, MECE at every level, so each branch can be tested with data." },
  { cat: "Consulting framework", q: "Profits are falling. Where do you start?", text: "The profit tree: Profit = Revenue − Costs. Revenue = Price × Volume; costs split into fixed and variable. Find which branch moved." },
  { cat: "Consulting framework", q: "What are Porter's Five Forces?", text: "Rivalry, threat of new entrants, threat of substitutes, buyer power and supplier power: together they show how attractive an industry is." },
  { cat: "Consulting framework", q: "What are the 3Cs?", text: "Company, Customers and Competitors, Kenichi Ohmae's lens for strategy: win where customer needs, your strengths and rivals' gaps meet." },
  { cat: "Consulting framework", q: "What is the 80/20 rule?", text: "The Pareto principle: roughly 80% of effects come from 20% of causes. In my K case, a few accounts drove most of the proxy cost." },
  { cat: "Consulting framework", q: "What is hypothesis-driven problem solving?", text: "Start with a best-guess answer early, then use data to prove it or kill it, instead of boiling the ocean." },
  { cat: "Consulting framework", q: "Top-down or bottom-up market sizing?", text: "Top-down starts from the total market and narrows it; bottom-up multiplies units by price from the ground up. Good answers do both and compare." },
  { cat: "Consulting framework", q: "What is the BCG growth-share matrix?", text: "Products plotted by market growth and relative share: Stars, Cash Cows, Question Marks and Dogs, to decide where to invest." },
  { cat: "Consulting framework", q: "How should a recommendation be structured?", text: "The Pyramid Principle: lead with the answer, then the supporting arguments, then the data. SCR (Situation, Complication, Resolution) sets it up." },
  { cat: "Consulting framework", q: "What does an LTV to CAC ratio tell you?", text: "Lifetime value of a customer divided by the cost to acquire them. Around 3:1 is a commonly cited healthy benchmark." },
  { cat: "Consulting framework", q: "What is the Ansoff matrix?", text: "Four growth paths: market penetration, market development, product development and diversification, from least to most risky." },
];

const pk = {
  zones: document.getElementById('pk-zones'),
  goal: document.getElementById('pk-goal'),
  keeper: document.getElementById('pk-keeper'),
  ball: document.getElementById('pk-ball'),
  banner: document.getElementById('pk-banner'),
  hint: document.getElementById('pk-hint'),
  fact: document.getElementById('pk-fact'),
  factTitle: document.getElementById('pk-fact-title'),
  factText: document.getElementById('pk-fact-text'),
  again: document.getElementById('pk-again'),
  goals: document.getElementById('pk-goals'),
  shots: document.getElementById('pk-shots'),
  facts: document.getElementById('pk-facts'),
};

if (pk.zones) {
  const state = { goals: 0, shots: 0, seen: new Set(), queue: [], busy: false };
  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const nextFact = () => {
    if (!state.queue.length) state.queue = shuffle(FACTS.map((_, i) => i));
    const i = state.queue.pop();
    state.seen.add(i);
    return FACTS[i];
  };
  const updateScore = () => {
    pk.goals.textContent = state.goals;
    pk.shots.textContent = state.shots;
    pk.facts.textContent = `${state.seen.size}/${FACTS.length}`;
  };
  updateScore();

  const showBanner = (text, isGoal) => {
    pk.banner.textContent = text;
    pk.banner.classList.toggle('goal', isGoal);
    pk.banner.classList.add('show');
  };

  const reset = () => {
    pk.ball.classList.remove('flying');
    pk.ball.style.removeProperty('--x');
    pk.ball.style.removeProperty('--y');
    pk.ball.style.removeProperty('--s');
    pk.keeper.style.transform = '';
    pk.banner.classList.remove('show');
    pk.zones.classList.remove('locked');
    pk.again.hidden = true;
    pk.hint.textContent = 'Aim anywhere in the goal. Corners are harder to save.';
    state.busy = false;
  };

  const shoot = (fx, fy) => {
    if (state.busy) return;
    state.busy = true;
    state.shots += 1;
    pk.zones.classList.add('locked');
    pk.hint.textContent = '';

    // Where the shot is aimed, as fractions of the goal (0 = left/top, 1 = right/bottom)
    const col = fx < 1 / 3 ? 0 : fx < 2 / 3 ? 1 : 2;
    const high = fy < 0.5;

    // Keeper guesses a side (slightly favours the corners) and a height
    const r = Math.random();
    const kCol = r < 0.38 ? 0 : r < 0.62 ? 1 : 2;
    const kHigh = Math.random() < 0.5;

    // Decide the outcome
    let outcome = 'goal';
    const nearPost = fx < 0.05 || fx > 0.95 || fy < 0.06;
    if (nearPost && Math.random() < 0.45) outcome = 'post';
    else if (kCol === col) {
      // Right side: the keeper usually gets there, unless it's in the top corner
      // or the keeper went the wrong height
      const topBin = high && (fx < 0.14 || fx > 0.86);
      const rightHeight = col === 1 || kHigh === high;
      const saveChance = topBin ? 0.45 : rightHeight ? 0.95 : 0.6;
      if (Math.random() < saveChance) outcome = 'saved';
    }

    // Keeper dive
    const gw = pk.goal.clientWidth;
    const dx = (kCol - 1) * gw * 0.32;
    const lift = kCol === 1 ? (kHigh ? -14 : 0) : (kHigh ? -22 : 4);
    const tilt = (kCol - 1) * (kHigh ? 62 : 80);
    pk.keeper.style.transform = `translateX(calc(-50% + ${dx}px)) translateY(${lift}%) rotate(${tilt}deg)`;

    // Ball flight: aim point in pitch coordinates
    const pitch = pk.goal.parentElement.getBoundingClientRect();
    const g = pk.goal.getBoundingClientRect();
    let tx = g.left - pitch.left + fx * g.width;
    let ty = g.top - pitch.top + fy * g.height;
    if (outcome === 'post') {
      tx = fx < 0.5 ? g.left - pitch.left - 30 : g.right - pitch.left + 30;
      ty = Math.max(ty - 40, 20);
    }
    if (outcome === 'saved') {           // parried back out
      ty = ty + 70;
      tx = tx + (Math.random() < 0.5 ? -60 : 60);
    }
    pk.ball.classList.add('flying');
    requestAnimationFrame(() => {
      pk.ball.style.setProperty('--x', `${tx}px`);
      pk.ball.style.setProperty('--y', `${ty}px`);
      pk.ball.style.setProperty('--s', outcome === 'saved' ? '0.75' : '0.6');
    });

    setTimeout(() => {
      if (outcome === 'goal') {
        state.goals += 1;
        const net = pk.goal.querySelector('.pk-net');
        net.classList.remove('ripple'); void net.offsetWidth; net.classList.add('ripple');
        showBanner('GOAL!', true);
        const f = nextFact();
        pk.factTitle.textContent = f.q ? f.q : `${f.cat} fact`;
        pk.factText.textContent = f.q ? `Answer: ${f.text}` : f.text;
        const catEl = document.getElementById("pk-fact-cat"); if (catEl) catEl.textContent = f.q ? "Consulting framework Q&A" : "Fact unlocked";
        const badge = pk.fact.querySelector(".pkf-badge"); if (badge) badge.textContent = f.q ? "Q" : "✓";
        pk.fact.classList.remove('unlocked'); void pk.fact.offsetWidth; pk.fact.classList.add('unlocked');
      } else {
        showBanner(outcome === 'post' ? 'Off the post!' : 'Saved!', false);
        pk.hint.textContent = outcome === 'post' ? 'So close. Aim a little inside the frame.' : 'The keeper guessed right. Try another corner.';
      }
      updateScore();
      pk.again.hidden = false;
      pk.again.focus({ preventScroll: true });
    }, 600);
  };

  pk.zones.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const g = pk.goal.getBoundingClientRect();
    let fx, fy;
    if (e.detail === 0) {                 // keyboard: aim at the centre of that zone
      const z = Number(btn.dataset.zone);
      fx = (z % 3) / 3 + 1 / 6 + (Math.random() - 0.5) * 0.12;
      fy = z < 3 ? 0.28 : 0.74;
    } else {
      fx = (e.clientX - g.left) / g.width;
      fy = (e.clientY - g.top) / g.height;
    }
    shoot(Math.min(Math.max(fx, 0.02), 0.98), Math.min(Math.max(fy, 0.04), 0.96));
  });
  pk.again.addEventListener('click', reset);
}

// ---------- Bottom ball timeline ----------
(() => {
  const svg = document.getElementById('pb'); if (!svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const track = document.getElementById('pb-track'), turf = document.getElementById('pb-turf'), chalk = document.getElementById('pb-chalk');
  const ball = document.getElementById('pb-ball'), played = document.getElementById('pb-played-rect');
  const net = document.getElementById('pb-netbox'), goalTxt = document.getElementById('pb-goal');
  const STOPS = [['top', 'Kick-off'], ['journey', 'Journey'], ['numbers', 'Numbers'], ['work', 'Products'], ['case', 'Case study'], ['pitch', 'Beyond'], ['contact', 'Goal']]
    .filter(([id]) => document.getElementById(id));
  const W = innerWidth < 700 ? 640 : 1440;           // a shorter pitch on phones keeps the ball a usable size
  svg.setAttribute("viewBox", `0 0 ${W} 118`);
  const x0 = W < 1000 ? 36 : 60, x1 = W - (W < 1000 ? 96 : 120), Y = 66, pts = [];
  for (let i = 0; i <= 60; i++) { const t = i / 60; pts.push([x0 + (x1 - x0) * t, Y + Math.sin(t * Math.PI * 3) * 16 * (1 - t * .6)]); }
  const d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L');
  [track, turf, chalk].forEach((p) => p.setAttribute('d', d));
  const len = track.getTotalLength(), end = track.getPointAtLength(len);
  document.getElementById('pb-frame').setAttribute('d', `M${end.x + 6} ${end.y + 22} V${end.y - 22} H${end.x + 40} V${end.y + 22}`);
  net.setAttribute('x', end.x + 6); net.setAttribute('y', end.y - 22); net.setAttribute('width', 34); net.setAttribute('height', 44);
  goalTxt.setAttribute('x', end.x - 14); goalTxt.setAttribute('y', end.y - 26);

  const stopT = STOPS.map((_, i) => i / (STOPS.length - 1));
  const marks = document.getElementById('pb-marks');
  const markEls = STOPS.map(([id, name], i) => {
    const pt = track.getPointAtLength(len * stopT[i] * 0.985), up = i % 2 === 0;
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'pb-hit'); g.setAttribute('role', 'link'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', `Go to ${name}`);
    g.innerHTML = `<circle class="pb-dot" cx="${pt.x}" cy="${pt.y}" r="11"/><text class="pb-num" x="${pt.x}" y="${pt.y}">0${i + 1}</text><text class="pb-label" x="${pt.x}" y="${up ? pt.y - 22 : pt.y + 32}" text-anchor="middle">${name}</text>`;
    const go = () => { const el = document.getElementById(id); glide.to(id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY); };
    g.addEventListener('click', go); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    marks.append(g); return g;
  });

  // Progress follows the real section positions, so each marker lights up as its section arrives
  const progress = () => {
    const y = viewY + innerHeight * 0.35, maxY = rectOf(document.body).height - innerHeight;
    const tops = STOPS.map(([id], i) => (i === 0 ? 0 : rectOf(document.getElementById(id)).top + viewY));
    if (viewY >= maxY - 4) return 1;
    for (let i = tops.length - 1; i >= 0; i--) {
      if (y >= tops[i]) {
        if (i === tops.length - 1) return 1;
        const f = Math.min((y - tops[i]) / Math.max(tops[i + 1] - tops[i], 1), 1);
        return stopT[i] + (stopT[i + 1] - stopT[i]) * f;
      }
    }
    return 0;
  };
  let scored = false, lastP = -1;
  const update = () => {
    const p = progress(); if (Math.abs(p - lastP) < .00002) return; lastP = p;
    const at = len * p * 0.985, pt = track.getPointAtLength(at);
    ball.setAttribute('x', pt.x - 17); ball.setAttribute('y', pt.y - 19);
    ball.setAttribute('transform', `rotate(${(at / (Math.PI * 34)) * 360} ${pt.x} ${pt.y - 2})`);
    played.setAttribute('width', pt.x);
    markEls.forEach((g, i) => {
      const done = p >= stopT[i] - 0.001, here = done && (i === markEls.length - 1 || p < stopT[i + 1]);
      g.querySelector('.pb-dot').classList.toggle('done', done); g.querySelector('.pb-num').classList.toggle('done', done);
      const lab = g.querySelector('.pb-label'); lab.classList.toggle('done', done); lab.classList.toggle('here', here);
    });
    const goal = p > 0.985;
    if (goal && !scored) { scored = true; goalTxt.classList.add('on'); net.classList.remove('shake'); void net.getBBox(); net.classList.add('shake'); }
    if (!goal && scored) { scored = false; goalTxt.classList.remove('on'); }
  };
  glide.on(update);
  update();
})();


// ---------- Numbers: a gold chart draws itself behind each figure ----------
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 1000, H = 500;
  const line = (pts) => 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L');
  const walk = (n, y0, y1, wob, x0 = 0, x1 = W, seed = 1) => Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), s = Math.sin(i * 1.7 + seed) * wob + Math.sin(i * .6 + seed * 2) * wob * .6;
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + (i && i < n - 1 ? s : 0)];
  });
  const grid = () => Array.from({ length: 6 }, (_, i) => `<line class="g" x1="0" x2="${W}" y1="${40 + i * 84}" y2="${40 + i * 84}"/>`).join('');
  const area = (pts) => line(pts) + ` L${W} ${H} L0 ${H} Z`;
  const build = {
    up: () => { const p = walk(14, 430, 70, 22, 0, W, 2); return `${grid()}<path class="ar" d="${area(p)}"/><path class="ln" pathLength="1" d="${line(p)}"/><circle class="dot" cx="${p.at(-1)[0] - 6}" cy="${p.at(-1)[1]}" r="9"/>`; },
    forecast: () => { const a = walk(9, 400, 230, 18, 0, 600, 4), f = walk(6, 230, 90, 6, 600, W, 1);
      const band = line(f.map(([x, y], i) => [x, y - i * 14])) + ' L' + f.slice().reverse().map(([x, y], i) => `${x.toFixed(1)} ${(y + (f.length - 1 - i) * 14).toFixed(1)}`).join(' L') + ' Z';
      return `${grid()}<path class="band" d="${band}"/><path class="ln" pathLength="1" d="${line(a)}"/><path class="ln fc" pathLength="1" d="${line(f)}"/><line class="now" x1="600" x2="600" y1="20" y2="${H}"/><text class="lbl" x="612" y="40">FORECAST</text><text class="lbl" x="20" y="40">ACTUALS</text>`; },
    down: () => { const p = walk(12, 110, 330, 16, 0, W, 3); return `${grid()}<path class="ar" d="${area(p)}"/><path class="ln" pathLength="1" d="${line(p)}"/><circle class="dot red" cx="${p.at(-1)[0] - 6}" cy="${p.at(-1)[1]}" r="9"/>`; },
    bars: () => { const n = 10, bw = W / n * .62; return grid() + Array.from({ length: n }, (_, i) => { const h = 380 * (1 - i * .055), x = i * (W / n) + (W / n - bw) / 2; return `<rect class="bar" style="--k:${i}" x="${x.toFixed(1)}" y="${H - h}" width="${bw.toFixed(1)}" height="${h}" rx="4"/>`; }).join(''); },
    tiles: () => { let out = ''; for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) { const k = r * 5 + c, x = 30 + c * 192, y = 60 + r * 220, sp = walk(6, 150, 70, 14, 16, 160, k).map(([a, b]) => [x + a, y + b]);
      out += `<g class="tile" style="--k:${k}"><rect x="${x}" y="${y}" width="176" height="190" rx="12"/><path d="${line(sp)}"/><rect class="kpi" x="${x + 16}" y="${y + 18}" width="${50 + (k * 13) % 60}" height="12" rx="6"/></g>`; } return out; },
  };
  document.querySelectorAll('.nb-it[data-shape]').forEach((it) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'nb-chart ' + it.dataset.shape); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<defs><linearGradient id="nbg-${it.dataset.shape}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3cf8f" stop-opacity=".35"/><stop offset="1" stop-color="#e3cf8f" stop-opacity="0"/></linearGradient></defs>` + build[it.dataset.shape]();
    svg.querySelectorAll('.ar').forEach((a) => a.setAttribute('fill', `url(#nbg-${it.dataset.shape})`));
    it.prepend(svg);
  });
})();

// ---------- Team sheet: cards drop in, tap a card to see where the skill was used ----------
(() => {
  const ts = document.querySelector('.ts'); if (!ts) return;
  const note = document.getElementById('pitch-note'), pos = ts.querySelectorAll('.pos');
  pos.forEach((b, i) => b.style.setProperty('--k', i));
  new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { ts.classList.add('in'); o.disconnect(); } }), { threshold: .25 }).observe(ts);
  const def = note.textContent;
  const show = (btn) => { pos.forEach((p) => p.classList.toggle('on', p === btn)); note.innerHTML = ''; const b = document.createElement('b'); b.textContent = btn.querySelector('.nm').textContent + ': '; note.append(b, btn.dataset.note.replace(/^[^:]+:\s*/, '')); };
  pos.forEach((b) => ['mouseenter', 'focus', 'click'].forEach((ev) => b.addEventListener(ev, () => show(b))));
  ts.querySelector('.pitch-run').addEventListener('mouseleave', () => { if (document.activeElement?.classList.contains('pos')) return; pos.forEach((p) => p.classList.remove('on')); note.textContent = def; });
})();

// Everything on the pitch fits between the title and the note, so nothing needs its own scroller
(() => {
  const track = $('.tsr-track'), blocks = $$('.tsr .panel, .tsr-col'); if (!track) return;
  const fit = () => {
    const cs = getComputedStyle(track), room = track.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    blocks.forEach((p) => { p.style.zoom = 1; const h = p.offsetHeight; if (h > room) p.style.zoom = Math.max(.55, room / h).toFixed(3); });
    markGeo();
  };
  fit(); addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(fit);
})();

// Get every picture ready before its scene arrives, so nothing hitches on first view
addEventListener('load', () => setTimeout(async () => {
  for (const img of $$('.jb > img, .wk-shot img, .tv-track img')) { img.loading = 'eager'; try { await img.decode(); } catch (e) {} }
}, 1200));
