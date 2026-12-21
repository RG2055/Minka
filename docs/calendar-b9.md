# RG Engine B9 · pārbaudes atkārtošana

A ir sākotnējā būve `569fc0c3`, D ir integrētais kalendārs `95b69d23`. B9 turpina D ar vienu kalendāra moduli. Testos gala versiju apzīmē F. Optimizētā B kopija ar iframe tiek glabāta atsevišķi. Radio, spēļu un citu paneļu dokumenti saglabā savu dzīves ciklu. [Platformu matrica](b9-readiness.md) apraksta katras iespējas faktisko stāvokli.

## Būvēšana un datu drošība

Izmanto atsevišķas, tīras katras revīzijas darba kopijas. `scripts/build-pages.mjs` no jauna veido attiecīgās kopijas dist. Saglabā B citā mapē. Izpildi komandas katras kopijas saknē. A apstājies pie dist. D un B9 pārbūvē arī moduli.

```sh
npm ci --prefix scripts/pack
npm ci --prefix tests/e2e
node scripts/build-pages.mjs
node scripts/calendar/build.mjs
```

CI būvē abas mapes. `cloudflare/site/wrangler.jsonc` publicē `module-dist`, tāpēc pirms publicēšanas vienmēr jāizpilda abas būves komandas. Rezerves versija ar iframe paliek mapē `dist` un publicējama ar `wrangler deploy --assets ../../dist`. GitHub Pages rāda pirmkodu, tātad iframe versiju.

Ja skripts ietin globālu funkciju (`window.f = …`), to vienmēr izsauc kā `window.f()`. Vienā modulī parasts `f()` ietinumu apietu bez kļūdas. Būve tādu gadījumu aptur, un `calendar-tabs`, `calendar-switch` salīdzina katra loga un cilnes saturu ar A.

Ja dist ir atsevišķā kokā, izmanto `INPUT=/ceļš/uz/aktīvo/dist`. Izmanto tikai tās pašas revīzijas statiskos resursus. Pilna būve kopē statiskos resursus, FAST to izlaiž. B9 salīdzina abās čaulās un SW tieši minētās versiju kontrolsummas ar izvades failiem. Atsevišķs integrācijas tests konstatē arī vietējo versēto resursu HTTP kļūdas. Kādreiz tikai `pageerror` novērošana tās palaida garām.

`node tests/e2e/calendar-preview.mjs` atver lokālu demonstrāciju ar testa datiem bez SW. Pārbaudēm ar īstu SW izmanto engine-lab, kas katram eksperimentam izveido savu serveri un izolētu profilu. Nepieciešams Chrome, Playwright un vietējais MP3. Straumēšanas un datu API atbildes ir lokālas. Neizmanto reālus kontus.

## Atsevišķi komponenti

No B9 saknes pielāgo ceļus. B un C ir vecā divu mapju testa parametru nosaukumi. Zemāk tie norāda A un B9.

```sh
mkdir -p ../audit
export A=../A/dist D=../D/module-dist F=module-dist SITE=module-dist
export B="$A" C="$F"
export CLIP=/ceļš/uz/testa-ierakstu.mp3
node tests/e2e/b9-svg.mjs
for script in b9-states b9-tiles calendar-tabs calendar-skins calendar-views calendar-panels calendar-lifecycle calendar-integration calendar-worlds b9-radio engine-platform engine-cube; do
  TAG=../audit/$script node tests/e2e/$script.mjs >../audit/$script.log || exit 1
done
node tests/e2e/b9-diff.mjs ../audit/calendar-views
node tests/e2e/b9-diff.mjs ../audit/calendar-panels
```

`NEGATIVE=../C/module-dist` SVG pārbaudē papildus pieņem sākotnējo bojāto C. Atsauču saraksts ir pašā repozitorijā. Pārliecinies, ka nepareizais fragments izraisa kļūdu un katra atjaunotā fragmenta eksemplāru skaits saglabājas. Atsevišķi analizē arī dokumentu un ShadowRoot. Mērogošanai lieto gan elementa, gan teksta Range koordinātas. CSS reģistrācijas abās čaulās salīdzina ar avota stiliem.

