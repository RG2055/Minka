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

## One band (2026-12-04)

- **One surface:** the row of tiles is one opaque band (22 px corners) and its parts are sections of it, parted by a hairline (9 % of on-surface): not seven cards on the picture. Every part stays: both crews with their shifts, the date with weekday, fact and name days, the clock with the time left and the Dino, the weather and the moon, the news, search, settings, QR codes and profile. The Dino's picture fills its section. The dither picture stays round the band and under the time bar and the days, where nothing is read over it.
- **Light only for the crews:** a soft luminous gradient rises out of the bottom right corner of each crew's section, in the crew's own token (`radiographer`, `radiologist`) turning toward its lighter neighbour. Its bright part reaches only as far as the room free of words (measured after layout, in steps of 6 px); under words it is at most 30 % of the colour, so names keep 4.5:1. No light on the date, the news or the weather.
- **Crowd:** over each crew's figure stand as many people as it says, overlapping, in the crew's colour; the figure takes that colour too.
- **Tools:** plain icons on the band, a tonal fill only under the pointer; no boxes inside the box.
- **Motion:** the light is its own layer: under the pointer it swells on a spring, with the minute it draws a breath twice. Transform and opacity only, on an event; no blur, no backdrop-filter; none of it with reduced motion.
- **Don't:** take a part out to make room; lights on every section; invented crew colours; a see-through band.
