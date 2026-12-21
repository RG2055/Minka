# RG Engine B8 un B10 mērījumi

A ir 569fc0c3 ar platā ekrāna labojumiem. B ir d1739fb9 laboratorijas ES modulis. F ir 88d1f1f0 ar saglabātu kalendāra iframe. Mīnusa zīme nozīmē samazinājumu.


## 1× CPU režīms

| Metrika | A | B | F | B pret A | F pret A |
|---|---:|---:|---:|---:|---:|
| cold līdz kartītēm, ms | 444 | 421 | 367 | -5.18% | -17.34% |
| cold TaskDuration, ms | 665.72 | 635.42 | 442.05 | -4.55% | -33.6% |
| cold layout | 59.5 | 64 | 62 | 7.56% | 4.2% |
| cold stila pārrēķini | 304.5 | 317.5 | 321 | 4.27% | 5.42% |
| cold garie uzdevumi | 0 | 0.5 | 0 | — | — |
| cold lokālās atbildes | 222 | 208 | 223 | -6.31% | 0.45% |
| cold JS KiB | 2100.34 | 2096.6 | 2104.6 | -0.18% | 0.2% |
| cold CSS KiB | 2152.28 | 2152.28 | 2152.28 | 0% | 0% |
| cold CLS | 0 | 0 | 0 | — | — |
| warm līdz kartītēm, ms | 218.5 | 223.5 | 150 | 2.29% | -31.35% |
| warm TaskDuration, ms | 639.13 | 529.43 | 388.81 | -17.16% | -39.17% |
| warm layout | 73.5 | 58 | 79 | -21.09% | 7.48% |
| warm stila pārrēķini | 418 | 324.5 | 335 | -22.37% | -19.86% |
| warm garie uzdevumi | 1.5 | 1 | 0 | -33.33% | -100% |
| warm lokālās atbildes | 224.5 | 206 | 227 | -8.24% | 1.11% |
| warm JS KiB | 0 | 0 | 0 | — | — |
| warm CSS KiB | 0 | 0 | 0 | — | — |
| warm CLS | 0 | 0 | 0 | — | — |
| idle galvenais pavediens, ms | 376.43 | 389.48 | 371.76 | 3.47% | -1.24% |
| hover galvenais pavediens, ms | 224.02 | 240.81 | 211.19 | 7.5% | -5.73% |
| dates galvenais pavediens, ms | 4941.81 | 3114.91 | 2695.79 | -36.97% | -45.45% |
| dates ms | 7538 | 5566 | 5170 | -26.16% | -31.41% |
| dates styles | 3756 | 4205 | 3500 | 11.95% | -6.82% |
| dates layouts | 666 | 1041 | 641 | 56.31% | -3.75% |
| search galvenais pavediens, ms | 1521.56 | 1033.23 | 1487.51 | -32.09% | -2.24% |
| search ms | 12755 | 12637 | 12717 | -0.93% | -0.3% |
| search styles | 1239 | 718 | 1250 | -42.05% | 0.89% |
| search layouts | 51 | 51 | 51 | 0% | 0% |
| candy galvenais pavediens, ms | 4084.31 | 5923.99 | 6943.04 | 45.04% | 69.99% |
| candy ms | 10964 | 13080 | 14090 | 19.3% | 28.51% |
| candy styles | 4859 | 3505 | 4560 | -27.87% | -6.15% |
| candy layouts | 647 | 712 | 736 | 10.05% | 13.76% |
| radio galvenais pavediens, ms | 614.19 | 641.86 | 603.78 | 4.51% | -1.69% |
| hidden galvenais pavediens, ms | 93.22 | 120.92 | 129.05 | 29.72% | 38.45% |
| init rss MiB | 831.94 | 1017.77 | 944.61 | 22.34% | 13.54% |
| init heap MiB | 8.2 | 7.49 | 8.07 | -8.74% | -1.66% |
| init nodes | 8432 | 8417 | 8434 | -0.18% | 0.02% |
| init listeners | 1006 | 990 | 1012 | -1.59% | 0.6% |
| pregame rss MiB | 977.2 | 1038.45 | 1121.72 | 6.27% | 14.79% |
| pregame heap MiB | 14.22 | 12.76 | 14.03 | -10.27% | -1.34% |
| pregame nodes | 8870 | 8819 | 8851 | -0.57% | -0.21% |
| pregame listeners | 1072 | 1030 | 1078 | -3.92% | 0.56% |
| postgame rss MiB | 1149.92 | 1150.27 | 1045.97 | 0.03% | -9.04% |
| postgame heap MiB | 16.42 | 14.77 | 16.25 | -10.08% | -1.04% |
| postgame nodes | 23057 | 23011 | 23056 | -0.2% | 0% |
| postgame listeners | 2174 | 2132 | 2180 | -1.93% | 0.28% |
| Trace Paint | 4056 | 4424 | 3704 | 9.07% | -8.68% |
| Trace Layout | 1200 | 1398 | 1137 | 16.5% | -5.25% |
| Trace UpdateLayoutTree | 2038 | 1782 | 1793 | -12.56% | -12.02% |
| Trace forced | 270 | 577 | 267 | 113.7% | -1.11% |
| Event Timing p98, ms | 96 | 48 | 40 | -50% | -58.33% |

