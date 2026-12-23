// =========================================================
// Rahul Arora · cinematic scroll story
// =========================================================
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
// ---------- Glide: the page eases to where you scroll, and the scenes ease a touch behind it ----------
let viewY = scrollY;                       // the eased position every scene animates from
const glide = (() => {
  let pos = scrollY, target = scrollY, active = false, tween = null, running = false, last = 0;
  const subs = [];
  const maxY = () => document.documentElement.scrollHeight - innerHeight;
  const frame = (now) => {
    const dt = Math.min(50, Math.max(1, now - last)); last = now;
    if (tween) {
      const t = clamp((now - tween.t0) / tween.d), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      pos = tween.from + (tween.to - tween.from) * e; target = pos; scrollTo(0, pos);
      if (t >= 1) { tween = null; active = false; }
    } else if (active) {
      pos += (target - pos) * (1 - Math.exp(-dt / 170));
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
  const stop = () => { tween = null; active = false; pos = target = scrollY; };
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
    target = clamp(target + e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1), 0, maxY());
    wake();
  }, { passive: false });
  ['touchstart', 'pointerdown', 'keydown'].forEach((n) => addEventListener(n, () => { if (active || tween) stop(); }, { passive: true }));
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { stop(); wake(); });
  return {
    on: (f) => subs.push(f), wake,
    to: (y) => {
      y = clamp(y, 0, maxY());
      if (reduceMotion) { scrollTo(0, y); return; }
      active = false; pos = scrollY; tween = { from: pos, to: y, t0: performance.now(), d: clamp(500 + Math.abs(y - pos) * .12, 700, 1800) }; wake();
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

// ---------- Matchday sound: every sound is built in the browser, no audio files ----------
const soundBtn = $('#sound-btn');
const sfx = (() => {
  const AC = window.AudioContext || window.webkitAudioContext, OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let ctx = null, out = null, wet = null, bedGain = null, chantTimer = 0, on = false, ready = null;
  const buf = {};
  const R = (lo, hi) => lo + Math.random() * (hi - lo);
  const noise = (c, sec) => { const b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  const filt = (c, type, f, q = 1) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  // Mouth shapes: formant frequencies for "oh", "ah", "eh"
  const VOWELS = [[430, 820, 2500], [720, 1150, 2600], [540, 1700, 2500]];

  // A crowd is many separate voices spread left to right, each with its own pitch, vowel and rhythm
  const crowd = (sec, voices, excited) => {
    const sr = 32000, c = new OC(2, Math.ceil(sec * sr), sr), sum = c.createGain(); sum.connect(c.destination);
    const hats = VOWELS.map((v) => [-.75, 0, .75].map((pan) => {
      const inp = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (pn.pan) pn.pan.value = pan;
      v.forEach((f, i) => { const b = filt(c, 'bandpass', f, 5 + i * 2), g = c.createGain(); g.gain.value = [1, .6, .22][i]; inp.connect(b).connect(g).connect(pn); });
      pn.connect(sum); return inp;
    }));
    for (let i = 0; i < voices; i++) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth';
      const f0 = (Math.random() < .75 ? R(105, 190) : R(200, 310)) * (excited ? 1.45 : 1); o.detune.value = R(-40, 40);
      g.gain.value = 0;
      const v = excited ? (Math.random() < .75 ? 1 : 0) : Math.floor(Math.random() * 3);
      o.connect(g).connect(hats[v][i % 3]);
      if (excited) {
        const st = R(0, .35), hold = R(1.4, sec - 1.6), lv = R(.5, 1);
        o.frequency.setValueAtTime(f0 * .75, 0); o.frequency.linearRampToValueAtTime(f0 * R(1.05, 1.25), st + .5); o.frequency.linearRampToValueAtTime(f0 * .8, st + hold + 1);
        g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(lv, st + R(.12, .4)); g.gain.setValueAtTime(lv, st + hold); g.gain.linearRampToValueAtTime(0, Math.min(sec, st + hold + 1.2));
      } else {
        // Chatter: short phrases of syllables with gaps between them
        let t = R(0, 2); o.frequency.setValueAtTime(f0, 0);
        while (t < sec - .6) {
          for (let n = Math.floor(R(3, 9)); n > 0 && t < sec - .4; n--) { const d = R(.1, .24), lv = R(.25, 1); o.frequency.linearRampToValueAtTime(f0 * R(.88, 1.18), t + d * .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lv, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d); t += d + R(.01, .06); }
          t += R(.4, 2.2);
        }
      }
      o.start();
    }
    // Air: the far side of the ground
    const n = c.createBufferSource(), ng = c.createGain(); n.buffer = noise(c, 3); n.loop = true;
    if (excited) { ng.gain.setValueAtTime(0, 0); ng.gain.linearRampToValueAtTime(3.2, .5); ng.gain.setValueAtTime(3.2, sec * .45); ng.gain.linearRampToValueAtTime(0, sec); } else ng.gain.value = .5;
    n.connect(filt(c, 'bandpass', excited ? 1300 : 520, .5)).connect(ng).connect(sum); n.start();
    return c.startRendering();
  };
  // Even out loudness; optionally fold the tail over the start so the loop has no seam
  const finish = (b, level, fold) => {
    const n = b.length, f = Math.floor((fold || 0) * b.sampleRate), r = ctx.createBuffer(2, n - f, b.sampleRate); let e = 0;
    for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch), y = r.getChannelData(ch); for (let i = 0; i < n - f; i++) { let v = x[i]; if (i < f) { const k = i / f; v = v * Math.sqrt(k) + x[n - f + i] * Math.sqrt(1 - k); } y[i] = v; e += v * v; } }
    const k = level / Math.sqrt(e / (2 * (n - f)) || 1); for (let ch = 0; ch < 2; ch++) { const y = r.getChannelData(ch); for (let i = 0; i < y.length; i++) y[i] *= k; }
    return r;
  };
  const setup = () => {
    if (ready || !AC || !OC) return ready;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = 0;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .25;
    out.connect(lim).connect(ctx.destination);
    // Stadium echo
    const sr = ctx.sampleRate, ir = ctx.createBuffer(2, Math.floor(sr * 2.4), sr);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * (.55 - .4 * t / 2.4); d[i] = lp * Math.exp(-t * 2.6); } }
    const rev = ctx.createConvolver(); rev.buffer = ir; wet = ctx.createGain(); wet.gain.value = 1; wet.connect(rev).connect(out);
    bedGain = ctx.createGain(); bedGain.gain.value = 0; bedGain.connect(out); const s = ctx.createGain(); s.gain.value = .35; bedGain.connect(s).connect(wet);
    ready = Promise.all([crowd(17, 70, false), crowd(5.5, 90, true)]).then(([m, r]) => {
      buf.bed = finish(m, .07, 2); buf.roar = finish(r, .16);
      const src = ctx.createBufferSource(); src.buffer = buf.bed; src.loop = true; src.connect(bedGain); src.start();
      bedGain.gain.setTargetAtTime(1, ctx.currentTime, .8);
    });
    return ready;
  };
  const play = (b, { gain = 1, send = .4, rate = 1, at = 0, type, f, q } = {}) => {
    const s = ctx.createBufferSource(), g = ctx.createGain(), w = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; w.gain.value = send;
    let n = s; if (type) n = s.connect(filt(ctx, type, f, q)); n.connect(g); g.connect(out); g.connect(w).connect(wet); s.start(ctx.currentTime + at); return g;
  };
  const live = () => ctx && on;
  // A short burst of filtered noise or a falling tone, the two building blocks for hits
  const hit = (at, f, q, dur, gain, send, type = 'bandpass') => { const t = ctx.currentTime + at, g = play(buf.n || (buf.n = noise(ctx, 1)), { gain: 0, send, at, type, f, q }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + dur); };
  const thump = (at, from, to, dur, gain, send = .3) => { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), w = ctx.createGain(); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur * .6); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); w.gain.value = send; o.connect(g); g.connect(out); g.connect(w).connect(wet); o.start(t); o.stop(t + dur); };
  const api = {
    // Referee's whistle: two close tones fluttering, as the pea spins
    whistle: () => { if (!live()) return; [[0, .16], [.24, .62]].forEach(([at, d]) => { const t = ctx.currentTime + at, g = ctx.createGain(), w = ctx.createGain(), fl = ctx.createOscillator(), fa = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .02); g.gain.setValueAtTime(.05, t + d - .05); g.gain.linearRampToValueAtTime(0, t + d); fl.frequency.value = 34; fa.gain.value = 90; fl.connect(fa);
      [2780, 2960].forEach((f) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; fa.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + d); }); fl.start(t); fl.stop(t + d); w.gain.value = .5; g.connect(out); g.connect(w).connect(wet); }); },
    roar: (gain = 1) => { if (live()) ready.then(() => { if (live()) play(buf.roar, { gain, send: .5, rate: R(.95, 1.05) }); }); },
    kick: () => { if (!live()) return; thump(0, 170, 52, .2, .55, .2); hit(0, 1900, .8, .05, .35, .2); },
    net: () => { if (live()) { hit(0, 3800, .7, .32, .16, .3); hit(.05, 2300, .8, .25, .1, .3); } },
    post: () => { if (live()) [610, 1480, 2590].forEach((f, i) => { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.16 / (i + 1), t); g.gain.exponentialRampToValueAtTime(.0001, t + .9 - i * .2); o.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + 1); }); },
    // "Ohhh": the roar slowed and darkened
    groan: () => { if (live()) ready.then(() => { const t = ctx.currentTime, g = play(buf.roar, { gain: 0, send: .5, rate: .62, type: 'lowpass', f: 750, q: .7 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1, t + .3); g.gain.linearRampToValueAtTime(0, t + 2.2); }); },
    // Terrace rhythm: a drum, answered by hundreds of hands
    chant: (rounds = 3) => { if (!live()) return; const b = .27; for (let r = 0; r < rounds; r++) { const s = r * b * 8; [0, 2, 4, 5, 6].forEach((k) => { thump(s + k * b, 105, 48, .3, .16, .7); for (let i = 0; i < 9; i++) hit(s + k * b + R(0, .05), R(900, 2100), 1.2, .07, .035, .8); }); } },
    set: (v) => {
      on = v; if (v) { setup(); if (ctx) ctx.resume(); } if (!ctx) return;
      out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, v ? .3 : .15);
      clearTimeout(chantTimer); const next = () => { chantTimer = setTimeout(() => { if (!document.hidden) api.chant(Math.random() < .5 ? 2 : 3); next(); }, R(20000, 36000)); }; if (v) next();
    },
    buf,
  };
  // Go quiet when the visitor switches tab
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });
  return api;
})();
let playing = false;
const cheer = () => sfx.roar();
const setSound = (on) => {
  playing = on; sfx.set(on); if (on) sfx.whistle();
  soundBtn.classList.toggle('on', on); soundBtn.setAttribute('aria-pressed', on); $('.sound-txt', soundBtn).textContent = on ? 'Sound on' : 'Sound off';
};
soundBtn.addEventListener('click', () => { setSound(!playing); if (playing) setTimeout(cheer, 700); });
window.raCheer = cheer; window.raSfx = sfx;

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
  const N = innerWidth < 700 ? 520 : 950;
  const golds = ['#c9b37a', '#b89a55', '#e3cf8f', '#a8884a', '#f0de9e', '#d6bd78'];
  const flakes = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * 2.399963;
    const a = Math.random() * Math.PI * 2, d = 1.4 + Math.random() * 1.6;
    flakes.push({ x: Math.cos(th) * rad, y, z: Math.sin(th) * rad, s: 3 + Math.random() * 5, r: Math.random() * Math.PI, c: golds[i % golds.length],
      j: .9 + Math.random() * .2, d: 1.5 + Math.random() * 3.5, spin: (Math.random() - .5) * 4, sx: Math.cos(a) * d, sy: Math.sin(a) * d, lag: Math.random() * .5 });
  }
  let W = 0, H = 0, dpr = 1;
  const size = () => { dpr = Math.min(1.5, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  let rot = 0, last = performance.now(), tx = 0, ty = 0; const out = flakes.map((f) => ({ x: 0, y: 0, z: 0, f }));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const draw = (now) => {
    const dt = Math.min(50, now - last); last = now;
    if (ballOn) {
      if (!reduceMotion) rot += dt * .00025 * (1 + burst * 3 + (1 - asm) * 4);
      asm = reduceMotion ? asmTo : asm + (asmTo - asm) * (1 - Math.exp(-dt / 120)); tx += (mx - tx) * (1 - Math.exp(-dt / 140)); ty += (my - ty) * (1 - Math.exp(-dt / 140));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      // Ball sits in the space above the name, never behind it
      const nameTop = H - (innerWidth <= 900 ? 82 : 104) - Math.min(W * .15, H * .19) * .9;
      const R = Math.min(W * (W < 700 ? .34 : .24), (nameTop - 80) * .46), cx = W / 2, cy = Math.max(R + 70, (nameTop + 40) / 2 + 10);
      if (Math.abs(R - (cv._r || 0)) > .5 || Math.abs(cy - (cv._y || 0)) > .5) { cv._r = R; cv._y = cy; open.style.setProperty('--br', R.toFixed(1)); open.style.setProperty('--by', cy.toFixed(1)); open.style.setProperty('--bx', cx.toFixed(1)); }
      const ry = rot + tx * .6, rx = .25 + ty * .4, cyR = Math.cos(ry), syR = Math.sin(ry), cxR = Math.cos(rx), sxR = Math.sin(rx);
      for (const o of out) {
        const f = o.f;
        let x = f.x * cyR - f.z * syR, z = f.x * syR + f.z * cyR, y = f.y * cxR - z * sxR; z = f.y * sxR + z * cxR;
        const k = f.j + burst * f.d, a = ease(clamp((asm - f.lag * (1 - asm)) / (1 - f.lag * .5)));
        const ox = (x * k) * a + f.sx * (1 - a), oy = (y * k) * a + f.sy * (1 - a), oz = z * k * a;
        o.x = ox; o.y = oy; o.z = oz;
      }
      out.sort((p, q) => p.z - q.z);
      for (const { x, y, z, f } of out) {
        const persp = 2.6 / Math.max(1.2, 2.6 - z * .9), al = clamp((.35 + (z + 1) * .4) * (1 - burst * 1.05));
        if (al <= .01) continue;
        const px = cx + x * R * persp, py = cy + y * R * persp, w = Math.min(14, f.s * persp * (W < 700 ? .8 : 1));
        const an = f.r + rot * f.spin + burst * f.spin * 2, c = Math.cos(an) * dpr, n = Math.sin(an) * dpr;
        ctx.globalAlpha = al; ctx.fillStyle = f.c; ctx.setTransform(c, n, -n, c, px * dpr, py * dpr); ctx.fillRect(-w / 2, -w / 3, w, w * .66);
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

// Loader → "Ready for kick-off?" → enter
(() => {
  const pct = $('#st-pct'), load = $('#st-load'), enterBox = $('#st-enter');
  const reveal = () => { open.classList.add('on'); };
  const unlock = (withSound) => {
    try { sessionStorage.setItem('ra-entered', '1'); } catch (e) {}
    if (withSound) { setSound(true); setTimeout(() => { cheer(); sfx.chant(2); }, 800); }
    enterBox.hidden = true; document.body.classList.remove("locked"); reveal(); requestAnimationFrame(() => window.raTick && window.raTick());
  };
  let seen = false; try { seen = sessionStorage.getItem('ra-entered') === '1'; } catch (e) {}
  if (seen || new URLSearchParams(location.search).has('skipintro')) { asm = asmTo = 1; load.classList.add('done'); unlock(false); return; }
  let p = 0, loaded = document.readyState === 'complete';
  addEventListener('load', () => { loaded = true; });
  const step = () => {
    p = Math.min(100, p + (loaded ? 1.6 : (p < 88 ? 1.2 : 0)));
    asmTo = p / 100; pct.textContent = Math.round(p); load.style.setProperty("--lp", (p / 100).toFixed(3));
    if (p < 100) return setTimeout(step, reduceMotion ? 5 : 30);
    load.classList.add('done'); reveal();
    setTimeout(() => { enterBox.hidden = false; $('#enter-sound').focus({ preventScroll: true }); }, 700);
  };
  step();
  $('#enter-sound').addEventListener('click', () => unlock(true));
  $('#enter-quiet').addEventListener('click', () => unlock(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('locked') && asmTo >= 1) unlock(false); });
})();
// Stagger the letters of the name
$$('.st-name .w').forEach((w, wi) => [...w.children].forEach((i, n) => { i.style.transitionDelay = `${(n + wi * 5) * .06}s`; }));

// =========================================================
// Scene wiring
// =========================================================
const words = $$('.st-manifesto .lw'), cities = $$('.st-cities span');
const jr = $('#journey'), chs = $$('.jr-ch'), jrBtns = $$('.jr-nav button'), jrSticky = $('.jr-sticky');
chs.forEach((c) => c.style.setProperty('--cc', c.dataset.c));
const jumpTo = (sec, frac) => { const top = sec.getBoundingClientRect().top + scrollY; glide.to(top + (sec.offsetHeight - innerHeight) * frac); };
jrBtns.forEach((b) => b.addEventListener('click', () => jumpTo(jr, (+b.dataset.ch + .55) / chs.length)));

const nb = $('#numbers'), nbItems = $$('.nb-it'), nbFlag = $$('.nb-flag i'), nbI = $('#nb-i');
const fmt = (it, t) => { const to = +it.dataset.to, v = Math.round(to * t); return `${it.dataset.pre}${v}${it.dataset.suf}`; };
const tk = $('#toolkit'), wk = $('#work'), wkPs = $$('.wk-p');
const cs = $('#case'), csS = $$('.cs-s'), csBars = $$('.cs-bar');
const mdRows = $$('.md-row'), mdNote = $('.md-note'), bdRows = $$('.bd-row');
const drift = $('.drift'), tv = $('#travel'), ct = $('#contact'), ctLit = $('.ct-in .lit'), ctBig = $('.ct-big');
const navLinks = $$('.bar-nav a'), navTargets = navLinks.map((a) => $(a.getAttribute('href')));

const manifesto = $('.st-manifesto'), tkTrack = $('.tsr-track'), tvTrack = $('.tv-track');
const tick = () => {
  const vh = innerHeight;
  // Opener
  { const p = progressOf(open); ballOn = inView(open);
    burst = seg(p, .3, .62) ** 1.6;
    sv(open, '--nd', seg(p, .2, .42).toFixed(4));
    sv(open, '--dk', seg(p, .38, .56).toFixed(4));
    sv(open, '--mf', seg(p, .52, .62).toFixed(4));
    open.classList.toggle('dk', p > .47);
    litWords(manifesto, seg(p, .58, .94));
    cities.forEach((c, i) => c.classList.toggle('on', i <= Math.floor(p * cities.length * .999)));
    document.body.classList.toggle('on-opener', rectOf(open).bottom > vh * .5 && p < .5); }
  // Journey
  { const p = progressOf(jr), n = chs.length, f = clamp(p * n, 0, n - .0001), i = Math.floor(f), t = f - i, c = chs[i];
    chs.forEach((x, k) => x.classList.toggle('on', k === i)); jrBtns.forEach((x, k) => x.classList.toggle('on', k === i));
    if (jrSticky.dataset.ch !== String(i)) jrSticky.dataset.ch = i; sv(jrSticky, '--c', c.dataset.c); sv(jrSticky, '--c2', c.dataset.c2);
    sv(jrSticky, '--sy', (i === 1 ? seg(t, 0, .3) : 1).toFixed(4));
    sv(c, '--turn', seg(t, .02, .42).toFixed(4)); sv(c, '--wipe', seg(t, .12, .5).toFixed(4));
    sv(c, '--num', seg(t, .3, .55).toFixed(4)); sv(c, '--cap', seg(t, .38, .6).toFixed(4)); }
  // Numbers
  { const p = progressOf(nb), n = nbItems.length, f = clamp(p * n, 0, n - .0001), i = Math.floor(f), t = f - i;
    nbFlag.forEach((x, k) => sv(x, "--fl", seg(p, k * .04, .12 + k * .04).toFixed(4))); sv(nb, "--fl3", seg(p, .1, .2).toFixed(4));
    nbItems.forEach((it, k) => { it.classList.toggle('on', k === i); if (k === i) { const g = seg(t, 0, .45); sv(it, '--in', g.toFixed(4)); st($('b', it), fmt(it, g)); } });
    st(nbI, String(i + 1).padStart(2, '0')); }
  // Toolkit
  sv(tkTrack, '--p', progressOf(tk).toFixed(5));
  // Products
  { const p = progressOf(wk), n = wkPs.length, f = clamp(p * n, 0, n - .0001), i = Math.floor(f), t = f - i;
    wkPs.forEach((x, k) => x.classList.toggle('on', k === i)); const c = wkPs[i];
    sv(c, '--t', t.toFixed(4)); sv(c, '--in', seg(t, 0, .4).toFixed(4));
    sv(c, '--wipe', seg(t, .1, .45).toFixed(4)); sv(c, '--cap', seg(t, .3, .55).toFixed(4)); }
  // Case study
  { const p = progressOf(cs), f = clamp(p * 1.25 * 4, 0, 3.9999), i = Math.floor(f), t = f - i;
    csS.forEach((x, k) => { x.classList.toggle('on', k === i); if (k === i) sv(x, '--fill', seg(t, 0, .6).toFixed(4)); });
    const g = seg(p, .55, .9); csBars.forEach((b, k) => sv(b, '--g', seg(g, k * .25, .5 + k * .25).toFixed(4))); }
  // Method rows slide in from alternating sides
  mdRows.forEach((r) => { const b = rectOf(r); const v = seg(vh - b.top, 0, vh * .55); sv(r, '--in', v.toFixed(4)); r.classList.toggle('hit', b.top < vh * .5 && b.bottom > vh * .2); });
  { const b = rectOf(mdNote); litWords(mdNote, seg(vh - b.top, vh * .1, vh * .6)); }
  bdRows.forEach((r) => { const b = rectOf(r); r.classList.toggle('hit', b.top < vh * .55 && b.bottom > vh * .3); });
  if (drift) sv(drift, '--p', progressOf(drift).toFixed(4));
  sv(tvTrack, '--p', progressOf(tv).toFixed(5));
  { const b = rectOf(ct); litWords(ctLit, seg(vh - b.top, vh * .15, vh * .7)); sv(ctBig, '--in', seg(vh - b.top, vh * .4, vh * .85).toFixed(4)); if (b.top < vh * .4) burstOnce(); }
  // Top-bar highlight
  let cur = -1; navTargets.forEach((t, k) => { if (t && rectOf(t).top < vh * .5) cur = k; });
  navLinks.forEach((a, k) => a.classList.toggle('on', k === cur));
};
glide.on(() => tick());
addEventListener('resize', tick);

// ---------- Contact: gold confetti burst ----------
let burstDone = false;
function burstOnce() {
  if (burstDone || reduceMotion) return; burstDone = true; cheer();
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
    pk.ball.classList.add('flying'); sfx.kick();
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
        showBanner('GOAL!', true); sfx.net(); sfx.roar();
        const f = nextFact();
        pk.factTitle.textContent = f.q ? f.q : `${f.cat} fact`;
        pk.factText.textContent = f.q ? `Answer: ${f.text}` : f.text;
        const catEl = document.getElementById("pk-fact-cat"); if (catEl) catEl.textContent = f.q ? "Consulting framework Q&A" : "Fact unlocked";
        const badge = pk.fact.querySelector(".pkf-badge"); if (badge) badge.textContent = f.q ? "Q" : "✓";
        pk.fact.classList.remove('unlocked'); void pk.fact.offsetWidth; pk.fact.classList.add('unlocked');
      } else {
        showBanner(outcome === 'post' ? 'Off the post!' : 'Saved!', false); if (outcome === 'post') sfx.post(); else sfx.kick(); sfx.groan();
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
    if (goal && !scored) { scored = true; goalTxt.classList.add('on'); net.classList.remove('shake'); void net.getBBox(); net.classList.add('shake'); if (window.raCheer) window.raCheer(); }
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
  for (const img of $$('.jr-img, .wk-shot img, .tv-track img')) { img.loading = 'eager'; try { await img.decode(); } catch (e) {} }
}, 1200));
