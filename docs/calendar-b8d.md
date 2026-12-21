# RG B8D lokālā pārbaude

## Kurā versijā ir labojumi

D ir darba zars `rg-engine-b8d`. C ir nemainīts atskaites punkts `0d5a7ba1` zarā `rg-calendar-module`. B rezerves būvi ar kalendāra iframe var reproducēt no tā paša C atskaites punkta, lietojot tikai `node scripts/build-pages.mjs` un saglabājot visu `dist` kopā ar tā servisa darbinieku. Izlaidumus nedrīkst sajaukt vienā direktorijā. Radio, spēļu un citu neatkarīgo dokumentu atvēršanas veids saglabāts. Automātiskās publicēšanas iestatījumi nav mainīti.

D būvi veido no projekta saknes. Jāizmanto projekts ar testa atkarībām un Chrome. Izvade ir `module-dist`. Parametrs `FAST=1` paredzēts tikai atkārtotai moduļa būvei virs jau pilnas tās pašas bāzes. Profilēšanas kartes glabā ārpus publiskās mapes.

```sh
npm ci --prefix scripts/pack
npm ci --prefix tests/e2e
node scripts/build-pages.mjs
mkdir -p ../evidence
COST_MAP=../evidence/costD node scripts/calendar/build.mjs
node tests/e2e/calendar-preview.mjs
```

