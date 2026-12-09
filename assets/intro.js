/* Opening animation for jameszlosnik.github.io/Website. WebGL 2, scroll-driven, with an autoplay tour. */
(() => {
'use strict';
const story = document.getElementById('story'), nav = document.querySelector('nav.top');
let srCache = null, srT = -1; const SR = () => { const n = performance.now(); if (n - srT > 50){ srCache = stage.getBoundingClientRect(); srT = n; } return srCache; };
const sky = document.getElementById('sky'), sc2 = sky.getContext('2d');
const stage = document.getElementById('stage'), cv = document.getElementById('gl'), ov = document.getElementById('ov'), oc = ov.getContext('2d');
const hero = document.getElementById('hero'), hint = document.getElementById('hint'), hintText = hint.textContent, caps = [...document.querySelectorAll('.cap')];
const simEl = document.querySelector('.sim'), dotsEl = document.getElementById('dots'), lbl = document.getElementById('lbl'), playBtn = document.getElementById('play');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// scene ids: 0 opening, 1 reads, 2 QC, 3 genome, 4 typing, 5 relatedness, 6 signal, 7 compute, 8 validation, 9 translation, 10 action, 11 many pathogens
const ORDER = [0, 1, 7, 8, 11, 2, 3, 4, 5, 6, 9, 10];
const NAMES = ['Opening', 'Reads', 'Quality control', 'Genome', 'Typing', 'Relatedness', 'Signal', 'Compute', 'Validation', 'Knowledge translation', 'Action', 'Many pathogens'];
const HOLDS = [6.2, 3.6, 6.4, 4.2, 5.2, 3.6, 4.4, 5.2, 5.8, 4.6, 5.4, 6.4];
const SCENES = ORDER.map(id => NAMES[id]), HOLD = ORDER.map(id => HOLDS[id]), POS = []; ORDER.forEach((id, p) => POS[id] = p);
const TRANS = 1.5;

// ---------- palette ----------
const hex = h => [parseInt(h.slice(1,3),16)/255, parseInt(h.slice(3,5),16)/255, parseInt(h.slice(5,7),16)/255];
const ORG = ['#FF7A6B','#3FD0C9','#B49BFF','#FF9F43','#7EDC8A','#FF6FB5','#5AA9FF','#E9C98F'].map(hex);
const SNPC = ['#3DBE7A','#4A90E2','#E07B39','#E5484D'].map(hex);   // A C G T, IGV-style
const C_SOFT = hex('#B9CAD2'), C_PURP = hex('#A07BFF'), C_PINK = hex('#FF7AB6');
const C_SIG = hex('#FFD166'), C_RES = hex('#FF7A6B');
const C_READ = hex('#8FA9B5'), C_BONE = hex('#E8EEF0'), C_DIM = hex('#34477A'), C_HOST = hex('#FF6FB5'), C_ADAPT = hex('#FF9F43'), C_LOWQ = hex('#7D96A2');
const ORGCSS = ['#FF7A6B','#3FD0C9','#B49BFF','#FF9F43','#7EDC8A','#FF6FB5','#5AA9FF','#E9C98F'];

// ---------- helpers ----------
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const wrapA = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
function mulberry(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, R){ for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const keep = i => { const q = D.qc[i]; return q === 0 || q === 1 || q === 4; };

// ---------- WebGL ----------
const gl = cv.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
if (!gl){ story.classList.add('nogl'); hero.classList.add('on'); return; }
const VS = `#version 300 es
in vec2 corner; in vec4 iA; in vec4 iB; in vec4 iC; in vec4 iD;
uniform vec2 res;
out vec2 vP; out float vL, vW, vA, vTail, vFray, vSeed; out vec3 vC; out vec4 vS;
void main(){
  float hl = iA.w * 0.5, hw = iB.x * 0.5;
  vec2 dir = vec2(cos(iA.z), sin(iA.z)), nrm = vec2(-dir.y, dir.x);
  vec2 ext = vec2(hl + hw + 1.0, hw + 1.0);
  vec2 lp = corner * ext;
  vec2 p = iA.xy + dir * lp.x + nrm * lp.y;
  vP = lp; vL = iA.w; vW = iB.x; vA = iB.y; vTail = iB.z; vFray = iB.w; vC = iC.rgb; vSeed = iC.a; vS = iD;
  vec2 cl = p / res * 2.0 - 1.0;
  gl_Position = vec4(cl.x, -cl.y, 0.0, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 vP; in float vL, vW, vA, vTail, vFray, vSeed; in vec3 vC; in vec4 vS;
uniform float dpr; uniform vec3 tailCol; uniform vec3 snpCol[4]; uniform float baseMode;
out vec4 o;
void main(){
  float hl = vL * 0.5;
  vec2 q = vec2(max(abs(vP.x) - hl, 0.0), vP.y);
  float d = length(q) - vW * 0.5;
  float aa = clamp(0.5 - d * dpr, 0.0, 1.0);
  // mutation dot: a short, slightly wider mark at a fixed point along the read
  float sAA = 0.0;
  if (vS.x >= 0.0 && vS.z > 0.004){
    float sx = vP.x - (vS.x - 0.5) * vL;
    vec2 qs = vec2(max(abs(sx) - 1.1, 0.0), vP.y);
    sAA = clamp(0.5 - (length(qs) - vW * 0.5 - 0.45) * dpr, 0.0, 1.0);
  }
  if (aa <= 0.0 && sAA <= 0.0) discard;
  float s = (vP.x + hl) / max(vL, 0.001);
  vec3 c = vC;
  if (vTail > 0.001 && s > 1.0 - vTail) c = tailCol;
  if (baseMode > 0.5){
    float cell = floor((vP.x + hl) / 3.0);
    float h = fract(sin(cell * 12.9898 + vSeed * 78.233) * 43758.5453);
    int bk = int(h * 4.0);
    vec3 bc = bk == 0 ? snpCol[0] : bk == 1 ? snpCol[1] : bk == 2 ? snpCol[2] : snpCol[3];
    c = mix(c, bc, 0.85);
  }
  float a = vA * aa;
  if (vFray > 0.001 && s > 1.0 - vFray){ float m = step(0.42, fract(vP.x / 3.1 + vSeed * 7.0)); a *= m * 0.8; }
  if (sAA > 0.0){
    int k = int(vS.y + 0.5);
    vec3 sc = k == 0 ? snpCol[0] : k == 1 ? snpCol[1] : k == 2 ? snpCol[2] : snpCol[3];
    float sa = vS.z * sAA;
    c = mix(c, sc, sAA); a = max(a, sa);
  }
  o = vec4(c * a, a);
}`;
function sh(type, src){ const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U = { res: gl.getUniformLocation(prog, 'res'), dpr: gl.getUniformLocation(prog, 'dpr'), tailCol: gl.getUniformLocation(prog, 'tailCol'), baseMode: gl.getUniformLocation(prog, 'baseMode'), snpCol: gl.getUniformLocation(prog, 'snpCol') };
const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
const aCorner = gl.getAttribLocation(prog, 'corner'); gl.enableVertexAttribArray(aCorner); gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0);
const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
const STRIDE = 16;
['iA','iB','iC','iD'].forEach((n, k) => { const loc = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, STRIDE * 4, k * 16); gl.vertexAttribDivisor(loc, 1); });
gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
gl.uniform3fv(U.tailCol, C_ADAPT);
gl.uniform3fv(U.snpCol, new Float32Array([].concat(...SNPC)));

// ---------- layout & data ----------
let kBox = 1, W = 0, H = 0, dpr = 1, mobile = false, box, A, labels = [], gate, inst, NB, NA, NF, N, D;
function layout(){
  dpr = Math.min(2, devicePixelRatio || 1);
  W = stage.clientWidth; H = stage.clientHeight; mobile = W < 820;
  cv.width = ov.width = sky.width = Math.round(W * dpr); cv.height = ov.height = sky.height = Math.round(H * dpr);
  sc2.setTransform(dpr, 0, 0, dpr, 0, 0);
  gl.viewport(0, 0, cv.width, cv.height);
  oc.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pad = Math.max(20, Math.min(56, W * 0.04));
  box = mobile ? { x: pad, y: 108, w: W - 2 * pad, h: H * 0.44 } : { x: W * 0.40, y: H * 0.14, w: W * 0.56, h: H * 0.72 };
  A = mobile ? { x: pad, y: 96, w: W - 2 * pad, h: H * 0.46 } : { x: W * 0.43, y: H * 0.10, w: W * 0.54, h: H * 0.78 };
  build();
}

// pathogen silhouettes, sampled row by row into read-sized slots
const CAST = [
  { name: 'SARS-CoV-2' }, { name: 'Influenza A' }, { name: 'Measles' }, { name: 'Mpox' },
  { name: 'CPO' }, { name: 'MRSA' }, { name: 'C. difficile', it: true }, { name: 'M. tuberculosis', it: true }
];
function microbeSlots(R){
  const S = Math.min(A.w, A.h);
  const off = document.createElement('canvas'), c = off.getContext('2d', { willReadFrequently: true });
  off.width = Math.ceil(W); off.height = Math.ceil(H);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const P_ = (fx, fy) => [A.x + fx * A.w, A.y + fy * A.h];
  const col = g => `rgb(${40 + g * 25},0,0)`;
  const rr = (x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
  function virus(g, fx, fy, r, spikes, spLen, knob, wob, lw){
    const [cx, cy] = P_(fx, fy), rad = th => r * S * (1 + wob * Math.sin(th * 3 + g) + wob * 0.6 * Math.sin(th * 5 + 1));
    c.fillStyle = c.strokeStyle = col(g); c.beginPath();
    for (let q = 0; q <= 90; q++){ const th = q / 90 * Math.PI * 2; c.lineTo(cx + Math.cos(th) * rad(th), cy + Math.sin(th) * rad(th)); }
    c.fill(); c.lineWidth = lw;
    for (let j = 0; j < spikes; j++){
      const th = j / spikes * Math.PI * 2 + 0.13, r1 = rad(th) - 1, r2 = r1 + spLen * S;
      c.beginPath(); c.moveTo(cx + Math.cos(th) * r1, cy + Math.sin(th) * r1); c.lineTo(cx + Math.cos(th) * r2, cy + Math.sin(th) * r2); c.stroke();
      if (knob){ c.beginPath(); c.arc(cx + Math.cos(th) * r2, cy + Math.sin(th) * r2, knob * S, 0, Math.PI * 2); c.fill(); }
    }
  }
  function rod(g, fx, fy, len, wid, rot){ const [cx, cy] = P_(fx, fy); c.save(); c.translate(cx, cy); c.rotate(rot); c.fillStyle = col(g); rr(-len*S/2, -wid*S/2, len*S, wid*S, wid*S/2); c.fill(); c.restore(); }
  function pox(g, fx, fy, w, h, rot){
    const [cx, cy] = P_(fx, fy); c.save(); c.translate(cx, cy); c.rotate(rot); c.fillStyle = col(g);
    rr(-w*S/2, -h*S/2, w*S, h*S, h*S*0.32); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.lineWidth = Math.max(1.6, S * 0.005);
    for (let k = -4; k <= 4; k++){ c.beginPath(); for (let q = 0; q <= 30; q++){ const u = q / 30; c.lineTo((u - .5) * w * S * .84, k * h * S * .1 + Math.sin(u * 14 + k) * S * .006); } c.stroke(); }
    c.restore();
  }
  virus(0, .13, .17, .075, 16, .04, .016, 0, Math.max(2.5, S * .011));
  virus(1, .50, .14, .066, 34, .026, .006, .035, 2.4);
  virus(2, .86, .20, .092, 48, .017, 0, .06, 2);
  pox(3, .19, .52, .2, .14, .22);
  rod(4, .55, .47, .25, .1, -.22);
  { const [px, py] = P_(.69, .33); c.strokeStyle = col(4); c.lineWidth = Math.max(2.5, S * .011); c.beginPath(); c.arc(px, py, S * .035, 0, Math.PI * 2); c.stroke(); }
  { c.fillStyle = col(5); const [cx, cy] = P_(.87, .54), d = S * .032 * 1.9;
    [[0,0],[1,0],[-1,0],[.5,.87],[-.5,.87],[.5,-.87],[-.5,-.87],[1.5,.87],[0,1.74],[1,-1.74]].forEach(([u, v]) => { c.beginPath(); c.arc(cx + u*d, cy + v*d, S * .032, 0, Math.PI * 2); c.fill(); }); }
  { const [cx, cy] = P_(.30, .84), len = .3 * S, rot = .1; rod(6, .30, .84, .3, .06, rot);
    c.save(); c.translate(cx, cy); c.rotate(rot); c.fillStyle = col(6); c.beginPath(); c.ellipse(len/2 - S*.035, 0, S*.045, S*.042, 0, 0, Math.PI*2); c.fill(); c.restore(); }
  [[.63, .82, .35], [.725, .87, -.25], [.81, .8, .55], [.9, .86, -.1], [.7, .76, -.6], [.86, .92, .3]].forEach(([x, y, a]) => rod(7, x, y, .072, .024, a));

  const img = c.getImageData(0, 0, off.width, off.height).data, ow = off.width, oh = off.height;
  const alphaAt = (x, y) => (x < 0 || y < 0 || x >= ow || y >= oh) ? 0 : img[(y * ow + x) * 4 + 3];
  const grpAt = (x, y) => Math.round((img[(y * ow + x) * 4] - 40) / 25);
  const rowH = mobile ? 2.4 : 2.6, slots = [], bb = CAST.map(() => ({ x1: 1e9, x2: -1e9, y1: 1e9, y2: -1e9, sx: 0, sy: 0, n: 0 }));
  function chop(a, b, y, g){
    let x = a;
    while (x < b - 1){
      let L = Math.min(b - x, 5 + R() * 11); if (b - x - L < 4) L = b - x;
      const mx = Math.round(x + L / 2), edge = x === a || x + L >= b || alphaAt(mx, y - 4) < 128 || alphaAt(mx, y + 4) < 128;
      slots.push([x + L / 2, y, Math.max(1.4, L - 1.4), g, edge ? 1 : .55]);
      if (bb[g]){ const q = bb[g]; q.x1 = Math.min(q.x1, x); q.x2 = Math.max(q.x2, x + L); q.y1 = Math.min(q.y1, y); q.y2 = Math.max(q.y2, y); q.sx += x + L / 2; q.sy += y; q.n++; }
      x += L;
    }
  }
  for (let y = Math.max(0, Math.floor(A.y - S * .12)); y < Math.min(oh, A.y + A.h + S * .12); y += rowH){
    const yy = Math.round(y); let run = -1, rg = -1;
    for (let x = 0; x <= ow; x++){
      const on = x < ow && alphaAt(x, yy) > 128, g = on ? grpAt(x, yy) : -1;
      if (on && run < 0){ run = x; rg = g; }
      else if (run >= 0 && (!on || g !== rg)){ chop(run, x, yy, rg); run = on ? x : -1; rg = g; }
    }
  }
  labels = bb.map((b, g) => ({ g, x: (b.x1 + b.x2) / 2, y: b.y2 + (mobile ? 13 : 18), x1: b.x1, x2: b.x2, y1: b.y1, y2: b.y2, cx: b.sx / Math.max(1, b.n), cy: b.sy / Math.max(1, b.n) }));
  return slots;
}

function build(){
  const R = mulberry(11);
  const area = W * H;
  NB = Math.round(clamp(area / 1e6 * 16000, 6000, 24000));   // background sea
  NA = Math.round(clamp(area / 1e6 * 7500, 3000, 11000));    // actors
  const slots = shuffle(microbeSlots(R), R);
  const nSlot = Math.min(slots.length, Math.floor(NA * 0.72));
  N = NB + NA;
  // per-read properties
  D = { z: new Float32Array(N), sx: new Float32Array(N), row: new Float32Array(N), sp: new Float32Array(N), len: new Float32Array(N),
        r1: new Float32Array(N), d: new Float32Array(N), snp: new Int8Array(N), spos: new Float32Array(N), slot: new Int32Array(N).fill(-1), qc: new Uint8Array(N), fragOf: [] };
  for (let i = 0; i < N; i++){
    const actor = i >= NB;
    D.z[i] = actor ? .45 + R() * .55 : R() * .8;
    D.sx[i] = R(); D.row[i] = (Math.floor(R() * 170) + .5) / 170;
    D.sp[i] = 10 + D.z[i] * 46 + R() * 6;
    D.len[i] = (5 + R() * 15) * (.55 + D.z[i] * .7);
    D.r1[i] = R(); D.d[i] = R();
    D.snp[i] = R() < (actor ? .13 : .05) ? Math.floor(R() * 4) : -1; D.spos[i] = .15 + R() * .7;
    if (actor){
      const k = i - NB;
      if (k < nSlot) D.slot[i] = k;
      // 0 clean, 1 adapter read-through, 4 low-quality 3' end (trimmed, kept), 2 too short after trimming (removed), 3 human
      const q = R(); D.qc[i] = q < .28 ? 1 : q < .33 ? 2 : q < .42 ? 4 : q < .52 ? 3 : 0;
      if (D.qc[i] === 1 || D.qc[i] === 4) D.fragOf.push(i);
    }
  }
  D.slots = slots;
  buildGenome(mulberry(23));
  buildBreadth(mulberry(29));
  buildTree(mulberry(31));
  buildTiles(mulberry(37));
  buildValidation(mulberry(53));
  buildText(mulberry(41));
  buildEpi(mulberry(43));
  buildEggs(mulberry(61));
  NF = D.fragOf.length;
  inst = new Float32Array((N + NF) * STRIDE);
  cur = { x: new Float32Array(N), y: new Float32Array(N), al: new Float32Array(N), init: false };
  gate = { x: box.x + box.w * .42 };
  kBox = clamp(box.w * box.h / NA / 96, .35, 1);
}

// ---------- genome stage: TB mapped to a circular reference, influenza's eight segments ----------
let G, T;
const FLU = [['PB2',2341],['PB1',2341],['PA',2233],['HA',1778],['NP',1565],['NA',1413],['M',1027],['NS',890]];
function buildGenome(R){
  const F = () => new Float32Array(N);
  Object.assign(D, { gth: F(), gr: F(), gx: F(), gy: F(), gl: F(), gm: new Uint8Array(N), gsn: new Int8Array(N).fill(-1), gsp: F(), gh: new Uint8Array(N) });
  const act = []; for (let i = NB; i < N; i++) if (keep(i)) act.push(i);
  shuffle(act, R);
  const cx = box.x + box.w * (mobile ? .5 : .46), cy = box.y + box.h * .5, zone = Math.min(box.w * (mobile ? 1 : .8), box.h);
  const nRing = act.length, R0 = zone * (mobile ? .2 : .22);
  const bins = Math.max(40, Math.floor(TAU * R0 / 10)), mean = nRing / bins;
  const step = Math.min(1.6, Math.max(.45, (zone * .46 - R0 - 4) / (mean * 1.4)));
  const cnt = new Int16Array(bins);
  // H37Rv coordinates as a fraction of 4,411,532 bp: rpoB ~0.76 Mb, katG ~2.15 Mb, others are lineage-defining SNPs
  // H37Rv (NC_000962.3, 4,411,532 bp). rpoB S450L 761155 C>T; katG S315T 2155168 C>G (minus-strand gene, c.944G>C);
  // gyrA D94G 7582 A>G at 31% of reads (minority variant). The unlabelled columns are fixed SNPs placed for illustration.
  const GL = 4411532, VAR = [
    { p: 761155, ref: 'C', alt: 'T', b: 3, lab: 'rpoB S450L', drug: 'rifampicin', af: 1 },
    { p: 2155168, ref: 'C', alt: 'G', b: 2, lab: 'katG S315T', drug: 'isoniazid', af: 1 },
    { p: 7582, ref: 'A', alt: 'G', b: 2, lab: 'gyrA D94G', drug: 'fluoroquinolone', af: .31, minor: true },
    { p: 220540, ref: 'G', alt: 'C', b: 1, af: 1 }, { p: 1367720, ref: 'A', alt: 'G', b: 2, af: 1 }, { p: 2779310, ref: 'T', alt: 'C', b: 1, af: 1 },
    { p: 3572890, ref: 'G', alt: 'T', b: 3, af: 1 }, { p: 3970050, ref: 'C', alt: 'A', b: 0, af: 1 }];
  VAR.forEach(v => v.f = v.p / GL);
  D.gv = new Int8Array(N).fill(-1); D.gerr = new Uint8Array(N);
  let maxR = R0;
  for (let k = 0; k < nRing; k++){
    const i = act[k];
    let b; do { b = Math.floor(R() * bins); } while (R() > .72 + .28 * Math.sin(b / bins * TAU * 3 + 1));
    const layer = cnt[b]++, th = (b + .5 + (R() - .5) * .7) / bins * TAU - Math.PI / 2, r = R0 + 4 + layer * step, len = 7 + R() * 11;
    D.gm[i] = 0; D.gth[i] = th; D.gr[i] = r; D.gl[i] = len; maxR = Math.max(maxR, r);
    const half = len / 2 / r;
    let hit = false;
    for (let n = 0; n < VAR.length; n++){
      const v = VAR[n], d = wrapA(v.f * TAU - Math.PI / 2 - th);
      if (Math.abs(d) < half){
        hit = true; D.gv[i] = n;
        if (R() < v.af){ D.gsn[i] = v.b; D.gsp[i] = .5 + d / (2 * half); }
        if (v.lab) D.gh[i] = v.minor ? 2 : 1;
        break;
      }
    }
    if (!hit && R() < .028){ D.gsn[i] = Math.floor(R() * 4); D.gsp[i] = .1 + R() * .8; D.gerr[i] = 1; }   // sparse sequencing errors
  }
  const radii = act.map(i => D.gr[i]).sort((a, b) => a - b), rOut = radii[Math.floor(radii.length * .93)] || maxR;
  G = { cx, cy, R0, maxR, rOut, VAR, GL };
}

// ---------- breadth: other pathogens, other routes to a genome ----------
let BR;
function buildBreadth(R){
  const F = () => new Float32Array(N);
  Object.assign(D, { bx: F(), by: F(), ba: F(), bl: F(), bk: new Int8Array(N), bsn: new Int8Array(N).fill(-1), bsp: F() });
  const act = []; for (let i = NB; i < N; i++) if (keep(i)) act.push(i);
  shuffle(act, R);
  const nC = Math.floor(act.length * .44), nS = Math.floor(act.length * .32), nF = act.length - nC - nS;
  // CPO: de novo assembly closes a chromosome; a plasmid carries blaKPC-2
  const topH = box.h * (mobile ? .5 : .56), zone = Math.min(box.w * (mobile ? .55 : .5), topH);
  const ccx = box.x + box.w * (mobile ? .26 : .2), ccy = box.y + topH * .52, R0 = zone * .25;
  const pcx = box.x + box.w * (mobile ? .55 : .43), pcy = box.y + topH * .2, pr = zone * .07;
  const nLong = Math.floor(nC * .1), nP = Math.floor((nC - nLong) * .14), nChr = nC - nLong - nP;
  const binsC = Math.max(30, Math.floor(TAU * R0 / 11)), stC = Math.min(1.8, Math.max(.5, (zone * .45 - R0) / (nChr / binsC * 1.3))), cC = new Int16Array(binsC);
  const binsP = Math.max(16, Math.floor(TAU * pr / 8)), stP = Math.min(1.4, Math.max(.4, pr * 1.1 / (nP / binsP * 1.3))), cP = new Int16Array(binsP);
  const KPC0 = -Math.PI * .75, KPC1 = -Math.PI * .45;
  let pOut = pr;
  // long reads (nanopore) drawn as continuous arcs just inside the chromosome, and spanning the whole plasmid
  const LR = [];
  for (let j = 0; j < 9; j++) LR.push({ c: 0, r: R0 - 6 - (j % 3) * 3.2, a0: j * .73 + R() * .3, sp: 1.2 + R() * 1.1 });
  LR.push({ c: 1, r: pr - 5, a0: .2, sp: TAU * 1.02 }, { c: 1, r: pr - 8, a0: 2.4, sp: TAU * .9 });
  const lrSegs = [];
  LR.forEach((L, n) => { const segL = 6, cnt = Math.ceil(L.sp * L.r / segL); for (let q = 0; q < cnt; q++){ const a = L.a0 + (q + .5) / cnt * L.sp; lrSegs.push([L.c, a, L.r, L.sp * L.r / cnt * .92]); } });
  for (let k = 0; k < nLong; k++){
    const i = act[nC - 1 - k], sg = lrSegs[k];
    if (!sg){ D.bk[i] = 0; continue; }
    const c0x = sg[0] ? pcx : ccx, c0y = sg[0] ? pcy : ccy;
    D.bx[i] = c0x + Math.cos(sg[1]) * sg[2]; D.by[i] = c0y + Math.sin(sg[1]) * sg[2]; D.ba[i] = sg[1] + Math.PI / 2; D.bl[i] = sg[3]; D.bk[i] = sg[0] ? 8 : 7;
  }
  for (let k = 0; k < nC - nLong; k++){
    const i = act[k], pl = k < nP, bins = pl ? binsP : binsC, b = Math.floor(R() * bins), layer = (pl ? cP : cC)[b]++;
    const th = (b + .5 + (R() - .5) * .6) / bins * TAU - Math.PI, r = (pl ? pr : R0) + 3 + layer * (pl ? stP : stC);
    const c0x = pl ? pcx : ccx, c0y = pl ? pcy : ccy;
    D.bx[i] = c0x + Math.cos(th) * r; D.by[i] = c0y + Math.sin(th) * r; D.ba[i] = th + Math.PI / 2;
    D.bl[i] = Math.min(pl ? 7 : 12, TAU * r / bins * .85); D.bk[i] = pl ? (th > KPC0 && th < KPC1 ? 3 : 2) : 1;
    if (pl) pOut = Math.max(pOut, r);
  }
  // SARS-CoV-2: paired reads on tiled amplicons, primer pool 1 above the reference and pool 2 below; one tile drops out
  const ax0 = box.x + box.w * .03, ax1 = box.x + box.w * .97, yref = box.y + box.h * (mobile ? .86 : .84);
  // 98 tiled ~400 bp amplicons across 29,903 bp, alternating primer pools; amplicon 15 drops out (a primer-site mismatch, as reported for C4321T)
  const nA = 98, ovl = .22, uw = (ax1 - ax0) / (nA + ovl), drop = 14;
  const wts = Array.from({ length: nA }, (_, j) => j === drop ? 0 : .55 + R() * .9), wsum = wts.reduce((a, b) => a + b, 0), dep = new Int16Array(nA);
  const asg = [];
  for (let k = nC; k < nC + nS; k++){ let q = R() * wsum, j = 0; while (q > wts[j] && j < nA - 1){ q -= wts[j]; j++; } asg.push([act[k], j, dep[j]++]); }
  let maxD = 1; dep.forEach(d => maxD = Math.max(maxD, d));
  const prow = Math.ceil(maxD / 2), ast = Math.min(2.6, box.h * (mobile ? .09 : .1) / prow);
  // C241T, C3037T, C14408T (nsp12 P323L), C22995A (S T478K), A23063T (S N501Y), A23403G (S D614G), C23604A (S P681H)
  const SM = [[241, 'C', 'T', '5′ UTR'], [3037, 'C', 'T', 'nsp3 F106F'], [14408, 'C', 'T', 'nsp12 P323L'], [22995, 'C', 'A', 'S T478K'], [23063, 'A', 'T', 'S N501Y'], [23403, 'A', 'G', 'S D614G'], [23604, 'C', 'A', 'S P681H']];
  const muts = SM.map(m => m[0] / 29903);
  D.bv = new Int8Array(N).fill(-1);
  asg.forEach(([i, j, layer]) => {
    const a0 = ax0 + j * uw + 1, a1 = ax0 + (j + 1 + ovl) * uw - 1, w = a1 - a0, len = w * (.38 + R() * .14);
    const s0 = layer % 2 ? a1 - len : a0, row = Math.floor(layer / 2);
    D.bx[i] = s0 + len / 2; D.bl[i] = len; D.ba[i] = 0; D.bk[i] = 4;
    D.by[i] = yref + (j % 2 ? 1 : -1) * (5 + row * ast);
    muts.forEach((m, n) => { const mx_ = ax0 + m * (ax1 - ax0); if (mx_ > s0 && mx_ < s0 + len){ D.bsn[i] = 'ACGT'.indexOf(SM[n][2]); D.bsp[i] = (mx_ - s0) / len; D.bv[i] = n; } });
  });
  // influenza A: each of the eight segments mapped separately
  const fx0 = box.x + box.w * (mobile ? .72 : .62), fx1 = box.x + box.w * .99, fy0 = box.y + box.h * .06, fy1 = box.y + topH * (mobile ? .98 : .94);
  const pitch = (fy1 - fy0) / 8, pxPerNt = (fx1 - fx0) / 2341;
  const segs = FLU.map(([name, nt], k) => ({ name, x0: fx0, len: nt * pxPerNt, y: fy0 + (k + .8) * pitch, cnt: new Int16Array(Math.ceil(nt * pxPerNt / 6) + 1) }));
  // PB2 E627K: codon 627 starts at nt 1906 of segment 1 (coding sequence from nt 28), GAG>AAG
  const FVAR = [{ seg: 0, u: 1906 / 2341, b: 0, lab: 'PB2 E627K' }, { seg: 3, u: .55, b: 1 }, { seg: 5, u: .3, b: 0 }, { seg: 4, u: .42, b: 3 }];
  const totalLen = segs.reduce((a, g) => a + g.len, 0), fstep = Math.min(1.2, Math.max(.5, pitch * .6 / Math.max(1, nF * 8 / totalLen)));
  for (let k = nC + nS; k < act.length; k++){
    const i = act[k];
    let pick = R() * totalLen, sg = 0; while (pick > segs[sg].len && sg < 7){ pick -= segs[sg].len; sg++; }
    const g = segs[sg], len = 4 + R() * 6, x = g.x0 + len / 2 + R() * Math.max(1, g.len - len), bi = Math.floor((x - g.x0) / 6), layer = g.cnt[bi]++;
    D.bx[i] = x; D.by[i] = g.y - 3 - layer * fstep; D.bl[i] = len; D.ba[i] = 0; D.bk[i] = sg === 3 || sg === 5 ? 6 : 5;
    for (const v of FVAR){ if (v.seg !== sg) continue; const vx = g.x0 + v.u * g.len, d = vx - x; if (Math.abs(d) < len / 2){ D.bsn[i] = v.b; D.bsp[i] = .5 + d / len; } }
  }
  BR = { SM, ccx, ccy, R0, pcx, pcy, pr, pOut, KPC0, KPC1, ax0, ax1, yref, uw, nA, ovl, h: prow * ast + 5, g0: ax0 + (drop + ovl) * uw, g1: ax0 + (drop + 1) * uw, segs, FVAR, topH, zone };
}

// ---------- tree stage: reads laid end to end along the branches ----------
function buildTree(R){
  const F = () => new Float32Array(N);
  Object.assign(D, { tx: F(), ty: F(), ta: F(), tl: F(), tal: F(), tc: new Uint8Array(N), tsn: new Int8Array(N).fill(-1), tsp: F() });
  const gen = (n, tight) => n === 1 ? { len: tight ? .02 + R() * .05 : .25 + R() * .8 }
    : (k => ({ len: tight ? .015 + R() * .03 : .2 + R() * .7, ch: [gen(k, tight), gen(n - k, tight)] }))(1 + Math.floor(R() * (n - 1)));
  const cl = gen(5, true); cl.len = .5; cl.cluster = true;
  const root = { len: 0, ch: [gen(7), { len: .45, ch: [gen(5), { len: .35, ch: [cl, gen(4)] }] }] };
  const tips = []; let maxD = 0;
  (function depth(n, d, inC){ n.d = d + n.len; n.inC = inC || !!n.cluster; maxD = Math.max(maxD, n.d); if (n.ch) n.ch.forEach(c => depth(c, n.d, n.inC)); else tips.push(n); })(root, 0, false);
  const x0 = box.x + box.w * .03, xs = box.w * .8 / maxD, y0 = box.y + box.h * .05, ys = box.h * .9 / (tips.length - 1);
  let ti = 0;
  (function place(n){ n.x = x0 + n.d * xs; if (n.ch){ n.ch.forEach(place); n.y = (n.ch[0].y + n.ch[n.ch.length - 1].y) / 2; } else n.y = y0 + ys * ti++; })(root);
  const segsT = [];
  (function walk(n, p){
    if (p) segsT.push({ x0: p.x, y0: n.y, x1: n.x, y1: n.y, c: n.inC });
    if (n.ch){ segsT.push({ x0: n.x, y0: n.ch[0].y, x1: n.x, y1: n.ch[n.ch.length - 1].y, c: n.inC && !n.cluster ? true : n.inC }); n.ch.forEach(c => walk(c, n)); }
  })(root, null);
  const slots = [];
  segsT.forEach(sg => {
    const dx = sg.x1 - sg.x0, dy = sg.y1 - sg.y0, L = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    let p = 0;
    while (p < L - 2){
      const l = Math.min(L - p, 5 + R() * 5);
      const m = (p + l / 2) / L;
      slots.push([sg.x0 + dx * m, sg.y0 + dy * m, a, Math.max(1.5, l - 1.4), sg.c ? 1 : 0, dy === 0]);
      p += l;
    }
  });
  const act = []; for (let i = NB; i < N; i++) if (keep(i)) act.push(i);
  shuffle(act, R);
  const OFF = [0, -1.3, 1.3, -2.6, 2.6, -3.9, 3.9, -5.2, 5.2], ALP = [.95, .6, .6, .38, .38, .22, .22, .12, .12];
  act.forEach((i, k) => {
    const sl = slots[k % slots.length], layer = Math.floor(k / slots.length);
    const off = OFF[Math.min(layer, 8)] + (layer > 8 ? (R() - .5) * 12 : 0);
    const nx = -Math.sin(sl[2]), ny = Math.cos(sl[2]);
    D.tx[i] = sl[0] + nx * off; D.ty[i] = sl[1] + ny * off; D.ta[i] = sl[2]; D.tl[i] = sl[3];
    D.tal[i] = layer > 8 ? .05 : ALP[layer]; D.tc[i] = sl[4];
    if (layer === 0 && sl[5] && R() < (sl[4] ? .05 : .22)){ D.tsn[i] = Math.floor(R() * 4); D.tsp[i] = .5; }
  });
  T = { tips, cl, sample: tips.find(n => n.inC), x0, y0, ys, root };
}

// ---------- compute stage: a grid of pipeline runs ----------
let TL, TX, EP;
function buildTiles(R){
  const reg = mobile ? { x: box.x, y: box.y, w: box.w, h: box.h } : { x: W * .37, y: H * .12, w: W * .6, h: H * .74 };
  const cols = mobile ? 6 : 11, rows = mobile ? 7 : 7, gap = mobile ? 5 : 7;
  const tw = (reg.w - gap * (cols - 1)) / cols, th = (reg.h - gap * (rows - 1)) / rows;
  const nT = cols * rows, sampleTile = Math.floor(rows / 2) * cols + Math.floor(cols * .45);
  D.tile = new Int16Array(N); D.trow = new Float32Array(N);
  for (let i = 0; i < NB; i++){ D.tile[i] = Math.floor(R() * nT); D.trow[i] = (Math.floor(R() * 14) + .5) / 14; }
  const phase = Array.from({ length: nT }, () => R());
  const sc = Math.min(tw / box.w, th / box.h) * .9;
  TL = { reg, cols, rows, gap, tw, th, nT, sampleTile, phase, sc };
}
function tileRect(n){ const c = n % TL.cols, r = Math.floor(n / TL.cols); return [TL.reg.x + c * (TL.tw + TL.gap), TL.reg.y + r * (TL.th + TL.gap)]; }
function tileStatus(n, t){ if (n === TL.sampleTile) return 2; const v = (t / 7 + TL.phase[n]) % 1; return v < .14 ? 0 : v < .72 ? 1 : 2; }

let VL;
function buildValidation(R){
  const nRows = 7, top = box.y + box.h * .1, pitch = box.h * .8 / (nRows - 1);
  const x0 = box.x + box.w * (mobile ? .2 : .12), x1 = box.x + box.w * (mobile ? .98 : .78), Lr = x1 - x0;
  const vpos = [.07, .16, .29, .37, .52, .61, .74, .83, .93], base = vpos.map(() => Math.floor(R() * 4));
  const rows = Array.from({ length: nRows }, (_, r) => ({ y: top + r * pitch, dx: r ? (R() - .5) * 46 : 0, drop: vpos.map(() => r && R() < .3 ? 1 : 0) }));
  const slots = [];
  rows.forEach((row, r) => { let p = 0; while (p < Lr - 2){ const l = Math.min(Lr - p, 6 + R() * 6); slots.push([x0 + p + l / 2, row.y, l, r]); p += l; } });
  D.vx = new Float32Array(N); D.vy = new Float32Array(N); D.vl = new Float32Array(N); D.val = new Float32Array(N);
  D.vr = new Int8Array(N); D.vv = new Int8Array(N).fill(-1); D.vsp = new Float32Array(N); D.vf = new Int8Array(N);
  const OFF = [0, -1.4, 1.4, -2.8, 2.8, -4.2, 4.2], ALP = [.95, .55, .55, .3, .3, .14, .14];
  let k = 0;
  for (let i = NB; i < N; i++){
    if (!keep(i)) continue;
    const sl = slots[k % slots.length], layer = Math.floor(k / slots.length); k++;
    D.vx[i] = sl[0]; D.vy[i] = sl[1] + OFF[Math.min(layer, 6)]; D.vl[i] = Math.max(1.4, sl[2] - 1.3); D.vr[i] = sl[3];
    D.val[i] = layer > 6 ? 0 : ALP[layer];
    if (layer === 0){
      const u0 = (sl[0] - sl[2] / 2 - x0) / Lr, u1 = (sl[0] + sl[2] / 2 - x0) / Lr;
      vpos.forEach((v, n) => { if (v >= u0 && v < u1) { D.vv[i] = n; D.vsp[i] = (v - u0) / (u1 - u0); } });
      if (D.vv[i] < 0 && R() < .05) D.vf[i] = 1 + Math.floor(R() * 4);
    }
  }
  VL = { rows, vpos, base, x0, Lr, pitch };
}

// slots sampled row by row from text drawn off screen (red channel 40 = ordinary, 65 = highlight)
function sampleShapes(draw, R, rowH){
  const off = document.createElement('canvas'), c = off.getContext('2d', { willReadFrequently: true });
  off.width = Math.ceil(W); off.height = Math.ceil(H); draw(c);
  const img = c.getImageData(0, 0, off.width, off.height).data, ow = off.width, oh = off.height, slots = [];
  const on = (x, y) => x >= 0 && y >= 0 && x < ow && y < oh && img[(y * ow + x) * 4 + 3] > 128;
  for (let y = 0; y < oh; y += rowH){
    const yy = Math.round(y); let run = -1, rg = -1;
    for (let x = 0; x <= ow; x++){
      const o = x < ow && on(x, yy), g = o ? (img[(yy * ow + x) * 4] > 52 ? 1 : 0) : -1;
      if (o && run < 0){ run = x; rg = g; }
      else if (run >= 0 && (!o || g !== rg)){
        let p = run;
        while (p < x - 1){ let L = Math.min(x - p, 4 + R() * 8); if (x - p - L < 3) L = x - p; slots.push([p + L / 2, yy, Math.max(1.3, L - 1.3), rg]); p += L; }
        run = o ? x : -1; rg = g;
      }
    }
  }
  return slots;
}
function buildText(R){
  const lines = mobile ? ['These 5 cases', 'are genomically', 'linked.'] : ['These 5 cases are', 'genomically linked.'];
  const fam = '"Archivo", Arial, sans-serif';
  const probe = document.createElement('canvas').getContext('2d');
  let fs = 100; probe.font = '800 100px ' + fam;
  const wMax = Math.max(...lines.map(l => probe.measureText(l).width));
  fs = Math.min(box.w * .96 / wMax * 100, box.h * (mobile ? .26 : .32));
  const lh = fs * 1.02, y0 = box.y + box.h * .48 - lh * lines.length / 2 + fs * .78;
  const slots = shuffle(sampleShapes(c => {
    c.font = '800 ' + fs + 'px ' + fam; c.textBaseline = 'alphabetic';
    lines.forEach((l, n) => {
      let x = box.x + box.w * .02; const y = y0 + n * lh;
      for (const part of l.split(/(5)/)){ c.fillStyle = part === '5' ? 'rgb(65,0,0)' : 'rgb(40,0,0)'; c.fillText(part, x, y); x += c.measureText(part).width; }
    });
  }, R, mobile ? 2.2 : 2.5), R);
  D.xx = new Float32Array(N); D.xy = new Float32Array(N); D.xl = new Float32Array(N); D.xg = new Int8Array(N).fill(-1);
  let k = 0;
  for (let i = NB; i < N; i++){ if (!keep(i)) continue; const sl = slots[k % slots.length]; if (k < slots.length){ D.xg[i] = sl[3]; } D.xx[i] = sl[0]; D.xy[i] = sl[1]; D.xl[i] = sl[2]; k++; }
  TX = { top: y0 - fs * .78, bottom: y0 + (lines.length - 1) * lh + fs * .25, x: box.x + box.w * .02 };
}
function buildEpi(R){
  const cases = [1, 1, 2, 3, 4, 6, 5, 4, 3, 2, 1, 1, 0, 0];
  const n = cases.length, iv = 6;
  const x0 = box.x + box.w * .05, x1 = box.x + box.w * .97, base = box.y + box.h * .86, maxH = box.h * .62;
  const pitch = (x1 - x0) / n, bw = pitch * .72, unit = maxH / 6, rp = mobile ? 1.9 : 2.1, half = bw / 2;
  const slots = [];
  cases.forEach((cnt, w) => {
    const bx = x0 + w * pitch + (pitch - bw) / 2;
    for (let c = 0; c < cnt; c++){
      const cy0 = base - c * unit - 2, cy1 = base - (c + 1) * unit + 2;
      for (let yy = cy0 - rp / 2; yy > cy1; yy -= rp) for (let j = 0; j < 2; j++) slots.push([bx + half * (j + .5), yy, half - 1.4, w < iv ? 1 : 0]);
    }
  });
  shuffle(slots, R);
  D.ex = new Float32Array(N); D.ey = new Float32Array(N); D.el = new Float32Array(N); D.eg = new Int8Array(N).fill(-1);
  let k = 0;
  for (let i = NB; i < N; i++){ if (!keep(i)) continue; const sl = slots[k % slots.length]; if (k < slots.length) D.eg[i] = sl[3]; D.ex[i] = sl[0]; D.ey[i] = sl[1]; D.el[i] = sl[2]; k++; }
  EP = { x0, x1, base, maxH, unit, pitch, n, iv, ivx: x0 + iv * pitch };
}

// ---------- interaction ----------
let mx = -1e5, my = -1e5, pmx = 0, pmy = 0, ripples = [];
stage.addEventListener('pointermove', e => { mx = (e.clientX - SR().left); my = (e.clientY - SR().top); }, { passive: true });
stage.addEventListener('pointerleave', () => { mx = my = -1e5; });
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('button')) return;
  ripples.push({ x: (e.clientX - SR().left), y: (e.clientY - SR().top), t0: performance.now() / 1000, amp: 1 });
  if (ripples.length > 28) ripples.shift();
});

