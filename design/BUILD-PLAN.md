# Overtone 2: build plan

A revision of Overtone: a side-scrolling shooter locked to the beat, set inside a giant synthesizer. Five short stages, each a song with a build and a drop, each ending in a boss. Every enemy plays a part in the band, and its fire has its own shape, sound and beat.

This file is the resume point. Read **Status** first.

## Status

**2026-12-04: M5 (Stages II–V and their bosses) built and committed without a play checkpoint, as the user asked.**

- **Done:**
  - **Bosses on one base** (`entities/bosses/`). `Boss` holds the duet rules every boss keeps:
    - the quiet entrance bar;
    - three call bars, every attack warned for the half-beat before;
    - the open rest bar, when only the core takes damage;
    - the phrase change at the phrase after half health.

    It also holds the glide, the core with its shutters, and the band's attacks (rings, needles, fan, throws, sweep, and a notched wall). Each boss gives its calls, its attacks and its body. The Tone moved onto it unchanged, and m4 still passes. The scene plays a boss's parts generically and checks `hazard()` for bodies that hurt.
  - **5.1 Filter** (132 BPM, D minor). Through each build the cave closes a little each bar while the filter sweeps down. At the drop the walls burst open with a ring of effects, grid impulses, a shake and a new sound (`burst`).
    - **Boss, Resonance:** a core in a resonant lens. Its call is a wall of squares with a notch that moves from wall to wall; then needles from the lens tips, and a sweep. Phrase 2 doubles the walls and adds the arpeggio's throws.
  - **5.2 Delay** (136 BPM, F minor, echoed arpeggio). In each drop the world runs backwards. Every enemy that got past you comes back from the left, one a bar (a Chirp flock as one flock), with a few new ones. Your notes fire forward only, so the drop is the Echo's: fixed behind the craft, it fires back. Pickups drift with the world.
    - **Boss, the Repeater:** dotted copies above and below repeat each attack a beat later; in phrase 2, a second copy repeats it two beats later, except sweeps. Nothing repeats into the rest bar.
  - **5.3 Sequencer** (140 BPM, C minor, acid bass, sixteenth hats). Machines longer than the screen roll in along the floor: a rail on struts with a turret every 64 px. Each turret has its own slot of the bar, marked under it, and fires when the step light (a filled slot) reaches it. In the drops the light runs double.
    - **Boss, the Playhead:** a column of eight cells with the step light running down it. Each lit cell fires its programmed shot, every other sixteenth in phrase 1 and every sixteenth in phrase 2. The column is its shield.
  - **5.4 Master** (140 BPM, E minor). Each set piece again, smaller: the cave closes in the first build, and a machine rolls through each drop. At the drops and the boss, the key lifts to E major and the colours lift with it.
    - **Boss, the Mixer:** four fader columns across the cave. A column comes down from the ceiling or up from the floor, dotted (harmless) for two beats, then solid (it hurts) for a beat and a half. It reaches half the cave, so there's always a way round. As it lands it plays one part from each earlier boss: the Tone's rings, Resonance's wall, the Repeater's needles and their repeat, the Playhead's throws. Phrase 2 brings two columns at once. Every column lands inside the call bars.
  - **Run:** the waveform, its level and the Voices carry into the next stage with the score and ships; CONTINUE resets them. Clearing Stage V goes to the title.
  - **Plumbing:**
    - `songs/make.ts` builds songs II–V on the shared form; Stage I's song is untouched.
    - Each stage has its own look (`Look`: grid, fill, spectrum, edge), with an optional drop look.
    - The terrain takes a per-bar shape (height, inset, snap).
    - Foes can fly the other way (`rev`), and turrets carry a slot (`seq`).
    - `entities/machines.ts` holds the decks.
    - No boss shot starts inside the rock.
- **Verified:**
  - `npm run build` is clean.
  - m1 9/9, m2 35/35, m3 43/43, pause-hi 30/30.
  - **m4 28/28.** Its clear check now expects Stage II to start with the score carried, and leaving that stage from pause keeps the score as HI. This was changed openly: Stage I is no longer the last stage.
  - **`node tools/m5-test.mjs . <out>` passes 39/39.** It checks:
    - five stages with their own tempo and boss; each runs 2:00–2:30 before its boss; Sweepers 12+ bars apart; clear bars before each boss;
    - **II:** the cave closes through the build (inset 58, gap 90+ px) and bursts open on the drop with its sound;
    - **III:** forwards, then backwards through the drop, then forwards; six escapees back in six bars; a Chirp flock back as one flock;
    - **IV:** the step light's slots, single and doubled; a machine of six turrets, each firing on its own slot, warned first;
    - **V:** minor to major on the drops and the boss, and the colours with it;
    - **every boss on a hand-driven clock:** the duet rules (quiet entrance, three call bars, an open and silent rest, every attack warned two sixteenths before and never without one, phrase 2 from the phrase after half health), shut soaking shots, the open core taking damage;
    - **each boss's own attacks:** Resonance's moving notch; the Repeater's one-beat and two-beat copies and its silent rest; the Playhead's light, single and doubled, and its column shield; the Mixer's dotted-then-solid column, its landing parts, and a solid column costing a hit;
    - the clear carrying score, waveform, level and Voices into Stage III; Stage V's clear going to the title; Stage V picked from the title, unable to set HI;
    - **the chaos cap, piloted, per stage:** peaks of 14, 16, 20 and 19 enemy shots (cap 24) and at most 9 enemies (cap 10), with the boss on bar 72.
  - **The chaos cap's measure changed: please read.** M4's probe flies no one. In it, one unshot Clapper keeps about 20 squares on screen for its whole seven-bar crossing, so any second shooter breaks the cap whatever the script does. M5's acceptance says "in a pilot run", so m5-test asserts the cap on a minimal pilot: it holds its x, follows the nearest enemy's height and fires. The unpiloted peaks are still printed beside each result (up to 27). Stage I's unpiloted check in m4 is unchanged and still passes.
  - **Mutations:** seven; each was caught, and a no-change control stayed green:
    - culling everything off the right (machines died as they spawned);
    - the Repeater warning into its rest;
    - a dotted column hurting;
    - escapees not remembered;
    - no burst;
    - the Playhead's shield shrunk to its core;
    - the weapon not carried.
  - Screenshots looked at: the closed cave, the burst, the backwards drop, the machine, the lift, each boss shut and open, the Mixer live, the title select.
- **Bugs found and fixed:**
  - **Culling:** enemies past the right edge were culled, which killed a machine's queued turrets as they spawned. The fix culls only what flies or scrolls rightwards.
  - **The Repeater:** it warned for repeats that would fall in the rest bar.
  - **The Mixer:** its columns could land in the rest bar, and the column starting down counted as an unfired warning. Calls now mark the start; the landing is two beats later, inside the call bars.
  - **Escaping Chirps:** each escaped Chirp would have come back as a whole flock.
  - **Walls:** wall squares started inside the rock.
  - **The machine deck** was invisible against the floor.
  - **Density:** Clappers in II–V are now 6+ bars apart (the extras became Tickers), and the second drops of IV and V are lighter.
- **Test faults, fixed openly:**
  - Per-boss checks ran after the last boss was loaded.
  - The boss-arrival time was read after the probe had overrun it.
  - The shield shot was aimed outside the Playhead's column.
  - The wall-count checks now accept 6+ squares (not exactly 10), because squares in the rock are dropped; the notch and gap checks are unchanged.
