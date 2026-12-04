// Everything the player sees: the sector, the ship, the HUD, the discovery log, the
// sector-chart minimap and the title, pause and end screens. The camera follows the
// ship; a three-layer parallax starfield and the nebulae give the sector its depth.
// The renderer never touches the rules — it only paints the state it is handed.

import {
  BELT, DOCK, FONT, MISSION_SECONDS, NEBULAE, PALETTE, SCAN, SECTOR, SHIP,
  STAR, STATION, VIEW,
} from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_WIN = 3;
export const SCREEN_LOSE = 4;

const MINIMAP = { width: 250, height: 180, margin: 16 };
const LOG_LINES = 7;

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function createRenderer(canvas, seed) {
  const context = canvas.getContext('2d');
  const random = createRandom(seed * 31 + 7);
  const starLayers = [[], [], []];
  const layerCounts = [90, 60, 40];
  const layerParallax = [0.15, 0.35, 0.6];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let index = 0; index < layerCounts[layer]; index += 1) {
      starLayers[layer].push({
        x: random() * (SECTOR.width + 200) - 100,
        y: random() * (SECTOR.height + 200) - 100,
        size: 0.6 + random() * (layer + 1) * 0.7,
        alpha: 0.35 + random() * 0.6,
      });
    }
  }
  const asteroids = [];
  for (let index = 0; index < 12; index += 1) {
    asteroids.push({ angle: random() * Math.PI * 2, speed: 0.2 + random() * 0.5 });
  }

  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    offsetX = (rect.width - VIEW.width * scale) / 2;
    offsetY = (rect.height - VIEW.height * scale) / 2;
    context.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
  }

  function cameraFor(ship) {
    return {
      x: clamp(ship.x - VIEW.width / 2, 0, Math.max(0, SECTOR.width - VIEW.width)),
      y: clamp(ship.y - VIEW.height / 2, 0, Math.max(0, SECTOR.height - VIEW.height)),
    };
  }

  /** World coordinates under a canvas pixel point (for click handling). */
  function toWorld(pixelX, pixelY, ship) {
    const rect = canvas.getBoundingClientRect();
    const camera = cameraFor(ship);
    return {
      x: camera.x + (pixelX - offsetX) / scale,
      y: camera.y + (pixelY - offsetY) / scale,
    };
  }

  function drawStarfield(camera) {
    for (let layer = 0; layer < 3; layer += 1) {
      const factor = layerParallax[layer];
      const wrapX = SECTOR.width + 200;
      const wrapY = SECTOR.height + 200;
      for (const star of starLayers[layer]) {
        let x = star.x - camera.x * factor;
        let y = star.y - camera.y * factor;
        x = ((x + 100) % wrapX + wrapX) % wrapX - 100;
        y = ((y + 100) % wrapY + wrapY) % wrapY - 100;
        context.globalAlpha = star.alpha;
        context.fillStyle = '#ffffff';
        context.fillRect(x, y, star.size, star.size);
      }
    }
    context.globalAlpha = 1;
  }

  function drawNebulae(camera) {
    for (const nebula of NEBULAE) {
      const gradient = context.createRadialGradient(
        nebula.x - camera.x, nebula.y - camera.y, 0,
        nebula.x - camera.x, nebula.y - camera.y, nebula.radius,
      );
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = gradient;
      context.fillRect(nebula.x - camera.x - nebula.radius, nebula.y - camera.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
  }

  function drawStar(camera) {
    const x = STAR.x - camera.x;
    const y = STAR.y - camera.y;
    const glow = context.createRadialGradient(x, y, 0, x, y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 140, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, STAR.radius * 3.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.star;
    context.beginPath();
    context.arc(x, y, STAR.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffe3a3';
    context.beginPath();
    context.arc(x - STAR.radius * 0.2, y - STAR.radius * 0.2, STAR.radius * 0.62, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.text;
    context.font = `600 13px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('HELIOS PRIME', x, y + STAR.radius + 18);
  }

  function drawOrbitRings(sites, camera) {
    context.strokeStyle = 'rgba(147, 161, 184, 0.16)';
    context.lineWidth = 1;
    for (const site of sites) {
      if (site.anomaly || !site.orbit) continue;
      context.beginPath();
      context.arc(STAR.x - camera.x, STAR.y - camera.y, site.orbit, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawStation(camera, docked) {
    const x = STATION.x - camera.x;
    const y = STATION.y - camera.y;
    context.strokeStyle = PALETTE.station;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, STATION.radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = 'rgba(143, 208, 232, 0.25)';
    context.fill();
    context.fillStyle = PALETTE.station;
    context.fillRect(x - 4, y - 4, 8, 8);
    context.fillStyle = PALETTE.text;
    context.font = `600 13px ${FONT}`;
    context.textAlign = 'center';
    context.fillText(docked ? 'WAYFARER STATION — DOCKED' : 'WAYFARER STATION', x, y + STATION.radius + 18);
    if (!docked) {
      context.strokeStyle = 'rgba(143, 208, 232, 0.4)';
      context.setLineDash([4, 6]);
      context.beginPath();
      context.arc(x, y, DOCK.range, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function drawSite(site, camera, state, time) {
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
    if (site.id === 'ilya') {
      // The comet drags a tail of ice behind it.
      const tail = 70;
      const gradient = context.createLinearGradient(x, y, x - Math.cos(site.angle || 0) * tail, y - Math.sin(site.angle || 0) * tail);
      gradient.addColorStop(0, 'rgba(143, 208, 232, 0.5)');
      gradient.addColorStop(1, 'rgba(143, 208, 232, 0)');
      context.strokeStyle = gradient;
      context.lineWidth = 10;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 64, y + 34);
      context.stroke();
    }
    context.fillStyle = site.color;
    context.beginPath();
    context.arc(x, y, site.radius, 0, Math.PI * 2);
    context.fill();
    if (site.id === 'brumal') {
      context.strokeStyle = 'rgba(232, 220, 180, 0.7)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(x, y, site.radius * 1.5, site.radius * 0.42, -0.4, 0, Math.PI * 2);
      context.stroke();
    }
    if (site.id === 'vagabond') {
      context.strokeStyle = '#5c6675';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x - site.radius, y);
      context.lineTo(x + site.radius, y);
      context.moveTo(x, y - site.radius * 0.6);
      context.lineTo(x, y + site.radius * 0.6);
      context.stroke();
    }
    if (site.id === 'beacon') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
      context.strokeStyle = `rgba(242, 201, 76, ${0.25 + pulse * 0.45})`;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, site.radius + 8 + pulse * 8, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = PALETTE.text;
    context.font = `600 13px ${FONT}`;
    context.textAlign = 'center';
    const label = site.charted ? `✓ ${site.name.toUpperCase()}` : site.name.toUpperCase();
    context.fillText(label, x, y + site.radius + 18);
    if (state.scanTarget === site) {
      const progress = state.scanProgress / SCAN.seconds;
      context.strokeStyle = PALETTE.scan;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(x, y, site.radius + 12, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.scan;
      context.font = `600 12px ${FONT}`;
      context.fillText('SCANNING…', x, y - site.radius - 16);
    }
  }

  function drawAsteroids(state, camera) {
    context.fillStyle = '#8a7f74';
    for (const rock of state.asteroids) {
      const x = rock.x - camera.x;
      const y = rock.y - camera.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      context.beginPath();
      for (let index = 0; index < 7; index += 1) {
        const angle = (index / 7) * Math.PI * 2 + rock.spin;
        const radius = rock.size * (0.75 + ((index * 37) % 10) / 40);
        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;
        if (index === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
    }
  }

  function drawShip(state, camera, thrusting) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    context.save();
    context.translate(x, y);
    context.rotate(ship.angle);
    if (thrusting && ship.fuel > 0) {
      const flicker = 12 + Math.random() * 10;
      context.fillStyle = '#ff9d45';
      context.beginPath();
      context.moveTo(-SHIP.radius * 0.8, 7);
      context.lineTo(-SHIP.radius - flicker, 0);
      context.lineTo(-SHIP.radius * 0.8, -7);
      context.closePath();
      context.fill();
    }
    const blink = ship.invulnerable > 0 && Math.floor(ship.invulnerable * 12) % 2 === 0;
    context.globalAlpha = blink ? 0.35 : 1;
    context.fillStyle = '#dfe7f2';
    context.beginPath();
    context.moveTo(SHIP.radius + 6, 0);
    context.lineTo(-SHIP.radius, 10);
    context.lineTo(-SHIP.radius * 0.55, 0);
    context.lineTo(-SHIP.radius, -10);
    context.closePath();
    context.fill();
    context.fillStyle = '#4fc3f7';
    context.beginPath();
    context.arc(2, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.globalAlpha = 1;
  }

  function drawNavMarker(state, camera, nav) {
    if (!nav) return;
    const ship = state.ship;
    const distance = Math.hypot(nav.x - ship.x, nav.y - ship.y);
    context.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    context.setLineDash([6, 8]);
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(ship.x - camera.x, ship.y - camera.y);
    context.lineTo(nav.x - camera.x, nav.y - camera.y);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = PALETTE.nav;
    context.lineWidth = 2;
    const nx = nav.x - camera.x;
    const ny = nav.y - camera.y;
    context.beginPath();
    context.moveTo(nx - 12, ny);
    context.lineTo(nx, ny - 12);
    context.lineTo(nx + 12, ny);
    context.lineTo(nx, ny + 12);
    context.closePath();
    context.stroke();
    context.fillStyle = PALETTE.nav;
    context.font = `600 12px ${FONT}`;
    context.textAlign = 'center';
    context.fillText(`${Math.round(distance)}u`, nx, ny - 18);
  }

  function drawBar(x, y, width, label, value, max, color, lowColor) {
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    context.fillRect(x, y, width, 18);
    const ratio = clamp(value / max, 0, 1);
    context.fillStyle = ratio < 0.25 && lowColor ? lowColor : color;
    context.fillRect(x + 2, y + 2, (width - 4) * ratio, 14);
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, 18);
    context.fillStyle = PALETTE.text;
    context.font = `600 11px ${FONT}`;
    context.textAlign = 'left';
    context.fillText(`${label} ${Math.round(value)}`, x + 6, y + 13);
  }

  function drawHud(state, screen, nav) {
    const ship = state.ship;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, VIEW.width, 46);
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, 46);
    context.lineTo(VIEW.width, 46);
    context.stroke();
    drawBar(14, 14, 180, 'FUEL', ship.fuel, SHIP.fuelMax, PALETTE.fuel, PALETTE.fuelLow);
    drawBar(206, 14, 180, 'HULL', ship.hull, SHIP.hullMax, PALETTE.hull, PALETTE.danger);
    context.fillStyle = PALETTE.text;
    context.font = `600 14px ${FONT}`;
    context.textAlign = 'left';
    context.fillText(`TIME ${formatTime(state.timeLeft)}`, 410, 28);
    context.fillText(`SURVEY ${state.score}`, 520, 28);
    context.fillText(`CHARTED ${state.chartedCount}/11`, 660, 28);
    context.textAlign = 'right';
    context.fillStyle = state.nearStar ? PALETTE.danger : PALETTE.muted;
    context.fillText(state.nearStar ? 'WARNING: STAR HEAT' : 'STARLIGHT CARTOGRAPHER', VIEW.width - 14, 28);
    context.textAlign = 'left';

    // Discovery log, bottom-left.
    const log = state.log.slice(-LOG_LINES);
    const logHeight = log.length * 18 + 12;
    context.fillStyle = PALETTE.panel;
    context.fillRect(14, VIEW.height - logHeight - 14, 460, logHeight);
    context.strokeStyle = PALETTE.panelBorder;
    context.strokeRect(14, VIEW.height - logHeight - 14, 460, logHeight);
    context.fillStyle = PALETTE.accent;
    context.font = `700 11px ${FONT}`;
    context.fillText('DISCOVERY LOG', 24, VIEW.height - logHeight + 4);
    context.font = `12px ${FONT}`;
    log.forEach((line, index) => {
      context.fillStyle = index === log.length - 1 ? PALETTE.text : PALETTE.muted;
      context.fillText(line.slice(0, 64), 24, VIEW.height - logHeight + 24 + index * 18);
    });

    drawMinimap(state);
    if (screen === SCREEN_PLAY && state.scanTarget) {
      context.fillStyle = PALETTE.scan;
      context.font = `600 13px ${FONT}`;
      context.textAlign = 'center';
      context.fillText(`Scanning ${state.scanTarget.name}… hold still`, VIEW.width / 2, 70);
      context.textAlign = 'left';
    }
    if (nav && screen === SCREEN_PLAY) {
      context.fillStyle = PALETTE.muted;
      context.font = `12px ${FONT}`;
      context.fillText('Click a planet to scan it when in range — click empty space to set a nav marker.', 14, 64);
    }
  }

  function drawMinimap(state) {
    const mapX = VIEW.width - MINIMAP.width - MINIMAP.margin;
    const mapY = VIEW.height - MINIMAP.height - MINIMAP.margin;
    const scaleX = MINIMAP.width / SECTOR.width;
    const scaleY = MINIMAP.height / SECTOR.height;
    context.fillStyle = PALETTE.panel;
    context.fillRect(mapX, mapY, MINIMAP.width, MINIMAP.height);
    context.strokeStyle = PALETTE.panelBorder;
    context.strokeRect(mapX, mapY, MINIMAP.width, MINIMAP.height);
    context.fillStyle = PALETTE.accent;
    context.font = `700 11px ${FONT}`;
    context.fillText('SECTOR CHART', mapX + 8, mapY + 15);
    context.fillStyle = '#ffb347';
    context.beginPath();
    context.arc(mapX + STAR.x * scaleX, mapY + STAR.y * scaleY, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.station;
    context.fillRect(mapX + STATION.x * scaleX - 3, mapY + STATION.y * scaleY - 3, 6, 6);
    for (const site of state.sites) {
      if (site.anomaly && !state.beaconRevealed && !site.charted) continue;
      const x = mapX + site.x * scaleX;
      const y = mapY + site.y * scaleY;
      if (site.charted) {
        context.fillStyle = site.color;
        context.beginPath();
        context.arc(x, y, 3.5, 0, Math.PI * 2);
        context.fill();
      } else {
        context.strokeStyle = '#7c8aa5';
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(x, y, 3, 0, Math.PI * 2);
        context.stroke();
        if (site.anomaly) {
          context.fillStyle = '#7c8aa5';
          context.font = `700 10px ${FONT}`;
          context.textAlign = 'center';
          context.fillText('?', x, y - 5);
          context.textAlign = 'left';
        }
      }
    }
    const ship = state.ship;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(mapX + ship.x * scaleX, mapY + ship.y * scaleY, 3, 0, Math.PI * 2);
    context.fill();
    const camera = cameraFor(ship);
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.strokeRect(
      mapX + camera.x * scaleX, mapY + camera.y * scaleY,
      VIEW.width * scaleX, VIEW.height * scaleY,
    );
  }

  function drawOverlay(title, lines, accent) {
    context.fillStyle = 'rgba(4, 7, 15, 0.72)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.textAlign = 'center';
    context.fillStyle = accent || PALETTE.text;
    context.font = `700 52px ${FONT}`;
    context.fillText(title, VIEW.width / 2, 250);
    context.fillStyle = PALETTE.text;
    context.font = `20px ${FONT}`;
    lines.forEach((line, index) => {
      context.fillText(line, VIEW.width / 2, 300 + index * 32);
    });
    context.textAlign = 'left';
  }

  function draw(state, screen, best, extra) {
    resize();
    const time = state.elapsed;
    const camera = cameraFor(state.ship);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.save();
    context.beginPath();
    context.rect(0, 0, VIEW.width, VIEW.height);
    context.clip();
    drawStarfield(camera);
    drawNebulae(camera);
    drawOrbitRings(state.sites, camera);
    drawStar(camera);
    drawStation(camera, state.docked);
    drawAsteroids(state, camera);
    for (const site of state.sites) drawSite(site, camera, state, time);
    drawNavMarker(state, camera, extra.nav || null);
    drawShip(state, camera, extra.thrusting || false);
    context.restore();
    drawHud(state, screen, extra.nav || null);

    if (screen === SCREEN_TITLE) {
      drawOverlay('STARLIGHT CARTOGRAPHER', [
        'Chart all 11 sites of the Helios sector before the mission clock runs out.',
        'W / Up — thrust    A / D — steer    S — brake    E or click — scan a nearby world',
        'Click empty space to set a nav marker. Dock at Wayfarer Station to refuel and repair.',
        'Scoop hydrogen at the gas giant Brumal. Beware the asteroid belt and the star’s heat.',
        best > 0 ? `Best survey score: ${best}` : 'Your first survey awaits.',
        'Press Space or click to launch.',
      ], PALETTE.accent);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['Press P or Space to keep flying.'], PALETTE.text);
    } else if (screen === SCREEN_WIN) {
      drawOverlay('MISSION COMPLETE', [
        `All 11 sites charted. Survey score: ${state.score}.`,
        `Time to spare: ${formatTime(state.timeLeft)}.`,
        best > 0 ? `Best survey score: ${best}` : '',
        'Press Space to fly another survey.',
      ], PALETTE.scan);
    } else if (screen === SCREEN_LOSE) {
      drawOverlay('MISSION FAILED', [
        state.overReason === 'time'
          ? 'The mission clock ran out with sites still uncharted.'
          : 'Your ship was lost in the Helios sector.',
        `Survey score: ${state.score}. Charted ${state.chartedCount}/11 sites.`,
        best > 0 ? `Best survey score: ${best}` : '',
        'Press Space to try again.',
      ], PALETTE.danger);
    }
    if (extra.muted) {
      context.fillStyle = PALETTE.muted;
      context.font = `600 12px ${FONT}`;
      context.textAlign = 'right';
      context.fillText('SOUND OFF (M)', VIEW.width - 14, 64);
      context.textAlign = 'left';
    }
  }

  return { draw, toWorld, cameraFor };
}
