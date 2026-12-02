// Car painting: three silhouettes you can tell apart at thumbnail size, plus speed streaks.
export function drawCarSilhouette(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(-13, -8 + 3, 28, 17);
  const { body, trim, shape } = car.paint;
  ctx.fillStyle = body;
  ctx.beginPath();
  if (shape === "wedge") {
    ctx.moveTo(16, 0); ctx.lineTo(2, -8); ctx.lineTo(-14, -7); ctx.lineTo(-14, 7); ctx.lineTo(2, 8);
  } else if (shape === "gt") {
    ctx.moveTo(13, -5); ctx.lineTo(15, 0); ctx.lineTo(13, 5); ctx.lineTo(-12, 9); ctx.lineTo(-15, 0); ctx.lineTo(-12, -9);
  } else {
    ctx.rect(-13, -9, 27, 18);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-5, -5, 9, 10);
  if (shape === "buggy") { ctx.fillRect(-13, -12, 8, 4); ctx.fillRect(-13, 8, 8, 4); }
  if (shape === "gt") ctx.fillRect(-15, -8, 3, 16);
  ctx.fillStyle = "#10131c";
  [[8, -9], [8, 6], [-11, -9], [-11, 6]].forEach(([x, y]) => ctx.fillRect(x, y, 6, 3));
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 9px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(car.isPlayer ? "YOU" : car.paint.name.slice(0, 2), 0, 3);
  ctx.restore();
}

export function drawSpeedStreaks(ctx, car) {
  if (car.speed < 170) return;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.5, (car.speed - 170) / 220)})`;
  ctx.lineWidth = 2;
  for (const off of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.moveTo(-18, off);
    ctx.lineTo(-18 - car.speed * 0.16, off);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBoostFlame(ctx, car) {
  if (car.boost <= 0) return;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  ctx.fillStyle = "#ffb347";
  ctx.beginPath();
  ctx.moveTo(-14, -4); ctx.lineTo(-30 - car.boost * 8, 0); ctx.lineTo(-14, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
