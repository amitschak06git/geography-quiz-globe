const PALETTE = { NA: '#4f9bf5', SA: '#f77c7a', EU: '#ffc247', AF: '#5fd48d', AS: '#a878e8', OC: '#38d0bb', AN: '#e4ebf0' };
const INK = '#20343f', COAST = '#c9d6de', TARGET_COLOR = '#f5a623';
const LEVELS = { 1: 'Explorer', 2: 'Adventurer', 3: 'Globetrotter' };

// Verified, simple terrain facts for the original demo set — deliberately not extended to the full country
// list, since inventing facts for ~250 countries risks teaching a 5-7 year old something wrong. Unverified
// countries just get a plain "Yes! <Country>!" with no fact clause.
const FACTS = {
  604: 'Peru has the Andes Mountains and part of the Amazon rainforest.',
  250: 'France has the Alps mountains and a long Atlantic coast.',
  752: 'Sweden is covered in forests and thousands of lakes.',
  566: 'Nigeria has wide grassy plains called savanna.',
  356: 'India has the Himalaya, the tallest mountains on Earth.',
  392: 'Japan is a chain of mountainous islands.',
  36: 'Australia has a huge desert in the middle called the Outback.',
  124: 'Canada has the Rocky Mountains and countless lakes.',
};

function flagImg(id, cls) {
  const c = COUNTRY_DATA[id];
  if (!c || !c.iso2) return '';
  return `<img class="${cls}" src="https://flagcdn.com/w80/${c.iso2.toLowerCase()}.png" alt="${c.name} flag" loading="lazy">`;
}

const frame = document.getElementById('frame');
const canvas = document.getElementById('globe');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const toast = document.getElementById('toast');

let W = 0, H = 0, dpr = 1, baseScale = 1, scale = 1, rotate = [70, 10, 0];
const projection = d3.geoOrthographic().clipAngle(90);
const path = d3.geoPath(projection, ctx);

let countries = [], interiors = null, coast = null, targetId = null, foundIds = new Set();
// Natural Earth admin-0 ids for disputed/limited-recognition territories — kept visible, drawn dashed
// instead of merged into a neighbor or dropped. Extend as needed.
const DISPUTED = new Set([732, 158, 275, 895]); // Western Sahara, Taiwan, Palestine, Somaliland

const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');
const terrainCanvas = document.createElement('canvas');
terrainCanvas.width = terrainCanvas.height = 64;
(function paintTerrainTile() {
  const tctx = terrainCanvas.getContext('2d');
  const tones = ['rgba(120,90,50,0.5)', 'rgba(80,110,60,0.45)', 'rgba(160,130,80,0.4)', 'rgba(60,80,50,0.35)'];
  for (let i = 0; i < 90; i++) {
    tctx.fillStyle = tones[i % tones.length];
    const x = Math.random() * 64, y = Math.random() * 64, r = 1 + Math.random() * 2.4;
    tctx.beginPath(); tctx.ellipse(x, y, r, r * 0.6, Math.random() * Math.PI, 0, 2 * Math.PI); tctx.fill();
  }
})();

