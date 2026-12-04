---
version: alpha
name: RG header
description: The header of the RG duty calendar. Calm tiles in the theme's tint, and one light mark in Google's colours for what is now or soon.
colors:
  # The theme: computed at run time from the picture, the chosen swatch or the radio's album
  # (kalendars/js/page/mk-header-x.js headerTokens). The values here are the roles for a blue seed.
  primary: "oklch(0.84 0.13 250)"
  on-primary: "oklch(0.24 0.06 250)"
  surface: "oklch(0.22 0.028 250 / 0.88)"
  on-surface: "oklch(0.97 0.008 250)"
  on-surface-variant: "oklch(0.8 0.025 250)"
  progress: "oklch(0.6 0.15 250)"
  progress-track: "oklch(0.24 0.018 250 / 0.88)"
  on-energy: "#14182a"
  # The light mark: one pair per shift, in turn (data-hx-hue 0 to 3). "a" is the brand colour,
  # "b" its lighter neighbour, shifted in hue.
  energy:
    blue:
      a: "#3388ff"
      b: "#9fb8ff"
    red:
      a: "#ff4545"
      b: "#ff6f9c"
    yellow:
      a: "#ffc800"
      b: "#ffc3d9"
    green:
      a: "#00b050"
      b: "#7dd0ff"
typography:
  display-date:
    fontFamily: Geist Sans
    fontSize: 29px
    fontWeight: 700
    lineHeight: 29px
    letterSpacing: -0.035em
    fontFeature: '"tnum"'
  title:
    fontFamily: Geist Sans
    fontSize: 15px
    fontWeight: 600
    lineHeight: 26px
  body:
    fontFamily: Geist Sans
    fontSize: 13px
    fontWeight: 600
    lineHeight: 17px
  label:
    fontFamily: Geist Sans
    fontSize: 13px
    fontWeight: 500
    lineHeight: 17px
  day-number:
    fontFamily: Geist Sans
    fontSize: 14px
    fontWeight: 600
    lineHeight: 16px
    fontFeature: '"tnum"'
  day-weekday:
    fontFamily: Geist Sans
    fontSize: 12px
    fontWeight: 600
    lineHeight: 12px
  clock:
    fontFamily: RG Clock Google Sans Flex
    fontWeight: 870
    lineHeight: 1
    fontVariation: '"wght" 870, "wdth" 90, "opsz" 52, "ROND" 64'
    fontFeature: '"tnum"'
rounded:
  sm: 11px
  md: 14px
  lg: 22px
  xl: 24px
  full: 9999px
spacing:
  header-height: 172px
  top-block: 107px
  ruler: 15px
  day-strip: 45px
  tile-gap: 8px
  day-pill: 40px
motion:
  state-change:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  capsule-settle:
    duration: 8000ms
    delay: 0ms
    timingFunction: cubic-bezier(0.45, 0, 0.55, 1)
  minute-pulse:
    duration: 2600ms
    delay: 0ms
    timingFunction: cubic-bezier(0.45, 0, 0.55, 1)
components:
  tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    height: 95px
  chip-today:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: 22px
  chip-now:
    backgroundColor: "linear-gradient(90deg, energy.a, energy.b)"
    textColor: "{colors.on-energy}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    height: 22px
  day-pill-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  night-capsule:
    backgroundColor: "linear-gradient(90deg, energy.a 38%, energy.b 88%)"
    rounded: "{rounded.sm}"
  crew-row-soon:
    textColor: "energy.b"
  ruler-elapsed:
    backgroundColor: "{colors.progress}"
  ruler-handover:
    backgroundColor: "linear-gradient(90deg, energy.a, energy.b)"
  button-back-to-today:
    backgroundColor: "linear-gradient(135deg, energy.a, energy.b)"
    textColor: "{colors.on-energy}"
    rounded: "{rounded.md}"
    size: 28px
  segmented-choice:
    backgroundColor: "color-mix(in srgb, on-panel 11%, transparent)"
    rounded: "{rounded.full}"
    height: 36px
  segmented-choice-selected:
    backgroundColor: on-panel
    textColor: panel
  switch:
    width: 40px
    height: 24px
    rounded: "{rounded.full}"
---

# RG header

## Overview

RG is the duty calendar of a hospital's radiographers. It is open all day and night on a small office PC, and the header is what people look at from across the room: who is on duty, until when, what day it is, how far the shift has gone.

