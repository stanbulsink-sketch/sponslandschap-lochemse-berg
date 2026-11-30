// Infopaneel: titel, tekst, afbeeldingen, bron en eigen velden koppelen aan een getekend onderdeel.
// Wordt rechts getoond in bewerkmodus; in bekijkmodus gebruikt lagen.js een gewone Leaflet-popup.

(function () {
  let huidigeFeature = null;
  let huidigeLaagId = null;

  function sluiten() {
    document.getElementById('infopaneel').hidden = true;
    huidigeFeature = null;
    huidigeLaagId = null;
  }

  function open(feature, laagId) {
    if (!feature.properties) feature.properties = nieuweFeatureEigenschappen();
    huidigeFeature = feature;
    huidigeLaagId = laagId;
    const p = feature.properties;

    document.getElementById('infopaneel-titel').value = p.titel || '';
    document.getElementById('infopaneel-tekst').innerHTML = p.tekst || '';
    document.getElementById('infopaneel-bron').value = p.bron || '';

    verversAfbeeldingenLijst();
    verversVeldenLijst();

    document.getElementById('infopaneel').hidden = false;
  }

  function opslaanVeld(naam, waarde) {
    if (!huidigeFeature) return;
    huidigeFeature.properties[naam] = waarde;
    App.slaOp();
  }

  function verversAfbeeldingenLijst() {
    const container = document.getElementById('infopaneel-afbeeldingen-lijst');
    container.innerHTML = '';
    const afbeeldingen = huidigeFeature.properties.afbeeldingen || (huidigeFeature.properties.afbeeldingen = []);
    afbeeldingen.forEach((afb, index) => {
      const kaartje = document.createElement('div');
      kaartje.className = 'afbeelding-kaart';

      const img = document.createElement('img');
      img.src = afb.pad;
      img.alt = afb.onderschrift || '';
      img.addEventListener('click', () => toonLightbox(afb.pad, afb.onderschrift));
      kaartje.appendChild(img);

      const onderschriftVeld = document.createElement('input');
      onderschriftVeld.type = 'text';
      onderschriftVeld.placeholder = 'Onderschrift';
      onderschriftVeld.value = afb.onderschrift || '';
      onderschriftVeld.addEventListener('change', () => { afb.onderschrift = onderschriftVeld.value; App.slaOp(); });
      kaartje.appendChild(onderschriftVeld);

      const verwijderKnop = document.createElement('button');
      verwijderKnop.type = 'button';
      verwijderKnop.className = 'icoonknop';
      verwijderKnop.textContent = '×';
      verwijderKnop.title = 'Afbeelding verwijderen';
      verwijderKnop.addEventListener('click', () => {
        afbeeldingen.splice(index, 1);
        verversAfbeeldingenLijst();
        App.slaOp();
      });
      kaartje.appendChild(verwijderKnop);

      container.appendChild(kaartje);
    });
  }

  function verversVeldenLijst() {
    const container = document.getElementById('infopaneel-velden-lijst');
    container.innerHTML = '';
    const velden = huidigeFeature.properties.velden || (huidigeFeature.properties.velden = {});
    for (const naam of Object.keys(velden)) container.appendChild(maakVeldRij(naam, velden));
  }

  function maakVeldRij(naam, velden) {
    const rij = document.createElement('div');
    rij.className = 'veld-rij';

    const naamVeld = document.createElement('input');
    naamVeld.type = 'text';
    naamVeld.value = naam;
    naamVeld.placeholder = 'Veldnaam';

    const waardeVeld = document.createElement('input');
    waardeVeld.type = 'text';
    waardeVeld.value = velden[naam];
    waardeVeld.placeholder = 'Waarde';
    waardeVeld.addEventListener('change', () => {
      velden[naamVeld.value.trim() || naam] = waardeVeld.value;
      App.slaOp();
      App.lagen.renderLaag(huidigeLaagId);
    });

    naamVeld.addEventListener('change', () => {
      const nieuweNaam = naamVeld.value.trim();
      if (!nieuweNaam || nieuweNaam === naam) { naamVeld.value = naam; return; }
      delete velden[naam];
      velden[nieuweNaam] = waardeVeld.value;
      naam = nieuweNaam;
      App.slaOp();
      App.lagen.renderLaag(huidigeLaagId);
      App.lagen.ververs();
    });

    const verwijderKnop = document.createElement('button');
    verwijderKnop.type = 'button';
    verwijderKnop.className = 'icoonknop';
    verwijderKnop.textContent = '×';
    verwijderKnop.title = 'Veld verwijderen';
    verwijderKnop.addEventListener('click', () => {
      delete velden[naam];
      verversVeldenLijst();
      App.slaOp();
      App.lagen.renderLaag(huidigeLaagId);
      App.lagen.ververs();
    });

    rij.append(naamVeld, waardeVeld, verwijderKnop);
    return rij;
  }

  function veldToevoegen() {
    if (!huidigeFeature) return;
    const velden = huidigeFeature.properties.velden || (huidigeFeature.properties.velden = {});
    let naam = 'Nieuw veld';
    let i = 2;
    while (velden[naam] !== undefined) { naam = 'Nieuw veld ' + i; i++; }
    velden[naam] = '';
    verversVeldenLijst();
    App.slaOp();
  }

  // --- Afbeeldingen: client-side verkleinen en naar de server sturen ---

  function verwerkAfbeelding(bestand) {
    return new Promise((resolve, reject) => {
      const lezer = new FileReader();
      lezer.onerror = reject;
      lezer.onload = () => {
        const img = new Image();
        img.onload = () => {
          if (img.width <= 1600) { resolve(lezer.result); return; }
          const schaal = 1600 / img.width;
          const canvas = document.createElement('canvas');
          canvas.width = 1600;
          canvas.height = Math.round(img.height * schaal);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = reject;
        img.src = lezer.result;
      };
      lezer.readAsDataURL(bestand);
    });
  }

  async function voegAfbeeldingenToe(bestanden) {
    if (!huidigeFeature) return;
    for (const bestand of bestanden) {
      if (!bestand.type.startsWith('image/')) continue;
      try {
        const dataUrl = await verwerkAfbeelding(bestand);
        const respons = await fetch('/api/media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bestandsnaam: bestand.name, dataUrl })
        });
        const resultaat = await respons.json();
        if (resultaat.pad) {
          huidigeFeature.properties.afbeeldingen.push({ pad: resultaat.pad, onderschrift: '' });
          verversAfbeeldingenLijst();
          App.slaOp();
        }
      } catch (fout) {
        console.error('Afbeelding uploaden mislukt:', fout);
      }
    }
  }

  // --- Lightbox (werkt ook voor popup-afbeeldingen in bekijkmodus) ---

  function toonLightbox(src, bijschrift) {
    document.getElementById('lightbox-afbeelding').src = src;
    document.getElementById('lightbox-bijschrift').textContent = bijschrift || '';
    document.getElementById('lightbox').hidden = false;
  }

  function sluitLightbox() {
    document.getElementById('lightbox').hidden = true;
  }

  function init() {
    document.getElementById('infopaneel-sluiten').addEventListener('click', sluiten);
    document.getElementById('infopaneel-titel').addEventListener('input', (e) => opslaanVeld('titel', e.target.value));
    document.getElementById('infopaneel-bron').addEventListener('input', (e) => opslaanVeld('bron', e.target.value));
    document.getElementById('infopaneel-tekst').addEventListener('input', (e) => opslaanVeld('tekst', e.target.innerHTML));

    document.querySelectorAll('.teksteditor-knoppen button').forEach((knop) => {
      knop.addEventListener('click', () => {
        const cmd = knop.dataset.cmd;
        const tekstveld = document.getElementById('infopaneel-tekst');
        tekstveld.focus();
        if (cmd === 'createLink') {
          const url = prompt('Naar welke link moet dit verwijzen?');
          if (url) document.execCommand(cmd, false, url);
        } else {
          document.execCommand(cmd, false, null);
        }
        opslaanVeld('tekst', tekstveld.innerHTML);
      });
    });

    const dropzone = document.getElementById('infopaneel-dropzone');
    const bestandsinvoer = document.getElementById('infopaneel-bestandsinvoer');
    dropzone.addEventListener('click', () => bestandsinvoer.click());
    bestandsinvoer.addEventListener('change', () => { voegAfbeeldingenToe(bestandsinvoer.files); bestandsinvoer.value = ''; });
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('sleep-doel'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('sleep-doel'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('sleep-doel');
      voegAfbeeldingenToe(e.dataTransfer.files);
    });

    document.getElementById('infopaneel-veld-toevoegen').addEventListener('click', veldToevoegen);
    document.getElementById('lightbox-sluiten').addEventListener('click', sluitLightbox);
    document.getElementById('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') sluitLightbox(); });

    // Afbeeldingen in een bekijkmodus-popup zijn ook aanklikbaar (zie popupHtml in lagen.js).
    document.addEventListener('click', (e) => {
      const img = e.target.closest('[data-lightbox-src]');
      if (img) toonLightbox(img.dataset.lightboxSrc, img.dataset.lightboxBijschrift);
    });
  }

  App.infopaneel = { init, open, sluiten };
})();
