// Deterministic screenshot staging: ?shot=cover|start|drift|finish renders one frozen race moment.
import { pointAhead } from "./track.js";

export function stageScreenshotScene(race, shotName) {
  const cars = race.cars;
  if (shotName === "start") {
    race.phase = "countdown";
    race.countdown = 1.4;
    race.clock = 0;
    return;
  }
  race.phase = "racing";
  const placements = {
    cover: [150, 132, 118, 96, 74, 52],
    drift: [206, 188, 172, 150, 128, 104],
    finish: [30, 320, 300, 280, 260, 240],
  }[shotName] || [150, 132, 118, 96, 74, 52];
  cars.forEach((car, i) => {
    const s = pointAhead(race.track, placements[i] % race.track.samples.length, 0);
    car.x = s.x + (i % 2 ? 11 : -11);
    car.y = s.y + (i % 3 - 1) * 6;
    car.heading = s.heading + (shotName === "drift" && i === 0 ? 0.5 : 0);
    car.sampleHint = placements[i] % race.track.samples.length;
    car.speed = shotName === "drift" && i === 0 ? 235 : 205 - i * 9;
    car.vx = Math.cos(car.heading) * car.speed;
    car.vy = Math.sin(car.heading) * car.speed;
    car.lap = shotName === "finish" ? 3 : 2;
    car.progress = (car.lap - 1) * race.track.samples.length + placements[i];
    car.bestLap = 38.4;
    car.lapStart = 40;
  });
  race.clock = shotName === "finish" ? 121.6 : 84.2;
  if (shotName === "drift") {
    const player = cars[0];
    player.driftCharge = 1.1;
    for (let i = 0; i < 16; i++) {
      player.skidMarks.push({ x: player.x - i * 6, y: player.y + Math.sin(i / 2.2) * 7, life: 6 });
      player.smoke.push({ x: player.x - i * 4 - 4, y: player.y + 5 + (i % 3) * 2, life: 0.6, size: 3.5 + i * 0.25 });
    }
  }
  if (shotName === "finish") {
    race.phase = "finished";
    cars[0].finished = true; cars[0].finishTime = 121.6;
    cars[1].finished = true; cars[1].finishTime = 124.9;
    race.message = "FINISH!"; race.messageTime = 3;
  }
}
