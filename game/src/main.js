// ECLIPSE: Lost Frontier — original 3D open-world game, raw WebGL, no libraries.
// Explore a city, tropical forest, mountains, village, beach and industrial
// port on foot or by car, talk to living NPCs, fight umbra hounds and iron
// sentinels, run the checkpoint race, and follow the eclipse route.
// Modules: combat.js (enemies), activities.js (race + levels),
// labels.js (world nameplates), props.js (city dressing), districts.js
// (industrial/tunnel/traffic/fuel/waterfall/wildlife + material ids),
// slice.js (vertical-slice density, region identity, viewpoints,
// frontier relics, Low-Ultra quality profiles).
// banners, planter trees, signs). This file: world, render, HUD, input.
import { createEnemies, updateEnemies, swingBlade, nearestThreat } from './combat.js';
import { RACE_GATES, createRace, startRace, updateRace, formatClock, xpForLevel, awardXp, bladePower } from './activities.js';
import { drawLabels } from './labels.js';
import { buildDressing } from './props.js';
import { MAT, buildDistricts, drawTraffic, drawWaterfall, drawPuddles,
  createWildlife, updateWildlife, drawWildlife } from './districts.js';
import { REGIONS, QUALITY, buildSlice, drawSliceDynamic,
  createExploration, updateExploration } from './slice.js';
const glc = document.getElementById('gl'), hud = document.getElementById('hud');
const gl = glc.getContext('webgl', { antialias: true });
const ctx = hud.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
let W = 1280, H = 720, DPR = Math.min(devicePixelRatio || 1, 1.5);
function resize() {
  W = innerWidth; H = innerHeight;
  glc.width = W * DPR; glc.height = H * DPR;
  hud.width = W; hud.height = H;
  gl.viewport(0, 0, glc.width, glc.height);
}
addEventListener('resize', resize); resize();

// ---------- small math ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (ax, az, bx, bz) => (ax - bx) ** 2 + (az - bz) ** 2;
let seed = 1234567;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
function persp(fov, asp, n, f) {
  const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
  m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f);
  return m;
}
function look(e, c, up) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
  let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]),
    -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
}
function mul(a, b) {
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    m[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return m;
}

// ---------- world shape ----------
function groundH(x, z) {
  let h = 0;
  const mx = clamp((-x - 40) / 160, 0, 1), mz = clamp((-z - 30) / 160, 0, 1);
  h += (mx * mx * 46 + mz * mz * 38) * (0.75 + 0.25 * Math.sin(x * 0.05) * Math.cos(z * 0.045));
  h += Math.max(0, Math.sin(x * 0.021 + 2) * Math.cos(z * 0.017)) * 3.2;
  if (x < -150) h = lerp(h, -3.5, clamp((-150 - x) / 45, 0, 1));       // sea west
  const city = clamp((x - 55) / 40, 0, 1) * clamp((z - 20) / 40, 0, 1);
  h = lerp(h, 0.4, city);                                                // city plateau
  const vil = Math.exp(-dist2(x, z, -60, 105) / 2600);
  h = lerp(h, 1.2, vil * 0.9);                                           // village flat
  const port = clamp((z - 130) / 35, 0, 1) * clamp((x - 20) / 40, 0, 1);
  h = lerp(h, 0.3, port);                                                // industrial port
  return h;
}
const LANDMARKS = [
  ['Solace City', 118, 92], ['Verdant Falls', -88, -38], ['Mount Umbra', -150, -130],
  ['Palm Village', -60, 105], ['Eclipse Lighthouse', -168, 58], ['Ironport', 118, 168],
  ['Mirror Lake', -18, -92], ['Sky Bridge', 8, 30], ['Old Observatory', -108, -168],
  ['Sunset Beach', -150, 128],
];

// ---------- geometry builder ----------
// [roughness, specular, detail, emissive] per material id (see districts.js)
const MAT_PARAMS = [
  [0.85,0.18,0.26,0],[0.62,0.3,0.36,0],[0.8,0.16,0.24,0],[0.78,0.14,0.32,0],
  [0.92,0.08,0.5,0],[0.34,0.85,0.24,0],[0.12,1.5,0.06,0],[0.95,0.05,0.55,0],
  [0.95,0.05,0.55,0],[0.16,1.35,0.14,0],[0.9,0.08,0.22,0],[0.22,1.25,0.1,0],
  [0.9,0.1,0.24,0],[0.92,0.07,0.58,0],[0.5,0.2,0.07,0.55],[0.82,0.14,0.26,0],
  [0.62,0.3,0.11,0],
];
function Builder() { this.p = []; this.n = []; this.c = []; this.m = []; this.mp = []; this.mat = 0; }
Builder.prototype.tri = function (a, b, c, col) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); this.m.push(this.mat); const mp = MAT_PARAMS[this.mat] || MAT_PARAMS[0]; this.mp.push(mp[0], mp[1], mp[2], mp[3]); }
};
Builder.prototype.quad = function (a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); };
Builder.prototype.box = function (x, y, z, sx, sy, sz, col, yaw = 0) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const P = (dx, dy, dz) => [x + dx * cs + dz * sn, y + dy, z - dx * sn + dz * cs];
  const c = [[-hx,-hy,-hz],[hx,-hy,-hz],[hx,hy,-hz],[-hx,hy,-hz],[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]].map(v => P(...v));
  const sh = f => [col[0] * f, col[1] * f, col[2] * f];
  this.quad(c[4], c[5], c[6], c[7], col); this.quad(c[1], c[0], c[3], c[2], sh(0.72));
  this.quad(c[0], c[4], c[7], c[3], sh(0.85)); this.quad(c[5], c[1], c[2], c[6], sh(0.92));
  this.quad(c[7], c[6], c[2], c[3], sh(1.12)); this.quad(c[0], c[1], c[5], c[4], sh(0.5));
};
Builder.prototype.cone = function (x, y, z, r, h, col, seg = 7) {
  for (let i = 0; i < seg; i++) {
    const a1 = i / seg * 6.283, a2 = (i + 1) / seg * 6.283;
    this.tri([x + Math.cos(a1) * r, y, z + Math.sin(a1) * r],
             [x + Math.cos(a2) * r, y, z + Math.sin(a2) * r], [x, y + h, z], col);
  }
};
Builder.prototype.cyl = function (x, y, z, r, h, col, seg = 8) {
  for (let i = 0; i < seg; i++) {
    const a1 = i / seg * 6.283, a2 = (i + 1) / seg * 6.283;
    this.quad([x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a2) * r, y, z + Math.sin(a2) * r],
              [x + Math.cos(a2) * r, y + h, z + Math.sin(a2) * r], [x + Math.cos(a1) * r, y + h, z + Math.sin(a1) * r], col);
  }
};
Builder.prototype.roof = function (x, y, z, sx, sy, sz, col, yaw = 0) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const P = (dx, dy, dz) => [x + dx * cs + dz * sn, y + dy, z - dx * sn + dz * cs];
  const a = P(-sx/2,0,-sz/2), b = P(sx/2,0,-sz/2), c = P(sx/2,0,sz/2), d = P(-sx/2,0,sz/2);
  const e = P(0,sy,-sz/2), f = P(0,sy,sz/2);
  this.quad(a, e, f, d, col); this.quad(c, f, e, b, [col[0]*0.8, col[1]*0.8, col[2]*0.8]);
  this.tri(b, e, a, [col[0]*0.65, col[1]*0.65, col[2]*0.65]);
  this.tri(d, f, c, [col[0]*0.65, col[1]*0.65, col[2]*0.65]);
};