The header is a tool, so it opens straight into the data. There is no hero and no decoration between the person and the answer. It is calm by default: tiles tinted in the colour of the day's picture, text in two tones.

Light is the exception and it means one thing: **this is now, or about to be**. One pair of Google's four colours appears on the element that is now (the "Tagad" chip, the night capsule on the day strip) or soon (a crew that starts within the hour, the last hour of the shift on the ruler), and on the way back to today. Everything else stays in the theme. The night header (00:00 to 08:00) is the model the rest follows.

The layout is fixed. The tiles, their order, what each one says (how many are on duty, until when, who comes next) and the header's height do not change with the moment; only the light mark does.

## Colors

Two families that never mix.

- **Theme (primary, surface and their text roles):** one hue taken from the header's picture, a chosen swatch, or the radio's album cover, at set lightnesses in OKLCH. Surfaces are the same hue, very dark and slightly see-through, so the picture stays visible between the tiles and nothing darkens the picture itself. Warm seeds (orange to olive) keep their light tones but give neutral dark surfaces: no brown, no mustard.
- **Light mark (energy):** blue, red, yellow, green, each paired with a lighter neighbour that has shifted in hue (blue to light blue, red to pink, yellow to pink, green to sky), drawn as a left-to-right gradient. One pair per shift, the next one the next day. The four are never shown together.

Text on the light mark is always the dark `on-energy` ink, which holds 4.5:1 on all four pairs. Text in the light mark's colour on a tile uses the lighter end (`b`), never the saturated start.

No violet: the blue pair ends in light blue, not periwinkle. The swatches offered in Izskats contain no violet either.

## Typography

One family for text, Geist Sans, with weight and the two text tones doing the work of hierarchy. One more for the clock's numerals, RG Clock Google Sans Flex. No third family; figures that tick or line up use tabular numerals (set after any `font` shorthand, which resets them).

Sizes above the day strip are 13 to 14 px for names, labels and chips, 29 px for the date and 40 px for the count of people on duty. The day strip uses 14 px day numbers under 12 px weekday letters, the smallest text in the header.

Labels are sentence case. Names are never cut with an ellipsis; a tile gives them a second line first.

## Layout

A fixed three-row block, 172 px tall at desktop widths: the tile row (107 px), the time ruler (15 px), the day strip (45 px). The height never changes: not with the moment, not with the day shown, not with the width of the window.

The tile row is a single flex line with 8 px gaps: Radiogrāferi, the date, the shift clock, weather over the moon, news, tools, Radiologi. Which tiles stand in the row and in what order is the person's choice (Logrīki); when the window is narrow, tiles leave in a set order rather than shrink their text.

Day buttons keep one size and spread over the strip; they do not stretch to fill it.

## Elevation & Depth

Depth comes from tone, not from shadow or blur. There are three levels: the picture, the tinted tiles over it (88 % opaque), and a slightly lighter tint for controls inside a tile. No `backdrop-filter`, no blur and no glow anywhere: the target PC has integrated graphics and the page is open 24 hours.

Windows opened from the header (Izskats, Logrīki, the date picker) are light surfaces in the same hue, with dark text.

## Shapes

Tiles have 22 px corners inside a 24 px header. Chips, day buttons and the night capsule have 11 px corners; round buttons are circles. Capsule shapes are for things that can be pressed or that carry a real state (today, now); nothing decorative is put in a capsule.

The night capsule is one shape over two days: the shift on duty and the calendar day it has run into.

## Motion & Micro-interaction

Almost nothing moves. Switching days moves nothing. A press answers within 160 ms on named properties (colour, background, translate), easing out.

Two authored motions, both opacity only on one small layer. The night capsule: when it appears, its two tints cross-fade a few times over half a minute, then it stands still. The shift bar: its light swells and settles twice as the minute turns (2 x 2.6 s), and for the rest of the minute nothing is animated at all. Nothing loops, and `prefers-reduced-motion` removes both.

Nothing moves because content changed by itself: a tile keeps its width when the day's fact or the news changes (the date tile is sized for the longest of the day's facts, the news headline's box is always four lines tall), and the new text fades in. A day switch settles in one painted step: the date tile is sized from the texts that are coming in, not from the old ones still fading out.

## Voice & Content Strategy

