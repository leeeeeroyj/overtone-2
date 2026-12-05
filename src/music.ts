import type { BeatClock } from './beat';
import { formBars, type Form } from './stages/form';
import type { Synth, VoiceOptions } from './synth';

/** MIDI note to Hz. */
export const mf = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** The music sits under the sound effects and enemy fire. */
const MUSIC_GAIN = 0.5;
/** How far ahead sixteenths are scheduled on the audio clock, s. */
const LOOKAHEAD = 0.15;

/** What a song's `play` can do on a sixteenth: notes by MIDI number, noise, the kick, and the bar's chord. */
export interface Mixer {
  /** Seconds per sixteenth. */
  step: number;
  chord(bar: number): number[];
  voice(type: OscillatorType, midi: number, dur: number, vol: number, at: number, opts?: VoiceOptions): void;
  noise(vol: number, dur: number, filter: BiquadFilterType, freq: number, at: number, q?: number, sweepTo?: number): void;
  kick(at: number): void;
}

export interface Song {
  bpm: number;
  form: Form;
  /** A chord per bar, looped: root (MIDI) and whether it's major. */
  chords: readonly (readonly [number, boolean])[];
  /** The chords for a bar of the form, if they change partway (Stage V lifts to major). */
  chordsFor?(bar: number): readonly (readonly [number, boolean])[];
  /** Plays sixteenth `step` (counted from the stage's start) at audio time `at`. */
  play(m: Mixer, step: number, at: number): void;
}

/**
 * Where sixteenth `step` falls in the song form. A stage plays the form once and then the boss section for as long
 * as the boss lives; the dev arena loops the form instead. The stage uses it too, so they agree.
 */
export const formStep = (song: Song, step: number, loop = false) => (loop ? step % (formBars(song.form) * 16) : step);

/** The chord tones (root, third, fifth, MIDI) of a song's bar. */
export function chordTones(song: Song, bar: number) {
  const list = song.chordsFor?.(bar) ?? song.chords;
  const [r, major] = list[((bar % list.length) + list.length) % list.length];
  return [r, r + (major ? 4 : 3), r + 7];
}

/**
 * The band. Each sixteenth is scheduled on the audio clock a little ahead, at the moment the beat clock (which
 * follows the same clock) reaches it, so the music lands on the grid however uneven the frames are.
 */
export class Band {
  /** Stopped (stage clear or game over). */
  quiet = false;
  /** Every kick scheduled: the sixteenth and its audio time (the tests compare these with the beat clock). */
  readonly kicks: { step: number; at: number }[] = [];
  /** Notes and noises scheduled, of any kind. */
  notes = 0;
  private next = 0;
  private anchors = -1;
  /** The sixteenth being played, for the kick log. */
  private current = 0;
  private readonly mixer: Mixer;

  constructor(private readonly synth: Synth, readonly song: Song, private readonly loop = false) {
    const s = synth;
    this.mixer = {
      step: 60 / song.bpm / 4,
      chord: (bar) => chordTones(song, bar),
      voice: (type, midi, dur, vol, at, opts) => (this.notes++, s.voice(type, mf(midi), mf(midi), dur, vol * MUSIC_GAIN, at, opts)),
      noise: (vol, dur, filter, freq, at, q, sweepTo) => (this.notes++, s.noise(vol * MUSIC_GAIN, dur, filter, freq, at, q, sweepTo)),
      kick: (at) => {
        s.voice('sine', 150, 42, 0.18, 0.9 * MUSIC_GAIN, at);
        this.kicks.push({ step: this.current, at });
        if (this.kicks.length > 600) this.kicks.splice(0, 100);
      },
    };
  }

  private play(step: number, at: number) {
    this.current = step;
    this.song.play(this.mixer, formStep(this.song, step, this.loop), at);
  }

  /** Call every frame after the beat clock has advanced. */
  update(beat: BeatClock) {
    const now16 = Math.floor((beat.time / beat.spb) * 4);
    if (!beat.locked || !this.synth.live || this.quiet) {
      // Silent: skip ahead, so turning the sound on doesn't play a backlog.
      this.next = now16 + 1;
      return;
    }
    if (beat.anchors !== this.anchors) {
      this.anchors = beat.anchors;
      this.next = Math.max(this.next, now16 + 1);
    }
    const now = this.synth.now;
    for (;;) {
      const at = beat.audioAt(this.next / 4)!;
      if (at > now + LOOKAHEAD) break;
      if (at >= now - 0.005) this.play(this.next, at);
      this.next++;
    }
  }
}
