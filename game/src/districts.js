// ECLIPSE: Lost Frontier — districts & living details module.
// Industrial expansion, mountain tunnel, traffic lights, fuel station,
// parking deck, crosswalks, Verdant Falls waterfall, wildlife (deer and
// birds) and rain puddles. Static geometry goes through the shared
// Builder with material ids the fragment shader turns into procedural
// asphalt / concrete / wood / stone / metal / glass / cloth surfaces.
// Material ids: 0 generic, 1 asphalt, 2 concrete, 3 wood, 4 stone,
// 5 metal, 6 glass, 7 soil, 8 grass, 9 water, 10 cloth, 11 car paint,
// 12 sand, 13 foliage, 14 emissive, 15 roof tile, 16 skin.
export const MAT = {
  GENERIC: 0, ASPHALT: 1, CONCRETE: 2, WOOD: 3, STONE: 4, METAL: 5,
  GLASS: 6, SOIL: 7, GRASS: 8, WATER: 9, CLOTH: 10, PAINT: 11,
  SAND: 12, FOLIAGE: 13, EMISSIVE: 14, ROOF: 15, SKIN: 16,
};

export const TRAFFIC_LIGHTS = [
  [86, 86, 0], [98, 101.5, 0.5], [134, 86, 0.5], [146, 98, 0],
  [134, 34, 0], [86, 139, 0.5], [172, 86, 0], [184, 98, 0.5],
];

const PUDDLES = [];
for (let i = 0; i < 9; i++) PUDDLES.push([78 + i * 13.5, 89.5 + (i % 3) * 2.6, 2.6 + (i % 4) * 0.7]);
for (let i = 0; i < 5; i++) PUDDLES.push([137.5 + (i % 2) * 5, 48 + i * 22, 2.4 + (i % 3) * 0.8]);
for (let i = 0; i < 4; i++) PUDDLES.push([84 + i * 26, 142.5 + (i % 2) * 4, 2.8]);

function crosswalk(S, x, z, yaw) {
  S.mat = MAT.CONCRETE;
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  for (let i = -3; i <= 3; i++) {
    const dx = i * 1.55;
    S.box(x + dx * cs, 0.62, z - dx * sn, 0.85, 0.06, 4.6, [0.94, 0.94, 0.9], yaw);
  }
}

function fuelStation(S, groundH, solid) {
  const x = 58, z = 110, y = groundH(x, z);
  S.mat = MAT.CONCRETE;
  S.box(x, y + 0.25, z, 26, 0.5, 20, [0.62, 0.6, 0.56]);              // forecourt slab
  S.box(x - 8, y + 3, z - 5, 11, 6, 8, [0.96, 0.9, 0.78]);            // shop
  S.mat = MAT.GLASS;
  S.box(x - 8, y + 2.2, z - 0.9, 9, 3.4, 0.25, [0.3, 0.72, 0.84]);    // shop glass
  S.mat = MAT.ROOF;
  S.roof(x - 8, y + 6, z - 5, 12.4, 2.2, 9.4, [0.82, 0.3, 0.2]);
  S.mat = MAT.METAL;
  for (const [px, pz] of [[-11, 4], [11, 4], [-11, -4], [11, -4]])
    S.cyl(x + px * 0.62, y, z + pz, 0.32, 7.6, [0.75, 0.78, 0.82], 8); // canopy posts
  S.box(x, y + 7.9, z, 17, 0.7, 11, [0.92, 0.94, 0.96]);              // canopy
  S.mat = MAT.EMISSIVE;
  S.box(x, y + 7.45, z + 5.6, 17, 0.55, 0.25, [1, 0.55, 0.18]);       // lit fascia
  S.box(x, y + 10.6, z + 8.5, 1.1, 5.4, 1.1, [0.3, 0.34, 0.4]);       // sign pole
  S.box(x, y + 13.6, z + 8.5, 5.6, 2.6, 0.5, [1, 0.72, 0.2]);         // sign board
  S.mat = MAT.METAL;
  for (const px of [-5.5, 0, 5.5]) {
    S.box(x + px, y + 1.5, z, 1.5, 3, 0.9, [0.88, 0.3, 0.24]);        // pumps
    S.box(x + px, y + 2.1, z + 0.5, 1.1, 1.1, 0.12, [0.85, 0.92, 0.96]);
    solid(x + px, z, 1.4);
  }
  solid(x - 8, z - 5, 6.4);
}