- **Tone of voice:** plain and exact. The header says what a colleague would say: "Tagad", "Šodien", "Naktī", "Līdz 17:00", "No 17:00", "atlicis 5 h 20 min".
- **Capitalization:** sentence case everywhere; no all-caps labels.
- **Terminology:** "Radiogrāferi", "Radiologi", "maiņa", "Logrīki", "Izskats". One word per thing.
- **Button and action labels:** one word naming the place or the result ("Tālruņi", "Datums", "Sajaukt", "Atiestatīt"). A choice is a word or a picture, never a paragraph.
- **Empty, loading, and error states:** one short line ("Šobrīd neviena", "Nav dežūru", "Rinda ir pilna. Izņem kādu, lai ietilptu pārējie.").
- **Numbers, dates, and units:** dates as `DD.MM.YYYY`, time as `HH:MM` in 24 hours, a space before units (`5 h 20 min`, `10 %` in running text). No "·" as a separator.

## Components

- **Tile:** a tinted surface, as opaque as the theme makes it (88 %): a lighter look comes from less inside the tile, not from a more see-through one.
- **Crew tile (Radiogrāferi, Radiologi):** the large figure on the left, in `primary`, is how many are on duty at once (now, or at the start of another day), never the day's total: the one thing read from across the room. Beside it a quiet title and one text per shift.
- **Crew row:** those there for the whole shift first, with a word ("Diennakts", "Naktī"). A shift that changes the number carries a sign and the time: "+2 17:00" come at 17:00, "−3 17:00" leave then; the plus in `primary`. Then the names, flowing as one text at 14 px (13 px when a busy day needs the room). No row icons. In the hour before its time an arriving row takes the light mark's lighter colour (`crew-row-soon`).
- **News tile:** the headline first and whole (four lines of 13 px; 15 px when it is short), its source and time a quiet line under it. No label above the headline.
- **Loading:** two bars in the light mark where the words will be (`role="progressbar"`), a dozen breaths of opacity and then still.
- **Date chip:** "Šodien" in the theme's primary by day; "Tagad" in the light mark from 00:00 to 08:00 (`chip-now`); a plain relative label on other days.
- **Back to today:** a round button that appears on other days, in the light mark.
- **Time ruler:** one rounded bar. The part gone is a single luminous gradient in the theme's own hue, deep where the shift began and rising smoothly (interpolated in OKLCH) to the light `primary` at now; it ends round, and after a small gap the track follows. The percent at the head is dark, and an hour mark that stands on the light part is dark too; marks on the deep part stay white. Back on today the bar simply stands where the time is: it does not draw itself in. In the last hour (07:00 to 08:00) what is left takes the light mark (`ruler-handover`). Another day shows the same track without the part gone.
- **Day strip:** flat day buttons, the chosen one filled with `primary`. From 00:00 to 08:00 the shift's day and the calendar day share the night capsule.
- **Segmented choice (Izskats, Logrīki profiles):** one connected track, the chosen option filled. Used for every choice between words.
- **Swatch:** a round colour sample drawn as a pair that shifts hue as it gets lighter.
- **Switch:** a native checkbox with `role="switch"`, for the two on/off options.

## Do's and Don'ts

- Do keep the light mark for what is now or soon. One pair at a time.
- Do keep RG's look under `#minkaBarWrap.hx-rg` and `#headerAppearance.hs-rg`: /rad shares the files and keeps its own header.
- Do keep text on the light mark dark, and check 4.5:1 for any new pairing.
- Do write state on the header's own box (`#minkaBarWrap`), never on `<html>`.
- Do load styles for anything that opens on demand with that thing, not with the page.
- Don't change the header's height or move a tile for a moment's sake; a tile never changes size because its text rotated.
- Do check 1280, 1470, 1536, 1920 and 2560 px with the month's real names before calling a tile done: nothing cut on any day.
- Don't use violet, brown or mustard, a rainbow of colours on a row of things, a coloured edge stripe on a chip, or "·" between words.
- Don't add blur, `backdrop-filter`, glow, or anything that animates while idle.
- Don't replace a working CSS animation with a JavaScript timer.
- Don't put a decorative badge, an eyebrow label or all-caps micro text in the header.

## Design brief

The task this system answers, as it was framed before design began.

A dense, calm header for a hospital duty calendar on desktop, which tells the moment apart by one accent of light.

