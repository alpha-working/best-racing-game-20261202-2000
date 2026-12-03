export const VIEW = {
  width: 1280,
  height: 720,
  horizon: 318,
  cameraHeight: 1180,
  cameraDepth: 0.84,
  roadWidth: 2200,
  segmentLength: 180,
  drawDistance: 86,
  fogDensity: 0.012,
};

export const RACE = {
  laps: 3,
  maxSpeed: 11800,
  accel: 4300,
  brake: 7600,
  coast: 900,
  offRoadDecel: 5200,
  offRoadLimit: 3600,
  steerRate: 2.35,
  centrifugal: 0.31,
  driftChargeRate: 0.9,
  boostSpeed: 13900,
};

export const PALETTE = {
  skyTop: '#1b2a6b',
  skyMid: '#7a3f8f',
  skyLow: '#ff9a5c',
  sun: '#ffd66e',
  sea: '#1d7f9e',
  sand: '#e8b06a',
  grassA: '#2e9e57',
  grassB: '#278a4b',
  roadA: '#3a3f4a',
  roadB: '#343945',
  rumbleA: '#f4f4f4',
  rumbleB: '#d92b3a',
  lane: '#f7f3d0',
  hudInk: '#ffffff',
  hudPanel: 'rgba(8, 12, 28, 0.78)',
  accent: '#ffd23f',
  cyan: '#35d3ff',
  magenta: '#ff4fd8',
};

export const RIVALS = [
  { name: 'VESK', team: 'Harbor Union', color: '#ff4d6d', accent: '#ffe45e', skill: 0.985, lane: -0.42 },
  { name: 'MIRA', team: 'Velora Rosa', color: '#ff8fab', accent: '#ffffff', skill: 0.972, lane: 0.38 },
  { name: 'OTTO', team: 'Kranz Motorsport', color: '#4cc9f0', accent: '#0b132b', skill: 0.961, lane: -0.12 },
  { name: 'JUNO', team: 'Polar Line', color: '#80ed99', accent: '#073b4c', skill: 0.949, lane: 0.58 },
  { name: 'SABLE', team: 'Night Ferry GP', color: '#b388ff', accent: '#12002f', skill: 0.94, lane: -0.62 },
  { name: 'RUI', team: 'Costa Verde', color: '#ffb703', accent: '#3d348b', skill: 0.929, lane: 0.08 },
  { name: 'KODA', team: 'Ember Works', color: '#fb8500', accent: '#1d3557', skill: 0.918, lane: -0.28 },
];

export const PLAYER = {
  name: 'YOU',
  team: 'Solaris Works',
  color: '#00c2ff',
  accent: '#ffd23f',
};

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}

export function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

export function overlap(x1, w1, x2, w2, percent = 1) {
  const half1 = (w1 * percent) / 2;
  const half2 = (w2 * percent) / 2;
  return !(x1 + half1 < x2 - half2 || x1 - half1 > x2 + half2);
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
