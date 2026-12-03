import { RACE, VIEW } from './config.js';
import { attachInput, createInput, steerValue } from './input.js';
import { drawFrame } from './render.js';
import { autoInput, createRace, runSmoke, snapshotState, stepRace } from './sim.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) document.body.classList.add('shot');
let state = createRace(20261203);
let title = !shot;
const input = createInput();

function startRace() {
  state = createRace(20261203);
  title = false;
}

attachInput(canvas, input, startRace);

function advance(seconds, useAuto = true) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) stepRace(state, useAuto ? autoInput(state) : input, 1 / 60);
}

function setShotScene(name) {
  title = false;
  state = createRace(20261203);
  state.phase = 'racing';
  state.countdown = 0;
  state.messageTimer = 0;
  if (name === 'cover') {
    const finishZ = state.track.trackLength * RACE.laps;
    state.player.z = finishZ - 5200;
    state.player.x = -0.18;
    state.player.speed = 9800;
    state.player.lap = RACE.laps;
    state.time = 36.8;
    state.message = 'FINAL LAP';
    state.messageTimer = 1;
    const grid = [4200, 3600, 3000, -700, -1200, -1700, -2200];
    const coverLanes = [-0.52, 0.56, 0.16, -0.3, 0.3, -0.62, 0.62];
    state.rivals.forEach((rival, i) => {
      rival.z = state.player.z + grid[i];
      rival.x = coverLanes[i];
      rival.speed = 9400 + i * 90;
    });
  } else if (name === 'drift') {
    advance(19, true);
    state.rivals[0].z = state.player.z + 2100;
    state.rivals[0].x = -0.35;
    state.rivals[1].z = state.player.z + 3300;
    state.rivals[1].x = 0.42;
    state.player.drift = 0.92;
    state.player.driftCharge = 0.86;
    state.player.speed = Math.max(state.player.speed, 9100);
    state.message = 'DRIFT!';
    state.messageTimer = 1;
    state.particles = [
      { x: -120, y: 18, r: 18, life: 0.8, kind: 'smoke' },
      { x: 118, y: 12, r: 14, life: 0.9, kind: 'spark' },
      { x: -70, y: 28, r: 12, life: 0.7, kind: 'smoke' },
    ];
  } else if (name === 'pack') {
    advance(27, true);
    state.rivals[0].z = state.player.z + 2700;
    state.rivals[0].x = -0.48;
    state.rivals[1].z = state.player.z + 3700;
    state.rivals[1].x = 0.3;
    state.rivals[2].z = state.player.z + 4900;
    state.rivals[2].x = -0.08;
    state.rivals[3].z = state.player.z + 6300;
    state.rivals[3].x = 0.52;
    state.player.boost = 0.9;
    state.player.speed = Math.max(state.player.speed, 11200);
    state.message = 'LAP 2';
    state.messageTimer = 1;
  } else if (name === 'finish') {
    const result = runSmoke(20261203);
    state = createRace(20261203);
    let guard = 0;
    while (!state.player.finished && guard < 60 * 240) {
      stepRace(state, autoInput(state), 1 / 60);
      guard += 1;
    }
    state.phase = 'finished';
    state.message = 'FINISH';
    state.messageTimer = 2;
    state.smokeResult = result;
  } else if (name === 'title') {
    title = true;
    advance(2, true);
  }
}

if (shot) {
  setShotScene(shot);
  drawFrame(ctx, state, { title, steer: shot === 'drift' ? 1 : 0, brake: shot === 'drift' });
  document.title = `solaris-ready-${shot}`;
  window.__solaris = { state, snapshot: snapshotState(state), smoke: runSmoke(20261203) };
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.08, (now - last) / 1000);
    last = now;
    if (!title) {
      accumulator += elapsed;
      while (accumulator >= 1 / 60) {
        stepRace(state, input, 1 / 60);
        accumulator -= 1 / 60;
      }
    }
    drawFrame(ctx, state, { title, steer: steerValue(input), brake: input.down });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR') startRace();
  if (event.code === 'Enter' && state.player.finished) startRace();
});

export { RACE };
