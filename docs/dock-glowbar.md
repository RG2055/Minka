# RG Glowbar (the dock), 2026-12-04

The user's brief, reference file (`RG-Glowbar.svg`), tint chart and drawings (the bar at rest, hover and selected, the
Nakts and Radio icons). Everything is in the shell, `index.html`: the keys' markup (`#bottomBtnBar`), the sprite
(`#rgGlowSprite`), the styles (the "RG Glowbar" block of the dock's stylesheet) and the dock's own small script.

## What it is

- **One unbroken capsule.** No dividers and no slits (a version cut into three segments was drawn first and dropped
  the same evening: "es likvidētu fiziskos sadalītājus pavisam"). The three groups, 2 + 4 + 3 (Nakts, Bolus |
  Kalendārs, Plānotājs, Statistika, Pusdienas | Radio, RG Music, Vairāk), are told apart by a wider gap alone
  (12 px against 4). The bar is still the one element it was, clipped to the capsule
  (`clip-path: inset(0 round 32px)`), so a surface inside can never leave it.
- **Icons**: one inline SVG sprite, each key a `<use>`. Each icon has one dominant hue over about 70 % of its shape
  that turns into the neighbouring hue as one light accent (the user's chart; Google: "hand-picked pairings of
  neighboring hues"), in the SVG's own `linearGradient`, no filter: Nakts deep blue to sky, Kalendārs blue to
  periwinkle blue, Plānotājs green to mint, Statistika green to aqua, Pusdienas amber to cream, Radio cyan to blue,
  RG Music red to pink. Drawn on even coordinates in a 64 box and shown at exactly 32 px, so every edge falls on a
  whole pixel (a cropped viewBox made the calendar look crooked). Bolus and RG Music are drawn in their own keys
  because their parts are live: Bolus's capsule is the two rooms' 24 h (`--bo-ge`, `--bo-philips` and the `bo-*`
  classes from `js/bolus.js`, unchanged), RG Music's bars move while it plays.
- **Selected**: ONE surface for the whole bar (`.dk-ind`, made once). A hill that rises from the bar's bottom edge
  under the key whose window is open, with a light along that edge, in the key's colour laid into the bar's tone
  (`--dk-acc`; Bolus has two, GE's blue to PH's green, `--dk-acc2`). It slides to another key by `transform`
  (240 ms), across the groups too; appearing, it fades in where it belongs (180 ms). It is a key wide and 4 px more
  at each side: its own badges are inside it, a neighbour's never under it. At the capsule's two ends it fills the
  end whole, up to the capsule's outline (a lighter shape with a dark rim round it read as a pill in a pill).
- **Hover**: the same hill in much quieter tones, at once, by CSS alone (`::after` of the key, opacity 140 ms).
- **Bolus past a room's 24 h**: the same hill, standing all the time, red on the side of the room that is over.
- A key never changes size, weight or place when chosen. No glow outside a surface, no outline, no blur, no shadow.
- `prefers-reduced-motion`: no transitions.

## What was removed

- The other icon sets (M3, lines, dither), their tints and the "Doka ikonas" row in Izskats, with their styles and
  the `.dock-alt` elements. "Doka fons" stays.
- The themed-at-rest recolouring of the pixel icons and its script; the radio key's two-ink recolour.
- The dock's key markup went from 203 elements to under 100.

## What must not break

- **The radio's opening**: `js/radio-max.js` splits the bar round the open radio and was not touched. While its two
  halves move (380 ms) nothing is clipped or lit (hover is the plain state layer). Once they stand, the dock's
  script measures the two halves once and makes them the clip (`--dk-cut2`, class `dk-split-ready`), and the hills
  work there as everywhere, each half's end keys filling its ends; the class is dropped the moment the radio starts
  to close, before the halves move back. A press on a key while split closes the radio first (radio-max), so a
  selected surface is never needed there.
- `window.__mkDockIcon(id)` returns self-contained SVG (the symbol's shapes and the gradients they use), because
  the calendar's frame has no sprite to point at.
- /rad shares the shell, so it has the same icons and surface (its keys: Nakts, Kalendārs, Statistika, Pusdienas,
  Radio, RG Music).

## Cost

Measured with `dock-perf.mjs` (Playwright, 4x CPU throttling, test server, writes blocked), before and after, at
1470 and 1920 px: the pointer crossing the dock three times, four windows opened and closed, five seconds at rest,
the radio opened, at rest with the radio open, the pointer crossing again. The radio does not play in the headless
browser (its stream errors), so "with the radio" means the radio open. Numbers are in the commit's message.
