export function createInput() {
  return { up: false, down: false, left: false, right: false, drift: false, start: false };
}

export function attachInput(canvas, input, onStart) {
  const keyMap = {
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
  window.addEventListener('keydown', (event) => {
    if (keyMap[event.code]) {
      input[keyMap[event.code]] = true;
      event.preventDefault();
    }
    if (event.code === 'Enter') onStart();
  });
  window.addEventListener('keyup', (event) => {
    if (keyMap[event.code]) {
      input[keyMap[event.code]] = false;
      event.preventDefault();
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    if (x > canvas.width / 2 - 170 && x < canvas.width / 2 + 170 && y > 440 && y < 550) onStart();
    else onStart();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.buttons !== 1) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    input.left = x < 0.42;
    input.right = x > 0.58;
    input.up = true;
  });
  window.addEventListener('pointerup', () => {
    input.left = false;
    input.right = false;
  });
}

export function steerValue(input) {
  return (input.right ? 1 : 0) - (input.left ? 1 : 0);
}
