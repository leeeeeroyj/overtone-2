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

/** Stage I's tempo, beats per minute. */
export const BPM = 128;