// ---------- timeline ----------
let ended = false, pos = 0, holdT = 0, t0 = null, lastNow = null, sceneT = 0, conv8 = 0, introStart = 0, lastK = -1;
const ORDER_X = ORDER.concat([0]), NU = SCENES.length + 1;           // the extra unit is the bookend: back to the sea and the headline
const UNIT_VH = 75;
story.style.height = 'calc(' + ((NU - 1) * UNIT_VH) + 'vh + 100svh)';
const span = () => Math.max(1, story.offsetHeight - stage.offsetHeight);
const progress = () => clamp((scrollY - story.offsetTop) / span()) * (NU - 1);
const setP = v => window.scrollTo({ top: story.offsetTop + v / (NU - 1) * span(), left: 0, behavior: 'instant' });
SCENES.forEach((s, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Go to ' + s); b.innerHTML = '<i></i>'; b.onclick = () => jump(k); dotsEl.appendChild(b); });
const dots = [...dotsEl.children];
// autoplay
const AP = { on: false, pending: !reduce, N: 0, phase: 'hold', mv: 0 };
const AP_MOVE = 2.2;
function setBtn(state){
  playBtn.dataset.state = state === 'playing' ? 'playing' : 'paused';
  playBtn.querySelector('span').textContent = state === 'playing' ? 'Pause' : state === 'done' ? 'Replay' : 'Play';
  playBtn.setAttribute('aria-label', state === 'playing' ? 'Pause the animated tour' : state === 'done' ? 'Replay the animated tour' : 'Play the animated tour');
  stage.classList.toggle('paused', state !== 'playing');
}
function apStart(){
  let p = progress();
  if (p >= NU - 1.02 || scrollY > story.offsetTop + span() + 4){ setP(0); p = 0; introStart = performance.now() / 1000 - t0; }
  AP.on = true; AP.pending = false; AP.N = Math.round(p); AP.phase = 'hold'; holdT = 0; setP(AP.N); setBtn('playing');
}
function apStop(state){ AP.on = false; AP.pending = false; setBtn(state || 'paused'); }
function apTick(dt, tt){
  if (AP.pending && tt > 1.9){ if (scrollY <= story.offsetTop + 8) apStart(); else apStop(); return; }
  if (!AP.on) return;
  if (AP.phase === 'hold'){
    setP(AP.N); holdT += dt;
    if (holdT > HOLD[Math.min(AP.N, HOLD.length - 1)]){ if (AP.N >= NU - 1){ apStop('done'); return; } AP.phase = 'move'; AP.mv = 0; }
  } else {
    AP.mv += dt / AP_MOVE; const f = clamp(AP.mv);
    setP(AP.N + f);
    if (f >= 1){ AP.N++; AP.phase = 'hold'; holdT = 0; if (AP.N >= NU - 1){ apStop('done'); } }
  }
}
function jump(k){ setP(k); if (AP.on){ AP.N = k; AP.phase = 'hold'; holdT = 0; } }
document.getElementById('skipintro').onclick = () => { apStop(); document.getElementById('about').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
playBtn.onclick = () => { if (AP.on) apStop(); else apStart(); };
const takeOver = () => { if (AP.on || AP.pending) apStop(); };
addEventListener('wheel', takeOver, { passive: true });
addEventListener('touchstart', e => { if (!e.target.closest || !e.target.closest('#stage')) takeOver(); else if (AP.on) holdT = 0; }, { passive: true });
addEventListener('touchmove', takeOver, { passive: true });
addEventListener('keydown', e => {
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) takeOver();
  const inStory = scrollY < story.offsetTop + span() - 2;
  if (inStory && e.key === 'ArrowRight'){ e.preventDefault(); jump(Math.min(NU - 1, Math.round(progress()) + 1)); }
  if (inStory && e.key === 'ArrowLeft'){ e.preventDefault(); jump(Math.max(0, Math.round(progress()) - 1)); }
});
setBtn(AP.pending ? 'playing' : 'paused');

// ---------- scene targets ----------
const o1 = {}, o2 = {};
function stream(i, X, Y, Ww, Hh, t, o, spMul){
  const span = Ww + 60, xx = (D.sx[i] * span + t * D.sp[i] * spMul) % span;
  o.x = X - 30 + xx; o.y = Y + D.row[i] * Hh; o.fade = clamp(Math.min(xx, span - xx) / 70);
}
function set(o, a, l, w, al, c, tail, fray){ o.a = a; o.l = l; o.w = w; o.al = al; o.c = c; o.tail = tail; o.fray = fray; o.sn = undefined; o.dot = 0; }

function tgt(s, i, t, tt, o){
  const z = D.z[i];
  if (i < NB){
    // background sea: full screen, depth-scaled speed and size, parallax with the pointer
    stream(i, 0, -20, W, H + 40, t, o, 1);
    o.x += pmx * (z - .4) * 34; o.y += pmy * (z - .4) * 22;
    if (s === 7){
      const n = D.tile[i], [x0, y0] = tileRect(n), st = tileStatus(n, t), span = TL.tw + 10;
      if (n === TL.sampleTile){ o.x = x0 + D.sx[i] * TL.tw; o.y = y0 + D.trow[i] * TL.th; set(o, 0, 3, .8, 0, C_READ, 0, 0); return; }
      const xx = st === 1 ? (D.sx[i] * span + t * (16 + z * 22)) % span : D.sx[i] * (TL.tw - 8) + 6;
      o.x = x0 - 2 + xx; o.y = y0 + 4 + D.trow[i] * (TL.th - 8);
      const fd = st === 1 ? clamp(Math.min(xx, span - xx) / 8) : 1;
      set(o, 0, Math.min(D.len[i] * .55, TL.tw * .25), .9, (st === 0 ? .05 : st === 1 ? .32 : .2) * fd, st === 2 ? C_BONE : C_READ, 0, 0);
      return;
    }
    const dim = [1, .7, .5, .42, .38, .36, .36, 0, .3, .28, .28, .34][s];
    set(o, 0, D.len[i], .55 + z * .9, (.03 + z * .085) * o.fade * dim, C_READ, 0, 0);
    return;
  }
  if (s === 0){
    stream(i, 0, -20, W, H + 40, t, o, 1.1);
    o.x += pmx * (z - .4) * 34; o.y += pmy * (z - .4) * 22;
    const k = D.slot[i];
    if (k >= 0){
      const sl = D.slots[k], g = sl[3];
      const e = ended ? 0 : reduce ? 1 : ease(clamp((tt - .5 - D.d[i] * 1.3) / 1.3));
      let dx = Math.sin(t * .23 + g * 1.7) * 7, dy = Math.cos(t * .19 + g * 2.3) * 6;
      const ba = t - EG.burst[g];
      if (ba >= 0 && ba < 1.8){
        const L = labels[g], vx = sl[0] - L.cx, vy = sl[1] - L.cy, d = Math.hypot(vx, vy) || 1, kk = Math.sin(Math.PI * ba / 1.8);
        const r = (50 + D.r1[i] * 90) * kk, th = Math.atan2(vy, vx) + kk * (D.r1[i] - .5) * 2.4;
        dx += Math.cos(th) * r + vx / d * 4; dy += Math.sin(th) * r;
      }
      o.x = lerp(o.x, sl[0] + dx, e); o.y = lerp(o.y, sl[1] + dy, e);
      const c = e > .55 ? ORG[g] : C_READ;
      set(o, 0, lerp(D.len[i], sl[2], e), lerp(1, 1.7, e), lerp(.14 * o.fade, .95 * sl[4], e), c, 0, 0);
    } else set(o, 0, D.len[i], 1 + z * .6, .12 * o.fade, C_READ, 0, 0);
    return;
  }
  if (s === 1){
    stream(i, box.x, box.y, box.w, box.h, t, o, 1.25);
    set(o, 0, D.len[i] * 1.1, 1.2 + z * .6, .46 * kBox * o.fade, C_READ, 0, 0);
    return;
  }
  if (s === 11){
    const k = D.bk[i];
    o.x = D.bx[i]; o.y = D.by[i];
    const circ = k === 1 || k === 2 || k === 3 || k === 7 || k === 8, chr = k === 1 || k === 7;
    if (circ){ const rot = t * .025, cx0 = chr ? BR.ccx : BR.pcx, cy0 = chr ? BR.ccy : BR.pcy, dx = o.x - cx0, dy = o.y - cy0, cr = Math.cos(rot), sr = Math.sin(rot); o.x = cx0 + dx * cr - dy * sr; o.y = cy0 + dx * sr + dy * cr; }
    const lr = k === 7 || k === 8, col = k === 3 ? ORG[3] : k === 6 ? ORG[1] : lr ? ORG[2] : C_READ;
    set(o, D.ba[i] + (circ ? t * .025 : 0), D.bl[i], lr ? 1.7 : 1.2, lr ? .95 : (k === 3 ? .95 : k === 6 ? .75 : .5) * kBox * (k === 3 || k === 6 ? 1.6 : 1), col, 0, 0);
    o.sn = D.bsn[i]; o.sp = D.bsp[i];
    if (!keep(i) || !k) o.al = 0;
    return;
  }
  if (s >= 7){
    const q = D.qc[i], bcx = box.x + box.w / 2, bcy = box.y + box.h / 2;
    if (s === 7){
      const [x0, y0] = tileRect(TL.sampleTile), span = TL.tw + 10, xx = (D.sx[i] * span + t * (22 + z * 26)) % span;
      o.x = x0 - 5 + xx; o.y = y0 + 4 + D.row[i] * (TL.th - 8);
      set(o, 0, Math.min(D.len[i] * .6, TL.tw * .3), 1, (D.d[i] < .05 ? .5 : 0) * clamp(Math.min(xx, span - xx) / 8), C_BONE, 0, 0);
      o.sn = -1;
    } else if (s === 8){
      const r = D.vr[i], k = 1 - conv8, row = VL.rows[r];
      const shift = r === 0 ? 0 : row.dx * k, wob = r === 0 ? 0 : Math.sin(t * 1.3 + r * 2 + D.vx[i] * .02) * 3 * k;
      o.x = D.vx[i] + shift + (r ? (D.r1[i] - .5) * 10 * k : 0); o.y = D.vy[i] + wob;
      set(o, 0, D.vl[i], 1.4, D.val[i] * (r === 0 ? 1 : lerp(.55, 1, conv8)), r === 0 || conv8 > .6 ? C_BONE : C_READ, 0, 0);
      const v = D.vv[i];
      if (v >= 0 && (r === 0 || conv8 > .55 || !row.drop[v])){ o.sn = VL.base[v]; o.sp = D.vsp[i]; o.dot = 1; }
      else if (D.vf[i] && r > 0 && conv8 < .55){ o.sn = D.vf[i] - 1; o.sp = .5; o.dot = 1; }
      else o.sn = -1;
    } else if (s === 9){
      o.x = D.xx[i]; o.y = D.xy[i];
      set(o, 0, D.xl[i], mobile ? 1.6 : 1.9, D.xg[i] < 0 ? 0 : .9, D.xg[i] === 1 ? C_SIG : C_BONE, 0, 0);
      o.sn = -1;
    } else {
      o.x = D.ex[i]; o.y = D.ey[i];
      set(o, 0, D.el[i], mobile ? 1.5 : 1.7, D.eg[i] < 0 ? 0 : D.eg[i] === 1 ? .95 : .5, D.eg[i] === 1 ? C_SIG : C_BONE, 0, 0);
      o.sn = -1;
    }
    if (!keep(i)) o.al = 0;
    return;
  }
  if (s >= 3){
    const q = D.qc[i], z2 = .9 + z * .4;
    if (s <= 4){
      // genome / typing
      const th = D.gth[i] + t * .03, r = D.gr[i];
      o.x = G.cx + Math.cos(th) * r; o.y = G.cy + Math.sin(th) * r;
      set(o, th + Math.PI / 2, D.gl[i], 1.2 * z2, .5 * kBox, C_READ, 0, 0);
      o.sn = D.gsn[i]; o.sp = D.gsp[i];
      if (s === 4){ if (D.gh[i]){ o.al = .95; o.c = C_BONE; o.dot = 1; } else { o.al *= .34; o.sn = -1; } }
      else if (D.gerr[i]) o.al *= .9;
    } else {
      // relatedness / signal
      o.x = D.tx[i]; o.y = D.ty[i];
      set(o, D.ta[i], D.tl[i], 1.5, D.tal[i], C_READ, 0, 0);
      o.sn = D.tsn[i]; o.sp = D.tsp[i];
      if (s === 6){ if (D.tc[i]){ o.c = C_SIG; o.al = Math.min(1, D.tal[i] * 1.15); o.sn = -1; } else { o.c = C_DIM; o.al = D.tal[i] * .8; o.sn = -1; } }
    }
    if (!keep(i)) o.al = 0;
    return;
  }
  // s === 2: quality control. A river flows through a gate.
  const span = box.w + 60, spd = 70 + z * 30;
  const xx = (D.sx[i] * span + t * spd) % span, fade = clamp(Math.min(xx, span - xx) / 60);
  const x = box.x - 30 + xx, cy = box.y + box.h * .5, q = D.qc[i];
  const jit = Math.sin(t * 1.4 + D.r1[i] * 40) * 2.2;
  const yRaw = cy + (D.row[i] - .5) * box.h * .66 + jit, yClean = cy + (D.row[i] - .5) * box.h * .34;
  const L = D.len[i] * 1.1, wd = 1.2 + z * .6;
  o.x = x; o.y = yRaw;
  if (x < gate.x){
    const f = fade * kBox;
    if (q === 0) set(o, 0, L, wd, .42 * f, C_READ, 0, 0);
    else if (q === 1) set(o, 0, L * 1.35, wd, .5 * f, C_READ, .3, 0);
    else if (q === 4) set(o, 0, L * 1.3, wd, .46 * f, C_READ, 0, .3);
    else if (q === 2) set(o, 0, L * .55, wd, .42 * f, C_LOWQ, 0, 1);
    else set(o, 0, L, wd, .6 * f, C_HOST, 0, 0);
    return;
  }
  const age = (x - gate.x) / spd, k = ease(clamp(age / .7));
  if (q === 0 || q === 1 || q === 4){ o.y = lerp(yRaw, yClean, k); set(o, 0, L, wd, lerp(.42, .4, k) * fade * kBox, k > .4 ? C_BONE : C_READ, 0, 0); return; }
  if (q === 2){ o.y = yRaw + 14 * age + 46 * age * age; o.x = gate.x + (x - gate.x) * .55; set(o, (D.r1[i] - .5) * age * 1.4, L * .55, wd, .55 * clamp(1 - age / 2) * fade, C_LOWQ, 0, 1); return; }
  o.x = gate.x + (x - gate.x) * .7;
  o.y = lerp(yRaw, box.y + box.h * 1.02 + 40 * age, ease(clamp(age / 1.4)));
  set(o, .5 * ease(clamp(age / 1.4)), L, wd, .65 * clamp(1 - age / 2.4) * fade, C_HOST, 0, 0);
}

// clipped adapter fragments (only in the QC scene)
function frag(j, t, o){
  const i = D.fragOf[j], z = D.z[i];
  const span = box.w + 60, spd = 70 + z * 30, xx = (D.sx[i] * span + t * spd) % span, x = box.x - 30 + xx;
  if (x < gate.x){ o.al = 0; return; }
  const age = (x - gate.x) / spd;
  const cy = box.y + box.h * .5, yRaw = cy + (D.row[i] - .5) * box.h * .66;
  const L = D.len[i] * 1.1;
  o.x = gate.x + 4 + age * 30; o.y = yRaw + 30 * age * age + 6 * age;
  const q4 = D.qc[i] === 4;
  o.a = (D.r1[i] - .5) * age * 2.4; o.l = L * (q4 ? .39 : .45); o.w = 1.3 + z * .6; o.q4 = q4;
  o.al = (q4 ? .7 : .95) * clamp(1 - age / 1.8);
}

// ---------- easter eggs ----------
// 1 fact cards · 2 ACGT letters · 3 mutation inspector · 4 Gram stain · 5 Petri dish · 7 pipeline
// 8 cat · 9 airliner · 10 bike · 11 gravity well · 12 ripple chain · 13 aurora
const EGG_TOTAL = 12;
const EG = { found: new Set(), burst: new Float32Array(8).fill(-99), fact: null, base: false, gram: false, dish: null, nf: null,
  cat: null, plane: null, bike: null, tip: null, hold: null, aurora: false, clicks: [], keys: '', gTimer: 0, idleOpen: 0 };
const toastEl = document.getElementById('toast'); let toastTimer = 0;
function toast(html){ toastEl.innerHTML = html; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 3400); }
function found(n, title){ const fresh = !EG.found.has(n); EG.found.add(n); toast('<b>' + title + '</b>' + (fresh ? ' · ' + EG.found.size + ' of ' + EGG_TOTAL + ' found' : '')); holdT = 0; }
const FACTS = [
  'Its RNA genome is about 30,000 bases long, one of the largest of any RNA virus.',
  'Its genome comes in eight separate segments, which can reshuffle when two strains infect the same cell.',
  'One of the most contagious viruses known: one case can infect 12 to 18 susceptible people.',
  'A large DNA virus, with a genome of about 197,000 bases.',
  'Carbapenemase genes often travel on plasmids, so resistance can jump between bacterial species.',
  'Grows in grape-like clusters. Staphyle is Greek for a bunch of grapes.',
  'Forms tough spores that survive alcohol hand rub, which is why soap and water matter.',
  'Divides only about once a day, so culture takes weeks. Genomics can get answers faster.'
];

// shapes drawn off screen and cut into reads; red channel 40 + 25g marks a part
function shapeSlots(w, h, draw, rowH, R){
  const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h);
  const x = c.getContext('2d', { willReadFrequently: true }); x.lineCap = 'round'; x.lineJoin = 'round'; draw(x);
  const img = x.getImageData(0, 0, c.width, c.height).data, out = [];
  for (let y = 0; y < c.height; y += rowH){
    const yy = Math.round(y); let run = -1, rg = -1;
    for (let X = 0; X <= c.width; X++){
      const on = X < c.width && img[(yy * c.width + X) * 4 + 3] > 128, g = on ? Math.round((img[(yy * c.width + X) * 4] - 40) / 25) : -1;
      if (on && run < 0){ run = X; rg = g; }
      else if (run >= 0 && (!on || g !== rg)){
        let p = run;
        while (p < X - 1){ let L = Math.min(X - p, 3 + R() * 6); if (X - p - L < 2.5) L = X - p; out.push([p + L / 2 - w / 2, yy - h / 2, Math.max(1.2, L - 1), rg]); p += L; }
        run = on ? X : -1; rg = g;
      }
    }
  }
  return out;
}
const pc = g => `rgb(${40 + g * 25},0,0)`;
function buildEggs(R){
  const S = mobile ? .72 : 1;
  // cat, side view, facing right
  const cw = 170 * S, ch = 118 * S;
  const cat = shapeSlots(cw, ch, x => {
    x.fillStyle = pc(0);
    x.beginPath(); x.ellipse(cw * .46, ch * .56, cw * .23, ch * .14, -.04, 0, TAU); x.fill();          // body
    x.beginPath(); x.ellipse(cw * .64, ch * .47, cw * .08, ch * .13, -.5, 0, TAU); x.fill();            // chest and neck
    x.beginPath(); x.ellipse(cw * .75, ch * .32, ch * .13, ch * .115, 0, 0, TAU); x.fill();            // head
    x.beginPath(); x.moveTo(cw * .69, ch * .26); x.lineTo(cw * .695, ch * .09); x.lineTo(cw * .745, ch * .22); x.fill();   // ears
    x.beginPath(); x.moveTo(cw * .77, ch * .22); x.lineTo(cw * .82, ch * .08); x.lineTo(cw * .835, ch * .27); x.fill();
    x.beginPath(); x.ellipse(cw * .835, ch * .36, cw * .03, ch * .035, 0, 0, TAU); x.fill();            // muzzle
    x.strokeStyle = pc(1); x.lineWidth = ch * .045;
    x.beginPath(); x.moveTo(cw * .25, ch * .52); x.bezierCurveTo(cw * .1, ch * .58, cw * .03, ch * .36, cw * .1, ch * .14); x.stroke();   // tail
    [[.6, 2], [.545, 3], [.335, 2], [.28, 3]].forEach(([u, g]) => { x.strokeStyle = pc(g); x.lineWidth = cw * .028; x.beginPath(); x.moveTo(cw * u, ch * .62); x.lineTo(cw * (u + .005), ch * .9); x.stroke(); });
  }, mobile ? 2.4 : 2.6, R);
  // airliner, top view, nose right, four engines
  const pw = 230 * S, ph = 190 * S;
  const plane = shapeSlots(pw, ph, x => {
    x.fillStyle = pc(0);
    const poly = pts => { x.beginPath(); pts.forEach(([u, v], n) => n ? x.lineTo(pw * u, ph * v) : x.moveTo(pw * u, ph * v)); x.fill(); };
    if (x.roundRect){ x.beginPath(); x.roundRect(pw * .06, ph * .46, pw * .88, ph * .08, ph * .04); x.fill(); } else x.fillRect(pw * .06, ph * .46, pw * .88, ph * .08);
    poly([[.56, .47], [.36, .03], [.3, .05], [.42, .47]]); poly([[.56, .53], [.36, .97], [.3, .95], [.42, .53]]);
    poly([[.17, .47], [.08, .29], [.05, .3], [.11, .47]]); poly([[.17, .53], [.08, .71], [.05, .7], [.11, .53]]);
    x.fillStyle = pc(1);
    [[.47, .32], [.4, .18], [.47, .68], [.4, .82]].forEach(([u, v]) => { x.beginPath(); x.ellipse(pw * u, ph * v, pw * .04, ph * .02, 0, 0, TAU); x.fill(); });
  }, mobile ? 2.2 : 2.4, R);
  const engines = [[.43, .32], [.36, .18], [.43, .68], [.36, .82]].map(([u, v]) => [(u - .5) * pw, (v - .5) * ph]);
  // road bike, side view
  const bw = 170 * S, bh = 106 * S, wr = bh * .3;
  const bike = shapeSlots(bw, bh, x => {
    [[.2, 1], [.8, 2]].forEach(([u, g]) => {
      x.strokeStyle = pc(g); x.lineWidth = 3.2 * S; x.beginPath(); x.arc(bw * u, bh * .68, wr, 0, TAU); x.stroke();
      x.lineWidth = 1.3; for (let k = 0; k < 3; k++){ const a = k * Math.PI / 3; x.beginPath(); x.moveTo(bw * u - Math.cos(a) * wr, bh * .68 - Math.sin(a) * wr); x.lineTo(bw * u + Math.cos(a) * wr, bh * .68 + Math.sin(a) * wr); x.stroke(); }
    });
    x.strokeStyle = pc(0); x.lineWidth = 3.4 * S;
    const P = (u, v) => [bw * u, bh * v], line = (a, b) => { x.beginPath(); x.moveTo(...P(...a)); x.lineTo(...P(...b)); x.stroke(); };
    const rear = [.2, .68], bb_ = [.46, .7], seat = [.39, .27], head = [.7, .27], front = [.8, .68];
    line(rear, bb_); line(bb_, seat); line(seat, rear); line(seat, head); line(head, bb_); line(head, front);
    line([.33, .2], [.45, .2]); line(seat, [.39, .2]); line(head, [.73, .16]); line([.73, .16], [.82, .17]);
    x.beginPath(); x.moveTo(...P(.82, .17)); x.quadraticCurveTo(...P(.88, .2), ...P(.83, .32)); x.stroke();
  }, mobile ? 2.2 : 2.4, R);
  const wheels = [[(.2 - .5) * bw, (.68 - .5) * bh], [(.8 - .5) * bw, (.68 - .5) * bh]];
  // background reads are lent to the eggs; give each egg its own stretch
  const want = { cat: cat.length, plane: plane.length, trail: mobile ? 360 : 700, bike: bike.length, dish: mobile ? 260 : 460 };
  const scale = Math.min(1, (NB * .8) / Object.values(want).reduce((a, b) => a + b, 0));
  EG.role = new Int8Array(NB); EG.slot = new Int32Array(NB);
  let p = 0; const roles = ['cat', 'plane', 'trail', 'bike', 'dish'];
  const sets = { cat, plane, bike };
  EG.shapes = { cat, plane, bike, engines, wheels, wr, cw, ch, pw, ph, bw, bh };
  roles.forEach((r, ri) => {
    const n = Math.floor(want[r] * scale);
    for (let j = 0; j < n && p < NB; j++, p++){ EG.role[p] = ri + 1; EG.slot[p] = sets[r] ? Math.floor(j * sets[r].length / n) : j; }
    EG['n_' + r] = n;
  });
}