**Design system (required):**
- Platform: web, desktop first (1470 px wide, 664 to 745 px tall), a Chrome PWA open 24 hours on integrated graphics.
- Theme: dark tinted tiles over a picture; restrained, exact, no decoration.
- Surface: the picture's hue at 22 % lightness, 88 % opaque, for tiles.
- Primary: the same hue at 84 % lightness, for the date, the chosen day and "Šodien".
- Text primary: near white in the theme's hue; text secondary: the same at 80 % lightness.
- Accent: one of four Google pairs per shift (blue #3388ff, red #ff4545, yellow #ffc800, green #00b050, each with a lighter hue-shifted neighbour), only for now and soon.
- Shapes: 22 px tiles, 11 px chips and day buttons, round icon buttons.

**Structure:**
1. **Tile row:** who is on duty (two tiles at the ends), the date with its chip, the shift clock, weather, news, tools.
2. **Time ruler:** the shift from 08:00 to 08:00 with the part gone.
3. **Day strip:** the month's days, the chosen one, the night capsule, the month button.
4. **Windows:** Izskats (look), Logrīki (which tiles), the date picker, phones.

## Refinement (2026-12-04, the user's mockup)

- **One colour system from the theme's seed** (it follows the tint from the picture and the radio): base `oklch(.19 c*1.7 h)`, surface `oklch(.265 c*2 h / .97)` for every tile and the day strip, control `oklch(.35 c*2.2 h)` for the arrows, the month, the bar's track and hover fills, figures in `primary`, text white, secondary text a bluish grey of the same hue. A warm or grey seed stays near neutral.
- **Dither as an accent:** the same renderer, under a veil of the base colour that is thin at the upper edge and solid from 46 % down. Nothing textured stands behind words.
- **Shapes:** one radius for surfaces (20 px, concentric with the header's 25), no borders, no shadows, no backdrop filters.
- **Luminous gradients only** in the shift's progress bar and behind the Dino.
- **Crews:** the figure and the people over it (as many as it says) in the figure colour. The tiles, their places and every part of them are unchanged.
- **Tools:** plain icons on their tile, the control tone only under the pointer.
- **Type:** nothing under 13 px beside the Dino's own line.
- **Cost:** CSS only; one static gradient over the picture; no new elements, no script.

## Connected progress (2026-12-04, the user's design)

- **One shape:** the shift's progress bar and today in the day strip read as one silhouette: the bar's lower edge runs through two concave shoulders (cubic Béziers, tangent to bar and stem) into a stem with 13 px corners at its foot, the same rounding as the mood card's month bars. The bar and the strip stand in one field of the surface colour.
- **Today is always the drop,** whatever day is looked at. 00:00 to 08:00 it spans the shift's day and the calendar day; on the last night of a month only the shift's day is in the strip and the drop takes that one. The day looked at, when it is another one, is a drop of the track's own tone hanging from the track (its own small layer, moved by transform); beside today's drop its shoulder on that side is kept short. In the two-day night drop both days stand in one colour field (lighter toward the calendar day, as the bar runs), the shift's day in calmer words, the calendar day's number stronger, a very small arrow between them; at midnight the drop opens from one to the other once. No rings, no outlines except the keyboard's `:focus-visible`.
- **Colour is the light:** no highlight is laid over the shape. Along the bar from the theme's deep colour to its light one; down the drop on through the neighbouring hue (22 degrees toward the nearer of cyan and pink, never toward violet) to a lighter colour under the day's number. 00:00 to 08:00 the day's light mark instead of the theme's pair.
- **Honest progress:** the drop hangs from the whole track. At its top it continues what stands over it (the part gone left of the bar's end, the track's tone right of it); the luminous field is exactly as wide as the part gone. On another day the bar stays in view and its length follows the clock.
- **Hover:** over today the whole shape is a step lighter (lightness +0.035 in the gradient itself); over another day a quiet tone (8 % of on-surface).
- **How it is built (cost):** two still fields under the strip's content and one cover in the surface colour with the drop cut out of it (`clip-path: path()`); the field starts a pixel under the bar and the hole higher still, so no edge lies on the joint; only the cover moves (transform, compositor), 240 ms `cubic-bezier(.2,.8,.2,1)`, retargeted by the browser. No frame loop, no filter, no blur, nothing running between changes; geometry is read after the frame's own layout and written only when it differs. Late-loaded (`js/page/mk-header-flow.js`). Measured at 4x CPU throttling on test data: a day switch 98 to 109 ms with it against 90 to 102 ms without, to today 212 to 223 ms against 201 to 204 ms.

### Connected progress: colour and selection (later the same day)

- **Four neighbouring colours of the theme,** never white: the deep one (emerald in the green theme), a lighter one a step round (jade), the light one bent 22 degrees toward its neighbouring hue (turquoise), the luminous one (mint). Along the bar deep to turquoise; the luminous one stands round the day's number in the drop and spreads softly up into the bar as one ellipse, a little to the right of the day (the same ellipse in the bar and in the field under it, so there is no edge).
- **Selection inside the night drop is colour, not type:** the luminous part stands on the day looked at (23 or 24) and moves to the other when it is chosen (a transition on the length that places it, 280 ms). The type of both days is the same; the small arrow stays.
- **The day looked at, when it is not today:** its own drop; at its top it is what stands over it (the bar's colour or the track's tone), turning to the track's tone on the way down. Built as a window over a still field, the two moved in opposite directions by transform, so the colours stay in place while it travels.
- **Hover:** a capsule (fully round), never a box.

### Connected progress: joins (the last word on them)

- **No line between drops, ever.** Every drop is as wide as its day's cell, so neighbours meet exactly; where one stands against another it runs on into it over that drop's round corner and has no corner of its own there: one unbroken lower edge, no gap, no notch.
- **One colour field.** The day looked at and the day under the pointer show today's own field (the same gradients in the same place, pixel for pixel) with the track's tone coming in over it: from the top down, and, beside today's drop, from that drop outward (a mask round today's place). Beside today the luminous colour turns into the grey with no edge; one cannot tell where one shape ends.
- **Hover is the drop's form at once,** not a circle and not a box: the same field as the day looked at; it does not travel.
- The shape follows the bar's length as soon as the page sets it (the bar's own box is watched), so today is never drawn as a day beyond the progress.

