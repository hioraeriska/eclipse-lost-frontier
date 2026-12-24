// Side activities that reward exploring off the golden route:
// the Frontier Checkpoint Run (drive or run five gates against the
// clock) and the explorer level ladder fed by quests, shards and kills.

export const RACE_GATES = [
  ['Solace Gate', 104, 62],
  ['Sky Bridge Gate', 8, 30],
  ['Palm Village Gate', -60, 105],
  ['Sunset Beach Gate', -138, 122],
  ['Ironport Finish', 118, 162],
];

export function createRace() {
  return { active: false, gate: 0, time: 0, best: 0, finished: 0 };
}

export function startRace(race) {
  race.active = true;
  race.gate = 0;
  race.time = 0;
  return RACE_GATES[0];
}

// Returns an event object when a gate is cleared, else null.
export function updateRace(race, dt, player) {
  if (!race.active) return null;
  race.time += dt;
  const [name, gx, gz] = RACE_GATES[race.gate];
  if (Math.hypot(player.x - gx, player.z - gz) > 11) return null;
  race.gate++;
  if (race.gate >= RACE_GATES.length) {
    race.active = false;
    race.finished++;
    const record = race.best === 0 || race.time < race.best;
    if (record) race.best = race.time;
    return { type: 'finish', name, time: race.time, record, gold: record ? 220 : 140 };
  }
  return { type: 'gate', name, next: RACE_GATES[race.gate], gate: race.gate, time: race.time };
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}

// Level ladder: each level needs more xp and sharpens the blade.
export function xpForLevel(level) {
  return 80 + (level - 1) * 65;
}

export function awardXp(state, amount) {
  state.xp += amount;
  let gained = 0;
  while (state.xp >= xpForLevel(state.level)) {
    state.xp -= xpForLevel(state.level);
    state.level++;
    gained++;
  }
  return gained;
}

export function bladePower(level) {
  return 21 + (level - 1) * 5;
}
