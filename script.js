// Fade sections in as they scroll into view
const reveals = document.querySelectorAll('.reveal');
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
reveals.forEach((el) => revealObserver.observe(el));

// Count big numbers up from zero the first time they appear
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const counters = document.querySelectorAll('[data-count]');
const countObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    countObserver.unobserve(el);
    if (reduceMotion) return;
    const target = Number(el.dataset.count);
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const duration = 1400;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + Math.round(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}, { threshold: 0.5 });
counters.forEach((el) => countObserver.observe(el));

// Header border once you scroll, and highlight the section you're in
const header = document.querySelector('.site-header');
const navLinks = document.querySelectorAll('.nav a.link');
const sections = [...navLinks].map((a) => document.querySelector(a.getAttribute('href')));
const onScroll = () => {
  header.classList.toggle('scrolled', window.scrollY > 10);
  let current = null;
  sections.forEach((s, i) => {
    if (s && s.getBoundingClientRect().top <= 120) current = i;
  });
  navLinks.forEach((a, i) => a.classList.toggle('active', i === current));
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Mobile menu
const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
});
nav.addEventListener('click', (e) => {
  if (e.target.closest('a')) {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }
});

// ---------- Player card: tilt and shine follow the pointer ----------
const playerCard = document.querySelector('.player-card');
if (playerCard && !reduceMotion) {
  playerCard.addEventListener('pointermove', (e) => {
    const r = playerCard.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    playerCard.style.setProperty('--ry', `${(px - 0.5) * 18}deg`);
    playerCard.style.setProperty('--rx', `${(0.5 - py) * 14}deg`);
    playerCard.style.setProperty('--mx', `${px * 100}%`);
    playerCard.style.setProperty('--my', `${py * 100}%`);
  });
  playerCard.addEventListener('pointerleave', () => {
    ['--rx', '--ry'].forEach((p) => playerCard.style.setProperty(p, '0deg'));
    playerCard.style.setProperty('--mx', '50%');
    playerCard.style.setProperty('--my', '30%');
  });
}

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

// ---------- Squad: hover or tap a player to see where the skill was used ----------
const pitchNote = document.getElementById('pitch-note');
const positions = document.querySelectorAll('.pos');
if (pitchNote && positions.length) {
  const defaultNote = pitchNote.textContent;
  const show = (btn) => {
    positions.forEach((p) => p.classList.toggle('on', p === btn));
    const name = btn.querySelector('.nm').textContent;
    const rest = btn.dataset.note.replace(/^[^:]+:\s*/, '');
    pitchNote.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = `${name}: `;
    pitchNote.append(b, rest);
  };
  positions.forEach((btn) => {
    btn.addEventListener('mouseenter', () => show(btn));
    btn.addEventListener('focus', () => show(btn));
    btn.addEventListener('click', () => show(btn));
  });
  document.querySelector('.pitch').addEventListener('mouseleave', () => {
    if (document.activeElement && document.activeElement.classList.contains('pos')) return;
    positions.forEach((p) => p.classList.remove('on'));
    pitchNote.textContent = defaultNote;
  });
}

// ---------- Stadium: walkout reveal, look switcher and auto-cycle ----------
const stadium = document.getElementById('stadium');
if (stadium) {
  const spin = document.getElementById('card-spin');
  const img = document.getElementById('pc-img');
  const looks = [...stadium.querySelectorAll('.look')];
  // preload all looks so the swap is instant
  looks.forEach((b) => { const p = new Image(); p.src = b.dataset.src; });
  const goLive = () => stadium.classList.add('live');
  const stageObs = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) { setTimeout(goLive, 200); stageObs.disconnect(); }
  }, { threshold: 0.3 });
  stageObs.observe(stadium);

  let current = 0, busy = false, auto = null;
  const show = (i) => {
    if (busy || i === current) return;
    busy = true;
    looks.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
    if (reduceMotion) { img.src = looks[i].dataset.src; current = i; busy = false; return; }
    spin.classList.remove('spin'); void spin.offsetWidth; spin.classList.add('spin');
    setTimeout(() => { img.src = looks[i].dataset.src; }, 420);          // swap while the card is edge-on
    setTimeout(() => { spin.classList.remove('spin'); current = i; busy = false; }, 950);
  };
  const stopAuto = () => { if (auto) { clearInterval(auto); auto = null; } };
  looks.forEach((b, i) => b.addEventListener('click', () => { stopAuto(); show(i); }));
  if (!reduceMotion) {
    setTimeout(() => {
      auto = setInterval(() => { if (!document.hidden) show((current + 1) % looks.length); }, 4500);
    }, 3500);
  }
}

