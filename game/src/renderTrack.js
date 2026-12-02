// Circuit painting: night tarmac, kerbs, numbered gates and the chequered finish line.
import { RACE, VIEW } from "./config.js";

export function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#10182e");
  grad.addColorStop(1, "#0a241c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let i = 0; i < 90; i++) {
    const x = (i * 137) % VIEW.width, y = (i * 89) % VIEW.height;
    ctx.fillRect(x, y, 3, 3);
  }
}

function strokeCentreline(ctx, track, width, style, dash) {
  ctx.beginPath();
  track.samples.forEach((s, i) => (i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.setLineDash(dash || []);
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawCircuit(ctx, track) {
  strokeCentreline(ctx, track, RACE.roadHalfWidth * 2 + 14, "#e8eef7");
  strokeCentreline(ctx, track, RACE.roadHalfWidth * 2 + 8, "#d94f4f");
  strokeCentreline(ctx, track, RACE.roadHalfWidth * 2, "#39445c");
  strokeCentreline(ctx, track, RACE.roadHalfWidth * 2 - 10, "#454f66");
  strokeCentreline(ctx, track, 3, "rgba(255,255,255,0.55)", [16, 14]);
  drawFinishLine(ctx, track);
  drawCheckpointGates(ctx, track);
}

export function drawFinishLine(ctx, track) {
  const s = track.samples[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  const cell = 9;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) {
    ctx.fillStyle = (r + c) % 2 ? "#10131c" : "#ffffff";
    ctx.fillRect(-cell * 1.5 + c * cell, -RACE.roadHalfWidth + r * cell, cell, cell);
  }
  ctx.restore();
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("START / FINISH", s.x, s.y - RACE.roadHalfWidth - 16);
}

export function drawCheckpointGates(ctx, track) {
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  track.gates.forEach((gateIdx, g) => {
    if (g === 0) return;
    const s = track.samples[gateIdx];
    ctx.fillStyle = "rgba(77,208,166,0.85)";
    ctx.beginPath();
    ctx.arc(s.x, s.y - RACE.roadHalfWidth - 8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#06231a";
    ctx.fillText(String(g), s.x, s.y - RACE.roadHalfWidth - 3);
  });
}

export function drawSkidMarks(ctx, cars) {
  ctx.fillStyle = "rgba(12,14,20,0.55)";
  for (const car of cars) for (const mark of car.skidMarks) ctx.fillRect(mark.x - 3, mark.y - 2, 6, 4);
}

export function drawDriftSmoke(ctx, cars) {
  for (const car of cars) for (const puff of car.smoke) {
    ctx.fillStyle = `rgba(235,240,248,${0.35 * puff.life})`;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.size, 0, Math.PI * 2);
    ctx.fill();
  }
}
