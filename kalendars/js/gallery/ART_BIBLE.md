# RG 3D Gallery — Permanent Cozy Candy Art Bible

Every future AI agent or developer editing the RG 3D Gallery MUST follow these strict visual & technical boundaries.

## 1. Visual Identity & Shape Language
- **Style:** Stylized 2.5D / Cozy Candy 3D — warm, rounded, storybook mobile-game polish blending Club Penguin clarity with glossy Candy Crush vibrancy.
- **No sharp realism** for furniture/architecture, and **no crude 3D primitive characters** (ZERO sphere/cone/cylinder characters!).

## 2. Color Palette & Materials
- **Warm Architectural Base:**
  - **Floor:** Smooth warm honey-oak wood (`floorCanvas()`). Keeps floor visually calm so characters, candies, and floor conveyor pop!
  - **Ceiling:** Golden Belgian Waffle (`assets/club/textures/waffle_floor.webp`) + bright starry glass skylights.
  - **Walls:** Pastel strawberry-cream striped wallpaper with glossy icing crown molding & warm caramel wainscoting (`assets/club/textures/candy_wall.webp`).
  - **Columns:** Glossy red-and-white Candy Cane stripes (`marbleCanvas()`).
- **Focal Accents:** Candy red, emerald green, juicy orange, electric cyan-blue Portal glow (ZERO rainbow UI/portals!), aqua aquarium glow.
- **UI Frame:** Bold Royal Cobalt-Blue glossy panels (`#1d7ae0` -> `#083d8a`) with crisp white icons and dark-blue shadows. Zero Bayer dithering. Zero middle dots (`·` / `•`).

## 3. Character & Cat Asset Rules (Mandatory)
- **NPCs (`world/characters.js`):**
  - Strictly **2.5D Camera-Facing Billboard Sprites** (`upright: true`, `emissive: 1.0` = 100% unlit pixel-exact sidebar colors!) reusing the exact existing sidebar WebP sprites in `kalendars/assets/butnes/` (`koro`, `mizi`, `pufs`, `lacis`, `zakis`, `aksi`).
  - Flat dark semi-transparent oval ground shadow at `y = 0.01` under every sprite.
  - Smooth procedural squash-and-stretch breathing (`scale.y` 1.00..1.05, `scale.x` 1.00..0.97) and damped bouncy hop (`hopBlend` lerp — zero jitter!).
  - **Naming rule:** NEVER put real human/colleague names on roaming NPCs. Real colleague names appear **exclusively on occupied 3D beds** (`sleepers`).
- **Cats (`features/cats-ai.js`):**
  - Authentic realistic 8-directional cats from `kalendars/assets/gallery/cats3d.webp` (NOT overly cute/cartoony), rendered unlit (`emissive = 1.0`) with ground shadows at `y = 0.01` and 6 live energy states (`Guļ`, `Enerģizēts`, `Izsalcis`, `Priecīgs`, `Dusmīgs`, `Hiperaktīvs`).
- **Future 3D Assets:** If real artist/Image-to-3D `.glb` models are added to `kalendars/assets/models/`, load them natively via LittleJS `GLTFModel` (never build characters out of primitive spheres/cylinders).

## 4. Performance & PWA Lifecycle (Intel HD 530 / UHD 630 + Mac Retina)
- Engine: **Native LittleJS 1.31.4 Render3D** (WebGL 2, manual step `setEngineManualStep(true)`).
- Resolution: HiDPI-aware Q0/Q1/Q2 (`maxDpr` 1.0 / 1.5 / 2.0, `anisotropy: 8`).
- Closed / Minimized / Hidden Tab: Strictly **0 rAF/sec**, **0% CPU/GPU**.
