// Solace City dressing: market stalls, festival banners, planter trees,
// flower beds, neon signs and plaza tiles. This module exists so the
// first frame reads as a lived-in, colourful open world in under two
// seconds instead of grey slabs on an empty plane. Pure static geometry
// through the shared Builder; colliders are registered for solid props.

const JEWEL = [
  [0.92, 0.3, 0.28], [0.08, 0.68, 0.66], [0.98, 0.72, 0.16], [0.55, 0.32, 0.82],
  [0.16, 0.5, 0.95], [0.95, 0.48, 0.14], [0.2, 0.78, 0.38], [0.94, 0.36, 0.62],
];
const WOOD = [0.45, 0.3, 0.18];
const MAT = { WOOD: 3, CLOTH: 10, FOLIAGE: 13, EMISSIVE: 14, METAL: 5, CONCRETE: 2 };
const CREAM = [0.98, 0.92, 0.78];

function stall(S, solid, groundH, x, z, yaw, i) {
  const y = groundH(x, z);
  const awn = JEWEL[i % JEWEL.length];
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const at = (dx, dy, dz) => [x + dx * cs + dz * sn, y + dy, z - dx * sn + dz * cs];
  let p = at(0, 1.05, 0);
  S.mat = MAT.WOOD;
  S.box(p[0], p[1], p[2], 5.6, 2.1, 2.6, WOOD, yaw);                    // counter
  p = at(0, 2.25, 0.2);
  S.box(p[0], p[1], p[2], 5.9, 0.28, 3.0, CREAM, yaw);                  // counter top
  for (const sx of [-2.6, 2.6]) for (const sz of [-1.4, 1.4]) {
    p = at(sx, 2.2, sz);
    S.cyl(p[0], y, p[2], 0.13, 4.4, [0.3, 0.22, 0.16], 6);              // posts
  }
  p = at(0, 4.55, 0);
  S.mat = MAT.CLOTH;
  S.roof(p[0], p[1], p[2], 6.6, 1.5, 4.2, awn, yaw);                    // awning
  for (let sIdx = -2; sIdx <= 2; sIdx++) {                              // awning stripes
    p = at(sIdx * 1.25, 5.05, 1.15);
    S.box(p[0], p[1], p[2], 0.62, 0.16, 2.5, sIdx % 2 ? CREAM : awn, yaw);
  }
  for (let c = 0; c < 5; c++) {                                         // produce piles
    p = at(-2 + c, 2.75, 0.55);
    S.cone(p[0], p[1], p[2], 0.52, 0.8, JEWEL[(i + c * 3) % JEWEL.length], 7);
  }
  p = at(-3.4, 0.8, 1.2);
  S.box(p[0], p[1], p[2], 1.5, 1.6, 1.5, [0.62, 0.44, 0.26], yaw + 0.4); // crate
  p = at(3.4, 0, 1.1);
  S.cyl(p[0], y, p[2], 0.62, 1.7, JEWEL[(i + 5) % JEWEL.length], 9);    // barrel
  solid(x, z, 3.4);
}

function planterTree(S, solid, groundH, x, z, i) {
  const y = groundH(x, z);
  S.mat = MAT.CONCRETE;
  S.cyl(x, y, z, 1.7, 1.0, [0.78, 0.4, 0.24], 10);                      // terracotta planter
  S.cyl(x, y + 0.9, z, 0.3, 2.8, [0.4, 0.27, 0.17], 6);                 // trunk
  const canopy = [[0.1, 0.58, 0.3], [0.16, 0.66, 0.36], [0.9, 0.6, 0.7],
                  [0.12, 0.52, 0.34], [0.92, 0.58, 0.2]][i % 5];
  S.mat = MAT.FOLIAGE;
  S.cone(x, y + 3.4, z, 2.3, 3.4, canopy, 9);
  S.cone(x + 1.1, y + 4.6, z + 0.5, 1.9, 2.8, canopy, 8);
  S.cone(x - 1.0, y + 5.2, z - 0.4, 1.4, 2.4,
    [canopy[0] * 1.15, canopy[1] * 1.1, canopy[2] * 1.05], 8);
  for (let f = 0; f < 7; f++) {                                         // flowers in planter
    const a = f / 7 * 6.283;
    S.cone(x + Math.cos(a) * 1.25, y + 1.0, z + Math.sin(a) * 1.25,
      0.3, 0.55, JEWEL[(i + f) % JEWEL.length], 5);
  }
  solid(x, z, 1.9);
}

function bannerPole(S, groundH, x, z, i) {
  const y = groundH(x, z);
  S.mat = MAT.METAL;
  S.cyl(x, y, z, 0.14, 8.2, [0.16, 0.3, 0.36], 6);
  S.cone(x, y + 8.2, z, 0.45, 1.1, [1, 0.76, 0.22], 7);                 // gold finial
  S.mat = MAT.CLOTH;
  S.box(x + 0.8, y + 6.3, z, 1.35, 3.0, 0.14, JEWEL[i % JEWEL.length]);
  S.box(x + 0.8, y + 6.3, z + 0.09, 0.7, 1.2, 0.06, [1, 0.82, 0.3]);  // eclipse emblem
}

