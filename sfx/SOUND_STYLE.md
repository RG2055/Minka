# Sound style: Kaķu miegs (and Konfektes)

Read this before making or changing any sound for these two games. Every new sound belongs to this family.

## Identity
- **Game:** Kaķu miegs: a cozy polyomino puzzle in the Minka calendar's mood bar; the player picks up sleeping cats, turns them and lays them on a quilted rug on a wooden floor.
- **Style:** grounded-cozy (soft 3D plush cats, warm wood, felt and quilt fabric). Premium cozy puzzle, never arcade.
- **Mood:** warm, calm, quiet; pleasant after hundreds of repeats. It runs on a hospital work PC next to colleagues.
- **Engine:** plain JS + Web Audio in a PWA. Audio folder: `kalendars/assets/catnap/` (Opus, mono). All processing happens here, offline; the game only plays finished files.

## Palette
- **Sources:** recorded CC0 foley (felt, carpet, soft wood) in the foley pattern; soft synth only where it helps: Karplus-Strong plucks (kalimba-like), wood/felt `modes` with low hardness, sine bubble pops, filtered-noise cloth. No square, saw, bitcrush, FM above ratio 2, metallic modes.
- **Materials:** cats (fur, paws), a quilted cotton rug, a wooden floor, a small wooden bell and soft felt.
- **Key:** F major pentatonic (F G A C D). Tonal sounds stay at or below C6; nothing at G6+ louder than -24 LUFS.
- **Space:** one small warm room for all: reverb mix 0.06-0.12, decay 0.35-0.6. Low-pass every layer at 6-8 kHz; little 2-5 kHz energy.

## Loudness ladder (master.lufs)
| Tier | LUFS | Sounds |
|---|---|---|
| Moment | -18 | level done |
| Gameplay | -21 | pick up, lay right, hint |
| Soft | -23 | turn, lay wrong, next level |
| UI | -25 | buttons |
| Bed | -27 | cloth rustle while dragging |

## Sound list
| Name | Event in code (kalendars/js/page/mk-catnap.js) | Status |
|---|---|---|
| purr | stroke or touch only (soft, 0.55) | one real recording (freesound 855008, purr-0), own pitch per cat, done |
| pickup | drag starts (onMove) | in game: pickup_a (assets/catnap/sfx-pickup.opus), picked without ear review |
| rustle | dragging (onMove while drag) | in game: rustle_c (assets/catnap/sfx-rustle.opus), picked without ear review |
| turn | turn() | in game: turn_c (assets/catnap/sfx-turn.opus), picked without ear review |
| place | drop() with a place | in game: place_b (assets/catnap/sfx-place.opus), picked without ear review |
| miss | drop() without a place | in game: miss_a (assets/catnap/sfx-miss.opus), picked without ear review |
| hint | giveHint() | in game: hint_c (assets/catnap/sfx-hint.opus), picked without ear review |
| win | done() | in game: win_a (assets/catnap/sfx-win.opus), picked without ear review |
| next | start(n + 1) from "Tālāk" | in game: next_d (assets/catnap/sfx-next.opus), picked without ear review |
| ui | bar buttons, door, "Tālāk" | in game: ui_a (assets/catnap/sfx-ui.opus), picked without ear review |

## Decisions
- 2026-12-07 all: no synthetic chirps or meows; purrs only from real recordings; one voice for purrs.
- 2026-12-07 purr: the first five loops (650575, 540149, Whiskers) all scored 1/10 by ear (bright, hissy); of 11 recordings only 855008 "Loud & Bassy" passed (8/10 ★): low, full, centroid ~60 Hz. Keep purrs low and dark; play the whole loop, do not cut it. A stopped stroke fades over 1.8 s and a stroke that resumes continues the same breath.
- 2026-12-07 purr: only while a hand strokes or touches a cat, a soft mmm; no purr on pickup, laying down or the win (user).
- 2026-12-07 all: one candidate per action put in the game before the user's review (user wanted to hear the whole game now); swap after review picks.

## Konfektes (kalendars/js/page/mood-gallery-pc.js, snd())
Same rules, C major pentatonic, its own sweet palette (bubble pops, kalimba, marimba, felt). 18 events, 4 candidates each in
sfx/patches/candy (make.py writes them); review page sfx/review/candy. In the game (assets/candy/sfx/<event>.opus), picked by ear (v1): select_b no_c match_d special_c land_a star_b goal_b gold_c win_c rush_b lose_b close_c lock_b ice_d
crumb_b; v2 redo (not yet heard): bomb_f choc_h sticker_e. match, rush, star and sticker climb the key by notes (playbackRate), never a synth blip.
- 2026-12-07 Konfektes: every square/saw/triangle blip replaced; the cascade's own blip dropped (match already climbs with the chain).
- 2026-12-07 Konfektes v1 by ear: noise bursts, carpet brushes and low sine sweeps read as farts (bomb, choc, crumb_a); bubbles, marimba and glass/ceramic liked (8-9/10). No noise or sub sweeps for candy events.
