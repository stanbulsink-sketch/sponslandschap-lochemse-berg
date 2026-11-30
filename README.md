# Sponslandschap Lochemse Berg

Interactieve kaart met ingebouwde editor voor het sponslandschap-onderzoek rond de
Lochemse Berg (Van Hall Larenstein). Geen programmeerkennis nodig: kaarten invoegen,
tekenen, teksten en hoofdstukken gaan allemaal met de muis in de app zelf.
Zie `OPDRACHT.md` voor de volledige opdracht.

- **Live kaart (alleen-lezen):** https://stanbulsink-sketch.github.io/sponslandschap-lochemse-berg/
- **Downloadbare zip** (werkt zonder internet/server): zie de nieuwste
  [Release](https://github.com/stanbulsink-sketch/sponslandschap-lochemse-berg/releases)

## Installeren

Nodig: [Node.js](https://nodejs.org/) (18 of hoger) en git. Beide staan er al als je dit
leest via een werkende installatie; voor een nieuwe computer:

```
git clone https://github.com/stanbulsink-sketch/sponslandschap-lochemse-berg.git
cd sponslandschap-lochemse-berg
npm install
```

`npm install` kopieert ook meteen alle bibliotheken (Leaflet e.d.) naar `vendor/`.

## Bewerken

```
npm run bewerk
```

![Bewerkmodus: kaart, lagenpaneel en hoofdstukken](readme-media/bewerken.png)

Open daarna http://localhost:8420/ in de browser. De app herkent zelf dat de lokale
server draait en schakelt bewerken in (oranje "Bewerkmodus"-label rechtsboven). Elke
wijziging - een vorm tekenen, een hoofdstuk aanpassen, een laag een andere kleur geven -
wordt na een halve seconde automatisch opgeslagen in `project/kaart.json` (melding
"Opgeslagen" rechtsonder). Zonder deze lokale server (bijv. op GitHub Pages of in de
zip) opent de app automatisch read-only.

## Kaart invoegen

Sleep een bestand op de kaart, of klik "+ Kaart toevoegen" in het lagenpaneel. De app
herkent het bestandstype zelf en zet de laag op de juiste plek:

![Een bestand slepen op de kaart](readme-media/kaart-toevoegen.png)

- **GeoJSON, KML, GPX, Shapefile (.zip), CSV**: direct ingeladen als nieuwe laag.
  RD New (EPSG:28992) wordt automatisch herkend en omgezet naar WGS84; bij twijfel
  vraagt de app welk stelsel het is, en bij CSV welke kolommen de coördinaten zijn.
- **PDF**: kies een pagina, die wordt als afbeelding geplaatst (zie hieronder).
- **GeoPackage, Excel, GeoTIFF en WMS/WMTS-koppelingen** zijn (nog) niet ondersteund -
  exporteer die liever als Shapefile, GeoJSON of CSV.

## Afbeelding plaatsen (georefereren)

Een gewone afbeelding, kaartuitsnede of PDF-pagina plaats je zo:

![Afbeelding georefereren: hoekgrepen, draaigreep en paspunten](readme-media/afbeelding-plaatsen.png)

1. De afbeelding verschijnt halfdoorzichtig over de kaart. Sleep hem naar de juiste
   plek (middelste greep), schaal met een van de hoekgrepen, of draai met de losse
   draaigreep erboven.
2. Nauwkeuriger: klik "Nauwkeuriger: paspunten…", klik een herkenbaar punt in de
   afbeelding en daarna hetzelfde punt op de kaart (minstens 3×). De app berekent dan
   zelf de beste passing.
3. Klik "Vastzetten" om de plaatsing op te slaan. Via het tandwiel-icoon bij de laag
   kan de plaatsing later altijd opnieuw.

Grote afbeeldingen worden automatisch verkleind tot webformaat.

## Tekenen

Met de tekenknoppen linksboven op de kaart (Leaflet-Geoman) teken je punten, lijnen,
vlakken, rechthoeken en cirkels - inclusief snappen en Ctrl+Z/Ctrl+Y:

![Een getekende laag met stijl-editor open](readme-media/tekenen.png)

Elke vorm hoort bij een laag (kies een bestaande of maak er met "+ Nieuwe laag…" een
nieuwe aan). Klik op het tandwiel-icoon naast een laag voor de stijl: kleur (uit een
kleurenblindvriendelijk palet), lijndikte, transparantie, puntsymbool en een veld als
label op de kaart. Klik op een getekend onderdeel voor het infopaneel (titel, opgemaakte
tekst, afbeeldingen, bron en eigen velden als "MCA-score"). De legenda rechtsonder
houdt zichzelf bij.

## Hoofdstukken en presenteren

In het paneel "Hoofdstukken" maak je er met "+ Hoofdstuk" een aan (titel, tekst,
eventueel een afbeelding) en leg je met "Huidig kaartbeeld vastleggen" de uitsnede en
zichtbare lagen vast. De knop "Presenteren" opent een volledig-scherm presentatiemodus
met grote letters; navigeer met de pijltjestoetsen, spatie, of de pijlknoppen, en sluit
af met Escape.

## Extra: meten, coördinaten en zoeken

- **Meten** (linksboven, onder de tekenknoppen): afstand (📏) of oppervlakte (⬟). Klik
  punten, rond af met dubbelklik of Enter, Escape annuleert.
- **Coördinaten**: linksonder staat de muispositie in zowel RD New als WGS84.
- **Zoeken** (rechtsboven): zoek op adres of plaatsnaam via de PDOK Locatieserver. Let
  op: een informele naam als "de Lochemse Berg" zelf staat niet in die dienst - zoek op
  een nabijgelegen straat of plaatsnaam (bijv. "Lochemseweg, Barchem").

De app werkt ook op een telefoonbreedte: de hoofdstukken verschijnen dan onder de kaart
in plaats van ernaast.

## Pakket aanleveren (samenwerken zonder git)

Werkt een groepsgenoot liever niet met git? Exporteer de lagen en hoofdstukken dan als
pakket:

![De Samenwerken-sectie met de exportknop](readme-media/pakket-aanleveren.png)

Klik "Pakket exporteren (.zip)" - dit maakt een zip met alle lagen, hoofdstukken én hun
afbeeldingen. De ander (of jijzelf op een andere computer) sleept dat zip-bestand
vervolgens gewoon op de kaart, net als elk ander bestand: de inhoud wordt toegevoegd
aan de bestaande lagen en hoofdstukken, zonder iets te overschrijven.

## Publiceren (GitHub Pages + downloadbare zip)

```
npm run publiceer
```

Dit script:
1. Vraagt een korte openbaarheidscheck (bron per laag, geen privégegevens).
2. Bouwt een alleen-lezenversie in `dist/`.
3. Maakt reserve-schermafbeeldingen per hoofdstuk (`dist/reserve.html`), voor als het
   wifi uitvalt tijdens een presentatie.
4. Maakt `lochemse-berg-kaart.zip` - werkt na uitpakken door `index.html` te
   dubbelklikken, zonder server of internet (de PDOK-achtergrondkaarten hebben wel
   internet nodig; eigen lagen blijven altijd zichtbaar, met een melding).
5. Pusht naar GitHub (als daar een koppeling mee is) - dat publiceert automatisch op
   GitHub Pages.

![De gepubliceerde kaart op GitHub Pages](readme-media/publiceren.png)

### De koppeling met GitHub opzetten (eenmalig)

1. Maak op [github.com](https://github.com/new) een nieuwe, **publieke** repository
   (GitHub Pages is op gratis accounts alleen gratis voor publieke repositories).
2. Koppel deze map eraan:
   ```
   git remote add origin https://github.com/<gebruikersnaam>/<repo-naam>.git
   git push -u origin main
   ```
3. Zet in de instellingen van de repository (**Settings → Pages**) de bron op
   **GitHub Actions**. Na de volgende push verschijnt de site vanzelf op
   `https://<gebruikersnaam>.github.io/<repo-naam>/`.
4. Voor een downloadbare release met de zip erbij: maak een tag en push die:
   ```
   git tag v1.1
   git push origin v1.1
   ```
   GitHub Actions maakt dan automatisch een Release met `lochemse-berg-kaart.zip` erin.

## Projectstructuur

```
project/kaart.json   alle inhoud: lagen (incl. vormen), stijlen, hoofdstukken
project/media/       geüploade afbeeldingen en geplaatste kaarten
src/                  de app zelf (HTML/CSS/JS, geen build-stap)
server/               lokale bewerkserver (npm run bewerk)
scripts/              bouw-, publiceer- en vendor-scripts
test/                 eigen testbestanden (nooit in project/)
```

Let op: alle laaginhoud staat in dit ene `project/kaart.json`-bestand, niet (zoals het
oorspronkelijke plan in `OPDRACHT.md` noemt) als losse `project/lagen/*.geojson`-
bestanden per laag. Dat is eenvoudiger te synchroniseren en te back-uppen. Exporteren
van een losse laag naar GeoJSON/KML, en de algemene "Downloads"-knop met alle lagen in
één zip, zijn (nog) niet gebouwd - zeg het als je dat alsnog wilt.
