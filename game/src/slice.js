// ECLIPSE: Lost Frontier — vertical-slice density module.
// One representative region (Solace City avenue) built to the quality bar
// first — gateway arch, cafe terrace, bus stop, street furniture — then
// the same density language carried region by region so no part of the
// frontier reads empty: farm, pier, shrine, cairns, dock, suburb.
// Also owns the exploration layer (viewpoints + frontier relics) and the
// Low-Ultra quality profiles the renderer actually honours.

const MAT = {
  GENERIC: 0, ASPHALT: 1, CONCRETE: 2, WOOD: 3, STONE: 4, METAL: 5,
  GLASS: 6, SOIL: 7, GRASS: 8, WATER: 9, CLOTH: 10, PAINT: 11,
  SAND: 12, FOLIAGE: 13, EMISSIVE: 14, ROOF: 15, SKIN: 16,
};
const JEWEL = [
  [0.92, 0.3, 0.28], [0.08, 0.68, 0.66], [0.98, 0.72, 0.16], [0.55, 0.32, 0.82],
  [0.16, 0.5, 0.95], [0.95, 0.48, 0.14], [0.2, 0.78, 0.38], [0.94, 0.36, 0.62],
];
const CREAM = [0.98, 0.92, 0.78];
const DARKWOOD = [0.42, 0.28, 0.17];

// Region identity: every region names itself, keeps its own palette and
// offers a reason to stop. Drawn on the full map, labelled in the world.
export const REGIONS = [
  ['Solace City', 118, 92, '#e8a15a'], ['Lantern Suburb', 132, 28, '#d9c27a'],
  ['Verdant Forest', -88, -38, '#3f9e5f'], ['Mount Umbra', -150, -130, '#b9c4d6'],
  ['Palm Village', -60, 105, '#7fd1a8'], ['Sunset Beach', -150, 128, '#f2c14e'],
  ['Mirror Lake', -18, -92, '#5ab0e8'], ['Ironport', 118, 172, '#9a8fb0'],
  ['Saffron Farm', -8, 158, '#e0b84f'], ['Sky Bridge Gorge', 8, 30, '#8fd0c9'],
];

// Viewpoints: raised decks with a telescope. Standing on one records the
// vista, pays gold and xp, and teaches the geography of the frontier.
export const VIEWPOINTS = [
  ['Monument Terrace', 126, 101, 'Solace City spreads jewel-bright under the eclipse disc.'],
  ['Falls Overlook', -78, -30, 'Verdant Falls pours silver into its plunge pool.'],
  ['Umbra Cairn', -132, -112, 'Snow, wind and the whole frontier far below.'],
  ['Lighthouse Point', -158, 48, 'The beam sweeps Sunset Beach and the western sea.'],
  ['Bridge Midspan', 9, 31, 'The gorge drops away; festival bells drift from the city.'],
  ['Lake Mirror Deck', -18, -80, 'Mount Umbra doubles itself in still water.'],
  ['Ironport Gantry', 104, 182, 'Cranes, containers and the factory skyline of Ironport.'],
  ['Farm Windmill Hill', -8, 146, 'Saffron rows run to Palm Village and the palms beyond.'],
];

// Frontier relics: ten hand-placed collectibles, one per region, each a
// small story object on a pedestal — exploration pays beyond the shards.
export const RELICS = [
  ['Brass Astrolabe', 131, 86, 'It still points at the eclipse, wherever you stand.'],
  ['Falls Prayer Stone', -92, -46, 'Smoothed by a century of waterfall mist.'],
  ['Umbra Ice Pick', -142, -122, 'Initials carved by the first observatory keeper.'],
  ['Captain\'s Lantern', -162, 66, 'Rook swears it lit itself the night of the storm.'],
  ['Bridge Rivet Crown', 16, 22, 'Forged from the first rivet of the Sky Bridge.'],
  ['Mirror Lake Pearl', -26, -98, 'The lake gives one back every eclipse year.'],
  ['Sentinel Heart Gear', 128, 178, 'Warm to the touch. Ines wants it for study.'],
  ['Saffron Seed Jar', -16, 164, 'Enough seed to replant the whole farm.'],
  ['Village Well Coin', -60, 99, 'Every Palm Village wish ever made, in one coin.'],
  ['Monument Ember', 112, 98, 'A coal from the first festival fire, still glowing.'],
];