// where an egg wants a borrowed background read; returns blend weight
const EO = {};
function eggBg(i, T, o){
  const role = EG.role[i]; if (!role) return 0;
  const sl = EG.slot[i], S = EG.shapes;
  if (role === 1 && EG.cat){
    const c = EG.cat, s = S.cat[sl], g = s[3];
    let x = s[0], y = s[1];
    if (g === 2 || g === 3){ const ph = Math.sin(c.dist * .11) * (g === 2 ? 1 : -1) * (c.state === 'sit' ? 0 : 1); x += ph * 3.5; y -= Math.max(0, ph) * 2; }
    if (g === 1){ const px = -S.cw * .27, py = 0, a = Math.sin(T * (c.state === 'sit' ? 6 : 3)) * (c.state === 'sit' ? .45 : .25), dx = x - px, dy = y - py; x = px + dx * Math.cos(a) - dy * Math.sin(a); y = py + dx * Math.sin(a) + dy * Math.cos(a); }
    o.x = c.x + x * c.dir; o.y = c.y + y + Math.sin(c.dist * .22) * (c.state === 'sit' ? 0 : .8);
    o.a = 0; o.l = s[2]; o.w = 1.4; o.al = .75; o.c = g === 1 ? C_SOFT : C_BONE; o.sn = -1; o.tail = 0; o.fray = 0;
    return c.w;
  }
  if (role === 2 && EG.plane){
    const pl = EG.plane, s = S.plane[sl];
    o.x = pl.x + s[0]; o.y = pl.y + s[1]; o.a = 0; o.l = s[2]; o.w = 1.4; o.al = .8; o.c = C_BONE; o.sn = -1; o.tail = 0; o.fray = 0;
    return pl.vis;
  }
  if (role === 3 && EG.plane){
    const pl = EG.plane, n = EG.n_trail, tau = (sl / n) * 2.8, ae = pl.age - tau;
    if (ae < 0 || ae > pl.dur){ o.al = 0; return 1; }
    const [px, py] = planePos(ae), eg = S.engines[sl % 4];
    o.x = px + eg[0] - 6 - (D.r1[i] - .5) * 6; o.y = py + eg[1] + tau * 5 + Math.sin(tau * 3 + sl) * tau * 2.5;
    o.a = 0; o.l = 6 + tau * 3; o.w = 1.3 + tau * .5; o.al = .5 * (1 - tau / 2.8); o.c = C_BONE; o.sn = -1; o.tail = 0; o.fray = 0;
    return 1;
  }
  if (role === 4 && EG.bike){
    const bk = EG.bike, s = S.bike[sl], g = s[3];
    let x = s[0], y = s[1];
    if (g === 1 || g === 2){ const [wx, wy] = S.wheels[g - 1], a = -bk.dist / S.wr, dx = x - wx, dy = y - wy; x = wx + dx * Math.cos(a) - dy * Math.sin(a); y = wy + dx * Math.sin(a) + dy * Math.cos(a); }
    o.x = bk.x + x; o.y = bk.y + y; o.a = 0; o.l = s[2]; o.w = 1.5; o.al = .8; o.c = g ? C_READ : C_BONE; o.sn = -1; o.tail = 0; o.fray = 0;
    return bk.vis;
  }
  if (role === 5 && EG.dish){
    const d = EG.dish, age = T - d.t0, col = d.col[sl % d.col.length], grow = ease(clamp(age / 2.4)), rr = Math.sqrt(D.r1[i]) * col.r * grow, th = sl * 2.399;
    o.x = d.x + col.x + Math.cos(th) * rr; o.y = d.y + col.y + Math.sin(th) * rr; o.a = th; o.l = 3 + D.r1[i] * 2; o.w = 1.3;
    o.al = .8 * clamp(age / .4) * clamp((d.life - age) / 1); o.c = col.c; o.sn = -1; o.tail = 0; o.fray = 0;
    return clamp(age / .3) * clamp((d.life - age) / .6);
  }
  return 0;
}
function planePos(age){ const pl = EG.plane, f = age / pl.dur; return [-EG.shapes.pw + (W + 2 * EG.shapes.pw) * f, H * .15 + Math.sin(age * .7) * 8]; }