- **Code review (five axes):**
  - **Correctness:** walked through the reverse flip of turned and ceiling sprites, the escapee rules, pickups culled at both edges, the phrase change against pending repeats and columns, and the carried run against CONTINUE.
  - **Readability:** a false comment about squares vanishing in the terrain was made true.
  - **Architecture:** the boss base removed the per-boss branches from the scene; machines moved to their own module. `StageScene` is 996 lines. The pause, menu and clear flow is still the next thing to move out.
  - **Security:** no new inputs or storage.
  - **Performance:** 16.6 ms frames in the Mixer's phrase 2 (ledger).
- **For the user to judge:**
  - **Stage III's drop:** enemies come from behind, and only a rear Echo can shoot them. Nothing in the game says so yet; M6's HUD could hint it.
  - **The bosses' looks:** the Resonance lens, the Repeater's squares, the Playhead's cells, the Mixer's desk.
  - **The four new songs**, which no test can hear.
- **Next:** M6, HUD, music and feedback.

**M4 (2026-12-04):** committed as `a5344c1` after the user played it ("the boss fight was fun"): Stage I's script and form, the Tone, the run structure, pause and high score. m4-test (27 checks) and pause-hi-test (30).

**M3 (2026-12-04):** committed as `e9660ec` after the user played the arena: the full band, the Patch, waveforms, Voices, charge and resonance, the Echo out and back, the map's new colours and wake. m3-test, 43 checks.

**M2 (2026-12-04):** committed as `a66a363` after two rounds of the user's play: facing sprites, the spectrum inside a pixel-edged floor and ceiling, a smaller grid. m2-test, 35 checks.

**M1 (2026-12-04):** committed as `9c58eab`. The title, self-hosted fonts and the m1 test (9 checks). The chosen craft sprite is drawn nose-down, so `PLAYER_ANGLE = -90`. The m1 font check looks for each loaded face, because `document.fonts.check()` is true for a family that was never added.

**Part A (2026-12-04):** done; review answered; the user gave the go-ahead for M1.

Done:
- A1/C1: folder, `.gitignore` (lists `GAME-RUNBOOK.md` and `archive/`), `tools/sprites.py`, local identity leeeeeroyj and both hooks. No remote, by instruction.
- Interview (intent confirmed), research, deconstruction, three revision directions, choice A plus B's fire rule.
- Name, setting and music chosen by the user (Decisions).
- 12 sprite slots with 8 candidates each in `tools/sprite_slots.json`; provisional `chosen` is each slot's first candidate.
- `design/concept-sheet.template.html` rewritten for Overtone 2. v1's template was replaced; its picker, **Copy my picks** logic and `/*SPRITES*/{}` marker were kept. `python3 -I tools/sprites.py build` wrote `design/concept-sheet.html`, `design/candidates/` and `assets/sprites/`.
- The sheet was checked in headless Chrome:
  - no page errors;
  - the demo plays through intro, verse, build, drop and break;
  - no sideways scroll at 400 px;
  - screenshots looked at.

  Two fixes came from that check: the drop had about eight slow rings on screen, so it now spawns one Thumper and one Clapper; and dark sprites vanished, so every enemy now has a one-pixel light rim.

The sheet is published as a private artifact, slug `d7384d69-6b9c-4f0f-81f4-889c06cc232c`; republish it with `publish_files` after every `build`.

The user's picks are applied (`"chosen"` per slot), `build` was rerun, and the review answers are recorded in Decisions.

Next: on the user's go-ahead, milestone 1.

### Resume checklist (any new session)

1. Read this Status, then `.claude/CLAUDE.md` (precedence and overrides), then `../GAME-RUNBOOK.md` sections 1, 2, B and C.
2. `git status` and `git config user.email` (must be the leeeeeroyj noreply address); `ls .git/hooks/pre-commit .git/hooks/pre-push`.
3. Load only what the current milestone needs: its section below, the files it names, and the copy-map rows it uses.
4. The concept sheet's script is the reference for the pilot, the fire table, the spring grid and pixel shatter. Read it instead of re-deriving them.
5. Baseline: `npm run build`, then `node tools/mN-test.mjs . <out>` for N = 1–5 and `node tools/pause-hi-test.mjs . <out>` (each starts its own dev server on its own port, beside any running one). Dev hooks: `?arena` (the roster on a loop), `?boss` (two bars before the boss).

---

## Confirmed intent (interview, 2026-12-04)

