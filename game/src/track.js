// Circuit geometry: turns control points into a sampled centreline the whole game measures against.
import { RACE } from "./config.js";

export function buildTrack(def) {
  const pts = def.points.map(([x, y]) => ({ x, y }));
  const samples = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < 24; s++) {
      const t = s / 24, t2 = t * t, t3 = t2 * t;
      samples.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.heading = Math.atan2(b.y - a.y, b.x - a.x);
    length += Math.hypot(b.x - a.x, b.y - a.y);
    a.cumulative = length;
  }
  return { name: def.name, samples, length, gates: checkpointGates(samples) };
}

// Eight ordered gates: a lap only counts when every gate is crossed in sequence.
export function checkpointGates(samples) {
  const gates = [];
  for (let g = 0; g < 8; g++) gates.push(Math.floor((g / 8) * samples.length));
  return gates;
}

export function nearestSample(track, x, y, hint = 0) {
  let best = hint, bestD = Infinity;
  const total = track.samples.length;
  for (let off = -40; off <= 40; off++) {
    const i = ((hint + off) % total + total) % total;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

export function isOnRoad(track, x, y, hint) {
  return nearestSample(track, x, y, hint).distance <= RACE.roadHalfWidth;
}

export function pointAhead(track, index, ahead) {
  const total = track.samples.length;
  return track.samples[((index + ahead) % total + total) % total];
}
