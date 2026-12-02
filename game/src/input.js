// Player input: keyboard driving plus mouse buttons on the menus.
export function createInputState() {
  const keys = new Set();
  const state = { keys, clicked: null };
  window.addEventListener("keydown", (e) => { keys.add(e.code); if (e.code.startsWith("Arrow")) e.preventDefault(); });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  return state;
}

export function readDrivingInput(state) {
  const k = state.keys;
  return {
    throttle: k.has("KeyW") || k.has("ArrowUp"),
    brake: k.has("KeyS") || k.has("ArrowDown"),
    steer: (k.has("KeyA") || k.has("ArrowLeft") ? -1 : 0) + (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0),
    drift: k.has("Space") || k.has("ShiftLeft") || k.has("ShiftRight"),
    restart: k.has("KeyR"),
  };
}

export function bindMenuClicks(canvas, buttons, onPick) {
  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const hit = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) onPick(hit.id);
  });
}
