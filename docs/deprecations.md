# Savietojamība un droša atgriešanās

## Noņemšana, pauze un datu saglabāšana

[ChromeStatus 5754395122860032](https://chromestatus.com/feature/5754395122860032) un [Blink apspriede](https://www.mail-archive.com/blink-dev%40chromium.org/msg18009.html) attiecas uz sinhroniem pagehide, visibilitychange un unload notikumiem, izņemot apakšdokumentu. Publiskajā momentuzņēmumā nav fiksēta galīga desktop versija. Spēles vecāklogs tagad atbrīvo kubu pirms tā konteinera noņemšanas. Neuzskatīt postMessage par sinhronu atbildi. Navigācija, BFCache un redzamības maiņa joprojām izmanto savus notikumus. Iziešana ar piespiedu procesa izbeigšanu nevar garantēt pēdējo nesaglabāto soli.

Pārbaudīt, ka pēc atjaunošanās kustība turpinās, neiedarbinot otru RAF un neatskaņojot aizvērtu video. Pēc atkārtotas atvēršanas pārbaudīt kaķa tekstūru un šķidruma efektus. Neatkarīgās integrācijās un trešās puses dokumentos pilnu resursu atbrīvošanu nevar apliecināt no galvenā dokumenta.

## Pārējie riski

- URL un XML. Lietot URL konstruktoru un zināmas izcelsmes. Vērtēt nederīgus hostus ar atstarpēm, ārējo metadatu XML un SVG MIME. Nepārveidot straumju adreses masveidā. Pārliecināties, ka starpniekserveris nesūta HTML zem JS adreses.
- SVG un CSS. Pārbaudīt preserveAspectRatio, izmērus, ikonu maskas, gradientus, paaudžu maiņas un nakts izvēršanas pārejas. Jaunas globālas timeline nosaukumu kolīzijas īpaši skar viena dokumenta eksperimentu. Nav mainīta skinu palete.
- Vecās WebRTC saskarnes. Grafika un radio kodā netika identificēts RTCPeerConnection ceļš. Neattiecināt uz svešajiem dokumentiem.
- Neieslēgt globālu COOP, COEP, CORP, stingrāku CSP vai Permissions Policy bez atsevišķa izmēģinājuma. Izveidot report-only pārbaudi uz HTTPS ar īsto fontu, straumju, attēlu, OAuth un iframe avotu sarakstu. Dist/_headers lokāli neapstiprina faktisko CDN un integrāciju atbilžu politiku. Nav pievienots SharedArrayBuffer priekšnosacījums.

## Atjauninājuma līgums

[SW dzīves cikls](https://developer.chrome.com/docs/workbox/service-worker-lifecycle/) ir pamats gaidošās versijas izmantošanai. Instalācija sagatavo HTML, manifestus un pamatikonas vienā addAll. Navigācijas preload saglabāts. Jaunais darbinieks izvaicā RG pamatlogus ar vienreizējiem MessageChannel portiem. Nesaņemot atbildi 1500 ms laikā, atjauninājums tiek atlikts. Aktīvs redaktors, ievade, spēle un audio bloķē pārlādi. Arī pēc pārņemšanas logs vēlreiz pārbauda savu stāvokli. Vecajiem klientiem bez atbildes protokola pirmajā pārejā var būt jāaizver visas cilnes. Šis nav savstarpējs bloķētājs pret jauna loga atvēršanu pēdējā mirklī.

- Šīs versijas kešs ir minka-4.7.688-engine1. Pirms jauna laidiena nepieciešams unikāls numurs. Kods un HTML rezerves ceļš meklē tikai šīs versijas krātuvi. Ja apzīmogotā koda saturs nesakrīt pēc atkārtotas lejupielādes, atbilde ir 503. Tas novērš svešas versijas izpildi, taču ielāde var prasīt atkārtošanu. Astoņas SHA-1 zīmes ir būves identifikators, nevis autentiskuma apliecinājums.
- API un straumes netiek ievietotas Cache Storage. Autoritātes galvenes un zināmie privāto parametru ceļi izlaisti. Vecā grafika bezsaistes kopija, lietotāja iestatījumi un IndexedDB saglabāti. Kvotas izsīkšana un pārlūka automātiska datu tīrīšana joprojām var liegt bezsaistes palaišanu.
- Visa lietotne nav viena atomāra transakcija. Dinamiski būvētas adreses un daļa neapzīmogotu moduļu nav aizsargātas ar saturam atbilstošu nosaukumu. Drošā nākamā izmaiņa ir laidiena direktorija ar iepriekšējās versijas resursu glabāšanas periodu. Neieslēgt Static Routing, pirms ir saglabāti izņēmumi un pārbaudīta atjaunināšana.
- Atgriešanai atjaunot iepriekšējo pārbaudīto avotu, nomainīt SW keša numuru uz vēl nelietotu, pārbūvēt dist, pārbaudīt abas lomas un aktivizāciju. Nedzēst profilu vai vietnes glabātuvi. Izvēlēties vienu piegādes variantu atbilstoši bāzei.
