# Konfektes 2.0: veiktspēja (fiksēta kvalitāte Q2, tas pats laukums, 25 gājieni, 3 mērījumi, mediāna)

Pirms mērījuma: `node tools/js-scope-check.mjs kalendars/js/page/mood-gallery-pc.js` un `PORT=8027 node tools/candy-fx-check.mjs` (21 efekts x Q0/1/2 x vecā/2.0 + padoms no kešotā laukuma, 0 kļūdu).

## Q2 fiksēts, pārmaiņus vienā piegājienā (`--ab`): vecā -> 2.0
Abi varianti mērīti pamīšus (vecā, 2.0, 2.0, vecā, ...), lai stundu nobīde un citi procesi neietekmē tikai vienu pusi.
Vecās puses spēles izmaksas starp piegājieniem svārstās (x1 main-thread 4.1 s agrāk, 5.5 s šeit), tāpēc droši var teikt tikai:
2.0 nav dārgāka, un spēlē style/layout ir mazāk (sprādzieni kanvā, nevis DOM diski).

| metric | x1 | x4 | x6 |
|---|---:|---:|---:|
| play frame p50 ms | 16.7 -> 16.7 (+0%) | 16.7 -> 16.7 (+0%) | 16.7 -> 16.7 (+0%) |
| play frame p95 ms | 16.7 -> 16.7 (+0%) | 16.7 -> 16.8 (+1%) | 16.8 -> 16.8 (+0%) |
| play frame p99 ms | 16.8 -> 16.8 (+0%) | 16.8 -> 16.8 (+0%) | 16.8 -> 16.8 (+0%) |
| play frames >33 ms | 0 -> 0 (n/a) | 0 -> 0 (n/a) | 2 -> 0 (-100%) |
| play frames >50 ms | 0 -> 0 (n/a) | 0 -> 0 (n/a) | 0 -> 0 (n/a) |
| play frames (count) | 2220 -> 2215 (0%) | 2202 -> 2200 (0%) | 2212 -> 2213 (+0%) |
| play main-thread task ms | 5513 -> 3995 (-28%) | 5955.5 -> 3684.9 (-38%) | 8427.1 -> 5099 (-39%) |
| play script ms | 731.1 -> 681.9 (-7%) | 853.4 -> 663 (-22%) | 1179.1 -> 914.5 (-22%) |
| play layout ms | 216.4 -> 140.1 (-35%) | 258.5 -> 162.2 (-37%) | 403.3 -> 243.1 (-40%) |
| play style ms | 783.3 -> 407.9 (-48%) | 825.1 -> 377.9 (-54%) | 1142.1 -> 497 (-56%) |
| play GPU main thread ms | 4528.6 -> 4008 (-11%) | 1536 -> 1211 (-21%) | 1938.1 -> 1245.6 (-36%) |
| play Viz compositor ms | 1497.1 -> 1167 (-22%) | 426.9 -> 286.8 (-33%) | 425 -> 269.1 (-37%) |
| play GPU process CPU ms | 8527 -> 7185 (-16%) | 2927 -> 2162 (-26%) | 2924 -> 2106 (-28%) |
| play renderer CPU ms | 9112 -> 6741 (-26%) | 31269 -> 30194 (-3%) | 34463 -> 33339 (-3%) |
| play wall s | 37 -> 37 (+0%) | 36.7 -> 36.7 (+0%) | 37.1 -> 37 (0%) |
| idle main-thread task ms | 500.8 -> 498.4 (0%) | 467.8 -> 489 (+5%) | 653.8 -> 658.6 (+1%) |
| idle GPU main thread ms | 766.8 -> 783.2 (+2%) | 150.3 -> 173.5 (+15%) | 150.8 -> 161.5 (+7%) |
| idle Viz compositor ms | 411.8 -> 414.7 (+1%) | 66.8 -> 73.7 (+10%) | 62 -> 70.2 (+13%) |
| idle GPU process CPU ms | 1735 -> 1776 (+2%) | 357 -> 393 (+10%) | 344 -> 380 (+10%) |
| JS heap after GC, start MB | 15.16 -> 15.16 (+0%) | 15.14 -> 15.15 (+0%) | 15.15 -> 14.95 (-1%) |
| JS heap after GC, end MB | 16.05 -> 16 (0%) | 16.03 -> 15.99 (0%) | 16.05 -> 15.83 (-1%) |
| performance.memory used MB | 22.94 -> 22.75 (-1%) | 22.92 -> 22.75 (-1%) | 22.94 -> 22.59 (-2%) |
| measureUserAgentSpecificMemory MB | - -> - | - -> - | - -> - |
| response: input to next frame p50 ms | 16.7 -> 16.3 (-2%) | 16.8 -> 16.8 (+0%) | 17.1 -> 17.2 (+1%) |
| response: input to next frame max ms | 19.6 -> 19.8 (+1%) | 20.9 -> 21.2 (+1%) | 24.1 -> 22.7 (-6%) |
| game quality Q at end (0-2) | 2 -> 2 (+0%) | 2 -> 2 (+0%) | 2 -> 2 (+0%) |
| game quality Q lowest (0-2) | 2 -> 2 (+0%) | 2 -> 2 (+0%) | 2 -> 2 (+0%) |
| moves made below Q 2 | 0 -> 0 (n/a) | 0 -> 0 (n/a) | 0 -> 0 (n/a) |

