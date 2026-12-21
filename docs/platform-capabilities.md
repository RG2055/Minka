# RG platforma un resursu īpašnieki

Bāze ir 569fc0c3 ar platā ekrāna labojumiem. Kandidāts ir rg-engine-b8-b10. Viena dokumenta laboratorija ir atsevišķā zarā rg-engine-experiment. Skatīt [mērījumus](performance-baseline.md) un [funkciju matricu](chrome-roadmap.md).

## Dokumentu robežas

| Daļa | Īpašnieks un lēmums |
|---|---|
| Desktop un mobile calIframe | Saglabāt. Viena pastāvīga kalendāra instance ar saviem stiliem, maiņu modeli, pašreizējo dienu un indeksiem. Vecāks pieprasa atlasīto dienu un statistiku. Autorizācijas un loga notikumiem jāpārbauda avots un izcelsme. Kalendāra maiņa nedrīkst pārbūvēt radio. |
| RG Music abos izkārtojumos | Ārējs atskaņotājs. Turēt dzīvu, kamēr atskaņo. Atskaņošanas stāvokli nodod īpašniekam. Svešā dokumenta taimeri nav pieejami. |
| Lācītis, plānotājs, rgpool, Pusdienas | Atsevišķi skati pēc pieprasījuma. Lācītis un plānotājs izmanto arī navigāciju uz about:blank. Pusdienas saglabā ielādi atkārtotai atvēršanai. Pusdienu aizvēršanai tagad vajag precīzu sūtītāju. Pēc atgriešanās 10 minūšu intervālā nevaicā atkārtoti veiksmīgu piedāvājumu skaitu. Pārslēgšanās uz citiem ārējiem servisiem prasa to pašu avota līgumu pārbaudi. |
| Konfektes un Kafijas sīrups | Kopīgs slinki ielādēts logs kalendārā. Galvenā spēle izmanto Canvas2D. Izejot saglabā stāvokli un aizver spēles audio, ja to nelieto mūzikas logs. Izvēlnes tēlu taimeri tagad pieder ekrānam un apstājas paslēpjot, nomainot karti vai aizverot logu. |
| Mura kubs | Smags Three.js skats tikai pēc palaišanas. Kalendārs sinhroni izsauc destroy pirms DOM noņemšanas. Rezervē vecais close ziņojums pārejas periodam. Atsevišķā lapa saglabāta. |
| Radio | Atrodas galvenajā dokumentā. Nav sava atskaņošanas iframe. Eurozet JSONP izmanto īslaicīgu sandbox ar allow-scripts. Aizverot tiek noņemts ziņojuma un atcelšanas klausītājs. Nelikt trešās puses skriptu lietotnes globālajā vidē. |

## Dzīves cikls un ielāde

Jaunais piemērs ir kalendars/games/wellpop/src/lifetime.js. Inicializācija notiek izveidojot boardLifetime. mount vienreiz reģistrē klausītājus ar vienu AbortController. activate un deactivate ir iekšēji un idempotenti. Redzamība, pārklājums, freeze un BFCache kopā nosaka, vai drīkst darboties RAF. suspend un resume nemaina spēles noteikumus. destroy atceļ RAF, atvieno novērotājus, aptur video un audio, atbrīvo ainas, materiālus, tekstūras un PMREM renderēšanas mērķus, pēc tam iznīcina renderētāju un kontekstu. Spēles regulārais stāvokļa ziņojums ir atsevišķs no atbrīvošanas ceļa. Galvenā lapa fiziski izņem iframe.

Atkārtoti lietotajiem kalendāra un radio moduļiem ir esošās ielādes un redzamības funkcijas. Tiem nav uzspiests otrs globāls dzīves cikls. Pārveidot visus vēsturiskos moduļus par ES moduļiem paliek atsevišķs darbs. Ārēja iframe paslēpšana pati par sevi neaptur tā JavaScript.

## Viena dokumenta eksperiments

Uz eksperimentālā zara pēc standarta būves palaist `node scripts/lab-integrated.mjs`. Lietot tikai lokālo lab-dist ar testa datiem. Parastā dist un atsevišķs kalendārs paliek neskarti. Kalendāra kodols ir ES modulis ar mount un to pašu datu modeli, vecajam kodam ir globālās funkciju saskarnes. Prototips apvieno galvenes un izņem liekos motion, dither un fonta stilu pieslēgumus. Iegūtie globālie CSS un relatīvie resursu ceļi nav pilnīgi izolēti. Iepriekšējo ziņojumu ciklu novērsa tiešs glass funkcijas izsaukums. Atlikušās atšķirības skar redzamās maiņu kartītes, fona toni un izmērus. Nepublicēt lab-dist vai tā ceļu aizstājējus.