function parkingDeck(S, groundH, solid, rr) {
  const x = 199, z = 66, y = groundH(x, z);
  const cols = [[0.85, 0.3, 0.25], [0.25, 0.5, 0.9], [0.95, 0.8, 0.3], [0.4, 0.75, 0.45], [0.8, 0.8, 0.84]];
  for (let level = 0; level < 3; level++) {
    const ly = y + level * 4.6;
    S.mat = MAT.CONCRETE;
    S.box(x, ly + 0.3, z, 26, 0.6, 30, [0.58, 0.58, 0.6]);
    for (const [px, pz] of [[-12, -14], [12, -14], [-12, 14], [12, 14], [-12, 0], [12, 0]])
      S.box(x + px, ly + 2.3, z + pz, 1.1, 4.6, 1.1, [0.5, 0.52, 0.56]);
    S.box(x, ly + 1.15, z - 15, 26, 1.1, 0.5, [0.66, 0.66, 0.68]);    // rails
    S.box(x, ly + 1.15, z + 15, 26, 1.1, 0.5, [0.66, 0.66, 0.68]);
    for (let bay = 0; bay < 6; bay++) {
      const bx = x - 10 + bay * 4.1;
      S.mat = MAT.CONCRETE;
      S.box(bx, ly + 0.66, z - 10.5, 0.22, 0.08, 7, [0.95, 0.85, 0.4]); // bay lines
      if ((bay + level) % 2 === 0) {
        S.mat = MAT.PAINT;
        S.box(bx + 1.9, ly + 1.35, z - 10.5, 2.3, 1.1, 5, cols[(bay + level) % 5]);
        S.mat = MAT.GLASS;
        S.box(bx + 1.9, ly + 2.15, z - 10.8, 2, 0.75, 2.4, [0.16, 0.26, 0.36]);
      }
    }
  }
  S.mat = MAT.EMISSIVE;
  S.box(x - 13.2, y + 9.5, z, 0.4, 3.2, 9, [0.3, 0.85, 0.95]);        // deck sign
  solid(x, z, 15);
  void rr;
}

function industrial(S, groundH, solid, rr) {
  // factory halls with sawtooth roofs and chimneys east of Ironport
  for (const [fx, fz, w, d, h, col] of [
    [198, 150, 24, 30, 11, [0.62, 0.5, 0.44]],
    [200, 188, 26, 22, 9, [0.52, 0.56, 0.62]],
    [86, 196, 30, 18, 8, [0.58, 0.52, 0.46]],
  ]) {
    const y = groundH(fx, fz);
    S.mat = MAT.CONCRETE;
    S.box(fx, y + h / 2, fz, w, h, d, col);
    S.mat = MAT.METAL;
    for (let i = 0; i < 4; i++)
      S.roof(fx - w / 2 + (i + 0.5) * w / 4, y + h, fz, w / 4 + 0.4, 2.6, d + 0.6, [0.36, 0.42, 0.5]);
    S.mat = MAT.GLASS;
    for (let wy = 3; wy < h - 1; wy += 3)
      for (let wx = -w / 2 + 3; wx < w / 2 - 2; wx += 4.4)
        S.box(fx + wx, y + wy, fz - d / 2 - 0.1, 2.6, 1.8, 0.2, [0.5, 0.78, 0.88]);
    S.mat = MAT.METAL;
    S.cyl(fx + w / 2 - 3, y, fz + d / 2 - 4, 1.7, h + 15, [0.72, 0.4, 0.32], 10); // chimney
    S.cyl(fx + w / 2 - 3, y + h + 13.4, fz + d / 2 - 4, 1.95, 1.8, [0.9, 0.88, 0.85], 10);
    for (let puff = 0; puff < 4; puff++)                              // static smoke puffs
      S.cone(fx + w / 2 - 3 + puff * 1.8, y + h + 15.5 + puff * 2.6, fz + d / 2 - 4,
        2.2 + puff * 0.9, 2.8, [0.92, 0.93, 0.96], 8);
    solid(fx, fz, Math.max(w, d) * 0.56);
  }
  // storage tanks + pipe run
  for (const [tx, tz] of [[196, 122], [208, 134], [186, 134]]) {
    const y = groundH(tx, tz);
    S.mat = MAT.METAL;
    S.cyl(tx, y, tz, 5.2, 8.5, [0.84, 0.86, 0.88], 14);
    S.cone(tx, y + 8.5, tz, 5.2, 2, [0.6, 0.64, 0.68], 14);
    S.box(tx, y + 4.4, tz - 5.25, 6.5, 1.1, 0.18, [0.9, 0.5, 0.18]);
    solid(tx, tz, 5.8);
  }
  S.mat = MAT.METAL;
  for (let i = 0; i < 7; i++) {
    const px = 150 + i * 7.5, pz = 126, y = groundH(px, pz);
    S.cyl(px, y, pz, 0.4, 3.4, [0.55, 0.58, 0.62], 7);
    S.box(px + 3.7, y + 3.6, pz, 7.6, 0.85, 0.85, [0.7, 0.45, 0.28]);
  }
  void rr;
}