export function createExploration() {
  return {
    relics: RELICS.map(([name, x, z, lore]) => ({ name, x, z, lore, got: false })),
    viewpoints: VIEWPOINTS.map(([name, x, z, lore]) => ({ name, x, z, lore, seen: false })),
  };
}

// Returns events the main loop turns into gold, xp and messages.
export function updateExploration(state, px, pz) {
  const events = [];
  for (const r of state.relics) {
    if (!r.got && (px - r.x) ** 2 + (pz - r.z) ** 2 < 14) {
      r.got = true;
      events.push({ type: 'relic', name: r.name, lore: r.lore, gold: 45, xp: 26,
        count: state.relics.filter(q => q.got).length, total: state.relics.length });
    }
  }
  for (const v of state.viewpoints) {
    if (!v.seen && (px - v.x) ** 2 + (pz - v.z) ** 2 < 30) {
      v.seen = true;
      events.push({ type: 'viewpoint', name: v.name, lore: v.lore, gold: 30, xp: 22,
        count: state.viewpoints.filter(q => q.seen).length, total: state.viewpoints.length });
    }
  }
  return events;
}

// Low-Ultra profiles, honoured for real: render resolution, rain and
// cloud counts, nameplate budget, blob shadows, vignette grade and view
// distance (fog density) all step with the preset.
export const QUALITY = [
  { name: 'Low', dpr: 0.7, rain: 40, clouds: 8, labels: 8, shadows: false, vignette: false, fog: 1.5 },
  { name: 'Medium', dpr: 1, rain: 80, clouds: 14, labels: 12, shadows: true, vignette: false, fog: 1.2 },
  { name: 'High', dpr: 1.25, rain: 130, clouds: 22, labels: 15, shadows: true, vignette: true, fog: 1 },
  { name: 'Ultra', dpr: 1.75, rain: 190, clouds: 30, labels: 18, shadows: true, vignette: true, fog: 0.75 },
];

// ---------- static density ----------

function gatewayArch(S, groundH, solid) {
  // Solace gateway: twin stone pylons and a jewel band carrying the
  // eclipse disc, framing the monument down the grand avenue.
  const x = 131, y = groundH(x, 92);
  for (const pz of [84.6, 99.4]) {
    S.mat = MAT.STONE;
    S.box(x, y + 5.5, pz, 2.6, 11, 2.6, [0.82, 0.66, 0.5]);
    S.box(x, y + 11.4, pz, 3.4, 0.9, 3.4, [0.9, 0.74, 0.54]);
    S.mat = MAT.EMISSIVE;
    S.box(x - 1.36, y + 7.6, pz, 0.14, 4.6, 1.1, [0.2, 0.85, 0.8]);
    solid(x, pz, 2.1);
  }
  S.mat = MAT.CONCRETE;
  S.box(x, y + 12.6, 92, 2.2, 2.0, 17.6, [0.16, 0.62, 0.64]);
  S.mat = MAT.EMISSIVE;
  S.box(x - 1.16, y + 12.6, 92, 0.14, 1.1, 15.5, [1, 0.76, 0.24]);
  // eclipse disc: gold ring segments around a dark centre
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.283;
    S.box(x - 1.3, y + 15.6 + Math.sin(a) * 2.1, 92 + Math.cos(a) * 2.1,
      0.3, 0.85, 0.85, [1, 0.72, 0.2]);
  }
  S.mat = MAT.METAL;
  S.cyl(x - 1.3, y + 14.2, 92, 0.18, 2.8, [0.2, 0.22, 0.28], 6);
}