[Atvērt priekšskatījumu](http://127.0.0.1:8096/). Tas izmanto sintētiskus datus. Servisa darbinieka pārbaudēm ir atsevišķs lokālais serveris, kas darbojas tikai testa laikā.

## Kāpēc pazuda rīkjoslas mala

HTML un CSS pārveidotāji izveidoja absolūtus ceļus arī SVG iekšējām atsaucēm. Piemēram, `href='%23p'` kļuva par `href='/kalendars/%23p'`, bet gradienta `url(%23g)` norādīja uz CSS mapi. SVG vairs nevarēja atrast pats savu formu. Tāpēc zem pogām bija redzams taisnstūrveida slānis. Šī kļūda bija arī vairākās noformējumu dekorācijās. Tagad kodētās fragmentu atsauces paliek neskartas. Būve un pārlūka tests pārbauda, vai šādi ceļi nav parādījušies atkārtoti.

Zaļie stūri bija atsevišķs konflikts ar iebūvētās PC98 darbvirsmas fonu. Caurspīdīgs ir tikai Konfekšu iegultais konteiners. Komentāru skaitītājs tiek sinhronizēts arī pēc vēlas datu saņemšanas caur esošo novērotāju. Tests pārbauda faktisko SVG dekodēšanu, centra pikseli, fona krāsu un skaitītāja pāreju no 131 uz 0.

## Kas mainās palaižot

- Kalendāra apvalka izmēru nolasa pirms stilu un satura ievietošanas. Viena montēšanas solījuma atkārtota izmantošana nepieļauj dubultu inicializāciju. Divās robežās pārlūkam atdod vadību ar `scheduler.yield()` vai īsu taimera uzdevumu.
- Atkārtotā startā kešotais grafiks varēja veidot visu izkārtojumu vienā uzdevumā ar inicializāciju. Viena uzdevuma pauze ļauj jau rindā esošai API atbildei pabeigt darbu. Ja dati kavējas, lokālais grafiks joprojām ir pieejams. Autorizācijas pārbaude paliek pēc gaidīšanas.
- Pirms pirmās parādīšanas kolonnu izkārtojums izmanto esošo kadra pieprasījumu. Platuma novērotājs izmanto pārlūka piegādāto izmēru. Aizvērta radio krāsas pārbaude vairs nepieprasa stilu aprēķinu. RG Music pārbaude saglabāta.
- Aizvērtam nakts panelim integrētajā kalendārā saglabā modeli, skaitītāju un gaidāmās izmaiņas. DOM un telpu attēlu sagatavošanu izraisa `nsWarm` vai atvēršana. Pirmais pieskāriens bez iepriekšējas norādes var prasīt vairāk darba. Pārbaudītas abas atvēršanas un mobilā atgriešanās.
- Piecas periodiskas noformējuma pārbaudes dala trīs intervālus. Slēptā cilnē tos aptur. Laika, datu atjaunošanas un audio funkcijas netiek globāli iesaldētas. Vizuālās kustības kopīgais pulkstenis ir `js/mk-motion.js`, funkcija `syncTickTimer`. Bez aktīviem ātrajiem efektiem redzamā cilnē tas izsauc `runTicks` 7,5 reizes sekundē.
- Radio bezsaistes sagatavošana pārbauda versētos URL Cache Storage. Atkārtoti neielādē saglabātos failus. Sākumskats izmanto radio vadības stilus, dažus kopīgos JS, spēļu ikonas un spēlētāju kopsavilkumus. Stacijas audio un pašu spēļu līmeņi šajā testā nav atvērti.
- `RGEngine.morph` apzināti glabā iepriekšējo struktūru `region.__rgShadow`. Tās sakne ir DocumentFragment. Tās dzēšana pēc katra kadra liegtu saglabāt jau izveidoto kartīšu identitāti. Ar atvienota mezgla konstatēšanu vien nepietiek, lai noteiktu noplūdi.

## Atkārtojamie mērījumi

C moduļa karti sagatavo atsevišķā C avotu kopijā ar tādu pašu diagnostikas instrumentāciju. Pievieno tikai `compile` funkcijas `COST_MAP` zaru no D būvētāja. Pārbauda `calendar.mjs` baitu identitāti ar neinstrumentēto C. C būves direktorija turpmāk apzīmēta ar `../originalC`. Lokālajam audio paraugam `CLIP` norāda MP3 failu. Testi nesūta klausīšanās statistiku.

```sh
for rate in 1 4; do
  PAIR=1 RATE=$rate RUNS=20 node tests/e2e/calendar-abc.mjs > ../evidence/cd$rate.jsonl
  node tests/e2e/calendar-report.mjs ../evidence/cd$rate.jsonl > ../evidence/cd$rate.md
done
PAIR=1 CYCLES=60 node tests/e2e/calendar-retention.mjs > ../evidence/Dretention.log
for id in C D; do
  if [ "$id" = C ]; then export SITE=../originalC; else export SITE=module-dist; fi
  TAG=../evidence/mem$id node tests/e2e/calendar-memory.mjs
  TAG=../evidence/cost$id node tests/e2e/calendar-cost.mjs
  CLIP="$CLIP" IDLE=65 RADIO_SECONDS=18 node tests/e2e/calendar-idle.mjs > ../evidence/idle$id.log
done
node tests/e2e/calendar-analysis.mjs ../evidence > ../evidence/analize.md
```

Lai atsevišķi pārbaudītu OS minimizēšanu, palaiž `RG_TEST_MINIMIZE=1 SITE=module-dist IDLE=15 node tests/e2e/calendar-idle.mjs`. Šajā režīmā tests izmanto atsevišķu redzamu Chrome un pieprasa, lai pārlūks pats ziņotu par paslēptu dokumentu. Parastajos testos šis režīms ir izslēgts. Datu logi satur atšķirīgas mērījumu izmaksas. Sprinta testu 900 ms fona logs pēc datumu maiņas ir īpaši jutīgs pret vienreizēju darbu. Ilgstošu fona noslodzi vērtē pēc atsevišķās dīkstāves sērijas.

## Regresiju testi

```sh
unset SITE
TAG=../evidence/candy node tests/e2e/calendar-candy.mjs
TAG=../evidence/play node tests/e2e/calendar-worlds.mjs
TAG=../evidence/check node tests/e2e/calendar-integration.mjs
TAG=../evidence/views node tests/e2e/calendar-views.mjs
TAG=../evidence/panels node tests/e2e/calendar-panels.mjs
node tests/e2e/calendar-sides.mjs
node tests/e2e/calendar-skins.mjs
node tests/e2e/calendar-lifecycle.mjs
node tests/e2e/calendar-hover.mjs > ../evidence/hoverD.log
```

Pārbaude ar minimizētu logu izmanto izolētu pagaidu profilu un vietējo Chrome. Pēc noklusējuma tā meklē macOS instalāciju, citur jāiestata `CHROME_BIN`. Mērījumu salīdzināšanai abām versijām lieto `RG_TEST_MINIMIZE=1 IDLE=18 RADIO_SECONDS=8` un to pašu `CLIP`, izvada failus `nativeC.log` un `nativeD.log` saglabā līdzās pārējiem datiem. Pēc tam atkārtoti palaiž `calendar-analysis.mjs`.