function tunnel(S, groundH, solid) {
  // mountain tunnel on the observatory road, drive-through bore
  const cx = -63, cz = -130, yaw = Math.atan2(-90, -76);
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const at = (dx, dy, dz) => [cx + dx * cs + dz * sn, dy, cz - dx * sn + dz * cs];
  for (let i = -3; i <= 3; i++) {
    const along = i * 4.4;
    const base = groundH(cx + Math.sin(yaw) * along, cz + Math.cos(yaw) * along);
    for (const side of [-1, 1]) {
      const p = at(side * 6.4, base + 4.2, along);
      S.mat = MAT.STONE;
      S.box(p[0], p[1], p[2], 2.6, 8.6, 4.6, [0.42, 0.42, 0.46], yaw);
      const q = at(side * 5.1, base + 8.6, along);
      S.box(q[0], q[1], q[2], 3.4, 2.4, 4.6, [0.48, 0.48, 0.52], yaw);
    }
    const top = at(0, base + 10.4, along);
    S.mat = MAT.STONE;
    S.box(top[0], top[1], top[2], 15.5, 2.6, 4.6, [0.5, 0.5, 0.54], yaw);
    const grass = at(0, base + 12.1, along);
    S.mat = MAT.GRASS;
    S.box(grass[0], grass[1], grass[2], 16.5, 1.1, 4.8, [0.16, 0.44, 0.22], yaw);
    if (i % 2 === 0) for (const side of [-1, 1]) {
      const lamp = at(side * 5.05, base + 6.8, along);
      S.mat = MAT.EMISSIVE;
      S.box(lamp[0], lamp[1], lamp[2], 0.3, 0.5, 1.6, [1, 0.82, 0.45], yaw);
    }
  }
  for (const end of [-1, 1]) {                                        // portal faces
    const along = end * 15.6;
    const base = groundH(cx + Math.sin(yaw) * along, cz + Math.cos(yaw) * along);
    for (const side of [-1, 1]) {
      const p = at(side * 7.6, base + 5.4, along);
      S.mat = MAT.CONCRETE;
      S.box(p[0], p[1], p[2], 4.6, 11, 1.6, [0.66, 0.64, 0.6], yaw);
      solid(p[0], p[2], 3.2);
    }
    const lintel = at(0, base + 11.6, along);
    S.mat = MAT.CONCRETE;
    S.box(lintel[0], lintel[1], lintel[2], 19.6, 3, 1.6, [0.7, 0.68, 0.64], yaw);
    const sign = at(0, base + 11.6, along + end * 0.95);
    S.mat = MAT.EMISSIVE;
    S.box(sign[0], sign[1], sign[2], 7.5, 1.5, 0.3, [1, 0.72, 0.24], yaw);
  }
}

function waterfallCliff(S, groundH, solid, rr) {
  const x = -88, z = -38;
  for (let i = 0; i < 9; i++) {
    const rx = x - 14 + i * 3.6, rz = z - 9 + Math.sin(i * 1.7) * 2.4;
    const y = groundH(rx, rz);
    S.mat = MAT.STONE;
    S.cone(rx, y - 1, rz, rr(3.4, 5.4), rr(13, 19), [0.46, 0.47, 0.5], 7);
    S.mat = MAT.FOLIAGE;
    S.cone(rx, y + rr(11, 15), rz, rr(2.2, 3.4), rr(3, 5), [0.14, 0.46, 0.22], 7);
  }
  S.mat = MAT.WATER;
  S.cyl(x, groundH(x, z + 6) + 0.15, z + 6, 10.5, 0.5, [0.2, 0.58, 0.72], 16); // plunge pool
  S.mat = MAT.STONE;
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.283, rx = x + Math.cos(a) * 11.5, rz = z + 6 + Math.sin(a) * 11.5;
    S.cone(rx, groundH(rx, rz) - 0.4, rz, rr(1.2, 2.2), rr(1.6, 3), [0.52, 0.52, 0.54], 6);
  }
  solid(x, z - 8, 7);
}

