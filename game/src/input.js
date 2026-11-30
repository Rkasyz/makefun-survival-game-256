// EMBERWILD — keyboard and mouse. WASD or arrows to walk, Shift to sprint,
// E to gather, click or Space to swing the axe, B for the build menu, 1-7 for
// the pack and the recipes, P to pause, M to mute, R to start again.
export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false, // consumed by the game loop each frame
    pressed: new Set(), // keys pressed since last frame, consumed each frame
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

export function attachInput(input, canvas, onKey) {
  const down = (e) => {
    const field = KEYMAP[e.code];
    if (field) {
      input[field] = true;
      e.preventDefault();
    }
    if (!e.repeat) {
      input.pressed.add(e.code);
      if (onKey) onKey(e.code);
    }
  };
  const up = (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
  };
  const mouse = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', mouse);
  canvas.addEventListener('mousedown', (e) => {
    mouse(e);
    input.mouseDown = true;
    input.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function endFrame(input) {
  input.pressed.clear();
  input.clicked = false;
}
