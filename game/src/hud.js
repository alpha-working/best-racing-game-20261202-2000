// Heads-up display: lap counter, position, speedometer and countdown, all kept off the road.
import { RACE, VIEW } from "./config.js";
import { formatTime, rankField } from "./raceState.js";

export function drawLapCounter(ctx, race, player) {
  const ranked = rankField(race);
  const position = ranked.indexOf(player) + 1;
  ctx.fillStyle = "rgba(8,12,22,0.82)";
  ctx.fillRect(18, 14, 640, 62);
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 14, 640, 62);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 34, 56);
  ctx.fillStyle = "#ffd23f";
  ctx.fillText(`POS ${position}/${race.cars.length}`, 220, 56);
  ctx.fillStyle = "#aebfd4";
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.fillText(`TIME ${formatTime(race.clock)}  BEST ${formatTime(player.bestLap)}`, 380, 54);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(race.track.name, VIEW.width - 24, 40);
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillStyle = "#aebfd4";
  ctx.fillText("WASD / arrows drive - SPACE drift - R restart", VIEW.width - 24, 64);
}

export function drawSpeedometer(ctx, player) {
  const cx = VIEW.width - 118, cy = VIEW.height - 104, r = 78;
  const kmh = Math.round(player.speed * 1.15);
  ctx.fillStyle = "rgba(8,12,22,0.85)";
  ctx.beginPath(); ctx.arc(cx, cy, r + 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#39445c"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  const frac = Math.min(1, kmh / 340);
  ctx.strokeStyle = player.boost > 0 ? "#ffb347" : "#4dd0a6";
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * frac)); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 44px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(kmh), cx, cy + 8);
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.fillStyle = "#aebfd4";
  ctx.fillText("km/h", cx, cy + 32);
  if (player.driftCharge > 0.1) {
    ctx.fillStyle = "#ffd23f";
    ctx.fillRect(cx - 44, cy + 44, 88 * Math.min(1, player.driftCharge / 1.4), 8);
  }
}

export function drawCountdownLights(ctx, race) {
  const lit = race.phase === "racing" ? 0 : Math.max(0, 3 - Math.floor(race.countdown));
  const cx = VIEW.width / 2, cy = 120;
  ctx.fillStyle = "rgba(8,12,22,0.85)";
  ctx.fillRect(cx - 110, cy - 34, 220, 68);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = race.phase === "racing" ? "#4dd0a6" : i < lit ? "#ff5d5d" : "#39445c";
    ctx.beginPath(); ctx.arc(cx - 60 + i * 60, cy, 20, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(race.phase === "racing" ? "GO!" : "READY...", cx, cy + 66);
}

export function drawRaceMessage(ctx, race) {
  if (race.messageTime <= 0) return;
  ctx.fillStyle = "rgba(8,12,22,0.8)";
  ctx.fillRect(VIEW.width / 2 - 190, 196, 380, 58);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(race.message, VIEW.width / 2, 236);
}

export function drawResultsTable(ctx, race, player) {
  const ranked = rankField(race);
  ctx.fillStyle = "rgba(8,12,22,0.9)";
  ctx.fillRect(VIEW.width / 2 - 300, 150, 600, 330);
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3;
  ctx.strokeRect(VIEW.width / 2 - 300, 150, 600, 330);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 40px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("RACE RESULT", VIEW.width / 2, 202);
  ctx.font = "bold 24px system-ui, sans-serif";
  ranked.forEach((car, i) => {
    ctx.fillStyle = car.isPlayer ? "#ffd23f" : "#ffffff";
    ctx.textAlign = "left";
    ctx.fillText(`${i + 1}. ${car.isPlayer ? "YOU" : car.paint.name}  ${car.model.name}`, VIEW.width / 2 - 260, 248 + i * 36);
    ctx.textAlign = "right";
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `LAP ${Math.min(car.lap, RACE.laps)}`, VIEW.width / 2 + 260, 248 + i * 36);
  });
  ctx.fillStyle = "#aebfd4";
  ctx.font = "18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Press R or click RACE AGAIN", VIEW.width / 2, 464);
  void player;
}