Pirms turpināšanas nepieciešams sadalīt šablonu avotā, aizstāt document un parent pieņēmumus ar precīziem root un host argumentiem, ievietot izmēru aprēķinus tajā pašā koordinātu sistēmā, apvienot autorizācijas plūsmu un pārbaudīt neatkarīgu atkārtotu montāžu. Atkārtoti salīdzināt visus izmērus. Mazāks modulis vien nav pietiekams pamats pārejai.

## Resursi un attēlošana

Vienam datumam API ceļi coffee ar date, month un totals nav vienādi dati. Nogurumu aprēķins paliek Cloudflare. Dienas attēla vienlaicīgie pieprasījumi apvienojas. Iepriekšējās dienas novēlota atbilde vairs nepārraksta jauno. Viena dokumenta apvienošana var ietaupīt CSS parsēšanu, bet kopīgs HTTP kešs jau spēj atkārtoti izmantot tādu pašu URL. Tādēļ pārsūtītie baiti, DOM un RSS mērīti atsevišķi.

M3 piesaistītai rīkjoslai atmetam peldošajam variantam nepieciešamo visu kartīšu ģeometrijas pārbaudi. Mobilais dokuments nolasa doka augstumu pirms CSS izmaiņām vienu reizi. Makets, Canvas izšķirtspēja un efekti nav vienkāršoti. Kalendāra pamatdatiem nav jauna taimera vai papildu Worker. Esošās CSS container queries un containment paliek lokālas. content-visibility nav piespiedu kārtā pievienots redzamām interaktīvām kartītēm. Tas mainītu to mērījumu un pārklājumu uzvedību.

Dither dzīvais palīgmodulis mk-dither.js satur atsevišķa Worker opciju un nodod OffscreenCanvas, taču noklusējuma card-layout to nesāk. Statiskajos skinos saglabāti iepriekš aprēķinātie attēli. Ieslēdzot dzīvo ceļu nākotnē, jāpievieno skaidra pauze tā 15 Hz taimerim un jāaizver vēlu saņemts ImageBitmap. Esošā redzamības pārbaude spēlē neaptver visus iespējamos trešo pušu efektus.

## Logi un audio

RGPlatform tiek noteikts vienreiz ar pārbaudēm JS un CSS.supports. permission tikai nolasa stāvokli. Neatbalstīta atļauja dod unknown. Kļūmes var saņemt ar rg:platform-error. Testa režīmi pieejami tikai ārpus publicējamās mapes. Nav automātisku dialogu vai jaunu tiesību.

[Launch handler](https://developer.chrome.com/docs/web-platform/launch-handler) izmanto focus-existing. launchQueue pārbauda precīzu origin, ievades ceļu un app parametru. Notikums rg:launch nepārlādē lapu. Mobilā un desktop identitāte paliek dažāda. Visi četri manifesti saglabā id, scope, start_url, orientāciju, standalone, krāsas un esošās any un maskable ikonas. Nav jaunu saišu pārtvērēju, protokolu, ekrānattēlu ar darbiniekiem vai display_override. Kopīgais scope nav krātuves vai OS izolācija. Secība, kā OS izvēlas starp abām instalācijām, jāpārbauda atsevišķi.

[Document PiP](https://developer.chrome.com/docs/web-platform/document-picture-in-picture) adapteris RGPlatform.openMini(render) prasa aktivizāciju. Renderētājs saņem maza loga dokumentu un AbortSignal. RGPlatform.miniRadio() piesaista esošos atskaņotāja elementus, nerada otru plūsmu un aizver novērotāju. Nav jaunas redzamas pogas. Grafiks, nogurums, nakts un taimeris var lasīt jau publicēto modeli ar šādu pašu abonēšanu. Atsevišķi mini logi tiem nav izveidoti. Nav pievienots eksperimentāls popup.

Radio paliek native AAC/MP3 un esošā Media Session, EQ, favorīti un reconnect. M3 un Amp atceļ nevajadzīgos kadrus, M3 arī savu gaidīšanas taimeri. Nav apturēts dzirdamais AudioContext. Atsevišķs īss efekta konteksts citā modulī nav otra radio plūsma. engine-audio.mjs skaita analīzes lasījumus, stroke izsaukuma laiku, waiting un CDP WebAudio datus. Tie ir netieši traucējumu rādītāji. Chrome neatklāj katra vietējā dekodētāja pavediena laiku. Nav izdomātu PCM, resampling, DSP un WASM sadalījumu.
