// Keyboard input. One job: translate physical keys into a plain intent object the
// physics step reads. Arrows/WASD drive, Shift/Space boost, P pauses, Enter acts.

export function createInput() {
  const keys = {};
  const intent = {
    left: false, right: false, up: false, down: false, boost: false,
    pressedEnter: false, pressedPause: false, pressedRestart: false, anyKey: false,
  };
  const down = (e) => {
    const c = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) e.preventDefault();
    if (!keys[c]) {
      if (c === 'Enter' || c === 'NumpadEnter') intent.pressedEnter = true;
      if (c === 'KeyP') intent.pressedPause = true;
      if (c === 'KeyR') intent.pressedRestart = true;
    }
    keys[c] = true;
    intent.anyKey = true;
  };
  const up = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  intent.poll = () => {
    intent.left = !!(keys.ArrowLeft || keys.KeyA);
    intent.right = !!(keys.ArrowRight || keys.KeyD);
    intent.up = !!(keys.ArrowUp || keys.KeyW);
    intent.down = !!(keys.ArrowDown || keys.KeyS || keys.ArrowDown);
    intent.boost = !!(keys.ShiftLeft || keys.ShiftRight || keys.Space);
    return intent;
  };
  intent.consume = () => {
    const out = { enter: intent.pressedEnter, pause: intent.pressedPause, restart: intent.pressedRestart };
    intent.pressedEnter = intent.pressedPause = intent.pressedRestart = false;
    return out;
  };
  return intent;
}