// the pipeline egg: reads stream through process boxes
const NF_STEPS = ['FASTQC', 'TRIM', 'MAP', 'CALL', 'TYPE', 'REPORT'];
function nfLayout(){
  const x0 = mobile ? 24 : W * .4, x1 = W - (mobile ? 24 : W * .04), cy = mobile ? H * .32 : H * .5;
  const span = (x1 - x0) / NF_STEPS.length, bw = Math.min(118, span * .8), bh = mobile ? 34 : 46;
  return { x0, x1, cy, span, bw, bh, cx: NF_STEPS.map((_, n) => x0 + span * (n + .5)) };
}
function eggNF(i, T, o){
  const nf = EG.nf; if (!nf) return 0;
  const L = nfLayout(), z = D.z[i];
  let p = (D.sx[i] + (T - nf.t0) * (.07 + .07 * z)) % 1;
  if (nf.resume) p = .5 + p * .5;
  const X = L.x0 + L.span * .5 + p * (L.x1 - L.x0 - L.span);
  const n = Math.round((X - L.x0) / L.span - .5), inBox = Math.abs(X - L.cx[Math.max(0, Math.min(5, n))]) < L.bw / 2 - 4;
  o.x = X; o.y = L.cy + (D.row[i] - .5) * 2 * (inBox ? L.bh * .36 : 2.5);
  o.a = 0; o.l = inBox ? 5 : 7; o.w = 1.2; o.al = D.d[i] < (nf.resume ? .18 : .3) ? (inBox ? .32 : .75) : 0; o.c = C_BONE; o.sn = -1; o.tail = 0; o.fray = 0;
  return nf.w;
}