## 4× CPU režīms

| Metrika | A | B | F | B pret A | F pret A |
|---|---:|---:|---:|---:|---:|
| cold līdz kartītēm, ms | 1745 | 1334 | 1231 | -23.55% | -29.46% |
| cold TaskDuration, ms | 2295.8 | 1914.97 | 1694.33 | -16.59% | -26.2% |
| cold layout | 49 | 49 | 53.5 | 0% | 9.18% |
| cold stila pārrēķini | 205.5 | 176 | 215.5 | -14.36% | 4.87% |
| cold garie uzdevumi | 5 | 10 | 4 | 100% | -20% |
| cold lokālās atbildes | 216.5 | 203 | 218.5 | -6.24% | 0.92% |
| cold JS KiB | 2054.36 | 2067.96 | 2075.96 | 0.66% | 1.05% |
| cold CSS KiB | 1898.89 | 1898.89 | 1898.89 | 0% | 0% |
| cold CLS | 0 | 0 | 0 | — | — |
| warm līdz kartītēm, ms | 734 | 1217.5 | 463 | 65.87% | -36.92% |
| warm TaskDuration, ms | 1336.64 | 1726.03 | 1034.41 | 29.13% | -22.61% |
| warm layout | 30 | 50.5 | 45.5 | 68.33% | 51.67% |
| warm stila pārrēķini | 173 | 286 | 205.5 | 65.32% | 18.79% |
| warm garie uzdevumi | 3 | 7 | 4.5 | 133.33% | 50% |
| warm lokālās atbildes | 215 | 202 | 217.5 | -6.05% | 1.16% |
| warm JS KiB | 0 | 28.64 | 0 | — | — |
| warm CSS KiB | 0 | 0 | 0 | — | — |
| warm CLS | 0 | 0 | 0 | — | — |
| idle galvenais pavediens, ms | 614.38 | 1556.12 | 1182.2 | 153.28% | 92.42% |
| hover galvenais pavediens, ms | 401.39 | 313.17 | 226.58 | -21.98% | -43.55% |
| dates galvenais pavediens, ms | 16316.47 | 13735.09 | 12466.48 | -15.82% | -23.6% |
| dates ms | 18202 | 15029 | 14347 | -17.43% | -21.18% |
| dates styles | 4094 | 4317 | 3733 | 5.45% | -8.82% |
| dates layouts | 576 | 997 | 538 | 73.09% | -6.6% |
| search galvenais pavediens, ms | 1872.76 | 1824.1 | 2164.82 | -2.6% | 15.6% |
| search ms | 12827 | 12832 | 12870 | 0.04% | 0.34% |
| search styles | 1266 | 707 | 1259 | -44.15% | -0.55% |
| search layouts | 51 | 51 | 51 | 0% | 0% |
| candy galvenais pavediens, ms | 12905.28 | 16481.9 | 12831.65 | 27.71% | -0.57% |
| candy ms | 17112 | 19562 | 17286 | 14.32% | 1.02% |
| candy styles | 4485 | 3467 | 4552 | -22.7% | 1.49% |
| candy layouts | 723 | 774 | 736 | 7.05% | 1.8% |
| radio galvenais pavediens, ms | 1962.5 | 1941.42 | 1596.34 | -1.07% | -18.66% |
| hidden galvenais pavediens, ms | 195.38 | 40.97 | 127.16 | -79.03% | -34.92% |
| init rss MiB | 800.22 | 986.31 | 828.78 | 23.26% | 3.57% |
| init heap MiB | 8.25 | 7.68 | 8.36 | -6.91% | 1.3% |
| init nodes | 7664 | 7656 | 7676 | -0.1% | 0.16% |
| init listeners | 879 | 860 | 882 | -2.16% | 0.34% |
| pregame rss MiB | 895.7 | 1353.53 | 919.72 | 51.11% | 2.68% |
| pregame heap MiB | 13.66 | 12.68 | 14.05 | -7.21% | 2.88% |
| pregame nodes | 8845 | 8812 | 8847 | -0.37% | 0.02% |
| pregame listeners | 1071 | 1030 | 1078 | -3.83% | 0.65% |
| postgame rss MiB | 1079.86 | 1173.84 | 1026.42 | 8.7% | -4.95% |
| postgame heap MiB | 15.85 | 14.6 | 16.22 | -7.88% | 2.37% |
| postgame nodes | 23049 | 23003 | 23051 | -0.2% | 0.01% |
| postgame listeners | 2173 | 2132 | 2180 | -1.89% | 0.32% |
| Trace Paint | 4478 | 5232 | 4402 | 16.84% | -1.7% |
| Trace Layout | 1062 | 1314 | 1010 | 23.73% | -4.9% |
| Trace UpdateLayoutTree | 2535 | 1888 | 2200 | -25.52% | -13.21% |
| Trace forced | 243 | 504 | 229 | 107.41% | -5.76% |
| Event Timing p98, ms | 192 | 144 | 176 | -25% | -8.33% |