function flowerBed(S, groundH, x, z, yaw, i) {
  const y = groundH(x, z);
  S.box(x, y + 0.42, z, 7.5, 0.85, 2.2, [0.36, 0.24, 0.16], yaw);
  S.box(x, y + 0.9, z, 7.2, 0.22, 1.9, [0.16, 0.55, 0.26], yaw);
  for (let f = 0; f < 14; f++) {
    const dx = -3.2 + (f % 7) * 1.05, dz = f < 7 ? -0.5 : 0.5;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    S.cone(x + dx * cs + dz * sn, y + 1.0, z - dx * sn + dz * cs,
      0.34, 0.7, JEWEL[(i + f * 2) % JEWEL.length], 5);
  }
}

export function buildDressing(S, groundH, solid) {
  let n = 0;
  // Plaza tile apron around the eclipse monument: warm checker + teal ring.
  for (let gx = -5; gx <= 5; gx++) for (let gz = -5; gz <= 5; gz++) {
    const x = 118 + gx * 4.4, z = 92 + gz * 4.4;
    const d = Math.hypot(gx, gz);
    if (d > 5.4 || d < 1.8) continue;
    const col = d > 4.9 ? [0.72, 0.42, 0.3]
      : (gx + gz) % 2 ? [0.9, 0.78, 0.6] : [0.8, 0.58, 0.42];
    S.box(x, groundH(x, z) + 0.1, z, 4.3, 0.22, 4.3, col);
    n++;
  }
  // Market row flanking the grand avenue (z = 92), facing the street.
  let i = 0;
  for (let x = 80; x <= 160; x += 13.5, i++) {
    if (Math.abs(x - 118) < 12 || Math.abs(x - 140) < 8) continue;
    stall(S, solid, groundH, x, 82.5, 0, i);
    stall(S, solid, groundH, x + 6.5, 101.5, Math.PI, i + 3);
    n += 2;
  }
  // Second market cluster by the cross avenue + village fair stalls.
  stall(S, solid, groundH, 84, 60, Math.PI / 2, 1);
  stall(S, solid, groundH, 84, 74, Math.PI / 2, 4);
  stall(S, solid, groundH, 152, 62, -Math.PI / 2, 6);
  stall(S, solid, groundH, -48, 92, 0.5, 2);
  stall(S, solid, groundH, -72, 96, -0.4, 5);
  stall(S, solid, groundH, -58, 122, Math.PI, 7);
  n += 6;
  // Festival banners + planter trees + flower beds along the avenue.
  for (let x = 76; x <= 164; x += 11, i++) {
    if (Math.abs(x - 118) > 9) {
      bannerPole(S, groundH, x, 86.8, i);
      bannerPole(S, groundH, x + 5.5, 97.2, i + 4);
      n += 2;
    }
    if (Math.abs(x - 140) > 7) {
      planterTree(S, solid, groundH, x + 3, 80.5, i);
      planterTree(S, solid, groundH, x + 8, 103.5, i + 2);
      n += 2;
    }
  }
  flowerBed(S, groundH, 100, 86.5, 0, 1);
  flowerBed(S, groundH, 136, 97.5, 0, 3);
  flowerBed(S, groundH, 96, 97.5, 0, 5);
  flowerBed(S, groundH, 148, 86.5, 0, 7);
  n += 4;
  // Neon sign slabs on the avenue frontage: vertical jewel billboards.
  const signs = [[92, 79, 11], [106, 105, 13], [130, 79, 15], [152, 105, 12],
                 [98, 105, 10], [146, 79, 13], [162, 87, 14]];
  signs.forEach(([x, z, h], k) => {
    S.mat = MAT.EMISSIVE;
    S.box(x, h / 2 + 2, z, 1.5, h, 0.45, JEWEL[k % JEWEL.length]);
    S.box(x, h / 2 + 2, z + (z < 92 ? 0.28 : -0.28), 0.7, h * 0.7, 0.16, CREAM);
    n++;
  });
  // Beach umbrellas + towels near Sunset Beach so the shore reads festive.
  for (let b = 0; b < 8; b++) {
    const x = -138 + (b % 4) * 5, z = 112 + Math.floor(b / 4) * 16 + (b % 2) * 4;
    const y = groundH(x, z);
    if (y < -0.3) continue;
    S.cyl(x, y, z, 0.12, 3.4, CREAM, 5);
    S.mat = MAT.CLOTH;
    S.cone(x, y + 3.2, z, 2.6, 1.2, JEWEL[b % JEWEL.length], 9);
    S.box(x + 2.2, y + 0.16, z + 0.6, 3.4, 0.14, 1.7, JEWEL[(b + 3) % JEWEL.length], 0.5);
    n++;
  }
  // Benches + crates scattered through the plaza and village green.
  for (const [x, z, yaw] of [[106, 86, 0], [130, 98, Math.PI], [108, 99, Math.PI],
                             [129, 85, 0], [-52, 106, 0.7], [-68, 112, -0.6]]) {
    const y = groundH(x, z);
    S.mat = MAT.WOOD;
    S.box(x, y + 0.75, z, 3.6, 0.3, 1.1, WOOD, yaw);
    S.box(x, y + 1.45, z - 0.5, 3.6, 0.9, 0.22, WOOD, yaw);
    n++;
  }
  return n;
}