- **Keep:**
  - the beat lock and the charge with its resonant release;
  - the Echo;
  - R-Type-style weapon upgrades (bits in place of v1's Harmonics);
  - the crystal weapon choice, made readable;
  - hits that cost power before a ship.
- **Fix:**
  - **Waves that blur together.** Shorter, distinct stages, each with its own boss.
  - **Enemy fire that all looks the same.** In v1 one function draws every enemy shot as the same diamond.
  - **Chaos.** Fewer things on screen at once.
- **Look:** like *Geometry Wars*. Simple pieces, spectacular effects: more detail in explosions, weapons and effects, on pixel sprites. Sprites may come from any source whose licence allows it.
- **Success:** the user plays it and every stage feels different, attacks are always readable, and the effects delight.
- **Out of scope by default:** v1's Harmony multiplier and encore loop. Nothing from v1's `design/` folder.

## Research (A2)

From Wikipedia's *R-Type* and *R-Type II* articles:
- A horizontal scroller, "slower pace", "pattern memorization", eight stages with a boss each.
- A rapid main gun and a held-charge Wave Cannon.
- The Force pod:
  - attaches to the front or back, or flies free;
  - is indestructible, blocks most shots and damages on contact;
  - while attached, gives one of three weapons.
- Checkpoint revival.
- Praised for graphics and huge bosses; criticised for "relentless difficulty".
- *R-Type II:* a battleship stage, a waterfall cave, shifting terrain, and a true ending on a second, harder loop.
- Not in the articles: scoring, lives, laser colours, per-stage detail.

## The fun, deconstructed (A3)

- **The essence:**
  - **The Force:** one object that is shield, weapon and positioning puzzle.
  - **The Wave Cannon:** stop firing now to hit harder later.
  - **Stages as set pieces you learn,** ending in a huge boss.
- **What frustrates today's players:**
  - one-hit deaths;
  - checkpoint rollback that strips your power and spirals;
  - memorisation as the only way through.
- **What went wrong in Overtone v1:**
  - one shot shape for every enemy;
  - three 80-bar movements of interchangeable waves;
  - too many layered systems (Harmonics, Harmony, a timed crystal cycle, speed, grace notes, CONTINUE vs RETRY).
- **Where risk and reward sit:**
  - charging silences your gun;
  - sending the Echo out drops your shield (and in v2 counts as not having it when a hit lands);
  - waiting for the beat costs time.

  All three sit right next to their payoff: the beam, the Echo's reach, a resonant double.
- **A beginner's path:** hold fire, keep the Echo on the nose, steer away from white shapes. Hits cost power first, you respawn on the spot, and CONTINUE restarts the current stage.
- **An expert's path:**
  - resonant releases on the beat (double points);
  - the Echo parked inside a boss;
  - choosing the Patch facet you want under fire;
  - stages cleared without a hit (a bonus).

## Revision directions (A4, idea-refine)

Variations considered:
1. Stage as song.
2. Every enemy is an instrument.
3. Music that grows with your power.
4. Choosing a crystal facet by height.
5. One idea per stage.
6. Pixel shatter on a spring grid.
7. Boss as a duet.
8. A beginner's run.

Directions offered:
- **A, Song Form:** variety from structure (1, 5, 7).
- **B, The Mix:** variety and readability from sound (2, 3).
- **C, Lean Arsenal:** clarity from cutting systems.

Variations 4, 5 and 6 sit under all three directions.

**Chosen: A plus B's fire rule.** Each enemy type's fire has its own shape, sound and beat, but the music isn't generated from the enemies on screen. That keeps B's readability without B's risk of the mix turning to mush.

### Not doing (and why)

- **The Harmony multiplier:** it overlaps with resonance. One scoring skill, made clear.
- **The encore loop:** it was part of the repetition. Experts get no-hit and resonant scoring per stage instead.
- **Separate CONTINUE and RETRY rules:** now one rule. Continue from the stage; only an unbroken run from Stage I sets the high score.
- **Checkpoint rollback, one-hit deaths:** the frustrations named in A3.
- **Speed pickups:** losing speed on death feels bad. One tuned speed.
- **Eight stages:** five short ones.
- **Bloom as a shader:** a full-screen blur every frame is too costly. Glow is layered additive drawing.
- **Sprite stacking:** for top-down views; a side view gains nothing.
- **Generated, enemy-driven music** (direction B in full): high cost and a risk of chaos.
- **Co-op, online scores, story cutscenes.**

## The concept

- **Name:** Overtone 2. Pitch: *Fly the signal through a giant synthesizer. Every enemy plays a part in the band, every shot keeps time, and every stage builds to a drop.*
- **Setting:** inside a modular synthesizer. Each stage is a module and a song; patch cables, waveforms and scopes make up the scenery. A dark stage on which the action glows.
- **Screen:** 416×228 internal, 16 px tiles, rendered at 4×.
  - The HUD is a 16 px top bar (beat lamp, song section and bar, waveform glyph and level pips, Voices, ships, II, sound).
  - The bottom corners stay clear for touch.
- **Type:** Michroma for display and Chakra Petch for the HUD, both OFL (user's pick). Not Silkscreen, Monoton or Doto.
- **Controls:**

  | Action | Keyboard + mouse | Controller | Touch |
  |---|---|---|---|
  | Fly | Arrows or WASD | Stick or D-pad | Floating stick, left 40% |
  | Fire (hold) | Z, J, Space or click | A | Automatic |
  | Charge (hold, let go) | X, K or right-click | X or RT | CHARGE, bottom right |
  | Echo (out or back) | C, L or Shift | B or RB | ECHO, bottom right |
  | Pause | P | Start | II, top bar |
  | Sound | M | Y | Speaker, top bar |

  The craft never rotates in play. The chosen sprite is drawn nose-down, so it's turned −90° (`PLAYER_ANGLE` in config).

### Rules

- **Fire:** notes on every 16th; the Echo fires the current waveform on every 8th, and every quarter when it's out.
- **Charge:**
  - Hold it: your gun stops and a ring of three arcs fills, one per beat.
  - Let go: a piercing beam that also wipes enemy shots in its path.
  - Let go at tier 2+ within 0.09 s of a beat and it's **resonant:** 1.5× wider and stronger, and kills pay ×2.
- **Echo:**
  - Attached front or back, it blocks shots and damages on contact.
  - Pressed, it flies ahead and hovers, drifting to your height, and fires.
  - Pressed again, it returns and attaches to whichever end it touches.
- **Patch** (the crystal, made readable):
  - Three facets in a column, SAW / SQUARE / SINE, each showing its waveform glyph (shape, not colour).
  - The facet level with the craft is outlined; fly into it to take that one.
  - Taking your own waveform raises its level, up to 3.
- **Waveforms:**
  - SAW: a fan of 3 darts, 5 at L3.
  - SQUARE: pulses at ±35° that bounce off the floor and ceiling.
  - SINE: two crossing strands that pass through terrain.
- **Voices:** up to 2, above and below the craft. They fire with you and block shots.
- **Hits:** shots, enemies, the floor and the ceiling. Each hit costs, in order:
  1. a Voice;
  2. a weapon level;
  3. the Echo, knocked loose (it drifts and blinks until you touch it);
  4. a ship.

  An Echo that's been sent out doesn't count. You respawn on the spot with 2 s of blinking. 3 ships, plus one every 50,000.
- **Score:**
  - points per kill;
  - resonant kills ×2;
  - a CHORD (a whole Chirp flock of five): 1,000;
  - a no-hit stage bonus.
- **Game over:** CONTINUE (this stage, score to zero) or TITLE. The title lists every stage reached.

### The band: the fire rule

Every enemy that fires is a part. Its fire has one shape, one sound and fixed steps in the bar. Anything about to fire turns white for the half-beat before; the Sweeper dots its line for a whole beat. Enemy shots are solid white with a dark outline and drawn above every effect. Player shots are glow only.

| Part | Enemy | Steps (of 16) | Shot | Sound |
|---|---|---|---|---|
| Kick | Thumper (floor/ceiling) | 1, 9 | Hollow ring, slow, aimed | Pitched thud |
| Hi-hat | Ticker | 3, 11 | Three needles in a line, fast, aimed | Three ticks |
| Snare | Clapper | 5, 13 | Fan of four squares | Clap |
| Bass | Sweeper (2×) | Dotted 1–4, solid 5–12, every other bar | A line that sweeps | Filtered saw bass |
| Arpeggio | Stepper (floor/ceiling) | 13, 14, 15 | Three triangles that arc | Rising plucks |

Enemies that don't fire:
- **Chirp:** formations of five; a CHORD for the full flock.
- **Carrier:** drops a Patch, then a Voice, in turn.

Points and hits are in `config.ts`, starting from the mockup's values:

| Enemy | Hits | Points |
|---|---|---|
| Chirp | 1 | 100 |
| Ticker | 2 | 150 |
| Thumper | 3 | 200 |
| Clapper | 3 | 250 |
| Sweeper | 10 | 400 |
| Stepper | 2 | 200 |
| Carrier | 4 | 300 |

### Stages

Song form: intro 4 bars, verse 16, build 8, drop 16, break 8, build 4, drop 16, then the boss. That's 72 bars, about 2:00–2:15 before the boss.

| # | Module | Tempo · key | Idea | Drop | Boss |
|---|---|---|---|---|---|
| I | Oscillator | 128 · A minor | Floor and ceiling are one slow waveform; parts arrive one at a time | The waveform swings hard with the kick | **The Tone:** a core in four turning oscillator rings |
| II | Filter | 132 · D minor | A cave that closes as the filter sweeps down through the build | The walls burst open | **Resonance:** a notch that sweeps the cave |
| III | Delay | 136 · F minor | What you let past comes back | The scroll reverses; missed enemies return as echoes | **The Repeater:** copies of itself that fire a beat behind |
| IV | Sequencer | 140 · C minor | One machine longer than the screen; a step light fires each turret as it passes (the battleship) | The playhead doubles speed | **The Playhead** |
| V | Master | 140 · E minor to major | Every part at once | The key lifts to major | **The Mixer:** faders as crushing columns, and parts reused from the four earlier bosses, one per fader |

**Boss duet:** a four-bar phrase. Three bars of call, each attack warned, then a rest bar in which the band drops to the kick and the core opens; only the core takes damage. The phrase changes at half health.

### Roles (sprite slots)

| Slot | Role | Subjects browsed |
|---|---|---|
| player | The Lead | starfighter, fighter jet |
| echo | Echo, drawn at 10 px | energy orb, electric orb, light orb |
| voice | Voice, 12 px | drone, space probe, floating orb |
| patch | Patch crystal | crystal chunk, crystal cluster, baguette-cut gem |
| chirp | Chirp | moth, firefly, luna moth |
| ticker | Ticker | mosquito, dragonfly, wasp |
| thumper | Thumper | loudspeaker, cannon turret, laser turret |
| clapper | Clapper | crab, fiddler crab, horseshoe crab |
| sweeper | Sweeper, 2× | manta ray, sky whale |
| stepper | Stepper | spider, mech walker, jumping spider |
| carrier | Carrier | space capsule, satellite, escape pod |
| core | Boss core, 2× | cybernetic eye, ai core, elemental core |

- Boss bodies, terrain, the grid, scopes, cables and every shot are drawn in code.
- Each enemy is a different silhouette (bug, speaker, crab, manta, spider, capsule), so none relies on hue.
- Every enemy gets a one-pixel light rim so dark sprites read.

## Sound and music plan

- **Direction:** trance and EDM, live-synthesised on the audio clock (v1's approach). Minor keys, 128–140 BPM. The finale lifts to major.
- **Per stage, one song in song form:**

  | Section | What plays |
  |---|---|
  | Intro | Kick and hats |
  | Verse | Offbeat bass and a 16th arpeggio |
  | Build | The filter rises, a snare roll tightens, a noise riser; the kick drops out in the last bar |
  | Drop | Detuned supersaw pad, rolling bass, everything |
  | Break | Pad and arpeggio, little kick |
  | Boss | The stage's song stripped to the kick in each rest bar |

- **Title theme:** Stage I's arpeggio, slow and spacious.
- **Stingers:** stage clear (riser into a chord), game over (the filter closing), new high score.
- **Sound effects, all in key on the current chord:**
  - the five enemy parts (table above);
  - your notes (soft, in key);
  - kills as chord stabs on the next 16th (bigger and lower for big kills);
  - hit, death, charge tiers, release, the resonant bell;
  - pickup chime, Echo out and back;
  - a CHORD bonus;
  - menu step and confirm, pause and resume, extra ship.
- **The mix:** enemy fire and warnings cut through the music; the music sits under them.
- **Mute:** M and the speaker. One `localStorage` value under `overtone-2-muted`, every access in try/catch, also kept in the registry.
- **Pause** holds the music. **Game over** stops it and plays the stinger. **Attract** creates no `AudioContext`.

## Philosophy checklist (1.7), at the review gate

- **A beginner enjoys it within a minute?** Yes, if the hit ladder and on-the-spot respawn hold. Stage I introduces one part at a time. To verify at M2 with the user.
- **Depth for experts?**
  - resonant timing;
  - Echo placement;
  - facet choice under fire;
  - no-hit bonuses;
  - learning each boss's phrase.
- **Risk and reward close, clear, exciting?** Charge silences your gun and pays a beam; Echo out drops your shield and adds reach; the beat window pays double. Each sits right next to its cost.
- **Simple controls, open to mastery?** Move plus three buttons (fire is automatic on touch). Depth comes from timing and position.
- **Deconstructed and rebuilt rather than copied?** The Force, Wave Cannon and set pieces are rebuilt around rhythm: enemies as a band, stages as songs, bosses as duets.
- **Every system serves fun?** The cuts in Not doing exist for this.
- **Feels good moment to moment?** The fire rule, in-key sounds, kill chords on the 16th, grid and pixel shatter. To verify by the user's ear and eye from M2.
- **Failure quick and fair?**
  - a half-beat warning on all fire;
  - edge chevrons;
  - respawn in place;
  - one-press CONTINUE.

---

## Spec

### Objective

A browser game the user enjoys playing more than Overtone v1. Every stage plays differently, attacks are readable by shape and rhythm, and the effects are the show. Built to the runbook's non-negotiables (section 2), except publishing, which waits for the user.

### Tech stack

The same stack as v1: Phaser 4 + Vite 8 + TypeScript, with no other runtime dependencies.
- Checked 2026-12-04 with `npm view`: phaser 4.2.1, vite 8.4.1, typescript 7.0.2.
- Pin `^` to these in M1 and recheck then. Node 24 is installed.

### Commands

```bash
npm install
npm run dev                                   # http://localhost:5173
npm run build                                 # tsc + vite build to dist/
npm run typecheck
node tools/mN-test.mjs . <out-dir>          # milestone N's headless test
python3 -I tools/sprites.py build             # sprites + concept sheet
```

### Project structure (planned)

```
src/
  main.ts  view.ts  config.ts  text.ts  hi.ts  attract.ts  pilot.ts
  beat.ts  synth.ts  music.ts  songs/*.ts  sfx.ts
  parts.ts          the fire table: which enemy fires what on which steps (pure)
  stages/*.ts       per stage: song form, spawn script, terrain, set piece (pure where possible)
  grid.ts           spring grid (pure maths) + its drawing
  effects.ts        pixel shatter, streaks, rings, popups, shake, flash
  entities/         player, echo, voices, foes, bosses, shots, pickups
  controls.ts  touch.ts
  scenes/           Title, Stage, Hud
assets/sprites/  assets/fonts/
tools/cdp.mjs  tools/mN-test.mjs  tools/pause-hi-test.mjs  tools/attract-test.mjs  tools/sprites.py
design/BUILD-PLAN.md  design/concept-sheet*.html  design/candidates/
```

### Code style

Follow v1: TypeScript strict, short modules, tunables in `config.ts`, and pure functions of bar or step for anything timed so they test from the dev server. For example:

```ts
// parts.ts
export type Part = 'kick' | 'hat' | 'snare' | 'bass' | 'arp';
export const FIRE_STEPS: Record<Part, readonly number[]> = { kick: [0, 8], hat: [2, 10], snare: [4, 12], bass: [0], arp: [12, 13, 14] };
export const firesAt = (part: Part, step: number, bar: number) =>
  FIRE_STEPS[part].includes(step) && (part !== 'bass' || bar % 2 === 0);
```

Scene members avoid Phaser built-in names (`sfx()`, not `sound()`). Comments only where the code can't say it.

### Testing strategy

- **Headless Chrome over CDP:** `tools/cdp.mjs`, copied from v1, with a test per milestone that drives real input and asserts on game state through dev-only hooks (`window.__overtone2`).
- **Pure modules:** `parts.ts`, `stages/*.ts`, `grid.ts`, the `songs/` timing and `hi.ts` are tested by `await import('/src/...')` inside `evaluate`.
- **Bugs: Prove-It.** A failing check first, then the fix (test-driven-development).
- **Screenshots** at key moments, looked at every milestone.
- **Earlier tests rerun** every milestone, plus `pause-hi-test.mjs` from M4 and `attract-test.mjs` from M8.
- **Balance probe:** the pilot run headless over Stage I–V seeds, logging deaths, time and peak counts.

### Boundaries

**Always:**
- Run the milestone's test and every earlier one before showing a result.
- Look at the screenshots.
- Update Status and the skills log.
- Keep every tunable in `config.ts`.
- Give every enemy shot a shape distinct from the others and from player shots, and draw it above effects.
- Warn before harm (white half-beat, dotted line, edge chevron).
- Honour reduced motion.
- Support keyboard + mouse, controller and touch.
- Give every action and event a sound.
- Run the C2 identity and privacy checks before each commit.
- Cite the docs consulted for Phaser 4 and Web Audio APIs in Decisions (source-driven-development).

**Ask first:**
- Installing any package beyond phaser, vite and typescript.
- Branches, PRs, pushes, tags, `git reset --hard`, `git bisect`, `git stash`.
- Adding a remote or anything on GitHub (C3–C6, C8).
- Changing an approved taste decision (stage list, fire rule, look, music direction).
- Editing anything outside this folder (Arcadia, the runbook, v1).
- Sprites from a source other than the atlas (licence to be checked and recorded).

**Never:**
- Commit as anyone but leeeeeroyj, use `--no-verify`, or force-push.
- Put personal data, home paths, temp-folder paths or the runbook into the repo.
- Weaken a check to get green: no `.skip`, `@ts-ignore`, `any` casts to silence errors, or loosened thresholds. A wrong check is fixed openly.
- Carry information by hue alone.
- Make sound, create an `AudioContext` or write storage in attract mode.
- Transcribe or paraphrase any existing game's music, or use R-Type's names, art or level layouts.
- Open `../overtone/design/` or v1's `sprite_slots.json` (Part A rule; after approval there's no need).

### Success criteria (whole game)

1. **Distinct stages:** each stage's script runs 2:00–2:30 before its boss at its tempo (unit test on the song form), and each has its set piece (screenshot per drop). The user confirms the five feel different.
2. **The fire rule holds:** in a test with the beat clock driven by hand, each part fires only on its steps. Each shot kind has a distinct draw function and hit radius, and every firing enemy is white for the half-beat before it fires.
3. **Readable:** enemy shots draw at a depth above every effect and particle (asserted). No two roles differ by hue alone (sprite review list at M3).
4. **Less chaos:** across an autopilot run of all five stages, at most 10 enemies and 24 enemy shots are ever on screen at once (asserted by the balance probe; config numbers, tuned openly if wrong).
5. **Forgiving:** a hit with a Voice, a level or an attached Echo never costs a ship (test). A respawn is in place with 2 s of invulnerability. CONTINUE is one press.
6. **The look:** the spring grid reacts to kills, charges and the kick; kills shatter into the sprite's pixels. Under reduced motion there's no shake, flash or bounce and a third of the particles.
7. **Performance:** particles are capped in config. Headless frame time is recorded at M2 and M9 in a ledger here; the user reports no stutter on their machine.
8. **Sound:** every sound in `sfx.ts` is played somewhere (count). Each stage's song and the title theme play; music stops on pause and game over; mute persists across a reload.
9. **Arcade essentials:** pause, high score and attract mode pass `pause-hi-test.mjs` and `attract-test.mjs`.
10. **Philosophy checklist** answered again at M2 and M9.

### Out of scope (deferred)

- **Publishing:** GitHub repo, Pages, licence file, README, Arcadia entry and the phone loop (C3–C6, C8), until the user says.
- **An expert second loop or hard mode:** only if play shows a need.
- **Music driven by the enemies on screen** (direction B in full).
- **Leaderboards, co-op.**

---

## Architecture

- **Scenes:** Title (stage select, HI, hints for the current device), Stage (one per run, restarted per stage), Hud (its own scene at half zoom).
- **World model:** auto-scroll with a fixed camera. The scene keeps `scroll` and draws each object at `x - scroll`; there's no arcade physics.
  - The floor and ceiling are functions of x and the beat, `ceilY`/`floorY`, used for both drawing and collision.
  - Stage III flips the scroll sign in its drop.
  - Stage IV's ship is a long structure in world x, with turrets keyed to a step light.
- **Timing:** `beat.ts` (v1) follows the audio clock. Every gameplay event runs from `onStep(step)`, so firing, spawns and the music share one clock.
- **Data:**
  - `parts.ts` (fire table);
  - `stages/<n>.ts`: `{ bpm, key, form, spawns(bar), terrain(x, beat), setPiece }`, pure;
  - `songs/<n>.ts`: notes per section, rendered by the `music.ts` sequencer.

### Copy map from v1 (code only)

| Need | From `../overtone/` | Change |
|---|---|---|
| package.json, tsconfig, vite.config, index.html, main.ts, view.ts | as is | Rename to overtone-2; new fonts and background colour |
| beat.ts, synth.ts | as is | – |
| music.ts, sfx.ts | the sequencer and voices | Rewrite the songs for song form; new parts |
| controls.ts, touch.ts | as is | Same verbs |
| effects.ts | base | Add pixel shatter and streaks; draw under hazards |
| text.ts, hi.ts, attract.ts | as is | Keys `overtone-2-*` |
| pilot.ts | structure | Port the concept sheet's pilot |
| tools/cdp.mjs, pause-hi-test.mjs, attract-test.mjs | as is | Ports and `GAME` block |

New modules: `parts.ts`, `stages/*`, `songs/*`, `grid.ts`, `entities/patch.ts`, `entities/voices.ts`, `entities/bosses/*`.

---

## Milestones

Each milestone is done when:
- its test and all earlier ones pass;
- the screenshots have been looked at;
- Status and the skills log are updated;
- a five-axis code review of the milestone's diff is done;
- C2 passes;
- the user has seen it;
- there's one commit as leeeeeroyj.

There's no push or deploy until the user enables GitHub. The runbook's milestone 4 is split in two, because five bespoke stages and bosses are too much for one milestone.

### M1: Skeleton

- **1.1 Project files.**
  - Copy the project files from v1, renamed; `npm install`.
  - *Accept:* `npm run build` is clean.
  - *Verify:* build output.
  - *Files:* package.json, tsconfig.json, vite.config.ts, index.html.
- **1.2 Fonts and title.**
  - The chosen display face and Chakra Petch are self-hosted with their OFL files, loaded with `FontFace` (2 s cap).
  - The Title scene shows the name and a picked sprite.
  - *Accept:* the title renders in the real fonts, with no fallback.
  - *Verify:* m1 screenshot, `document.fonts.check`.
  - *Files:* main.ts, scenes/TitleScene.ts, assets/fonts/.
- **1.3 Test harness.**
  - Copy `tools/cdp.mjs` and write `m1-test.mjs`.
  - *Accept:* the test passes with no page errors.
  - *Verify:* `node tools/m1-test.mjs . <out>`.
- **Checkpoint:** the user sees the title; commit 1.

### M2: First playable (the risky parts first)

- **2.1 Clock and music.**
  - Beat clock plus a rough Stage I loop (`beat.ts`, `synth.ts`, `music.ts`, `songs/1.ts`).
  - *Accept:* the beat stays locked to the audio clock under a hitch.
  - *Verify:* test sets a 300 ms stall and checks re-anchor.
- **2.2 Craft and terrain.**
  - Movement, FIRE on 16ths, the Echo attached front, the waveform floor and ceiling with collision.
  - *Accept:* a touch on the edge bounces and costs a hit.
  - *Verify:* test drives into the floor.
- **2.3 Fire table and the Thumper.**
  - `parts.ts` and the Thumper (kick, ring) with its white half-beat warning.
  - *Accept:* it fires only on steps 0 and 8, and is white on 6–7 and 14–15.
  - *Verify:* unit test plus a hand-driven clock test.
- **2.4 Chirp, score, sounds.**
  - Chirp formation, kills, score, the hit ladder (Echo knock-loose, then ship).
  - Sounds for fire, hit, kill and death.
  - *Accept:* a full flock pays a CHORD; each sound is played.
  - *Verify:* test plus a sound count.
- **2.5 The look.**
  - `grid.ts` spring grid and pixel shatter, with particle caps in config.
  - *Accept:* a kill displaces nearby nodes and spawns its sprite's pixels, and enemy shots draw above.
  - *Verify:* test asserts depth order and node displacement; frame-time ledger entry.
- **Checkpoint:** philosophy checklist on the first playable; the user plays it; commit 2.

### M3: Full roster

- **3.1 The rest of the band.**
  - Ticker, Clapper, Sweeper (telegraph then sweep), Stepper, Carrier.
  - *Accept:* each fires only on its steps with its own shape and sound.
  - *Verify:* one clock-driven test per part.
- **3.2 Patch, waveforms, Voices.**
  - The Patch with three facets; SAW, SQUARE and SINE at L1–3; Voices.
  - *Accept:* the facet taken matches the craft's height; your own waveform levels up; Voices block shots.
  - *Verify:* test.
- **3.3 Charge, resonance, Echo.**
  - Charge and resonance; Echo out, back and loose.
  - *Accept:*
    - a release in the window at tier 2+ is resonant and pays ×2;
    - the beam wipes shots;
    - the Echo attaches to the end it touches.
  - *Verify:* test with the clock driven by hand.
- **3.4 Readability review.**
  - Every role is checked for hue-only differences, at 1× in screenshots.
  - *Accept:* a list in Decisions, with any flagged to the user.
- **Checkpoint:** the user plays the roster in a test arena (dev hook); commit 3.

### M4: Structure and Stage I

- **4.1 Stage I.**
  - The stage format and Stage I's full song form and script, with its drop set piece.
  - *Accept:* 2:00–2:30 to the boss; the drop's waveform swing is reachable at all speeds.
  - *Verify:* unit test on timing; reachability search.
- **4.2 The Tone.**
  - The first boss, with the duet phrase.
  - *Accept:* the core takes damage only in the rest bar; the phrase changes at half health.
  - *Verify:* test.
- **4.3 Run structure.**
  - Lives, extra ships, game over with CONTINUE and TITLE, title stage select, pause, high score (`hi.ts`; reached stages under `overtone-2-reached`).
  - *Accept:* `pause-hi-test.mjs` passes; HI is set only by an unbroken run.
  - *Verify:* test.
- **Checkpoint:** the user plays Stage I end to end; commit 4.

### M5: Stages II–V and their bosses

- **5.1–5.4: one stage at a time** (Filter, Delay, Sequencer, Master), each with its song, set piece and boss. The Mixer reuses parts of bosses I–IV.
  - *Accept, per stage:* timing in range, set piece screenshot, reachability, boss phrase test, and the chaos cap held in a pilot run.
  - *Verify:* the per-stage test plus the balance probe.
- **Checkpoint per stage:** the user plays it. One commit for M5, after all four. (Replaced on 2026-12-04: the user asked to build through M9, committing each milestone without a play checkpoint.)

### M6: HUD, music and feedback

- **6.1 HUD.** Beat lamp, section and bar, waveform glyph and level pips, Voices, ships, II, speaker.
  - *Accept:* everything readable without colour.
  - *Verify:* screenshot review.
- **6.2 Music and sound, complete.** Title theme, all five songs finished, stingers, every sound wired, mute persisted.
  - *Accept:* sound count matches `sfx.ts`; music stops on pause and game over.
  - *Verify:* audio test.
- **6.3 Juice.** Shake, rings, flashes, beat bounces, reduced motion.
  - *Accept:* under emulated reduced motion there's no shake or flash and a third of the particles.
  - *Verify:* test with `prefers-reduced-motion`.
- **Checkpoint:** commit 6.

### M7: Touch and mobile

- **7.1 Touch controls.** Floating stick, CHARGE/ECHO, II, landscape lock, portrait pause.
  - *Accept:* CDP touch at 844×390 and 932×430 plays a stage.
  - *Verify:* m7 test.
- **7.2 Real phone.** The user plays on a phone (needs a local network URL; ask).
- **Checkpoint:** commit 7.

### M8: Attract mode

- **8.1 Attract.** `?attract` with the pilot, seeds picking a stage, drop or boss.
  - *Accept:* `attract-test.mjs` passes all seven checks.
  - *Verify:* the test; a pilot probe over several minutes.
- The Arcadia entry and phone loop are deferred until GitHub is enabled.
- **Checkpoint:** commit 8.

### M9: Polish

- Balance from the user's play.
- The philosophy checklist a last time.
- The performance ledger (performance-optimization, only if needed).
- A hero screenshot staged for the future README.
- **Checkpoint:** commit 9.

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Effects become the new chaos | High | Enemy shots always on top with a dark outline; the chaos cap in criterion 4; the user judges at M2 |
| Grid and particles cost frames on weaker machines | Medium | Caps in config; the grid is a small node lattice (about 28×14); measured at M2 |
| Five bespoke set pieces and bosses take longer than planned | High | M4 proves the format on Stage I; M5 is a stage at a time with a checkpoint each |
| Stage III's reversed scroll breaks the world-model assumptions | Medium | Spike it in M5.2 first; the scroll sign lives in one place |
| Songs sound alike | Medium | A key, tempo and drop texture per stage; the user listens at each M5 checkpoint |
| Sprites from another source carry licence problems | Low | Ask first; record the licence in Decisions |

## Decisions

- **2026-12-04: Intent confirmed** by interview (above).
- **2026-12-04: Direction A (Song Form) plus B's fire rule** (user).
- **2026-12-04: Name: Overtone 2** (user).
  - Searches found no live trademark on OVERTONE for games. The only US OVERTONE mark (serial 88044759, Unity, communication software) was recorded dead on 2026-04-17 per trademarkelite.com.
  - A 2025 UK application (UK00004223047) covers classes 25, 35 and 41, applicant not shown.
  - No game named Overtone on Steam or itch.io.
- **2026-12-04: Setting: inside a modular synthesizer** (user); the stages are modules.
- **2026-12-04: Music: trance and EDM, song form with builds and drops** (user).
- **2026-12-04: Sprites: from the Pixel Search atlas** (CC0).
  - The user allowed other sources. Kenney's CC0 packs are the fallback if a slot has no good candidate; ask first and record the licence.
- **2026-12-04: Mechanics.**
  - Hits cost a Voice, then a level, then knock the Echo loose (only if attached), then a ship.
  - Respawn in place.
  - CONTINUE restarts the stage; HI only from an unbroken run.
  - The Harmony multiplier, encore loop and speed pickups are cut.
- **2026-12-04: Publishing deferred.**
  - Local git only.
  - Milestones end in a local commit after the user has seen the result.
  - C3–C6 and C8 wait for the user's go-ahead.
- **2026-12-04: Concept sheet.**
  - v1's template replaced. The mockup is a compressed 32-bar loop of Stage I with no boss.
  - The title face (Michroma, Audiowide, Tilt Neon) and backdrop (spring grid, scope traces, both) are offered as options for the user to pick.
- **2026-12-04: M1 sources** (source-driven-development). Each API was checked in the installed `node_modules/phaser/types/phaser.d.ts` (4.2.1) and the official docs:
  - `scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }`: https://docs.phaser.io/phaser/concepts/scale-manager
  - Text style `resolution` ("Leave at zero for it to use the game resolution"; set to the camera zoom here): https://docs.phaser.io/api-documentation/typedef/types-gameobjects-text
  - `pixelArt` and `audio.noAudio`: https://docs.phaser.io/api-documentation/typedef/types-core
  - `FontFace.load()` and `document.fonts.add()`: https://developer.mozilla.org/en-US/docs/Web/API/FontFace/load and https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/add
- **2026-12-04: M2 sources** (source-driven-development).
  - Checked in the installed `node_modules/phaser/types/phaser.d.ts` (4.2.1):
    - `setTint(color).setTintMode(Phaser.TintModes.FILL)` for the white warning. Its own note: `setTintFill()` is "Deprecated method which does nothing" in Phaser 4.
    - `Graphics` paths (`beginPath`, `moveTo`, `lineTo`, `strokePath`, `fillPath`);
    - `setBlendMode(Phaser.BlendModes.ADD)` for glow;
    - `textures.addCanvas` for the baked rimmed sprites;
    - `cameras.main.shake`.
  - Web Audio scheduling on the context clock: https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/currentTime
  - Oscillator detune for the pad: https://developer.mozilla.org/en-US/docs/Web/API/OscillatorNode/detune
- **2026-12-04: The spectrum reads a real `AnalyserNode`,** not v1's sine-driven bars. Its output is left unconnected, which MDN says works ("The node works even if the output is not connected"): https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode . `getByteFrequencyData` maps `minDecibels`–`maxDecibels` to 0–255: https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode/getByteFrequencyData . `fftSize` 8192 gives about 6 Hz bins, so the log-spaced low bars don't share bins.
- **2026-12-04: M5 rules where the concept was silent:**
  - **Bosses share one base** with the Tone's duet rules; each adds only its calls, attacks and body. The Mixer's parts reuse the earlier bosses' attacks, as decided.
  - **Stage III:** your notes stay forward-only in the backwards drop. The rear Echo is the answer, which ties the set piece to v1's front/back Echo. Sweepers and turrets don't come back.
  - **Stage IV:** a turret's slot is `k·5 mod 16` along its machine, so neighbours fire apart. The light runs double in the drops only.
  - **Stage V:** a smaller copy of each set piece. The lift changes chords and colours together.
  - **The run carries the weapon** (waveform, level, Voices) from stage to stage; CONTINUE resets it with the score.
  - **The chaos cap is asserted on a pilot run** (M5's own wording), because an unshot Clapper alone nearly fills the shot budget. The unpiloted peaks are printed, not asserted.
  - **Clappers 6+ bars apart** in Stages II–V. Stage I is unchanged, since the user has played it.
  - Stage looks: II teal and lime, III blue and lavender, IV amber, V grey lifting to every stage's colours. None carries information.
- **2026-12-04: M4 rules where the concept was silent:**
  - **Form and drop:** the form plays once, then the boss section; only the dev arena loops it. Stage I's drop set piece is now its taller, steady wave (round 3 removed the swing), so the acceptance "the swing is reachable" became "the drop's passage can be flown", checked by m4-test.
  - **The Tone's design:** the phrase changes at the start of the phrase after half health, not mid-phrase. Its attacks reuse the band's shots and sounds, so nothing new must be learned. Rings soak up shots when shut. The entrance bar is quiet. hp 100, about five phrases at Level 1.
  - **Controls:** Esc pauses in play rather than quitting.
  - **Pause and the music:** pause holds the music by scheduling nothing. On resume, the beat clock re-anchors to the audio clock, which it already does for any jump over half a beat. The AudioContext isn't suspended, so nothing new depends on `suspend()`/`resume()` timing.
  - **The stage clear:** for now it ends the run at the title (M5 chains Stage II). The game-over and new-high-score stingers wait for M6 (6.2 lists them).
- **2026-12-04: The map doesn't pulse with the beat** (user, round 3). This replaces Stage I's drop idea "the waveform swings hard with the kick": the drop's wave is taller, but steady. The craft's wake in the grid is new.
- **2026-12-04: M3 rules where the concept was silent:**
  - The Echo always flies ahead when sent out, from either end. While out, it keeps firing while you charge, because it isn't your gun.
  - Switching waveform keeps your level.
  - A Voice taken with two already pays 500.
  - The Sweeper's line can't be blocked by the Echo or wiped by the beam; only shots can.
  - Mouse: the middle button sends the Echo (from v1), within "fire and charge only, no steering".
- **2026-12-04: Readability review (3.4)**, every role at 1× and in grayscale:
  - **Enemies:** seven different silhouettes (moth, mosquito, speaker, crab, manta at 2×, spider, capsule); none relies on hue.
  - **Enemy shots against yours:** enemy shots are white shapes with a dark outline and a halo, and each part's shape is unique: ring, pointed needle, filled square, filled triangle, solid line. Yours are glow-only: blunt dash, open chevron, open box, strand, beam. Fixed in review: needles were blunt dashes like your notes.
  - **States:** the warning is white fill (same as the hit flash, by design). The chosen facet is a solid outline against dotted ones; levels are filled pips; a resonant-ready charge is one solid white ring against three arcs.
  - **Map:** the grid, spectrum and edge differ by lightness as well as hue.
  - **For the user to judge:** a Stepper is white for four sixteenths of each bar (10–13), because its three throws come one after another; and the Voices (small orbs) are told from the Echo (a larger orb with a halo) by size.
- Phaser 4.2.1 calls new in M3, checked in the installed `phaser.d.ts`: `Graphics.arc` (radians), `strokePoints`, `fillTriangle` and `setFlipX`.
- **2026-12-04: The spectrum lives inside the floor and ceiling, and the terrain is drawn in whole pixels** (user, round 2). `TERRAIN.inset` went from 10 to 16 to give the bars room.
- **2026-12-04: Enemy sprites turn to face the craft** (`FACING`), at the user's request after playing M2.
- **2026-12-04: Entities live in screen coordinates.** Only the terrain's phase and the grid's offset use the scroll, as the concept sheet's mockup does. This replaces the planned `x - scroll` world model. Stage III's reversed scroll and Stage IV's long ship will add a world x where they need one.
- **2026-12-04: Until M4 the 72-bar form loops,** for the stage and its music alike (`formStep`).
- **2026-12-04: A knocked-loose Echo is flung 40 px ahead and can't be retaken for 0.6 s,** so losing it costs something.
- **2026-12-04: The craft faces right with `PLAYER_ANGLE = -90`,** because the chosen sprite is drawn nose-down.
- **2026-12-04: Review answers** (user).
  - **Sprites chosen:**

    | Slot | Catalog id |
    |---|---|
    | player | 1196843 |
    | echo | 403372 |
    | voice | 378907 |
    | patch | 312734 |
    | chirp | 801689 |
    | ticker | 800829 |
    | thumper | 699903 |
    | clapper | 293847 |
    | sweeper | 754281 |
    | stepper | 1164393 |
    | carrier | 418315 |
    | core | 326613 |

  - **Title face:** Michroma. **Backdrop:** the spring grid (the scope traces are dropped).
  - **Length:** five stages, about 15 minutes for a full run.
  - **Final boss:** the Mixer reuses parts of the earlier four bosses, not a fifth bespoke design.
  - **Mouse:** fire and charge only; no steering.
  - **Hit ladder:** a sent-out Echo counts as gone when a hit lands. Accepted as a fair risk.

### Performance ledger

| Date | Milestone | Scene | Mean frame | p95 | Where |
|---|---|---|---|---|---|
| 2026-12-04 | M2 | Stage I scripted, fire held, 360 frames | 16.6 ms | 16.7 ms | headless Chrome, SwiftShader (m2-test) |
| 2026-12-04 | M2, with the spectrum | the same | 16.6 ms | 16.8 ms | the same |
| 2026-12-04 | M2, spectrum in the terrain, pixel edges | the same | 16.7 ms | 16.8 ms | the same |
| 2026-12-04 | M3 | the arena, every part, fire held, 2 Voices, 360 frames | 16.6 ms | 16.7 ms | headless Chrome, SwiftShader (m3-test) |
| 2026-12-04 | M4 | the Tone's fight (`?boss`), fire held, 360 frames | 16.7 ms | 16.8 ms | headless Chrome, SwiftShader |
| 2026-12-04 | M5 | the Mixer's phrase 2, fire held, 360 frames | 16.6 ms | 16.7 ms | headless Chrome, SwiftShader (m5-test) |

## Open questions

None open. The review questions were answered on 2026-12-04 (Decisions).

## Skills log

- **Part A (2026-12-04):**
  - **interview-me** set the brief: chaos, repetition, identical enemy fire, the effects ambition, and keeping the crystal and upgrades. Its stop-after-yes rule and its `docs/intent/` save clashed with your instruction and with CLAUDE.md, so both were set aside.
  - **idea-refine** turned eight variations into three directions, a recommendation and the Not doing list. Its sharpening questions repeated the interview, so they were skipped, and its script and `docs/ideas/` output were not used.
  - **spec-driven-development** supplied the boundaries and the measurable success criteria; the chaos cap and fire-rule tests came from turning the brief into criteria. It wanted SPEC.md and its own approval stop; both were folded into this file and the runbook's review gate.
  - **planning-and-task-breakdown** gave each milestone tasks with acceptance criteria and checks, and moved the effects and the fire table into M2 so the risky parts come first. Its `tasks/` files and per-task commits clash with CLAUDE.md, so they were not used.
  - **context-engineering** added the resume checklist.
  - **source-driven-development** didn't fire. The only version facts came from `npm view`; the docs are read when M1 starts.
- **M1 (2026-12-04):**
  - **incremental-implementation** set the three slices (project, fonts and title, harness); each was built and checked before the next. Its commit after every slice clashes with CLAUDE.md (one commit per milestone after the user sees it), so it was not followed.
  - **source-driven-development** checked every Phaser and FontFace API against the installed 4.2.1 type definitions and the official docs; citations are in Decisions. It found no surprises: v1's code was already right for 4.2.1.
  - **test-driven-development** (Prove-It) caught the backwards craft with a failing check before the fix. The m1 checks for new features were written after the code, not before.
  - **code-review-and-quality:** its mutation step found the empty font check (above). Nothing else needed changing on the five axes.
  - **context-engineering** prompted this Status entry. The resume checklist above needed no changes.
- **M2 (2026-12-04):**
  - **incremental-implementation** set the slices in the plan's order (clock and music, craft and terrain, fire table and Thumper, Chirps and sounds, the look), each typechecked before the next. A headless smoke run after 2.4 caught the free Echo early. It again wanted a commit per slice; not followed (CLAUDE.md).
  - **test-driven-development:** Prove-It caught the split loop. Most m2 checks were written after the code, as in M1; the hand-driven clock check is the pattern to keep for M3's parts.
  - **source-driven-development** found one real trap: `setTintFill()` is a silent no-op in Phaser 4, so a white flash written from Phaser 3 memory would never have shown. Citations are in Decisions.
  - **code-review-and-quality:** its mutation step confirmed the ladder and warning checks bite. Reading the diff found the split loop and the untyped `Object.assign`.
  - **debugging-and-error-recovery:** the one red check (the grid's calm baseline) was a test reset that left node velocities, not a grid fault; `SpringGrid.reset()` fixed it without loosening the threshold.
  - **context-engineering** prompted this Status entry; M1's was condensed now that it's committed.
- **M3 (2026-12-04):**
  - **incremental-implementation:** slices in the plan's order (round 3, band, Patch and Voices, charge and Echo, readability). The config and modules came first, so each slice typechecked before the next. The scene was rewritten in one pass rather than in dozens of edits, which made one bigger step than the skill likes; the m2 suite run straight after was the guard.
  - **test-driven-development:** the hand-driven clock carried every part's check. Most checks were again written after the code. Mutation runs, not red-first tests, showed they bite.
  - **source-driven-development:** M3's new Phaser calls were checked in the installed types; nothing surprising. It added little this milestone, because the risky APIs were settled in M2.
  - **code-review-and-quality:** the grayscale review at 1× found the needle and note clash, which no test would have caught. The diff review found a dead export.
  - **debugging-and-error-recovery:** two red checks were test faults (a check scoped to the wrong milestone, an angle that wrapped), and both were fixed openly without loosening them. The Vite lock failure in round 1 was traced to the player's own dev server.
  - **context-engineering:** this Status entry; M2's was condensed to its commit.
- **M4 (2026-12-04):**
  - **incremental-implementation:** slices in the plan's order (form and script, then the boss, then run structure), each typechecked before the next. A scratch boss run after 4.2 confirmed the phrase and the rest bar before any test was written.
  - **test-driven-development:** the hand-driven clock again carried the boss checks. Mutations, not red-first tests, showed they bite, and found one check passing for the wrong reason (pause at game over).
  - **debugging-and-error-recovery:** the boss checks went red because the hand-driven clock never glided the boss in. That was traced to the test, not the code, and the check now asserts the boss's position.
  - **code-review-and-quality:** the 1× screenshot review found the tangled rings and the select row without numerals. The diff review found a dead export, a stale comment and the clear-frame skip, and flagged `StageScene`'s size before M5.
  - **source-driven-development:** added nothing. M4 used no new Phaser or Web Audio API beyond calls already checked (`Graphics.slice` is in the installed types).
  - **context-engineering:** this Status entry; M3's was condensed to its commit.
- **M5 (2026-12-04):**
  - **incremental-implementation** set the slices: the boss base first (with m4 rerun green before anything new), then the stage plumbing, the songs, the four bosses, the scripts, the test. The scripts and bosses were written in larger steps than the skill likes. The first m5 run (25/38) showed the cost: most failures were test faults and one real cull bug.
  - **test-driven-development:** the hand-driven clock carried every boss. Mutations (seven, all caught) showed the checks bite. The Chirp-flock check was written with its fix, not red-first, after the review found the bug by reading.
  - **debugging-and-error-recovery:** the chaos-cap failures were traced to their cause (one unshot Clapper's squares) rather than tuned blindly. That surfaced the gap between the plan's "pilot run" and M4's unpiloted probe.
  - **code-review-and-quality:** reading the diff found the flock bug, the false terrain comment and the scene's size. The 1× screenshots found the invisible machine deck.
  - **source-driven-development:** added nothing. M5 used no Phaser or Web Audio call beyond those already checked.
  - **context-engineering:** this Status entry; M4's was condensed to its commit.
