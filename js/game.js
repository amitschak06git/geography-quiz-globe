const PALETTE = { NA: '#4f9bf5', SA: '#f77c7a', EU: '#ffc247', AF: '#5fd48d', AS: '#a878e8', OC: '#38d0bb', AN: '#e4ebf0' };
const INK = '#20343f', COAST = '#c9d6de', TARGET_COLOR = '#f5a623';

// Natural Earth id -> continent overrides for ambiguous centroid cases (Russia, Indonesia, Caribbean, etc).
// Replace with a proper ISO-3166 region lookup before shipping past the demo country set.
const OVERRIDE = {
  10: 'AN', 643: 'EU', 792: 'AS', 398: 'AS', 268: 'AS', 51: 'AS', 31: 'AS', 360: 'AS', 608: 'AS', 458: 'AS', 96: 'AS', 626: 'AS',
  704: 'AS', 764: 'AS', 116: 'AS', 418: 'AS', 104: 'AS', 36: 'OC', 554: 'OC', 598: 'OC', 90: 'OC', 548: 'OC', 242: 'OC', 540: 'OC', 258: 'OC',
  706: 'AF', 450: 'AF', 480: 'AF', 174: 'AF', 262: 'AF', 232: 'AF', 231: 'AF', 404: 'AF', 800: 'AF', 834: 'AF',
  591: 'NA', 188: 'NA', 558: 'NA', 780: 'NA', 84: 'NA', 222: 'NA', 320: 'NA', 340: 'NA', 214: 'NA', 332: 'NA', 388: 'NA', 192: 'NA', 44: 'NA', 630: 'NA', 304: 'NA',
};
function continentOf(f) {
  const id = +f.id;
  if (OVERRIDE[id]) return OVERRIDE[id];
  const [lon, lat] = d3.geoCentroid(f);
  if (lat < -58) return 'AN';
  if (lon >= -25 && lon <= 42 && lat >= 34 && lat <= 72) return 'EU';
  if (lon >= -20 && lon <= 43 && lat >= -36 && lat <= 37) return 'AF';
  if (lat < -10 && lon > 110) return 'OC';
  if (lon >= 25 && lat >= -12) return 'AS';
  if (lon >= -170 && lon <= -30 && lat > 13) return 'NA';
  if (lon >= -95 && lon <= -30 && lat <= 13) return 'SA';
  return 'AS';
}

// Demo quiz set — extend NAMES / ORDER / FLAGS / FACTS together as the country list grows.
const NAMES = { 124: 'Canada', 604: 'Peru', 250: 'France', 752: 'Sweden', 566: 'Nigeria', 356: 'India', 392: 'Japan', 36: 'Australia' };
const ORDER = [604, 250, 752, 566, 356, 392, 36, 124];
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

// Placeholder flag geometry (colored bands/shapes) — swap for real flag SVG/PNG assets per country, 26x18px chip.
const FLAGS = {
  124: g => band(g, 'v', ['#ff3b30', '#ffffff', '#ff3b30']),
  604: g => band(g, 'v', ['#d91023', '#ffffff', '#d91023']),
  250: g => band(g, 'v', ['#0b3f91', '#ffffff', '#e1000f']),
  752: g => { rect(g, 0, 0, 18, 12, '#006aa7'); rect(g, 6.5, 0, 3.4, 12, '#fecc00'); rect(g, 0, 4.3, 18, 3.4, '#fecc00'); },
  566: g => band(g, 'v', ['#008751', '#ffffff', '#008751']),
  356: g => band(g, 'h', ['#ff9933', '#ffffff', '#138808']),
  392: g => { rect(g, 0, 0, 18, 12, '#ffffff'); circ(g, 9, 6, 3.4, '#bc002d'); },
  36: g => rect(g, 0, 0, 18, 12, '#00247d'),
};
function rect(g, x, y, w, h, f) { g.append('rect').attr('x', x).attr('y', y).attr('width', w).attr('height', h).attr('fill', f); }
function band(g, dir, cols) { cols.forEach((c, i) => dir === 'v' ? rect(g, i * 6, 0, 6, 12, c) : rect(g, 0, i * 4, 18, 4, c)); }
function circ(g, cx, cy, r, f) { g.append('circle').attr('cx', cx).attr('cy', cy).attr('r', r).attr('fill', f); }
function drawFlagSvg(id) {
  const svg = d3.select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
    .attr('viewBox', '0 0 18 12').attr('width', '100%').attr('height', '100%');
  (FLAGS[id] || FLAGS[124])(svg);
  return svg.node().outerHTML;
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
      <div class="chip">${drawFlagSvg(id)}</div><div class="stem"></div></div>
      <div class="lbl" style="left:${p[0]}px;top:${p[1] + 18}px"><span class="chk">✓</span>${NAMES[id]}</div>`;
  });
  overlay.innerHTML = html;
}

d3.json('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json').then(topo => {
  countries = topojson.feature(topo, topo.objects.countries).features;
  countries.forEach(f => { f.id = +f.id; });
  interiors = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
  coast = topojson.mesh(topo, topo.objects.countries, (a, b) => a === b);
  countries.forEach(f => f.__c = continentOf(f));
  resize();
  nextQuestion();
});
window.addEventListener('resize', resize);

let qi = 0;
function nextQuestion() {
  if (qi >= ORDER.length) {
    targetId = null;
    document.getElementById('qname').textContent = 'All found! 🎉';
    document.getElementById('qflag').innerHTML = '';
    return;
  }
  targetId = ORDER[qi];
  document.getElementById('qname').textContent = NAMES[targetId];
  document.getElementById('qflag').innerHTML = drawFlagSvg(targetId);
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
  row.innerHTML = ORDER.map(id => `<div class="f${foundIds.has(id) ? ' on' : ''}">${foundIds.has(id) ? drawFlagSvg(id) : ''}</div>`).join('');
}
renderFoundRow();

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
    showToast('Yes! ' + NAMES[targetId] + ' — ' + (FACTS[targetId] || ''), true);
    qi++; nextQuestion();
  } else if (hit) {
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
document.getElementById('resetGame').onclick = () => { qi = 0; foundIds = new Set(); renderFoundRow(); nextQuestion(); };