// =========================================================
// Kick-off: loader → stadium entrance → site, plus stadium sound
// =========================================================
(() => {
  const ko = document.getElementById('kickoff');
  const soundBtn = document.getElementById('sound-btn');

  // ----- Stadium sound: a crowd murmur made in the browser (no file to download) -----
  let ctx = null, master = null, playing = false;
  const startCrowd = () => {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {           // pinkish noise = distant crowd
      const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * .1848) * .12; }
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = .6;
    const swell = ctx.createGain(); swell.gain.value = .7;
    const lfo = ctx.createOscillator(); lfo.frequency.value = .13; const lfoAmt = ctx.createGain(); lfoAmt.gain.value = .25;
    lfo.connect(lfoAmt).connect(swell.gain);
    src.connect(band).connect(swell).connect(master);
    src.start(); lfo.start();
  };
  const cheer = () => {                            // a short roar, e.g. on entry or a goal
    if (!ctx || !playing) return;
    const t = ctx.currentTime; master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(.32, t + .5); master.gain.linearRampToValueAtTime(.11, t + 3.2);
  };
  const setSound = (on) => {
    playing = on;
    if (on) { startCrowd(); if (ctx) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(.11, t + 1.2); } }
    else if (ctx) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + .5); }
    if (soundBtn) { soundBtn.classList.toggle('on', on); soundBtn.setAttribute('aria-pressed', on); soundBtn.querySelector('.sound-txt').textContent = on ? 'Sound on' : 'Sound off'; }
    try { sessionStorage.setItem('ra-sound', on ? '1' : '0'); } catch (e) {}
  };
  if (soundBtn) soundBtn.addEventListener('click', () => { setSound(!playing); if (playing) cheer(); });
  window.raCheer = cheer;                          // the bottom timeline calls this on a goal

  if (!ko) return;
  const params = new URLSearchParams(location.search);
  let seen = false; try { seen = sessionStorage.getItem('ra-entered') === '1'; } catch (e) {}
  if (seen || params.has('skipintro')) { ko.remove(); return; }

  document.body.classList.add('ko-lock');
  const pill = document.getElementById('ko-pill'), pct = document.getElementById('ko-pct');
  const load = document.getElementById('ko-load'), stadium = document.getElementById('ko-stadium');

  // Build the crowd once
  const svg = document.getElementById('ko-crowd'), NS = 'http://www.w3.org/2000/svg';
  const rows = [{ y: 150, s: .62, c: '#1a2246', cls: 'c' }, { y: 250, s: .8, c: '#131a38', cls: 'b' }, { y: 360, s: 1, c: '#0a0f24', cls: 'a' }];
  const kits = ['#1f7a4d', '#ffd76a', '#e2549a', '#3461e8', '#ffffff'];
  rows.forEach((r) => {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'row ' + r.cls);
    let html = `<rect x="0" y="${r.y + 18 * r.s}" width="1440" height="420" fill="${r.c}"/>`;
    for (let x = -20; x < 1460; x += 44 * r.s + Math.random() * 10) {
      const h = r.y - Math.random() * 14 * r.s, hd = 15 * r.s, roll = Math.random();
      html += `<circle cx="${x}" cy="${h}" r="${hd}" fill="${r.c}"/><rect x="${x - 22 * r.s}" y="${h + hd * .7}" width="${44 * r.s}" height="${60 * r.s}" rx="${14 * r.s}" fill="${r.c}"/>`;
      if (roll < .16) html += `<g class="scarf" style="animation-delay:${(-Math.random() * 1.2).toFixed(2)}s"><rect x="${x - 4 * r.s}" y="${h - 48 * r.s}" width="${8 * r.s}" height="${34 * r.s}" fill="${r.c}"/><rect x="${x - 26 * r.s}" y="${h - 58 * r.s}" width="${52 * r.s}" height="${12 * r.s}" rx="3" fill="${kits[Math.floor(Math.random() * kits.length)]}" opacity=".9"/></g>`;
      else if (roll < .26) html += `<circle class="flash" style="animation-delay:${(Math.random() * 2.6).toFixed(2)}s" cx="${x + 10 * r.s}" cy="${h - 22 * r.s}" r="${5 * r.s}" fill="#fff"/>`;
    }
    g.innerHTML = html; svg.append(g);
  });

  // Loader progress: runs to 90% on a timer, finishes when the page has loaded
  let p = 0, loaded = document.readyState === 'complete';
  window.addEventListener('load', () => { loaded = true; });
  const tick = () => {
    p = Math.min(p + (loaded ? 4 : (p < 90 ? 2.2 : 0)), 100);
    pill.style.setProperty('--p', p + '%'); pct.textContent = Math.round(p) + '%';
    if (p < 100) return setTimeout(tick, reduceMotion ? 5 : 28);
    setTimeout(() => { load.classList.add('out'); stadium.hidden = false; document.getElementById('ko-enter-sound').focus({ preventScroll: true }); }, 250);
  };
  tick();

  const enter = (withSound) => {
    try { sessionStorage.setItem('ra-entered', '1'); } catch (e) {}
    if (withSound) { setSound(true); cheer(); }
    ko.classList.add('gone'); document.body.classList.remove('ko-lock');
    setTimeout(() => ko.remove(), 700);
  };
  document.getElementById('ko-enter-sound').addEventListener('click', () => enter(true));
  document.getElementById('ko-enter-quiet').addEventListener('click', () => enter(false));
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && document.body.contains(ko)) { enter(false); document.removeEventListener('keydown', esc); } });
})();

