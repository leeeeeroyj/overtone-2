export const WIDTH = 416;
export const HEIGHT = 228;
/** Top bar height: the play area starts below it. */
export const TOP = 16;

/**
 * The canvas renders at this multiple of the design size. The game scene zooms its camera by it, and the HUD scene
 * zooms by half as much, so native 16 px sprites show at half size there without being shrunk.
 */
export const RENDER_SCALE = 4;
export const HUD_SCALE = RENDER_SCALE / 2;

/** Michroma for the name and big banners, Chakra Petch for every other word and number. Self-hosted in assets/fonts. */
export const FONT_TITLE = 'Michroma, sans-serif';
export const FONT = '"Chakra Petch", sans-serif';

export const COLORS = {
  void: 0x04050a,
  ink: 0xeeebe3,
  dim: 0xa9a79f,
  signal: 0xff5b3a,
};

export const TEXT = {
  ink: '#eeebe3',
  dim: '#a9a79f',
  signal: '#ff5b3a',
};

/** Sprite slots exported by tools/sprites.py to assets/sprites/<slot>.png. */
export const SPRITES = [
  'player', 'echo', 'voice', 'patch', 'chirp', 'ticker', 'thumper', 'clapper', 'sweeper', 'stepper', 'carrier', 'core',
] as const;
export type SpriteKey = (typeof SPRITES)[number];

/** The chosen craft sprite is drawn nose-down, so it turns this far (degrees) to fly right. */
export const PLAYER_ANGLE = -90;

/**
 * How each enemy sprite is turned to face the craft, as drawn on a floor or in the air: degrees, and flipped top to
 * bottom. Chirps and Tickers are drawn head-up, so they turn a quarter to face left; Thumpers are drawn upside down.
 * One that hangs from the ceiling flips again.
 */
export const FACING: Partial<Record<SpriteKey, { angle?: number; flipY?: boolean }>> = {
  chirp: { angle: -90 },
  ticker: { angle: -90 },
  thumper: { flipY: true },
};

/** Stage I's tempo, beats per minute. */
export const BPM = 128;

/** Seconds either side of a beat in which a charge release at tier 2+ is resonant. */
export const RESONANT_WINDOW = 0.09;

/** The world scrolls left this fast, px/s. */
export const SCROLL = 40;

/** Draw order, back to front. Enemy shots are always on top, above every effect. */
export const DEPTH = {
  grid: 0,
  terrain: 5,
  spectrum: 6,
  edge: 7,
  pickups: 10,
  pshots: 15,
  foes: 20,
  craft: 25,
  effects: 30,
  popups: 35,
  eshotGlow: 40,
  eshots: 45,
};

export const PLAY = {
  ships: 3,
  extraShip: 50000,
  /** The craft's speed, px/s, and how close it may fly to the screen's left and right edges. */
  speed: 115,
  minX: 10,
  maxX: WIDTH - 70,
  startX: 80,
  /** Blinking after a hit that cost a Voice, a level or the Echo, s; after losing a ship, s. */
  invuln: 1,
  respawn: 2,
  /** How far the craft is pushed back off the floor or ceiling after touching it, px. */
  bounce: 8,
  /** Collision radii, px. */
  craftR: 2.5,
  echoR: 4.5,
  /** Running into an enemy costs a hit and does this much damage to it. */
  ramDamage: 2,
  /** A knocked-loose Echo is flung this far ahead, px, and can't be taken back for this long, s. */
  echoKnock: 40,
  echoRegrab: 0.6,
  /** The Echo's contact damage per second. */
  echoDps: 6,
  /** A whole formation killed. */
  chordBonus: 1000,
  chordSize: 5,
  /** After the last ship goes, s before the game-over panel takes input. */
  gameOver: 1.2,
};

/** Your shots: speed px/s and damage. */
export const GUN = {
  note: { speed: 300, dmg: 1 },
  /** The Echo's SAW fan: darts, spread (rad) between them, speed, damage at L1 and L2+. */
  saw: { n: 3, nL3: 5, spread: 0.16, speed: 260, dmg: [1, 1.5] },
};

/** The parts that don't fire are listed too. r is the hit radius, sc the sprite scale. */
export const FOES = {
  chirp: { hp: 1, pts: 100, r: 5, sc: 1 },
  thumper: { hp: 3, pts: 200, r: 6, sc: 1 },
} as const;
export type FoeKind = keyof typeof FOES;

/** Enemy shots: speed px/s and hit radius px. Each kind has its own shape. */
export const ESHOT = {
  ring: { speed: 68, r: 4 },
};

/** Chirps: formation spacing and flight. */
export const CHIRP = { gap: 18, speed: 55, wave: 16, rate: 2.2, beatHop: 4 };

/** Terrain: the floor and ceiling's wave height per song section, and its wavelength px. */
export const TERRAIN = {
  amp: { INTRO: 3, VERSE: 6, BUILD: 4, DROP: 12, BREAK: 5 } as Record<string, number>,
  wavelength: 170,
  /** Clearance from the screen edges to the wave's centre line, px. */
  inset: 16,
  /** How much the kick swells the wave. */
  kick: 0.35,
};

/** The spring grid behind the action. */
/**
 * The music's spectrum, inside the floor and mirrored in the ceiling: one bar every `pitch` px, log-spaced from `lo`
 * to `hi` Hz, `height` px at full level (the terrain's edge cuts it off), in `seg` px segments. Higher bars gain `tilt` (of full scale) per
 * octave, about 3 dB, as analysers do, so the treble shows. Each falls at `fall` (of full height per second) and its
 * peak cap is held `hold` s.
 */
export const SPECTRUM = { fft: 8192, pitch: 8, lo: 50, hi: 5000, tilt: 0.045, height: 40, seg: 2, fall: 1.6, hold: 0.35, alpha: 0.45 };

export const GRID = { size: 13, stiffness: 30, coupling: 60, damping: 3, maxDisplace: 10 };

/** Effects caps, so a busy moment can't cost frames. Reduced motion keeps a third of the particles. */
export const FX = { particles: 700, streaks: 120, rings: 40, popups: 12 };

/** Touch controls (sizes in design px; M7 restyles them). */
export const TOUCH = { stick: { r: 26 }, charge: { r: 20 }, echo: { r: 13 }, grab: 1.5, deadzone: 0.15, side: 0.4 };
