// Rival drivers: aim at a point ahead on the centreline, brake for curvature, rubber-band to stay close.
import { pointAhead } from "./track.js";

export function rubberBandFactor(gapToPlayer) {
  if (gapToPlayer > 260) return 1.07;
  if (gapToPlayer > 120) return 1.03;
  if (gapToPlayer < -260) return 0.93;
  if (gapToPlayer < -120) return 0.97;
  return 1;
}

export function steerRival(rival, track, playerProgress, dt) {
  const target = pointAhead(track, rival.sampleHint, 34);
  const want = Math.atan2(target.y - rival.y, target.x - rival.x);
  let diff = want - rival.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const ahead1 = pointAhead(track, rival.sampleHint, 30).heading;
  const ahead2 = pointAhead(track, rival.sampleHint, 70).heading;
  let bend = Math.abs(ahead2 - ahead1);
  if (bend > Math.PI) bend = Math.PI * 2 - bend;

  const band = rubberBandFactor(playerProgress - rival.progress);
  const cornerSpeed = rival.model.topSpeed * (bend > 0.55 ? 0.52 : bend > 0.3 ? 0.72 : 1) * band;
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: rival.speed < cornerSpeed,
    brake: rival.speed > cornerSpeed + 26,
    drift: bend > 0.6 && rival.speed > 150,
  };
}
