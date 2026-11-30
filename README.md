# Sponslandschap Lochemse Berg

Interactieve kaart met ingebouwde editor voor het sponslandschap-onderzoek rond de
Lochemse Berg (Van Hall Larenstein). Zie `OPDRACHT.md` voor de volledige opdracht.

## Bewerken

```
npm install
npm run bewerk
```

Open daarna http://localhost:8420/ in de browser. Wijzigingen worden automatisch
opgeslagen in `project/kaart.json`.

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
   internet nodig; eigen lagen blijven altijd zichtbaar).
5. Pusht naar GitHub (als daar een koppeling mee is).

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
   git tag v1.0
   git push origin v1.0
   ```
   GitHub Actions maakt dan automatisch een Release met `lochemse-berg-kaart.zip` erin.

## Overig

Meer uitleg (kaart invoegen, afbeelding plaatsen, tekenen, pakket aanleveren) volgt
in een latere fase.