`b9-tiles` pa 20 izvieto viena testa darbinieka kartītes ar visiem noformējumiem. Testa laukā izslēdz animāciju un gaida divus identiskus kadrus. Pārbauda 440 unikālus rezultātus. Dzīvos stāvokļus atsevišķi tver `b9-states`. Vērtē arī ::before un ::after, trāpījumu mērķus, fokusu un izvēli. `b9-diff` rāda četrus 48 × 48 pikseļu apgabalus ar visvairāk atšķirībām un saglabā masku. Pārskati atšķirības arī pie dabiskā izmēra.

## Palaišana un ilgstoša slodze

```sh
B9=1 STARTUP_ONLY=1 RATE=1 RUNS=20 node tests/e2e/calendar-abc.mjs >../audit/series1.jsonl
D='' B9=1 STARTUP_ONLY=1 RATE=4 RUNS=20 node tests/e2e/calendar-abc.mjs >../audit/series4.jsonl
node tests/e2e/b9-report.mjs ../audit
for id in A D F; do
  case "$id" in A) folder=$A;; D) folder=$D;; F) folder=$F;; esac
  SITE=$folder TAG=../audit/mem$id node tests/e2e/calendar-memory.mjs
done
node tests/e2e/b9-memory.mjs ../audit
```

Ievēro vienu un to pašu loga lielumu, ierīces barošanu, Chrome versiju un identisku sākuma datu kopu. Palaišanas mērījuma laikā neturi aktīvus citus testus. Katrs pāris sākas jaunā pārlūka kontekstā. Pārlūka process dzīvo vairākus pārus. Secību rotē un apgriež. Siltā atvēršana veido jaunu lapu iepriekšējā kontekstā. Pirmais redzamais kadrs tiek mērīts pēc aizsega necaurspīdīguma, vadība pēc aizsega pazušanas, kalendāra gatavības un interaktīva datuma. CDP TaskDuration skaita aizņemtības laiku. Long Tasks API reģistrē garos uzdevumus. Ja ierakstu nav, faktiskais maksimums paliek nezināms.

```sh
MODES=calendar,navigation,hover node tests/e2e/b9-sustain.mjs >../audit/steadyV.jsonl
RG_TEST_MINIMIZE=1 MODES=minimized,radio-minimized node tests/e2e/b9-sustain.mjs >../audit/steadyM.jsonl
ACTIVE_GAME=1 TAG=../audit/game MODES=game-active,after node tests/e2e/b9-sustain.mjs >../audit/steadyF.jsonl
CHECK_FFT=1 MODES=radio-off,radio-on node tests/e2e/b9-sustain.mjs >../audit/steadyR.jsonl
COST_MAP=../audit/post node scripts/calendar/build.mjs
TAG=../audit/prof PROFILE=1 ACTIVE_GAME=1 SECONDS_PER_MODE=15 MODES=calendar,navigation,hover,game-active,after,radio-off,radio-on node tests/e2e/b9-sustain.mjs >../audit/prof.jsonl
MAP=../audit/post TAG=../audit/task node tests/e2e/b9-trace.mjs
```

Pārbaudi katra režīma beigu laiku un document.hidden paraugus. Minimēšana izmanto atsevišķu Chrome logu. Nepārtraukta radio pārbaude izmanto CONTINUOUS=1 un vienu režīmu katrā sesijā ar vismaz 320 sekunžu failu. Testē arī bez atskaņošanas pārrāvuma, kad īss fails netiek atkārtots.

D salīdzinājumam izmanto SITE="$D" un atkārto deviņus režīmus. `b9-cpu.mjs` pieņem D kalendāru, navigāciju un abus minimizētos režīmus failā steady.jsonl, pārējos piecus failā steadyD.jsonl. B9 failu nosaukumi norādīti iepriekš. Saglabā avotu karti no tieši profilētās būves. V8 parauga ilgumu pieskaita augšējai izpildītajai funkcijai. Atkārtoti izsaukto taimeru reizes un izpildes laiku iegūst no instrumentācijas atsevišķi.
