# RG 3D Gallery — Native LittleJS 1.31.4 Render3D Architecture Guide

This document is the permanent technical reference for AI agents (Gemini, Claude, Codex) and developers maintaining or extending the RG 3D Gallery.

## 1. Official LittleJS Resources (Source of Truth)

- Engine repository: https://github.com/KilledByAPixel/LittleJS
- Official AI Toolkit: https://github.com/KilledByAPixel/LittleJS-AI (installed locally in `.claude/skills/littlejs-ai/`)
- API Documentation: https://killedbyapixel.github.io/LittleJS/docs/
- Native 3D Renderer (`Render3DPlugin`): https://killedbyapixel.github.io/LittleJS/docs/Render3D.html
- `EngineObject3D`: https://killedbyapixel.github.io/LittleJS/docs/Render3D.EngineObject3D.html
- Local bundled runtime (offline, zero CDN): `kalendars/js/vendor/littlejs.esm.min.js` (v1.31.4)

## 2. Prohibited Custom Engine Duplication

- **NEVER** reintroduce a custom WebGL renderer, custom raycaster, custom matrix math stack, or secondary engine (Three.js, PixiJS, Babylon.js).
- **ALWAYS** use native LittleJS APIs: `Render3DPlugin`, `EngineObject3D`, `Mesh`, `InstancedMesh3D`, `Light3D`, `DirectionalLight3D`, `TextureInfo`, `TileInfo`, `Ray3D`, `engineObjectsRaycast3D`, `GLTFModel`, and `Level3D`.
- **NEVER** modify separate RG games (`mood-gallery-pc.js` Konfektes, `mk-bubble.js` Saldumu Burbuļi, `mk-catnap.js` Kaķu miegs) when editing the gallery.

## 3. Module Architecture

```text
kalendars/js/page/mood-gallery-3d.js   # Thin ~45-line classic loader shim (window.MinkaGallery3D)
kalendars/js/gallery/
  index.js                             # Session lifecycle, input routing, public API
  engine/
    bootstrap.js                       # Lazy LittleJS ESM init, WebGL2 check, Render3DPlugin setup
    lifecycle.js                       # True 0% CPU/GPU sleep/wake via setEngineManualStep(true) + engineStep(1)
    quality.js                         # Adaptive Q0/Q1/Q2 resolution & light budgets for Intel HD 530 / UHD 630
    resources.js                       # Cached TextureInfo/Mesh loader & Blender JSON -> LittleJS Mesh converter
  world/
    gallery-level.js                   # Exact museum grid, rooms, doors, windows, paintings, batched static Meshes
    materials.js                       # Procedural 256px Club Penguin textures & dynamic wall canvases
    prefabs.js                         # Fixed 3D café chair, 3D boombox, Blender baked props, Venus, Gold Cup, Night Keys, Ghost
    characters.js                      # Animated smooth 3D billboard RG hosts (Kluba Gids, Lācis seated on chair, Zaķis, Aksi), NMP bed sleepers, dancing Miltons
  systems/
    player.js                          # First-person movement, sitting, collision, auto-sliding doors
    camera.js                          # Native render3D.camera sync, Pointer Lock (click to lock, Esc to release) + drag fallback
    interactions.js                    # Native Ray3D + engineObjectsRaycast3D picking & Latvian prompts
    sprite-animator.js                 # Shared smooth non-pixelated atlas manager (8-12 FPS cadence, visibility culling, ground-contact pivots)
    lighting.js                        # Native Light3D lamps, room switches, Night Mode 3D flashlight cone, disco lights
    audio.js                           # Real RG Radio bridge, Lo-Fi Coffee Lounge Web Audio synth, Miltons party beat, SFX
  features/
    aquarium.js                        # Animated 3-cell wall aquarium using TextureInfo.updateData() only when nearby
    cats-ai.js                         # 6 calm animated museum & Candy Crush cats on shared cats_atlas.webp + emotes_atlas.webp
    economy.js                         # Coins, XP, cat food inventory, shop, NPC daily quests, collectible stickers
    coffee.js                          # Löfbergs coffee menu, brewing, White Monster corner, held cup overlay
    paintings.js                       # Close-up artwork viewer, Nakts plāns viewer, colleague drawings grid
    art-studio.js                      # Built-in Club Penguin Mākslas studija easel (uploads via onSaveArtwork)
    arcade.js                          # Built-in Arkādes centrs (Gleznu restaurators, Kafijas ķērājs, Mīnas 8x8)
    minimap.js                         # Crisp non-dithered blueprint minimap
    hud.js                             # Zero-dither glossy blue frame, inline SVG rail, bottom bar, modals
  integration/
    window-manager.js                  # .mk-cl-game-box Mini/Max mounting & ResizeObserver
    persistence.js                     # Medals (10/10), Gold Cup, music mode, 60/30 FPS cap, quality tier
```

## 4. Coordinate & Room Conventions

- World coordinates are 1:1 with the original museum grid: `(gx, height, gy)` -> LittleJS right-handed Y-up `vec3(x, y, z)`.
  - `+X` = East, `+Y` = Up (`0.0` floor, `0.50` standing eye, `0.36` seated eye, `1.0` ceiling), `+Z` = South.
  - Camera yaw mapping for map angle `a` (where `a = 0` looks `+X`): `camera.rotation.y = -Math.PI / 2 - a`.