## Dīkstāve absolūtos skaitļos (CPU ms 10 s laikā, x1, 3 mērījumi)
Galvenes ielādes mirdzums izslēgts (`NOSHIMMER=1`); testa vidē lapa pati turpina zīmēt arī bez spēles.

| stāvoklis | GPU process | renderer | browser |
|---|---:|---:|---:|
| spēle aizvērta | 1290 / 1066 / 1263 | 759 / 673 / 733 | 336 / 332 / 337 |
| vecā, dīkstāvē | 1724 / 1814 / 1506 | 1210 / 1252 / 1030 | 525 / 440 / 429 |
| 2.0, dīkstāvē | 1746 / 1779 / 1564 | 1234 / 1221 / 1129 | 439 / 455 / 438 |

Spēles pašas daļa dīkstāvē ~0.45-0.5 s GPU un ~0.45 s renderer uz 10 s abām versijām vienādi (atšķirība mērījumu troksnī).
drawImage izsaukumi 10 s dīkstāvē: 15478 (pirms kešotā laukuma) -> 792. Laukums netiek pārzīmēts, kamēr nekas nemainās;
padoma kadrs atjauno tikai divu konfekšu apgabalu no kešotā laukuma; aizvērta spēle: 0 taimeru, 0 rAF, AudioContext slēgts.

## Automātiskā kvalitāte, CPU x6: vecā -> 2.0
| metric | x6 |
|---|---:|
| play frame p50 ms | 16.7 -> 16.7 (+0%) |
| play frame p95 ms | 16.7 -> 16.7 (+0%) |
| play frame p99 ms | 16.8 -> 16.8 (+0%) |
| play frames >33 ms | 0 -> 0 (n/a) |
| play frames >50 ms | 0 -> 0 (n/a) |
| play frames (count) | 2214 -> 2212 (0%) |
| play main-thread task ms | 5478.8 -> 5161 (-6%) |
| play script ms | 970.9 -> 926.4 (-5%) |
| play layout ms | 248.1 -> 225.3 (-9%) |
| play style ms | 559.6 -> 515.4 (-8%) |
| play GPU main thread ms | 1250.6 -> 1183.2 (-5%) |
| play Viz compositor ms | 289.2 -> 276.5 (-4%) |
| play GPU process CPU ms | 2194 -> 2097 (-4%) |
| play renderer CPU ms | 33484 -> 33330 (0%) |
| play wall s | 37 -> 37.2 (+1%) |
| idle main-thread task ms | 648 -> 679.7 (+5%) |
| idle GPU main thread ms | 155.8 -> 149.8 (-4%) |
| idle Viz compositor ms | 63 -> 60.4 (-4%) |
| idle GPU process CPU ms | 346 -> 334 (-3%) |
| JS heap after GC, start MB | 15.14 -> 15.14 (+0%) |
| JS heap after GC, end MB | 15.95 -> 15.96 (+0%) |
| performance.memory used MB | 22.71 -> 22.71 (+0%) |
| measureUserAgentSpecificMemory MB | - -> - |
| response: input to next frame p50 ms | 17.3 -> 17.7 (+2%) |
| response: input to next frame max ms | 22.7 -> 23.5 (+4%) |
| game quality Q at end (0-2) | 2 -> 2 (+0%) |
| game quality Q lowest (0-2) | 1 -> 1 (+0%) |
| moves made below Q 2 | 1 -> 1 (+0%) |