// ---------- static world ----------
const S = new Builder();
const colliders = [];
function solid(x, z, r) { colliders.push([x, z, r]); }
// terrain
{
  const N = 96, ext = 230, step = ext * 2 / N;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = -ext + i * step, z = -ext + j * step;
    const pts = [[x, z], [x + step, z], [x + step, z + step], [x, z + step]]
      .map(([px, pz]) => [px, groundH(px, pz), pz]);
    const h = pts[0][1], cx = x + step / 2, cz = z + step / 2;
    let col, mat = MAT.GRASS;
    if (h < -0.4) { col = [0.76, 0.68, 0.47]; mat = MAT.SAND; }
    else if (cx < -128 && h < 2.2) { col = [0.87, 0.78, 0.55]; mat = MAT.SAND; }
    else if (h > 30) { col = [0.92, 0.94, 0.97]; mat = MAT.STONE; }
    else if (h > 17) { col = [0.45, 0.44, 0.46]; mat = MAT.STONE; }
    else if (cx > 55 && cz > 20 && cz < 132) {
      const chk = (Math.floor(cx / 9.6) + Math.floor(cz / 9.6)) % 2;
      col = chk ? [0.78, 0.68, 0.52] : [0.72, 0.62, 0.48];   // warm plaza stone
      mat = MAT.CONCRETE;
    }
    else if (cz > 128 && cx > 20) { col = [0.38, 0.44, 0.52]; mat = MAT.CONCRETE; }
    else {
      const v = 0.96 + 0.09 * Math.sin(cx * 0.35) * Math.cos(cz * 0.3);
      col = [0.14 * v, 0.52 * v, 0.22 * v];
      if (cx < -20 && cz < 40) col = [0.1 * v, 0.36 * v, 0.16 * v];
    }
    S.mat = mat;
    S.quad(pts[0], pts[1], pts[2], pts[3], col);
  }
}
// roads: city avenues + frontier highway + village lane
function road(x1, z1, x2, z2, wdt, col = [0.22, 0.21, 0.3]) {
  S.mat = MAT.ASPHALT;
  const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz), nx = -dz / l * wdt / 2, nz = dx / l * wdt / 2;
  const seg = Math.max(2, Math.floor(l / 8));
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg;
    const P = (t, s) => { const x = lerp(x1, x2, t) + nx * s, z = lerp(z1, z2, t) + nz * s; return [x, groundH(x, z) + 0.09, z]; };
    S.mat = MAT.ASPHALT;
    S.quad(P(t0, -1), P(t0, 1), P(t1, 1), P(t1, -1), col);
    S.mat = MAT.CONCRETE;
    for (const e of [-0.94, 0.82])   // painted edge lines
      S.quad(P(t0, e), P(t0, e + 0.12), P(t1, e + 0.12), P(t1, e), [0.92, 0.9, 0.8]);
    S.mat = MAT.EMISSIVE;
    const M = t => { const x = lerp(x1, x2, t), z = lerp(z1, z2, t); return [x, groundH(x, z) + 0.13, z]; };
    if (i % 2 === 0) S.quad([M(t0)[0]-0.18,M(t0)[1],M(t0)[2]],[M(t0)[0]+0.18,M(t0)[1],M(t0)[2]],
                             [M(t1)[0]+0.18,M(t1)[1],M(t1)[2]],[M(t1)[0]-0.18,M(t1)[1],M(t1)[2]], [0.95,0.8,0.3]);
  }
}
road(70, 40, 185, 40, 9); road(70, 92, 190, 92, 10); road(70, 145, 190, 145, 9);
road(92, 25, 92, 185, 9); road(140, 25, 140, 190, 10); road(178, 30, 178, 180, 8);
road(70, 92, 8, 30, 8); road(8, 30, -60, 105, 7); road(-60, 105, -150, 128, 6);
road(8, 30, -18, -92, 6); road(-18, -92, -108, -168, 5);
road(118, 145, 118, 195, 9);
// sky bridge over the river gorge
for (let i = 0; i <= 10; i++) {
  const x = lerp(-16, 34, i / 10), z = lerp(48, 14, i / 10);
  S.mat = MAT.CONCRETE;
  S.box(x, 7.4, z, 6.4, 0.7, 7, [0.55, 0.5, 0.46], Math.atan2(34, -50));
  if (i % 3 === 0) S.cyl(x, groundH(x, z), z, 0.8, 7.4 - groundH(x, z), [0.5, 0.48, 0.46]);
}
// city towers with lit windows
const towerCols = [[0.9,0.55,0.42],[0.35,0.68,0.72],[0.95,0.78,0.45],[0.62,0.5,0.85],[0.45,0.72,0.55],[0.92,0.62,0.68],[0.5,0.62,0.92]];
for (let gx = 0; gx < 5; gx++) for (let gz = 0; gz < 5; gz++) {
  if ((gx === 2 && gz === 2) || rnd() < 0.12) continue;
  const x = 80 + gx * 24 + rr(-3, 3), z = 52 + gz * 26 + rr(-3, 3);
  if (Math.abs(z - 92) < 13 || Math.abs(x - 140) < 13) continue;
  const h = rr(16, 46) * (gx === 2 || gz === 2 ? 1.25 : 1), w = rr(11, 16);
  const col = towerCols[(gx * 5 + gz) % towerCols.length];
  S.mat = MAT.CONCRETE;
  S.box(x, h / 2, z, w, h, w, col);
  S.mat = MAT.METAL;
  S.box(x, h + 0.7, z, w * 0.55, 1.4, w * 0.55, [col[0]*0.7, col[1]*0.7, col[2]*0.75]);
  for (let band = 8; band < h - 3; band += 9)   // jewel floor bands
    S.box(x, band, z, w + 0.35, 0.85, w + 0.35, [1 - col[0] * 0.55, 0.72, 0.3 + col[2] * 0.5]);
  S.mat = MAT.CLOTH;
  S.box(x, 3.1, z + w / 2 + 1.1, w * 0.9, 0.35, 2.4, [0.92, 0.34, 0.3]);  // shop awning
  S.mat = MAT.GLASS;
  S.box(x, 1.7, z + w / 2 + 0.12, w * 0.72, 3.2, 0.24, [0.25, 0.75, 0.85]); // glass storefront
  S.mat = MAT.FOLIAGE;
  S.cone(x - w * 0.28, h + 1.2, z, 2.4, 3.4, [0.16, 0.62, 0.32], 8);      // roof garden
  S.cone(x + w * 0.3, h + 1.2, z + w * 0.2, 1.8, 2.6, [0.94, 0.55, 0.7], 8);
  S.mat = MAT.EMISSIVE;
  for (let wy = 3; wy < h - 2; wy += 3.1) for (let wx = -w/2 + 1.6; wx < w/2 - 1; wx += 2.4) {
    if (rnd() < 0.45) continue;
    const lit = rnd() < 0.6 ? [1.0, 0.84, 0.42] : [0.45, 0.82, 0.95];
    S.box(x + wx, wy, z + w / 2 + 0.06, 1.5, 1.9, 0.12, lit);
    if (rnd() < 0.6) S.box(x + w / 2 + 0.06, wy, z + wx, 0.12, 1.7, 1.25, lit);
  }
  solid(x, z, w * 0.72);
}
// plaza fountain + eclipse monument
S.mat = MAT.STONE;
S.cyl(118, 0.4, 92, 7, 1.1, [0.16, 0.72, 0.78], 14);
S.mat = MAT.WATER;
S.cyl(118, 1.1, 92, 5.6, 0.5, [0.35, 0.82, 0.9], 14);
S.cone(118, 1.35, 92, 6.9, 0.45, [0.3, 0.78, 0.88], 14);   // fountain water cap
S.mat = MAT.METAL;
S.cyl(118, 0.4, 92, 1.1, 6.5, [0.3, 0.32, 0.38], 8);
S.mat = MAT.EMISSIVE;
S.cone(118, 6.9, 92, 2.6, 3.4, [0.95, 0.62, 0.2], 10);
solid(118, 92, 7.4);
// village houses
for (let i = 0; i < 14; i++) {
  const a = i / 14 * 6.283, x = -60 + Math.cos(a) * rr(16, 34), z = 105 + Math.sin(a) * rr(14, 30);
  const y = groundH(x, z), yaw = rr(0, 3.14);
  const wall = [[0.98,0.88,0.68],[0.96,0.72,0.55],[0.68,0.88,0.9],[0.95,0.8,0.85]][i % 4];
  S.mat = MAT.CONCRETE;
  S.box(x, y + 2.4, z, 8, 4.8, 7, wall, yaw);
  S.mat = MAT.ROOF;
  S.roof(x, y + 4.8, z, 9.2, 3, 8.2, [[0.85,0.32,0.22],[0.15,0.62,0.66],[0.6,0.36,0.82],[0.92,0.58,0.16]][i % 4], yaw);
  S.mat = MAT.WOOD;
  S.box(x, y + 1.6, z + 3.56, 1.5, 3.1, 0.15, [0.4, 0.26, 0.16], yaw);
  S.mat = MAT.EMISSIVE;
  S.box(x - 2.2, y + 2.8, z + 3.56, 1.4, 1.4, 0.15, [1, 0.84, 0.5], yaw);
  solid(x, z, 5.2);
}
// industrial port: containers, cranes, warehouse
const contCols = [[0.75,0.3,0.22],[0.2,0.45,0.65],[0.25,0.6,0.35],[0.85,0.6,0.2],[0.5,0.35,0.6]];
for (let i = 0; i < 34; i++) {
  const x = rr(70, 185), z = rr(152, 198), y = groundH(x, z);
  if (Math.abs(x - 118) < 8) continue;
  S.mat = MAT.METAL;
  S.box(x, y + 1.6, z, 10, 3.2, 4, contCols[i % 5], (i % 2) * 1.57);
  if (rnd() < 0.4) S.box(x, y + 4.8, z, 10, 3.2, 4, contCols[(i + 2) % 5], (i % 2) * 1.57);
  solid(x, z, 5.4);
}
for (const cx of [84, 152]) {
  S.mat = MAT.METAL;
  S.box(cx - 7, 13, 196, 1.6, 26, 1.6, [0.85, 0.55, 0.18]);
  S.box(cx + 7, 13, 196, 1.6, 26, 1.6, [0.85, 0.55, 0.18]);
  S.box(cx, 26.5, 190, 17, 1.8, 20, [0.9, 0.6, 0.2]);
  S.box(cx, 19, 183, 3.4, 3, 3.4, [0.3, 0.45, 0.6]);
  solid(cx, 196, 8);
}
S.mat = MAT.CONCRETE;
S.box(160, 6, 160, 34, 12, 20, [0.58, 0.6, 0.64]);
S.mat = MAT.METAL;
S.roof(160, 12, 160, 35, 4, 21, [0.35, 0.4, 0.48]);
solid(160, 160, 17);
// lighthouse + observatory + waterfall cliff
{
  const x = -168, z = 58, y = groundH(x, z);
  S.mat = MAT.CONCRETE;
  for (let i = 0; i < 6; i++) S.cyl(x, y + i * 4.4, z, 3.4 - i * 0.22, 4.4, i % 2 ? [0.85,0.3,0.25] : [0.95,0.94,0.9], 12);
  S.mat = MAT.EMISSIVE;
  S.cyl(x, y + 26.4, z, 2.2, 3, [1, 0.85, 0.4], 10);
  S.mat = MAT.METAL;
  S.cone(x, y + 29.4, z, 3, 3.4, [0.25, 0.27, 0.32], 10);
  solid(x, z, 4);
  const ox = -108, oz = -168, oy = groundH(ox, oz);
  S.mat = MAT.CONCRETE;
  S.cyl(ox, oy, oz, 9, 10, [0.82, 0.84, 0.88], 14);
  S.mat = MAT.METAL;
  S.cone(ox, oy + 10, oz, 9.4, 7, [0.4, 0.55, 0.7], 14);
  S.box(ox + 5, oy + 14, oz, 9, 2.2, 2.2, [0.3, 0.32, 0.38], 0.6);
  solid(ox, oz, 9.6);
}
// trees, palms, rocks, lamps
function tree(x, z, s, pine) {
  const y = groundH(x, z); if (y < -0.2) return;
  S.mat = MAT.WOOD;
  S.cyl(x, y, z, 0.32 * s, 2.6 * s, [0.38, 0.26, 0.17], 6);
  S.mat = MAT.FOLIAGE;
  if (pine) {
    S.cone(x, y + 2 * s, z, 2.3 * s, 4.6 * s, [0.09, 0.34, 0.18], 8);
    S.cone(x, y + 4.4 * s, z, 1.7 * s, 3.8 * s, [0.12, 0.42, 0.2], 8);
    S.cone(x, y + 6.6 * s, z, 1.1 * s, 3 * s, [0.16, 0.5, 0.24], 8);
  } else {
    S.cone(x, y + 2.4 * s, z, 2.9 * s, 3.6 * s, [0.14, 0.5, 0.22], 8);
    S.cone(x + 1.2 * s, y + 3.4 * s, z + 0.6 * s, 2 * s, 2.8 * s, [0.2, 0.58, 0.26], 7);
  }
}
for (let i = 0; i < 420; i++) {
  const x = rr(-215, 215), z = rr(-215, 215);
  if (x > 52 && z > 15) continue;
  if (dist2(x, z, -60, 105) < 900) continue;
  if (groundH(x, z) > 26) continue;
  tree(x, z, rr(0.8, 1.7), x < -30 || z < -40);
}
for (let i = 0; i < 46; i++) { // palms on beach + village
  const x = rr(-158, -128), z = rr(20, 190), y = groundH(x, z);
  if (y < 0) continue;
  S.mat = MAT.WOOD;
  S.cyl(x, y, z, 0.3, 6.5, [0.55, 0.42, 0.28], 6);
  S.mat = MAT.FOLIAGE;
  for (let f = 0; f < 6; f++) {
    const a = f / 6 * 6.283;
    S.cone(x + Math.cos(a) * 2.4, y + 6.2, z + Math.sin(a) * 2.4, 1.5, 1.1, [0.16, 0.55, 0.28], 5);
  }
}
for (let i = 0; i < 130; i++) {
  const x = rr(-215, 215), z = rr(-215, 215), y = groundH(x, z);
  if (y < 0 || (x > 52 && z > 15)) continue;
  const s = rr(0.7, 3.2);
  S.mat = MAT.STONE;
  S.cone(x, y - 0.3, z, s, s * rr(0.9, 1.8), [0.5, 0.5, 0.52], 6);
}
for (let i = 0; i < 26; i++) { // street lamps
  const x = 76 + i * 4.6, z = i % 2 ? 86 : 98;
  S.mat = MAT.METAL;
  S.cyl(x, 0.4, z, 0.13, 5.6, [0.14, 0.34, 0.4], 6);
  S.mat = MAT.EMISSIVE;
  S.cone(x, 5.9, z, 0.55, 0.9, [1, 0.8, 0.35], 8);
}
S.mat = MAT.GENERIC;
buildDressing(S, groundH, solid);
buildDistricts(S, groundH, solid, rr);
buildSlice(S, groundH, solid);   // vertical-slice density + region identity
// collectible eclipse shards (static glow cones; collected state hides via HUD count only)
const SHARDS = [];
for (let i = 0; i < 12; i++) {
  const [lx, lz] = [LANDMARKS[i % LANDMARKS.length][1] + rr(-14, 14), LANDMARKS[i % LANDMARKS.length][2] + rr(-14, 14)];
  SHARDS.push({ x: lx, z: lz, got: false });
}

// ---------- WebGL ----------
const VS = `attribute vec3 p; attribute vec3 n; attribute vec3 c; attribute float m; attribute vec4 mp;
uniform mat4 mvp; uniform float uTime; uniform float uWind;
varying vec3 vN; varying vec3 vC; varying vec3 vW; varying float vM; varying vec4 vMp;
void main(){ vN=n; vC=c; vW=p; vM=m; vMp=mp; vec3 pos=p;
  if(m>12.5 && m<13.5) pos.x += sin(uTime*1.7+p.x*0.35+p.z*0.28)*(0.05+uWind*0.16);
  if(m>9.5 && m<10.5) pos.x += sin(uTime*2.3+p.y*1.4+p.x*0.5)*uWind*0.05;
  gl_Position=mvp*vec4(pos,1.0); }`;