function cafeTerrace(S, groundH, solid) {
  // Cafe terrace on the south frontage: deck, round tables, umbrellas,
  // chairs and a chalkboard — the avenue's lived-in foreground.
  const cx = 124, cz = 102.5, y = groundH(cx, cz);
  S.mat = MAT.WOOD;
  S.box(cx, y + 0.22, cz, 15, 0.44, 6.4, [0.62, 0.44, 0.28]);
  for (let i = 0; i < 4; i++) {
    const tx = cx - 5.4 + i * 3.6, tz = cz + (i % 2 ? 1.2 : -1.1);
    S.mat = MAT.METAL;
    S.cyl(tx, y + 0.44, tz, 0.09, 1.05, [0.3, 0.32, 0.36], 6);
    S.mat = MAT.CONCRETE;
    S.cyl(tx, y + 1.42, tz, 0.95, 0.1, CREAM, 10);
    S.mat = MAT.CLOTH;
    S.cone(tx, y + 3.15, tz, 1.85, 0.95, JEWEL[i % JEWEL.length], 9);
    S.cyl(tx, y + 1.5, tz, 0.06, 1.9, DARKWOOD, 5);
    for (const a of [0.6, 2.7, 4.8]) {
      const hx = tx + Math.cos(a) * 1.45, hz = tz + Math.sin(a) * 1.45;
      S.mat = MAT.WOOD;
      S.box(hx, y + 0.85, hz, 0.62, 0.12, 0.62, DARKWOOD, -a);
      S.box(hx, y + 1.35, hz, 0.62, 1.0, 0.12, DARKWOOD, -a);
    }
    S.mat = MAT.EMISSIVE;
    S.box(tx + 0.4, y + 1.62, tz, 0.22, 0.3, 0.22, [1, 0.6, 0.25]); // table lamp
  }
  S.mat = MAT.WOOD;
  S.box(cx - 7.6, y + 1.5, cz - 2.6, 0.16, 2.6, 1.7, [0.16, 0.3, 0.28], 0.35); // chalkboard
  S.mat = MAT.EMISSIVE;
  S.box(cx - 7.72, y + 2.1, cz - 2.6, 0.08, 0.5, 1.25, [1, 0.9, 0.6], 0.35);
  solid(cx, cz, 4.6);
}

function busStop(S, groundH, solid) {
  const x = 99, z = 83.2, y = groundH(x, z);
  S.mat = MAT.METAL;
  for (const dx of [-2.6, 2.6]) S.cyl(x + dx, y, z, 0.13, 3.3, [0.2, 0.36, 0.42], 6);
  S.mat = MAT.GLASS;
  S.box(x, y + 1.7, z - 0.9, 5.6, 2.6, 0.14, [0.45, 0.8, 0.9]);
  S.mat = MAT.METAL;
  S.box(x, y + 3.45, z - 0.2, 6.2, 0.24, 2.4, [0.14, 0.55, 0.58]);
  S.mat = MAT.WOOD;
  S.box(x, y + 0.95, z - 0.45, 4.8, 0.16, 0.8, DARKWOOD);
  S.mat = MAT.EMISSIVE;
  S.cyl(x + 3.6, y, z, 0.11, 4.1, [0.25, 0.3, 0.36], 6);
  S.box(x + 3.6, y + 4.25, z, 1.15, 1.15, 0.16, [1, 0.72, 0.2]); // stop sign
  solid(x, z, 2.6);
}

function streetFurniture(S, groundH, solid) {
  // Bollards with lit caps, hydrants, bins, newspaper boxes, parking
  // meters, manholes and amber road reflectors along the grand avenue.
  let i = 0;
  for (let x = 78; x <= 166; x += 8, i++) {
    if (Math.abs(x - 118) < 9 || Math.abs(x - 140) < 6) continue;
    for (const z of [86.4, 97.6]) {
      const y = groundH(x, z);
      S.mat = MAT.METAL;
      S.cyl(x, y, z, 0.24, 1.05, [0.18, 0.3, 0.38], 7);
      S.mat = MAT.EMISSIVE;
      S.cyl(x, y + 0.92, z, 0.26, 0.16, [1, 0.78, 0.3], 7);
    }
    if (i % 3 === 0) { // hydrant + bin pair
      const y = groundH(x + 2, 85.6);
      S.mat = MAT.PAINT;
      S.cyl(x + 2, y, 85.6, 0.34, 0.95, [0.88, 0.24, 0.2], 8);
      S.cone(x + 2, y + 0.95, 85.6, 0.36, 0.4, [0.95, 0.8, 0.3], 8);
      S.mat = MAT.METAL;
      S.cyl(x + 3.4, y, 98.4, 0.5, 1.25, [0.16, 0.5, 0.42], 9);
      S.cyl(x + 3.4, y + 1.25, 98.4, 0.56, 0.14, [0.12, 0.4, 0.34], 9);
    }
    if (i % 2 === 0) { // newspaper box + parking meter
      const y = groundH(x - 2.4, 98.5);
      S.mat = MAT.PAINT;
      S.box(x - 2.4, y + 0.75, 98.5, 1.0, 1.5, 0.8, JEWEL[i % JEWEL.length]);
      S.mat = MAT.GLASS;
      S.box(x - 2.4, y + 1.05, 98.06, 0.78, 0.6, 0.08, [0.6, 0.88, 0.95]);
      S.mat = MAT.METAL;
      S.cyl(x + 4.6, y, 85.4, 0.09, 1.5, [0.55, 0.58, 0.62], 6);
      S.box(x + 4.6, y + 1.75, 85.4, 0.42, 0.55, 0.3, [0.3, 0.34, 0.4]);
      S.mat = MAT.EMISSIVE;
      S.box(x + 4.6, y + 1.82, 85.22, 0.3, 0.3, 0.06, [0.5, 0.95, 0.6]);
    }
  }
  for (let x = 82; x <= 164; x += 6) { // amber reflectors + manholes
    S.mat = MAT.EMISSIVE;
    S.box(x, groundH(x, 92) + 0.2, 92, 0.5, 0.14, 0.5, [1, 0.62, 0.18]);
    if (x % 18 === 10) {
      S.mat = MAT.METAL;
      S.cyl(x + 3, groundH(x + 3, 89) + 0.14, 89, 0.85, 0.08, [0.3, 0.32, 0.36], 10);
    }
  }
  void solid;
}

