// Keyboard, mouse and touch input. Movement is queued one cell at a time so
// holding a key swims smoothly and a click charts a whole route.
const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function bindInput(handlers) {
  const held = new Set();
  window.addEventListener('keydown', event => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.has(event.code)) {
        held.add(event.code);
        handlers.onDirection(KEY_DIRS[event.code]);
      }
      return;
    }
    if (event.code === 'KeyH') handlers.onHint();
    if (event.code === 'KeyP' || event.code === 'Space') { event.preventDefault(); handlers.onPause(); }
    if (event.code === 'KeyR') handlers.onRestart();
    if (event.code === 'Enter') handlers.onConfirm();
  });
  window.addEventListener('keyup', event => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  // Held keys keep swimming: poll the most recent direction each tick.
  setInterval(() => {
    if (!held.size) return;
    const last = [...held].pop();
    handlers.onHeld(KEY_DIRS[last]);
  }, 130);

  document.querySelectorAll('#dpad button').forEach(button => {
    const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      handlers.onDirection(dirs[button.dataset.dir]);
    });
  });
}

export function bindBoardClick(canvas, toCell, onCell) {
  canvas.addEventListener('pointerdown', event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    const cell = toCell(x, y);
    if (cell) onCell(cell);
  });
}