const FS = `precision highp float; varying vec3 vN; varying vec3 vC; varying vec3 vW; varying float vM;
uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 skyCol; uniform vec3 fogCol;
uniform vec3 cam; uniform float fogD; uniform float glow;
uniform float uTime; uniform float uWet; uniform float nightF; uniform float uAlpha;
varying vec4 vMp;
float hash(vec2 q){ vec3 p3=fract(vec3(q.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z); }
float noise(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 L=normalize(sunDir);
  vec3 V=normalize(cam-vW);
  float dif=max(dot(N,L),0.0);
  vec2 xz=vW.xz;
  float nFine=noise(xz*2.6+vW.yy*0.8);
  float nBlotch=nFine;
  float nFlow=0.5+0.5*sin(xz.x*3.1+xz.y*2.3+uTime*2.6+nFine*5.0);
  int matId=int(vM+0.5);
  // per-material PBR-approach parameters baked per-vertex (roughness,
  // specular, detail, emissive) — no branch chain in the fragment shader.
  float rough=vMp.x; float specAmt=vMp.y; float detail=vMp.z; float emis=vMp.w;
  float wettable=step(0.5,float(matId))*step(float(matId),2.5);
  rough-=wettable*uWet*0.4; specAmt+=wettable*uWet*0.8;
  emis+=nightF*(step(13.5,float(matId))*step(float(matId),14.5)*1.15
    + step(5.5,float(matId))*step(float(matId),6.5)*0.25);
  vec3 base=vC*(1.0+(nFine-0.5)*detail);
  // signature patterns, all cheap trig / fract
  float plank=step(2.5,float(matId))*step(float(matId),3.5);
  base*=1.0+plank*0.15*sin(vW.x*4.4+vW.z*4.4+nBlotch*3.0);
  float tile=step(14.5,float(matId))*step(float(matId),15.5);
  base*=1.0+tile*0.17*sin(vW.y*5.2+sin(vW.x*2.2+vW.z*2.2));
  float weave=step(9.5,float(matId))*step(float(matId),10.5);
  base*=1.0+weave*0.08*(fract(vW.x*8.0+vW.y*8.0)-0.5);
  float ripple=step(11.5,float(matId))*step(float(matId),12.5);
  base*=1.0+ripple*0.11*sin(xz.x*2.6+xz.y*1.1+nBlotch*4.0);
  float conc=step(1.5,float(matId))*step(float(matId),2.5);
  vec2 g=abs(fract(xz*0.25)-0.5);
  base*=1.0-conc*0.28*smoothstep(0.46,0.5,max(g.x,g.y));
  base*=1.0-wettable*uWet*0.34;
  float water=step(8.5,float(matId))*step(float(matId),9.5);
  base*=1.0+water*(nFlow-0.5)*0.45;
  float glass=step(5.5,float(matId))*step(float(matId),6.5);
  float fres=1.0-max(dot(N,V),0.0); fres*=fres;
  base=mix(base,vec3(0.75,0.92,1.0),glass*fres*0.65);
  float grassM=step(7.5,float(matId))*step(float(matId),8.5);
  base=mix(base,base*vec3(1.25,1.1,0.55),grassM*nBlotch*0.35);
  float ao=1.0;
  if(matId==2||matId==3||matId==5||matId==10) ao=mix(0.7,1.0,clamp(vW.y/5.5,0.0,1.0));
  float specPow=mix(90.0,7.0,rough);
  float spec=pow(max(dot(reflect(-L,N),V),0.0),specPow)*specAmt;
  // hemisphere ambient (sky above, warm ground bounce below) plus a
  // fresnel rim so silhouettes separate from the background at dusk.
  vec3 hemi=mix(vec3(0.32,0.26,0.2),skyCol*0.62,N.y*0.5+0.5);
  float rim=pow(1.0-max(dot(N,V),0.0),3.0)*(0.1+0.3*dif);
  vec3 col=base*(0.5+0.74*dif)*sunCol*ao + base*hemi*ao + spec*sunCol
    + skyCol*rim*0.55;
  col+=base*emis;
  float lum=dot(col,vec3(0.299,0.587,0.114));
  col=mix(vec3(lum),col,1.16)*vec3(1.04,1.0,0.96);
  col+=vC*glow;
  float d=length(cam-vW);
  float f=1.0-exp(-fogD*d);
  col=mix(col,fogCol,clamp(f,0.0,1.0));
  gl_FragColor=vec4(pow(col,vec3(0.92)),uAlpha);
}`;
function shader(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    console.error(log);
    document.getElementById('status').textContent = 'SHADER_ERROR ' + log;
  }
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
  document.getElementById('status').textContent = 'LINK_ERROR ' + gl.getProgramInfoLog(prog);
gl.useProgram(prog);
const A = { p: gl.getAttribLocation(prog, 'p'), n: gl.getAttribLocation(prog, 'n'), c: gl.getAttribLocation(prog, 'c'), m: gl.getAttribLocation(prog, 'm'), mp: gl.getAttribLocation(prog, 'mp') };
const U = {};
for (const u of ['mvp','sunDir','sunCol','skyCol','fogCol','cam','fogD','glow','uTime','uWet','nightF','uAlpha','uWind']) U[u] = gl.getUniformLocation(prog, u);
function makeBuf(builder) {
  const mk = arr => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return b; };
  return { p: mk(builder.p), n: mk(builder.n), c: mk(builder.c), m: mk(builder.m), mp: mk(builder.mp), count: builder.p.length / 3 };
}
const staticBuf = makeBuf(S);
const dynBuf = { p: gl.createBuffer(), n: gl.createBuffer(), c: gl.createBuffer(), m: gl.createBuffer(), mp: gl.createBuffer(), count: 0 };
const shadowBuf = { p: gl.createBuffer(), n: gl.createBuffer(), c: gl.createBuffer(), m: gl.createBuffer(), mp: gl.createBuffer(), count: 0 };
function drawBuf(buf, mvp, cam, env, glow = 0, alpha = 1) {
  gl.uniformMatrix4fv(U.mvp, false, mvp);
  gl.uniform3fv(U.sunDir, env.sunDir); gl.uniform3fv(U.sunCol, env.sunCol);
  gl.uniform3fv(U.skyCol, env.skyCol); gl.uniform3fv(U.fogCol, env.fogCol);
  gl.uniform3fv(U.cam, cam); gl.uniform1f(U.fogD, env.fogD); gl.uniform1f(U.glow, glow);
  gl.uniform1f(U.uTime, G.t); gl.uniform1f(U.uWet, G.wetness);
  gl.uniform1f(U.nightF, env.nightF); gl.uniform1f(U.uAlpha, alpha);
  gl.uniform1f(U.uWind, G.wind);
  for (const [key, loc, size] of [['p', A.p, 3], ['n', A.n, 3], ['c', A.c, 3], ['m', A.m, 1], ['mp', A.mp, 4]]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf[key]);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  }
  gl.drawArrays(gl.TRIANGLES, 0, buf.count);
}
function uploadTo(buf, builder) {
  for (const key of ['p', 'n', 'c', 'm', 'mp']) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf[key]);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder[key]), gl.DYNAMIC_DRAW);
  }
  buf.count = builder.p.length / 3;
}
function uploadDyn(builder) { uploadTo(dynBuf, builder); }

// ---------- actors ----------
function person(b, x, y, z, yaw, skin, shirt, pants, phase, run, scaleY = 1, style = 0) {
  const sw = Math.sin(phase) * (run ? 0.75 : 0.45);
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const at = (dx, dy, dz) => [x + dx * cs + dz * sn, y + dy * scaleY, z - dx * sn + dz * cs];
  // legs + shoes
  for (const s of [-1, 1]) {
    const fwd = Math.sin(phase + (s > 0 ? 0 : Math.PI)) * (run ? 0.55 : 0.34);
    let p = at(s * 0.19, 0.55, fwd * 0.5);
    b.mat = MAT.CLOTH;
    b.box(p[0], p[1], p[2], 0.3, 1.05 * scaleY, 0.34, pants, yaw);
    p = at(s * 0.19, 0.09, fwd);
    b.box(p[0], p[1], p[2], 0.32, 0.18, 0.55, [0.16, 0.15, 0.17], yaw);
  }
  // torso, belt, arms, hands
  b.mat = MAT.CLOTH;
  let p = at(0, 1.55, 0); b.box(p[0], p[1], p[2], 0.86, 1.05 * scaleY, 0.48, shirt, yaw);
  p = at(0, 1.06, 0); b.box(p[0], p[1], p[2], 0.88, 0.16, 0.5, [0.25, 0.18, 0.12], yaw);
  for (const s of [-1, 1]) {
    const fwd = Math.sin(phase + (s > 0 ? Math.PI : 0)) * (run ? 0.5 : 0.3);
    p = at(s * 0.58, 1.5, fwd * 0.6);
    b.box(p[0], p[1], p[2], 0.28, 0.95, 0.3, shirt, yaw);
    p = at(s * 0.58, 0.98, fwd);
    b.mat = MAT.SKIN;
    b.box(p[0], p[1], p[2], 0.26, 0.3, 0.28, skin, yaw);
  }
  // head, hair cap, eyes, nose, scarf
  b.mat = MAT.SKIN;
  p = at(0, 2.42, 0); b.box(p[0], p[1], p[2], 0.62, 0.68, 0.6, skin, yaw);
  p = at(0, 2.36, 0.34); b.box(p[0], p[1], p[2], 0.14, 0.2, 0.1, skin, yaw);
  b.mat = MAT.CLOTH;
  const hairCols = [[0.16, 0.11, 0.08], [0.42, 0.26, 0.14], [0.75, 0.62, 0.4],
    [0.2, 0.2, 0.24], [0.62, 0.3, 0.16]];
  p = at(0, 2.82, -0.03);
  b.box(p[0], p[1], p[2], 0.68, 0.22, 0.66, hairCols[style % hairCols.length], yaw);
  p = at(0, 2.58, -0.32);
  b.box(p[0], p[1], p[2], 0.64, 0.5, 0.1, hairCols[style % hairCols.length], yaw);
  if (style % 3 === 0) {          // brimmed frontier hat
    p = at(0, 2.94, 0);
    b.box(p[0], p[1], p[2], 1.05, 0.09, 1.05, [0.55, 0.4, 0.24], yaw);
    p = at(0, 3.12, 0);
    b.box(p[0], p[1], p[2], 0.62, 0.3, 0.62, [0.62, 0.46, 0.28], yaw);
  } else if (style % 3 === 1) {   // cap with peak
    p = at(0, 2.9, 0.08);
    b.box(p[0], p[1], p[2], 0.7, 0.16, 0.72, shirt, yaw);
    p = at(0, 2.84, 0.52);
    b.box(p[0], p[1], p[2], 0.56, 0.07, 0.34, shirt, yaw);
  }
  p = at(0, 2.04, 0);             // scarf ring in a contrasting tone
  b.box(p[0], p[1], p[2], 0.72, 0.2, 0.6,
    [shirt[2], shirt[0], shirt[1]], yaw);
  for (const s of [-1, 1]) {
    p = at(s * 0.16, 2.48, 0.31);
    b.box(p[0], p[1], p[2], 0.09, 0.11, 0.04, [0.08, 0.08, 0.1], yaw);
  }
  if (style === 99) {             // the explorer: backpack + blade sheath
    b.mat = MAT.CLOTH;
    p = at(0, 1.62, -0.42);
    b.box(p[0], p[1], p[2], 0.72, 0.95, 0.34, [0.72, 0.42, 0.18], yaw);
    p = at(0, 2.02, -0.44);
    b.box(p[0], p[1], p[2], 0.6, 0.3, 0.3, [0.16, 0.55, 0.52], yaw);
    b.mat = MAT.METAL;
    p = at(0.34, 1.85, -0.5);
    b.box(p[0], p[1], p[2], 0.1, 1.15, 0.22, [0.82, 0.88, 0.95], yaw + 0.35);
  }
  void sw;
}
function car(b, x, y, z, yaw, col, kind = 0) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const at = (dx, dy, dz) => [x + dx * cs + dz * sn, y + dy, z - dx * sn + dz * cs];
  if (kind === 3) {   // motorcycle: slim body, seat, bars, two wheels
    b.mat = MAT.PAINT;
    let p = at(0, 0.85, 0.15); b.box(p[0], p[1], p[2], 0.55, 0.62, 2.5, col, yaw);
    p = at(0, 1.12, -0.55); b.box(p[0], p[1], p[2], 0.5, 0.24, 1.15, [0.12, 0.12, 0.14], yaw);
    b.mat = MAT.METAL;
    p = at(0, 1.42, 1.05); b.box(p[0], p[1], p[2], 1.25, 0.12, 0.14, [0.75, 0.78, 0.82], yaw);
    p = at(0, 1.05, 1.28); b.box(p[0], p[1], p[2], 0.14, 1.05, 0.14, [0.6, 0.63, 0.68], yaw);
    for (const sz of [-1, 1]) {
      p = at(0, 0.52, sz * 1.28);
      b.mat = MAT.GENERIC;
      b.cyl(p[0], p[1] - 0.52, p[2], 0.52, 1.04, [0.07, 0.07, 0.08], 10);
      b.mat = MAT.METAL;
      p = at(0.3, 0.52, sz * 1.28);
      b.box(p[0], p[1], p[2], 0.1, 0.44, 0.44, [0.8, 0.82, 0.86], yaw);
    }
    b.mat = MAT.EMISSIVE;
    p = at(0, 1.02, 1.52); b.box(p[0], p[1], p[2], 0.4, 0.3, 0.12, [1, 0.93, 0.65], yaw);
    p = at(0, 0.95, -1.52); b.box(p[0], p[1], p[2], 0.36, 0.2, 0.12, [0.92, 0.16, 0.14], yaw);
    b.mat = MAT.GENERIC;
    return;
  }
  const L = kind === 2 ? 7.4 : kind === 1 ? 5.6 : kind === 4 ? 5.3 : 5.0;
  const Wd = kind === 2 ? 2.7 : kind === 4 ? 2.55 : 2.35;
  const bodyY = kind === 4 ? 0.62 : 0.78;
  b.mat = MAT.PAINT;
  let p = at(0, bodyY, 0); b.box(p[0], p[1], p[2], Wd, kind === 4 ? 0.62 : 0.85, L, col, yaw);
  if (kind === 4) {   // sport stripe + rear spoiler
    p = at(0, 0.98, 0); b.box(p[0], p[1], p[2], 0.62, 0.1, L * 0.92, [0.96, 0.94, 0.9], yaw);
    p = at(0, 1.28, -L / 2 + 0.35); b.box(p[0], p[1], p[2], Wd * 1.02, 0.14, 0.8, [0.1, 0.1, 0.12], yaw);
    for (const sx of [-1, 1]) {
      p = at(sx * Wd * 0.4, 1.0, -L / 2 + 0.35);
      b.box(p[0], p[1], p[2], 0.16, 0.55, 0.4, [0.1, 0.1, 0.12], yaw);
    }
  }
  b.mat = MAT.GLASS;
  p = at(0, kind === 4 ? 1.18 : 1.5, kind === 2 ? 1.9 : -0.25);
  b.box(p[0], p[1], p[2], Wd * 0.86, kind === 4 ? 0.58 : 0.78, kind === 2 ? 2.1 : L * 0.46, [0.14, 0.22, 0.3], yaw);
  if (kind === 2) { b.mat = MAT.METAL; p = at(0, 1.75, -1.5); b.box(p[0], p[1], p[2], Wd * 0.96, 2.1, 3.9, [0.88, 0.88, 0.86], yaw); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p = at(sx * Wd * 0.48, 0.48, sz * L * 0.34);
    b.mat = MAT.GENERIC;
    b.cyl(p[0], p[1] - 0.48, p[2], 0.5, 0.96, [0.08, 0.08, 0.09], 9);
    p = at(sx * Wd * 0.52, 0.48, sz * L * 0.34);
    b.mat = MAT.METAL;
    b.box(p[0], p[1], p[2], 0.1, 0.42, 0.42, [0.75, 0.77, 0.8], yaw);
  }
  b.mat = MAT.EMISSIVE;
  for (const sx of [-1, 1]) {
    p = at(sx * Wd * 0.34, 0.85, L / 2 + 0.04);
    b.box(p[0], p[1], p[2], 0.5, 0.3, 0.1, [1, 0.92, 0.62], yaw);
    p = at(sx * Wd * 0.34, 0.88, -L / 2 - 0.04);
    b.box(p[0], p[1], p[2], 0.5, 0.26, 0.1, [0.9, 0.16, 0.14], yaw);
  }
  // trim: bumpers, grille, mirrors, door seams, exhaust, roof rails
  b.mat = MAT.METAL;
  p = at(0, 0.42, L / 2 + 0.12); b.box(p[0], p[1], p[2], Wd * 1.02, 0.42, 0.28, [0.16, 0.17, 0.2], yaw);
  p = at(0, 0.42, -L / 2 - 0.12); b.box(p[0], p[1], p[2], Wd * 1.02, 0.42, 0.28, [0.16, 0.17, 0.2], yaw);
  p = at(0, 0.72, L / 2 + 0.05); b.box(p[0], p[1], p[2], Wd * 0.44, 0.34, 0.1, [0.1, 0.11, 0.14], yaw);
  for (const sx of [-1, 1]) {
    p = at(sx * (Wd / 2 + 0.22), 1.52, kind === 2 ? 2.6 : 0.85);
    b.box(p[0], p[1], p[2], 0.16, 0.34, 0.5, col, yaw);            // mirror
    p = at(sx * (Wd / 2 + 0.03), 0.95, 0.2);
    b.box(p[0], p[1], p[2], 0.06, 0.72, 0.1, [0.1, 0.1, 0.13], yaw); // door seam
    p = at(sx * (Wd / 2 + 0.03), 1.18, -0.35);
    b.box(p[0], p[1], p[2], 0.06, 0.1, 0.5, [0.75, 0.78, 0.82], yaw); // handle
    if (kind === 1) {
      p = at(sx * Wd * 0.34, 1.98, -0.25);
      b.box(p[0], p[1], p[2], 0.12, 0.12, L * 0.42, [0.2, 0.22, 0.26], yaw); // roof rail
    }
  }
  p = at(Wd * 0.32, 0.3, -L / 2 - 0.3);
  b.cyl(p[0], p[1] - 0.13, p[2], 0.13, 0.26, [0.65, 0.68, 0.72], 7); // exhaust
  b.mat = MAT.GENERIC;
}