## Kontrole ar mainītu secību

Pieci atsevišķi Chrome starti katram variantam pamīšus AF un FA. Katrā reizē 16 datumi un 6 spēles izvēlnes cikli bez trace un DOM atsauču saglabāšanas. Mediānas.

| Metrika | A | F | Izmaiņa |
|---|---:|---:|---:|
| cold | 376 | 354 | -5.85% |
| warm | 146 | 180 | 23.29% |
| coldCPU | 473.54 | 452.87 | -4.37% |
| dates.ms | 1227 | 1245 | 1.47% |
| dates.cpu | 705.33 | 682.12 | -3.29% |
| candy.ms | 2732 | 2679 | -1.94% |
| candy.cpu | 1211.37 | 1167.13 | -3.65% |
| nodes | 11723 | 8919 | -23.92% |
| listeners | 1305 | 1095 | -16.09% |

## Aizvērtas spēles un dīkstāve

Atsevišķs kontroltests bez Playwright elementu atsaucēm. Pēc 30 izvēlnēm un piespiedu GC.

| Metrika | A | B | F | B pret A | F pret A |
|---|---:|---:|---:|---:|---:|
| 0 nodes | 8420 | 8419 | 8422 | -0.01% | 0.02% |
| 0 listeners | 1012 | 996 | 1018 | -1.58% | 0.59% |
| 0 heap | 8.11 | 7.51 | 8.15 | -7.33% | 0.54% |
| 30 nodes | 15644 | 14721 | 8821 | -5.9% | -43.61% |
| 30 listeners | 1589 | 1488 | 1055 | -6.36% | -33.61% |
| 30 heap | 10.38 | 9.37 | 9.95 | -9.67% | -4.11% |
| idle10 nodes | 8781 | 8767 | 8783 | -0.16% | 0.02% |
| idle10 listeners | 1049 | 1020 | 1055 | -2.76% | 0.57% |
| idle10 heap | 9.9 | 8.95 | 9.97 | -9.58% | 0.69% |
| idle80 nodes | 8781 | 8767 | 8783 | -0.16% | 0.02% |
| idle80 listeners | 1049 | 1020 | 1055 | -2.76% | 0.57% |
| idle80 heap | 9.99 | 9.04 | 10.01 | -9.48% | 0.2% |

