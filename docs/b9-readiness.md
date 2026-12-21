# B9 · Chrome un RG saderība

Šī ir RG izpildes matrica. [ChromeStatus inventarizācija](chrome-roadmap.md) satur funkciju saites, pārlūka statusus, orientējošās darbvirsmas versijas, riskus un atkāpšanās ceļus. Mērķa numurs nenosaka funkcijas pieejamību. [Publiskajā kalendārā](https://chromestatus.com/roadmap) pārbaudes brīdī Stable bija 160, Beta 161 un Dev 162. Pārbaudes sāktas ar Chrome 159.0.8154.108 un pabeigtas ar 159.0.8154.113. Izmantots izolēts pārlūka profils. Instalēta PWA operētājsistēmā nav testēta. Visi 2027. gada laidieni vēl nav zināmi.

- **Implemented** nozīmē izpildāmu lietotnes kodu. **Tested** attiecas tikai uz norādīto pārbaudi. Atsevišķs laboratorijas tests pats par sevi neko neieslēdz lietotnē.
- **Prepared** nozīmē esošu saskarni vai tikai norādīto pieejamības pārbaudi. **Unsupported** apzīmē trūkumu šajā RG versijā vai testa vidē. Tas nav vispārīgs spriedums par Chrome.
- **Pending browser release** nozīmē, ka vajadzīga stabila un pārbaudīta realizācija mērķa pārlūkos. **Not applicable** nozīmē, ka RG šādu darbību pašlaik nevajag.
- Ja nav atsevišķa skaitliska rezultāta, konkrētās API individuāls ieguvums nav mērīts. Tālāk minētie testi atrodas tests/e2e. Pārbaudes iznākumus un neveiksmīgos mēģinājumus skatīt B9 protokolā.

## 1–2. Avoti un spēju noteikšana

| Funkcija | RG statuss | Pierādījums vai robeža |
|---|---|---|
| Kanāli, izmēģinājumi, deprecations, removals | Implemented · Tested | scripts/chrome-roadmap.mjs pārbaudīja 3638 unikālus ierakstus. Skripts nelabo kodu. Nav garantijas, ka publiskots ikviens Blink priekšlikums. |
| Native detection, CSS.supports, izpildlaika pārbaudes | Implemented · Tested | js/rg-platform.js izveido capabilities vienreiz. engine-platform pārbauda logrīku. |
| @supports, progressive enhancement, rezerves ceļi | Implemented | CSS un izvēles API saglabā esošos stilus. Katra iespējamā pārlūka kombinācija nav pārbaudīta. |
| Atļauju stāvoklis | Implemented · Tested | Geolocation atteikums. Nav starta pieprasījuma. |
| Atliktā ielāde | Implemented · Tested | Radio un spēles ielādējas pēc darbības. Atmiņas protokolā ir resursu saraksti. |
| Eksperimentu slēdži | Prepared | Atsevišķi laboratorijas vides parametri. Nav globāla eksperimentu pārvaldnieka vai obligātu flags. |
| Kļūdu apstrāde | Implemented | RGPlatform lokāli apstrādā kļūmes. Neaptver katru veco moduli. |

## 3–4. Divas lietotnes un mazie logi

| Funkcija | RG statuss | Pierādījums vai robeža |
|---|---|---|
| manifest.json un manifest-rad.json, id | Implemented · Tested | engine-platform parsē abus un salīdzina id. |
| scope, start_url, display, theme_color, background_color | Implemented | Manifesti. Privātus profilus vai OS instalāciju tests neveido. |
| icons, maskable | Implemented | Deklarēti manifestos. OS maskas nav vizuāli pārbaudītas. |
| display_override | Unsupported | Paliek display. |
| shortcuts, screenshots | Unsupported | Nav manifestos. |
| protocol_handlers | Not applicable | Nav prasības reģistrēt savu protokolu. |
| launch_handler focus-existing, window.launchQueue | Implemented | sameApp pārbauda arī app=rad. OS atkārtota palaišana nav testēta. |
| WebAppLaunch lietotāja aktivācija | Pending browser release | 160 priekšlikums. Atkarīgās darbības prasa tiešu ievadi. |
| navigator.install(), HTML install elements | Prepared | Tikai īpašību pārbaudes. [Izmēģinājuma apraksts](https://developer.chrome.com/blog/install-element-ot). Paliek pārlūka izvēlne. |
| Window Controls Overlay | Prepared | Tikai noteikšana. Saglabāta OS virsrakstjosla. |
| Navigācijas pārvaldība un izolācija | Implemented · Tested | sameApp un divas testa cilnes. Nav pilna citas instalācijas saišu maršrutēšanas testa. |
| Document Picture-in-Picture, mini radio | Implemented · Tested | engine-mini pārbauda openMini pēc klikšķa un rīcību bez API. miniRadio ir kodā, tieši nav testēts. Nav jaunas produkcijas izvēlnes. |
| Always-on-top popup | Pending browser release | 162 priekšlikums. Rezervē esošais logs. |
| Mini grafiks, nakts sadalījums, nogurums, dežūras taimeris | Prepared | Tikai kopīga openMini saskarne. Četri konkrētie skati nav izveidoti. |
| Kopīgs stāvoklis, aizvēršana, nedublēta straume un pieprasījumi | Implemented | Mini radio vadība atsaucas uz esošo atskaņotāju. Pārējos mini skatus tas neapliecina. |
| BroadcastChannel | Implemented | Esošā sinhronizācija citos moduļos. Mini radio izmanto tiešu sasaisti. |

## 5. Audio

| Funkcija | RG statuss | Pierādījums vai robeža |
|---|---|---|
| Vietējais AAC un MP3 | Implemented | Atskaņošana pārlūkā. B9 ilgajā testā MP3. |
| Shared MessagePort AudioWorklet | Pending browser release | 160 priekšlikums. Nav lietotnes atkarības. |
| AudioWorkletGlobalScope.performance.now() | Pending browser release | 162 priekšlikums. Neizmanto laika noteikšanai. |
| WASM SIMD, dekodēšanas un WASM izpildes laiks | Prepared | Atsevišķa audio laboratorija. B9 nemaina dekodētājus un nepiedēvē tiem ietaupījumu. |
| PCM kopēšana, resampling, DSP un buferu laiki | Unsupported | Nav atsevišķas laika uzskaites vietējā ceļā. createBuffer uzskaita tikai JS pieprasījumus. |
| Underrun un deadline monitoring | Unsupported | waiting uzskaitīts kā atskaņošanas notikums. Nepierāda nevienu no šiem diviem rādītājiem. |
| Apstrādes benchmark, vizualizācija, kopējais CPU | Tested | engine-audio un b9-sustain. Instrumentācija ir tikai laboratorijā. |
| Media Session | Implemented · Tested | b9-radio pārbauda metadatus un rezerves grafiku. macOS izvēlnes josla nav CDP attēlā. |
| AudioContext dzīves cikls | Implemented · Tested | CDP WebAudio notikumi un atskaņošana. Ārēju staciju darbība tīklā nav imitējama ar klipu. |

## 6. Spēles

| Funkcija | RG statuss | Pierādījums vai robeža |
|---|---|---|
| Canvas2D, WebGL2 | Implemented | Saldumi un Three.js kubs. Kļūmes gadījumā atkārtošana, nav pilna 2D kuba. |
| WebGPU | Prepared | Tikai navigator.gpu pārbaude. Nav adaptera vai jauna renderētāja. |
| WebGPU compatibility, timestamp queries | Unsupported | Nav WebGPU izpildes ceļa. GPU procesa CPU nav GPU noslodze. |
| OffscreenCanvas | Implemented | Izvēles dither ceļš. Spēle nav pārcelta uz Worker. |
| GPU instancing un sprite batching | Prepared | Saglabāts esošais Three.js un 2D zīmēšanas ceļš. Nav universāla jauna grupētāja vai atsevišķa mērījuma. |
| Tekstūru atlanti, saspiestas tekstūras | Unsupported | Nav ieviesta kopīga atlantu vai KTX migrācija. |
| Shader un pipeline cache | Not applicable | Esošie dzinēja keši. Nav RG WebGPU pipeline. |
| Canvas2D tone mapping | Pending browser release | 160 priekšlikums. Krāsas netiek pārveidotas. |
| GPU resursu pūls | Unsupported | Atsevišķu tekstūru un virsmu atkārtota lietošana, nav kopīga pūla. |
| Konteksta atjaunošana | Implemented · Tested | engine-cube atjaunoja Mura kuba WebGL kontekstu pēc piespiedu zuduma. Visas spēles piespiedu GPU zaudēšanas tests nav veikts. |
| Dynamic resolution scaling | Unsupported | DPR ierobežojums nav automātiska izšķirtspējas maiņa slodzes laikā. |
| Frame pacing un aizvēršana | Implemented · Tested | lifetime.js, RAF, lokāla spēle un pēc aizvēršanas. Nav vienādas veiktspējas garantijas vecai integrētai GPU. |

## 7. CSS, SVG un skati

| Funkcija | RG statuss | Pierādījums vai robeža |
|---|---|---|
| Native HTML menu | Pending browser release | 162 priekšlikums. Paliek RG izvēlnes. |
| random-item(), paplašinātais color-mix() | Pending browser release | 161. Nav jaunas atkarības no paplašinājuma. |
| calc-mix() | Pending browser release | 163 priekšlikums. Paliek esošie aprēķini. |
| border-shape izmaiņas | Pending browser release | 162. Saglabātas esošās maskas. |
| Standarta line-clamp | Pending browser release | 162 izmēģinājums. Paliek esošie teksta ierobežojumi. |
| fit-content() jaunajām dimensijām, path-length | Pending browser release | 162 priekšlikumi. Paliek esošie izmēri un SVG. |
| Anchor positioning | Prepared | Tikai CSS.supports. Popupi izmanto esošo novietošanu. |
| Container queries, containment | Implemented · Tested | #rgSchedule ir izmēra konteiners. Pārbaudītas koordinātas un nogriešana. |
| content-visibility | Prepared | RGPlatform pārbauda iespēju. Netiek piespiedu kārtā lietots kartītēm. |
| Element-scoped View Transitions | Prepared | Tikai pieejamības pārbaude platformas modulī. Esošās pārejas pārbauda atsevišķi. |
| Shadow DOM View Transitions | Unsupported | Nav garantētas izolētas pārejas katrā saknē. |
| Animation timeline scope izmaiņas | Pending browser release | 161. Ieviešanai jāpārbauda nosaukumu konflikti. |
| SVG Path Data API | Pending browser release | 162. Saglabāti esošie path dati. |
| SVG image sizing izmaiņas | Tested | b9-svg pārbauda pašreizējo saturu, b9-tiles attēlus. 162 uzvedība nav pārbaudīta. |
| Native Popover | Prepared | Tikai noteikšana. Saglabātas pašreizējās izvēlnes. |

## 8. Darba pavedieni un plānošana

| Funkcija | RG statuss | Pierādījums vai robeža |
|---|---|---|
| Dedicated Worker, Transferable | Implemented | Izvēles dither renderēšana. Nav pastāvīga jauna darbinieka startā. |
| SharedWorker | Prepared | Tikai īpašības pārbaude. Modeli neizplata uz visiem logiem. |
| Dedicated Worker iekš SharedWorker | Pending browser release | 163 priekšlikums. Nav prasības ieslēgt. |
| MessageChannel, BroadcastChannel | Implemented | SW un esošā sinhronizācija. Nav otras grafika kopijas mini radio. |
| scheduler.postTask | Unsupported | Paliek pašreizējā darbu secība. |
| scheduler.yield | Implemented | scripts/calendar/runtime.mjs dala inicializāciju, rezervē setTimeout. |
| Worker JS profiling | Prepared | CDP mērījumi galvenajam pavedienam. Nav katra Worker izpildes profila. |
| JS Self-Profiling Markers | Pending browser release | 162 priekšlikums. Paliek ārēja profilēšana. |
| Dalīta datu apstrāde, mazāk JSON un ziņojumu | Implemented | Kalendāra modulis un tiešā API. Nogurumu aprēķina serveris. Visiem logiem kopīga datu servisa nav. |

## 9–10. Kešs, atjauninājumi, paziņojumi

| Funkcija | RG statuss | Pierādījums vai robeža |
|---|---|---|
| SW static routing | Unsupported | Esošais fetch ceļš pārbauda straumes un sensitīvus pieprasījumus. |
| Navigation preload | Implemented | sw.js pārbauda atbalstu, kļūmes gadījumā parastais tīkls. |
| HTTP cache, Cache Storage versijas, tīrīšana | Implemented · Tested | Būves identifikatori, vecā keša tīrīšana, testa SW nomaiņa. Lokālā servera HTTP galvenes atšķiras no produkcijas. |
| IndexedDB | Not applicable | Šim labojumam jauna datubāze nav vajadzīga. |
| Atomiska versijas maiņa | Prepared | Gaidīšanas barjera un izvēlētie resursi. Visu slinki ielādēto resursu transakcija nav pierādīta. |
| Rollback | Prepared | Saglabāts B un sākotnējais D Git stāvoklis. Atgriešana manuāla, bez automātiska rollback. |
| Vairāki logi, nepārtraukta atskaņošana un spēle | Implemented · Tested | engine-platform gaidošais SW un aizņemts logs divās cilnēs. Nav katra redaktora un instalāciju kombinācijas pārbaudes. |
| Quota | Prepared | Versiju tīrīšana, straumes netiek glabātas. Nav adaptīva kvotu kontroliera. |
| Notification Navigation URLs | Pending browser release | 163 priekšlikums. Paliek lietotnes informācija. |
| Notification action deep links | Unsupported | Neievieš svešu URL automātisku atvēršanu. |
| Badging API | Implemented | Atjauninājuma emblēma ar pārbaudi. Nav testa uz OS ikonas. |
| Approximate Geolocation | Not applicable | 165 priekšlikums. Laikapstākļu servera avotam lietotāja koordinātas nav vajadzīgas. |
| Permission-aware fallback | Implemented · Tested | Atteikums bez atļaujas dialoga. |
| Existing window navigation | Implemented | launchQueue izcelsmes un lietotnes pārbaude. Paziņojumu saišu apstrāde nav ieslēgta. |

## 11–14. Savietojamība un laboratorija

| Funkcija vai vide | RG statuss | Pierādījums vai robeža |
|---|---|---|
| iframe removal, unload | Implemented | Kalendāra iframe nav. Spēlei ir tiešs destroy. Ārējas integrācijas paliek atsevišķas. |
| pagehide, visibilitychange | Implemented · Tested | Dzīves cikla kods un faktiskā minimizēšana. Piespiedu procesa beigās nav saglabāšanas garantijas. |
| URL parsing, XML MIME | Prepared | [Pārbaudes robežas](deprecations.md). Vietējie URL, SVG parsēšana. Visas trešo pušu XML atbildes nav testētas. |
| CSS timelines, SVG izmaiņas | Tested | Pašreizējā SVG un vizuālā regresija. Nav nākotnes Blink uzvedības garantijas. |
| Novecojuši WebRTC izsaukumi | Not applicable | Nav konstatēta RG pamatceļa atkarība. |
| Pārējās noņemšanas | Prepared | Ceļveža skripts, vajadzīga katra laidiena pārbaude. |
| Cross-origin, Permissions Policy, CSP, COOP, COEP, CORP | Prepared | Nav globālas izolācijas izmaiņu. Ārējās straumes un produkcijas galvenes lokālais tests nepārbauda. |
| Chrome Stable | Tested | Vietējā Chrome instalācija 159.0.8154.108. 160 kanāla būve nav testēta. |
| Beta, Dev, Canary | Unsupported | Šajā laboratorijā nav šo kanālu rezultātu. |
| Iespēju ieslēgšana un atslēgšana | Tested | PiP pieejamība un API trūkuma simulācija. Atsevišķs DETACH parametrs atdalīšanas režīmam. |
| Atļauju atteikums | Tested | engine-platform geolocation. |
| Software rendering, vecāka versija | Tested | Playwright Chromium ar --disable-gpu. Neapliecina katru WebGL spēli. |
| Hardware acceleration | Prepared | Parasts vietējais Chrome un GPU process. Nav aparatūras skaitītāju vai testa uz konkrētas vecas GPU. |
| Installed PWA, vairākas instalācijas | Unsupported | OS instalācijas un saīšņu testu nav. |
| Browser tab, vairākas cilnes | Tested | engine-platform un calendar-integration. |
| SW update, offline, network recovery | Tested | Izolēts testa serveris, mainīta SW versija, bezsaistes pārlāde un tīkla atjaunošana. |
| Background un foreground | Tested | Atsevišķs logs ar document.hidden pārbaudi. |
| 4× CPU | Tested | calendar-abc, A un B9, 20 kārtas. |
| Ilgstoša stabilitāte | Tested | Piecu minūšu intervāli. Nav diennakts vai restartu garantijas. |
| Dokumentācija un uzturēšana | Implemented | [Ceļvedis](chrome-roadmap.md), [platforma](platform-capabilities.md), [saderība](browser-compatibility.md), [vēsturiskā veiktspēja](performance-baseline.md), [izmaiņas](deprecations.md), šis papildinājums. |

### Pirms nākamās versijas

Atjaunot ChromeStatus momentuzņēmumu, pārbaudīt publicētās [laidienu piezīmes](https://developer.chrome.com/release-notes) un aktuālos [izmēģinājumus](https://developer.chrome.com/origintrials/). Izolētā profilā atkārtot SVG, ekrānu, abu manifestu, bezsaistes un aktīvas spēles testus Stable un Beta. Atsevišķi uzinstalēt abas PWA testa profilā, izmēģināt atkārtotu palaišanu ar radio, atjauninājumu divos logos un atgriešanos pie B. Pirms WebGPU vai jauna audio ceļa prasīt kvalitātes un jaudas salīdzinājumu uz darba datoriem.