// ---------- game state ----------
const NPC_DEFS = [
  ['Mara the Cartographer', 112, 84, [0.85,0.45,0.2], 'cartographer',
    ['The eclipse route is real — eight stops, one golden beacon at a time.',
     'My map marks deer in the west woods and birds over the lighthouse.',
     'Rain makes the avenue shine. Mind the puddles by the traffic lights.']],
  ['Old Tomas', -54, 98, [0.3,0.5,0.35], 'village elder',
    ['Palm Village has stood through a hundred storms, explorer.',
     'Verdant Falls sings loudest after rain. Go and listen.',
     'The fuel station on the highway keeps my old truck alive.']],
  ['Ines the Mechanic', 128, 158, [0.75,0.7,0.2], 'mechanic',
    ['Sedan, SUV, truck, sport, motorcycle — I keep them all running.',
     'Ironport cranes never sleep, and neither do the sentinels. Careful.',
     'Brake before the tunnel bend. The lamps inside never lie.']],
  ['Captain Rook', -140, 118, [0.25,0.35,0.7], 'harbour captain',
    ['Sunset Beach at golden hour — best light on the frontier.',
     'The lighthouse beam turns all night. Sailors bless it.',
     'Gulls circle the point at dawn. Follow them to the shards.']],
  ['Sister Alba', -96, -52, [0.85,0.82,0.75], 'falls keeper',
    ['The waterfall remembers the old road to the observatory.',
     'Deer graze west of here. Walk soft and they will stay.',
     'Still water at Mirror Lake, steady heart for the climb.']],
  ['Professor Venn', -102, -158, [0.45,0.3,0.6], 'astronomer',
    ['The Warden guards my observatory. Blade, bolt, potion — in that order.',
     'Through the mountain tunnel, then up. Mind the goats of Umbra.',
     'An eclipse is just a shadow that learned to travel.']],
  ['Dario the Trader', 132, 100, [0.7,0.3,0.45], 'market trader',
    ['Festival market! Shards buy nothing here, but gold talks.',
     'Traffic lights, crosswalks, parking deck — Solace City grows up.',
     'Win the checkpoint run and I will applaud from my stall.']],
  ['Nia the Fisher', -72, 116, [0.2,0.65,0.6], 'fisher',
    ['Mirror Lake fish bite best when the fog rolls in.',
     'I mend nets by the village well at noon. Come say hello.',
     'The plunge pool under the falls hides a shard, they say.']],
  ['Guard Sef', 96, 62, [0.3,0.32,0.4], 'city guard',
    ['Avenues are safe. The wilds beyond the bridge are not.',
     'Hounds hunt in packs near the gorge. Keep your blade ready.',
     'Report any sentinel that wanders from Ironport.']],
  ['Lina the Runner', 150, 84, [0.9,0.55,0.25], 'checkpoint runner',
    ['Five gates, one clock. I hold the avenue record — beat it with T.',
     'The sport coupe by the deck is quicker than my legs. Barely.',
     'Sprint with Shift, but watch your stamina on the climb.']],
];
const npcs = NPC_DEFS.map(([name, x, z, shirt, role, lines], i) => ({
  name, x, z, home: [x, z], tx: x, tz: z, yaw: rr(0, 6.28), phase: rr(0, 6), shirt,
  role, lines, talkIdx: 0, met: false,
  work: [x + rr(-14, 14), z + rr(-14, 14)],
  social: x > 55 && z > 20 ? [118 + rr(-16, 16), 92 + rr(-9, 9)] : [x + rr(-10, 10), z + rr(-10, 10)],
  skin: [[0.92,0.72,0.56],[0.72,0.5,0.36],[0.55,0.38,0.27]][i % 3], wait: rr(0, 4), style: i,
}));
const wildlife = createWildlife();
const cars = [
  { x: 104, z: 88, yaw: Math.PI / 2, col: [0.85, 0.25, 0.2], kind: 0, speed: 0, ai: false },
  { x: 146, z: 96, yaw: -Math.PI / 2, col: [0.2, 0.45, 0.85], kind: 1, speed: 0, ai: false },
  { x: 124, z: 166, yaw: 0, col: [0.9, 0.65, 0.18], kind: 2, speed: 0, ai: false },
  { x: 98, z: 83, yaw: 1.2, col: [0.92, 0.5, 0.12], kind: 3, speed: 0, ai: false },
  { x: 158, z: 88, yaw: -Math.PI / 2, col: [0.62, 0.16, 0.85], kind: 4, speed: 0, ai: false },
  { x: 88, z: 44, yaw: Math.PI / 2, col: [0.3, 0.7, 0.4], kind: 0, speed: 9, ai: true },
  { x: 172, z: 140, yaw: Math.PI, col: [0.75, 0.75, 0.78], kind: 1, speed: 8, ai: true },
];
const MISSIONS = [
  ['Meet Mara by the Eclipse Monument', 112, 84, 'Mara: "The eclipse route is real. Take my map."'],
  ['Drive the frontier highway to Palm Village', -60, 105, 'Old Tomas: "You made it. The falls hide the first shard."'],
  ['Climb to Verdant Falls', -88, -38, 'Sister Alba: "The water remembers the old road."'],
  ['Reach the Eclipse Lighthouse', -168, 58, 'The beacon flares. A shard hums in your pack.'],
  ['Deliver the shard to Ironport', 118, 168, 'Ines: "Fitted. Now the observatory can read it."'],
  ['Cross the Sky Bridge at golden hour', 8, 30, 'The gorge wind carries festival bells from Solace City.'],
  ['Rest at Mirror Lake, then climb', -18, -92, 'Sister Alba: "Still water, steady heart. The Warden waits above."'],
  ['Ascend to the Old Observatory', -108, -168, 'Professor Venn: "ECLIPSE COMPLETE. The frontier is yours."'],
];
const G = {
  mode: SHOT ? 'play' : 'menu', t: 0, dayT: SHOT === 'map' ? 0.42 : 0.36,
  px: 104, pz: 78, pyaw: 0.4, pvy: 0, jumpY: 0, phase: 0, hp: 100, stamina: 100,
  camYaw: 2.6, camPitch: 0.34, camDist: 17, driving: -1, mission: 0, shards: 0,
  gold: 40, msg: '', msgT: 0, weather: 0, weatherT: 40, quality: 2, muted: false,
  volume: 0.7, showMap: SHOT === 'map', showJournal: false, paused: false, won: false,
  level: 1, xp: 0, kills: 0, potions: 3, swingT: 0, swingCd: 0, hurtT: 0, wardenDown: false,
  boltCd: 0, boltT: 0, boltX: 0, boltZ: 0,
  wetness: 0, wind: 0.25, crouch: false, volMusic: 0.7, volSfx: 0.8,
};
const enemies = createEnemies();
const race = createRace();
const exploration = createExploration();   // viewpoints + frontier relics
let lastMVP = null;
// Screenshot staging: reachable mid-game state, framed so the first
// frame reads dense — city towers, named people, car, route, labels.
if (SHOT === 'cover') {
  G.px = 102; G.pz = 92; G.pyaw = 1.35; G.camYaw = -1.66; G.camPitch = 0.33; G.camDist = 18; G.dayT = 0.4;
  cars[0].x = 111; cars[0].z = 84.8; cars[0].yaw = 1.5;
  cars[1].x = 136; cars[1].z = 88.5; cars[1].yaw = -1.62;
  G.mission = 1; G.shards = 5; G.gold = 265; G.level = 3; G.xp = 96; G.kills = 4;
  exploration.relics.slice(0, 4).forEach(r => r.got = true);
  exploration.viewpoints.slice(0, 3).forEach(v => v.seen = true);
  npcs[0].x = 105; npcs[0].z = 88.3; npcs[0].yaw = -1.2;      // Mara
  npcs[6].x = 105.5; npcs[6].z = 96.3; npcs[6].yaw = 2.6;       // Dario
  npcs[9].x = 109; npcs[9].z = 92.8; npcs[9].yaw = -2.2;      // Lina
  for (const n of [npcs[0], npcs[6], npcs[9]]) { n.tx = n.x; n.tz = n.z; n.wait = 999; }
  const coverHound = enemies[5]; coverHound.x = 66; coverHound.z = 30; coverHound.yaw = -2.4;
}
if (SHOT === 'npc') {
  G.px = 104; G.pz = 85; G.pyaw = 1.1; G.camYaw = -1.15; G.camPitch = 0.3; G.camDist = 17; G.hp = 64;
  cars[0].x = 124; cars[0].z = 97; cars[0].yaw = 1.2;
  G.mission = 1; G.shards = 3; G.gold = 180; G.level = 2; G.xp = 64; G.kills = 2; G.swingT = 0.16;
  exploration.relics.slice(2, 4).forEach(r => r.got = true);
  exploration.viewpoints.slice(0, 1).forEach(v => v.seen = true);
  G.boltT = 0.22; G.boltX = 111; G.boltZ = 88.5; G.dayT = 0.4;
  const hound = enemies[5]; hound.x = 111; hound.z = 88.5; hound.yaw = -2.2; hound.hp = 31;
  npcs[0].x = 107.5; npcs[0].z = 82.5; npcs[0].yaw = -0.7;   // Mara in frame
  npcs[0].tx = npcs[0].x; npcs[0].tz = npcs[0].z; npcs[0].wait = 999;
  G.weather = 5;   // wind streaks + swaying banners in frame
}
if (SHOT === 'vehicle') {
  G.driving = 0; cars[0].x = 42; cars[0].z = 56; cars[0].yaw = -1.05; G.px = 42; G.pz = 56;
  G.camYaw = 1.35; G.camPitch = 0.32; G.camDist = 21; G.mission = 1;
  G.shards = 4; G.gold = 210; G.level = 3; G.xp = 40;
  exploration.relics.slice(0, 3).forEach(r => r.got = true);
  exploration.viewpoints.slice(0, 2).forEach(v => v.seen = true);
  race.active = true; race.gate = 1; race.time = 38.4;
  G.weather = 2; G.wetness = 0.85;   // wet reflective asphalt + puddles
  enemies[5].x = 74; enemies[5].z = 6;
}
if (SHOT === 'map') {
  G.px = 104; G.pz = 78; G.camYaw = 2.6; G.camDist = 22; G.mission = 2; G.shards = 6; G.level = 4;
  exploration.relics.slice(0, 5).forEach(r => r.got = true);
  exploration.viewpoints.slice(0, 4).forEach(v => v.seen = true);
}
// debug hook for automated playtests (read-only state snapshot)
window.__eclipse = () => ({ mode: G.mode, px: G.px, pz: G.pz, hp: G.hp, mission: G.mission,
  shards: G.shards, gold: G.gold, driving: G.driving, weather: G.weather, wetness: G.wetness,
  quality: G.quality, crouch: G.crouch, showMap: G.showMap, showJournal: G.showJournal,
  paused: G.paused, msg: G.msg, level: G.level, kills: G.kills,
  relics: exploration.relics.filter(r => r.got).length,
  viewpoints: exploration.viewpoints.filter(v => v.seen).length,
  npc0: [npcs[0].x, npcs[0].z], deer0: [wildlife.deer[0].x, wildlife.deer[0].z],
  carSpeeds: cars.map(c => Math.round(c.speed * 10) / 10),
  staticTris: staticBuf.count / 3, dynTris: dynBuf.count / 3, colliders: colliders.length });
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (G.mode === 'menu' && (e.code === 'Enter' || e.code === 'Space')) startGame(false);
  if (G.mode === 'menu' && e.code === 'KeyC') startGame(true);
  if (e.code === 'KeyM') G.showMap = !G.showMap;
  if (e.code === 'KeyJ' || e.code === 'KeyI') G.showJournal = !G.showJournal;
  if (e.code === 'KeyP' || e.code === 'Escape') G.paused = !G.paused;
  if (e.code === 'KeyN') G.muted = !G.muted;
  if (e.code === 'KeyG') { G.quality = (G.quality + 1) % 4; DPR = QUALITY[G.quality].dpr; resize(); say('Quality: ' + QUALITY[G.quality].name + ' — resolution, particles, labels, shadows, view distance'); }
  if (e.code === 'KeyV') { G.volume = G.volume >= 0.99 ? 0 : Math.min(1, Math.round((G.volume + 0.25) * 100) / 100); applyVolumes(); say('Master volume ' + Math.round(G.volume * 100) + '% (X music · Z effects)'); }
  if (e.code === 'KeyX') { G.volMusic = G.volMusic >= 0.99 ? 0 : Math.min(1, Math.round((G.volMusic + 0.25) * 100) / 100); applyVolumes(); say('Music volume ' + Math.round(G.volMusic * 100) + '%'); }
  if (e.code === 'KeyZ') { G.volSfx = G.volSfx >= 0.99 ? 0 : Math.min(1, Math.round((G.volSfx + 0.25) * 100) / 100); applyVolumes(); say('Effects volume ' + Math.round(G.volSfx * 100) + '%'); }
  if (e.code === 'KeyC' && G.mode === 'play') { G.crouch = !G.crouch; say(G.crouch ? 'Crouching — slower, quieter (C to stand)' : 'Standing tall.'); }
  if (e.code === 'KeyS' && G.mode === 'play') saveGame();
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyF') attack();
  if (e.code === 'KeyB') shardBolt();
  if (e.code === 'KeyQ') drinkPotion();
  if (e.code === 'KeyT' && G.mode === 'play' && !race.active) {
    const gate = startRace(race);
    say('Checkpoint Run started — reach ' + gate[0] + ' (5 gates, clock running)');
    beep(740, 0.2, 'triangle');
  }
  if (e.code === 'Space' && G.jumpY === 0 && G.driving < 0) G.pvy = 7.5;
});
addEventListener('keyup', e => keys[e.code] = false);
let dragging = false, lx = 0, ly = 0;
hud.style.pointerEvents = 'auto';
addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; initAudio(); });
addEventListener('pointerup', () => dragging = false);
addEventListener('pointermove', e => {
  if (!dragging) return;
  G.camYaw -= (e.clientX - lx) * 0.005;
  G.camPitch = clamp(G.camPitch + (e.clientY - ly) * 0.004, 0.05, 1.15);
  lx = e.clientX; ly = e.clientY;
});
addEventListener('wheel', e => G.camDist = clamp(G.camDist + Math.sign(e.deltaY) * 2, 9, 42));
function say(m) { G.msg = m; G.msgT = 5; document.getElementById('status').textContent = m; }
function saveGame(silent = false) {
  if (SHOT) return;
  try { localStorage.setItem('eclipse-save', JSON.stringify({ px: G.px, pz: G.pz, mission: G.mission, shards: G.shards, gold: G.gold, level: G.level, xp: G.xp, kills: G.kills, potions: G.potions, relics: exploration.relics.map(r => r.got), viewpoints: exploration.viewpoints.map(v => v.seen) })); if (!silent) say('Progress saved.'); } catch (e) { /* private mode */ }
}
function startGame(cont) {
  if (cont) {
    try {
      const s = JSON.parse(localStorage.getItem('eclipse-save') || 'null');
      if (s) {
        const { relics, viewpoints, ...rest } = s;
        Object.assign(G, rest);
        if (Array.isArray(relics)) exploration.relics.forEach((r, i) => r.got = !!relics[i]);
        if (Array.isArray(viewpoints)) exploration.viewpoints.forEach((v, i) => v.seen = !!viewpoints[i]);
      }
    } catch (e) { /* fresh start */ }
  }
  G.mode = 'play'; initAudio();
  say('Follow the golden route. WASD move · E interact/drive · M map · J journal');
}
function nearestNPC() {
  let best = null, bd = 30;
  for (const n of npcs) { const d = dist2(G.px, G.pz, n.x, n.z); if (d < bd) { bd = d; best = n; } }
  return best;
}
function interact() {
  if (G.mode !== 'play') return;
  if (G.driving >= 0) {
    const c = cars[G.driving];
    G.px = c.x + Math.cos(c.yaw) * 3.4; G.pz = c.z - Math.sin(c.yaw) * 3.4;
    G.driving = -1; say('You step out onto the frontier road.'); return;
  }
  for (let i = 0; i < cars.length; i++) {
    if (!cars[i].ai && dist2(G.px, G.pz, cars[i].x, cars[i].z) < 42) {
      G.driving = i; say('Driving. W/S throttle · A/D steer · E exit'); beep(180, 0.25, 'sawtooth'); return;
    }
  }
  const n = nearestNPC();
  if (n) {
    const line = n.lines[n.talkIdx % n.lines.length];
    n.talkIdx++;
    let extra = '';
    if (!n.met) { n.met = true; G.gold += 8; extra = '  (+8 gold — first meeting)'; gainXp(6); }
    const [mt, mx, mz] = G.mission < MISSIONS.length ? MISSIONS[G.mission] : ['free-roam', G.px, G.pz];
    const md = Math.round(Math.hypot(mx - G.px, mz - G.pz));
    say(n.name + ' (' + n.role + '): "' + line + '"' + extra +
      (G.mission < MISSIONS.length ? '  ◆ ' + mt + ' — ' + md + ' m' : ''));
    beep(660, 0.12, 'sine');
  }
}
function gainXp(amount) {
  const gained = awardXp(G, amount);
  if (gained > 0) {
    G.hp = Math.min(100, G.hp + 35);
    say('Level up! Explorer level ' + G.level + ' — blade power ' + bladePower(G.level));
    beep(659, 0.3, 'triangle'); beep(988, 0.45, 'triangle', 0.1);
  }
}
function attack() {
  if (G.mode !== 'play' || G.paused || G.driving >= 0 || G.swingCd > 0) return;
  G.swingCd = 0.42; G.swingT = 0.24;
  beep(320, 0.09, 'sawtooth', 0.05);
  const struck = swingBlade(enemies, { x: G.px, z: G.pz, yaw: G.pyaw }, bladePower(G.level));
  for (const { enemy, killed } of struck) {
    if (!killed) { beep(190, 0.12, 'square', 0.07); continue; }
    G.kills++; G.gold += enemy.gold;
    if (enemy.kind === 'warden') {
      G.wardenDown = true;
      say('ECLIPSE WARDEN FALLEN — +' + enemy.gold + ' gold. The observatory is safe.');
    } else {
      say(enemy.name + ' driven off — +' + enemy.gold + ' gold (' + G.kills + ' victories)');
    }
    beep(523, 0.25, 'triangle'); beep(1046, 0.4, 'sine', 0.09);
    gainXp(enemy.xp);
  }
}
function shardBolt() {
  if (G.mode !== 'play' || G.paused || G.driving >= 0 || G.boltCd > 0) return;
  const threat = nearestThreat(enemies, { x: G.px, z: G.pz }, 36);
  if (!threat) { say('Shard-bolt: no threat in range (B)'); return; }
  G.boltCd = 0.9; G.boltT = 0.22;
  G.boltX = threat.enemy.x; G.boltZ = threat.enemy.z;
  G.pyaw = Math.atan2(threat.enemy.x - G.px, threat.enemy.z - G.pz);
  const e = threat.enemy;
  e.hp -= Math.round(bladePower(G.level) * 0.75); e.flash = 0.25; e.state = 'chase';
  beep(1180, 0.14, 'triangle', 0.1);
  if (e.hp <= 0 && !e.dead) {
    e.dead = true; e.respawn = 75; G.kills++; G.gold += e.gold;
    if (e.kind === 'warden') G.wardenDown = true;
    say('Shard-bolt fells ' + e.name + ' — +' + e.gold + ' gold');
    gainXp(e.xp);
  } else say('Shard-bolt strikes ' + e.name + ' (' + Math.max(0, Math.ceil(e.hp)) + ' hp left)');
}
function drinkPotion() {
  if (G.mode !== 'play' || G.potions <= 0 || G.hp >= 100) return;
  G.potions--; G.hp = Math.min(100, G.hp + 45);
  say('Potion drunk — health ' + Math.round(G.hp) + ' (' + G.potions + ' left, Q)');
  beep(880, 0.2, 'sine', 0.08);
}

