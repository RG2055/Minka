# Konfektes: spēlētāji, rekordi, karte, palīgi

Uzbūve pēc Claude-Code-Game-Studios `design-system` metodes (GDD sekcijas). Kods: `kalendars/js/page/mood-gallery-pc.js` (SW zars), `kalendars/css/page/card-layout.css`, serveris `cloudflare/minka-api` (`/api/candy/players`, migrācija `0008_candy_players.sql`).

## Summary
Konfektes ir kopīgs darba dators: spēlētājs sevi atzīmē pie ieejas, katram savs līmenis, zvaigznes un palīgi, un rekordu tabula ir visiem kopīga. Līmeņu skaits ir zināms (100, piecās epizodēs) un redzams kartē.

## Overview
Atverot spēli, pirms laukuma ir "Kas spēlē?": vispirms šodienas dežūras radiogrāferi, tad visi grafikā, tad Saziņas anonīmie dzīvnieki (tas pats saraksts, `window.MinkaAnimals`). Spēlētāju var nomainīt jebkurā brīdī (apaļā poga HUD labajā malā vai čips starta kartītē). Līmeņa pille HUD atver karti; rozā poga atver rekordus; dzeltenā konfekte atver palīgu joslu.

## Player Fantasy
"Mana maiņa pret kolēģiem": redzi, kurā līmenī ir citi (viņu sejas kartē), un vari viņus apdzīt. Anonīmi var spēlēt arī tie, kas negrib būt tabulā ar vārdu.

## Detailed Design
### Core Rules
1. Spēlētāja vārds ir atslēga: līmenis `minkaCandyLevelsV1|<vārds>`, zvaigznes `minkaCandyStarsV1|<vārds>`, palīgi `minkaCandyBoostV1[<vārds>]`.
2. Grafika vārdi nāk lielajiem burtiem; rāda un glabā kā "Alfa Tests" (`nice()`).
3. Izvēloties spēlētāju, līmenis = max(šī datora, servera rekordu) (cits dators varēja aizvest tālāk).
4. Līmenis izdevies: punkti pieskaitās spēlētāja kopsummai, līmenis = nākamais (≤ 100), abi uz serveri.
5. Līmeņi 1–100 (`MAX_LV`), epizodes pa 20: Uzņemšana, Rentgens, Datortomogrāfija, Magnētiskā rezonanse, Nakts dežūra. Pēc 100. "Visi līmeņi izieti", kartē var uzlabot zvaigznes.
6. Kartē spēlējams pašreizējais un jebkurš izietais līmenis; nākamie slēgti.
7. Palīgi netērē gājienu, neskaita bumbu taimerus un neaudzē šokolādi:
   - Āmurs: viena konfekte pazūd (speciālā nostrādā, ledus plaisā, slēdzene atveras).
   - Rentgens: visa rinda pazūd.
   - Roka: samaini jebkuras divas blakus (arī bez sakritības).
8. Sākumā 3 no katra; +1 nejaušs par 3 zvaigznēm vai dienas mīklu; ne vairāk par 9 no veida.

### States and Transitions
| Stāvoklis | Ieeja | Izeja |
|---|---|---|
| Kas spēlē? | spēles atvēršana, spēlētāja poga, starta kartītes čips | izvēle → starta kartīte |
| Starta kartīte | jauns līmenis | Sākt / karte / dienas mīkla |
| Spēle | Sākt | gājieni beigušies, līmenis izdevies |
| Palīgu josla | dzeltenā poga | ✕, palīgi beigušies |
| Palīgs gatavs | palīga poga joslā | pieskāriens laukumam (izlietots) vai otrs klikšķis uz pogas |
| Karte / Rekordi | līmeņa pille, rozā poga | aizvērt, līmeņa izvēle |

### Interactions with Other Systems
- Grafiks: `__minkaGetDutyRosterForDate()` (role `rg`), `__minkaGetAllWorkers()` (calendar.js).
- Saziņa: `MinkaAnimals()`, `MinkaMyAnimal()` (mood-feedback.js).
- Dienas tabula `/api/candy`: rinda tagad ir ierīce + vārds, tāpēc vairāki spēlētāji uz viena datora ir dažādas rindas.