function resize() {
  const r = frame.getBoundingClientRect();
  W = r.width; H = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  baseScale = Math.min(W, H) / 2 * 0.92;
  scale = Math.max(scale, baseScale) || baseScale;
  projection.translate([W / 2, H / 2]).scale(scale).rotate(rotate);
  maskCanvas.width = Math.max(1, Math.round(W / 2)); maskCanvas.height = Math.max(1, Math.round(H / 2));
  draw();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, r = scale;

  const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#eef3f6'); grad.addColorStop(1, '#cfdce6');
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fillStyle = grad; ctx.fill();
  ctx.save(); ctx.shadowColor = 'rgba(120,150,170,0.5)'; ctx.shadowBlur = Math.max(4, r * 0.03);
  ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, 2 * Math.PI);
  ctx.strokeStyle = 'rgba(120,150,170,0.35)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();

  // Depth-shaded ocean: a blurred land silhouette lightens sea near coasts, leaving open water darker
  // farther from any coast — a distance-from-land proxy, not measured bathymetry.
  maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  maskCtx.save();
  maskCtx.scale(0.5, 0.5);
  maskCtx.filter = 'blur(20px)';
  maskCtx.fillStyle = '#ffffff';
  countries.forEach(f => { maskCtx.beginPath(); path.context(maskCtx)(f); maskCtx.fill(); });
  maskCtx.filter = 'none';
  maskCtx.restore();
  path.context(ctx);
  ctx.save();
  ctx.globalCompositeOperation = 'lighten';
  ctx.globalAlpha = 0.4;
  ctx.drawImage(maskCanvas, 0, 0, maskCanvas.width, maskCanvas.height, 0, 0, W, H);
  ctx.restore();

  ctx.beginPath(); path(d3.geoGraticule10());
  ctx.strokeStyle = 'rgba(32,52,63,0.06)'; ctx.lineWidth = 1; ctx.stroke();

  const ease = Math.min(3.2, Math.max(1, scale / baseScale));
  countries.forEach(f => {
    ctx.beginPath(); path(f);
    ctx.fillStyle = f.id === targetId
      ? d3.interpolateRgb(PALETTE[f.__c] || '#cfcfcf', '#ffffff')(0.35)
      : (PALETTE[f.__c] || '#cfcfcf');
    ctx.fill();
  });

  // Stylized terrain texture on land, fading in with zoom — a decorative relief cue, not measured elevation.
  const terrainOpacity = Math.max(0, Math.min(1, (ease - 1) / 1.6)) * 0.4;
  if (terrainOpacity > 0.02) {
    const pattern = ctx.createPattern(terrainCanvas, 'repeat');
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = terrainOpacity; ctx.fillStyle = pattern;
    countries.forEach(f => { ctx.beginPath(); path(f); ctx.fill(); });
    ctx.restore();
  }

  if (interiors) { ctx.beginPath(); path(interiors); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = ease; ctx.lineJoin = 'round'; ctx.stroke(); }
  if (coast) { ctx.beginPath(); path(coast); ctx.strokeStyle = COAST; ctx.lineWidth = ease; ctx.lineJoin = 'round'; ctx.stroke(); }

  countries.filter(f => DISPUTED.has(+f.id)).forEach(f => {
    ctx.save();
    ctx.beginPath(); path(f);
    ctx.setLineDash([ease * 3, ease * 2.4]);
    ctx.strokeStyle = INK; ctx.lineWidth = ease * 1.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  });

  if (targetId != null) {
    const f = countries.find(c => c.id === targetId);
    if (f) {
      ctx.save();
      ctx.beginPath(); path(f);
      ctx.shadowColor = 'rgba(245,166,35,0.55)'; ctx.shadowBlur = 14;
      ctx.strokeStyle = TARGET_COLOR; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
  }
  positionOverlay();
}

function visible(lonlat) {
  const center = [-rotate[0], -rotate[1]];
  return d3.geoDistance(lonlat, center) < Math.PI / 2 - 0.03;
}

function positionOverlay() {
  let html = '';
  countries.forEach(f => {
    if (f.id !== targetId) return;
    const c = d3.geoCentroid(f);
    if (!visible(c)) return;
    const p = projection(c);
    html += `<div class="target" style="left:${p[0]}px;top:${p[1]}px"></div>`;
  });
  foundIds.forEach(id => {
    const f = countries.find(c => c.id === id);
    if (!f) return;
    const c = d3.geoCentroid(f);
    if (!visible(c)) return;
    const p = projection(c);
    html += `<div class="pin" style="left:${p[0]}px;top:${p[1] - 6}px">
      <div class="chip">${flagImg(id, 'chip-img')}</div><div class="stem"></div></div>
      <div class="lbl" style="left:${p[0]}px;top:${p[1] + 18}px"><span class="chk">✓</span>${COUNTRY_DATA[id].name}</div>`;
  });
  overlay.innerHTML = html;
}