function suburb(S, groundH, solid) {
  // Lantern Suburb: low row houses with porches, fences and hedges on
  // the north road — the city thins into homes before the highway.
  for (let i = 0; i < 7; i++) {
    const x = 96 + i * 13.5, z = 27.5, y = groundH(x, z);
    if (Math.abs(x - 140) < 9) continue;
    const wall = [[0.97, 0.88, 0.7], [0.72, 0.86, 0.88], [0.95, 0.78, 0.72],
      [0.8, 0.9, 0.74], [0.93, 0.82, 0.92]][i % 5];
    S.mat = MAT.CONCRETE;
    S.box(x, y + 2.6, z, 9.5, 5.2, 8, wall);
    S.mat = MAT.ROOF;
    S.roof(x, y + 5.2, z, 10.6, 3.2, 9.2, JEWEL[(i + 2) % JEWEL.length]);
    S.mat = MAT.WOOD;
    S.box(x, y + 0.5, z + 5.1, 7.5, 0.5, 2.4, DARKWOOD);            // porch deck
    for (const dx of [-3.4, 3.4]) S.cyl(x + dx, y + 0.6, z + 6.1, 0.14, 2.9, DARKWOOD, 6);
    S.box(x, y + 3.7, z + 5.4, 8.2, 0.3, 2.9, DARKWOOD);            // porch roof
    S.box(x - 1.6, y + 1.9, z + 4.06, 1.5, 3.4, 0.16, [0.4, 0.24, 0.14]);
    S.mat = MAT.EMISSIVE;
    S.box(x + 2.2, y + 3.1, z + 4.06, 1.7, 1.6, 0.14, [1, 0.84, 0.5]);
    S.box(x - 3.4, y + 3.1, z + 4.06, 1.4, 1.6, 0.14, [0.55, 0.85, 0.95]);
    S.mat = MAT.FOLIAGE;
    S.box(x, y + 0.75, z + 8.6, 10.5, 1.5, 1.1, [0.14, 0.5, 0.24]); // hedge
    for (let f = 0; f < 6; f++)
      S.cone(x - 4.4 + f * 1.75, y + 1.5, z + 8.6, 0.32, 0.6, JEWEL[(i + f) % JEWEL.length], 5);
    solid(x, z, 6);
  }
}

