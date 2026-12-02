// Serpent Circuit GP: boot, menu, race loop and rendering order.
import { CAR_MODELS, RIVAL_PAINTS, TRACK_DEFS, VIEW } from "./config.js";
import { buildTrack, isOnRoad } from "./track.js";
import { bounceCars, createCar, stepCarPhysics } from "./carPhysics.js";
import { steerRival } from "./rivalAi.js";
import { advanceCheckpoints, createRace, placeOnGrid } from "./raceState.js";
import { drawBackdrop, drawCircuit, drawDriftSmoke, drawSkidMarks } from "./renderTrack.js";
import { drawBoostFlame, drawCarSilhouette, drawSpeedStreaks } from "./renderCars.js";
import { drawCountdownLights, drawLapCounter, drawRaceMessage, drawResultsTable, drawSpeedometer } from "./hud.js";
import { bindMenuClicks, createInputState, readDrivingInput } from "./input.js";
import { createAudioKit } from "./audio.js";
import { stageScreenshotScene } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const input = createInputState();
const audio = createAudioKit();
const params = new URLSearchParams(location.search);
const shotName = params.get("shot");

let selectedCar = 0;
let selectedTrack = 0;
let screen = "menu";
let race = null;
let lastBeep = -1;
const menuButtons = [
  { id: "car0", x: 240, y: 470, w: 240, h: 54 },
  { id: "car1", x: 520, y: 470, w: 240, h: 54 },
  { id: "car2", x: 800, y: 470, w: 240, h: 54 },
  { id: "track0", x: 380, y: 545, w: 240, h: 48 },
  { id: "track1", x: 660, y: 545, w: 240, h: 48 },
  { id: "start", x: 490, y: 620, w: 300, h: 62 },
];
bindMenuClicks(canvas, menuButtons, (id) => {
  if (id.startsWith("car")) selectedCar = Number(id.slice(3));
  if (id.startsWith("track")) selectedTrack = Number(id.slice(5));
  if (id === "start" && screen === "menu") startRace();
  if (id === "start" && screen === "race" && race.phase === "finished") startRace();
});

export function startRace() {
  const track = buildTrack(TRACK_DEFS[selectedTrack]);
  const playerModel = CAR_MODELS[selectedCar];
  const cars = [createCar(playerModel, { name: "YOU", body: playerModel.body, trim: playerModel.trim, shape: playerModel.shape }, 0, 0, 0, true)];
  RIVAL_PAINTS.forEach((paint, i) => cars.push(createCar(CAR_MODELS[i % 3], paint, 0, 0, 0, false)));
  race = createRace(track, cars);
  placeOnGrid(race);
  screen = "race";
  lastBeep = -1;
  if (shotName) stageScreenshotScene(race, shotName);
}

function updateRace(dt) {
  const player = race.cars[0];
  if (race.phase === "countdown") {
    race.countdown -= dt;
    const whole = Math.ceil(race.countdown);
    if (whole !== lastBeep && whole > 0) { audio.beep(440, 0.15); lastBeep = whole; }
    if (race.countdown <= 0) { race.phase = "racing"; audio.beep(880, 0.35); race.cars.forEach((c) => (c.lapStart = 0)); }
    return;
  }
  if (race.phase !== "racing") return;
  race.clock += dt;
  race.messageTime = Math.max(0, race.messageTime - dt);
  const driving = readDrivingInput(input);
  if (driving.restart) { startRace(); return; }
  stepCarPhysics(player, driving, dt, isOnRoad(race.track, player.x, player.y, player.sampleHint));
  for (const rival of race.cars.slice(1)) {
    stepCarPhysics(rival, steerRival(rival, race.track, player.progress, dt), dt, isOnRoad(race.track, rival.x, rival.y, rival.sampleHint));
  }
  for (let i = 0; i < race.cars.length; i++) for (let j = i + 1; j < race.cars.length; j++) bounceCars(race.cars[i], race.cars[j]);
  for (const car of race.cars) advanceCheckpoints(race, car);
  audio.engineHum(Math.min(1, player.speed / 300), true);
}

function drawMenu() {
  drawBackdrop(ctx);
  const track = buildTrack(TRACK_DEFS[selectedTrack]);
  drawCircuit(ctx, track);
  ctx.fillStyle = "rgba(8,12,22,0.78)";
  ctx.fillRect(190, 60, 900, 210);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 58px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SERPENT CIRCUIT GP", VIEW.width / 2, 140);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px system-ui, sans-serif";
  ctx.fillText("3 laps - 6 cars - drift to boost - first over the line wins", VIEW.width / 2, 186);
  ctx.font = "19px system-ui, sans-serif";
  ctx.fillStyle = "#aebfd4";
  ctx.fillText("Pick your car and circuit, then click START RACE. Drive with WASD or arrows, drift with SPACE.", VIEW.width / 2, 222);
  menuButtons.forEach((b) => {
    const active = (b.id === `car${selectedCar}`) || (b.id === `track${selectedTrack}`) || b.id === "start";
    ctx.fillStyle = b.id === "start" ? "#ffd23f" : active ? "#2c4a3e" : "rgba(8,12,22,0.85)";
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = active ? "#4dd0a6" : "#39445c";
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = b.id === "start" ? "#10131c" : "#ffffff";
    ctx.font = "bold 22px system-ui, sans-serif";
    const label = b.id.startsWith("car") ? `${CAR_MODELS[Number(b.id.slice(3))].name}` : b.id.startsWith("track") ? TRACK_DEFS[Number(b.id.slice(5))].name : "START RACE";
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 8);
  });
}

function drawRace() {
  drawBackdrop(ctx);
  drawCircuit(ctx, race.track);
  drawSkidMarks(ctx, race.cars);
  for (const car of race.cars) { drawSpeedStreaks(ctx, car); drawBoostFlame(ctx, car); }
  drawDriftSmoke(ctx, race.cars);
  for (const car of race.cars) drawCarSilhouette(ctx, car);
  drawLapCounter(ctx, race, race.cars[0]);
  drawSpeedometer(ctx, race.cars[0]);
  if (race.phase === "countdown" || (race.phase === "racing" && race.clock < 0.8)) drawCountdownLights(ctx, race);
  drawRaceMessage(ctx, race);
  if (race.phase === "finished") drawResultsTable(ctx, race, race.cars[0]);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (screen === "menu") drawMenu();
  else { if (!shotName) updateRace(dt); drawRace(); }
  requestAnimationFrame(frame);
}

if (shotName) startRace();
requestAnimationFrame(frame);