F pēdējais paraugs idle180 s, 8783 mezgli, 1055 klausītāji un 10.12 MiB JS heap.

## Radio laboratorija

Trīs sekunžu paraugi vienam 48 kHz kontekstam. CPU ir visu izolētā pārlūka procesu laiku summas starpība, kas var mainīties, ja procesi beidz darbu. Vienlaikus darbojās citi testi.

| Avots | Būve | Fāze | Audio virzība s | FFT lasījumi | waiting | Galvenais ms | CPU ms | renderCapacity | Callback vidēji ms |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| SWH.mp3 | A | visible | 3 | 78 | 0 | 322.5 | 695.7 | 0.0043 | 5.35 |
| SWH.mp3 | A | hidden | 3 | 0 | 0 | 8.41 | 181.21 | 0.0083 | 5.33 |
| SWH.mp3 | A | resume | 3 | 80 | 0 | 160.92 | 735.97 | 0.0037 | 5.33 |
| SWH.mp3 | F | visible | 3 | 78 | 0 | 280.43 | 643.47 | 0.0049 | 5.35 |
| SWH.mp3 | F | hidden | 3 | 0 | 0 | 10.42 | 215.56 | 0.0076 | 5.33 |
| SWH.mp3 | F | resume | 3 | 81 | 0 | 143.79 | 769.25 | 0.0100 | 5.33 |
| Record.aac | A | visible | 3.01 | 80 | 0 | 403.54 | 1130.8 | 0.0184 | 5.35 |
| Record.aac | A | hidden | 3 | 0 | 0 | 21.1 | 490.8 | 0.0051 | 5.33 |
| Record.aac | A | resume | 3 | 82 | 0 | 209.81 | 1030.76 | 0.0116 | 5.33 |
| Record.aac | F | visible | 3.01 | 78 | 0 | 388.12 | 1005.58 | 0.0103 | 5.35 |
| Record.aac | F | hidden | 3 | 0 | 0 | 22.73 | 455.12 | 0.0184 | 5.33 |
| Record.aac | F | resume | 3 | 79 | 0 | 206.95 | 1034.62 | 0.0118 | 5.33 |

## Kā lasīt skaitļus

Lokāls Chrome 159.0.8154.108, 1440 × 900, viena un tā pati 56 personu decembra testa datu kopa ar četriem skinu veidiem un pirmsaprēķinātu nogurumu. Pulkstenis fiksēts. Katram A, B un F katrā CPU režīmā 10 jauni pārlūka konteksti un 10 atkārtotas navigācijas. Kopā 120 starti. Atsevišķa piecu pāru pārbaude mainīja palaišanas secību. Izolēts lokāls serveris, bez aktīva SW starta sērijā. Izmantots 4× CDP palēninājums, kas neatveido konkrētu procesoru.