- Rooms:
  - **Vestibils:** `x: 1..5, z: 1..5`
  - **Leonardo zāle:** `x: 1..5, z: 6..12`
  - **Kolēģu zīmējumu zāles:** `x: 1..5, z: 14..(H-2)` (ending at the 3-cell wall aquarium)
  - **Galvenā istaba:** `x: 7..11, z: 1..5` (3 beds, glass windows at `x=6, z=1..2`, sliding door at `x=6, z=4`, light switch at `(6,5,e)`)
  - **Jaunais NMP:** `x: 7..9, z: 7..9` (4th bed, sliding door at `x=6, z=8`, light switch at `(6,9,e)`)

## 5. How to Extend the Gallery

- **Add a new 3D model / prop:**
  - Use LittleJS `Mesh` builders (`buildBox`, `buildCylinder`, `buildSphere`, `buildTorus`, `Mesh.combine`) OR load a GLB via `GLTFModel` / quantized JSON via `resources.loadBakedProp()` inside `world/prefabs.js`.
  - Assign `obj.userData = { kind, reach, ... }` so `systems/interactions.js` automatically raycasts it.
- **Add a new animated character / action atlas (`nb3-pixel-character-craft` smooth eye-level pipeline):**
  - Skill reference installed locally in `.claude/skills/nb3-pixel-character-craft/` (adapted for **100% smooth, non-pixelated glossy 3D/vinyl art** — NEVER blocky pixel art!).
  - Always generate **offline** in economical `2×4` sheets on flat `#FF00FF` magenta at **eye-level first-person perspective** (NEVER top-down/isometric), with `propScope` furniture-free poses (`ZERO chairs, ZERO beds, ZERO shadows`).
  - Extract, despill magenta fringes, lock ground-contact foot pivots (`footDriftPx == 0`), and generate a QC contact sheet using:
    `python3 scripts/gallery-chars/build_smooth_atlas.py --src <raw.jpg> --out kalendars/assets/club/atlases/<name>_atlas.webp --json kalendars/assets/club/atlases/<name>_atlas.json --qc <qc.png> --rows 2 --cols 4 --cell 192 --bg magenta --names ...`
  - **Pilot QC Gate:** Visually inspect `<qc.png>` before wiring into `systems/sprite-animator.js` (`ATLAS_SPECS`).
  - Keep furniture (3D chairs, 3D beds, tables) as separate native LittleJS 3D objects and align animated billboards using `groundCenterY(surfaceY, h)` (`surfaceY = 0` floor, `0.22` café chair seat, `0.26` NMP bed mattress).
  - Decouple sprite animation cadence strictly to **8–12 FPS** (`SpriteAtlasManager.tickFps = 10`) while camera remains **60 FPS**; keep `pixelated: false` (mipmapped smooth filtering) and visibility-cull updates beyond `15.5` units.
- **Add a new interaction:**
  - Add a prompt label in `getPromptForTarget()` (`systems/interactions.js`) and handle its `kind` inside `interact()` (`index.js`).
- **Add a new room:**
  - Extend `buildMapData()` in `world/gallery-level.js` (carve `EMPTY`, add `DOOR` & `zone`), and `buildWorld3D()` automatically batches its walls, floors, and ceilings into the existing static meshes with zero extra draw calls.
- **Native LittleJS 3D Level Editor (Dev builds):**
  - Register custom prefabs via `LJS.level3DAddMesh()` / `LJS.level3DAddType()` and toggle the built-in `LevelEditor` in dev mode; production builds never mount editor UI.

## 6. Performance Budgets & Sleep/Wake Rules (Intel HD 530 / UHD 630)

- **True 0% idle:** `LJS.setEngineManualStep(true)` ensures LittleJS never schedules its own `requestAnimationFrame`. `LifecycleController` drives `LJS.engineStep(1)` ONLY when open, visible (`!document.hidden`), unpaused, and active/animating.
- **Closed / Minimized / Hidden Tab:** Strictly **0 rAF/sec**, audio suspended, all 3D scene objects destroyed via `LJS.engineObjectsDestroy(true)`.
- **Draw calls & shadows:** Static architecture is batched (~9 draw calls). Real-time shadow maps remain disabled by default on Q0/Q1/Q2 to protect Intel HD 530 fillrate; upright billboards use lightweight floor shadow discs.
- **Resolution & FPS Lock:** Adaptive Q0/Q1/Q2 resolution scaling + user-toggleable **60 FPS / 30 FPS Lock**.
- **UI Rule:** Zero Bayer dithering anywhere. Zero middle dots (`·` / `•`) in any UI string. Never overlap the 3 top-right RG window control discs (`—`, `□`, `×`).

## 7. Required Regression Checks

Before shipping any gallery change:
1. Build production bundle: `node scripts/build-pages.mjs` (must pass startup JS/CSS budgets & missing-ref checks).
2. Verify in Playwright: Vestibule + Kluba Gids & buddies, Fixed 3D Chair & Boombox, Leonardo Hall + Venus + Cat Statue, Galvenā istaba beds/sleepers/cats, Aquarium & Miltons, Night Mode 3D flashlight + ghost + 5 keys, Mākslas studija, Arkādes centrs, Mini & Max modes (zero overlap/clipping), 60/30 FPS lock, 0 rAF/sec when closed, and repeated open/close memory stability.
