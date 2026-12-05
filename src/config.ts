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
 * bottom. Chirps, Tickers, Clappers and Steppers are drawn head-up, so they turn a quarter to face left; Thumpers are
 * drawn upside down. One that hangs from the ceiling is mirrored top to bottom on screen.
 */
export const FACING: Partial<Record<SpriteKey, { angle?: number; flipY?: boolean }>> = {
  chirp: { angle: -90 },
  ticker: { angle: -90 },
  thumper: { flipY: true },
  clapper: { angle: -90 },
  stepper: { angle: -90 },
};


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

/** Your notes: speed px/s and damage. */
export const GUN = {
  note: { speed: 300, dmg: 1 },
};

/** The waveforms the Echo fires, in the order the Patch's facets show them (top to bottom). */
export const WAVE_ORDER = ['saw', 'square', 'sine'] as const;
export type Wave = (typeof WAVE_ORDER)[number];

/**
 * Each waveform at levels 1-3 (array index 0-2). SAW: a fan of darts, `spread` rad apart. SQUARE: pulses at the
 * angles given (radians, mirrored up and down) that bounce off the floor and ceiling. SINE: two crossing strands
 * `amp` px high that pass through terrain.
 */
export const WAVES = {
  saw: { n: [3, 3, 5], spread: 0.16, speed: 260, dmg: [1, 1.5, 1.5] },
  square: { angles: [[0.61], [0.61], [0.61, 0.3]], speed: 200, bounces: [1, 2, 2], dmg: [1.5, 2, 2] },
  sine: { amp: [8, 12, 16], speed: 230, dmg: [1.2, 1.6, 2] },
};

/**
 * The Echo away from the craft: launched at `launch` px/s, it slows to hover at `hoverX` and drifts to your height at
 * `follow` px/s; recalled, it homes at `recall` px/s and joins whichever end touches it (`catch` px).
 */
export const ECHO = { offset: 11, launch: 260, hoverX: WIDTH - 130, follow: 40, recall: 230, catch: 11 };

/**
 * The Tone, Stage I's boss: a core in four turning oscillator rings. It glides in over the boss section's first bar
 * to `x` (just past where a sent-out Echo hovers, so you can park the Echo in it) and bobs `bob` px. The rings
 * (radii `rings`) shield the core except in the rest bar, when they open out `open`x and the core (radius `core`)
 * takes damage; an Echo inside the opened inner ring hurts it too. `hp`; the phrase changes at half. The craft keeps
 * `keepOut` px to its left. `pts` for the kill, x2 if resonant; `noHit` for a stage without a hit.
 */
export const BOSS = { x: WIDTH - 116, bob: 18, hp: 100, pts: 5000, core: 10, rings: [12, 18, 24, 30], open: 1.4, keepOut: 46, noHit: 10000 };

/** Seconds from the boss's last breath to the next stage (or the title). */
export const CLEAR = { boom: 1.6, panel: 5 };

/** Voices: up to `max`, `offset` px above and below the craft; they block shots within `r` px. */
export const VOICE = { max: 2, offset: 11, r: 4, scale: 0.75, fullBonus: 500 };

/**
 * CHARGE: hold to fill a tier per beat held (at `tierAt` beats); let go for a beam that sweeps right, piercing.
 * A release at `resonantTier` or higher within RESONANT_WINDOW of a beat is resonant: `resonant`x width and damage,
 * and its kills pay double.
 */
export const CHARGE = {
  tierAt: [0.85, 1.85, 2.85],
  width: [0, 6, 10, 16],
  dmg: [0, 3, 6, 12],
  resonantTier: 2,
  resonant: 1.5,
  /** The beam's head speed and longest length, px/s and px. */
  speed: 560,
  length: 280,
};

/** Pickups drift with the world; you take one within `catch` px (a Patch's facets are `facet` px apart). */
export const PICKUP = { drift: 30, catch: 8, facet: 11 };

/** The parts that don't fire are listed too. r is the hit radius, sc the sprite scale. */
export const FOES = {
  chirp: { hp: 1, pts: 100, r: 5, sc: 1 },
  ticker: { hp: 2, pts: 150, r: 5, sc: 1 },
  thumper: { hp: 3, pts: 200, r: 6, sc: 1 },
  clapper: { hp: 3, pts: 250, r: 6, sc: 1 },
  sweeper: { hp: 10, pts: 400, r: 12, sc: 2 },
  stepper: { hp: 2, pts: 200, r: 5, sc: 1 },
  carrier: { hp: 4, pts: 300, r: 6, sc: 1 },
} as const;
export type FoeKind = keyof typeof FOES;

