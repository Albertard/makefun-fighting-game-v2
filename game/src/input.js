// Keyboard (two players, one keyboard) plus mouse clicks.
// The game polls this once per frame: `held` for continuous actions like
// walking and blocking, `tapped` for edge-triggered ones like jumping and
// attacking. `endFrame` clears the edge set so a tap only fires once.

export const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  punch: 'KeyF',
  kick: 'KeyG',
  special: 'KeyH',
};

export const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  punch: 'KeyK',
  kick: 'KeyL',
  special: 'KeyP',
};

// Keys that would scroll the page if the browser got them.
const SWALLOW = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
]);

export function createInput(canvas) {
  const held = new Set();
  const tapped = new Set();
  let click = null;

  const onKeyDown = (event) => {
    if (SWALLOW.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    tapped.add(event.code);
  };
  const onKeyUp = (event) => {
    held.delete(event.code);
  };
  const onBlur = () => {
    held.clear();
  };
  const onClick = (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  const playerState = (keys) => {
    const read = (action) => ({
      held: held.has(keys[action]),
      tapped: tapped.has(keys[action]),
    });
    return {
      left: read('left'),
      right: read('right'),
      jump: read('jump'),
      block: read('block'),
      punch: read('punch'),
      kick: read('kick'),
      special: read('special'),
    };
  };

  return {
    // A snapshot of both players' controls for this frame.
    poll() {
      return { p1: playerState(P1_KEYS), p2: playerState(P2_KEYS) };
    },
    // Which match mode the player just asked for, if any.
    modeKey() {
      if (tapped.has('Digit1')) return 'two';
      if (tapped.has('Digit2')) return 'cpu-normal';
      if (tapped.has('Digit3')) return 'cpu-easy';
      if (tapped.has('Digit4')) return 'cpu-hard';
      return null;
    },
    startTapped() {
      return tapped.has('Enter') || tapped.has('NumpadEnter');
    },
    pauseTapped() {
      return tapped.has('Escape');
    },
    restartTapped() {
      return tapped.has('KeyR');
    },
    anyKeyTapped() {
      return tapped.size > 0;
    },
    // The latest click in canvas pixels, or null. Consuming clears it.
    takeClick() {
      const at = click;
      click = null;
      return at;
    },
    // Call after the frame's logic so taps don't leak into the next frame.
    endFrame() {
      tapped.clear();
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('click', onClick);
    },
  };
}