// =========================================================
// Bottom ball timeline: the ball rolls toward goal as you scroll
// =========================================================
(() => {
  const svg = document.getElementById('pb'); if (!svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const track = document.getElementById('pb-track'), turf = document.getElementById('pb-turf'), chalk = document.getElementById('pb-chalk');
  const ball = document.getElementById('pb-ball'), played = document.getElementById('pb-played-rect');
  const net = document.getElementById('pb-netbox'), goalTxt = document.getElementById('pb-goal');
  const STOPS = [['top', 'Kick-off'], ['experience', 'Experience'], ['squad', 'Skills'], ['work', 'Work'], ['case-study', 'Case study'], ['contact', 'Goal']]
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
    const go = () => { const el = document.getElementById(id); window.scrollTo({ top: id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY - 80, behavior: reduceMotion ? 'auto' : 'smooth' }); };
    g.addEventListener('click', go); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    marks.append(g); return g;
  });

  // Progress follows the real section positions, so each marker lights up as its section arrives
  const progress = () => {
    const y = scrollY + innerHeight * 0.35, maxY = document.documentElement.scrollHeight - innerHeight;
    const tops = STOPS.map(([id], i) => (i === 0 ? 0 : document.getElementById(id).getBoundingClientRect().top + scrollY));
    if (scrollY >= maxY - 4) return 1;
    for (let i = tops.length - 1; i >= 0; i--) {
      if (y >= tops[i]) {
        if (i === tops.length - 1) return 1;
        const f = Math.min((y - tops[i]) / Math.max(tops[i + 1] - tops[i], 1), 1);
        return stopT[i] + (stopT[i + 1] - stopT[i]) * f;
      }
    }
    return 0;
  };
  let scored = false, ticking = false;
  const update = () => {
    ticking = false;
    const p = progress(), at = len * p * 0.985, pt = track.getPointAtLength(at);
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
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
  update();
})();