function updateEggs(T, dt, ka, u){
  const opening = ka === 0 && u < .05;
  // cat
  const c = EG.cat;
  if (c){
    c.age += dt;
    const near = mx > -1e4 && my > H * .5 && Math.abs(mx - c.x) < 320;
    if (c.age > 16){ c.state = 'leave'; c.dir = 1; }
    else if (c.state === 'sit'){ c.sitT -= dt; if (c.sitT < 0) c.state = 'walk'; }
    else if (near && c.state !== 'leave'){ const d = mx - c.x; c.dir = d >= 0 ? 1 : -1; if (Math.abs(d) < 40){ c.state = 'sit'; c.sitT = 2.6; } else { c.state = 'chase'; c.x += c.dir * 120 * dt; c.dist += 120 * dt; } }
    else { c.state = c.state === 'leave' ? 'leave' : 'walk'; c.x += c.dir * 46 * dt; c.dist += 46 * dt; if (c.x > W + 60) c.dir = -1; if (c.x < -60) c.dir = 1; }
    if (c.state === 'leave'){ c.x += 70 * dt; c.dist += 70 * dt; }
    c.w = clamp(c.age / .8) * (c.x > W + 140 ? 0 : 1);
    if (c.x > W + 160 && c.state === 'leave') EG.cat = null;
  }
  // airliner and contrail
  const pl = EG.plane;
  if (pl){ pl.age += dt; const [x, y] = planePos(Math.min(pl.age, pl.dur)); pl.x = x; pl.y = y; pl.vis = pl.age < pl.dur ? 1 : 0; if (pl.age > pl.dur + 3) EG.plane = null; }
  // bike
  const bk = EG.bike;
  if (bk){ bk.age += dt; const v = (W + 2 * EG.shapes.bw) / bk.dur; bk.x = -EG.shapes.bw + bk.age * v; bk.dist = bk.age * v; bk.y = H * (mobile ? .6 : .8); bk.vis = clamp(bk.age / .4) * clamp((bk.dur - bk.age) / .4); if (bk.age > bk.dur) EG.bike = null; }
  // dish
  if (EG.dish && T - EG.dish.t0 > EG.dish.life) EG.dish = null;
  // pipeline
  const nf = EG.nf;
  if (nf){ const a = T - nf.t0; nf.w = ease(clamp(a / .9)) * ease(clamp((nf.dur - a) / .9)); if (a > nf.dur) EG.nf = null; }
  // gravity well
  if (EG.hold){ const g = clamp((T - EG.hold.t0 - .35) / 1.2); EG.hold.g = g; if (g > .25 && !EG.hold.told){ EG.hold.told = true; found(11, 'Gravity well'); } }
  // idle in the opening: the bike and cat wander through on their own
  if (opening && !AP.on){ EG.idleOpen += dt; if (EG.idleOpen > 9 && !EG.bike && !EG.bikeDone){ EG.bike = { age: 0, dur: 10 }; EG.bikeDone = true; } if (EG.idleOpen > 4 && EG.idleOpen < 5 && !EG.cat && EG.found.size > 2) startCat(); }
  else EG.idleOpen = 0;
}
function startCat(){ if (EG.cat) return; EG.cat = { age: 0, x: -80, y: H * (mobile ? .66 : .84), dir: 1, dist: 0, state: 'walk', sitT: 0, w: 0 }; }

