// The screenshot scenes behind ?shot=cover|survey|title|end. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by a simple autopilot
// (aim at the nearest uncharted site, thrust when lined up, brake on approach, dock
// at Wayfarer Station when fuel runs low), so every frame is what real play looks
// like and the same seed always gives the same frame. The autopilot is exported so
// the headless logic test can prove the game winnable on several seeds.

import { DOCK, SCAN, SHIP, STAR, STATION, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_LOSE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const COVER_SECONDS = 14;
const TITLE_SECONDS = 4;
const SURVEY_SECONDS = 24;
const END_LIMIT_SECONDS = 360;

function angleDifference(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * One step of the autopilot: the input that flies the ship toward its next goal.
 * Returns { thrust, steer, brake, scan }. It never touches the DOM, so the same
 * function drives both the screenshot scenes and the headless playthrough test.
 */
export function autopilotInput(world) {
  const state = world.state;
  const ship = state.ship;
  const idle = { thrust: false, steer: 0, brake: true, scan: false };

  // While docked, wait until the tanks and hull are full before flying on.
  if (state.docked && (ship.fuel < 95 || ship.hull < 90)) return idle;

  let target = null;
  let targetKind = 'site';
  if (ship.fuel < 35 && !state.docked) {
    target = { x: STATION.x, y: STATION.y };
    targetKind = 'station';
  } else {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (site.charted) continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    if (best) {
      target = best;
      targetKind = 'site';
    }
  }
  if (target === null) return idle;

  const speed = Math.hypot(ship.vx, ship.vy);
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);

  // Steer clear of the star's heat and of rocks dead ahead.
  let aimX = dx;
  let aimY = dy;
  const starDistance = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  if (starDistance < 340) {
    aimX += (ship.x - STAR.x) * 2.5;
    aimY += (ship.y - STAR.y) * 2.5;
  }
  for (const rock of state.asteroids) {
    const rockDx = rock.x - ship.x;
    const rockDy = rock.y - ship.y;
    const rockDistance = Math.hypot(rockDx, rockDy);
    if (rockDistance < 120) {
      aimX -= (rockDx / Math.max(1, rockDistance)) * 260;
      aimY -= (rockDy / Math.max(1, rockDistance)) * 260;
    }
  }

  const desiredAngle = Math.atan2(aimY, aimX);
  const diff = angleDifference(desiredAngle, ship.angle);
  const steer = diff > 0.09 ? 1 : diff < -0.09 ? -1 : 0;

  // Scanning: hold still in range and keep the scan key down.
  if (targetKind === 'site' && distance - target.radius < SCAN.range - 60) {
    return { thrust: speed > 60, steer, brake: speed > 45, scan: true };
  }
  // Docking approach: come in slow.
  if (targetKind === 'station' && distance < DOCK.range + 120) {
    return { thrust: false, steer, brake: speed > 55, scan: false };
  }
  const aligned = Math.abs(diff) < 0.5;
  const farEnough = targetKind === 'site' ? distance > 200 : distance > 160;
  const tooFast = targetKind === 'site' ? distance < 260 && speed > 170 : distance < 300 && speed > 120;
  return {
    thrust: aligned && (farEnough || speed < 130),
    steer,
    brake: tooFast,
    scan: false,
  };
}

/** Run the autopilot for `seconds`, stopping early on a win or a loss. */
export function runAutopilot(world, seconds) {
  let events = 0;
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    events = world.step(STEP, autopilotInput(world));
    if (events & (EVENT_WIN | EVENT_OVER)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (cover, survey, title or end; any other name is
 * the title screen) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'cover') {
    // The cover shows real play mid-survey, a few sites already charted.
    runAutopilot(world, COVER_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'survey') {
    runAutopilot(world, SURVEY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    const events = runAutopilot(world, END_LIMIT_SECONDS);
    const won = (events & EVENT_WIN) !== 0 || world.state.won;
    return { screen: won ? SCREEN_WIN : SCREEN_LOSE, best: world.state.score };
  }
  if (name === 'title') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, { thrust: false, steer: 0, brake: false, scan: false });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  for (let index = 0; index < COVER_SECONDS / STEP; index += 1) {
    world.step(STEP, { thrust: false, steer: 0, brake: false, scan: false });
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