// ---------- synthesized audio ----------
let AC = null, master = null, musicBus = null, sfxBus = null, ambBus = null, engineOsc = null, engineGain = null;
function applyVolumes() {
  if (!AC) return;
  master.gain.value = G.muted ? 0 : G.volume * 0.5;
  musicBus.gain.value = G.volMusic;
  sfxBus.gain.value = G.volSfx;
  ambBus.gain.value = 0.5 + G.volSfx * 0.5;
}
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.connect(AC.destination);
    musicBus = AC.createGain(); musicBus.connect(master);
    sfxBus = AC.createGain(); sfxBus.connect(master);
    ambBus = AC.createGain(); ambBus.connect(master);
    applyVolumes();
    const notes = [220, 261.6, 329.6, 392, 329.6, 261.6];
    let step = 0;
    setInterval(() => {
      if (!AC || G.muted || G.mode !== 'play') return;
      beep(notes[step++ % notes.length], 1.6, 'triangle', 0.05, 0, musicBus);
    }, 1900);
    // looping filtered noise: wind, rain and waterfall ambience
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate);
    const data = buf.getChannelData(0);
    let lastN = 0;
    for (let i = 0; i < len; i++) { lastN = lastN * 0.96 + (Math.random() * 2 - 1) * 0.04; data[i] = lastN * 3; }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 640;
    const ambGain = AC.createGain(); ambGain.gain.value = 0.05;
    src.connect(filt); filt.connect(ambGain); ambGain.connect(ambBus); src.start();
    G._ambGain = ambGain;
    engineOsc = AC.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    engineGain = AC.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineGain); engineGain.connect(sfxBus); engineOsc.start();
  } catch (e) { AC = null; }
}
function beep(freq, dur, type = 'sine', vol = 0.14, delay = 0, bus = null) {
  if (!AC || G.muted) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = freq;
  const t0 = AC.currentTime + delay;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(bus || sfxBus); o.start(t0); o.stop(t0 + dur);
}

