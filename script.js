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
        pk.factTitle.textContent = `${f.cat} fact`;
        pk.factText.textContent = f.text;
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
