# Konfektes 2.0: what the game looks like now

Pictures: `before/*.png` (tools/candy-shots.mjs: real game, 1470 px window, 2x). Code: `kalendars/js/page/mood-gallery-pc.js`.
Every sprite is drawn by canvas code once per size and kept (`swCanvas`), then copied with `drawImage` each frame.
That stays: 2.0 swaps what is drawn into those canvases, not how the board is drawn.

## Pieces
| Piece | Made by | Looks | Problem |
|---|---|---|---|
| Nogurumiņi (green, orange, red) | `assets/butnes/*.webp`, 3D fur renders | soft, rich, real light | the only 3D pieces: everything else looks cheap next to them |
| Iced ring (donut) | `SWEETS[4]`, canvas gradients | flat vector, hard sprinkles | no thickness, no icing edge |
| Wrapped candy (gold) | `SWEETS[6]` | flat vector, thin outline | reads as an icon, the ends are paper triangles |
| Drop (blue) | `SWEETS[3]` | flat, one shine | no body, looks like a water icon |
| Gummy bear, lollipop, cube, lemon | `SWEETS[0,1,2,5]` | flat vector | same |
| Drinks (types 0-6) | coffee menu icons | photos of cans | where present, a third style |
| Striped (h/v) | `stripedOf`: pixel bands painted over the piece | stripes cut across fur and holes | not a striped sweet, a filter |
| Wrapped special (w) | `swWrap`: a radial glow + two white triangles | a halo, not a wrapper | |
| Colour bomb | `swBomb`: dark ball, coloured dots, "MR" text | flat, text on a sweet | |
| Gold | `swGold`: a yellow ring glow + a ★ glyph | a font glyph on a sweet | |
| Timer | dark disc + number | fine, but flat | |

## Blockers and their damage stages
| Blocker | Code | Looks | Problem |
|---|---|---|---|
| Jelly (1 and 2 layers) | `swJelly` | a 22-30 % pink rounded square with a thin top shine | **reads as a selected tile, not jelly**: no thickness, no depth, no refraction, layer 2 = the same plus a line |
| Ice (2, 1) | `swIce` | pale square, white rim, crack lines | an icon of ice; layer 1 only adds lines |
| Chocolate | `swChoc` | four flat brown squares | no gloss, no break stages |
| Lock | `swLock` | two black strokes across the piece (an X) | looks like "forbidden", hides the piece |
| Coffee bean | `swBean` | radial gradient bean | close to fine; flat next to the Nogurumiņi |
| Hole | not drawn | | fine |

## Board, effects
- Board: raspberry panel, tile per cell (two tones), candy-cane frame + icing top + bow (SVG, `paintFrame`). Good base; tiles are flat.
- Particles (`burst`): round coloured dots; chunks for breaks; beams for stripes; rings for bombs; a flash. No candy material in them (no sugar, no shards, no gel).
- Selected / hover: a 2 px ring inside the cell.

## Verdict
Three styles side by side (3D fur, flat vector, photos) and the blockers are UI icons. The one piece of real quality is the
Nogurumiņi, so 2.0 lifts everything to their level: one 3D look, one light (top left), one camera, one shadow, rendered in
Blender during development and shipped as small WebP sprites into the same canvases.
