# RG B8 kalendārs vienā dokumentā

## Būves un atgriešanās pie rezerves

Lokālā filiāle `rg-calendar-module` balstās uz `rg-engine-b11` (685c7258). B8 un B10 izmaiņas paliek spēkā. Esošā Pages komanda un automātiska izvietošana ir neskartas. Lietotnes saknē palaiž šīs komandas.

```sh
npm ci --prefix scripts/pack
npm ci --prefix tests/e2e
node scripts/build-pages.mjs
node scripts/calendar/build.mjs
node tests/e2e/calendar-preview.mjs
```

Atvērt [lokālo kalendāru](http://127.0.0.1:8096/) vai [telefona variantu](http://127.0.0.1:8096/mobile.html). Priekšskatījums izmanto 56 testa profilus un vietējas API atbildes. Ārējos savienojumus bloķē CSP. Vietējā demonstrācijā servisa darbinieks ir atslēgts. Kešatmiņu un bezsaistes atvēršanu pārbauda atsevišķs pārlūka tests.

- `module-dist/` ir C. Abas ieejas montē ES moduli `kalendars/calendar.mjs` galvenajā dokumentā. Kalendāra navigācija nerada citu dokumentu. Atsevišķiem spēļu, mūzikas un plānotāja logiem saglabājas sava darbība.
- `dist/` ir B. Atgriešanai izmanto visu šo direktoriju, tajā skaitā tās servisa darbinieku. Izlaidumus tur atsevišķi. Rezerves skata vietējam testam palaiž `SITE=dist PORT=8197 node tests/e2e/calendar-preview.mjs`.
- Nemodificētā rezerves versija ir saglabāta arī Git zarā rg-engine-b11. Gala salīdzinājumā B un C abas ietver divus kopīgus labojumus, kas aprakstīti tālāk.
- A ir sākotnējā būve no 569fc0c3. Vēsturiskā eksperimenta d1739fb9 dati A/B/C rezultātos nav izmantoti.

## Kāpēc pazuda kreisā kolonna

Vecais eksperiments salika abu lapu stilus vienā dokumentā, pārcēla kalendāra saturu uz sekciju un piespieda grafika augstumu 100%. Abu lapu html, body un :root selektori tā mainīja to pašu sakni. Vietējā skata izmēri pazuda, bet saglabājās sekcijas overflow ierobežojums. Izkārtojuma un koordinātu kļūdas kļuva redzamas pie tās malas. Vēsturiskie 189 618 atšķirīgie pikseļi no 1440 × 900 ir ap 14,63% no visa attēla. Šo lielumu nevar sadalīt pa cēloņiem pēc viena ekrānattēla.

1. Kalendāram ir sava ShadowRoot ar html, head un body mezgliem. Ārējie CSS selektori un identifikatori tur nekonfliktē ar iekšējiem. Pārrakstītais :root lieto :where(html) un vienu atribūtu, saglabājot pseidoklases specifiskumu. CSS slāņu secība paliek sākotnējā. Vienīgi @layer neatdala globālos selektorus, un prefikss katram selektoram mainītu specifiskumu. CSS mainīgie, kuri nav definēti pašā kalendārā, joprojām var tikt mantoti no saimnieka.
2. #rgSchedule ir lielumu konteiners. Tā robežas nosaka fiksēto, absolūto un ritināmo elementu atskaites laukumu. CSS garumus pārrēķina no faktiskā izmēra un zoom, precizitāti saglabājot līdz daļpikselim. Tīrus platuma un augstuma nosacījumus pārnes uz konteinera vaicājumiem. Ierīces un lietotāja iestatījumu vaicājumi paliek pārlūkam. ResizeObserver reaģē uz izmaiņām. Nav ieviests pastāvīgs izmēru aptaujas cikls.
3. Lokālās koordinātas un rādītāja pozīcija ņem vērā konteinera nobīdi un mērogu. Dialogiem, kuru izmērs iepriekš bija ierobežots ar iframe, modulis ierobežo fokusu un mijiedarbību kalendāra apgabalā. Rīkjosla paliek pieejama. Atsevišķi pārbaudīta statistika, nakts sadalījums, mēneša skats un iestatījumi.
4. Fontu deklarācijas pieejamas galvenajam dokumentam. Kontroles pārbaudes gaida fonts.ready. Dinamiskie stili saņem vietējos selektorus un adreses arī tad, kad saites rel mainās pēc ievietošanas.
5. RGCalendar.mount atgriež vienu Promise. Modulim ir viena sakne un viens grafika stāvoklis. Atliktie moduļi tiek saglabāti pēc adreses. Kustību, attēlu paletes, rastra efektu un dienasgrāmatas kopīgais kods tiek lietots no pamata dokumenta. Tīkla audio straumes un ar tām saistītā statistika nav mainītas.
6. RGCalendar.selectedDay, layout, openStats, closeStats un lokālā EventTarget komandu saziņa aizstāj piekļuvi kalendāra iframe un logu ziņojumus. Kalendāra gatavību paziņo calendar-mounted. Saziņa ar atsevišķu spēles logu un servisa darbinieku saglabā savu transportu.

## Divi kopīgi labojumi

- Pēc apmēram sešām sekundēm slēgtais nakts panelis uz 1,5 s tiek sagatavots atvēršanai. Tas sakrita ar abu sānu kolonnu pazušanu arī pie nemainīga loga izmēra. Koordinātas, redzamības pārbaude un elementu trāpījumi ar peli nemainījās. Aizvērtam panelim tagad ir visibility hidden arī iesildes laikā, kad atļauts veikt izkārtojumu. Atvēršana un aizvēršanas animācija ir izņēmumi. Pārbaudīti gan kreisās, gan labās kolonnas pikseļi 32 kadros katrai būvei pēc loga izmēra maiņas.
- Datumu elementiem bez tabindex atribūta pārlūks arī iepriekš atdeva tabIndex vērtību −1. Tādus div elementus ar focus() nevarēja aktivizēt. Tagad atribūts ir ierakstīts arī neaktīvajās dienās, un ar bultiņām un Enter tiek pārbaudīta pārvietošanās abos virzienos.

## Uzturēšana un robežas

Avots abām būvēm ir kopīgs. Būves adapteris scripts/calendar/build.mjs apstrādā šī repozitorija zināmos skriptu, selektoru, ceļu un notikumu modeļus. Tas ģenerē ES moduli ar lokālu saderības slāni vēsturiskajām funkcijām. Pārlūks izpilda kompilētu kodu. Migrācija nav katra vēsturiskā skripta manuāla pārrakstīšana. Ja tiek mainīta HTML struktūra, pievienots neparasts skripta ceļš, mainīti globāli API vai CSS vaicājumi, jāpārbauda arī adapteris. Jauna CSS faila izmantošana spēles ietvarā jāvērtē atsevišķi.

Mērījumi veikti ar lokāliem, sintētiskiem datiem Chrome. Pilna reālu kontu, visu iespējamo personalizācijas kombināciju, ierīču, pārlūku, fizisku videokaršu un servera atbilžu pārbaude šeit nav veikta. Pirms ieviešanas jāizvērtē arī ilgo uzdevumu ilgums, renderēšana izmēra maiņas laikā un ilgstoša atmiņas lietošana.

## Atkārtošana

Testi izpildāmi no projekta saknes. Ekrānattēliem un mērījumiem izmanto atsevišķu rakstāmu mapi. A norāda uz atsevišķi uzbūvētu 569fc0c3 versiju.

```sh
mkdir -p evidence
TAG=evidence/controls node tests/e2e/calendar-integration.mjs
TAG=evidence/views node tests/e2e/calendar-views.mjs
TAG=evidence/panels node tests/e2e/calendar-panels.mjs
node tests/e2e/calendar-skins.mjs
node tests/e2e/calendar-lifecycle.mjs
node tests/e2e/calendar-sides.mjs
A=../original/dist node tests/e2e/calendar-retention.mjs
SITE=module-dist node tests/e2e/engine-boot-radio.mjs
A=../original/dist B=dist C=module-dist RUNS=20 RATE=4 node tests/e2e/calendar-abc.mjs >evidence/abc.jsonl
node tests/e2e/calendar-report.mjs evidence/abc.jsonl >evidence/rezultati.md
```
