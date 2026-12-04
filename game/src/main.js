// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between five screens: title, play, paused, win and
// lose. A click sets a nav marker in empty space, or scans a nearby world when the
// click lands on one.
//
// ?seed=N fixes the sector layout. ?shot=cover|survey|title|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, SCAN, STEP } from './config.js';
import { createWorld, EVENT_DOCK, EVENT_FUEL_LOW, EVENT_HIT, EVENT_OVER, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_LOSE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas, seed);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { nav: null, thrusting: false, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let nav = null;
  let scanHeld = false;
  let muted = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    nav = null;
    scanHeld = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart all 11 sites before the mission clock runs out.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_LOSE;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.lose();
    announce(won
      ? `Mission complete. Survey score ${world.state.score}. Best ${best}.`
      : `Mission failed. Survey score ${world.state.score}. Best ${best}.`);
  }

  /** A click: on a world within scan reach it scans; anywhere else it sets a nav marker. */
  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE) {
        startGame();
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      const point = renderer.toWorld(click.x, click.y, world.state.ship);
      // A click on a site scans it when the ship is close enough; otherwise the
      // click is a nav marker. siteNear returns null in empty space — never assume
      // a click landed on something.
      const site = world.siteNear(point.x, point.y, 90);
      if (site !== null) {
        scanHeld = true;
      } else {
        nav = { x: point.x, y: point.y };
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_SCAN) scanHeld = true;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { thrust: false, steer: 0, brake: false, scan: false });
      return;
    }
    // A scan latches on: once started (click on a site, or the E key), it keeps
    // running while the target stays in range, and releases when the scan
    // finishes or the ship drifts out of range.
    const events = world.step(STEP, {
      thrust: input.thrusting(),
      steer: input.steer(),
      brake: input.braking(),
      scan: scanHeld,
    });
    if (world.state.scanTarget === null) scanHeld = false;
    audio.setThrusting(input.thrusting() && world.state.fuel > 0 && screen === SCREEN_PLAY);
    if (events & EVENT_SCAN) audio.scanDone();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_FUEL_LOW) announce('Fuel low. Dock at Wayfarer Station or scoop hydrogen at Brumal.');
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, {
      nav,
      thrusting: input.thrusting() && screen === SCREEN_PLAY,
      muted,
    });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Cartographer. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
