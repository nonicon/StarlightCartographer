// Every tuning number, colour and site definition for Starlight Cartographer in one
// place. The sector is a fixed 3600 by 2600 world; the renderer scales a 1280 by 720
// view of it to the window, so no rule below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Logical view size the renderer draws (the canvas is scaled to fit the window). */
export const VIEW = { width: 1280, height: 720 };

/** The explorable sector, in world units. */
export const SECTOR = { width: 3600, height: 2600 };

/** Length of one mission, in seconds. */
export const MISSION_SECONDS = 360;

/** Where the best survey score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-cartographer.best';

/** The ship: nimble thrust, gentle linear drag, a firm brake. */
export const SHIP = {
  radius: 14,
  thrustAccel: 340,
  turnRate: 3.1,
  /** Linear drag per second: terminal speed under full thrust stays well above 400. */
  drag: 0.35,
  brake: 2.4,
  maxSpeed: 430,
  fuelMax: 100,
  /** Fuel burned per second of thrust. */
  thrustBurn: 2.1,
  hullMax: 100,
  /** Seconds of protection after a collision. */
  invulnerable: 1.2,
};

/** Scanning a site: how close the ship must be, and how long the scan takes. */
export const SCAN = { range: 330, seconds: 1.2, pointsPlanet: 100, pointsAnomaly: 150 };

/** Docking at Wayfarer Station: range, approach speed, and refill rates. */
export const DOCK = { range: 120, maxSpeed: 90, fuelPerSecond: 45, hullPerSecond: 25 };

/** The star at the sector's heart. */
export const STAR = { x: 1800, y: 1300, radius: 92, heatRadius: 170, heatDamage: 6 };

/** Wayfarer Station, the one safe harbour in the sector. */
export const STATION = { x: 2560, y: 1980, radius: 34 };

/** The asteroid belt: a ring around the star, and how many rocks drift in it. */
export const BELT = { inner: 980, outer: 1180, count: 44, rockRadius: 15, hitDamage: 8 };

/** Planets orbit the star. Angle is the starting angle, speed the orbit rate. */
export const PLANETS = [
  { id: 'cinder', name: 'Cinder', kind: 'Scorched rock', orbit: 330, angle: 0.6, speed: 0.055, radius: 26, color: '#d97b4f', points: 100, note: 'A scorched rock world, its surface cracked by solar flares.' },
  { id: 'verdant', name: 'Verdant', kind: 'Garden world', orbit: 500, angle: 2.4, speed: 0.042, radius: 34, color: '#58b368', points: 100, note: 'A garden world, green continents under swirling cloud.' },
  { id: 'brumal', name: 'Brumal', kind: 'Gas giant', orbit: 690, angle: 4.1, speed: 0.033, radius: 58, color: '#c9a86a', points: 100, note: 'A banded gas giant. Its hydrogen clouds can be scooped for fuel.' },
  { id: 'thale', name: 'Thale', kind: 'Ocean world', orbit: 870, angle: 1.2, speed: 0.027, radius: 38, color: '#4f8fd9', points: 100, note: 'An ocean world with no land in sight, only endless blue.' },
  { id: 'ferrum', name: 'Ferrum', kind: 'Iron world', orbit: 1050, angle: 5.3, speed: 0.022, radius: 30, color: '#b08968', points: 100, note: 'An iron world, its rusted plains rich in heavy metals.' },
  { id: 'glaciem', name: 'Glaciem', kind: 'Ice world', orbit: 1250, angle: 3.0, speed: 0.018, radius: 36, color: '#bfe3ea', points: 100, note: 'An ice world, glaciers glowing faint blue in starlight.' },
  { id: 'aurel', name: 'Aurel', kind: 'Desert world', orbit: 1460, angle: 0.2, speed: 0.015, radius: 32, color: '#e0b64f', points: 100, note: 'A desert world of golden dunes and ancient dry seas.' },
  { id: 'noctis', name: 'Noctis', kind: 'Dark world', orbit: 1660, angle: 2.9, speed: 0.012, radius: 28, color: '#7a6ba8', points: 100, note: 'A dark world on the edge of the sector, lit only by starlight.' },
];

/** Anomalies sit at fixed points (the comet drifts along an ellipse instead). */
export const ANOMALIES = [
  { id: 'vagabond', name: 'SS Vagabond', kind: 'Derelict ship', x: 620, y: 520, radius: 22, color: '#9aa5b1', points: 150, note: 'A derelict colony ship, dark and silent for a century.' },
  { id: 'beacon', name: 'First Light Beacon', kind: 'Ancient beacon', x: 3060, y: 620, radius: 20, color: '#f2c94c', points: 150, note: 'An ancient beacon, still broadcasting. Its signal reveals the sector.' },
  { id: 'ilya', name: 'Comet Ilya', kind: 'Comet', x: 0, y: 0, radius: 18, color: '#8fd0e8', points: 150, note: 'Comet Ilya, a wanderer of ice and dust on a long ellipse.' },
];

/** Comet Ilya's elliptical path around the star. */
export const COMET = { centreX: 1800, centreY: 1300, semiA: 1500, semiB: 900, speed: 0.02, startAngle: 5.6 };

/** Fuel granted for charting the gas giant Brumal. */
export const BRUMAL_FUEL_BONUS = 30;

/** Nebula clouds painted behind the sector, for depth. */
export const NEBULAE = [
  { x: 500, y: 500, radius: 620, color: 'rgba(88, 60, 140, 0.20)' },
  { x: 3100, y: 2100, radius: 700, color: 'rgba(30, 90, 120, 0.20)' },
  { x: 1900, y: 400, radius: 520, color: 'rgba(140, 60, 80, 0.14)' },
  { x: 900, y: 2200, radius: 560, color: 'rgba(60, 110, 70, 0.14)' },
];

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelBorder: '#2a3a5c',
  text: '#e8eef7',
  muted: '#93a1b8',
  accent: '#ffd166',
  fuel: '#58d68d',
  fuelLow: '#e5534b',
  hull: '#4fc3f7',
  danger: '#e5534b',
  nav: '#ffd166',
  scan: '#7ef0c1',
  star: '#ffb347',
  station: '#8fd0e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
