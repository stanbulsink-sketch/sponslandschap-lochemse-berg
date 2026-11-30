// "+ Kaart toevoegen" en slepen-en-neerzetten: herkent het bestandstype en zet het om
// naar een nieuwe laag (vormen) of een geplaatste afbeelding (raster).

(function () {
  function basisnaam(bestandsnaam) {
    return bestandsnaam.replace(/\.[^.]+$/, '');
  }

  function extensie(bestandsnaam) {
    const stukken = bestandsnaam.split('.');
    return stukken.length > 1 ? stukken.pop().toLowerCase() : '';
  }

  // --- Klein venster: vraag RD New of WGS84 als dat niet vanzelf te zien is ---
  function vraagCoordinaatstelsel(bestandsnaam) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.innerHTML = `
        <div class="modal">
          <h2>In welk coördinatenstelsel?</h2>
          <p>De coördinaten in <strong>${escapeHtml(bestandsnaam)}</strong> zijn niet automatisch te herkennen.</p>
          <div class="modal-knoppen">
            <button type="button" class="knop knop-licht" data-stelsel="WGS84">WGS84 (lat/lon)</button>
            <button type="button" class="knop knop-accent" data-stelsel="RD">RD New (EPSG:28992)</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.querySelectorAll('[data-stelsel]').forEach((knop) => {
        knop.addEventListener('click', () => { overlay.remove(); resolve(knop.dataset.stelsel); });
      });
    });
  }

  async function reprojecteerIndienNodig(geojson, bestandsnaam) {
    let stelsel = bepaalCoordinaatstelsel(geojson);
    if (stelsel === 'onbekend') stelsel = await vraagCoordinaatstelsel(bestandsnaam);
    if (stelsel === 'RD') transformeerCoordinaten(geojson, rdNaarWgs84);
    return geojson;
  }

  // --- CSV-kolommen kiezen als dat niet vanzelf lukt ---
  function vraagCsvKolommen(kolommen, bestandsnaam) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      const opties = kolommen.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');
      overlay.innerHTML = `
        <div class="modal">
          <h2>Welke kolommen zijn de coördinaten?</h2>
          <p>Kon in <strong>${escapeHtml(bestandsnaam)}</strong> niet automatisch x/y- of lat/lon-kolommen vinden.</p>
          <label class="veld-label">X / lengtegraad-kolom<select class="csv-x-kolom">${opties}</select></label>
          <label class="veld-label">Y / breedtegraad-kolom<select class="csv-y-kolom">${opties}</select></label>
          <div class="modal-knoppen">
            <button type="button" class="knop knop-licht" data-actie="annuleren">Annuleren</button>
            <button type="button" class="knop knop-accent" data-actie="ok">Verder</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.querySelector('[data-actie="annuleren"]').addEventListener('click', () => { overlay.remove(); resolve(null); });
      overlay.querySelector('[data-actie="ok"]').addEventListener('click', () => {
        const xKolom = overlay.querySelector('.csv-x-kolom').value;
        const yKolom = overlay.querySelector('.csv-y-kolom').value;
        overlay.remove();
        resolve({ xKolom, yKolom });
      });
    });
  }

  // --- World file (.pgw/.jgw/.wld) lezen: 6 getallen, één per regel ---
  function parseWorldFile(tekst) {
    const getallen = tekst.trim().split(/\s+/).map(Number);
    if (getallen.length < 6 || getallen.some(Number.isNaN)) return null;
    const [a, d, b, e, c, f] = getallen;
    return { a, b, c, d, e, f };
  }

  function worldFileHoekpunten(wf, breedtePx, hoogtePx) {
    const linksboven = [wf.c, wf.f];
    const rechtsboven = [wf.c + wf.a * breedtePx, wf.f + wf.b * breedtePx];
    const linksonder = [wf.c + wf.d * hoogtePx, wf.f + wf.e * hoogtePx];
    return { linksboven, rechtsboven, linksonder };
  }

  async function puntNaarWgs84LatLng(punt, bestandsnaam) {
    let stelsel = lijktOpWgs84(punt) ? 'WGS84' : (lijktOpRd(punt) ? 'RD' : 'onbekend');
    if (stelsel === 'onbekend') stelsel = await vraagCoordinaatstelsel(bestandsnaam);
    const [x, y] = stelsel === 'RD' ? rdNaarWgs84(punt) : punt;
    return [y, x]; // [lat, lng]
  }

  // --- Dispatch per bestandstype ---

  async function verwerkGeoJSON(bestand) {
    const fc = await leesGeoJSON(bestand);
    await reprojecteerIndienNodig(fc, bestand.name);
    App.lagen.nieuweLaagMetFeatures(basisnaam(bestand.name), 'Ingevoegd', fc);
  }

  async function verwerkKmlOfGpx(bestand, isGpx) {
    const fc = isGpx ? await leesGpx(bestand) : await leesKml(bestand);
    App.lagen.nieuweLaagMetFeatures(basisnaam(bestand.name), 'Ingevoegd', fc);
  }

  async function verwerkShapefile(bestand) {
    const lagen = await leesShapefile(bestand);
    for (const { naam, geojson } of lagen) {
      await reprojecteerIndienNodig(geojson, bestand.name);
      App.lagen.nieuweLaagMetFeatures(naam || basisnaam(bestand.name), 'Ingevoegd', geojson);
    }
  }

  async function verwerkCsv(bestand) {
    const { kolommen, rijen } = await leesCsvRuw(bestand);
    if (!rijen.length) { alert(`Geen rijen gevonden in ${bestand.name}.`); return; }
    let kolomKeuze = herkenCoordinaatkolommen(kolommen);
    if (!kolomKeuze) {
      kolomKeuze = await vraagCsvKolommen(kolommen, bestand.name);
      if (!kolomKeuze) return;
    }
    const fc = csvNaarFeatureCollection(rijen, kolomKeuze.xKolom, kolomKeuze.yKolom);
    await reprojecteerIndienNodig(fc, bestand.name);
    App.lagen.nieuweLaagMetFeatures(basisnaam(bestand.name), 'Ingevoegd', fc);
  }

  async function verwerkAfbeelding(bestand, metgezellen) {
    const basis = basisnaam(bestand.name);
    const worldFileBestand = metgezellen.find((f) => basisnaam(f.name) === basis && ['pgw', 'jgw', 'wld'].includes(extensie(f.name)));
    if (!worldFileBestand) {
      await App.georeferentie.plaatsNieuweAfbeelding(bestand, { naam: basis, groep: 'Ondergrond', bronBestandsnaam: bestand.name });
      return;
    }
    const wfTekst = await leesBestandAlsTekst(worldFileBestand);
    const wf = parseWorldFile(wfTekst);
    if (!wf) {
      alert(`Het world file bij ${bestand.name} kon niet gelezen worden; de afbeelding wordt handmatig geplaatst.`);
      await App.georeferentie.plaatsNieuweAfbeelding(bestand, { naam: basis, groep: 'Ondergrond', bronBestandsnaam: bestand.name });
      return;
    }
    const afmeting = await nieuweAfbeeldingsAfmeting(bestand);
    const ruweHoeken = worldFileHoekpunten(wf, afmeting.breedte, afmeting.hoogte);
    const hoekpunten = {
      linksboven: await puntNaarWgs84LatLng(ruweHoeken.linksboven, bestand.name),
      rechtsboven: await puntNaarWgs84LatLng(ruweHoeken.rechtsboven, bestand.name),
      linksonder: await puntNaarWgs84LatLng(ruweHoeken.linksonder, bestand.name)
    };
    await App.georeferentie.plaatsDirect(bestand, hoekpunten, { naam: basis, groep: 'Ondergrond', bronBestandsnaam: bestand.name });
  }

  function nieuweAfbeeldingsAfmeting(bestand) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(bestand);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve({ breedte: img.naturalWidth, hoogte: img.naturalHeight }); };
      img.onerror = reject;
      img.src = url;
    });
  }

  async function verwerkPdf(bestand) {
    await App.pdfPlaatsen.voegPdfToe(bestand);
  }

  function nogNietOndersteund(naam, uitleg) {
    alert(`${naam} wordt nog niet ondersteund.\n\n${uitleg}`);
  }

  async function verwerkBestand(bestand, alleBestanden) {
    const ext = extensie(bestand.name);
    try {
      if (ext === 'geojson' || ext === 'json') return await verwerkGeoJSON(bestand);
      if (ext === 'kml') return await verwerkKmlOfGpx(bestand, false);
      if (ext === 'gpx') return await verwerkKmlOfGpx(bestand, true);
      if (ext === 'zip') {
        if (await App.pakket.isPakketZip(bestand)) return await App.pakket.importeerPakket(bestand);
        return await verwerkShapefile(bestand);
      }
      if (ext === 'csv') return await verwerkCsv(bestand);
      if (['png', 'jpg', 'jpeg'].includes(ext)) return await verwerkAfbeelding(bestand, alleBestanden);
      if (ext === 'pdf') return await verwerkPdf(bestand);
      if (['pgw', 'jgw', 'wld', 'xml'].includes(ext)) return; // hoort bij een afbeelding, apart al verwerkt
      if (ext === 'gpkg') {
        nogNietOndersteund('GeoPackage (.gpkg)',
          'Dit vraagt een extra zware bibliotheek (sql.js, ±1MB) om te kunnen lezen. ' +
          'Exporteer de laag in QGIS/ArcGIS liever als Shapefile (.zip) of GeoJSON, of zeg het als je wilt dat dit alsnog wordt toegevoegd.');
        return;
      }
      if (['xlsx', 'xls'].includes(ext)) {
        nogNietOndersteund('Excel-bestanden', 'Sla het rijtje liever op als .csv, of zeg het als je wilt dat Excel ook wordt ondersteund.');
        return;
      }
      if (['tif', 'tiff'].includes(ext)) {
        nogNietOndersteund('GeoTIFF', 'Zeg het als je dit wilt laten toevoegen; voorlopig kan een GeoTIFF het makkelijkst als PNG/JPG + world file worden aangeleverd.');
        return;
      }
      alert(`Bestandstype ".${ext}" van "${bestand.name}" wordt niet herkend.`);
    } catch (fout) {
      console.error(fout);
      alert(`Inlezen van ${bestand.name} is mislukt: ${fout.message}`);
    }
  }

  async function verwerkBestanden(bestandenLijst) {
    const bestanden = Array.from(bestandenLijst);
    // World files en .aux.xml horen bij een gelijknamige afbeelding; verwerk daarom
    // eerst de "hoofdbestanden" en geef de rest mee als mogelijke metgezellen.
    const hoofdbestanden = bestanden.filter((f) => !['pgw', 'jgw', 'wld', 'xml'].includes(extensie(f.name)));
    for (const bestand of hoofdbestanden) {
      await verwerkBestand(bestand, bestanden);
    }
  }

  function initKnopEnDropzone() {
    const knop = document.getElementById('kaart-toevoegen-knop');
    const invoer = document.getElementById('kaart-toevoegen-invoer');
    knop.addEventListener('click', () => invoer.click());
    invoer.addEventListener('change', () => { verwerkBestanden(invoer.files); invoer.value = ''; });

    const kaartEl = document.getElementById('kaart');
    const dropoverlay = document.getElementById('kaart-dropoverlay');
    let dragTeller = 0;
    kaartEl.addEventListener('dragenter', (e) => {
      if (!Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
      dragTeller++;
      dropoverlay.hidden = false;
    });
    kaartEl.addEventListener('dragover', (e) => { e.preventDefault(); });
    kaartEl.addEventListener('dragleave', () => {
      dragTeller = Math.max(0, dragTeller - 1);
      if (dragTeller === 0) dropoverlay.hidden = true;
    });
    kaartEl.addEventListener('drop', (e) => {
      e.preventDefault();
      dragTeller = 0;
      dropoverlay.hidden = true;
      if (e.dataTransfer.files.length) verwerkBestanden(e.dataTransfer.files);
    });
  }

  App.kaartenInvoegen = { init: initKnopEnDropzone };
})();