### Connected progress: how the colour is rendered (final)

- **One field, shared coordinates.** A single colour field in the strip's own coordinates paints all colour: the part gone's stops and, past the bar's end, the end colour running out to nothing over 136 px (one gradient, never cut at the end); the luminous colour round today's number as a broad ellipse fading to zero; its softer spread up into the bar. The track, today's drop, the drop of the day looked at and the drop under the pointer are all openings onto that same field. Nothing is coloured per date.
- **The day looked at and the pointer** add the track's tone over the field: from the top down, and near today from today's drop outward over about one day's width (a mask round today's place). The luminous colour thins into the grey; neighbours share one lower edge.
- **The bar's end** is exact and round on the track; the light is not cut there.
- **The day looked at does not travel:** two windows, one fades out where the day was while the other fades in where it is (opacity, 220 ms).
- **Opaque tones.** A colour made with `oklch(from x …)` keeps x's alpha: the control tone was 88 % see-through and showed as another tone wherever it lay twice. Tones used for joins end in `/ 1`.
- **Cost, measured at 4x CPU throttling on test data (median of 8, two runs):** to today 217 to 219 ms with the shape against 221 ms without; to another day 112 to 118 ms against 98 to 104 ms. The five colours are registered and computed once for the header; state classes sit on the small box of the fields, not on the strip.

### Day strip: what marks a day

