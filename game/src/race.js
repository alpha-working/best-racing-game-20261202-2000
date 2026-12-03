// Race simulation for Aurora Coast GP: garage skin choice, the countdown,
// player and rival movement, drifting into boost, lap timing, standings,
// and the deterministic autopilot used by the smoke check.

import { PLAYER, RACE, RIVALS, SKINS, clamp, overlap, seededRandom } from './palette.js';
import { buildTrack, segmentAt } from './course.js';

export function applySkin(state, index) {
  const wrapped = ((index % SKINS.length) + SKINS.length) % SKINS.length;
  const skin = SKINS[wrapped];
  state.skinIndex = wrapped;
  state.player.color = skin.color;
  state.player.accent = skin.accent;
  state.player.style = skin.style;
  return skin;
}

export function startRace(state) {
  state.phase = 'countdown';
  state.countdown = 3.2;
  state.message = '3';
  state.messageTimer = 0;
  state.paused = false;
  return state;
}

export function createRace(seed = 20261203, skinIndex = 0) {
  const track = buildTrack();
  const rand = seededRandom(seed);
  const rivals = RIVALS.map((rival, i) => ({
    ...rival,
    id: `rival-${i}`,
    z: 1400 + (7 - i) * 520 + rand() * 70,
    x: rival.lane,
    speed: 0,
    finished: false,
    finishTime: null,
    wobble: rand() * Math.PI * 2,
  }));
  const state = {
    track,
    seed,
    time: 0,
    countdown: 3.2,
    phase: 'garage',
    paused: false,
    skinIndex: 0,
    player: {
      ...PLAYER,
      id: 'player',
      z: 0,
      x: 0,
      speed: 0,
      lap: 1,
      finished: false,
      finishTime: null,
      drift: 0,
      driftCharge: 0,
      boost: 0,
      scrape: 0,
      offRoad: false,
      lapStartTime: 0,
      lastLapTime: null,
      bestLapTime: null,
      driftScore: 0,
      topSpeed: 0,
    },
    rivals,
    events: [],
    message: '3',
    messageTimer: 0,
    particles: [],
  };
  applySkin(state, skinIndex);
  return state;
}

function lapOf(state, car) {
  return Math.min(RACE.laps, Math.floor(car.z / state.track.trackLength) + 1);
}

function progressOf(state, car) {
  return car.z / (state.track.trackLength * RACE.laps);
}

export function standings(state) {
  return [state.player, ...state.rivals]
    .map((car) => ({ car, distance: car.z, lap: lapOf(state, car), progress: progressOf(state, car) }))
    .sort((a, b) => b.distance - a.distance);
}

export function playerPosition(state) {
  return standings(state).findIndex((row) => row.car.id === 'player') + 1;
}

function rivalPace(state, rival) {
  const ahead = segmentAt(state.track, rival.z + 950);
  const curvePenalty = Math.abs(ahead.curve) * 600;
  const gap = state.player.z - rival.z;
  const rubber = clamp(gap * 0.014, -520, 520);
  return clamp(RACE.maxSpeed * rival.skill - curvePenalty + rubber, 4200, RACE.maxSpeed);
}

function moveRival(state, rival, dt) {
  if (rival.finished) return;
  const seg = segmentAt(state.track, rival.z);
  const target = rivalPace(state, rival);
  const accel = rival.speed < target ? 3650 : 5200;
  rival.speed += clamp(target - rival.speed, -accel * dt, accel * dt);
  rival.wobble += dt * 1.65;
  const desiredX = clamp(rival.lane + Math.sin(rival.wobble) * 0.08 - seg.curve * 0.024, -0.82, 0.82);
  rival.x += clamp(desiredX - rival.x, -dt * 0.9, dt * 0.9);
  rival.z += rival.speed * dt;
  if (rival.z >= state.track.trackLength * RACE.laps && !rival.finished) {
    rival.finished = true;
    rival.finishTime = state.time;
  }
}