// eggs drawn on the overlay
function eggOverlay(T, t){
  oc.globalAlpha = 1;
  const f = EG.fact;
  if (f){
    const a = Math.max(0, T - f.t0), al = Math.max(.05, clamp(a / .4)) * clamp((5.5 - a) / .6);
    if (a > 5.5) EG.fact = null; else {
      const L = labels[f.g], w = mobile ? 200 : 250, x = clamp(L.x - w / 2, 12, W - w - 12);
      const lines = wrapText(FACTS[f.g], w - 24, '500 13px Archivo, Arial, sans-serif'), h = 34 + lines.length * 17;
      const y = L.y + 12 + h > H - 96 ? Math.max(12, L.y1 - h - 14) : L.y + 12;
      oc.globalAlpha = al; oc.fillStyle = 'rgba(11,20,48,.92)'; oc.strokeStyle = ORGCSS[f.g];
      oc.beginPath(); if (oc.roundRect) oc.roundRect(x, y, w, h, 10); else oc.rect(x, y, w, h); oc.fill(); oc.stroke();
      oc.font = (CAST[f.g].it ? 'italic ' : '') + '700 13px Archivo, Arial, sans-serif'; oc.fillStyle = ORGCSS[f.g]; oc.textAlign = 'left'; oc.fillText(CAST[f.g].name, x + 12, y + 20);
      oc.font = '500 13px Archivo, Arial, sans-serif'; oc.fillStyle = '#E8EEF0'; lines.forEach((l, n) => oc.fillText(l, x + 12, y + 39 + n * 17));
    }
  }
  const d = EG.dish;
  if (d){
    const a = Math.max(0, T - d.t0), al = clamp(a / .4) * clamp((d.life - a) / .8);
    oc.globalAlpha = al; oc.fillStyle = 'rgba(233,201,143,.07)'; oc.strokeStyle = 'rgba(232,238,240,.55)'; oc.lineWidth = 1.5;
    oc.beginPath(); oc.arc(d.x, d.y, d.r, 0, TAU); oc.fill(); oc.stroke();
    oc.beginPath(); oc.arc(d.x, d.y, d.r + 5, 0, TAU); oc.strokeStyle = 'rgba(232,238,240,.25)'; oc.stroke(); oc.lineWidth = 1;
  }
  const nf = EG.nf;
  if (nf && nf.w > .01){
    const L = nfLayout();
    oc.globalAlpha = nf.w;
    oc.font = '500 12px ui-monospace, Menlo, Consolas, monospace'; oc.fillStyle = '#7D96A2'; oc.textAlign = 'left';
    oc.fillText(nf.resume ? '$ nextflow run pathogen-genomics -resume' : '$ nextflow run pathogen-genomics', L.x0, L.cy - L.bh / 2 - 22);
    NF_STEPS.forEach((n, k) => {
      const cached = nf.resume && k < 3, x = L.cx[k] - L.bw / 2, y = L.cy - L.bh / 2;
      oc.strokeStyle = cached ? '#7EDC8A' : '#8FA9B5'; oc.lineWidth = 1.2;
      oc.beginPath(); if (oc.roundRect) oc.roundRect(x, y, L.bw, L.bh, 8); else oc.rect(x, y, L.bw, L.bh); oc.stroke();
      oc.font = '650 11px Archivo, Arial, sans-serif'; oc.fillStyle = cached ? '#7EDC8A' : '#E8EEF0'; oc.textAlign = 'center';
      oc.fillText(n, L.cx[k], y - 7);
      if (cached){ oc.font = '500 10px Archivo, Arial, sans-serif'; oc.fillText('cached', L.cx[k], y + L.bh + 14); }
      if (k < 5){ const ax = x + L.bw + 3, bx2 = L.cx[k + 1] - L.bw / 2 - 3; oc.strokeStyle = '#34477A'; oc.beginPath(); oc.moveTo(ax, L.cy + L.bh * .5 + 6); oc.lineTo(bx2, L.cy + L.bh * .5 + 6); oc.stroke(); }
    });
    oc.lineWidth = 1;
  }
  const tip = EG.tip;
  if (tip){
    const a = Math.max(0, T - tip.t0), al = Math.max(.05, clamp(a / .2)) * clamp((3.6 - a) / .5);
    if (a > 3.6) EG.tip = null; else {
      const w = 206, h = 60, x = clamp(tip.x + 14, 8, W - w - 8), y = clamp(tip.y - h - 14, 8, H - h - 8);
      oc.globalAlpha = al; oc.strokeStyle = SNPCSS[tip.k]; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(tip.x, tip.y, 6, 0, TAU); oc.stroke(); oc.lineWidth = 1;
      oc.fillStyle = 'rgba(11,20,48,.94)'; oc.strokeStyle = '#22305A'; oc.beginPath(); if (oc.roundRect) oc.roundRect(x, y, w, h, 8); else oc.rect(x, y, w, h); oc.fill(); oc.stroke();
      oc.textAlign = 'left'; oc.font = '700 14px Archivo, Arial, sans-serif'; oc.fillStyle = '#E8EEF0'; oc.fillText(tip.head, x + 12, y + 21);
      const hw = oc.measureText(tip.head + '  ').width; oc.font = '650 12px Archivo, Arial, sans-serif'; oc.fillStyle = SNPCSS[tip.k]; oc.fillText(tip.gene, x + 12 + hw, y + 21);
      oc.font = '500 11px Archivo, Arial, sans-serif'; oc.fillStyle = '#B9CAD2'; oc.fillText(tip.l2, x + 12, y + 38);
      oc.fillStyle = '#7D96A2'; oc.fillText(tip.l3, x + 12, y + 52);
    }
  }
  // magnifier for the ACGT letters
  if (EG.base && mx > -1e4){
    const R0 = mobile ? 60 : 84, mag = 2.4;
    oc.globalAlpha = 1; oc.save(); oc.beginPath(); oc.arc(mx, my, R0, 0, TAU); oc.fillStyle = 'rgba(11,20,48,.9)'; oc.fill(); oc.clip();
    oc.font = '700 9px ui-monospace, Menlo, Consolas, monospace'; oc.textAlign = 'center'; oc.textBaseline = 'middle';
    const lim = R0 / mag + 6;
    for (let i = 0; i < N; i++){
      const b = i * STRIDE, x = inst[b], y = inst[b + 1];
      if (Math.abs(x - mx) > lim || Math.abs(y - my) > lim || inst[b + 5] < .08) continue;
      const l = inst[b + 3], a = inst[b + 2], cells = Math.max(1, Math.floor(l / 3)), ca = Math.cos(a), sa = Math.sin(a);
      for (let q = 0; q < cells; q++){
        const s = (q + .5) * 3 - l / 2, px = mx + (x + ca * s - mx) * mag, py = my + (y + sa * s - my) * mag;
        const hsh = (Math.sin(q * 12.9898 + D.r1[i] * 78.233) * 43758.5453) % 1, k = Math.floor(Math.abs(hsh) * 4) % 4;
        oc.fillStyle = SNPCSS[k]; oc.fillText('ACGT'[k], px, py);
      }
    }
    oc.restore(); oc.textBaseline = 'alphabetic';
    oc.strokeStyle = '#E8EEF0'; oc.globalAlpha = .6; oc.beginPath(); oc.arc(mx, my, R0, 0, TAU); oc.stroke(); oc.globalAlpha = 1;
  }
  oc.globalAlpha = 1;
}
function wrapText(str, w, font){ oc.font = font; const out = []; let line = ''; str.split(' ').forEach(word => { const t2 = line ? line + ' ' + word : word; if (oc.measureText(t2).width > w && line){ out.push(line); line = word; } else line = t2; }); if (line) out.push(line); return out; }
const SNPCSS = ['#3DBE7A', '#4A90E2', '#E07B39', '#E5484D'];

// aurora behind the reads, late at night (or on request)
function drawSky(t){
  sc2.clearRect(0, 0, W, H);
  if (!EG.aurora || reduce) return;
  sc2.globalCompositeOperation = 'lighter';
  const bands = [['63,208,201', .11, 0], ['126,220,138', .085, 1.7], ['180,155,255', .06, 3.1]];
  bands.forEach(([rgb, a, ph]) => {
    for (let k = 0; k < 3; k++){
      sc2.beginPath();
      const yb = H * (.12 + k * .06);
      for (let x = 0; x <= W; x += 16){ const y = yb + Math.sin(x * .004 + t * .25 + ph + k) * 40 + Math.sin(x * .011 - t * .4 + ph) * 14; x ? sc2.lineTo(x, y) : sc2.moveTo(x, y); }
      const g = sc2.createLinearGradient(0, yb - 80, 0, yb + 120);
      g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(.5, `rgba(${rgb},${a / (k + 1)})`); g.addColorStop(1, `rgba(${rgb},0)`);
      sc2.strokeStyle = g; sc2.lineWidth = 70 - k * 15; sc2.stroke();
    }
  });
  sc2.globalCompositeOperation = 'source-over';
}

// ---------- egg triggers ----------
function sceneNow(){ const k = Math.min(SCENES.length - 1, Math.floor(pos)), u = clamp(pos - k); return u < .05 ? ORDER_X[k] : u > .95 ? ORDER_X[k + 1] : -1; }
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('button')) return;
  const T = performance.now() / 1000, x = (e.clientX - SR().left), y = (e.clientY - SR().top), sc = sceneNow();
  holdT = 0;
  EG.hold = { t0: T, g: 0 };
  // a click on a cat or a bike
  const c = EG.cat; if (c && Math.abs(x - c.x) < EG.shapes.cw * .5 && Math.abs(y - c.y) < EG.shapes.ch * .5){ ripples.push({ x, y, t0: T, amp: .5 }); found(8, 'Mrrp.'); return; }
  const bk = EG.bike; if (bk && Math.abs(x - bk.x) < EG.shapes.bw * .5 && Math.abs(y - bk.y) < EG.shapes.bh * .5){ found(10, 'Out for a ride: opening the Gear Up 4 CF page'); setTimeout(() => { location.href = 'personal-projects/gearup4cf/'; }, 1100); return; }
  // ripple chain: five quick clicks, spread around
  EG.clicks.push({ t: T, x, y }); EG.clicks = EG.clicks.filter(q => T - q.t < 1.6);
  const spread = EG.clicks.length >= 5 && Math.max(...EG.clicks.map(q => Math.hypot(q.x - x, q.y - y))) > 60;
  if (spread){ EG.clicks = []; for (let j = 0; j < 16; j++) ripples.push({ x: W * (.08 + Math.random() * .84), y: H * (.08 + Math.random() * .84), t0: T + .15 + j * .11, amp: 1 }); found(12, 'Chain reaction'); }
  // Petri dish: three clicks on the same spot
  const recent = EG.clicks.filter(q => T - q.t < .7 && Math.hypot(q.x - x, q.y - y) < 30);
  if (recent.length === 3 && !EG.dish){
    const r = mobile ? 52 : 72, col = Array.from({ length: 7 }, (_, k) => { const a = k * 2.4 + Math.random(), rr = Math.sqrt(Math.random()) * r * .62; return { x: Math.cos(a) * rr, y: Math.sin(a) * rr, r: 6 + Math.random() * 11, c: [C_BONE, hex('#E9C98F'), hex('#FFD166')][k % 3] }; });
    EG.dish = { x, y, r, col, t0: T, life: 7 }; found(5, 'Something is growing');
  }
  // the opening: pathogens burst into reads with a fact; the sky sends an airliner over
  if (sc === 0 && (T - t0 - introStart) > 2.6){
    const L = labels.find(L => x > L.x1 - 12 && x < L.x2 + 12 && y > L.y1 - 12 && y < L.y2 + 12);
    if (L){ EG.burst[L.g] = T - t0; EG.fact = { g: L.g, t0: T }; found(1, 'Pathogen facts'); }
    else if (y < H * .16 && !EG.plane){ EG.plane = { age: 0, dur: 7.5, x: -999, y: 0, vis: 0 }; found(9, 'Cleared for take-off'); }
  }
  if (EG.clicks.length >= 3 && T - EG.clicks[0].t < 1.6 && !EG.cat && EG.found.size >= 1 && Math.random() < .25) startCat();
});
addEventListener('pointerup', () => {
  const h = EG.hold; EG.hold = null;
  if (h && h.g > .3 && mx > -1e4) ripples.push({ x: mx, y: my, t0: performance.now() / 1000, amp: 1 + h.g * 2.2 });
});
stage.addEventListener('dblclick', e => {
  const x = (e.clientX - SR().left), y = (e.clientY - SR().top); let best = -1, bd = 16;
  for (let i = 0; i < N; i++){
    const b = i * STRIDE; if (inst[b + 12] < 0 || inst[b + 14] < .08) continue;
    const s = (inst[b + 12] - .5) * inst[b + 3], px = inst[b] + Math.cos(inst[b + 2]) * s, py = inst[b + 1] + Math.sin(inst[b + 2]) * s, d = Math.hypot(px - x, py - y);
    if (d < bd){ bd = d; best = i; EG.tipPos = [px, py]; }
  }
  if (best < 0) return;
  const k = inst[best * STRIDE + 13] | 0, others = [0, 1, 2, 3].filter(q => q !== k), sc = sceneNow(), T0 = performance.now() / 1000;
  let tip = null;
  if ((sc === 3 || sc === 4) && best >= NB){
    if (D.gv[best] >= 0){
      const v = G.VAR[D.gv[best]];
      tip = { head: v.ref + ' → ' + v.alt, gene: v.lab || 'SNP', l2: 'H37Rv ' + v.p.toLocaleString('en-CA'), l3: v.minor ? 'allele frequency 31% · minority' : 'allele frequency 100% · 92×' };
    } else if (D.gerr[best]){
      const pos = Math.round(((wrapA(D.gth[best] + Math.PI / 2) + Math.PI) / TAU) * G.GL);
      tip = { head: 'ACGT'[others[0]] + ' → ' + 'ACGT'[k], gene: 'sequencing error', l2: 'H37Rv ' + pos.toLocaleString('en-CA'), l3: '1 of ' + (80 + Math.floor(Math.random() * 20)) + ' reads · not called' };
    }
  } else if (sc === 11 && best >= NB && D.bv[best] >= 0){
    const m = BR.SM[D.bv[best]];
    tip = { head: m[1] + ' → ' + m[2], gene: m[3], l2: 'SARS-CoV-2 ' + m[0].toLocaleString('en-CA'), l3: 'Wuhan-Hu-1 coordinates' };
  }
  if (!tip){ const m = 24 + Math.floor(Math.random() * 40); tip = { head: 'ACGT'[others[Math.floor(Math.random() * 3)]] + ' → ' + 'ACGT'[k], gene: '', l2: 'illustrative read', l3: 'seen in ' + (m - Math.floor(Math.random() * 3)) + ' of ' + m + ' reads' }; }
  EG.tip = Object.assign(tip, { x: EG.tipPos[0], y: EG.tipPos[1], t0: T0, k });
  found(3, 'Mutation inspector');
});
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
  const ch = e.key.toLowerCase(); EG.keys = (EG.keys + ch).slice(-16);
  clearTimeout(EG.gTimer);
  const has = w => EG.keys.endsWith(w);
  if (has('acgt')){ EG.base = !EG.base; EG.keys = ''; found(2, EG.base ? 'Sequence view: move over the reads' : 'Sequence view off'); return; }
  if (has('-resume')){ EG.nf = { t0: performance.now() / 1000, dur: 8, resume: true, w: 0 }; found(7, 'Resumed: cached steps skipped'); EG.keys = ''; return; }
  if (has('nextflow')){ EG.nf = { t0: performance.now() / 1000, dur: 8, resume: false, w: 0 }; found(7, 'nextflow run'); return; }
  if (has('747')){ if (!EG.plane) EG.plane = { age: 0, dur: 7.5, x: -999, y: 0, vis: 0 }; found(9, 'Cleared for take-off'); EG.keys = ''; return; }
  if (has('meow') || has('cat')){ startCat(); found(8, 'Here, kitty'); EG.keys = ''; return; }
  if (has('bike') || has('ride')){ if (!EG.bike) EG.bike = { age: 0, dur: 10 }; found(10, 'Out for a ride'); EG.keys = ''; return; }
  if (has('aurora') || has('night')){ EG.aurora = !EG.aurora; found(13, EG.aurora ? 'Northern lights' : 'Northern lights off'); EG.keys = ''; return; }
  if (ch === 'g') EG.gTimer = setTimeout(() => { EG.gram = !EG.gram; found(4, EG.gram ? 'Gram stain: purple positive, pink negative' : 'Stain washed off'); }, 450);
});
{ const h = new Date().getHours(); if (h >= 21 || h < 5){ EG.aurora = true; setTimeout(() => found(13, 'Northern lights, for the night owls'), 4500); } }

