// Keyboard and pointer input for Aurora Coast GP. The input object is a
// plain set of held flags that the race step reads every tick.

export function createInput() {
  return { up: false, down: false, left: false, right: false, drift: false, start: false };
}

const KEY_BINDINGS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'drift',
  ShiftLeft: 'drift',
  ShiftRight: 'drift',
};

export function attachInput(canvas, input, onStart) {
  function setHeld(event, held) {
    const action = KEY_BINDINGS[event.code];
    if (!action) return;
    input[action] = held;
    event.preventDefault();
  }

  window.addEventListener('keydown', (event) => {
    setHeld(event, true);
    if (event.code === 'Enter') onStart();
  });
  window.addEventListener('keyup', (event) => setHeld(event, false));

  canvas.addEventListener('pointerdown', () => onStart());
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons !== 1) return;
    const bounds = canvas.getBoundingClientRect();
    const across = (event.clientX - bounds.left) / bounds.width;
    input.left = across < 0.42;
    input.right = across > 0.58;
    input.up = true;
  });
  window.addEventListener('pointerup', () => {
    input.left = false;
    input.right = false;
  });
}

export function steerValue(input) {
  let steer = 0;
  if (input.right) steer += 1;
  if (input.left) steer -= 1;
  return steer;
}
