import { applySkin, createRace, runSmoke, snapshotState, startRace, stepRace } from './race.js';
import { drawFrame } from './paint.js';
import { attachInput, createInput, steerValue } from './controls.js';
import { RACE, SKINS } from './palette.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot') || 'live';
const input = createInput();
let state = createRace();

function setSpeed(value) {
  state.player.speed = value;
  state.player.topSpeed = Math.max(state.player.topSpeed || 0, value);
}

function primeShot(name) {
  state = createRace(20261203, 2);
  const track = state.track;
  if (name === 'garage') {
    state.player.z = track.trackLength * 0.16;
    state.player.x = -0.12;
    setSpeed(9200);
    state.rivals[0].z = state.player.z + 1600;
    state.rivals[0].x = -0.5;
    state.rivals[1].z = state.player.z + 2600;
    state.rivals[1].x = 0.45;
    return;
  }
  if (name === 'title') {
    state.phase = 'racing';
    state.player.z = track.trackLength * 0.16;
    state.player.x = -0.12;
    setSpeed(9200);
    state.rivals[0].z = state.player.z + 1600;
    state.rivals[0].x = -0.5;
    state.rivals[1].z = state.player.z + 2600;
    state.rivals[1].x = 0.45;
    return;
  }
  if (name === 'start') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    state.message = '3';
    state.messageTimer = 1;
    return;
  }
  state.phase = 'racing';
  state.message = '';
  state.messageTimer = 0;
  if (name === 'cover' || name === 'gameplay' || name === 'pause') {
    state.player.z = track.trackLength * 1.16;
    state.player.x = -0.18;
    state.player.lap = 2;
    setSpeed(10500);
    state.player.boost = 0.8;
    state.player.driftCharge = 0.82;
    state.time = 42.18;
    state.player.lapStartTime = 18.2;
    state.player.bestLapTime = 37.42;
    state.player.lastLapTime = 38.06;
    state.player.driftScore = 420;
    state.rivals[0].z = state.player.z + 1600;
    state.rivals[0].x = -0.5;
    state.rivals[1].z = state.player.z + 2600;
    state.rivals[1].x = 0.45;
    state.rivals[2].z = state.player.z + 3600;
    state.rivals[2].x = -0.15;
    state.rivals[3].z = state.player.z - 800;
    state.rivals[3].x = 0.3;
    state.rivals[4].z = state.player.z - 1600;
    state.rivals[4].x = -0.4;
    state.rivals[5].z = state.player.z - 2400;
    state.rivals[5].x = 0.55;
    state.rivals[6].z = state.player.z - 3200;
    state.rivals[6].x = -0.2;
    if (name === 'pause') state.paused = true;
  } else if (name === 'drift') {
    state.player.z = track.trackLength * 1.38;
    state.player.x = 0.34;
    state.player.lap = 2;
    setSpeed(9200);
    state.player.drift = 0.82;
    state.player.driftCharge = 0.66;
    state.player.driftScore = 1320;
    state.time = 67.4;
    state.player.lapStartTime = 29.1;
    state.player.bestLapTime = 36.88;
    state.player.lastLapTime = 37.51;
    state.rivals[0].z = state.player.z + 1500;
    state.rivals[0].x = -0.2;
    state.rivals[1].z = state.player.z + 2400;
    state.rivals[1].x = -0.15;
    state.rivals[2].z = state.player.z + 3400;
    state.rivals[2].x = 0.5;
    state.rivals[3].z = state.player.z - 700;
    state.rivals[3].x = -0.3;
    state.rivals[4].z = state.player.z - 1500;
    state.rivals[4].x = 0.4;
    state.rivals[5].z = state.player.z - 2300;
    state.rivals[5].x = -0.55;
    state.rivals[6].z = state.player.z - 3100;
    state.rivals[6].x = 0.2;
  } else if (name === 'pack') {
    state.player.z = track.trackLength * 1.58;
    state.player.x = 0.08;
    state.player.lap = 2;
    setSpeed(8600);
    state.player.driftCharge = 0.48;
    state.time = 88.7;
    state.player.lapStartTime = 50.2;
    state.player.bestLapTime = 36.2;
    state.player.lastLapTime = 36.74;
    state.player.driftScore = 980;
    const offsets = [900, 1500, 2200, 3000, -700, -1400, -2100];
    const lanes = [-0.55, -0.2, 0.2, 0.5, -0.35, 0.25, -0.6];
    state.rivals.forEach((rival, i) => {
      rival.z = state.player.z + offsets[i];
      rival.x = lanes[i];
    });
  } else if (name === 'finish') {
    state.phase = 'finished';
    state.time = 104.72;
    state.player.z = track.trackLength * RACE.laps + 80;
    state.player.finished = true;
    state.player.finishTime = 104.72;
    state.player.bestLapTime = 33.86;
    state.player.lastLapTime = 34.41;
    state.player.driftScore = 2460;
    state.player.topSpeed = 11800;
    state.player.speed = 0;
    state.rivals.forEach((rival, i) => {
      rival.z = track.trackLength * RACE.laps - (i + 1) * 1400;
      rival.finished = i < 2;
      rival.finishTime = i < 2 ? 105.38 + i * 0.67 : null;
      rival.speed = 0;
    });
  }
}

primeShot(shotName);

function reset() {
  state = createRace(20261203, state.skinIndex || 0);
}

function onConfirm() {
  if (shotName !== 'live') return;
  if (state.phase === 'garage') startRace(state);
  else if (state.phase === 'finished') reset();
  else if (state.paused) reset();
}

attachInput(canvas, input, onConfirm);

window.addEventListener('keydown', (event) => {
  if (shotName !== 'live') return;
  if (state.phase === 'garage') {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') applySkin(state, (state.skinIndex || 0) - 1);
    if (event.code === 'ArrowRight' || event.code === 'KeyD') applySkin(state, (state.skinIndex || 0) + 1);
    return;
  }
  if ((event.code === 'Escape' || event.code === 'KeyP') && (state.phase === 'racing' || state.phase === 'countdown')) {
    state.paused = !state.paused;
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shotName === 'live') stepRace(state, input, dt);
  drawFrame(ctx, state, { steer: steerValue(input), brake: input.down, title: shotName === 'title' });
  if (shotName === 'live') window.requestAnimationFrame(frame);
}

window.auroraGp = {
  get state() { return state; },
  smoke() { return runSmoke(); },
  snapshot() { return snapshotState(state); },
  skins: SKINS.map((skin) => skin.name),
  chooseSkin(index) { return applySkin(state, index).name; },
  togglePause() { state.paused = !state.paused; return state.paused; },
};

drawFrame(ctx, state, { steer: shotName === 'drift' ? 1 : 0, brake: false, title: shotName === 'title' });
if (shotName === 'live') window.requestAnimationFrame(frame);
window.__auroraReady = true;
