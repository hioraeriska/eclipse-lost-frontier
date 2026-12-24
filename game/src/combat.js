// Frontier combat: Umbra hounds stalk the wilds, iron sentinels guard
// the port, and the Eclipse Warden waits at the observatory. Enemies
// patrol, chase, bite and can be driven off with the frontier blade.
// This module owns enemy state and rules; the renderer only draws it.

const PACKS = [
  // kind, name, home x, home z, hp, speed, bite, reward gold, xp, scale, coat
  ['hound', 'Umbra Hound', -70, -20, 42, 8.6, 7, 18, 22, 1, [0.16, 0.15, 0.22]],
  ['hound', 'Umbra Hound', -96, -58, 42, 8.6, 7, 18, 22, 1, [0.2, 0.17, 0.26]],
  ['hound', 'Umbra Hound', -34, -96, 48, 9.0, 8, 20, 26, 1.05, [0.16, 0.15, 0.22]],
  ['hound', 'Umbra Hound', -128, 84, 48, 9.0, 8, 20, 26, 1.05, [0.23, 0.19, 0.3]],
  ['hound', 'Umbra Hound', 30, -44, 54, 9.4, 9, 24, 30, 1.1, [0.16, 0.15, 0.22]],
  ['hound', 'Umbra Hound', 66, 30, 54, 9.4, 9, 24, 30, 1.1, [0.2, 0.17, 0.26]],
  ['sentinel', 'Iron Sentinel', 96, 150, 85, 6.4, 12, 45, 55, 1.25, [0.42, 0.46, 0.54]],
  ['sentinel', 'Iron Sentinel', 142, 178, 85, 6.4, 12, 45, 55, 1.25, [0.38, 0.42, 0.5]],
  ['sentinel', 'Iron Sentinel', -156, 44, 95, 6.8, 13, 55, 65, 1.3, [0.42, 0.46, 0.54]],
  ['warden', 'ECLIPSE WARDEN', -104, -156, 320, 7.6, 18, 300, 260, 1.9, [0.1, 0.08, 0.16]],
];

export function createEnemies() {
  return PACKS.map(([kind, name, x, z, hp, speed, bite, gold, xp, scale, coat], i) => ({
    id: i, kind, name, x, z, home: [x, z], hp, maxHp: hp, speed, bite,
    gold, xp, scale, coat, yaw: i * 1.7, phase: i * 2.3, state: 'patrol',
    tx: x, tz: z, wait: i % 3, biteCd: 0, flash: 0, respawn: 0, dead: false,
  }));
}

// Advance every living enemy one step. `hooks` reports bite damage and
// kills back to the main game so HUD/audio stay in one place.
export function updateEnemies(enemies, dt, player, hooks) {
  for (const e of enemies) {
    if (e.flash > 0) e.flash -= dt;
    if (e.dead) {
      if (e.kind !== 'warden') {
        e.respawn -= dt;
        if (e.respawn <= 0) {
          e.dead = false; e.hp = e.maxHp;
          e.x = e.home[0]; e.z = e.home[1]; e.state = 'patrol';
        }
      }
      continue;
    }
    const dx = player.x - e.x, dz = player.z - e.z;
    const dist = Math.hypot(dx, dz);
    const aggro = e.kind === 'warden' ? 62 : 40;
    if (player.driving) e.state = dist < aggro ? 'chase' : 'patrol';
    else if (dist < aggro) e.state = 'chase';
    else if (dist > aggro * 1.9) e.state = 'patrol';

    if (e.state === 'chase') {
      e.yaw = Math.atan2(dx, dz);
      const reach = 2.6 * e.scale;
      if (dist > reach) {
        e.x += Math.sin(e.yaw) * e.speed * dt;
        e.z += Math.cos(e.yaw) * e.speed * dt;
        e.phase += dt * 11;
      } else {
        e.biteCd -= dt;
        if (e.biteCd <= 0 && !player.driving) {
          e.biteCd = e.kind === 'warden' ? 1.1 : 1.45;
          e.phase += 2.2; // lunge tell
          hooks.onBite(e);
        }
      }
    } else {
      const dHome = Math.hypot(e.tx - e.x, e.tz - e.z);
      if (dHome < 1.6) {
        e.wait -= dt;
        if (e.wait <= 0) {
          const a = (e.id * 2.399 + e.phase) % 6.283; // golden-angle wander, deterministic
          e.tx = e.home[0] + Math.cos(a) * 15;
          e.tz = e.home[1] + Math.sin(a) * 15;
          e.wait = 2.5 + (e.id % 4);
        }
      } else {
        e.yaw = Math.atan2(e.tx - e.x, e.tz - e.z);
        e.x += Math.sin(e.yaw) * e.speed * 0.32 * dt;
        e.z += Math.cos(e.yaw) * e.speed * 0.32 * dt;
        e.phase += dt * 6;
      }
    }
  }
}

// One blade swing: hits every enemy inside a frontal arc. Returns the
// list of enemies struck so the caller can award gold/xp and play audio.
export function swingBlade(enemies, player, power) {
  const struck = [];
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.x - player.x, dz = e.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 5.2 * e.scale + 1.6) continue;
    let turn = Math.atan2(dx, dz) - player.yaw;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    if (Math.abs(turn) > 1.25 && dist > 2.4) continue;
    e.hp -= power;
    e.flash = 0.22;
    e.state = 'chase';
    const kb = e.kind === 'warden' ? 0.6 : 2.4;
    e.x += Math.sin(Math.atan2(dx, dz)) * kb;
    e.z += Math.cos(Math.atan2(dx, dz)) * kb;
    if (e.hp <= 0) {
      e.dead = true;
      e.respawn = 75;
      struck.push({ enemy: e, killed: true });
    } else {
      struck.push({ enemy: e, killed: false });
    }
  }
  return struck;
}

export function nearestThreat(enemies, player, range = 80) {
  let best = null, bd = range;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - player.x, e.z - player.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best ? { enemy: best, dist: bd } : null;
}