// ---------- frame ----------
let cur;
function frame(now){
  const T = now / 1000;
  if (t0 === null){ t0 = T; lastNow = T; }
  const dt = Math.min(.05, T - lastNow); lastNow = T;
  const t = reduce ? 0 : T - t0;
  let tt = reduce ? 99 : T - t0 - introStart;

  // the timeline follows the scroll position: each unit rests for 30%, then transitions
  if (!document.hidden && SR().bottom < 1){ requestAnimationFrame(frame); return; }   // scrolled past: rest
  apTick(dt, tt);
  const P = progress(), Pk = Math.floor(P), fr = P - Pk;
  pos = Math.min(NU - 1, Pk + ease(clamp((fr - .3) / .7)));
  ended = P > NU - 2 + .3;
  const k = Math.min(SCENES.length - 1, Math.floor(pos)), u = clamp(pos - k), ka = ORDER_X[k], kb = ORDER_X[k + 1];
  const atRest = u < 1e-3 || u > 1 - 1e-3, kr = u > .5 ? k + 1 : k;
  sceneT = atRest && kr === lastK ? sceneT + dt : 0; lastK = atRest ? kr : -1;
  conv8 = pos < POS[8] - 1e-3 ? 0 : pos > POS[8] + 1e-3 ? 1 : ease(clamp((sceneT - .6) / 2.4));
  const wS = id => id === ka ? 1 - u : id === kb ? u : 0;
  pmx += ((mx > -1e4 ? mx / W - .5 : 0) - pmx) * .05; pmy += ((my > -1e4 ? my / H - .5 : 0) - pmy) * .05;

  // ripples
  ripples = ripples.filter(r => T - r.t0 < 2.6);
  updateEggs(T, dt, ka, u);
  const well = EG.hold && EG.hold.g > 0 && mx > -1e4 ? EG.hold.g : 0;

  const sm = cur.init ? .2 : 1;
  for (let i = 0; i < N; i++){
    tgt(ka, i, t, tt, o1);
    let o = o1;
    if (u > 0){
      tgt(kb, i, t, tt, o2);
      const e = (i >= NB && ka === 1 && kb === 7) ? ease(u) : ease(clamp(u * 1.6 - D.d[i] * .6));
      o1.x = lerp(o1.x, o2.x, e); o1.y = lerp(o1.y, o2.y, e); o1.l = lerp(o1.l, o2.l, e); o1.w = lerp(o1.w, o2.w, e);
      o1.al = lerp(o1.al, o2.al, e); o1.a = o1.a + wrapA(o2.a - o1.a) * e; o1.tail = lerp(o1.tail, o2.tail, e); o1.fray = lerp(o1.fray, o2.fray, e);
      if (e > .5){ o1.c = o2.c; o1.sn = o2.sn; o1.sp = o2.sp; o1.dot = o2.dot; }
    }
    if (i < NB){ const w = eggBg(i, T, EO); if (w > 0){ o.x = lerp(o.x, EO.x, w); o.y = lerp(o.y, EO.y, w); o.al = lerp(o.al, EO.al, w); o.l = lerp(o.l, EO.l, w); o.w = lerp(o.w, EO.w, w); o.a = w > .5 ? EO.a : o.a; if (w > .5){ o.c = EO.c; o.sn = -1; } } else if (EG.nf) o.al *= 1 - EG.nf.w * .7; }
    else if (EG.nf){ const w = eggNF(i, T, EO); if (w > 0){ o.x = lerp(o.x, EO.x, w); o.y = lerp(o.y, EO.y, w); o.al = lerp(o.al, EO.al, w); o.l = lerp(o.l, EO.l, w); if (w > .5){ o.c = EO.c; o.sn = -1; o.tail = 0; o.fray = 0; o.a = 0; } } }
    let x = o.x, y = o.y, al = o.al;
    if (well > 0){
      const dx = x - mx, dy = y - my, d = Math.sqrt(dx * dx + dy * dy) || 1, f = Math.exp(-d / 280), sh = 1 - well * .9 * f, rot = well * 2.4 * f;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      x = mx + (dx * cr - dy * sr) * sh; y = my + (dx * sr + dy * cr) * sh; al *= 1 + well * f;
    }
    // pointer parting
    if (!reduce && mx > -1e4){
      const z = D.z[i], Rr = 105 + z * 70, dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
      if (d2 < Rr * Rr){ const d = Math.sqrt(d2) || 1, f = 1 - d / Rr, push = f * f * (18 + z * 46); x += dx / d * push; y += dy / d * push; al *= 1 + f * .6; }
    }
    // ripples
    for (let r = 0; r < ripples.length; r++){
      const R_ = ripples[r], age = T - R_.t0; if (age < 0) continue;
      const dx = x - R_.x, dy = y - R_.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const g = Math.exp(-Math.pow((d - age * 560) / 55, 2)) * Math.exp(-age * 1.4);
      if (g > .01){ const z = D.z[i], push = g * (30 + z * 44) * (R_.amp || 1); x += dx / d * push; y += dy / d * push; al += g * .6 * (.4 + z) * Math.min(1.6, R_.amp || 1); }
    }
    // smoothing (snaps when a stream wraps)
    if (Math.abs(x - cur.x[i]) > W * .3){ cur.x[i] = x; cur.y[i] = y; cur.al[i] = 0; }
    cur.x[i] += (x - cur.x[i]) * sm; cur.y[i] += (y - cur.y[i]) * sm; cur.al[i] += (al - cur.al[i]) * sm;
    const b = i * STRIDE, c = EG.gram && (o.c === C_READ || o.c === C_BONE) ? (D.r1[i] < .5 ? C_PURP : C_PINK) : o.c;
    inst[b] = cur.x[i]; inst[b+1] = cur.y[i]; inst[b+2] = o.a; inst[b+3] = o.l;
    inst[b+4] = o.w * (mobile ? .85 : 1); inst[b+5] = Math.min(1, cur.al[i]); inst[b+6] = o.tail; inst[b+7] = o.fray;
    inst[b+8] = c[0]; inst[b+9] = c[1]; inst[b+10] = c[2]; inst[b+11] = D.r1[i];
    // mutation dots show on ordinary (grey/white) reads, brighter than the read itself so they stand out in the sea
    const sn = o.sn !== undefined ? o.sn : D.snp[i], sp = o.sn !== undefined ? o.sp : D.spos[i], plain = o.c === C_READ || o.c === C_BONE || o.dot;
    inst[b+12] = sn >= 0 && plain ? sp : -1; inst[b+13] = sn; inst[b+14] = sn >= 0 && plain ? Math.min(.95, cur.al[i] * (i < NB ? 3.2 : 2.4) + (i < NB ? 0 : .08)) : 0; inst[b+15] = 0;
  }
  cur.init = true;
  // adapter fragments, weighted by QC scene presence
  const wQC = wS(2);
  const fo = {};
  for (let j = 0; j < NF; j++){
    const b = (N + j) * STRIDE;
    if (wQC < .01){ inst[b+5] = 0; inst[b+12] = -1; inst[b+14] = 0; continue; }
    frag(j, t, fo);
    const fc = fo.q4 ? C_LOWQ : C_ADAPT;
    inst[b] = fo.x; inst[b+1] = fo.y; inst[b+2] = fo.a; inst[b+3] = fo.l; inst[b+4] = fo.w; inst[b+5] = fo.al * wQC; inst[b+6] = fo.q4 ? 0 : 1; inst[b+7] = fo.q4 ? 1 : 0;
    inst[b+8] = fc[0]; inst[b+9] = fc[1]; inst[b+10] = fc[2]; inst[b+11] = D.r1[N > 0 ? D.fragOf[j] : 0]; inst[b+12] = -1; inst[b+14] = 0;
  }

  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.res, W, H); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.baseMode, EG.base ? 1 : 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, ib);
  gl.bufferData(gl.ARRAY_BUFFER, inst, gl.DYNAMIC_DRAW);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N + NF);

  drawSky(t);
  overlay(wS, t, tt);
  eggOverlay(T, t);
  ui(k, u, tt);
  requestAnimationFrame(frame);
}

