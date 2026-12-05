<div align="center">

# Overtone 2

**Every enemy plays in the band.**

A side-scrolling shooter set inside a giant synthesizer, where five stages are five songs and everything fires on the beat. It runs in the browser with a keyboard, mouse, controller or touch screen.

### [▶ Play it now](https://leeeeeroyj.github.io/overtone-2/)

[![Deploy](https://github.com/leeeeeroyj/overtone-2/actions/workflows/deploy.yml/badge.svg)](https://github.com/leeeeeroyj/overtone-2/actions/workflows/deploy.yml)
![Phaser 4](https://img.shields.io/badge/Phaser-4-8a5cf6)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

![Overtone 2: the craft, with a Voice above and below it and the Echo on its nose, fires a spread of square pulses through a drop in the Sequencer stage. A Carrier drifts in on the right, a turret flashes white on the floor's lit deck, and the music's spectrum stands in the floor and ceiling](docs/screenshot.png)

</div>

## About

Overtone 2 is an original arcade game inspired by the mechanics of Irem's 1987 arcade game *R-Type*. It's a revision of [Overtone](https://github.com/leeeeeroyj/overtone).

- **Five stages, five songs.** Each stage is a module of the synthesizer and a trance song with an intro, verses, builds, drops and a break, two to two and a half minutes long, then a boss.
- **The enemies are the band.** Each kind plays one part and fires only on that part's beats, with its own shot shape and sound: the kick throws slow rings, the hats needles, the snare a fan of squares, the bass a sweeping line, the arpeggio lobbed triangles.
- **Each stage has a set piece.** The Filter's cave closes through the build and bursts open on the drop. In the Delay's drop the world runs backwards and everything you let past comes back. The Sequencer rolls machines of turrets along the floor, fired by a step light.
- **Bosses play a duet with you.** Three bars of call, then a rest bar when the core opens. Past half health the phrase changes.
- **Charge on the beat.** Let go of a charged beam right on the beat and it's resonant: wider, harder and worth double.
- **Drawn and played in code.** The music, every sound and every effect are made as you play: a spring grid that ripples with the kick, kills that shatter into their sprite's pixels, and a spectrum analyser in the floor and ceiling.

## How to play

Fly through each stage, shoot what's in your way and keep off the floor and ceiling. When the boss falls, the next stage starts with your score, ships and weapon carried over. The top bar shows the section of the song and the beat of the bar.

- **FIRE** (hold) streams notes from the craft, and the Echo fires your waveform.
- **CHARGE** (hold) stops your fire and fills a tier for each beat you hold it, up to three. Let go for a beam that sweeps right and pierces everything in its path. Let go at tier 2 or 3 within 0.09 s of a beat and it's **resonant**: half as wide and strong again, and its kills pay double.
- **ECHO** sends the Echo out ahead. It hovers there, drifting to your height and firing. Press ECHO again to call it back; it joins whichever end of the craft it touches, and fires backwards from the tail. It blocks shots unless it's been knocked loose, and it hurts whatever it touches.
- **Fair warning.** Anything about to fire turns white for the half-beat before it does.
- **Getting hit.** A shot, an enemy, or the floor or ceiling costs you a Voice if you have one, otherwise a weapon level, otherwise it knocks the Echo loose: catch it again. Hit again without it and you lose a ship. You come back on the spot with the Echo and blink for 2 seconds. You start with 3 ships and earn another every 50,000 points.
- **Game over.** **CONTINUE** plays the same stage again with the score at zero. **TITLE** goes back to the title, where you can start any stage you've reached.
- **High score.** Kept in your browser. Only a run that starts at Stage I and never continues can set it.
- **Bonuses.** Shoot down all five Chirps in a flock for a CHORD, 1,000 points. Clear a stage without a hit for 10,000.

| Stage | Tempo | Key | Boss |
| --- | ---: | --- | --- |
| I Oscillator | 128 | A minor | **The Tone**: a core in four turning rings |
| II Filter | 132 | D minor | **Resonance**: walls of squares with a gap to fly through |
| III Delay | 136 | F minor | **The Repeater**: copies of itself repeat every attack a beat later |
| IV Sequencer | 140 | C minor | **The Playhead**: a step light runs down a column of cells, each firing as it lights |
| V Master | 140 | E minor, lifting to E major | **The Mixer**: faders drop solid columns, each playing an earlier boss's part |

A boss takes damage only while its core is open, in the rest bar. It's worth 5,000 points, double if a resonant beam finishes it.

| Enemy | Part | Points | Hits | Behaviour |
| --- | --- | ---: | ---: | --- |
| Chirp | | 100 | 1 | Flies in flocks of five, weaving on a wave and hopping on each beat. Doesn't shoot. |
| Thumper | Kick | 200 | 3 | Sits on the floor or ceiling and fires a slow hollow ring at you on beats 1 and 3. |
| Ticker | Hats | 150 | 2 | Flies in, following your height, and fires three needles at you on the off-beats of beats 1 and 3. |
| Clapper | Snare | 250 | 3 | Drifts in and fires a fan of four squares on beats 2 and 4. |
| Stepper | Arpeggio | 200 | 2 | Walks the floor or ceiling and throws triangles that land where you are, on the first three sixteenths of beat 4. |
| Sweeper | Bass | 400 | 10 | Glides in and holds for 15 seconds. Every other bar a dotted line turns solid and sweeps through where you were. |
| Carrier | | 300 | 4 | Drifts through and drops a pickup when you destroy it. |

Carriers drop a Patch and a Voice in turn.

| Pickup | What it does |
| --- | --- |
| Patch | A crystal with three facets, one per waveform: SAW at the top, SQUARE in the middle, SINE at the bottom. Fly into the facet you want. Your own waveform goes up a level, to 3; another switches to it at the same level. |
| Voice | Flies above or below the craft, up to two. Each blocks shots and fires notes with you. With two already, it's worth 500 points. |

| Waveform | Level 1 → 3 |
| --- | --- |
| SAW | A fan of darts: 3, 3, then 5, harder from level 2. |
| SQUARE | Pulses that bounce off the floor and ceiling, once at level 1 and twice after; a second pair at level 3. |
| SINE | Two crossing strands that pass through the floor and ceiling, wider and harder each level. |

## Controls

| | Keyboard + mouse | Controller | Touch |
| --- | --- | --- | --- |
| Fly | Arrows or W A S D | Left stick or D-pad | Left thumb: put it down anywhere on the left of the screen and push |
| Fire | Hold Space, Z, J or left click | Hold A | Automatic |
| Charge | Hold X, K or right click, then let go | Hold X or RT, then let go | Hold **CHARGE**, then let go |
| Echo: send out or call back | C, L, Shift or middle click | B or RB | Tap **ECHO** |
| Pause / resume | P, or click II (top right) | Start | Tap II, then **RESUME** |
| Sound on / off | M, or click the speaker (top right) | Y | Tap the speaker |
| Start | Enter or Space, or click | A or Start | Tap |
| Back to the title | Esc | Back | **TITLE** on the pause panel |

Controllers show up once you press a button. The game pauses itself when you switch tabs. On a phone, play it sideways: turn it upright and the game pauses.

Add `?attract` to the address and the game plays itself, silently, one 40-second demo after another: a stage's drop or its boss, picked by `&seed=<n>` (or at random). It's the mode the [Arcadia](https://leeeeeroyj.github.io/arcadia/) cabinets show.

If your system asks for reduced motion, the screen doesn't shake or flash, nothing bounces to the beat, and there are a third of the particles.

## Run it locally

You need [Node.js](https://nodejs.org/) 20.19+ or 22.12+.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and build to dist/
```

Every push to `main` builds the game and deploys it to GitHub Pages.

## Project layout

```
src/
  main.ts            game setup and fonts
  config.ts          tunables: sizes, flight, weapons, enemies, shots, effects caps
  beat.ts            the beat clock everything keeps time to
  parts.ts           the fire rule: which sixteenths each part fires on
  stages/            each stage's script, set piece and song form
  songs/             each stage's song and the title theme
  entities/          enemies, bosses, machines, pickups, the Echo and shots
  terrain.ts         the floor and ceiling
  grid.ts            the spring grid behind the action
  spectrum.ts        the spectrum analyser in the floor and ceiling
  effects.ts         pixel shatter, sparks, rings, popups, shake and flash
  synth.ts           the synthesizer voices and the sound switch
  music.ts           the song player, scheduled on the audio clock
  sfx.ts             every sound effect, in key with the song
  controls.ts        keyboard, mouse and controller input
  touch.ts           the on-screen stick and buttons
  run.ts, hi.ts      what carries between stages, and the high score
  attract.ts         the ?attract demo mode's settings
  pilot.ts           the demo's pilot, and what each demo seed plays
  scenes/            title screen, the stage and the HUD
assets/sprites/      the game's 16 × 16 sprites
assets/fonts/        Michroma and Chakra Petch, with their licences
design/              concept sheet and build plan
tools/sprites.py     sprite search and export script
tools/cdp.mjs        shared headless Chrome harness for the tests
tools/*.mjs          headless Chrome checks and the balance probe
```

## Credits

- **Sprites:** from the CC0 [Angais/pixel-art-atlas-1.4m](https://huggingface.co/datasets/Angais/pixel-art-atlas-1.4m) collection of AI-generated pixel art, found with [Pixel Search](https://huggingface.co/spaces/cfahlgren1/pixel-search).
- **Fonts:** [Michroma](https://fonts.google.com/specimen/Michroma) by the Michroma Project Authors and [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) by the Chakra Petch Project Authors (both SIL Open Font License).
- **Music and sound:** composed in code for the game.
- **Engine:** [Phaser](https://phaser.io/).
- **Inspiration:** Irem's *R-Type*. Overtone 2 is an original game and isn't affiliated with or endorsed by the original's rights holders.

## License

The code is released under the [MIT License](LICENSE). The sprites in `assets/sprites/` and `design/` are CC0 (public domain), and the fonts in `assets/fonts/` are under the SIL Open Font License.