export function buildDistricts(S, groundH, solid, rr) {
  fuelStation(S, groundH, solid);
  parkingDeck(S, groundH, solid, rr);
  industrial(S, groundH, solid, rr);
  tunnel(S, groundH, solid);
  waterfallCliff(S, groundH, solid, rr);
  // traffic-light poles (heads are dynamic so the lamps can cycle)
  for (const [x, z] of TRAFFIC_LIGHTS) {
    S.mat = MAT.METAL;
    S.cyl(x, 0.4, z, 0.17, 6.4, [0.2, 0.24, 0.28], 7);
    S.box(x, 7.1, z, 0.85, 2.3, 0.6, [0.14, 0.16, 0.18]);
    solid(x, z, 0.7);
  }
  crosswalk(S, 92, 84.5, 0); crosswalk(S, 92, 99.5, 0);
  crosswalk(S, 140, 84.5, 0); crosswalk(S, 140, 99.5, 0);
  crosswalk(S, 84.5, 92, Math.PI / 2); crosswalk(S, 99.5, 92, Math.PI / 2);
  crosswalk(S, 132.5, 92, Math.PI / 2); crosswalk(S, 147.5, 92, Math.PI / 2);
  // sidewalks along the main avenue
  S.mat = MAT.CONCRETE;
  for (const sz of [85.6, 98.4]) S.box(130, 0.55, sz, 122, 0.28, 2.6, [0.74, 0.7, 0.64]);
  for (const sx of [133.6, 146.4]) S.box(sx, 0.55, 92, 2.6, 0.28, 122, [0.74, 0.7, 0.64]);
  S.mat = MAT.GENERIC;
}

export function drawTraffic(D, t) {
  for (const [x, z, phase] of TRAFFIC_LIGHTS) {
    const cyc = (t / 14 + phase) % 1;
    const lit = cyc < 0.44 ? 2 : cyc < 0.54 ? 1 : 0;   // green, amber, red
    const cols = [[0.95, 0.2, 0.16], [1, 0.72, 0.18], [0.25, 0.95, 0.45]];
    for (let i = 0; i < 3; i++) {
      D.mat = i === lit ? MAT.EMISSIVE : MAT.GENERIC;
      const c = cols[i];
      D.box(x, 7.85 - i * 0.72, z + 0.36, 0.46, 0.46, 0.14,
        i === lit ? c : [c[0] * 0.22, c[1] * 0.22, c[2] * 0.22]);
    }
  }
  D.mat = MAT.GENERIC;
}

export function drawWaterfall(D, groundH, t) {
  const x = -88, z = -38, topY = groundH(x, z - 8) + 14.5, poolY = groundH(x, z + 6) + 0.7;
  D.mat = MAT.WATER;
  D.box(x, (topY + poolY) / 2, z - 3.4, 5.6, topY - poolY, 0.7, [0.55, 0.82, 0.94]);
  for (let i = 0; i < 14; i++) {                       // falling streaks
    const sx = x - 2.5 + (i % 7) * 0.85;
    const fall = ((i * 0.37 + t * 0.55) % 1) * (topY - poolY);
    D.box(sx, topY - fall, z - 2.9, 0.34, 2.6, 0.3, [0.88, 0.96, 1]);
  }
  for (let i = 0; i < 8; i++) {                        // foam ring
    const a = i / 8 * 6.283 + t * 0.7;
    D.box(x + Math.cos(a) * 3.4, poolY + 0.25, z + 2.5 + Math.sin(a) * 2.2,
      1.3, 0.35, 1.1, [0.95, 0.98, 1]);
  }
  D.mat = MAT.GENERIC;
}

export function drawPuddles(D, groundH, wet) {
  if (wet < 0.22) return;
  D.mat = MAT.WATER;
  for (const [x, z, r] of PUDDLES)
    D.cyl(x, groundH(x, z) + 0.17, z, r * (0.55 + wet * 0.6), 0.07, [0.32, 0.48, 0.62], 12);
  D.mat = MAT.GENERIC;
}

// ---------- wildlife: deer that graze and flee, birds that circle ----------
export function createWildlife() {
  const deer = [];
  const homes = [[-40, 60], [-24, 20], [-70, 40], [-30, -50], [-96, 10], [-52, 138]];
  homes.forEach(([x, z], i) => deer.push({
    x, z, home: [x, z], tx: x, tz: z, yaw: i * 1.1, phase: i * 2.3, wait: i, flee: 0,
  }));
  const birds = [];
  for (let i = 0; i < 9; i++) birds.push({
    cx: i < 5 ? -150 : -40, cz: i < 5 ? 70 : -120, r: 26 + i * 5,
    h: 38 + i * 3.2, a: i * 0.9, sp: 0.14 + (i % 3) * 0.035,
    col: [[0.95, 0.95, 0.97], [0.25, 0.3, 0.42], [0.95, 0.62, 0.3]][i % 3],
  });
  return { deer, birds };
}

