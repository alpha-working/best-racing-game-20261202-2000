// Aurora Coast GP shared constants: viewport geometry, race tuning,
// paint colors, the player car, its garage skins, and the rival field.
// The small math helpers at the bottom are used by every other module.

export const VIEW = {
  width: 1280,
  height: 720,
  horizon: 316,
  cameraHeight: 1160,
  cameraDepth: 0.84,
  roadWidth: 2200,
  segmentLength: 180,
  drawDistance: 92,
  fogDensity: 0.011,
};

export const RACE = {
  laps: 3,
  maxSpeed: 12100,
  accel: 4550,
  brake: 7900,
  coast: 880,
  offRoadDecel: 5400,
  offRoadLimit: 3600,
  steerRate: 2.42,
  centrifugal: 0.3,
  driftChargeRate: 0.95,
  boostSpeed: 14400,
};

export const PALETTE = {
  skyTop: '#17245f',
  skyMid: '#6d3f96',
  skyLow: '#ff9a5c',
  sun: '#ffd66e',
  sea: '#177e9c',
  sand: '#e8b06a',
  grassA: '#2fa35c',
  grassB: '#278a4b',
  roadA: '#3b404b',
  roadB: '#333945',
  rumbleA: '#f8fafc',
  rumbleB: '#dc2645',
  lane: '#fff3c4',
  accent: '#ffd23f',
  cyan: '#35d3ff',
  magenta: '#ff4fd8',
  ink: 'rgba(4,7,20,0.94)',
};

export const PLAYER = {
  name: 'YOU',
  team: 'Aurora Works',
  color: '#00b7ff',
  accent: '#ffd23f',
  style: 'dart',
};

// Garage skins: picking one repaints the player car and swaps its body style.
export const SKINS = [
  { name: 'AZURE DART', color: '#00b7ff', accent: '#ffd23f', style: 'dart' },
  { name: 'CRIMSON WING', color: '#ff4d6d', accent: '#ffe45e', style: 'wing' },
  { name: 'VIOLET RETRO', color: '#b388ff', accent: '#12002f', style: 'retro' },
  { name: 'LIME TOURER', color: '#80ed99', accent: '#073b4c', style: 'tourer' },
  { name: 'SUNSET RACER', color: '#fb8500', accent: '#1d3557', style: 'racer' },
  { name: 'PINK BUBBLE', color: '#ff8fab', accent: '#ffffff', style: 'bubble' },
];

// Rival drivers, fastest first. Skill scales each car's target pace.
export const RIVALS = [
  { name: 'VESK', team: 'Harbor Union', color: '#ff4d6d', accent: '#ffe45e', skill: 0.966, lane: -0.42, style: 'wing' },
  { name: 'MIRA', team: 'Velora Rosa', color: '#ff8fab', accent: '#ffffff', skill: 0.955, lane: 0.38, style: 'bubble' },
  { name: 'OTTO', team: 'Kranz Motorsport', color: '#4cc9f0', accent: '#0b132b', skill: 0.946, lane: -0.12, style: 'wedge' },
  { name: 'JUNO', team: 'Polar Line', color: '#80ed99', accent: '#073b4c', skill: 0.936, lane: 0.58, style: 'tourer' },
  { name: 'SABLE', team: 'Night Ferry GP', color: '#b388ff', accent: '#12002f', skill: 0.926, lane: -0.62, style: 'retro' },
  { name: 'RUI', team: 'Costa Verde', color: '#ffb703', accent: '#3d348b', skill: 0.916, lane: 0.08, style: 'racer' },
  { name: 'KODA', team: 'Ember Works', color: '#fb8500', accent: '#1d3557', skill: 0.905, lane: -0.28, style: 'wing' },
];

export function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOut(a, b, t) {
  const eased = -Math.cos(t * Math.PI) / 2 + 0.5;
  return a + (b - a) * eased;
}

export function overlap(x1, w1, x2, w2, percent = 1) {
  const half1 = (w1 * percent) / 2;
  const half2 = (w2 * percent) / 2;
  const separated = x1 + half1 < x2 - half2 || x1 - half1 > x2 + half2;
  return !separated;
}

// Deterministic linear congruential generator so every run replays identically.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function shade(hex, amount) {
  const numeric = parseInt(String(hex).replace('#', ''), 16);
  if (!Number.isFinite(numeric)) return hex;
  const red = clamp(((numeric >> 16) & 255) + amount, 0, 255);
  const green = clamp(((numeric >> 8) & 255) + amount, 0, 255);
  const blue = clamp((numeric & 255) + amount, 0, 255);
  return `rgb(${Math.round(red)},${Math.round(green)},${Math.round(blue)})`;
}