// ── Progress persistence (stars / best streak survive a reload; per-round state does not) ─────────────
const PROGRESS_KEY = 'geoquiz_progress_v1';
let stars = 0, streak = 0, bestStreak = 0;
function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) { const p = JSON.parse(raw); stars = p.stars || 0; bestStreak = p.bestStreak || 0; }
  } catch (e) { /* localStorage unavailable — play without persistence */ }
}
function saveProgress() {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ stars, bestStreak })); } catch (e) { /* ignore */ }
}

// ── Adaptive difficulty ─────────────────────────────────────────────────────────────────────────────
// Countries are bucketed into 3 recognizability tiers (see countries-data.js). The next question leans
// toward harder tiers on a hot streak and easier tiers after a run of misses, tracked via a rolling
// window of "was this question solved without a wrong tap" results.
let QUIZ_POOL = [];
let TIER_POOLS = { 1: [], 2: [], 3: [] };
let askedIds = new Set();
let currentTier = 1;
let hadMiss = false;
const ROLLING_WINDOW = 5;
let rollingResults = [];

function pickTier() {
  if (rollingResults.length >= 3) {
    const acc = rollingResults.reduce((a, b) => a + (b ? 1 : 0), 0) / rollingResults.length;
    if (acc >= 0.8) currentTier = Math.min(3, currentTier + 1);
    else if (acc < 0.4) currentTier = Math.max(1, currentTier - 1);
  }
  const roll = Math.random();
  if (roll < 0.6) return currentTier;
  if (roll < 0.85) return Math.max(1, currentTier - 1);
  return Math.min(3, currentTier + 1);
}

function pickNextTarget() {
  const tier = pickTier();
  let pool = TIER_POOLS[tier].filter(id => !askedIds.has(id));
  if (pool.length === 0) {
    for (const t of [1, 2, 3]) {
      pool = TIER_POOLS[t].filter(id => !askedIds.has(id));
      if (pool.length) break;
    }
  }
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

d3.json('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json').then(topo => {
  countries = topojson.feature(topo, topo.objects.countries).features;
  countries.forEach(f => { f.id = +f.id; });
  interiors = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
  coast = topojson.mesh(topo, topo.objects.countries, (a, b) => a === b);
  countries.forEach(f => { const d = COUNTRY_DATA[f.id]; f.__c = d ? d.continent : null; });

  const present = new Set(countries.map(f => f.id));
  QUIZ_POOL = Object.keys(COUNTRY_DATA).map(Number)
    .filter(id => present.has(id) && COUNTRY_DATA[id].iso2 && COUNTRY_DATA[id].tier);
  TIER_POOLS = { 1: [], 2: [], 3: [] };
  QUIZ_POOL.forEach(id => TIER_POOLS[COUNTRY_DATA[id].tier].push(id));

  loadProgress();
  resize();
  nextQuestion();
});
window.addEventListener('resize', resize);

function nextQuestion() {
  hadMiss = false;
  const id = pickNextTarget();
  if (id == null) {
    targetId = null;
    document.getElementById('qname').textContent = `All ${QUIZ_POOL.length} found! 🎉`;
    document.getElementById('qflag').innerHTML = '';
    updateHud();
    return;
  }
  targetId = id;
  askedIds.add(id);
  document.getElementById('qname').textContent = COUNTRY_DATA[id].name;
  document.getElementById('qflag').innerHTML = flagImg(id, 'flagbox-img');
  updateHud();
  positionOverlay(); // refresh the target ring immediately — don't wait for the next drag/zoom
}

function showToast(msg, ok) {
  toast.textContent = msg;
  toast.style.borderColor = ok ? '#1a8a5e' : INK;
  toast.style.opacity = '1';
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.style.opacity = '0', ok ? 3200 : 1000);
}