function farm(S, groundH, solid) {
  // Saffron Farm: crop rows, barn, silo, fences and hay bales — the
  // agricultural region between Palm Village and Ironport.
  const cx = -8, cz = 160;
  for (let r = 0; r < 9; r++) {
    const z = cz - 14 + r * 3.4;
    S.mat = MAT.SOIL;
    S.box(cx, groundH(cx, z) + 0.18, z, 44, 0.36, 2.2, [0.42, 0.3, 0.18]);
    for (let cix = 0; cix < 16; cix++) {
      const x = cx - 20 + cix * 2.7, y = groundH(x, z);
      S.mat = MAT.FOLIAGE;
      S.cone(x, y + 0.3, z, 0.62, 1.5, r % 2 ? [0.95, 0.72, 0.2] : [0.3, 0.68, 0.28], 6);
    }
  }
  const bx = 18, bz = 150, by = groundH(bx, bz);
  S.mat = MAT.WOOD;
  S.box(bx, by + 4, bz, 15, 8, 11, [0.72, 0.26, 0.2]);               // barn
  S.mat = MAT.ROOF;
  S.roof(bx, by + 8, bz, 16.4, 4.6, 12.4, [0.45, 0.3, 0.24]);
  S.mat = MAT.WOOD;
  S.box(bx, by + 3, bz + 5.56, 5.5, 6, 0.2, [0.5, 0.2, 0.16]);       // barn doors
  S.mat = MAT.EMISSIVE;
  S.box(bx, by + 7, bz + 5.56, 2.2, 1.8, 0.18, [1, 0.84, 0.5]);
  solid(bx, bz, 9);
  const sx = 29, sz = 158, sy = groundH(sx, sz);
  S.mat = MAT.METAL;
  S.cyl(sx, sy, sz, 3.1, 15, [0.78, 0.8, 0.84], 12);                 // silo
  S.cone(sx, sy + 15, sz, 3.5, 3.2, [0.85, 0.4, 0.22], 12);
  solid(sx, sz, 3.8);
  for (let i = 0; i < 7; i++) {                                      // hay bales
    const x = -26 + i * 6.5, z = 182 + (i % 2) * 5, y = groundH(x, z);
    S.mat = MAT.CLOTH;
    S.cyl(x, y, z, 1.5, 2.2, [0.92, 0.76, 0.38], 10);
  }
  for (let i = 0; i < 12; i++) {                                     // fence line
    const x = -30 + i * 4.4, z = 141, y = groundH(x, z);
    S.mat = MAT.WOOD;
    S.box(x, y + 0.85, z, 0.24, 1.7, 0.24, DARKWOOD);
    if (i < 11) S.box(x + 2.2, y + 1.25, z, 4.4, 0.2, 0.14, DARKWOOD);
  }
}

function pierAndBoats(S, groundH, solid) {
  // Sunset Beach pier with moored sailboats and a fishing dock on
  // Mirror Lake — the water regions get their working furniture.
  const px = -146, pz = 96, py = groundH(px, pz);
  S.mat = MAT.WOOD;
  S.box(px - 9, py + 1.5, pz, 24, 0.5, 4.2, DARKWOOD);
  for (let i = 0; i < 6; i++)
    S.cyl(px - 19 + i * 4.2, py - 1.6, pz + (i % 2 ? 1.8 : -1.8), 0.26, 3.4, DARKWOOD, 6);
  for (let b = 0; b < 3; b++) {
    const bx = px - 16 + b * 7.5, bz = pz + 6.5, by = -0.25;
    S.mat = MAT.WOOD;
    S.box(bx, by + 0.55, bz, 2.3, 1.0, 6.4, JEWEL[b % JEWEL.length]);
    S.cone(bx, by + 0.4, bz + 3.9, 1.05, 1.0, JEWEL[b % JEWEL.length], 6);
    S.cyl(bx, by + 1, bz, 0.12, 6.4, DARKWOOD, 6);
    S.mat = MAT.CLOTH;
    S.tri([bx, by + 7.1, bz], [bx, by + 1.6, bz], [bx, by + 1.6, bz + 3.1], CREAM);
    S.tri([bx, by + 6.4, bz], [bx, by + 1.6, bz - 2.6], [bx, by + 1.6, bz], JEWEL[(b + 3) % JEWEL.length]);
  }
  solid(px - 9, pz, 5);
  const dx = -18, dz = -74, dy = groundH(dx, dz);
  S.mat = MAT.WOOD;
  S.box(dx, dy + 0.9, dz - 5, 3.6, 0.45, 13, DARKWOOD);              // lake dock
  for (let i = 0; i < 4; i++)
    S.cyl(dx + (i % 2 ? 1.5 : -1.5), dy - 0.8, dz - 10 + i * 3.4, 0.22, 2.6, DARKWOOD, 6);
  S.box(dx + 3.4, dy + 0.45, dz - 8, 2.0, 0.8, 4.6, [0.2, 0.55, 0.6]); // rowboat
  S.box(dx - 3.4, dy + 0.45, dz - 4, 2.0, 0.8, 4.6, [0.85, 0.45, 0.2]);
}

