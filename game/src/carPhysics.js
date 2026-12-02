// Car handling: velocity split into forward drive and sideways slide; grip bleeds the slide away.
export function createCar(model, paint, x, y, heading, isPlayer) {
  return {
    model, paint, x, y, heading, vx: 0, vy: 0, speed: 0, slide: 0,
    isPlayer, sampleHint: 0, nextGate: 1, lap: 1, progress: 0,
    finished: false, finishTime: 0, bestLap: 0, lapStart: 0,
    driftCharge: 0, boost: 0, skidMarks: [], smoke: [],
  };
}

export function stepCarPhysics(car, input, dt, onRoad) {
  const m = car.model;
  const forward = { x: Math.cos(car.heading), y: Math.sin(car.heading) };
  const side = { x: -forward.y, y: forward.x };
  let fSpeed = car.vx * forward.x + car.vy * forward.y;
  let sSpeed = car.vx * side.x + car.vy * side.y;

  const surfaceCap = onRoad ? m.topSpeed : m.topSpeed * 0.42;
  if (input.throttle) fSpeed += m.accel * dt * (car.boost > 0 ? 1.7 : 1);
  if (input.brake) fSpeed -= (fSpeed > 8 ? 260 : 90) * dt;
  fSpeed -= fSpeed * (onRoad ? 0.35 : 1.6) * dt;
  fSpeed = Math.max(-60, Math.min(surfaceCap + (car.boost > 0 ? 70 : 0), fSpeed));

  const drifting = input.drift && Math.abs(fSpeed) > 70 && Math.abs(input.steer) > 0;
  const grip = drifting ? m.grip * 0.22 : m.grip;
  sSpeed -= sSpeed * Math.min(1, grip * dt);
  car.slide = sSpeed;

  if (drifting) car.driftCharge = Math.min(1.4, car.driftCharge + dt);
  else if (car.driftCharge > 0.35) { car.boost = car.driftCharge; car.driftCharge = 0; }
  else car.driftCharge = Math.max(0, car.driftCharge - dt * 2);
  car.boost = Math.max(0, car.boost - dt);

  const turnAuthority = Math.min(1, Math.abs(fSpeed) / 90) * Math.sign(fSpeed || 1);
  car.heading += input.steer * m.turnRate * turnAuthority * dt * (drifting ? 1.45 : 1);

  const nf = { x: Math.cos(car.heading), y: Math.sin(car.heading) };
  const ns = { x: -nf.y, y: nf.x };
  car.vx = nf.x * fSpeed + ns.x * sSpeed;
  car.vy = nf.y * fSpeed + ns.y * sSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  if (Math.abs(sSpeed) > 55 && onRoad) {
    car.skidMarks.push({ x: car.x - nf.x * 10, y: car.y - nf.y * 10, life: 6 });
    car.smoke.push({ x: car.x - nf.x * 12, y: car.y - nf.y * 12, life: 0.7, size: 5 + Math.random() * 5 });
  }
  car.skidMarks = car.skidMarks.filter((s) => (s.life -= dt) > 0).slice(-160);
  car.smoke = car.smoke.filter((s) => (s.life -= dt) > 0).slice(-40);
  return { drifting, fSpeed };
}

export function bounceCars(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d === 0 || d > 26) return;
  const push = (26 - d) / 2, ux = dx / d, uy = dy / d;
  a.x -= ux * push; a.y -= uy * push;
  b.x += ux * push; b.y += uy * push;
  const swap = (a.vx * ux + a.vy * uy) - (b.vx * ux + b.vy * uy);
  a.vx -= swap * ux * 0.6; a.vy -= swap * uy * 0.6;
  b.vx += swap * ux * 0.6; b.vy += swap * uy * 0.6;
}
