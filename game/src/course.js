// Aurora Coast circuit construction. The road is a chain of short segments;
// each segment carries its curve, its height, a scenery zone, and any
// roadside sprites placed on it. Everything is seeded, so the circuit is
// identical on every load.

import { VIEW, easeInOut, seededRandom } from './palette.js';

const SPONSORS = ['AURORA GP', 'NOVA TIRES', 'ORBIT COLA', 'KAIJU OIL', 'VOLTA', 'LUMEN FUEL'];
const CONTAINER_PAINT = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#ff8500'];

function topHeight(segments) {
  if (segments.length === 0) return 0;
  return segments[segments.length - 1].p2.world.y;
}

function zoneName(index) {
  if (index < 46) return 'start';
  if (index < 150) return 'harbor';
  if (index < 250) return 'palm';
  if (index < 360) return 'neon';
  if (index < 450) return 'cliff';
  return 'festival';
}

function pushSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    zone: zoneName(n),
    p1: { world: { y: topHeight(segments), z: n * VIEW.segmentLength }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * VIEW.segmentLength }, camera: {}, screen: {} },
    sprites: [],
    color: Math.floor(n / 3) % 2,
  });
}

function pushStretch(segments, enter, hold, leave, curve, y) {
  const startY = topHeight(segments);
  const endY = startY + y * VIEW.segmentLength;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n += 1) {
    pushSegment(segments, easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n += 1) {
    pushSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n += 1) {
    pushSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function straight(segments, num, y = 0) {
  pushStretch(segments, num, num, num, 0, y);
}

function bend(segments, num, amount, y = 0) {
  pushStretch(segments, num, num, num, amount, y);
}

function hill(segments, num, y) {
  pushStretch(segments, num, num, num, 0, y);
}

function esses(segments) {
  pushStretch(segments, 18, 18, 18, -3.1, 4);
  pushStretch(segments, 18, 18, 18, 3.5, -3);
  pushStretch(segments, 16, 16, 16, -4.7, 2);
  pushStretch(segments, 16, 16, 16, 4.9, -2);
}

function plantScenery(segments) {
  const rand = seededRandom(20261203);
  for (let n = 8; n < segments.length; n += 1) {
    const seg = segments[n];
    const side = n % 2 === 0 ? -1 : 1;
    if (n % 5 === 0) seg.sprites.push({ kind: 'palm', offset: side * (1.22 + rand() * 0.55), scale: 0.9 + rand() * 0.55 });
    if (n % 7 === 0) seg.sprites.push({ kind: 'lamp', offset: -side * 1.16, scale: 1 });
    if (n % 13 === 0) seg.sprites.push({ kind: 'cone', offset: side * 1.08, scale: 0.8 });
    if (n % 17 === 0) seg.sprites.push({ kind: 'billboard', offset: side * 1.66, scale: 1.18, label: SPONSORS[Math.floor(rand() * SPONSORS.length)] });
    if (n % 23 === 0) seg.sprites.push({ kind: 'container', offset: -side * 1.82, scale: 1.22, label: CONTAINER_PAINT[Math.floor(rand() * CONTAINER_PAINT.length)] });
    if (n % 29 === 0) seg.sprites.push({ kind: 'tireStack', offset: side * 1.12, scale: 0.92 });
    if (n % 37 === 0) seg.sprites.push({ kind: 'rock', offset: -side * 1.5, scale: 0.9 + rand() * 0.5 });
    if (n % 41 === 0) seg.sprites.push({ kind: 'crowd', offset: -side * 1.46, scale: 1.12 });
    if (n % 47 === 0) seg.sprites.push({ kind: 'flags', offset: side * 1.34, scale: 1.05 });
    if (n % 53 === 0) seg.sprites.push({ kind: 'sign', offset: side * 1.3, scale: 1, label: seg.curve > 1 ? '>>>' : seg.curve < -1 ? '<<<' : 'GP' });
    if (seg.zone === 'harbor' && n % 31 === 0) seg.sprites.push({ kind: 'crane', offset: -side * 1.95, scale: 1.45 });
    if (seg.zone === 'neon' && n % 19 === 0) seg.sprites.push({ kind: 'arch', offset: 0, scale: 1.25, label: 'NEON COAST' });
    if (seg.zone === 'cliff' && n % 43 === 0) seg.sprites.push({ kind: 'lighthouse', offset: side * 2.05, scale: 1.55 });
    if (seg.zone === 'festival' && n % 27 === 0) seg.sprites.push({ kind: 'grandstand', offset: -side * 1.78, scale: 1.35 });
  }
  const start = segments[4];
  start.sprites.push({ kind: 'grandstand', offset: -1.78, scale: 1.55 });
  start.sprites.push({ kind: 'grandstand', offset: 1.78, scale: 1.55 });
  segments[132].sprites.push({ kind: 'lighthouse', offset: 2.12, scale: 1.72 });
  segments[238].sprites.push({ kind: 'crane', offset: -2.02, scale: 1.62 });
  segments[342].sprites.push({ kind: 'arch', offset: 0, scale: 1.35, label: 'AURORA GP' });
  segments[430].sprites.push({ kind: 'lighthouse', offset: -2.02, scale: 1.45 });
}

export function buildTrack() {
  const segments = [];
  straight(segments, 16, 0);
  bend(segments, 22, 2.2, 6);
  hill(segments, 18, 12);
  bend(segments, 24, -3.6, -8);
  esses(segments);
  bend(segments, 26, 5.2, 5);
  straight(segments, 20, -6);
  bend(segments, 28, -5.8, 3);
  hill(segments, 20, -14);
  bend(segments, 24, 3.1, 8);
  straight(segments, 18, -7);
  plantScenery(segments);
  const trackLength = segments.length * VIEW.segmentLength;
  return { segments, trackLength, segmentCount: segments.length };
}

export function segmentAt(track, z) {
  const raw = Math.floor(z / VIEW.segmentLength) % track.segmentCount;
  return track.segments[(raw + track.segmentCount) % track.segmentCount];
}

export function percentRemaining(z, segmentLength = VIEW.segmentLength) {
  return (z % segmentLength) / segmentLength;
}

export function exponentialFog(distance, density = VIEW.fogDensity) {
  const scaled = distance * density;
  return 1 / Math.pow(Math.E, scaled * scaled);
}