function shrineAndCairns(S, groundH, solid) {
  // Forest shrine stone circle and mountain cairns with prayer flags:
  // the wild regions keep their own landmarks and storytelling.
  const cx = -72, cz = -58, cy = groundH(cx, cz);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 6.283, x = cx + Math.cos(a) * 7.5, z = cz + Math.sin(a) * 7.5;
    S.mat = MAT.STONE;
    S.box(x, groundH(x, z) + 1.9, z, 1.7, 3.8 + (i % 3) * 0.7, 1.2,
      [0.52, 0.54, 0.5], -a);
    solid(x, z, 1.4);
  }
  S.mat = MAT.STONE;
  S.box(cx, cy + 0.7, cz, 3.4, 1.4, 2.2, [0.6, 0.58, 0.52]);         // altar
  S.mat = MAT.EMISSIVE;
  S.cone(cx, cy + 1.4, cz, 0.55, 1.5, [0.45, 0.95, 0.8], 6);        // shrine crystal
  for (const [x, z] of [[-118, -96], [-132, -112], [-96, -132], [-70, -104]]) {
    const y = groundH(x, z);
    S.mat = MAT.STONE;
    S.cone(x, y, z, 2.2, 2.6, [0.55, 0.54, 0.52], 7);
    S.cone(x, y + 2.2, z, 1.5, 2.0, [0.62, 0.6, 0.56], 7);
    S.cone(x, y + 4.0, z, 0.85, 1.5, [0.9, 0.9, 0.88], 7);
    S.mat = MAT.WOOD;
    S.cyl(x, y + 4.6, z, 0.09, 3.4, DARKWOOD, 5);
    for (let f = 0; f < 4; f++) {
      S.mat = MAT.CLOTH;
      S.box(x + 0.85 + f * 0.05, y + 7.4 - f * 0.62, z, 1.5, 0.55, 0.08,
        JEWEL[f % JEWEL.length], f * 0.22);
    }
    solid(x, z, 2.4);
  }
}

function viewpointDecks(S, groundH, solid) {
  for (const [, x, z] of VIEWPOINTS) {
    const y = groundH(x, z);
    S.mat = MAT.WOOD;
    S.box(x, y + 0.55, z, 7.5, 0.5, 7.5, DARKWOOD);                  // deck
    for (const [dx, dz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]])
      S.cyl(x + dx, y - 0.6, z + dz, 0.22, 1.6, DARKWOOD, 6);
    for (let i = -3; i <= 3; i++) {                                  // railing
      S.box(x + i * 1.1, y + 1.45, z - 3.55, 0.14, 1.3, 0.14, DARKWOOD);
      S.box(x + i * 1.1, y + 1.45, z + 3.55, 0.14, 1.3, 0.14, DARKWOOD);
    }
    S.box(x, y + 2.05, z - 3.55, 7.5, 0.16, 0.16, DARKWOOD);
    S.box(x, y + 2.05, z + 3.55, 7.5, 0.16, 0.16, DARKWOOD);
    S.mat = MAT.METAL;                                               // telescope
    S.cyl(x + 1.8, y + 0.8, z, 0.14, 1.5, [0.35, 0.38, 0.42], 6);
    S.box(x + 1.8, y + 2.55, z, 0.42, 0.42, 2.1, [0.85, 0.66, 0.3], 0.7);
    S.mat = MAT.EMISSIVE;
    S.cyl(x - 3.2, y + 0.8, z - 3.2, 0.1, 3.6, [0.3, 0.32, 0.36], 6);
    S.cone(x - 3.2, y + 4.4, z - 3.2, 0.5, 0.9, [1, 0.76, 0.24], 8); // vista lamp
  }
  void solid;
}

function relicPedestals(S, groundH, solid) {
  for (const [, x, z] of RELICS) {
    const y = groundH(x, z);
    S.mat = MAT.STONE;
    S.cyl(x, y, z, 1.05, 0.5, [0.6, 0.56, 0.5], 9);
    S.box(x, y + 1.05, z, 0.95, 1.1, 0.95, [0.68, 0.62, 0.54]);
    S.mat = MAT.EMISSIVE;
    S.box(x, y + 1.68, z, 1.15, 0.16, 1.15, [1, 0.76, 0.28]);
    solid(x, z, 1.15);
  }
}