/** Enemy shots: speed px/s and hit radius px. Each kind has its own shape. */
export const ESHOT = {
  /** Thumper: one hollow ring, slow, aimed. */
  ring: { speed: 68, r: 4 },
  /** Ticker: three needles in a line, `gap` px apart, fast, aimed. */
  needle: { speed: 130, r: 2, n: 3, gap: 7 },
  /** Clapper: four squares in a fan about the aim, angles in radians. */
  square: { speed: 78, r: 2.5, fan: [-0.39, -0.13, 0.13, 0.39] },
  /** Stepper: a triangle thrown to land where the craft is after `flight` s, under `gravity` px/s² towards its side. */
  tri: { r: 2.5, flight: 1.1, gravity: 220 },
};

/**
 * Sweeper: a line `length` px from it. It's dotted (harmless) from its fire step for `dotted` sixteenths, then solid
 * for `solid` sixteenths, turning through `arc` radians across where the craft was. `r` is its hit half-width.
 */
export const SWEEP = { length: 460, dotted: 4, solid: 8, arc: 0.7, r: 1.5 };

/** How the enemies move, px/s. Sweepers glide in to `holdX`, hold `hold` s, then leave. */
export const MOVE = {
  ticker: { speed: 48, track: 22, wobble: 8 },
  clapper: { speed: 30, bob: 10 },
  sweeper: { enter: 45, holdX: WIDTH - 52, hold: 15, leave: 50 },
  stepper: { walk: 16 },
  carrier: { speed: 28, bob: 12 },
};

/** Chirps: formation spacing and flight. */
export const CHIRP = { gap: 18, speed: 55, wave: 16, rate: 2.2, beatHop: 4 };

/** Terrain: the floor and ceiling's wave height per song section, and its wavelength px. */
export const TERRAIN = {
  amp: { INTRO: 3, VERSE: 6, BUILD: 4, DROP: 12, BREAK: 5 } as Record<string, number>,
  wavelength: 170,
  /** Clearance from the screen edges to the wave's centre line, px. */
  inset: 16,
};

/** The spring grid behind the action. */
/**
 * The music's spectrum, inside the floor and mirrored in the ceiling: one bar every `pitch` px, log-spaced from `lo`
 * to `hi` Hz, `height` px at full level (the terrain's edge cuts it off), in `seg` px segments. Higher bars gain `tilt` (of full scale) per
 * octave, about 3 dB, as analysers do, so the treble shows. Each falls at `fall` (of full height per second) and its
 * peak cap is held `hold` s.
 */
export const SPECTRUM = { fft: 8192, pitch: 8, lo: 50, hi: 5000, tilt: 0.045, height: 40, seg: 2, fall: 1.6, hold: 0.35, alpha: 0.45 };

/**
 * Attract mode's stand-in spectrum (no audio): each note the song asks for spreads into neighbouring bars, falling
 * `slope` dB an octave as a real analyser's does, scaled by `gain`. Tuned against the real spectrum, side by side, in
 * Stage IV's verse, build and drop (BUILD-PLAN Decisions).
 */
export const GHOST = { gain: 0.06, slope: 24 };

/**
 * The map's colours, kept off the shots' (enemy pink-red, player pale cyan) and stepped in lightness, dark to bright:
 * grid, fill, spectrum, edge. The spectrum runs violet (bass) to blue to teal (treble). None of it carries information.
 */
/** A stage's map colours: the grid, the floor and ceiling's fill, the spectrum's three stops, the edge and its dots. */
export interface Look {
  grid: number;
  fill: number;
  spectrum: readonly [number, number, number];
  edge: number;
  dots: number;
}

export const MAP: Look = {
  grid: 0x6a4cff,
  fill: 0x0c0a1e,
  spectrum: [0x8a4dff, 0x3d7bff, 0x1fd6b4],
  edge: 0xffd27a,
  dots: 0xffb050,
};

/** The craft's wake in the grid: a push `behind` px back from the craft, against its flight, within `radius` px. */
export const WAKE = { behind: 10, radius: 24, strength: 120 };

export const GRID = { size: 13, stiffness: 30, coupling: 60, damping: 3, maxDisplace: 10 };

/** Effects caps, so a busy moment can't cost frames. Reduced motion keeps a third of the particles. */
export const FX = { particles: 700, streaks: 120, rings: 40, popups: 12 };

/** Touch controls (sizes in design px; M7 restyles them). */
export const TOUCH = { stick: { r: 26 }, charge: { r: 20 }, echo: { r: 13 }, grab: 1.5, deadzone: 0.15, side: 0.4 };
