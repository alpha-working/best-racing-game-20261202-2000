// Race bookkeeping: ordered checkpoints, lap timing, live ranking and the finish.
import { RACE } from "./config.js";
import { nearestSample } from "./track.js";

export function createRace(track, cars) {
  return { track, cars, phase: "countdown", clock: 0, countdown: RACE.countdownSeconds, message: "", messageTime: 0 };
}

export function placeOnGrid(race) {
  const start = race.track.samples[0];
  race.cars.forEach((car, i) => {
    const back = 14 + Math.floor(i / 2) * 34;
    const side = (i % 2 === 0 ? -1 : 1) * 13;
    const s = race.track.samples[(race.track.samples.length - back) % race.track.samples.length];
    car.x = s.x + Math.cos(s.heading + Math.PI / 2) * side;
    car.y = s.y + Math.sin(s.heading + Math.PI / 2) * side;
    car.heading = s.heading;
    car.sampleHint = (race.track.samples.length - back) % race.track.samples.length;
    car.lap = 1; car.nextGate = 1; car.progress = -back; car.finished = false;
  });
  void start;
}

export function advanceCheckpoints(race, car) {
  const near = nearestSample(race.track, car.x, car.y, car.sampleHint);
  car.sampleHint = near.index;
  const gates = race.track.gates;
  const gateIndex = gates[car.nextGate % gates.length];
  const total = race.track.samples.length;
  let dist = Math.abs(near.index - gateIndex);
  dist = Math.min(dist, total - dist);
  if (dist <= 10) {
    car.nextGate++;
    if (car.nextGate % gates.length === 0 || car.nextGate > gates.length) {
      car.nextGate = 1;
      car.lap++;
      const lapTime = race.clock - car.lapStart;
      car.lapStart = race.clock;
      if (car.lap > 2 && (!car.bestLap || lapTime < car.bestLap)) car.bestLap = lapTime;
      if (car.lap > RACE.laps && !car.finished) {
        car.finished = true;
        car.finishTime = race.clock;
        if (car.isPlayer) { race.phase = "finished"; race.message = "FINISH!"; race.messageTime = 3; }
      } else if (car.isPlayer) {
        race.message = car.lap === RACE.laps ? "FINAL LAP!" : `LAP ${car.lap}`;
        race.messageTime = 2.2;
      }
    }
  }
  car.progress = (car.lap - 1) * total + near.index;
}

export function rankField(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function formatTime(seconds) {
  if (!seconds) return "--:--.-";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}
