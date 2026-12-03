import { VIEW, easeInOut, seededRandom } from './config.js';

const SPRITE_KINDS = ['palm', 'lamp', 'billboard', 'container', 'tireStack', 'grandstand', 'lighthouse', 'crane', 'crowd', 'sign'];

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segments), z: n * VIEW.segmentLength }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * VIEW.segmentLength }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    color: Math.floor(n / 3) % 2,
  });
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * VIEW.segmentLength;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n += 1) addSegment(segments, easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n += 1) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n += 1) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

function addStraight(segments, num, y = 0) {
  addRoad(segments, num, num, num, 0, y);
}

function addCurve(segments, num, curve, y = 0) {
  addRoad(segments, num, num, num, curve, y);
}

function addHill(segments, num, y) {
  addRoad(segments, num, num, num, 0, y);
}

function addSCurves(segments) {
  addRoad(segments, 18, 18, 18, -3.2, 4);
  addRoad(segments, 18, 18, 18, 3.4, -3);
  addRoad(segments, 16, 16, 16, -4.6, 2);
  addRoad(segments, 16, 16, 16, 4.8, -2);
}

function decorate(segments) {
  const rand = seededRandom(20261203);
  for (let n = 8; n < segments.length; n += 1) {
    const seg = segments[n];
    const side = n % 2 === 0 ? -1 : 1;
    if (n % 5 === 0) seg.sprites.push({ kind: 'palm', offset: side * (1.25 + rand() * 0.5), scale: 0.9 + rand() * 0.5 });
    if (n % 7 === 0) seg.sprites.push({ kind: 'lamp', offset: -side * 1.18, scale: 1 });
    if (n % 17 === 0) seg.sprites.push({ kind: 'billboard', offset: side * 1.65, scale: 1.15, label: ['VOLTA', 'NOVA TIRES', 'ORBIT COLA', 'KAIJU OIL'][Math.floor(rand() * 4)] });
    if (n % 23 === 0) seg.sprites.push({ kind: 'container', offset: -side * 1.8, scale: 1.2, label: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2'][Math.floor(rand() * 4)] });
    if (n % 29 === 0) seg.sprites.push({ kind: 'tireStack', offset: side * 1.12, scale: 0.9 });
    if (n % 41 === 0) seg.sprites.push({ kind: 'crowd', offset: -side * 1.45, scale: 1.1 });
    if (n % 53 === 0) seg.sprites.push({ kind: 'sign', offset: side * 1.3, scale: 1, label: seg.curve > 1 ? '>>>' : seg.curve < -1 ? '<<<' : 'GP' });
  }
  const start = segments[4];
  start.sprites.push({ kind: 'grandstand', offset: -1.75, scale: 1.5 });
  start.sprites.push({ kind: 'grandstand', offset: 1.75, scale: 1.5 });
  segments[120].sprites.push({ kind: 'lighthouse', offset: 2.1, scale: 1.7 });
  segments[210].sprites.push({ kind: 'crane', offset: -2.0, scale: 1.6 });
  segments[300].sprites.push({ kind: 'lighthouse', offset: -2.0, scale: 1.4 });
}

export function buildTrack() {
  const segments = [];
  addStraight(segments, 16, 0);
  addCurve(segments, 22, 2.2, 6);
  addHill(segments, 18, 12);
  addCurve(segments, 24, -3.6, -8);
  addSCurves(segments);
  addCurve(segments, 26, 5.2, 5);
  addStraight(segments, 20, -6);
  addCurve(segments, 28, -5.8, 3);
  addHill(segments, 20, -14);
  addCurve(segments, 24, 3.1, 8);
  addStraight(segments, 18, -7);
  decorate(segments);
  const trackLength = segments.length * VIEW.segmentLength;
  return { segments, trackLength, segmentCount: segments.length };
}

export function segmentAt(track, z) {
  const index = Math.floor(z / VIEW.segmentLength) % track.segmentCount;
  return track.segments[(index + track.segmentCount) % track.segmentCount];
}

export function percentRemaining(z, segmentLength = VIEW.segmentLength) {
  return (z % segmentLength) / segmentLength;
}

export function increase(start, increment, max) {
  let result = start + increment;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}

export function exponentialFog(distance, density = VIEW.fogDensity) {
  const d = distance * density;
  return 1 / Math.pow(Math.E, d * d);
}

export { SPRITE_KINDS };