// ---------- simulation ----------
function blocked(x, z) {
  for (const [cx, cz, r] of colliders) if (dist2(x, z, cx, cz) < r * r * 0.72) return true;
  return false;
}
function update(dt) {
  G.t += dt;
  if (G.msgT > 0) G.msgT -= dt;
  G.dayT = (G.dayT + dt / 240) % 1;
  G.weatherT -= dt;
  if (G.weatherT < 0) {
    G.weather = (G.weather + 1) % 6; G.weatherT = 55;
    const names = ['Clear skies over the frontier.', 'Clouds gather over Solace City.',
      'Light rain — roads begin to shine.', 'Heavy rain sweeps the frontier. Puddles grow.',
      'Fog rolls in from the sea. Landmarks fade.', 'Wind picks up — banners and palms sway.'];
    if (G.mode === 'play') say(names[G.weather]);
  }
  const raining = G.weather === 2 || G.weather === 3;
  G.wetness = clamp(G.wetness + (raining ? dt * 0.08 : -dt * 0.02), 0, 1);
  G.wind = lerp(G.wind, G.weather === 5 ? 1 : G.weather === 3 ? 0.55 : 0.25, dt * 0.4);
  if (G._ambGain) G._ambGain.gain.value = 0.03 + G.wind * 0.05 + (raining ? 0.09 : 0) +
    (Math.hypot(G.px + 88, G.pz + 38) < 42 ? 0.1 : 0);
  if (engineGain) {
    const spd = G.driving >= 0 ? Math.abs(cars[G.driving].speed) : 0;
    engineGain.gain.value = G.muted ? 0 : Math.min(0.09, spd * 0.004);
    engineOsc.frequency.value = 52 + spd * 4.6;
  }
  updateWildlife(wildlife, dt, { x: G.px, z: G.pz }, rr);
  // NPC state machine with a daily schedule: home -> work -> social -> home,
  // steering around solid props and stepping aside for the player.
  const hour = G.dayT * 24;
  for (const n of npcs) {
    const spot = hour < 6.5 || hour > 21 ? n.home : hour < 12 ? n.work : hour < 18 ? n.social : n.home;
    const d = Math.hypot(n.tx - n.x, n.tz - n.z);
    if (d < 1.2) {
      n.wait -= dt;
      if (n.wait < 0) {
        n.tx = spot[0] + rr(-9, 9); n.tz = spot[1] + rr(-9, 9); n.wait = rr(2, 7);
      }
    } else {
      const sp = 2.1 * dt;
      let yaw = Math.atan2(n.tx - n.x, n.tz - n.z);
      let nx = n.x + Math.sin(yaw) * sp, nz = n.z + Math.cos(yaw) * sp;
      if (blocked(nx, nz)) {           // sidestep around the obstacle
        yaw += 1.35;
        nx = n.x + Math.sin(yaw) * sp; nz = n.z + Math.cos(yaw) * sp;
        if (blocked(nx, nz)) { nx = n.x; nz = n.z; n.wait = Math.min(n.wait, 0.4); }
      }
      const pd = Math.hypot(G.px - nx, G.pz - nz);
      if (pd < 2.2 && G.driving < 0) { // step aside, face the explorer
        n.yaw = Math.atan2(G.px - n.x, G.pz - n.z);
        continue;
      }
      n.yaw = yaw; n.x = nx; n.z = nz;
      n.phase += dt * 7;
    }
  }
  // traffic cars loop the city avenues
  for (const c of cars) if (c.ai) {
    c.x += Math.sin(c.yaw) * c.speed * dt; c.z += Math.cos(c.yaw) * c.speed * dt;
    if (c.x > 188) { c.x = 188; c.yaw = Math.PI; }
    if (c.x < 74) { c.x = 74; c.yaw = 0; }
    if (c.z > 182) { c.z = 182; c.yaw = -Math.PI / 2; }
    if (c.z < 34) { c.z = 34; c.yaw = Math.PI / 2; }
  }
  if (G.mode !== 'play' || G.paused) return;
  if (G.swingCd > 0) G.swingCd -= dt;
  if (G.boltCd > 0) G.boltCd -= dt;
  if (G.boltT > 0) G.boltT -= dt;
  if (G.swingT > 0) G.swingT -= dt;
  if (G.hurtT > 0) G.hurtT -= dt;
  if (G.hp > 0 && G.hp < 100 && !nearestThreat(enemies, { x: G.px, z: G.pz }, 26))
    G.hp = Math.min(100, G.hp + 1.6 * dt); // catch your breath out of danger
  updateEnemies(enemies, dt, { x: G.px, z: G.pz, driving: G.driving >= 0 }, {
    onBite(e) {
      G.hp -= e.bite; G.hurtT = 0.35;
      beep(140, 0.18, 'sawtooth', 0.1);
      if (G.hp <= 0) {
        G.hp = 100; G.px = 104; G.pz = 78; G.driving = -1;
        G.gold = Math.max(0, G.gold - 30);
        say('The frontier knocks you down — you wake at Solace plaza (-30 gold).');
      } else {
        say(e.name + ' bites for ' + e.bite + ' — F fight back · Q potion (' + G.potions + ')');
      }
    },
  });
  const raceEvent = updateRace(race, dt, { x: G.px, z: G.pz });
  if (raceEvent && raceEvent.type === 'gate') {
    say('Gate ' + raceEvent.gate + '/5 cleared in ' + formatClock(raceEvent.time) +
      ' — next: ' + raceEvent.next[0]);
    beep(784, 0.2, 'triangle');
  } else if (raceEvent && raceEvent.type === 'finish') {
    G.gold += raceEvent.gold;
    say('Checkpoint Run finished in ' + formatClock(raceEvent.time) +
      (raceEvent.record ? ' — NEW RECORD' : '') + '  +' + raceEvent.gold + ' gold');
    beep(659, 0.3, 'triangle'); beep(1318, 0.5, 'sine', 0.09);
    gainXp(70);
  }
  const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const side = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  if (G.driving >= 0) {
    const c = cars[G.driving];
    const topSpeed = [30, 26, 22, 34, 38][c.kind], accel = [15, 13, 10, 19, 21][c.kind];
    c.speed = clamp(c.speed + fwd * accel * dt - c.speed * 0.55 * dt, -11, topSpeed);
    if (keys.Space) c.speed *= Math.pow(0.12, dt);
    c.yaw -= side * dt * clamp(c.speed / 13, -1.4, 1.4) * 0.85;
    const nx = c.x + Math.sin(c.yaw) * c.speed * dt, nz = c.z + Math.cos(c.yaw) * c.speed * dt;
    if (!blocked(nx, nz) && Math.abs(nx) < 222 && Math.abs(nz) < 222) { c.x = nx; c.z = nz; }
    else c.speed *= 0.35;
    G.px = c.x; G.pz = c.z; G.pyaw = c.yaw;
    if (Math.abs(c.speed) > 4 && Math.random() < dt * 2) beep(70 + Math.abs(c.speed) * 3, 0.3, 'sawtooth', 0.035);
  } else if (fwd || side) {
    const sprint = (keys.ShiftLeft || keys.ShiftRight) && G.stamina > 1 && !G.crouch;
    const sp = G.crouch ? 3.4 : sprint ? 13.5 : 7.2;
    G.stamina = clamp(G.stamina + (sprint ? -22 : 13) * dt, 0, 100);
    const ang = Math.atan2(side, fwd) + G.camYaw + Math.PI;
    G.pyaw = ang;
    const nx = G.px + Math.sin(ang) * sp * dt, nz = G.pz + Math.cos(ang) * sp * dt;
    if (!blocked(nx, nz) && Math.abs(nx) < 224 && Math.abs(nz) < 224) { G.px = nx; G.pz = nz; }
    G.phase += dt * (sprint ? 13 : 9);
    if (Math.random() < dt * (sprint ? 3.4 : 2.2)) beep(95, 0.07, 'sine', 0.045);
  } else {
    G.stamina = clamp(G.stamina + 16 * dt, 0, 100);
    G.phase += dt * 1.6;
  }
  if (G.pvy !== 0 || G.jumpY > 0) {
    G.jumpY += G.pvy * dt; G.pvy -= 22 * dt;
    if (G.jumpY <= 0) { G.jumpY = 0; G.pvy = 0; }
  }
  // shards + mission progress
  for (const s of SHARDS) if (!s.got && dist2(G.px, G.pz, s.x, s.z) < 20) {
    s.got = true; G.shards++; G.gold += 25; say('Eclipse shard collected (' + G.shards + '/12)  +25 gold');
    beep(880, 0.3, 'sine'); beep(1320, 0.4, 'sine', 0.08); gainXp(18);
  }
  for (const ev of updateExploration(exploration, G.px, G.pz)) {
    G.gold += ev.gold;
    say((ev.type === 'relic' ? 'Frontier relic ' : 'Viewpoint ') + ev.count + '/' + ev.total +
      ' — ' + ev.name + '. ' + ev.lore + '  +' + ev.gold + ' gold');
    beep(ev.type === 'relic' ? 990 : 740, 0.35, 'triangle');
    beep(1320, 0.45, 'sine', 0.08);
    gainXp(ev.xp);
    saveGame(true);
  }
  if (G.mission < MISSIONS.length) {
    const [, mx, mz, done] = MISSIONS[G.mission];
    if (dist2(G.px, G.pz, mx, mz) < 90) {
      say(done); beep(523, 0.35, 'triangle'); beep(784, 0.5, 'triangle', 0.1);
      G.mission++; G.gold += 60; gainXp(45);
      if (G.mission >= MISSIONS.length) G.won = true;
      saveGame(true);
    }
  }
}