// =========================================================
// Day / night match toggle + crowd band above the footer
// =========================================================
(() => {
  const btn = document.getElementById('theme-btn');
  const apply = (dark) => {
    if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    if (btn) { btn.setAttribute('aria-pressed', dark); btn.setAttribute('aria-label', dark ? 'Switch to day match (light theme)' : 'Switch to night match (dark theme)'); }
    try { localStorage.setItem('ra-theme', dark ? 'dark' : 'light'); } catch (e) {}
  };
  if (btn) {
    btn.setAttribute('aria-pressed', document.documentElement.dataset.theme === 'dark');
    btn.addEventListener('click', () => apply(document.documentElement.dataset.theme !== 'dark'));
  }

  const svg = document.getElementById('stands'); if (!svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const kits = ['#1f7a4d', '#ffd76a', '#e2549a', '#3461e8', '#ffffff'];
  [{ y: 70, s: .7, cls: 'b', c: 'var(--stand-2, #c9c3b4)' }, { y: 128, s: 1, cls: 'a', c: 'var(--stand-1, #aaa391)' }].forEach((r) => {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'row ' + r.cls);
    let html = `<rect x="0" y="${r.y + 18 * r.s}" width="1440" height="200" fill="${r.c}"/>`;
    for (let x = -20; x < 1460; x += 44 * r.s + Math.random() * 10) {
      const h = r.y - Math.random() * 12 * r.s, hd = 15 * r.s, roll = Math.random();
      html += `<circle cx="${x}" cy="${h}" r="${hd}" fill="${r.c}"/><rect x="${x - 22 * r.s}" y="${h + hd * .7}" width="${44 * r.s}" height="${60 * r.s}" rx="${14 * r.s}" fill="${r.c}"/>`;
      if (roll < .14) html += `<g class="scarf" style="animation-delay:${(-Math.random() * 1.3).toFixed(2)}s"><rect x="${x - 4 * r.s}" y="${h - 44 * r.s}" width="${8 * r.s}" height="${30 * r.s}" fill="${r.c}"/><rect x="${x - 24 * r.s}" y="${h - 54 * r.s}" width="${48 * r.s}" height="${11 * r.s}" rx="3" fill="${kits[Math.floor(Math.random() * kits.length)]}"/></g>`;
      else if (roll < .22) html += `<circle class="flash" style="animation-delay:${(Math.random() * 3).toFixed(2)}s" cx="${x + 9 * r.s}" cy="${h - 20 * r.s}" r="${4.5 * r.s}" fill="#fff"/>`;
    }
    g.innerHTML = html; svg.append(g);
  });
})();

