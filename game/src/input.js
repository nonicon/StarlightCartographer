// Keyboard and pointer input. Held keys give thrust, steering and braking; one-shot
// presses (start, pause, scan) are queued as bit flags and taken once by the loop, so
// a press between two frames is never lost and never counted twice. Mouse clicks are
// queued the same way, in canvas pixels, for the loop to turn into a nav marker or a
// scan request.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_MUTE = 8;

const THRUST = new Set(['KeyW', 'ArrowUp']);
const BRAKE = new Set(['KeyS', 'ArrowDown']);
const STEER_LEFT = new Set(['KeyA', 'ArrowLeft']);
const STEER_RIGHT = new Set(['KeyD', 'ArrowRight']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyE']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let thrust = false;
  let brake = false;
  let steerLeft = false;
  let steerRight = false;
  let actions = 0;
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (STEER_LEFT.has(event.code)) steerLeft = true;
    else if (STEER_RIGHT.has(event.code)) steerRight = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SCAN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
    else if (STEER_LEFT.has(event.code)) steerLeft = false;
    else if (STEER_RIGHT.has(event.code)) steerRight = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    thrust = false;
    brake = false;
    steerLeft = false;
    steerRight = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return {
    /** -1 to steer left, 1 to steer right, 0 for neither or both. */
    steer() {
      return (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
    },
    thrusting() {
      return thrust;
    },
    braking() {
      return brake;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clicks since the last call, in canvas pixels. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