- Laiks līdz vismaz četrām kartītēm ir gatavības tuvinājums. Tā nav pilna interaktivitāte. CPU kolonnās CDP TaskDuration ir galvenā pavediena aizņemtība. Startam ieskaitītas vēl 600 ms pēc kartītēm. Lokālās atbildes ietver keša trāpījumus. Pārraides apjoms ir līdz šim brīdim saņemtie encodedDataLength baiti, bez CDN saspiešanas.
- Katrā režīmā viena secība ar 5 s dīkstāvi, 60 peles pārbīdēm, 100 datumu klikšķiem, 50 meklētāja un 30 spēles izvēlnes cikliem, 12 datumu maiņām kopā ar MP3 un 5 s fonā. Hidden stāvoklis headless vidē imitēts ar dokumenta īpašībām un notikumu. Browser tab patiesībā palika visible.
- Datumu trace kolonna forced skaita Layout ar izsaukumu steku, ne visas iespējamās piespiedu pārrēķināšanas. Paint ir notikumu skaits. CompositeLayers šajā trasē netika saņemts. Event Timing izmanto maksimālo ilgumu katram reģistrētajam interactionId ar 16 ms slieksni. Šis nav lauka INP.
- RSS ir pārlūka procesu summa no ps, kur kopīgas lapas var skaitīties vairākreiz. CDP heap pēc GC ir citas kategorijas rādītājs. GPU atmiņa netika iegūta. Pirmajā testā waitForSelector turēja spēles DOM caur DevTools console. Postgame rindas saglabātas caurskatāmībai. Secinājumiem izmantota atsevišķā engine-soak sērija, kas saņem tikai Būla vērtību.
- Atsevišķa sērija mēra izvēlnes taimeru īslaicīgu ietekmi. Pēc 10 sekundēm A un F atšķirība gandrīz izzūd. Nav konstatēts pastāvīgs 44% RAM ietaupījums. Izolētajos mērījumos darbojušies arī citi lokāli procesi. RSS pieaugums un sliktāka dīkstāve 4× nav uzskatāmi par uzlabojumu.

## Secinājumi

Pirmajā sērijā gala būvei bija ātrāks starts. Kontrolē, mainot secību, aukstā starta mediāna uzlabojās tikai par 5,85%, atkārtotā starta mediāna bija par 34 ms sliktāka. Arī 30 izvēlnes ciklu aizņemtība 1× bija lielāka, lai gan saīsinātajā kontroltestā tā bija nedaudz mazāka. Vienmērīgs paātrinājums nav pierādīts. Turpināt mērīt uz darba datora, īpaši ar antivīrusu, aukstu disku un instalētu PWA. Netulkot mazāku mezglu skaitu kā izmērītu VRAM vai visa datora RAM samazinājumu.

Pārbaudīti vietējie SWH MP3 un Record AAC fragmenti. Nevienā no trim 3 s logiem netika reģistrēts waiting. Abām būvēm slēptā režīmā FFT lasījumu nebija. Šī ir darbības regresijas pārbaude, ne ilgstošas radio uztveršanas vai skaņas kvalitātes tests. Pārbaudes neko nesūta klausīšanās statistikai.

## Attēli un funkcijas

Pixelmatch ar slieksni 0,1, salīdzinot viena izmēra pārus. 1440 × 900 pie 1× A pret B atšķīrās 189 618 pikseļi, A pret F 0. Pie 4× attiecīgi 189 344 un 33. Atsevišķā pārbaudē A pret F atšķīrās 179 pikseļi pie 1366 × 768, 134 pie 1920 × 1080 un 749 pie 2560 × 1440. Ekrānattēlos ir dzīvas animācijas. B apgriež kreiso kolonnu un maina kartīšu izmērus. F saglabā pazīstamo izvietojumu. Mobilajā pārbaudē 390 × 844 dokuments bija 390 px plats.

- 691 Node pārbaude sekmīga, ieskaitot kalendāra, minka-api, feedback-api un coffee-api testus. Būve 4951 fails, 633 apzīmogotas atsauces. Pārbaudīti kuba flavors un levels. 2703 simulētajās skaldnēs iestrēgumu nebija, zaudējumi ir iespējami.
- Atsevišķi lokāli pārbaudīta testa pieteikšanās, statistika, nakts skats, darbinieka logs, skinu redaktora izveide un aizvēršana, pārejas uz fonu, divu logu atjauninājuma atlikšana ar imitētu atskaņošanas stāvokli un bezsaistes čaula pēc ielādes. Ziņas, laikapstākļi un grafiks bija testa atbildes. Nav pilna reālo lietotāju personalizāciju vai tiešā Cloudflare gala pārbaude.
- 3 un 5 kuba atvēršanas ar attiecīgi izslēgtu un ieslēgtu Blink parametru. Katrā sērijā viens piespiedu konteksta zudums. Īpašnieks izsauca atbrīvošanu divreiz pirms noņemšanas. Abās sērijās beigās 8663 mezgli un 1034 klausītāji. Nav visu līmeņu vizuālās paritātes vai ilgstošas GPU stabilitātes pierādījuma.
