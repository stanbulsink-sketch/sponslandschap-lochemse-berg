# Opdracht: interactieve kaart "Sponslandschap Lochemse Berg"

Bouw een interactieve kaart MET INGEBOUWDE EDITOR voor een studentenonderzoek (Van Hall Larenstein) naar sponslandschapsmaatregelen rond de Lochemse Berg (gemeente Lochem, Gelderland). De groep vult de inhoud zelf in; jij bouwt het gereedschap, niet de inhoud.

Ik ben Stan, werk op Linux, heb geen ArcGIS en weinig programmeerervaring. Groepsgenoten werken deels op Windows met ArcGIS Pro. Schrijf alle teksten in de app en alle uitleg aan mij in het Nederlands. Leg keuzes kort uit en vraag akkoord bij de checkpoints.

BELANGRIJKSTE EIS: alles moet zonder programmeren aan te passen zijn. Kaarten invoegen, tekenen, tekst/afbeeldingen toevoegen en hoofdstukken maken gebeurt met de muis in de app.

## 1. Eindresultaat
1. Bewerken (alleen de groep): `npm run bewerk` start een lokale server; de app opent in bewerkmodus en slaat elke wijziging direct op in de projectmap.
2. Bekijken in de browser: dezelfde app, alleen-lezen, op GitHub Pages.
3. Downloaden: een zip die na uitpakken werkt door index.html te dubbelklikken (geen server). Data dus ingebakken in data.js (geen fetch van lokale bestanden, dat blokkeert bij file://). Achtergrondkaarten vragen internet; zonder internet blijven eigen lagen zichtbaar, met een melding.
4. Presenteren: presentatiemodus (volledig scherm, pijltjes/spatie voor volgend hoofdstuk, grote letters) + per hoofdstuk automatische screenshots als reserve (reserve.html) voor als de wifi uitvalt.
5. Werkt op laptop, beamer (1920x1080) en telefoon.

Inhoud vooraf: ALLEEN de basis. Geen thematische kaarten of eigen data. Wel: PDOK Luchtfoto (actueel) en PDOK BRT-Achtergrondkaart (kleur en grijs) met keuzeknop; startuitsnede op de Lochemse Berg (zoek op via PDOK Locatieserver); één leeg voorbeeldhoofdstuk. Zoek actuele PDOK-URL's op en controleer ze met GetCapabilities.

## 2. Kaarten invoegen (de kern)
Knop "+ Kaart toevoegen" en slepen-en-neerzetten op de kaart. De app herkent het type, zet de kaart zelf op de goede plek en zoomt ernaartoe:
- GeoJSON, KML, GPX: direct op de juiste plek
- Shapefile (.zip): direct (bijv. shpjs)
- GeoPackage (.gpkg): laagkeuze bij meerdere lagen (bijv. sql.js); als te zwaar, overleg met mij
- CSV/Excel met coördinaten: herkent x/y, lat/lon of RD-kolommen zelf, vraagt anders welke
- GeoTIFF: direct (bijv. geotiff.js)
- PNG/JPG met world file (.pgw/.jgw) of .aux.xml: direct
- Gewone afbeelding of screenshot (bijv. kaart uit een rapport): zie "Afbeelding plaatsen"
- PDF: pagina kiezen, wordt afbeelding (pdf.js), daarna plaatsen als afbeelding
- WMS/WMTS-link: plak link, app leest GetCapabilities en laat de laag kiezen uit een lijst
Coördinaten: herken RD New (EPSG:28992) automatisch en zet om (proj4). Lukt dat niet, laat kiezen uit RD New of WGS84.

Afbeelding plaatsen (georefereren), zo eenvoudig mogelijk:
1. Afbeelding verschijnt halfdoorzichtig over het huidige kaartbeeld, juiste verhoudingen.
2. Verschuiven, schalen en draaien met de muis (hoekgrepen, draaigreep) + transparantieschuif.
3. Nauwkeuriger: paspunten. Klik een punt in de afbeelding en hetzelfde punt op de kaart; bij 3+ paspunten berekent de app de beste passing (affiene transformatie).
4. "Vastzetten" slaat de plaatsing op; later opnieuw aan te passen.
Grote afbeeldingen automatisch verkleinen tot webgrootte (origineel bewaren).

## 3. Tekenen
Punten, lijnen, vlakken, rechthoeken, cirkels (bijv. Leaflet-Geoman). Verschuiven, punten verplaatsen, snappen, ongedaan maken/opnieuw (Ctrl+Z/Ctrl+Y). Elke vorm hoort bij een laag; kies de laag of maak ter plekke een nieuwe.

## 4. Informatie aan onderdelen koppelen
Klik op een onderdeel in bewerkmodus: rechts een infopaneel met titel; tekst met simpele teksteditor met knoppen (vet, cursief, lijstjes, links; geen Markdown typen); afbeeldingen (slepen, meerdere, onderschrift, vergroten bij klik); bron; eigen velden (zelf toevoegen, bijv. "GHG (cm-mv)", "MCA-score"). Velden uit ingevoegde bestanden verschijnen automatisch en zijn te hernoemen/verbergen. In bekijkmodus toont een klik een nette pop-up met dit alles.

## 5. Lagen en stijl
Lagenpaneel: aan/uit, hernoemen, groeperen ("Ondergrond", "Watersysteem", "Natuur", "Maatregelen"), volgorde verslepen, transparantie, stijl (kleur, lijndikte, vulling, puntsymbool, label) uit een kleurenblindvriendelijk palet. Kleuren op een veld (bijv. maatregelen op MCA-score, peilbuizen op EGV) met automatische kleurschaal. Per laag een bronveld (verplicht bij publiceren; komt in legenda en colofon). Legenda maakt zichzelf uit de zichtbare lagen.

## 6. Hoofdstukken
Links (telefoon: onder) de hoofdstukken, rechts de kaart. Bewerkmodus: "+ Hoofdstuk" (titel, tekst, eventueel afbeelding), "Huidig kaartbeeld vastleggen" (slaat uitsnede + zichtbare lagen op), hoofdstukken verslepen. Bekijkmodus: kaart vliegt per hoofdstuk naar de uitsnede en zet de juiste lagen aan.

## 7. Extra's
Meten (afstand, oppervlakte); muiscoördinaten in RD en WGS84; zoeken op plaats/adres (PDOK Locatieserver); export per laag naar GeoJSON en KML; knop Downloads in bekijkmodus (zip + alle lagen). LATER, alleen als ik erom vraag: MCA-weegpaneel (7 schuifjes die een maatregelenlaag live herkleuren op gewogen score + top 5). Houd er in de opzet rekening mee.

## 8. Opslag, samenwerken, publiceren
- Alles als gewone bestanden: project/kaart.json (lagen, stijlen, hoofdstukken, instellingen), project/lagen/*.geojson (één per laag), project/media/ (afbeeldingen, ingevoegde kaarten).
- npm run bewerk: kleine lokale Node-server, automatisch opslaan met melding "Opgeslagen".
- Samenwerken zonder git: lagen/hoofdstukken exporteren als pakket (.zip) dat een ander met slepen importeert.
- npm run publiceer: bouwt alleen-lezenversie in dist/ (data in data.js), maakt reserve-screenshots (Playwright), maakt lochemse-berg-kaart.zip en pusht naar GitHub.
- GitHub Actions: push naar main publiceert op GitHub Pages; een tag (bijv. v1.0) maakt een GitHub Release met de zip.
- README.md in het Nederlands, kort, met screenshots: installeren, bewerken, kaart invoegen, afbeelding plaatsen, tekenen, publiceren, pakket aanleveren.
Techniek (voorstel): gewone HTML/CSS/JS zonder groot framework, Leaflet 1.9.x; alle bibliotheken lokaal in vendor/ (geen CDN, zodat de zip werkt). Overzichtelijke, becommentarieerde code.
Vormgeving: rustig, professioneel, water en landschap; één hoofdkleur (bijv. diep blauwgroen), één steunkleur, één accent. Beamer-leesbaar: titels ≥28 px, tekst ≥17 px. Bovenin titel + knoppen Presenteren, Lagen, Downloads en (alleen lokaal) Bewerken. Toetsenbord en voldoende contrast.
Openbaarheid: vóór publiceren een checklist tonen: hebben alle lagen een bron; geen namen van grondeigenaren, adressen of perceelnummers; mag data van Vitens, waterschap of Arcadis openbaar?

## 9. Fasen (stop na elke fase, geef mij de link om te proberen, vraag akkoord; test met eigen testbestanden in test/, niet in project/)
1. Basis: controleer eerst of Node.js en git er zijn (leg installatie uit als niet). Projectstructuur, npm run bewerk, Leaflet met luchtfoto + BRT, lagenpaneel, opslaan naar project/.
2. Tekenen en infopaneel: punten/lijnen/vlakken, titel/tekst/afbeeldingen/eigen velden, stijl per laag, legenda.
3. Kaarten invoegen: alle bestandstypen, WMS/WMTS, omzetten coördinaten, afbeeldingen en PDF's plaatsen (slepen + paspunten).
4. Hoofdstukken en presentatiemodus.
5. Delen: alleen-lezenversie, zip, reserve-screenshots, GitHub Pages en Release (help mij stap voor stap met GitHub).
6. Afronden: README, pakketten export/import, meten, zoeken, testen op telefoonbreedte.

---

## Technische notities (bijgehouden tijdens de bouw)

Deze notities staan hier zodat een latere sessie niet opnieuw hoeft te zoeken.

### PDOK-diensten (gecontroleerd op 2026-11-30 via GetCapabilities)

**BRT Achtergrondkaart (WMTS 1.0.0)**
- GetCapabilities: `https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0?request=getcapabilities&service=wmts`
- Tegel-URL (let op: ander pad dan de GetCapabilities-URL!):
  `https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/{laag}/EPSG:3857/{z}/{x}/{y}.png`
- Lagen: `standaard` (kleur), `grijs`, `pastel`, `water`, `labels`
- TileMatrixSet voor WGS84/WebMercator: `EPSG:3857` (géén "GoogleMapsCompatible"-naam bij deze dienst)
- TileMatrix-niveaus: `00` t/m `19`, **twee cijfers met voorloopnul** (dus `{z}` moet met padStart(2,'0') worden opgevuld, Leaflet doet dat niet automatisch)
- Formaat: image/png

**Luchtfoto Actueel (WMTS 1.0.0, "Landelijke Voorziening Beeldmateriaal")**
- GetCapabilities: `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0?request=GetCapabilities&service=wmts`
- Tegel-URL: `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg`
- Gebruikte laag: `Actueel_orthoHR` (8cm RGB, altijd het actuele jaar; `Actueel_ortho25` is de lichtere 25cm-variant)
- TileMatrix-niveaus: `00` t/m `21`, ook twee cijfers met voorloopnul
- Formaat: image/jpeg

### Startlocatie Lochemse Berg
- Via OpenStreetMap Nominatim (natural=peak, node): **52.1417671, 6.4284834**
- PDOK Locatieserver vond "Lochemse Berg" niet via vrije tekst-zoek (geeft alleen "Berg en Dal"-treffers); voor de live zoekfunctie in de app (fase 7) dus goed testen en eventueel een specifiekere query/type-filter gebruiken.

### Keuzes fase 1
- Lokale bewerk-server: Node + Express (alleen devserver, geen invloed op de front-end die framework-vrij blijft), endpoints `GET/POST /api/kaart` lezen/schrijven `project/kaart.json`.
- Bewerkmodus wordt automatisch herkend: de app probeert `/api/kaart` op te halen; lukt dat, dan is er een lokale server en schakelt de app bewerken in. Lukt dat niet (bijv. op GitHub Pages of bij het ingepakte zip-bestand), dan is de app alleen-lezen.
- Leaflet-bibliotheek lokaal in `vendor/leaflet/` (gekopieerd uit het npm-pakket, geen CDN) zodat de latere zip-download zonder internet werkt voor de UI (achtergrondkaarten blijven wel internet nodig hebben, dat is inherent aan PDOK).