// ---------- render ----------
function environment() {
  const sunA = (G.dayT - 0.25) * Math.PI * 2;
  const elev = Math.sin(sunA), az = Math.cos(sunA);
  const day = clamp(elev * 1.6 + 0.35, 0.06, 1);
  const dusk = clamp(1 - Math.abs(elev) * 3.2, 0, 1);
  const rain = G.weather === 3 ? 0.62 : G.weather === 2 ? 0.8 : G.weather === 1 ? 0.9 : 1;
  return {
    sunDir: [az * 0.7, Math.max(elev, 0.08), 0.45],
    sunCol: [lerp(0.25, 1.05, day) * rain, lerp(0.3, 0.98, day) * rain, lerp(0.5, 0.9, day)],
    skyCol: [lerp(0.05, 0.3, day), lerp(0.08, 0.58, day), lerp(0.18, 0.88, day)],
    fogCol: [lerp(0.06, 0.45, day) + dusk * 0.34, lerp(0.09, 0.68, day) + dusk * 0.08, lerp(0.2, 0.95, day)],
    fogD: [0.00125, 0.0022, 0.0034, 0.0046, 0.0075, 0.0016][G.weather] * QUALITY[G.quality].fog,
    day, dusk, nightF: clamp(1 - day * 1.5, 0, 1),
  };
}
function render() {
  const env = environment();
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(env.fogCol[0], env.fogCol[1], env.fogCol[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const focus = G.driving >= 0 ? cars[G.driving] : { x: G.px, z: G.pz };
  const fy = groundH(focus.x, focus.z) + 3.2;
  const cam = [
    focus.x + Math.sin(G.camYaw) * Math.cos(G.camPitch) * G.camDist,
    fy + Math.sin(G.camPitch) * G.camDist,
    focus.z + Math.cos(G.camYaw) * Math.cos(G.camPitch) * G.camDist,
  ];
  cam[1] = Math.max(cam[1], groundH(cam[0], cam[2]) + 2.4);
  const mvp = mul(persp(1.02, W / H, 0.1, 620), look(cam, [focus.x, fy, focus.z], [0, 1, 0]));
  lastMVP = mvp;
  drawBuf(staticBuf, mvp, cam, env);
  // dynamic: water, shards, NPCs, cars, player, rain streaks as thin boxes
  const D = new Builder();
  const wob = Math.sin(G.t * 1.4) * 0.14;
  D.mat = MAT.WATER;
  D.box(-196, -0.55 + wob, 0, 92, 0.35, 470, [0.1, 0.42, 0.62]);
  D.box(-18, groundH(-18, -92) + 0.25 + wob * 0.5, -92, 54, 0.3, 40, [0.16, 0.5, 0.66]);
  drawWaterfall(D, groundH, G.t);
  drawPuddles(D, groundH, G.wetness);
  drawTraffic(D, G.t);
  drawWildlife(D, wildlife, groundH, G.t);
  drawSliceDynamic(D, groundH, G.t, exploration, env.nightF);
  D.mat = MAT.EMISSIVE;
  for (const s of SHARDS) if (!s.got) {
    const y = groundH(s.x, s.z) + 2.4 + Math.sin(G.t * 2.4 + s.x) * 0.5;
    D.cone(s.x, y, s.z, 0.85, 2.3, [1, 0.72, 0.22], 6);
    D.cone(s.x, y + 2.3, s.z, 0.85, -1.6, [0.95, 0.5, 0.16], 6);
  }
  D.mat = MAT.EMISSIVE;
  // golden route beacon at mission target
  if (G.mission < MISSIONS.length) {
    const [, mx, mz] = MISSIONS[G.mission];
    D.cyl(mx, groundH(mx, mz), mz, 1.5, 34, [1, 0.78, 0.25], 10);
    D.cone(mx, groundH(mx, mz) + 15 + Math.sin(G.t * 3) * 1.2, mz, 2.2, -4, [1, 0.62, 0.16], 8);
  }
  for (const n of npcs) person(D, n.x, groundH(n.x, n.z), n.z, n.yaw, n.skin, n.shirt, [0.24, 0.26, 0.34], n.phase, false, 1, n.style);
  for (const c of cars) car(D, c.x, groundH(c.x, c.z) + 0.12, c.z, c.yaw, c.col, c.kind);
  if (G.driving >= 0 && cars[G.driving].kind === 3) {
    const c = cars[G.driving];
    person(D, c.x, groundH(c.x, c.z) + 0.55, c.z, c.yaw,
      [0.92, 0.7, 0.54], [0.04, 0.68, 0.62], [0.16, 0.2, 0.42], 0, false, 0.82);
  }
  if (G.driving < 0)
    person(D, G.px, groundH(G.px, G.pz) + G.jumpY, G.pz, G.pyaw,
      [0.92, 0.7, 0.54], [0.04, 0.68, 0.62], [0.16, 0.2, 0.42], G.phase,
      !!(keys.ShiftLeft || keys.ShiftRight), G.crouch ? 0.7 : 1, 99);
  // blade swing arc, visible for a beat after pressing F
  if (G.swingT > 0 && G.driving < 0) {
    const gy = groundH(G.px, G.pz);
    for (let i = 0; i < 5; i++) {
      const a = G.pyaw - 1.1 + i * 0.55;
      D.mat = MAT.METAL;
      D.box(G.px + Math.sin(a) * 3.1, gy + 1.7, G.pz + Math.cos(a) * 3.1,
        0.14, 1.7, 0.5, [0.85, 0.95, 1], a);
    }
  }
  if (G.boltT > 0 && G.driving < 0) {   // shard-bolt tracer
    const gy = groundH(G.px, G.pz) + 1.9, ty = groundH(G.boltX, G.boltZ) + 1.6;
    for (let i = 1; i <= 7; i++) {
      const t = i / 7;
      D.mat = MAT.EMISSIVE;
      D.box(lerp(G.px, G.boltX, t), lerp(gy, ty, t), lerp(G.pz, G.boltZ, t),
        0.34, 0.34, 0.34, [0.45, 0.95, 1]);
    }
  }
  // enemies: hounds are quadrupeds, sentinels/warden towering figures
  for (const e of enemies) {
    if (e.dead) continue;
    const gy = groundH(e.x, e.z);
    const coat = e.flash > 0 ? [1, 0.45, 0.4] : e.coat;
    const cs = Math.cos(e.yaw), sn = Math.sin(e.yaw);
    const at = (dx, dy, dz) => [e.x + dx * cs + dz * sn, gy + dy, e.z - dx * sn + dz * cs];
    if (e.kind === 'hound') {
      const s = e.scale;
      let p = at(0, 1.05 * s, 0); D.box(p[0], p[1], p[2], 0.95 * s, 0.95 * s, 2.2 * s, coat, e.yaw);
      p = at(0, 1.5 * s, 1.45 * s); D.box(p[0], p[1], p[2], 0.8 * s, 0.75 * s, 0.95 * s, coat, e.yaw);
      p = at(0, 1.32 * s, 2.1 * s); D.box(p[0], p[1], p[2], 0.45 * s, 0.4 * s, 0.6 * s, [0.08, 0.07, 0.1], e.yaw);
      for (const sx of [-1, 1]) {
        p = at(sx * 0.26 * s, 2.05 * s, 1.3 * s);
        D.cone(p[0], p[1], p[2], 0.17 * s, 0.55 * s, coat, 5);
        p = at(sx * 0.2 * s, 1.62 * s, 1.95 * s);
        D.box(p[0], p[1], p[2], 0.13 * s, 0.13 * s, 0.06, [1, 0.35, 0.2], e.yaw); // ember eyes
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const stride = Math.sin(e.phase + (sx * sz > 0 ? 0 : Math.PI)) * 0.4 * s;
        p = at(sx * 0.34 * s, 0.42 * s, sz * 0.78 * s + stride);
        D.box(p[0], p[1], p[2], 0.26 * s, 0.85 * s, 0.3 * s, coat, e.yaw);
      }
      p = at(0, 1.45 * s, -1.45 * s);
      D.box(p[0], p[1], p[2], 0.2 * s, 0.2 * s, 1.1 * s, coat, e.yaw + 0.5); // raised tail
    } else {
      const s = e.scale;
      person(D, e.x, gy, e.z, e.yaw, coat, coat, [0.12, 0.12, 0.16], e.phase, true);
      let p = at(0, 3.35 * s, 0);
      D.cone(p[0], p[1], p[2], 0.42 * s, 0.9 * s, e.kind === 'warden' ? [1, 0.72, 0.22] : [0.75, 0.78, 0.82], 6);
      for (const sx of [-1, 1]) {
        p = at(sx * 0.17, 2.52, 0.32);
        D.box(p[0], p[1], p[2], 0.11, 0.11, 0.05, [1, 0.3, 0.18], e.yaw);
      }
      p = at(0.85, 1.6, 0.4); // great blade
      D.box(p[0], p[1], p[2], 0.1, 2.4 * s, 0.34, [0.82, 0.88, 0.95], e.yaw);
    }
  }
  // checkpoint race gates: twin pylons + banner, next gate glows gold
  RACE_GATES.forEach(([name, gx, gz], i) => {
    const gy = groundH(gx, gz);
    const isNext = race.active && race.gate === i;
    const col = isNext ? [1, 0.76, 0.24] : race.active && i < race.gate ? [0.35, 0.85, 0.45] : [0.45, 0.62, 0.85];
    D.mat = isNext ? MAT.EMISSIVE : MAT.METAL;
    for (const sx of [-1, 1]) D.box(gx + sx * 5.5, gy + 4.2, gz, 0.7, 8.4, 0.7, col);
    D.box(gx, gy + 8.6, gz, 11.7, 0.8, 0.7, col);
    if (isNext) D.cone(gx, gy + 11.5 + Math.sin(G.t * 3.4) * 0.8, gz, 1.7, -3.2, [1, 0.62, 0.16], 8);
    void name;
  });
  D.mat = MAT.GENERIC;
  for (let i = 0; i < QUALITY[G.quality].clouds; i++) { // drifting clouds
    const cx = ((i * 83.7 + G.t * 1.6) % 520) - 260, cz = ((i * 61.3) % 440) - 220;
    D.box(cx, 74 + (i % 5) * 5, cz, 26 + (i % 4) * 8, 2.6, 11, [0.96, 0.97, 1]);
    D.box(cx + 9, 76 + (i % 5) * 5, cz + 3, 16, 2.2, 9, [0.9, 0.93, 0.98]);
  }
  if (G.weather === 2 || G.weather === 3) {
    const drops = Math.round(QUALITY[G.quality].rain * (G.weather === 3 ? 1.6 : 1));
    for (let i = 0; i < drops; i++) {
      const x = focus.x + ((i * 37.7 + G.t * (18 + G.wind * 22)) % 70) - 35;
      const z = focus.z + ((i * 53.3) % 70) - 35;
      const y = fy + 16 - ((i * 29.1 + G.t * 34) % 30);
      D.box(x, y, z, 0.045, 1.5, 0.045, [0.75, 0.85, 0.95]);
    }
  }
  if (G.weather === 5) {   // wind-blown leaves and dust streaks
    const gusts = [24, 44, 70, 100][G.quality];
    for (let i = 0; i < gusts; i++) {
      const x = focus.x + ((i * 41.3 + G.t * 30) % 84) - 42;
      const z = focus.z + ((i * 59.7) % 84) - 42;
      const y = groundH(x, z) + 0.6 + ((i * 17.9 + G.t * 3) % 5);
      D.mat = MAT.FOLIAGE;
      D.box(x, y, z, 0.42, 0.08, 0.3, [0.55, 0.72, 0.3], i);
    }
    D.mat = MAT.GENERIC;
  }
  uploadDyn(D);
  drawBuf(dynBuf, mvp, cam, env, 0.06);
  if (QUALITY[G.quality].shadows) {   // soft blob shadows offset away from the sun
    const SB = new Builder();
    const ox = -env.sunDir[0] * 1.6, oz = -env.sunDir[2] * 1.6;
    const blob = (x, z, r) => {
      SB.cyl(x + ox, groundH(x, z) + 0.14, z + oz, r, 0.06, [0.05, 0.08, 0.06], 12);
      SB.cyl(x + ox * 2.1, groundH(x, z) + 0.13, z + oz * 2.1, r * 0.72, 0.06,
        [0.05, 0.08, 0.06], 12);   // elongated penumbra away from the sun
    };
    if (G.driving < 0) blob(G.px, G.pz, 1.15);
    for (const n of npcs) blob(n.x, n.z, 1.05);
    for (const c of cars) blob(c.x, c.z, c.kind === 3 ? 1.7 : 3.1);
    for (const e of enemies) if (!e.dead) blob(e.x, e.z, e.kind === 'hound' ? 1.9 : 1.5);
    for (const d of wildlife.deer) blob(d.x, d.z, 1.6);
    uploadTo(shadowBuf, SB);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    drawBuf(shadowBuf, mvp, cam, env, 0, 0.34 * (1 - env.nightF * 0.6));
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  drawHUD(env);
}

// ---------- HUD / menus / map ----------
function panel(x, y, w, h, fill = 'rgba(8,18,30,0.72)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,92,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(s, x, y, size = 16, col = '#fff', align = 'left', weight = 600) {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align; ctx.fillStyle = col;
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 4;
  ctx.fillText(s, x, y); ctx.shadowBlur = 0;
}
function bar(x, y, w, frac, col, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x, y, w, 13);
  ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, (w - 2) * clamp(frac, 0, 1), 11);
  text(label, x + 6, y + 11, 10, '#fff');
}
function worldToMap(x, z, mx, my, ms) {
  return [mx + (x + 230) / 460 * ms, my + (z + 230) / 460 * ms];
}
function drawMap(mx, my, ms, full) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, ms, ms, full ? 16 : 12); ctx.clip();
  const grad = ctx.createLinearGradient(mx, my, mx + ms, my + ms);
  grad.addColorStop(0, '#274d33'); grad.addColorStop(0.55, '#3d6b3a'); grad.addColorStop(1, '#5b6b52');
  ctx.fillStyle = grad; ctx.fillRect(mx, my, ms, ms);
  ctx.fillStyle = '#1d5f86'; ctx.fillRect(mx, my, ms * 0.17, ms);              // sea
  ctx.fillStyle = '#c98d5a';
  let [ax, ay] = worldToMap(58, 18, mx, my, ms);
  ctx.fillRect(ax, ay, ms * 0.31, ms * 0.42);                                  // city
  ctx.fillStyle = '#7a6a8a';
  [ax, ay] = worldToMap(58, 128, mx, my, ms);
  ctx.fillRect(ax, ay, ms * 0.31, ms * 0.17);                                  // port
  ctx.strokeStyle = '#e8d9a0'; ctx.lineWidth = full ? 3 : 2;
  ctx.beginPath();
  const route = [[118, 92], [8, 30], [-60, 105], [-88, -38], [-168, 58], [118, 168], [-108, -168]];
  route.forEach(([x, z], i) => { const [px, py] = worldToMap(x, z, mx, my, ms); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
  ctx.stroke();
  for (const [name, x, z] of LANDMARKS) {
    const [px, py] = worldToMap(x, z, mx, my, ms);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(px, py, full ? 5 : 3, 0, 7); ctx.fill();
    if (full) text(name, px + 8, py + 4, 13, '#fff');
  }
  if (full) {
    for (const [name, x, z, col] of REGIONS) {
      const [px, py] = worldToMap(x, z, mx, my, ms);
      text(name.toUpperCase(), px, py + 26, 11, col, 'center', 900);
    }
    for (const r of exploration.relics) {
      const [px, py] = worldToMap(r.x, r.z, mx, my, ms);
      text(r.got ? '✓' : '✦', px + 15, py - 9, 13, r.got ? '#9fe8b1' : '#5eead4', 'center', 900);
    }
    for (const v of exploration.viewpoints) {
      const [px, py] = worldToMap(v.x, v.z, mx, my, ms);
      text(v.seen ? '✓' : '◎', px - 15, py - 9, 13, v.seen ? '#9fe8b1' : '#7dd3fc', 'center', 900);
    }
  }
  if (G.mission < MISSIONS.length) {
    const [px, py] = worldToMap(MISSIONS[G.mission][1], MISSIONS[G.mission][2], mx, my, ms);
    ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, full ? 13 : 8, 0, 7); ctx.stroke();
    text('◆', px, py + 5, full ? 18 : 12, '#ff9f1c', 'center', 900);
  }
  const [px, py] = worldToMap(G.px, G.pz, mx, my, ms);
  ctx.save(); ctx.translate(px, py); ctx.rotate(-G.pyaw + Math.PI);
  ctx.fillStyle = '#fff'; ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(mx, my, ms, ms, full ? 16 : 12); ctx.stroke();
}
function drawHUD(env) {
  ctx.clearRect(0, 0, W, H);
  if (QUALITY[G.quality].vignette && G.mode === 'play') {   // cinematic vignette grade
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(6,10,22,' + (0.16 + env.nightF * 0.14) + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
  if (G.mode === 'menu') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(4,10,20,0.12)'); g.addColorStop(1, 'rgba(4,10,20,0.72)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    text('ECLIPSE', W / 2, H * 0.3, 92, '#ffd166', 'center', 900);
    text('L O S T   F R O N T I E R', W / 2, H * 0.3 + 52, 30, '#fff', 'center', 800);
    text('A 3D open world: city · forest · mountains · village · beach · ironport', W / 2, H * 0.3 + 92, 18, '#dceeff', 'center');
    panel(W / 2 - 260, H * 0.58, 520, 172);
    text('ENTER — New Game', W / 2, H * 0.58 + 48, 24, '#fff', 'center', 800);
    text('C — Continue saved journey', W / 2, H * 0.58 + 88, 19, '#dceeff', 'center');
    text('WASD move · E talk/drive · F blade · B shard-bolt · Q potion · T race · M map', W / 2, H * 0.58 + 124, 15, '#bcd6ea', 'center');
    text('8 missions · 12 shards · 10 relics · 8 viewpoints · 10 regions · the Eclipse Warden', W / 2, H * 0.58 + 146, 14, '#ffd166', 'center', 800);
    return;
  }
  if (G.hurtT > 0) {
    ctx.fillStyle = 'rgba(214,40,57,' + (G.hurtT * 0.55) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  // world nameplates: landmarks, people, threats, objectives
  if (lastMVP && !G.showMap) {
    const items = [];
    for (const [name, x, z] of LANDMARKS)
      items.push({ x, y: groundH(x, z) + 17, z, label: '⌖ ' + name, maxDist: 270, scale: 1.02 });
    for (const n of npcs)
      items.push({ x: n.x, y: groundH(n.x, n.z) + 4.4, z: n.z, label: n.name, maxDist: 78,
        accent: 'rgba(126,231,196,0.9)' });
    for (const e of enemies) {
      if (e.dead) continue;
      items.push({ x: e.x, y: groundH(e.x, e.z) + (e.kind === 'hound' ? 3.6 : 5.2) * e.scale, z: e.z,
        label: '⚔ ' + e.name + ' ' + Math.ceil(e.hp) + '/' + e.maxHp, maxDist: 95,
        accent: 'rgba(255,89,100,0.95)', hp: e.hp / e.maxHp });
    }
    if (G.mission < MISSIONS.length) {
      const [, mx, mz] = MISSIONS[G.mission];
      const d = Math.round(Math.hypot(mx - G.px, mz - G.pz));
      items.push({ x: mx, y: groundH(mx, mz) + 20, z: mz, label: '◆ Mission ' + d + ' m',
        maxDist: 420, accent: 'rgba(255,159,28,0.95)', scale: 1.08 });
    }
    if (!race.active) {
      let bg = null, bd = 130;
      for (const g of RACE_GATES) {
        const d = Math.hypot(g[1] - G.px, g[2] - G.pz);
        if (d < bd) { bd = d; bg = g; }
      }
      if (bg) items.push({ x: bg[1], y: groundH(bg[1], bg[2]) + 12, z: bg[2],
        label: '⚑ ' + bg[0] + ' · T race', maxDist: 130, accent: 'rgba(126,200,255,0.9)' });
    }
    if (race.active) {
      const [gname, gx, gz] = RACE_GATES[race.gate];
      items.push({ x: gx, y: groundH(gx, gz) + 13, z: gz,
        label: '⚑ ' + gname + ' ' + Math.round(Math.hypot(gx - G.px, gz - G.pz)) + ' m',
        maxDist: 420, accent: 'rgba(255,209,102,0.95)' });
    }
    for (const r of exploration.relics) {
      if (r.got) continue;
      items.push({ x: r.x, y: groundH(r.x, r.z) + 5.4, z: r.z,
        label: '✦ Relic · ' + r.name, maxDist: 85, accent: 'rgba(94,234,212,0.95)' });
    }
    for (const v of exploration.viewpoints) {
      if (v.seen) continue;
      items.push({ x: v.x, y: groundH(v.x, v.z) + 8.6, z: v.z,
        label: '◎ Viewpoint · ' + v.name, maxDist: 110, accent: 'rgba(125,211,252,0.95)' });
    }
    drawLabels(ctx, lastMVP, W, H, { x: G.px, z: G.pz }, items, QUALITY[G.quality].labels);
  }
  // top-left vitals
  panel(16, 16, 272, 150);
  text('ECLIPSE · Frontier', 30, 42, 17, '#ffd166', 'left', 900);
  text('Lv ' + G.level, 258, 42, 17, '#7ee7c4', 'right', 900);
  bar(30, 52, 214, G.hp / 100, '#e63946', 'HEALTH ' + Math.round(G.hp));
  bar(30, 70, 214, G.stamina / 100, '#2ec4b6', 'STAMINA');
  bar(30, 88, 214, G.xp / xpForLevel(G.level), '#b388ff', 'XP ' + G.xp + '/' + xpForLevel(G.level));
  text('◆ ' + G.shards + '/12 shards   ◎ ' + G.gold + ' gold', 30, 120, 14, '#ffe9b8');
  text('⚔ ' + G.kills + ' victories   ' + G.potions + ' potions (Q)', 30, 138, 13, '#cfe6f5');
  text('✦ ' + exploration.relics.filter(r => r.got).length + '/10 relics   ◎ ' +
    exploration.viewpoints.filter(v => v.seen).length + '/8 viewpoints', 30, 156, 13, '#5eead4');
  // compass
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const heading = ((Math.atan2(Math.sin(G.pyaw), Math.cos(G.pyaw)) * 180 / Math.PI) + 360) % 360;
  panel(W / 2 - 190, 14, 380, 38);
  for (let i = -3; i <= 3; i++) {
    const idx = ((Math.round(heading / 45) + i) % 8 + 8) % 8;
    text(dirs[idx], W / 2 + i * 52, 40, i === 0 ? 19 : 14, i === 0 ? '#ffd166' : '#cfe6f5', 'center', 900);
  }
  // mission tracker, quantified so the whole loop reads at a glance
  panel(16, H - 132, 452, 114);
  if (G.mission < MISSIONS.length) {
    const [title, mx, mz] = MISSIONS[G.mission];
    const d = Math.round(Math.hypot(mx - G.px, mz - G.pz));
    text('MISSION ' + (G.mission + 1) + '/' + MISSIONS.length + '   ·   10 regions · 10 relics · 8 viewpoints',
      30, H - 102, 13, '#ffd166', 'left', 900);
    text(title, 30, H - 76, 17, '#fff', 'left', 800);
    text('◆ ' + d + ' m — golden beacon   ⚔ F blade ' + bladePower(G.level) + ' dmg   T checkpoint run',
      30, H - 50, 14, '#ffe9b8');
    text('Shards ' + G.shards + '/12 · Victories ' + G.kills + ' · Warden ' +
      (G.wardenDown ? 'fallen ✓' : 'at the observatory'), 30, H - 28, 13, '#bcd6ea');
  } else {
    text('ECLIPSE COMPLETE', 30, H - 96, 20, '#ffd166', 'left', 900);
    text('Free-roam: shards ' + G.shards + '/12 · victories ' + G.kills +
      ' · race best ' + (race.best ? formatClock(race.best) : '—'), 30, H - 66, 15, '#fff');
    text('T checkpoint run · F blade · M map · R return to plaza', 30, H - 40, 14, '#ffe9b8');
  }
  // checkpoint race clock + boss bar
  if (race.active) {
    panel(W / 2 - 190, 60, 380, 44, 'rgba(30,24,8,0.85)');
    text('CHECKPOINT RUN  gate ' + (race.gate + 1) + '/5   ⏱ ' + formatClock(race.time) +
      (race.best ? '   best ' + formatClock(race.best) : ''),
      W / 2, 88, 16, '#ffd166', 'center', 900);
  }
  const warden = enemies[enemies.length - 1];
  if (!warden.dead && Math.hypot(warden.x - G.px, warden.z - G.pz) < 85) {
    panel(W / 2 - 280, H - 176, 560, 54, 'rgba(28,8,16,0.88)');
    text('⚔ ECLIPSE WARDEN — guardian of the observatory', W / 2, H - 148, 16, '#ff8fa3', 'center', 900);
    bar(W / 2 - 260, H - 140, 520, warden.hp / warden.maxHp, '#e63946',
      Math.ceil(warden.hp) + ' / ' + warden.maxHp + ' HP');
  }
  // minimap + clock/weather
  drawMap(W - 196, 16, 180, false);
  const hh = Math.floor(G.dayT * 24), mm = Math.floor((G.dayT * 24 - hh) * 60);
  panel(W - 196, 204, 180, 40);
  text(String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + '  ' +
    ['☀ Clear', '☁ Cloudy', '🌦 Light rain', '🌧 Heavy rain', '🌫 Fog', '💨 Wind'][G.weather], W - 106, 230, 14, '#fff', 'center', 800);
  // interaction prompt
  let prompt = '';
  const threat = nearestThreat(enemies, { x: G.px, z: G.pz }, 34);
  if (G.driving >= 0) prompt = 'E — exit vehicle    Space — brake    ' + Math.abs(Math.round(cars[G.driving].speed * 3.6)) + ' km/h';
  else if (threat) prompt = '⚔ F — strike ' + threat.enemy.name + ' (' + Math.round(threat.dist) + ' m)    Q — potion';
  else if (cars.some(c => !c.ai && dist2(G.px, G.pz, c.x, c.z) < 42)) prompt = 'E — enter vehicle    T — checkpoint run';
  else if (nearestNPC()) prompt = 'E — talk to ' + nearestNPC().name + '    F — blade    T — checkpoint run';
  if (prompt) {
    panel(W / 2 - 230, H - 196, 460, 42);
    text(prompt, W / 2, H - 169, 16, '#fff', 'center', 800);
  }
  if (G.msgT > 0 && G.msg) {
    panel(W / 2 - 360, 64, 720, 46, 'rgba(20,26,18,0.8)');
    text(G.msg, W / 2, 93, 16, '#fff7dd', 'center', 700);
  }
  if (G.showMap) {
    ctx.fillStyle = 'rgba(4,10,18,0.66)'; ctx.fillRect(0, 0, W, H);
    const ms = Math.min(W, H) - 90;
    drawMap((W - ms) / 2, 45, ms, true);
    text('LOST FRONTIER — golden route, landmarks and active mission (M to close)',
      W / 2, 34, 18, '#ffd166', 'center', 900);
  }
  if (G.showJournal) {
    panel(W / 2 - 300, 90, 600, 430, 'rgba(10,20,34,0.92)');
    text('QUEST JOURNAL', W / 2, 132, 26, '#ffd166', 'center', 900);
    MISSIONS.forEach(([title], i) => {
      const st = i < G.mission ? '✓' : i === G.mission ? '◆' : '·';
      text(st + '  ' + title, W / 2 - 262, 178 + i * 38, 17,
        i < G.mission ? '#9fe8b1' : i === G.mission ? '#fff' : '#9fb8cc');
    });
    text('INVENTORY — ◆ ' + G.shards + ' shards · ✦ ' +
      exploration.relics.filter(r => r.got).length + '/10 relics · ◎ ' +
      exploration.viewpoints.filter(v => v.seen).length + '/8 viewpoints · ' + G.gold + ' gold',
      W / 2, 448, 16, '#ffe9b8', 'center', 800);
    text('⚔ Victories ' + G.kills + ' · Level ' + G.level + ' · Race best ' + (race.best ? formatClock(race.best) : 'not run yet') + ' (T to start)', W / 2, 476, 15, '#7ee7c4', 'center', 800);
    text('J / I to close', W / 2, 502, 14, '#bcd6ea', 'center');
  }
  if (G.paused) {
    ctx.fillStyle = 'rgba(4,10,18,0.62)'; ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 270, H / 2 - 170, 540, 340, 'rgba(10,20,34,0.94)');
    text('PAUSED', W / 2, H / 2 - 112, 36, '#ffd166', 'center', 900);
    const rows = [
      'P / Esc — resume', 'G — graphics quality: ' + QUALITY[G.quality].name + ' (resolution · particles · labels · shadows · view distance)',
      'N — sound: ' + (G.muted ? 'muted' : 'on') + ' · V master ' + Math.round(G.volume * 100) + '%',
      'X — music ' + Math.round(G.volMusic * 100) + '% · Z — effects ' + Math.round(G.volSfx * 100) + '%',
      'S — save progress · M — world map · J — journal + inventory',
      'WASD move · Shift sprint · C crouch · Space jump/brake',
      'E talk/drive · F blade · B bolt · Q potion · T checkpoint run',
    ];
    rows.forEach((r, i) => text(r, W / 2, H / 2 - 58 + i * 36, 17, '#eaf6ff', 'center'));
  }
  void env;
}
addEventListener('keydown', e => {
  if (e.code === 'KeyR' && G.mode === 'play') {
    G.px = 104; G.pz = 78; G.driving = -1; G.hp = 100; say('Back at Solace City plaza.');
  }
});
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1); last = now;
  update(dt); render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