function movePlayer(state, input, dt) {
  const p = state.player;
  if (p.finished) return;
  const seg = segmentAt(state.track, p.z);
  const speedPercent = p.speed / RACE.maxSpeed;
  const dx = dt * RACE.steerRate * (0.35 + speedPercent);
  const startX = p.x;

  if (input.left) p.x -= dx;
  if (input.right) p.x += dx;
  p.x -= dx * speedPercent * seg.curve * RACE.centrifugal;

  const drifting = input.drift && p.speed > 4200 && (input.left || input.right);
  if (drifting) {
    p.drift = clamp(p.drift + dt * 3.2, 0, 1);
    p.driftCharge = clamp(p.driftCharge + dt * RACE.driftChargeRate, 0, 1);
    p.driftScore += dt * (48 + 180 * p.drift) * speedPercent;
    p.x += (input.left ? -1 : 1) * dt * 0.55;
    state.events.push({ type: 'drift', x: p.x, z: p.z, strength: p.drift });
  } else {
    if (p.driftCharge > 0.35 && p.drift > 0.25) {
      p.boost = Math.max(p.boost, 0.7 + p.driftCharge);
      state.events.push({ type: 'boost', x: p.x, z: p.z, strength: p.driftCharge });
    }
    p.drift = clamp(p.drift - dt * 4.5, 0, 1);
    p.driftCharge = clamp(p.driftCharge - dt * 1.8, 0, 1);
  }

  p.offRoad = Math.abs(p.x) > 1;
  if (input.up) p.speed += RACE.accel * dt;
  else if (input.down) p.speed -= RACE.brake * dt;
  else p.speed -= RACE.coast * dt;
  if (p.boost > 0) {
    p.speed += 5350 * dt;
    p.boost -= dt;
  }
  if (p.offRoad && p.speed > RACE.offRoadLimit) p.speed -= RACE.offRoadDecel * dt;

  for (const rival of state.rivals) {
    const dz = rival.z - p.z;
    if (Math.abs(dz) < 360 && overlap(p.x, 0.62, rival.x, 0.62, 0.82)) {
      p.speed = Math.min(p.speed, rival.speed + 500);
      p.x += p.x < rival.x ? -0.035 : 0.035;
      p.scrape = 1;
      state.events.push({ type: 'scrape', x: p.x, z: p.z, strength: 1 });
    }
  }

  p.x = clamp(p.x, -2.15, 2.15);
  p.speed = clamp(p.speed, 0, p.boost > 0 ? RACE.boostSpeed : RACE.maxSpeed);
  p.topSpeed = Math.max(p.topSpeed || 0, p.speed);
  const previousLap = p.lap;
  p.z += p.speed * dt;
  p.lap = lapOf(state, p);
  if (p.lap > previousLap) {
    const lapTime = state.time - (p.lapStartTime || 0);
    p.lastLapTime = lapTime;
    p.bestLapTime = p.bestLapTime === null ? lapTime : Math.min(p.bestLapTime, lapTime);
    p.lapStartTime = state.time;
  }
  if (Math.abs(p.x - startX) > 0.001 && p.speed > 6500) {
    state.events.push({ type: 'skid', x: p.x, z: p.z, strength: speedPercent });
  }
  if (p.z >= state.track.trackLength * RACE.laps && !p.finished) {
    p.finished = true;
    p.finishTime = state.time;
    state.phase = 'finished';
    state.message = 'FINISH';
    state.messageTimer = 3;
  }
}

export function stepRace(state, input = {}, dt = 1 / 60) {
  state.events = [];
  if (state.phase === 'garage' || state.paused) return state;
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    state.message = state.countdown > 2.2 ? '3' : state.countdown > 1.2 ? '2' : state.countdown > 0.2 ? '1' : 'GO!';
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.message = 'GO!';
      state.messageTimer = 1.1;
    }
    return state;
  }
  if (state.phase === 'finished') {
    state.messageTimer -= dt;
    return state;
  }
  state.time += dt;
  state.messageTimer -= dt;
  movePlayer(state, input, dt);
  for (const rival of state.rivals) moveRival(state, rival, dt);
  const lap = state.player.lap;
  if (lap > 1 && state.messageTimer <= 0 && !state.player.finished) {
    state.message = lap === RACE.laps ? 'FINAL LAP' : `LAP ${lap}`;
    state.messageTimer = 1.4;
  }
  return state;
}

export function autoInput(state) {
  const p = state.player;
  const ahead = segmentAt(state.track, p.z + 1450);
  const targetX = clamp(-ahead.curve * 0.16, -0.55, 0.55);
  const braking = Math.abs(ahead.curve) > 4.4 && p.speed > 8400;
  return {
    up: !braking,
    down: braking,
    left: p.x > targetX + 0.05,
    right: p.x < targetX - 0.05,
    drift: Math.abs(ahead.curve) > 3.4 && p.speed > 6900,
  };
}

export function runSmoke(seed = 20261203, maxSteps = 60 * 240) {
  const state = createRace(seed);
  startRace(state);
  let steps = 0;
  while (!state.player.finished && steps < maxSteps) {
    stepRace(state, autoInput(state), 1 / 60);
    steps += 1;
  }
  const table = standings(state).map((row, index) => ({
    position: index + 1,
    name: row.car.name,
    distance: Math.round(row.distance),
    finished: Boolean(row.car.finished),
    finishTime: row.car.finishTime === null ? null : Number(row.car.finishTime.toFixed(3)),
  }));
  return {
    finished: state.player.finished,
    steps,
    time: Number(state.time.toFixed(3)),
    playerPosition: playerPosition(state),
    playerLap: state.player.lap,
    standings: table,
  };
}

export function snapshotState(state) {
  return JSON.stringify({
    time: Number(state.time.toFixed(6)),
    phase: state.phase,
    paused: Boolean(state.paused),
    skinIndex: state.skinIndex || 0,
    skin: SKINS[state.skinIndex || 0].name,
    player: {
      z: Number(state.player.z.toFixed(3)),
      x: Number(state.player.x.toFixed(6)),
      speed: Number(state.player.speed.toFixed(3)),
      lap: state.player.lap,
      finished: state.player.finished,
      driftScore: Number((state.player.driftScore || 0).toFixed(3)),
      topSpeed: Number((state.player.topSpeed || 0).toFixed(3)),
      lastLapTime: state.player.lastLapTime === null ? null : Number(state.player.lastLapTime.toFixed(3)),
      bestLapTime: state.player.bestLapTime === null ? null : Number(state.player.bestLapTime.toFixed(3)),
    },
    rivals: state.rivals.map((r) => ({
      name: r.name,
      z: Number(r.z.toFixed(3)),
      x: Number(r.x.toFixed(6)),
      speed: Number(r.speed.toFixed(3)),
      finished: r.finished,
    })),
    position: playerPosition(state),
  });
}