- **From above only:** the shift on duty (today's luminous drop from the bar), the day looked at (a grey drop from the track), the day under the pointer (the same drop, with a soft light round its number while the pointer is there).
- **Public holidays** are told by the colour of their words alone, as the weekend is. No form, line, dot or box (the user chose this after a form from below, a thin line, a light and a dot were tried).
- No day has a box, a ring or a circle of its own.

### Yellow theme (Olīva)

- In RG the bar of a yellow theme is yellow all along (`progress` at L .78 in the theme's own hue, light enough not to read as mustard); it was moved to green, which gave the bar two colours. The hours that stand on the part gone are dark on it. Peach keeps coral to peach; `/rad` keeps the old rule.

### The theme's pair (which colour follows what)

Google's method, applied to RG's themes: a core colour is paired with a hand-picked, more luminous counterpart a small step round into the NEIGHBOURING hue, and the way between the two must stay clean. Not a jump across the wheel: Google's own yellow to pink, tried on RG's softer yellow, gave a dull rose-yellow and was rejected.

| Theme | Core (`progress`) | Luminous counterpart (`pair`, L .9) |
|---|---|---|
| Olīva | golden yellow, own hue | lemon, 8 degrees on (yellow stays yellow) |
| Persiks | orange, own hue | light amber, 20 degrees on |
| Roze | deep rose | light warm pink, 18 degrees on |
| Piparmētra | emerald | turquoise-mint, 26 degrees on |
| Tirkīzs | cyan | aqua-mint, 20 degrees back |
| Zils | blue | electric cyan, 30 degrees back |

A red turns to warm pink (18 back), a violet to pink (25 on); never toward violet. A picture's or an album's colour goes through the same rule, by its hue.

- **Where the pair is used:** the shift's bar (core, turning to the pair toward its end), today's drop (on to the pair, lighter still round the number), "Šodien", the way back to today, the mood card's "today" pill. Everything that says now is the one gradient.
- **`primary`** (the theme's light tone, own hue) stays for words and figures: the date, the crews' counts.
- **The light mark** (`energy` pairs) only 00:00 to 08:00 and the last hour before 08:00; then the bar, the drop and the mood pill take it together.

### Colour from an album (radio, RG Music)

- **Sources:** the radio's cover colour (one), or the two colours RG Music's player takes from the cover (accent and background), read from its mini player in the shell; nothing of RG Music itself is changed. An album overrides the chosen palette while it plays.
- **What takes which:** the accent is the theme's colour (figures, the date, the bar and its luminous counterpart in the neighbouring hue); the cover's other colour tints the surfaces (never violet; a warm one stays near neutral). With one colour only, the surfaces take the accent's hue as before.
- **The page behind everything:** while an album gives the colour, its two colours stand as two large soft fields behind the whole page (the other colour from the top right, the accent from the lower left), deep enough that the cards stay first. Two gradients, painted once; no blur.
- **The change:** every change of colour, an album's or a chosen palette's, is one view transition of the whole window (half a second): the old picture and the new one cross-fade on the compositor, so the many repaints behind it are never seen one by one. An album's colour is taken once it has held for a second. Not with reduced motion, not in a hidden window.
- **Cost, measured on the Mac:** one change restyles the whole calendar document (2884 elements, about 11 ms; several times that on the ward's PC), which is why it is hidden behind one cross-fade instead of being animated colour by colour.

## 2026-12-04 (later): the cover's own colours, one silhouette for the day strip

- **Radio album colour** (`js/radio.js` `albumHues`): by the principle and numbers of ytm-rs `art.rs` `analyse`.
  Bright saturated pixels vote by hue in twelve sectors; the strongest sector with its neighbours, if it covers
  1.5 % of the cover, is the accent; the next one at least 90° away is the second colour (`--radio-album-second`,
  read by `header-appearance.js`). Colour with nothing vivid gives the lifted mean faded toward grey; a grey cover
  stays grey. Nothing is invented: Vibrant, the 8x8 average, the list of fallback colours and the hash colour for
  brown are gone (a white cover gave Spotify green). Brown gives way to the cover's other colour, else grey. A
  cover that cannot be read gives the header nothing, so it keeps the theme.
- **A minimized radio does not tint the page** (the user). Only the open radio and RG Music's mini player do.
- **Page background under an album**: the two album colours as one unbroken field (two large radial gradients
  that overlap past the middle, mixed in oklab), not corner glows on black.
- **Day strip silhouette** (the user's drawing): the bar is a whole pill with both half-circle ends, set in 4 px
  from the strip surface's left, right and top edges (a rounded inset clip of the ruler, so its boxes, the scale
  and the drop's fields keep their coordinates). The surface has four equal Bezier corners (20 px, handles 5 px
  from the corner) by one `clip-path: shape()`; without `shape()` its round corners stay. The colour fields under
  the drops' cover stop 30 px short of the ends, so nothing bright shows along the corner. Tried and rejected the
  same evening: the bar as the surface's top band cut by the surface's corner (a slanted end).
- **Hour labels on the bar** ease their ink over 500 ms when the bar turns light or dark.
- **The day strip has no surface of its own** (the user, later the same evening): the days, the arrows, the
  month and the bar stand on the header's base; the drops' cover takes the base's colour (`--hxf-s`).
- **The day strip and the bar stand outside the header's base** (the user, the same evening): the dark base ends
  under the tiles (`clip-path: inset(0 0 62px round 24px)` on `.mk-header-scenic-bg`, its box untouched), the
  bar and the days are on the page. Only on the tinted page (`:root[data-page-tint]`): over a wallpaper the base
  stays behind the days. For this the drops no longer need a known colour behind them: today's drop is a window
  cut to its shape with its own still field inside (the cover with a hole and the two full-width fields are gone).
- **No frame round the header on the tinted page** (the user: "bezjēdzīgi tur tā augša, ar fonu kaut kas
  jāizdomā"): the base layer (`.mk-header-scenic-bg`, the panorama's dither and its veil) is hidden, the tiles
  stand on the page like the cards under them, start at the header's top (5 px higher, 5 px taller) and reach
  the bar's ends at the sides. Header height unchanged. Reasons: a container whose only content is other
  containers adds nothing; its radius did not nest with the tiles'; the band above the tiles held only texture.
  The header skin (panorama) therefore shows only over a wallpaper, where the base stays for legibility.
- **The whole header lifted to the page's top** (the user: "tev teica pacelt"): on the tinted page the wrap has no
  top offset, edge or padding and the tiles none of their own, so the tiles begin at the calendar's top edge
  (13 px higher than before the evening, 6 px under the window's edge, which is the shell's own inset). The
  header is 4 px lower in height (167) and the panels' room for it is its measured height + 8 px, so the page
  under it starts 8 px higher. This is the one deliberate change of the header's height.
- **One line at the sides** (the user: "lai vienāda atstarpe"): the tiles, the bar's ends, the strip's arrow and
  month button and the side cards all begin and end 8 px in. The arrows and the month button wear the tiles'
  tinted surface (`--hx-s`).
- **RG on a computer has no picture, dither or sky behind the header** (the user: "noņem visu, gan dither, gan
  visus image", "man tikai weather ir temp"): `js/calendar.js` `shouldSkipScenic` makes no picture layer (only
  the time of day is kept, for the colour that follows it), `js/header-weather.js` builds its sky layer but
  never puts it in the page or steps it, so the dither canvas has no host. The settings panel has no "Stils" or
  "Fons" rows in RG; the first colour is "Pēc diennakts laika". /rad and the phone keep all of it, which is why
  the shared code stays. The frameless header is for all of RG now (no `data-page-tint` gate); over a person's
  own wallpaper the day strip keeps a surface of its own.
- **Skin is not a cover's colour**: a warm, half-saturated first colour gives way to the cover's other colour.
- **Every colour change is one typed view transition** (`mk-tint`, 0.8 s) of the whole window (`fadeWindow` in
  `header-appearance.js`); the radio's player repaints its own colours through the same one. The header's token
  sync no longer hangs on the picture's host (without it the colours came a tick late: a hop).
- **A drop keeps the pill's shape on every screen** (the user, from the 1920 px Windows PC): the day cells share
  the strip's width (54 px at 1920 against 40 at 1470), and a cell-wide drop was squat on a wide screen. A drop is
  now no wider than it is deep plus 2 px (`slim` in `mk-header-flow.js`: 43 px at 1920, unchanged 40 at 1470);
  beside another drop it still reaches into it, so neighbours join without a spike. Checked at 1910 px by zooming
  the page's root to 0.765 in the real Chrome.
- **A grey album is grey** (the user, RG Music playing a black-and-white cover: the page went blue with a maroon
  field). Three causes, three fixes: RG Music's accent for a colourless cover is its own (periwinkle), so when its
  backdrop colour has no colour in it (RGB spread of 8 or less) the album counts as grey (`musicStatus`); the
  page's second field took the accent's *neighbouring* hue when the cover had one colour (for a violet-blue accent
  that is magenta), now it is the same hue, quieter; and a grey seed in RG is truly neutral (chroma a fifth of
  /rad's cool silver), as is a violet one (house rule).
- **No fade of the whole window on a colour change** (removed the same evening it was added). The typed view
  transition cross-faded everything that changed in its 1.4 s, so the radio's opening, a change of its skin and its
  station list all looked held back (the user: "tu man dēļ tā ātruma salauzi radio"). Colours and the player now
  repaint at once, as before; the header still waits a second for an album colour to settle, and the backdrop
  changes with it. The backdrop picture is made in idle time, once per cover, with a running-sum blur (about 7 ms).
  Lesson: never animate the whole window for a change that can coincide with other interactions.
