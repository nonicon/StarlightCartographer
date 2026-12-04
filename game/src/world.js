// The game's rules and state, with no drawing and no browser in it: the ship and its
// thrust/drift flight, the orbiting planets, the drifting comet and asteroid belt,
// scanning, docking, fuel and hull, the mission clock and the win. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after createWorld
// returns, except short log strings.

import {
  ANOMALIES, BELT, BRUMAL_FUEL_BONUS, COMET, DOCK, MISSION_SECONDS, PLANETS,
  SCAN, SECTOR, SHIP, STAR, STATION,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_HIT = 2;
export const EVENT_DOCK = 4;
export const EVENT_WIN = 8;
export const EVENT_OVER = 16;
export const EVENT_FUEL_LOW = 32;
export const EVENT_SCOOP = 64;

/** Total sites to chart: 8 planets and 3 anomalies. */
export const SITE_COUNT = PLANETS.length + ANOMALIES.length;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(seed) {
  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invulnerable: 0 };
  const sites = [];
  const asteroids = [];
  const state = {
    ship,
    sites,
    asteroids,
    score: 0,
    chartedCount: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    scanTarget: null,
    scanProgress: 0,
    docked: false,
    beaconRevealed: false,
    nearStar: false,
    won: false,
    over: false,
    overReason: '',
    log: [],
  };
  let cometAngle = COMET.startAngle;
  let fuelLowAnnounced = false;

  function addLog(text) {
    state.log.push(text);
    if (state.log.length > 7) state.log.shift();
  }

  function reset() {
    const random = createRandom(seed);
    ship.x = STATION.x + 160;
    ship.y = STATION.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = SHIP.fuelMax;
    ship.hull = SHIP.hullMax;
    ship.invulnerable = 0;
    sites.length = 0;
    for (const planet of PLANETS) {
      sites.push({
        id: planet.id, name: planet.name, kind: planet.kind, radius: planet.radius,
        color: planet.color, points: planet.points, note: planet.note, anomaly: false,
        orbit: planet.orbit, angle: planet.angle, speed: planet.speed,
        x: STAR.x + Math.cos(planet.angle) * planet.orbit,
        y: STAR.y + Math.sin(planet.angle) * planet.orbit,
        charted: false,
      });
    }
    for (const anomaly of ANOMALIES) {
      sites.push({
        id: anomaly.id, name: anomaly.name, kind: anomaly.kind, radius: anomaly.radius,
        color: anomaly.color, points: anomaly.points, note: anomaly.note, anomaly: true,
        orbit: 0, angle: 0, speed: 0, x: anomaly.x, y: anomaly.y, charted: false,
      });
    }
    asteroids.length = 0;
    for (let index = 0; index < BELT.count; index += 1) {
      asteroids.push({
        angle: random() * Math.PI * 2,
        orbit: BELT.inner + random() * (BELT.outer - BELT.inner),
        speed: 0.004 + random() * 0.010,
        size: 8 + random() * 12,
        spin: random() * Math.PI * 2,
        x: 0,
        y: 0,
      });
    }
    cometAngle = COMET.startAngle;
    state.score = 0;
    state.chartedCount = 0;
    state.timeLeft = MISSION_SECONDS;
    state.elapsed = 0;
    state.scanTarget = null;
    state.scanProgress = 0;
    state.docked = false;
    state.beaconRevealed = false;
    state.nearStar = false;
    state.won = false;
    state.over = false;
    state.overReason = '';
    state.log.length = 0;
    fuelLowAnnounced = false;
    updateBodies(0);
    addLog('Mission start: chart all 11 sites before the clock runs out.');
    addLog('Wayfarer Station is behind you. Dock there to refuel and repair.');
  }

  function updateBodies(dt) {
    for (const site of sites) {
      if (site.anomaly) continue;
      site.angle += site.speed * dt;
      site.x = STAR.x + Math.cos(site.angle) * site.orbit;
      site.y = STAR.y + Math.sin(site.angle) * site.orbit;
    }
    cometAngle += COMET.speed * dt;
    const comet = sites.find((site) => site.id === 'ilya');
    if (comet) {
      comet.x = COMET.centreX + Math.cos(cometAngle) * COMET.semiA;
      comet.y = COMET.centreY + Math.sin(cometAngle) * COMET.semiB;
    }
    for (const rock of asteroids) {
      rock.angle += rock.speed * dt;
      rock.x = STAR.x + Math.cos(rock.angle) * rock.orbit;
      rock.y = STAR.y + Math.sin(rock.angle) * rock.orbit;
    }
  }

  /** The nearest uncharted site within `range` of a point, or null when there is none. */
  function nearestScannable(x, y, range) {
    let best = null;
    let bestDistance = range;
    for (const site of sites) {
      if (site.charted) continue;
      const d = distance(x, y, site.x, site.y) - site.radius;
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return best;
  }

  /** The nearest site of any kind within `radius` of a point, or null. */
  function siteNear(x, y, radius) {
    let best = null;
    let bestDistance = radius;
    for (const site of sites) {
      const d = distance(x, y, site.x, site.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return best;
  }

  function chartSite(site) {
    site.charted = true;
    state.chartedCount += 1;
    state.score += site.points;
    addLog(`Charted ${site.name} — ${site.kind}. +${site.points} survey data.`);
    if (site.id === 'brumal') {
      const before = ship.fuel;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + BRUMAL_FUEL_BONUS);
      addLog(`Scooped hydrogen at Brumal. +${Math.round(ship.fuel - before)} fuel.`);
    }
    if (site.id === 'beacon') {
      state.beaconRevealed = true;
      addLog('Beacon signal received — anomalies marked on the sector chart.');
    }
    if (state.chartedCount === SITE_COUNT) {
      state.won = true;
      const bonus = Math.round(state.timeLeft) * 2;
      state.score += bonus;
      addLog(`All 11 sites charted. Mission complete! Time bonus +${bonus}.`);
    }
  }

  /**
   * One fixed step. `input` carries thrust (bool), steer (-1, 0 or 1), brake (bool)
   * and scan (bool: the scan key or a click on a nearby site). Returns event flags.
   */
  function step(dt, input) {
    if (state.won || state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.overReason = 'time';
      addLog('Mission clock expired.');
      return EVENT_OVER;
    }

    // Steering and thrust. Thrust breaks a dock; docking refills fuel and hull.
    ship.angle += input.steer * SHIP.turnRate * dt;
    const speed = Math.hypot(ship.vx, ship.vy);
    const stationDistance = distance(ship.x, ship.y, STATION.x, STATION.y);
    const wasDocked = state.docked;
    state.docked = stationDistance < DOCK.range && speed < DOCK.maxSpeed && !input.thrust;
    if (state.docked && !wasDocked) {
      events |= EVENT_DOCK;
      addLog('Docked at Wayfarer Station — refuelling and repairing.');
    }
    if (state.docked) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + DOCK.fuelPerSecond * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + DOCK.hullPerSecond * dt);
    } else if (input.thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
      if (ship.fuel < 25 && !fuelLowAnnounced) {
        fuelLowAnnounced = true;
        events |= EVENT_FUEL_LOW;
        addLog('Fuel low. Dock at Wayfarer Station or scoop hydrogen at Brumal.');
      }
      if (ship.fuel >= 25) fuelLowAnnounced = false;
    }

    // Gentle linear drag, then a firm brake: the ship stays nimble, never crawls.
    const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= dragFactor;
    ship.vy *= dragFactor;
    if (input.brake) {
      const brakeFactor = Math.max(0, 1 - SHIP.brake * dt);
      ship.vx *= brakeFactor;
      ship.vy *= brakeFactor;
    }
    const newSpeed = Math.hypot(ship.vx, ship.vy);
    if (newSpeed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / newSpeed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / newSpeed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > SECTOR.width - SHIP.radius) { ship.x = SECTOR.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > SECTOR.height - SHIP.radius) { ship.y = SECTOR.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    updateBodies(dt);

    // The star's heat scorches a ship that flies too close.
    const starDistance = distance(ship.x, ship.y, STAR.x, STAR.y);
    state.nearStar = starDistance < STAR.heatRadius + SHIP.radius;
    if (state.nearStar) {
      ship.hull -= STAR.heatDamage * dt;
      if (ship.hull <= 0) {
        ship.hull = 0;
        state.over = true;
        state.overReason = 'hull';
        addLog('Hull lost to the heat of Helios Prime.');
        return events | EVENT_OVER;
      }
    }

    // Asteroid collisions: damage, a shove away, and brief protection.
    for (const rock of asteroids) {
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.size + SHIP.radius && ship.invulnerable === 0) {
        ship.hull -= BELT.hitDamage;
        ship.invulnerable = SHIP.invulnerable;
        const push = Math.max(1, d);
        ship.vx += ((ship.x - rock.x) / push) * 160;
        ship.vy += ((ship.y - rock.y) / push) * 160;
        events |= EVENT_HIT;
        addLog(`Hull struck by an asteroid. -${BELT.hitDamage} hull.`);
        if (ship.hull <= 0) {
          ship.hull = 0;
          state.over = true;
          state.overReason = 'hull';
          addLog('Hull destroyed by the asteroid belt.');
          return events | EVENT_OVER;
        }
        break;
      }
    }

    // Scanning: hold the scan key (or a click on a nearby site) while in range.
    if (input.scan) {
      const target = nearestScannable(ship.x, ship.y, SCAN.range);
      if (target === null) {
        state.scanTarget = null;
        state.scanProgress = 0;
      } else {
        if (state.scanTarget !== target) {
          state.scanTarget = target;
          state.scanProgress = 0;
        }
        state.scanProgress += dt;
        if (state.scanProgress >= SCAN.seconds) {
          state.scanProgress = 0;
          state.scanTarget = null;
          const wasBrumal = target.id === 'brumal';
          chartSite(target);
          events |= EVENT_SCAN;
          if (wasBrumal) events |= EVENT_SCOOP;
          if (state.won) return events | EVENT_WIN;
        }
      }
    } else {
      state.scanTarget = null;
      state.scanProgress = 0;
    }

    return events;
  }

  reset();
  return { state, reset, step, nearestScannable, siteNear };
}