// ---------- overlay: labels, gate, quality profiles ----------
function overlay(wS, t, tt){
  oc.clearRect(0, 0, W, H);
  // organism names
  const w0 = ended ? 0 : wS(0) * (reduce ? 1 : clamp((tt - 2.2) / .8));
  if (w0 > .01){
    oc.textAlign = 'center';
    labels.forEach(L => {
      const g = L.g, dx = reduce ? 0 : Math.sin(t * .23 + g * 1.7) * 7, dy = reduce ? 0 : Math.cos(t * .19 + g * 2.3) * 6;
      oc.font = (CAST[g].it ? 'italic ' : '') + '500 ' + (mobile ? 11 : 13) + 'px Archivo, Arial, sans-serif';
      oc.globalAlpha = w0 * .9; oc.fillStyle = ORGCSS[g]; oc.fillText(CAST[g].name, L.x + dx, L.y + dy);
    });
  }
  // QC gate
  const w2 = wS(2);
  if (w2 > .01){
    const gx = gate.x, top = box.y + box.h * .1, bot = box.y + box.h * .9;
    oc.globalAlpha = w2; oc.textAlign = 'left';
    const grd = oc.createLinearGradient(gx - 14, 0, gx + 14, 0);
    grd.addColorStop(0, 'rgba(255,209,102,0)'); grd.addColorStop(.5, 'rgba(255,209,102,.16)'); grd.addColorStop(1, 'rgba(255,209,102,0)');
    oc.fillStyle = grd; oc.fillRect(gx - 14, top, 28, bot - top);
    oc.strokeStyle = '#FFD166'; oc.lineWidth = 1; oc.setLineDash([3, 5]); oc.lineDashOffset = -t * 12;
    oc.beginPath(); oc.moveTo(gx, top); oc.lineTo(gx, bot); oc.stroke(); oc.setLineDash([]);
    oc.fillStyle = '#FFD166'; oc.font = '600 12px Archivo, Arial, sans-serif'; oc.textAlign = 'center';
    oc.fillText('QC', gx, top - 10);
    // per-base quality profiles
    const pw = Math.min(150, box.w * .22), ph = 34, py = box.y + box.h * .04;
    const prof = (x0, raw, label) => {
      oc.textAlign = 'left'; oc.font = '500 11px Archivo, Arial, sans-serif'; oc.fillStyle = '#7D96A2'; oc.fillText(label, x0, py - 6);
      oc.strokeStyle = '#22305A'; oc.beginPath(); oc.moveTo(x0, py + ph); oc.lineTo(x0 + pw, py + ph); oc.stroke();
      oc.strokeStyle = raw ? '#8FA9B5' : '#E8EEF0'; oc.lineWidth = 1.4; oc.beginPath();
      for (let j = 0; j <= 40; j++){
        const s = j / 40, q = raw ? 36 - 20 * Math.pow(s, 2.6) - 7 * Math.exp(-s * 30) + Math.sin(j * 1.7 + t) * 1.2 : 36 - 2 * Math.pow(s, 2) + Math.sin(j * 1.3) * .5;
        const xx = x0 + s * pw, yy = py + ph - (q - 8) / 32 * ph;
        j ? oc.lineTo(xx, yy) : oc.moveTo(xx, yy);
      }
      oc.stroke(); oc.lineWidth = 1;
    };
    if (!mobile){ prof(box.x + box.w * .06, true, 'Per-base quality, raw'); prof(box.x + box.w * .62, false, 'After QC'); }
    // legend
    let lx = mobile ? box.x : box.x + box.w * .06; const ly = box.y + box.h + (mobile ? 18 : 6), lxShift = d => { lx += d; };
    const item = (yy, color, frayed, text) => {
      oc.strokeStyle = color; oc.lineWidth = 2.2; oc.setLineDash(frayed ? [2, 2] : []);
      oc.beginPath(); oc.moveTo(lx, yy - 4); oc.lineTo(lx + 16, yy - 4); oc.stroke(); oc.setLineDash([]); oc.lineWidth = 1;
      oc.fillStyle = '#B9CAD2'; oc.font = '500 13px Archivo, Arial, sans-serif'; oc.textAlign = 'left'; oc.fillText(text, lx + 24, yy);
    };
    const col2 = mobile ? 0 : 250, row2 = mobile ? 40 : 0;
    item(ly, '#FF9F43', false, 'Adapter read-through trimmed');
    item(ly + 20, '#7D96A2', true, "Low-quality 3′ ends trimmed");
    lxShift(col2); item(ly + row2, '#7D96A2', true, 'Reads too short after trimming removed');
    item(ly + row2 + 20, '#FF6FB5', false, 'Human reads removed'); lxShift(-col2);
  }

  // genome and typing (TB)
  const wG = wS(3), wT = wS(4), wGT = wG + wT;
  const txt = (str, x, y, size, color, align, weight, italic) => { oc.font = (italic ? 'italic ' : '') + (weight || 500) + ' ' + size + 'px Archivo, Arial, sans-serif'; oc.fillStyle = color; oc.textAlign = align || 'left'; oc.fillText(str, x, y); };
  if (wGT > .01){
    oc.globalAlpha = wGT * .6; oc.strokeStyle = '#E8EEF0'; oc.lineWidth = 1;
    oc.beginPath(); oc.arc(G.cx, G.cy, G.R0, 0, TAU); oc.stroke();
    const rot = t * .03;
    oc.beginPath();
    for (let j = 0; j < 44; j++){ const th = rot + j / 44 * TAU - Math.PI / 2, l = j % 11 === 0 ? 7 : 3; oc.moveTo(G.cx + Math.cos(th) * G.R0, G.cy + Math.sin(th) * G.R0); oc.lineTo(G.cx + Math.cos(th) * (G.R0 - l), G.cy + Math.sin(th) * (G.R0 - l)); }
    oc.stroke();
  }
  if (wG > .01){
    oc.globalAlpha = wG;
    txt('M. tuberculosis', G.cx, G.cy - (mobile ? 14 : 20), mobile ? 12 : 15, '#E8EEF0', 'center', 650, true);
    txt('H37Rv reference · 4.41 Mb', G.cx, G.cy, mobile ? 10 : 12, '#B9CAD2', 'center');
    txt('Mean depth 92× · 99.1% ≥ 10×', G.cx, G.cy + (mobile ? 15 : 20), mobile ? 10 : 12, '#7D96A2', 'center');
  }
  if (wT > .01){
    const rot = t * .03;
    oc.globalAlpha = wT;
    txt('Lineage 4', G.cx, G.cy - (mobile ? 22 : 34), mobile ? 15 : 19, '#E8EEF0', 'center', 750);
    txt('Euro-American', G.cx, G.cy - (mobile ? 8 : 15), mobile ? 10 : 12, '#B9CAD2', 'center');
    if (!mobile) G.VAR.filter(v => v.lab).forEach(v => {
      const th = v.f * TAU - Math.PI / 2 + rot, r1 = G.rOut + 4, r2 = G.rOut + 20;
      const ax = G.cx + Math.cos(th) * r1, ay = G.cy + Math.sin(th) * r1, bx = G.cx + Math.cos(th) * r2, by = G.cy + Math.sin(th) * r2;
      oc.strokeStyle = v.minor ? '#FFB54D' : '#FF7A6B'; oc.lineWidth = 1; oc.beginPath(); oc.moveTo(ax, ay); oc.lineTo(bx, by); oc.stroke();
      const right = Math.cos(th) >= 0, dy = Math.sin(th) > .6 ? 10 : Math.sin(th) < -.9 ? -26 : 0, X = bx + (right ? 6 : -6), al = right ? 'left' : 'right';
      txt(v.lab, X, by + 2 + dy, 13, '#E8EEF0', al, 700, false);
      txt(v.drug + (v.minor ? '' : ' resistance'), X, by + 17 + dy, 11, v.minor ? '#FFB54D' : '#FF7A6B', al, 600);
      txt(v.minor ? '31% of reads · minority variant' : 'WHO catalogue: associated with resistance', X, by + 31 + dy, 10, v.minor ? '#FFB54D' : '#7D96A2', al);
      if (v.minor) txt('possible heteroresistance', X, by + 44 + dy, 10, '#FFB54D', al);
    });
    const drugs = [['RIF', 1], ['INH', 1], ['EMB', 0], ['PZA', 0], ['FQ', 2]];
    const cw = Math.min(44, (G.R0 * 1.7) / drugs.length), px = G.cx - drugs.length * cw / 2, py = G.cy + (mobile ? 12 : 18);
    if (mobile) txt('RIF R · INH R', G.cx, py, 11, '#FF7A6B', 'center', 700);
    else drugs.forEach(([d, r], n) => {
      const x = px + n * cw;
      const c_ = r === 1 ? '#FF7A6B' : r === 2 ? '#FFB54D' : '#34477A';
      oc.strokeStyle = c_; oc.fillStyle = r === 1 ? 'rgba(255,122,107,.16)' : r === 2 ? 'rgba(255,181,77,.12)' : 'rgba(0,0,0,0)';
      oc.beginPath(); if (oc.roundRect) oc.roundRect(x + 2, py - 13, cw - 4, 19, 9.5); else oc.rect(x + 2, py - 13, cw - 4, 19); oc.fill(); oc.stroke();
      txt(d + (r === 1 ? ' R' : r === 2 ? ' *' : ' S'), x + cw / 2, py + 1, 10, r ? c_ : '#7D96A2', 'center', 650);
    });
    txt(mobile ? 'Genotypic MDR-TB' : 'Genotypic prediction: MDR-TB', G.cx, py + (mobile ? 18 : 26), mobile ? 10 : 11, '#FF7A6B', 'center', 650);
  }
  // many pathogens: CPO de novo, SARS-CoV-2 amplicons, influenza segments
  const wB = wS(11);
  if (wB > .01){
    const fs = mobile ? .82 : 1, rot = t * .025;
    oc.globalAlpha = wB * .55; oc.strokeStyle = '#E8EEF0'; oc.lineWidth = 1;
    oc.beginPath(); oc.arc(BR.ccx, BR.ccy, BR.R0, 0, TAU); oc.stroke();
    oc.beginPath(); oc.arc(BR.pcx, BR.pcy, BR.pr, 0, TAU); oc.stroke();
    oc.beginPath(); oc.moveTo(BR.ax0, BR.yref); oc.lineTo(BR.ax1, BR.yref); oc.stroke();
    BR.segs.forEach(g => { oc.beginPath(); oc.moveTo(g.x0, g.y + .5); oc.lineTo(g.x0 + g.len, g.y + .5); oc.stroke(); });
    oc.globalAlpha = wB;
    // CPO
    const tx0 = Math.max(box.x, BR.ccx - BR.R0 * 1.9);
    txt('Hybrid de novo assembly', tx0, box.y + 2, 15 * fs, '#7EDC8A', 'left', 700);
    if (!mobile){ oc.strokeStyle = '#B49BFF'; oc.lineWidth = 2; oc.beginPath(); oc.moveTo(tx0, box.y + 16); oc.lineTo(tx0 + 18, box.y + 16); oc.stroke(); oc.lineWidth = 1; txt('long reads (nanopore)', tx0 + 24, box.y + 20, 11, '#B49BFF', 'left', 600); oc.strokeStyle = '#8FA9B5'; oc.beginPath(); oc.moveTo(tx0 + 150, box.y + 16); oc.lineTo(tx0 + 168, box.y + 16); oc.stroke(); txt('short reads (Illumina)', tx0 + 174, box.y + 20, 11, '#8FA9B5', 'left', 600); }
    txt('Klebsiella pneumoniae', BR.ccx, BR.ccy - 4, 12 * fs, '#E8EEF0', 'center', 600, true);
    txt('ST258 · chromosome', BR.ccx, BR.ccy + 12 * fs, 10 * fs, '#7D96A2', 'center');
    if (!mobile) txt('Plasmid', BR.pcx + BR.pOut + 8, BR.pcy - 6, 11 * fs, '#B9CAD2', 'left', 600);
    oc.font = 'italic 650 ' + Math.round(12 * fs) + 'px Archivo, Arial, sans-serif'; oc.fillStyle = '#FF9F43'; oc.textAlign = 'left';
    const bx_ = mobile ? BR.pcx - 14 : BR.pcx + BR.pOut + 8, by_ = mobile ? BR.pcy + BR.pOut + 14 : BR.pcy + 9; oc.fillText('bla', bx_, by_); const bw_ = oc.measureText('bla').width;
    txt('KPC-2', bx_ + bw_, by_ + 3, 10 * fs, '#FF9F43', 'left', 650);
    if (!mobile) txt('carbapenemase', bx_, by_ + 15, 10, '#7D96A2', 'left');
    // influenza
    const f0 = BR.segs[0];
    txt('Segment mapping', f0.x0 - (mobile ? 0 : 26), box.y + 2, 15 * fs, '#3FD0C9', 'left', 700);
    txt('Influenza A(H5N1) · 2.3.4.4b', f0.x0 - (mobile ? 0 : 26), box.y + 18 * fs, 11 * fs, '#B9CAD2', 'left');
    BR.segs.forEach(g => txt(g.name, g.x0 - 6, g.y + 4, 10 * fs, g.name === 'HA' || g.name === 'NA' ? '#3FD0C9' : '#7D96A2', 'right'));
    if (!mobile){ const v = BR.FVAR[0], vx = f0.x0 + v.u * f0.len; oc.strokeStyle = '#E8EEF0'; oc.beginPath(); oc.moveTo(vx, f0.y + 3); oc.lineTo(vx, f0.y + 9); oc.stroke(); txt('PB2 E627K', vx + 4, f0.y + 14, 10, '#B9CAD2', 'left', 600); }
    // SARS-CoV-2
    const ly = BR.yref - BR.h - 12;
    txt('Amplicon tiling', BR.ax0, ly - 16 * fs, 15 * fs, '#FF7A6B', 'left', 700);
    txt('SARS-CoV-2 · 98 tiled ~400 bp amplicons, primer pools 1 and 2', BR.ax0, ly, 11 * fs, '#B9CAD2', 'left');
    for (let j = 0; j < BR.nA; j++){
      const a0 = BR.ax0 + j * BR.uw + 1, a1 = BR.ax0 + (j + 1 + BR.ovl) * BR.uw - 1, up = j % 2 === 0, yy = BR.yref + (up ? -BR.h - 3 : BR.h + 3);
      oc.globalAlpha = wB * .45; oc.strokeStyle = up ? '#FF7A6B' : '#E9C98F';
      oc.beginPath(); oc.moveTo(a0, yy + (up ? 2 : -2)); oc.lineTo(a0, yy); oc.lineTo(a1, yy); oc.lineTo(a1, yy + (up ? 2 : -2)); oc.stroke();
    }
    oc.globalAlpha = wB;
    const dx0 = BR.ax0 + 14 * BR.uw - 2, dx1 = BR.ax0 + (15 + BR.ovl) * BR.uw + 2;
    oc.strokeStyle = '#FF7A6B'; oc.setLineDash([3, 3]); oc.strokeRect(dx0, BR.yref - BR.h - 8, dx1 - dx0, 2 * BR.h + 16); oc.setLineDash([]);
    if (!mobile){ txt('pool 1', BR.ax1 + 4, BR.yref - BR.h, 9, '#FF7A6B', 'left'); txt('pool 2', BR.ax1 + 4, BR.yref + BR.h + 6, 9, '#E9C98F', 'left'); }
    txt(mobile ? 'Amplicon 15 dropout' : 'Amplicon 15 dropout · primer-site mismatch', Math.max(BR.ax0 + 60, (BR.g0 + BR.g1) / 2), BR.yref + BR.h + 22, 10 * fs, '#FF7A6B', mobile ? 'left' : 'center');
    if (!mobile){ const sp = BR.ax1 - BR.ax0, s0 = BR.ax0 + 21563 / 29903 * sp, s1 = BR.ax0 + 25384 / 29903 * sp, sy = BR.yref + BR.h + 6; oc.strokeStyle = '#FF7A6B'; oc.beginPath(); oc.moveTo(s0, sy - 3); oc.lineTo(s0, sy); oc.lineTo(s1, sy); oc.lineTo(s1, sy - 3); oc.stroke(); txt('Spike', (s0 + s1) / 2, sy + 13, 10, '#FF7A6B', 'center', 600); }
  }
  // tree tips
  const zoomOut = 1;
  const wR = wS(5), wSg = wS(6) * zoomOut, wTr = wR + wSg;
  if (wTr > .01){
    T.tips.forEach(n => {
      const inC = n.inC;
      oc.globalAlpha = wTr; oc.fillStyle = wSg > .5 ? (inC ? '#FFD166' : '#34477A') : '#B9CAD2';
      oc.beginPath(); oc.arc(n.x + 4, n.y, 2.4, 0, TAU); oc.fill();
    });
    const sm = T.sample;
    oc.globalAlpha = wTr; oc.strokeStyle = '#E8EEF0'; oc.lineWidth = 1.2;
    oc.beginPath(); oc.arc(sm.x + 4, sm.y, 7, 0, TAU); oc.stroke();
    txt('This sample', sm.x + 16, sm.y + 4, mobile ? 11 : 13, '#E8EEF0', 'left', 650);
    oc.globalAlpha = wR; txt('Each mark on a branch is one mutation', box.x + box.w * .03, box.y + box.h + (mobile ? 18 : 4), 12, '#7D96A2');
  }
  if (wSg > .01){
    const cs = T.tips.filter(n => n.inC), yTop = cs[0].y - 8, yBot = cs[cs.length - 1].y + 8, bx = Math.max(...cs.map(n => n.x)) + (mobile ? 74 : 110);
    oc.globalAlpha = wSg; oc.strokeStyle = '#FFD166'; oc.lineWidth = 1.2;
    oc.beginPath(); oc.moveTo(bx - 6, yTop); oc.lineTo(bx, yTop); oc.lineTo(bx, yBot); oc.lineTo(bx - 6, yBot); oc.stroke();
    const lx = Math.min(bx + 10, box.x + box.w - (mobile ? 90 : 150));
    txt('Closely related', lx, (yTop + yBot) / 2 - 3, mobile ? 12 : 15, '#FFD166', 'left', 750);
    txt('possible recent transmission', lx, (yTop + yBot) / 2 + 14, mobile ? 11 : 12, '#FFD166', 'left', 500);
  }

  // where the story is: one sample's result, or analysis across many samples
  const tag = (label, w, color) => {
    if (w < .01) return;
    oc.globalAlpha = w; oc.font = '650 11px Archivo, Arial, sans-serif';
    const tw = oc.measureText(label).width + 22, x = box.x, y = box.y - (mobile ? 30 : 40);
    oc.strokeStyle = color; oc.fillStyle = 'rgba(11,20,48,.7)';
    oc.beginPath(); if (oc.roundRect) oc.roundRect(x, y, tw, 22, 11); else oc.rect(x, y, tw, 22); oc.fill(); oc.stroke();
    txt(label, x + 11, y + 15, 11, color, 'left', 650);
  };
  tag('Sample result · this sample only', wS(4), '#E8EEF0');
  tag('Aggregate analysis · this sample with ' + (T.tips.length - 1) + ' other TB genomes', wS(5) + wS(6), '#FFD166');
  // compute grid
  const w7 = wS(7);
  if (w7 > .01){
    oc.lineWidth = 1;
    for (let n = 0; n < TL.nT; n++){
      const [x0, y0] = tileRect(n), st = tileStatus(n, t);
      oc.globalAlpha = w7 * (st === 0 ? .35 : st === 1 ? .7 : .55);
      oc.strokeStyle = st === 2 ? '#34477A' : st === 1 ? '#22305A' : '#1A2547';
      oc.strokeRect(x0 + .5, y0 + .5, TL.tw - 1, TL.th - 1);
      if (st === 2 && n !== TL.sampleTile){ oc.fillStyle = '#7EDC8A'; oc.beginPath(); oc.arc(x0 + TL.tw - 6, y0 + 6, 2, 0, TAU); oc.fill(); }
      if (st === 1){ const p = ((t / 7 + TL.phase[n]) % 1 - .14) / .58; oc.fillStyle = '#8FA9B5'; oc.fillRect(x0 + 3, y0 + TL.th - 4, (TL.tw - 6) * clamp(p), 1.5); }
    }
    const [sx, sy] = tileRect(TL.sampleTile);
    oc.globalAlpha = w7; oc.strokeStyle = '#FFD166'; oc.lineWidth = 1.5; oc.strokeRect(sx - 1.5, sy - 1.5, TL.tw + 3, TL.th + 3);
    txt('This sample', sx + TL.tw / 2, sy - 8, mobile ? 11 : 12, '#FFD166', 'center', 650);
    const ly = TL.reg.y + TL.reg.h + (mobile ? 22 : 26);
    [['#1A2547', 'Queued'], ['#8FA9B5', 'Running'], ['#7EDC8A', 'Complete']].forEach(([c, l], n) => {
      const lx = TL.reg.x + n * (mobile ? 90 : 110);
      oc.fillStyle = c; oc.fillRect(lx, ly - 9, 10, 10); txt(l, lx + 16, ly, 12, '#B9CAD2');
    });
  }
  // validation checks
  const w8 = wS(8);
  if (w8 > .01){
    oc.globalAlpha = w8;
    VL.rows.forEach((row, r) => txt(r === 0 ? 'Expected' : 'Run ' + r, VL.x0 - 12, row.y + 4, mobile ? 10 : 12, r === 0 ? '#E8EEF0' : '#7D96A2', 'right', r === 0 ? 650 : 500));
    txt('Well-characterised reference sample, sequenced repeatedly', VL.x0, VL.rows[0].y - 18, mobile ? 10 : 12, '#7D96A2');
    const g = clamp((conv8 - .7) / .3);
    if (g > 0){
      oc.globalAlpha = w8 * g * .5; oc.strokeStyle = '#7EDC8A'; oc.setLineDash([2, 4]);
      VL.vpos.forEach(v => { const x = VL.x0 + v * VL.Lr; oc.beginPath(); oc.moveTo(x, VL.rows[0].y - 8); oc.lineTo(x, VL.rows[VL.rows.length - 1].y + 8); oc.stroke(); });
      oc.setLineDash([]);
    }
    const cv = pos > POS[8] + 1e-3 ? 99 : sceneT;
    const items = ['Accuracy against reference samples', 'Repeatability within runs', 'Reproducibility across runs and operators'];
    const ly = box.y + box.h + (mobile ? 20 : 14);
    items.forEach((l, n) => {
      const a = clamp((cv - 1.2 - n * .55) / .35); if (a <= 0) return;
      const lx = mobile ? box.x : box.x + n * box.w * .34, yy = mobile ? ly + n * 20 : ly;
      oc.globalAlpha = w8 * a; oc.strokeStyle = '#7EDC8A'; oc.lineWidth = 2;
      oc.beginPath(); oc.moveTo(lx, yy - 5); oc.lineTo(lx + 4, yy - 1); oc.lineTo(lx + 11, yy - 10); oc.stroke(); oc.lineWidth = 1;
      txt(l, lx + 18, yy, mobile ? 11 : 13, '#E8EEF0');
    });
    const a = clamp((cv - 3.1) / .5);
    if (a > 0){
      const cx = box.x + box.w * (mobile ? .84 : .9), cy = mobile ? box.y + box.h + 50 : box.y + box.h * .46, r = mobile ? 30 : 46;
      oc.globalAlpha = w8 * a; oc.strokeStyle = '#7EDC8A'; oc.lineWidth = 1.5;
      oc.beginPath(); oc.arc(cx, cy, r * (1.25 - .25 * a), 0, TAU); oc.stroke();
      oc.setLineDash([2, 3]); oc.beginPath(); oc.arc(cx, cy, r * (1.25 - .25 * a) - 5, 0, TAU); oc.stroke(); oc.setLineDash([]); oc.lineWidth = 1;
      txt('Validated', cx, cy + 1, mobile ? 11 : 14, '#7EDC8A', 'center', 750);
      txt('for accredited testing', cx, cy + (mobile ? 13 : 17), mobile ? 8 : 10, '#7EDC8A', 'center');
    }
  }
  // knowledge translation
  const w9 = wS(9);
  if (w9 > .01){
    oc.globalAlpha = w9;
    txt('What the public health team receives', TX.x, TX.top - 18, mobile ? 11 : 13, '#7D96A2', 'left', 600);
    const facts = ['Same strain', 'Recent transmission possible', 'Predicted resistance: rifampicin, isoniazid'];
    facts.forEach((f_, n) => {
      const yy = TX.bottom + 30 + (mobile ? n * 20 : 0), xx = mobile ? TX.x : TX.x + n * box.w * .3;
      oc.fillStyle = '#FFD166'; oc.beginPath(); oc.arc(xx + 4, yy - 4, 3, 0, TAU); oc.fill();
      txt(f_, xx + 14, yy, mobile ? 12 : 14, '#E8EEF0', 'left', 500);
    });
  }
  // action: epidemic curve with the intervention
  const w10 = wS(10);
  if (w10 > .01){
    oc.globalAlpha = w10; oc.strokeStyle = '#34477A'; oc.lineWidth = 1;
    oc.beginPath(); oc.moveTo(EP.x0 - 4, EP.base + 1); oc.lineTo(EP.x1, EP.base + 1); oc.stroke();
    for (let w = 0; w < EP.n; w++) if (w % 2 === 0) txt('M' + (w + 1), EP.x0 + (w + .5) * EP.pitch, EP.base + 16, 10, '#7D96A2', 'center');
    txt('New linked cases per month', EP.x0, EP.base - EP.maxH - 26, mobile ? 11 : 12, '#7D96A2');
    oc.strokeStyle = '#E8EEF0'; oc.setLineDash([4, 4]);
    oc.beginPath(); oc.moveTo(EP.ivx, EP.base); oc.lineTo(EP.ivx, EP.base - EP.maxH - 8); oc.stroke(); oc.setLineDash([]);
    txt('Genomic cluster reported', EP.ivx + 8, EP.base - EP.maxH + 4, mobile ? 11 : 13, '#E8EEF0', 'left', 650);
    txt('contact investigation begins', EP.ivx + 8, EP.base - EP.maxH + (mobile ? 18 : 21), mobile ? 10 : 12, '#B9CAD2');
    txt('New linked cases fall', EP.x0 + 11.3 * EP.pitch, EP.base - EP.unit * 2 - 10, mobile ? 11 : 13, '#E8EEF0', 'center', 600);
  }
  oc.globalAlpha = 1;
}

function ui(k, u, tt){
  const idx = Math.round(k + u), atOpen = idx === 0 || idx === NU - 1, nearOpen = k + u < .25 || k + u > NU - 1.25;
  hero.classList.toggle('on', nearOpen && (ended || tt > 2.4));
  hint.classList.toggle('on', nearOpen && (ended || (!mobile && tt > 3.2)));
  const ht = ended ? 'Scroll to explore ↓  ·  Press Replay to watch again' : hintText;
  if (hint.textContent !== ht) hint.textContent = ht;
  caps.forEach((c, j) => c.classList.toggle('on', idx === j + 1 && idx < NU - 1 && Math.abs(k + u - idx) < .25));
  dots.forEach((d, j) => d.setAttribute('aria-current', j === idx));
  lbl.textContent = idx < SCENES.length ? SCENES[idx] : '';
  const sc = ORDER_X[idx];
  simEl.style.opacity = mobile || sc === 2 ? 0 : '';
  if (nav){ nav.classList.toggle('scrolled', k + u > .5 && !ended || scrollY > story.offsetTop + span() - 10); nav.classList.toggle('solid', scrollY > story.offsetTop + span() - 10); }
}

let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 150); });
document.fonts.load('800 100px Archivo').finally(() => { layout(); requestAnimationFrame(frame); });
})();
