# Pārlūki un ieviešanas nosacījumi

2026-12-21. [Versijas un statuss pa funkcijām](chrome-roadmap.md), [īpašnieki](platform-capabilities.md), [kešs un atgriešana](deprecations.md), [mērījumi](performance-baseline.md).

| Vide | Pārbaude | Ieviešanas lēmums |
|---|---|---|
| Uzstādītais Google Chrome 159.0.8154.108 | Izolēts headless, īsts JS, CDP, WebAudio, WebGL, SW un sintētiski dati | Lokāli darbojās. Nav Intel HD 530 vai OS instalācijas apliecinājuma |
| Chromium 153.0.8010.12 | Playwright ar --disable-gpu. Abi manifesti, atteikta lokācija, divi logi, bezsaistes kopija, mobilais skats | Pamata pārbaude sekmīga. Programmatūras režīma pieprasījums negarantē konkrētu rasterizētāju |
| Stable 160, Beta 161, Dev 162 | ChromeStatus kanālu momentuzņēmums. Šie binārie faili nebija uzstādīti | Pirms laidiena pārbaudīt atbilstošo kanālu |
| Canary | Nav uzstādīts | Atkārtot ar chrome-canary, ja pieejams |
| Experimental | Dokumenta PiP logs atvērās pēc testa klikšķa, aizvēršana atcēla abonementu. Bez PiP un launchQueue kalendārs ielādējās | Nav automātiska loga vai jaunas pogas |
| Pending review | WebAppLaunch aktivizācija, popup, Notification Navigation, AudioWorklet jauninājumi | Nelietot bez konkrēta atbalsta un testa |
| Deprecated / Removed | Iframe noņemšanas saziņa aizstāta ar sinhronu atbrīvošanu. Nav pieņemts, ka notikumi jau izņemti katrā kanālā | Pārbaudīti abi Blink slēdža pieprasījumi. Atsevišķs A/B apliecinājums paša karoga iedarbībai nav iegūts |
| Unsupported | Neatbalstīta API, neatbildējis klients, neatļauta ģeolokācija | Esošais logs, atlikta aktivizācija un servera laikapstākļi |
| Installed | Mēģinājums emulēt standalone ar CDP deva false | Nav ieskaitīts kā instalēta PWA. Pārbaudīt abas instalācijas OS līmenī |

## Tehniskā izvēle

| Ceļš | Pašreizējā gatavība | Ieguvums un risks |
|---|---|---|
| Native audio, Media Session, AudioContext | Saglabāti. Konteksts ir viens konkrētajā testa atskaņošanā. | Izmērīts FFT un atskaņojums. Redzamības maiņā nepārstartēt straumi |
| AudioWorklet ports un pulkstenis, WASM SIMD | Pārbaudīt atsevišķā procesorā un ar īstiem buferiem. Netiek lietots jaunajā klientā | Atsevišķs ieguvums nav mērīts. Native decode, DSP, PCM kopēšanu, resampling, rindas un deadline pārsniegumus no šī CDP testa izolēti neredz |
| WebGL2, Three.js un Canvas2D | Izmantoti. Piespiedu konteksta zaudēšana un atjaunošanās pārbaudīta pirmajā līmenī. | Kubs abos režīmos atgriezās. GPU baiti un timestamp queries nav izmērīti |
| Instancing, sprite grupēšana, atlanti, shader un pipeline keši | Esošie kuba batches un spēles kešotās virsmas paliek. Nav jauna WebGPU pipeline, KTX vai piespiedu atlanta | Nākamajā testā salīdzināt draw calls un VRAM pie vienāda mēroga. Atlasam pārbaudīt malu asiņošanu |
| Pooling, frame pacing, dinamiskā izšķirtspēja | Vienas instances resursu atkārtota izmantošana un RAF pauze. Nav samazināta izšķirtspēja | Nesaglabāt aizvērta loga ainas kešā. Nav FPS solījuma |
| WebGPU compatibility, krāsu pārveide | Tikai pieejamības indikācija. Nav inicializēts adapteris vai pieprasītas papildu iespējas | Nav mērīts. Saglabāt pārbaudīto attēlu |
| CSS, SVG, pārejas, Popover un izvēlnes | Doka ģeometrijai izlaista lieka meklēšana. Pārējie lēmumi norādīti ceļvedī | Ir attēlu salīdzinājums. Jaunās īpašības jāizmēģina ar @supports un garākajiem vārdiem |
| Dedicated un Shared Workers, Transferable, BroadcastChannel | Esošās dither un sinhronizācijas iespējas. SW izmanto MessageChannel, datu aprēķins paliek serverī | Nav pamatojuma vēl vienam pastāvīgam Worker. Liela objekta serializācija var atcelt ieguvumu |
| scheduler.postTask, yield un profilēšana | Ir yield pieejamības pārbaude, CDP ārpus klienta. Nav jaunā plānotāja datuma maiņas vidū | Nenodot vadību starp savstarpēji atkarīgiem DOM atjauninājumiem bez atomāras stāvokļa maiņas |
| Atļaujas un instalācija | Pārbaudīts atteikums un manifestu parsēšana. Jaunas tiesības netiek prasītas. | Paziņojumu darbībām un dziļajām saitēm nav ieviesta nepārbaudīta apstrāde |

## Atkārtošana

No repozitorija saknes ar esošajām scripts/pack un tests/e2e atkarībām. CLIP ir lokāls testa ieraksts. Testa serveris klausās tikai 127.0.0.1. Nav jāmaina Chrome iestatījumi.

```sh
node scripts/build-pages.mjs
node --test kalendars/test/*.test.mjs cloudflare/{minka-api,feedback-api,coffee-api}/test/*.test.mjs
node tests/e2e/engine-start.mjs
RATE=1 TAG=normal CLIP=/path/to/clip.mp3 node tests/e2e/engine-run.mjs
RATE=4 TAG=slow CLIP=/path/to/clip.mp3 node tests/e2e/engine-run.mjs
BASELINE=/path/to/base/dist node tests/e2e/engine-repeat.mjs
SOAK=18 node tests/e2e/engine-soak.mjs
DETACH=on CYCLES=5 TAG=enabled node tests/e2e/engine-cube.mjs
DETACH=off CYCLES=3 TAG=disabled node tests/e2e/engine-cube.mjs
node tests/e2e/engine-platform.mjs
CHANNEL=chromium SOFT=1 node tests/e2e/engine-platform.mjs
node tests/e2e/engine-ui.mjs
node tests/e2e/engine-mini.mjs
CLIP=/path/to/clip.aac node tests/e2e/engine-audio.mjs
```

SITE izvēlas salīdzināmās būves mapi, CHANNEL pieņem arī chrome-beta, chrome-dev un chrome-canary, ja šie kanāli instalēti. Fiksēta kalendāra diena nav reāla pusnakts vai 08.00 maiņas pāreja. SOAK paraugs ir 10 sekundes ar GC. 24 stundu novērošanai vajadzīgs atsevišķs tests ar īstu pulksteni, mazāku paraugu biežumu un bez regulāra piespiedu GC.