function signposts(S, groundH) {
  // Painted wayfinding posts at the region junctions.
  const posts = [[66, 88], [12, 36], [-52, 96], [-24, -80], [96, 140], [-128, 104]];
  posts.forEach(([x, z], i) => {
    const y = groundH(x, z);
    S.mat = MAT.WOOD;
    S.cyl(x, y, z, 0.18, 4.6, DARKWOOD, 6);
    for (let b = 0; b < 3; b++) {
      S.mat = MAT.CLOTH;
      S.box(x + (b % 2 ? -1.15 : 1.15), y + 4.1 - b * 0.85, z, 2.5, 0.62, 0.14,
        JEWEL[(i + b * 3) % JEWEL.length], (i + b) * 0.5);
    }
    S.mat = MAT.EMISSIVE;
    S.cone(x, y + 4.6, z, 0.42, 0.8, [1, 0.8, 0.35], 7);
  });
}

export function buildSlice(S, groundH, solid) {
  gatewayArch(S, groundH, solid);
  cafeTerrace(S, groundH, solid);
  busStop(S, groundH, solid);
  streetFurniture(S, groundH, solid);
  suburb(S, groundH, solid);
  farm(S, groundH, solid);
  pierAndBoats(S, groundH, solid);
  shrineAndCairns(S, groundH, solid);
  viewpointDecks(S, groundH, solid);
  relicPedestals(S, groundH, solid);
  signposts(S, groundH);
  S.mat = MAT.GENERIC;
}

// ---------- dynamic slice life ----------
// Rotating farm windmill, sweeping lighthouse beam, monument fountain
// jets and the bobbing relic glow — small, cheap, always moving.
export function drawSliceDynamic(D, groundH, t, exploration, nightF) {
  const wx = -8, wz = 146, wy = groundH(wx, wz);
  D.mat = MAT.WOOD;
  D.cyl(wx, wy, wz, 0.5, 13, DARKWOOD, 7);                           // windmill mast
  D.box(wx, wy + 13.4, wz, 2.6, 2.2, 2.6, [0.72, 0.3, 0.22]);
  D.mat = MAT.CLOTH;
  for (let i = 0; i < 4; i++) {
    const a = t * 0.55 + i * 1.571;
    const bx = wx + Math.cos(a) * 3.4, by = wy + 13.4 + Math.sin(a) * 3.4;
    D.box(bx, by, wz + 1.7, 1.5, 5.6, 0.14, CREAM, -a + 1.571);
  }
  D.mat = MAT.EMISSIVE;
  const lx = -168, lz = 58, ly = groundH(lx, lz) + 27.8;
  const ba = t * 0.32;
  for (let i = 1; i <= 7; i++) {                                     // lighthouse beam
    const d = i * 6.5;
    const s = 0.8 + i * 0.55;
    D.box(lx + Math.sin(ba) * d, ly - i * 0.55, lz + Math.cos(ba) * d,
      s, s * 0.55, s, [1, 0.88, 0.5]);
  }
  for (let i = 0; i < 10; i++) {                                     // fountain jets
    const a = i / 10 * 6.283 + t * 0.25;
    for (let j = 1; j <= 3; j++) {
      const r = j * 1.35, h = 4.6 - j * j * 0.42 + Math.sin(t * 5 + i) * 0.18;
      D.mat = MAT.WATER;
      D.box(118 + Math.cos(a) * r, 1.4 + h, 92 + Math.sin(a) * r,
        0.3, 0.55, 0.3, [0.55, 0.9, 0.98]);
    }
  }
  if (exploration) {
    for (const r of exploration.relics) {
      if (r.got) continue;
      const y = groundH(r.x, r.z) + 2.75 + Math.sin(t * 2.6 + r.x) * 0.28;
      D.mat = MAT.EMISSIVE;
      D.cone(r.x, y, r.z, 0.62, 1.35, [0.45, 0.95, 0.85], 6);
      D.cone(r.x, y + 1.35, r.z, 0.62, -0.95, [1, 0.76, 0.28], 6);
    }
    for (const v of exploration.viewpoints) {
      if (v.seen) continue;
      const y = groundH(v.x, v.z) + 6.4 + Math.sin(t * 3 + v.z) * 0.5;
      D.mat = MAT.EMISSIVE;
      D.cone(v.x, y, v.z, 0.85, -2.0, [0.5, 0.9, 1], 7);
    }
  }
  void nightF;
  D.mat = MAT.GENERIC;
}