function renderFoundRow() {
  const row = document.getElementById('foundRow');
  const recent = [...foundIds].slice(-24);
  row.innerHTML = recent.map(id => `<div class="f on">${flagImg(id, 'f-img')}</div>`).join('');
}
renderFoundRow();

function updateHud() {
  document.getElementById('statLevel').textContent = LEVELS[currentTier];
  document.getElementById('statStreak').textContent = `🔥 ${streak}`;
  document.getElementById('statStars').textContent = `⭐ ${stars}`;
  document.getElementById('statFound').textContent = `${foundIds.size}/${QUIZ_POOL.length}`;
}

canvas.addEventListener('click', ev => {
  if (targetId == null) return;
  const rect = canvas.getBoundingClientRect();
  const x = ev.clientX - rect.left, y = ev.clientY - rect.top;
  const lonlat = projection.invert([x, y]);
  if (!lonlat) return;
  const hit = countries.find(f => d3.geoContains(f, lonlat));
  if (hit && hit.id === targetId) {
    foundIds.add(targetId);
    renderFoundRow();

    rollingResults.push(!hadMiss);
    if (rollingResults.length > ROLLING_WINDOW) rollingResults.shift();

    stars += 1;
    streak += 1;
    if (streak % 3 === 0) stars += 2; // small bonus for a 3-answer run
    bestStreak = Math.max(bestStreak, streak);
    saveProgress();

    const factClause = FACTS[targetId] ? ' — ' + FACTS[targetId] : '!';
    showToast('Yes! ' + COUNTRY_DATA[targetId].name + factClause, true);
    nextQuestion();
  } else if (hit) {
    hadMiss = true;
    streak = 0;
    saveProgress();
    updateHud();
    showToast('Try again', false);
  }
});

// Drag to rotate, wheel/pinch to zoom. Redraw is event-driven and batched to one per animation frame —
// no continuous render loop, so the main thread stays free on tablet hardware.
let dragging = false, last = null, drawQueued = false;
function requestDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }

canvas.addEventListener('pointerdown', ev => { dragging = true; last = [ev.clientX, ev.clientY]; canvas.setPointerCapture(ev.pointerId); });
canvas.addEventListener('pointerup', () => dragging = false);
canvas.addEventListener('pointermove', ev => {
  if (!dragging) return;
  const dx = ev.clientX - last[0], dy = ev.clientY - last[1]; last = [ev.clientX, ev.clientY];
  const s = 75 / scale;
  rotate[0] += dx * s; rotate[1] = Math.max(-90, Math.min(90, rotate[1] - dy * s));
  projection.rotate(rotate); requestDraw();
});
canvas.addEventListener('wheel', ev => {
  ev.preventDefault();
  const f = Math.exp(-ev.deltaY * 0.0015);
  scale = Math.max(baseScale, Math.min(baseScale * 14, scale * f));
  projection.scale(scale); requestDraw();
}, { passive: false });

let pinchDist = null;
canvas.addEventListener('touchmove', ev => {
  if (ev.touches.length === 2) {
    ev.preventDefault();
    const d = Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY);
    if (pinchDist) { scale = Math.max(baseScale, Math.min(baseScale * 14, scale * (d / pinchDist))); projection.scale(scale); requestDraw(); }
    pinchDist = d;
  }
}, { passive: false });
canvas.addEventListener('touchend', () => pinchDist = null);

document.getElementById('resetView').onclick = () => { rotate = [70, 10, 0]; scale = baseScale; projection.rotate(rotate).scale(scale); draw(); };
document.getElementById('resetGame').onclick = () => {
  // Restarts the round (found countries, streak, difficulty) but keeps lifetime stars/best streak —
  // those are meant to read like a persistent high score, not a per-session counter.
  askedIds = new Set();
  foundIds = new Set();
  currentTier = 1;
  streak = 0;
  rollingResults = [];
  hadMiss = false;
  renderFoundRow();
  nextQuestion();
};