export function updateWildlife(w, dt, player, rr) {
  for (const d of w.deer) {
    const pd = Math.hypot(player.x - d.x, player.z - d.z);
    if (pd < 15) d.flee = 1.6;
    if (d.flee > 0) {
      d.flee -= dt;
      d.yaw = Math.atan2(d.x - player.x, d.z - player.z);
      d.x += Math.sin(d.yaw) * 9.5 * dt;
      d.z += Math.cos(d.yaw) * 9.5 * dt;
      d.phase += dt * 15;
      d.tx = d.x; d.tz = d.z;
      continue;
    }
    const dist = Math.hypot(d.tx - d.x, d.tz - d.z);
    if (dist < 1.4) {
      d.wait -= dt;
      if (d.wait < 0) {
        d.tx = d.home[0] + rr(-22, 22); d.tz = d.home[1] + rr(-22, 22);
        d.wait = rr(2.5, 7);
      }
    } else {
      d.yaw = Math.atan2(d.tx - d.x, d.tz - d.z);
      d.x += Math.sin(d.yaw) * 2.4 * dt;
      d.z += Math.cos(d.yaw) * 2.4 * dt;
      d.phase += dt * 8;
    }
  }
  for (const b of w.birds) b.a += b.sp * dt;
}

export function drawWildlife(D, w, groundH, t) {
  for (const d of w.deer) {
    const y = groundH(d.x, d.z);
    const cs = Math.cos(d.yaw), sn = Math.sin(d.yaw);
    const at = (dx, dy, dz) => [d.x + dx * cs + dz * sn, y + dy, d.z - dx * sn + dz * cs];
    const coat = [0.62, 0.44, 0.3], pale = [0.88, 0.78, 0.64];
    D.mat = MAT.CLOTH;
    let p = at(0, 1.35, 0); D.box(p[0], p[1], p[2], 0.85, 0.95, 1.9, coat, d.yaw);
    p = at(0, 1.95, 1.15); D.box(p[0], p[1], p[2], 0.42, 0.95, 0.5, coat, d.yaw);   // neck
    p = at(0, 2.5, 1.45); D.box(p[0], p[1], p[2], 0.5, 0.55, 0.85, pale, d.yaw);    // head
    for (const sx of [-1, 1]) {
      p = at(sx * 0.3, 3.05, 1.3);
      D.cone(p[0], p[1], p[2], 0.09, 0.85, [0.8, 0.72, 0.58], 5);                  // antlers
      p = at(sx * 0.34, 2.72, 1.25);
      D.box(p[0], p[1], p[2], 0.34, 0.12, 0.3, pale, d.yaw);                       // ears
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const stride = Math.sin(d.phase + (sx * sz > 0 ? 0 : Math.PI)) * 0.34;
      p = at(sx * 0.3, 0.5, sz * 0.68 + stride);
      D.box(p[0], p[1], p[2], 0.22, 1.05, 0.26, coat, d.yaw);
    }
    p = at(0, 1.7, -1.1); D.box(p[0], p[1], p[2], 0.3, 0.55, 0.3, pale, d.yaw);     // tail
  }
  for (const b of w.birds) {
    const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r;
    const y = b.h + Math.sin(t * 0.9 + b.a * 3) * 2.2;
    const yaw = -b.a;
    const flap = Math.sin(t * 9 + b.a * 7) * 0.55;
    D.mat = MAT.CLOTH;
    D.box(x, y, z, 0.5, 0.34, 1.25, b.col, yaw);
    for (const sx of [-1, 1]) {
      const wx = x + Math.cos(yaw) * sx * 1.35, wz = z - Math.sin(yaw) * sx * 1.35;
      D.box(wx, y + flap * sx * 0.4, wz, 2.3, 0.1, 0.85, b.col, yaw + flap * sx * 0.35);
    }
    D.mat = MAT.EMISSIVE;
    D.box(x + Math.sin(yaw) * 0.85, y + 0.05, z + Math.cos(yaw) * 0.85, 0.22, 0.18, 0.5, [1, 0.72, 0.24], yaw);
  }
  D.mat = MAT.GENERIC;
}