## Formulas
| Mainīgais | Tips | Diapazons | Avots | Apraksts |
|---|---|---|---|---|
| level | int | 1–100 (serveris pieņem ≤ 1000) | spēle | augstākais sasniegtais |
| add | int | 0–200 000 | spēle | viena līmeņa punkti |
| points | int | ≥ 0 | serveris | Σ add |

Kārtība tabulā: level ↓, tad points ↓. Piemērs: 27. līm. 81 234 p. ir virs 27. līm. 70 500 p., abi virs 25. līm.

## Edge Cases
- Ja serveris neatbild vai nav izvietots: tabula un karte rāda šī datora ierakstus (`minkaCandyBoardV1`).
- Ja grafiks nav ielādēts: sarakstā tikai anonīmie.
- Ja palīgs pieskaras caurumam vai pupiņai: atteikuma skaņa, palīgs netiek tērēts.
- Ja ar roku samaina bez sakritības: konfektes paliek samainītas, gājiens netiek tērēts.
- Ja spēlētājs tiek mainīts līmeņa vidū: līmenis sākas no jauna jaunajam spēlētājam.
- Vecais ierīces līmenis (`minkaCandyLevelsV1` bez vārda) netiek piešķirts nevienam vārdam.

## Dependencies
Grafiks (stingra, ar atkāpi uz anonīmajiem), Saziņas dzīvnieki (mīksta), minka-api D1 (mīksta).

## Tuning Knobs
- `MAX_LV` (100): mazāks = ātrāk "viss iziets"; lielāks = karte garāka.
- Palīgu sākums 3 / griesti 9 / balva par 3 zvaigznēm: vairāk = sienas pazūd, mazāk = palīgi nav jūtami.
- `tools/candy-sim.mjs` ar `BOOST=1`: viens rentgens 19. līmeni 5 → 60 %, 13. 25 → 45 %, 20. 30 → 45 %; pārējie gandrīz nemainās.

## Visual/Audio Requirements
Lietotāja makets (2026-12-03): krēmīgs zieds tirkīza malā, rozā līmeņa kartīte ar glazūru, krēmīgs punktu panelis ar konfekšu svītru, dzeltena konfektes poga ar sarkanu nozīmīti, rozā rekordu poga, tirkīza apaļš spēlētājs; laukums tumši avenu (nekad violets) konfekšu nūjas rāmī ar glazūru un banti zem zvaigznes. Tikai statiski aizpildījumi un cietas iekšējās malas: bez blur, glow un kustības.

## Game Feel
Palīgs izsauc to pašu `clearCells` kā spēle (tie paši efekti, skaņas un kaskādes).

## UI Requirements
Spēles loga izmērs nemainās: palīgu josla aizvieto HUD rindu, kamēr atvērta; dialogi ir pār spēli, sarakstiem sava ritināšana. Zemā kastē (≤ 330 px) dialogi saspiežas.

## Acceptance Criteria
- Ja ir dežūra, kad atver spēli, tad "Kas spēlē?" pirmie ir dežūras radiogrāferi.
- Ja izvēlas spēlētāju A un iziet 1. līmeni, tad A rekordos ir 2. līmenis un 1. līmeņa punkti; B to neredz kā savu.
- Ja izmanto āmuru, tad gājienu skaits nemainās un āmuru ir par vienu mazāk.
- Ja tīkls nav, tad rekordi rāda šī datora ierakstus bez kļūdas.
- `cloudflare/minka-api/test/candy.test.mjs`: līmenis paliek augstākais, punkti summējas, kārtība pēc līmeņa, sliktas vērtības atteiktas.

## Open Questions
- Lietotāja logo fails vēl nav repo (`kalendars/assets/butnes/candy-logo.webp`); līdz tam virsrakstā "Konfektes".
- Palīgi ir katrā datorā atsevišķi (nav serverī).