// =========================================================
// Story scenes: confetti ball opener, journey chapters, drift
// =========================================================
(() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const progressOf = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  // Split lit paragraphs into words
  document.querySelectorAll('[data-lit]').forEach((p) => {
    p.innerHTML = p.textContent.trim().split(/\s+/).map((w) => `<span class="lw">${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join(' ');
  });

  const open = document.getElementById('story');
  const jr = document.getElementById('journey');
  const drift = document.querySelector('.drift');
  const words = open ? [...open.querySelectorAll('.lw')] : [];
  const cities = open ? [...open.querySelectorAll('.st-cities span')] : [];

  // ---------- Gold confetti ball (canvas) ----------
  const cv = document.getElementById('st-ball');
  let burst = 0, ballVisible = false, mx = 0, my = 0;
  if (cv) {
    const ctx = cv.getContext('2d');
    const N = innerWidth < 700 ? 520 : 950;
    const golds = ['#c9b37a', '#b89a55', '#e3cf8f', '#a8884a', '#f0de9e', '#d6bd78'];
    const flakes = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * 2.399963;
      flakes.push({ x: Math.cos(th) * rad, y, z: Math.sin(th) * rad, s: 3 + Math.random() * 5, r: Math.random() * Math.PI, c: golds[i % golds.length],
        j: .9 + Math.random() * .2, d: 1.5 + Math.random() * 3.5, spin: (Math.random() - .5) * 4 });
    }
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    size(); addEventListener('resize', size);
    addEventListener('pointermove', (e) => { mx = (e.clientX / innerWidth - .5); my = (e.clientY / innerHeight - .5); }, { passive: true });
    let rot = 0, last = performance.now();
    const draw = (now) => {
      const dt = Math.min(50, now - last); last = now;
      if (ballVisible) {
        if (!reduceMotion) rot += dt * .00025 * (1 + burst * 3);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
        const R = Math.min(W, H) * (W < 700 ? .34 : .27), cx = W / 2, cy = H * .45;
        const ry = rot + mx * .6, rx = .25 + my * .4;
        const cyR = Math.cos(ry), syR = Math.sin(ry), cxR = Math.cos(rx), sxR = Math.sin(rx);
        const out = [];
        for (const f of flakes) {
          let x = f.x * cyR - f.z * syR, z = f.x * syR + f.z * cyR, y = f.y * cxR - z * sxR; z = f.y * sxR + z * cxR;
          const k = f.j + burst * f.d;
          out.push([x * k, y * k, z * k, f]);
        }
        out.sort((a, b) => a[2] - b[2]);
        for (const [x, y, z, f] of out) {
          const persp = 2.6 / (2.6 - z * .9);
          const px = cx + x * R * persp, py = cy + y * R * persp;
          const a = clamp((.35 + (z + 1) * .4) * (1 - burst * .9));
          if (a <= .01) continue;
          ctx.globalAlpha = a; ctx.fillStyle = f.c;
          ctx.save(); ctx.translate(px, py); ctx.rotate(f.r + rot * f.spin + burst * f.spin * 2);
          const s = f.s * persp * (W < 700 ? .8 : 1); ctx.fillRect(-s / 2, -s / 3, s, s * .66); ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  // Name rises when the opener comes into view
  if (open && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && open.classList.add('on')), { threshold: .25 }).observe(open);
    open.querySelectorAll('.st-name .w').forEach((w) => [...w.children].forEach((i, n) => { i.style.transitionDelay = `${(n + (w.previousElementSibling ? 5 : 0)) * .06}s`; }));
  } else if (open) open.classList.add('on');

  // ---------- Journey ----------
  const chs = jr ? [...jr.querySelectorAll('.jr-ch')] : [];
  const navBtns = jr ? [...jr.querySelectorAll('.jr-nav button')] : [];
  const sticky = jr && jr.querySelector('.jr-sticky');
  chs.forEach((c) => c.style.setProperty('--cc', c.dataset.c));
  navBtns.forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.ch, top = jr.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (jr.offsetHeight - innerHeight) * ((i + .55) / chs.length), behavior: reduceMotion ? 'auto' : 'smooth' });
  }));

  const tick = () => {
    if (open) {
      const p = progressOf(open);
      ballVisible = inView(open);
      burst = seg(p, .3, .62) ** 1.6;
      open.style.setProperty('--nd', seg(p, .26, .46).toFixed(3));
      open.style.setProperty('--dk', seg(p, .38, .56).toFixed(3));
      open.style.setProperty('--mf', seg(p, .52, .62).toFixed(3));
      open.classList.toggle('dk', p > .47);
      const lit = seg(p, .58, .94) * words.length;
      words.forEach((w, i) => w.classList.toggle('on', i < lit));
      cities.forEach((c, i) => c.classList.toggle('on', i <= Math.floor(p * cities.length * .999)));
    }
    if (jr) {
      const p = progressOf(jr), n = chs.length, f = clamp(p * n, 0, n - .0001), i = Math.floor(f), t = f - i;
      chs.forEach((c, k) => c.classList.toggle('on', k === i));
      navBtns.forEach((b, k) => b.classList.toggle('on', k === i));
      const c = chs[i];
      sticky.dataset.ch = i;
      sticky.style.setProperty('--c', c.dataset.c); sticky.style.setProperty('--c2', c.dataset.c2);
      sticky.style.setProperty('--sy', (i === 0 ? seg(t, 0, .3) : 1).toFixed(3));
      c.style.setProperty('--turn', seg(t, .02, .42).toFixed(3));
      c.style.setProperty('--wipe', seg(t, .12, .5).toFixed(3));
      c.style.setProperty('--num', seg(t, .3, .55).toFixed(3));
      c.style.setProperty('--cap', seg(t, .38, .6).toFixed(3));
    }
    if (drift) drift.style.setProperty('--p', progressOf(drift).toFixed(4));
    const covers = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.top <= 1 && r.bottom >= innerHeight - 1; };
    document.body.classList.toggle("on-stage", (covers(open) && open.classList.contains("dk")) || covers(jr) || covers(drift));
  };
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; tick(); }); } }, { passive: true });
  addEventListener('resize', tick);
  tick();
})();
