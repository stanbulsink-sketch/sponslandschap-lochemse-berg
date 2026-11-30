// Beheer van eigen lagen: tekenen (Leaflet-Geoman), stijl, legenda, lagenpaneel en ongedaan maken/opnieuw.
// Verwacht dat app.js vooraf window.App.kaart en window.App.kaartData heeft gezet.

(function () {
  const leafletLagen = {}; // laagId -> L.geoJSON laaggroep op de kaart
  let actieveLaagId = null;
  let legendaControl = null;

  function vind(laagId) {
    return App.kaartData.lagen.find((l) => l.id === laagId);
  }

  function nieuweLaag(naam, groep) {
    const laag = {
      id: genereerId('laag'),
      naam: naam || 'Nieuwe laag',
      groep: groep || 'Maatregelen',
      zichtbaar: true,
      transparantie: 1,
      stijl: {
        kleur: volgendeKleur(App.kaartData.lagen.length),
        lijndikte: 3,
        vulling: true,
        vulOpacity: 0.35,
        puntvorm: 'cirkel',
        puntgrootte: 10,
        label: null
      },
      bron: '',
      features: { type: 'FeatureCollection', features: [] }
    };
    App.kaartData.lagen.push(laag);
    renderLaag(laag.id);
    ververs();
    App.slaOp();
    pushSnapshot();
    return laag;
  }

  // Maakt een nieuwe laag met al ingeladen vormen (bijv. uit een geïmporteerd bestand) en
  // zoomt de kaart ernaartoe. Gebruikt door kaarten-invoegen.js.
  function nieuweLaagMetFeatures(naam, groep, featureCollection) {
    const laag = nieuweLaag(naam, groep);
    laag.features = featureCollection;
    renderLaag(laag.id);
    ververs();
    App.slaOp();
    pushSnapshot();
    const tijdelijkeLaag = L.geoJSON(featureCollection);
    if (featureCollection.features.length) App.kaart.fitBounds(tijdelijkeLaag.getBounds().pad(0.15));
    return laag;
  }

  // Maakt een nieuwe rasterlaag (geplaatste afbeelding/PDF-pagina). `raster` bevat
  // { pad, breedtePx, hoogtePx, hoekpunten }, zie georeferentie.js.
  function nieuweRasterLaag(naam, groep, raster) {
    const laag = {
      id: genereerId('laag'),
      naam: naam || 'Geplaatste afbeelding',
      groep: groep || 'Ondergrond',
      zichtbaar: true,
      transparantie: 1,
      type: 'raster',
      bron: '',
      raster
    };
    App.kaartData.lagen.push(laag);
    renderLaag(laag.id);
    ververs();
    App.slaOp();
    pushSnapshot();
    const hoeken = [raster.hoekpunten.linksboven, raster.hoekpunten.rechtsboven, raster.hoekpunten.linksonder];
    App.kaart.fitBounds(L.latLngBounds(hoeken).pad(0.15));
    return laag;
  }

  // Werkt de plaatsing (hoekpunten) van een bestaande rasterlaag bij, bijv. na het
  // opnieuw plaatsen via georeferentie.js.
  function werkRasterPlaatsingBij(laagId, hoekpunten) {
    const laag = vind(laagId);
    if (!laag || laag.type !== 'raster') return;
    laag.raster.hoekpunten = hoekpunten;
    if (leafletLagen[laagId]) leafletLagen[laagId].setHoekpunten(hoekpunten);
    App.slaOp();
    pushSnapshot();
  }

  function verwijderLaag(laagId) {
    const laag = vind(laagId);
    if (!laag) return;
    const aantal = laag.type === 'raster' ? 0 : laag.features.features.length;
    const melding = aantal
      ? `Laag "${laag.naam}" en de ${aantal} vorm(en) erin verwijderen? Dit kan ongedaan gemaakt worden met Ctrl+Z.`
      : `Laag "${laag.naam}" verwijderen? Dit kan ongedaan gemaakt worden met Ctrl+Z.`;
    if (!confirm(melding)) return;
    if (leafletLagen[laagId]) {
      App.kaart.removeLayer(leafletLagen[laagId]);
      delete leafletLagen[laagId];
    }
    App.kaartData.lagen = App.kaartData.lagen.filter((l) => l.id !== laagId);
    if (actieveLaagId === laagId) {
      const over = tekenbareLagen();
      actieveLaagId = over.length ? over[0].id : null;
    }
    ververs();
    App.slaOp();
    pushSnapshot();
  }

  // --- Weergave op de kaart ---

  function popupHtml(feature) {
    const p = feature.properties || {};
    let html = '<div class="kaart-popup">';
    if (p.titel) html += '<h3>' + escapeHtml(p.titel) + '</h3>';
    if (p.tekst) html += '<div class="popup-tekst">' + p.tekst + '</div>';
    if (p.afbeeldingen && p.afbeeldingen.length) {
      html += '<div class="popup-afbeeldingen">';
      for (const afb of p.afbeeldingen) {
        html += '<figure><img src="' + escapeHtml(afb.pad) + '" data-lightbox-src="' + escapeHtml(afb.pad) + '" data-lightbox-bijschrift="' + escapeHtml(afb.onderschrift || '') + '" alt="" />';
        if (afb.onderschrift) html += '<figcaption>' + escapeHtml(afb.onderschrift) + '</figcaption>';
        html += '</figure>';
      }
      html += '</div>';
    }
    const veldNamen = p.velden ? Object.keys(p.velden) : [];
    if (veldNamen.length) {
      html += '<dl class="popup-velden">';
      for (const naam of veldNamen) {
        html += '<dt>' + escapeHtml(naam) + '</dt><dd>' + escapeHtml(p.velden[naam]) + '</dd>';
      }
      html += '</dl>';
    }
    if (p.bron) html += '<p class="popup-bron">Bron: ' + escapeHtml(p.bron) + '</p>';
    html += '</div>';
    return html;
  }

  function koppelBewerkEvents(layer, laagId) {
    const synchroniseer = () => {
      const feature = layer.feature;
      feature.geometry = layer.toGeoJSON().geometry;
      App.slaOp();
      pushSnapshot();
    };
    layer.on('pm:edit', synchroniseer);
    layer.on('pm:dragend', synchroniseer);
    layer.on('pm:markerdragend', synchroniseer);
    layer.on('pm:remove', () => {
      const laag = vind(laagId);
      if (!laag) return;
      laag.features.features = laag.features.features.filter((f) => f !== layer.feature);
      App.slaOp();
      pushSnapshot();
      ververs();
    });
  }

  function isGeomanActief() {
    const pm = App.kaart.pm;
    return pm.globalDrawModeEnabled() || pm.globalEditModeEnabled() || pm.globalDragModeEnabled() || pm.globalRemovalModeEnabled();
  }

  function renderLaag(laagId) {
    const laag = vind(laagId);
    if (!laag) return;
    if (leafletLagen[laagId]) {
      App.kaart.removeLayer(leafletLagen[laagId]);
      delete leafletLagen[laagId];
    }

    if (laag.type === 'raster') {
      const rasterLaag = new GeoreferentieLaag(laag.raster.pad, laag.raster.hoekpunten, { opacity: laag.transparantie });
      leafletLagen[laagId] = rasterLaag;
      if (laag.zichtbaar) rasterLaag.addTo(App.kaart);
      return;
    }

    const groep = L.geoJSON(laag.features, {
      pointToLayer: (feature, latlng) => {
        if (laag.stijl.puntvorm === 'cirkel') {
          return L.circleMarker(latlng, {
            radius: laag.stijl.puntgrootte / 2,
            color: '#1c1c1a',
            weight: 1,
            fillColor: laag.stijl.kleur,
            fillOpacity: laag.transparantie
          });
        }
        return L.marker(latlng, { icon: maakPuntIcon(laag.stijl.puntvorm, laag.stijl.kleur, laag.stijl.puntgrootte) });
      },
      style: () => ({
        color: laag.stijl.kleur,
        weight: laag.stijl.lijndikte,
        opacity: laag.transparantie,
        fillColor: laag.stijl.kleur,
        fillOpacity: laag.stijl.vulling ? laag.stijl.vulOpacity * laag.transparantie : 0
      }),
      onEachFeature: (feature, layer) => {
        if (!feature.properties) feature.properties = nieuweFeatureEigenschappen();
        const label = laag.stijl.label;
        if (label && feature.properties.velden && feature.properties.velden[label] !== undefined && feature.properties.velden[label] !== '') {
          layer.bindTooltip(String(feature.properties.velden[label]), { permanent: true, direction: 'center', className: 'laag-label' });
        }
        if (App.bewerkbaar) {
          koppelBewerkEvents(layer, laagId);
          layer.on('click', (e) => {
            if (isGeomanActief() || App.paspuntenActief) return;
            L.DomEvent.stopPropagation(e);
            App.infopaneel.open(feature, laagId);
          });
        } else {
          layer.bindPopup(() => popupHtml(feature));
        }
      }
    });
    leafletLagen[laagId] = groep;
    if (laag.zichtbaar) groep.addTo(App.kaart);
  }

  function renderAlles() {
    for (const laag of App.kaartData.lagen) renderLaag(laag.id);
  }

  // --- Lagenpaneel ---

  function tekenbareLagen() {
    return App.kaartData.lagen.filter((l) => l.type !== 'raster');
  }

  function verversTekenlaagSelect() {
    if (!App.bewerkbaar) return;
    const select = document.getElementById('tekenlaag-select');
    const huidige = actieveLaagId;
    const lagen = tekenbareLagen();
    select.innerHTML = '';
    for (const laag of lagen) {
      const optie = document.createElement('option');
      optie.value = laag.id;
      optie.textContent = laag.naam;
      select.appendChild(optie);
    }
    const nieuweOptie = document.createElement('option');
    nieuweOptie.value = '__nieuw__';
    nieuweOptie.textContent = '+ Nieuwe laag…';
    select.appendChild(nieuweOptie);

    if (huidige && lagen.find((l) => l.id === huidige)) {
      select.value = huidige;
    } else if (lagen.length) {
      actieveLaagId = lagen[0].id;
      select.value = actieveLaagId;
    } else {
      select.value = '__nieuw__';
    }
  }

  function toonLaagModal(opVoltooid) {
    const overlay = document.getElementById('laag-modal');
    const naamVeld = document.getElementById('laag-modal-naam');
    const groepVeld = document.getElementById('laag-modal-groep');
    naamVeld.value = '';
    groepVeld.value = '';
    overlay.hidden = false;
    naamVeld.focus();

    const bevestigKnop = document.getElementById('laag-modal-aanmaken');
    const annuleerKnop = document.getElementById('laag-modal-annuleren');

    function sluit(resultaat) {
      overlay.hidden = true;
      bevestigKnop.removeEventListener('click', opBevestig);
      annuleerKnop.removeEventListener('click', opAnnuleer);
      opVoltooid(resultaat);
    }
    function opBevestig() {
      const naam = naamVeld.value.trim();
      if (!naam) { naamVeld.focus(); return; }
      sluit({ naam, groep: groepVeld.value.trim() || 'Maatregelen' });
    }
    function opAnnuleer() { sluit(null); }

    bevestigKnop.addEventListener('click', opBevestig);
    annuleerKnop.addEventListener('click', opAnnuleer);
  }

  function verversLagenlijst() {
    const container = document.getElementById('eigen-lagen-lijst');
    container.innerHTML = '';
    const groepen = {};
    const groepVolgorde = [];
    for (const laag of App.kaartData.lagen) {
      const groepNaam = laag.groep || 'Overig';
      if (!groepen[groepNaam]) { groepen[groepNaam] = []; groepVolgorde.push(groepNaam); }
      groepen[groepNaam].push(laag);
    }
    if (!groepVolgorde.length) {
      container.innerHTML = '<p class="placeholder-tekst">Nog geen lagen. Kies hierboven "+ Nieuwe laag…" of begin met tekenen.</p>';
      return;
    }
    for (const groepNaam of groepVolgorde) {
      const details = document.createElement('details');
      details.open = true;
      const summary = document.createElement('summary');
      summary.textContent = groepNaam;
      details.appendChild(summary);
      for (const laag of groepen[groepNaam]) details.appendChild(maakLaagRij(laag));
      container.appendChild(details);
    }
  }

  function maakLaagRij(laag) {
    const rij = document.createElement('div');
    rij.className = 'laag-rij';
    rij.draggable = true;
    rij.dataset.laagId = laag.id;

    const kop = document.createElement('div');
    kop.className = 'laag-rij-kop';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = laag.zichtbaar;
    checkbox.title = 'Laag tonen/verbergen';
    checkbox.addEventListener('change', () => {
      laag.zichtbaar = checkbox.checked;
      if (laag.zichtbaar) renderLaag(laag.id);
      else if (leafletLagen[laag.id]) App.kaart.removeLayer(leafletLagen[laag.id]);
      verversLegenda();
      App.slaOp();
    });

    const kleurbolletje = document.createElement('span');
    kleurbolletje.className = 'laag-kleurbolletje';
    if (laag.type === 'raster') { kleurbolletje.textContent = '🖼'; kleurbolletje.classList.add('laag-kleurbolletje-raster'); }
    else kleurbolletje.style.background = laag.stijl.kleur;

    const naam = document.createElement('span');
    naam.className = 'laag-naam';
    naam.textContent = laag.naam;
    naam.title = laag.naam;

    const stijlKnop = document.createElement('button');
    stijlKnop.type = 'button';
    stijlKnop.className = 'icoonknop';
    stijlKnop.title = 'Stijl en eigenschappen';
    stijlKnop.textContent = '⚙';
    stijlKnop.addEventListener('click', () => toggleStijlEditor(rij, laag, { naam, kleurbolletje }));

    const verwijderKnop = document.createElement('button');
    verwijderKnop.type = 'button';
    verwijderKnop.className = 'icoonknop';
    verwijderKnop.title = 'Laag verwijderen';
    verwijderKnop.textContent = '🗑';
    verwijderKnop.addEventListener('click', () => verwijderLaag(laag.id));

    kop.append(checkbox, kleurbolletje, naam, stijlKnop, verwijderKnop);
    rij.appendChild(kop);

    rij.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', laag.id);
      e.dataTransfer.effectAllowed = 'move';
    });
    rij.addEventListener('dragover', (e) => { e.preventDefault(); rij.classList.add('sleep-doel'); });
    rij.addEventListener('dragleave', () => rij.classList.remove('sleep-doel'));
    rij.addEventListener('drop', (e) => {
      e.preventDefault();
      rij.classList.remove('sleep-doel');
      const bronId = e.dataTransfer.getData('text/plain');
      if (bronId && bronId !== laag.id) verplaatsLaag(bronId, laag.id);
    });

    return rij;
  }

  function verplaatsLaag(bronId, doelId) {
    const lagen = App.kaartData.lagen;
    const bronIndex = lagen.findIndex((l) => l.id === bronId);
    const doelIndex = lagen.findIndex((l) => l.id === doelId);
    if (bronIndex === -1 || doelIndex === -1) return;
    const [verplaatst] = lagen.splice(bronIndex, 1);
    lagen.splice(doelIndex, 0, verplaatst);
    ververs();
    for (const laag of lagen) {
      if (leafletLagen[laag.id]) leafletLagen[laag.id].bringToFront();
    }
    App.slaOp();
    pushSnapshot();
  }

  function toggleStijlEditor(rij, laag, kopRefs) {
    const bestaand = rij.querySelector('.stijl-editor');
    if (bestaand) { bestaand.remove(); return; }
    document.querySelectorAll('.stijl-editor').forEach((el) => el.remove());
    rij.appendChild(maakStijlEditor(laag, kopRefs));
  }

  function alleVeldnamenInLaag(laag) {
    const namen = new Set();
    for (const f of laag.features.features) {
      if (f.properties && f.properties.velden) Object.keys(f.properties.velden).forEach((n) => namen.add(n));
    }
    return Array.from(namen);
  }

  function maakStijlEditor(laag, kopRefs) {
    const editor = document.createElement('div');
    editor.className = 'stijl-editor';

    function veldRij(labelTekst, element) {
      const wrap = document.createElement('label');
      wrap.className = 'stijl-veld';
      const span = document.createElement('span');
      span.textContent = labelTekst;
      wrap.appendChild(span);
      wrap.appendChild(element);
      return wrap;
    }

    const naamInvoer = document.createElement('input');
    naamInvoer.type = 'text';
    naamInvoer.value = laag.naam;
    naamInvoer.addEventListener('change', () => {
      laag.naam = naamInvoer.value.trim() || laag.naam;
      naamInvoer.value = laag.naam;
      if (kopRefs) { kopRefs.naam.textContent = laag.naam; kopRefs.naam.title = laag.naam; }
      verversTekenlaagSelect();
      verversLegenda();
      App.slaOp();
    });
    editor.appendChild(veldRij('Naam', naamInvoer));

    const groepInvoer = document.createElement('input');
    groepInvoer.type = 'text';
    groepInvoer.value = laag.groep;
    groepInvoer.setAttribute('list', 'groepen-suggesties');
    groepInvoer.addEventListener('change', () => {
      laag.groep = groepInvoer.value.trim() || 'Overig';
      verversLagenlijst();
      App.slaOp();
    });
    editor.appendChild(veldRij('Groep', groepInvoer));

    const bronInvoer = document.createElement('input');
    bronInvoer.type = 'text';
    bronInvoer.value = laag.bron;
    bronInvoer.placeholder = 'Verplicht vóór publiceren';
    bronInvoer.addEventListener('change', () => { laag.bron = bronInvoer.value; App.slaOp(); });
    editor.appendChild(veldRij('Bron', bronInvoer));

    const transparantieInvoer = document.createElement('input');
    transparantieInvoer.type = 'range';
    transparantieInvoer.min = '0';
    transparantieInvoer.max = '100';
    transparantieInvoer.value = Math.round(laag.transparantie * 100);
    transparantieInvoer.addEventListener('input', () => {
      laag.transparantie = Number(transparantieInvoer.value) / 100;
      if (laag.type === 'raster' && leafletLagen[laag.id]) leafletLagen[laag.id].setOpacity(laag.transparantie);
      else renderLaag(laag.id);
      App.slaOp();
    });
    editor.appendChild(veldRij('Transparantie', transparantieInvoer));

    if (laag.type === 'raster') {
      const opnieuwPlaatsenKnop = document.createElement('button');
      opnieuwPlaatsenKnop.type = 'button';
      opnieuwPlaatsenKnop.className = 'knop-klein';
      opnieuwPlaatsenKnop.textContent = 'Opnieuw plaatsen';
      opnieuwPlaatsenKnop.addEventListener('click', () => {
        App.georeferentie.bewerkBestaandeLaag(laag.id);
      });
      editor.appendChild(opnieuwPlaatsenKnop);
      return editor;
    }

    const kleurenRij = document.createElement('div');
    kleurenRij.className = 'kleuren-rij';
    for (const optie of KLEURENPALET) {
      const bolletje = document.createElement('button');
      bolletje.type = 'button';
      bolletje.className = 'kleur-optie' + (laag.stijl.kleur === optie.kleur ? ' actief' : '');
      bolletje.style.background = optie.kleur;
      bolletje.title = optie.naam;
      bolletje.addEventListener('click', () => {
        laag.stijl.kleur = optie.kleur;
        kleurenRij.querySelectorAll('.kleur-optie').forEach((b) => b.classList.remove('actief'));
        bolletje.classList.add('actief');
        renderLaag(laag.id);
        if (kopRefs) kopRefs.kleurbolletje.style.background = optie.kleur;
        verversLegenda();
        App.slaOp();
      });
      kleurenRij.appendChild(bolletje);
    }
    editor.appendChild(veldRij('Kleur', kleurenRij));

    const lijndikteInvoer = document.createElement('input');
    lijndikteInvoer.type = 'number';
    lijndikteInvoer.min = '1';
    lijndikteInvoer.max = '10';
    lijndikteInvoer.value = laag.stijl.lijndikte;
    lijndikteInvoer.addEventListener('input', () => {
      laag.stijl.lijndikte = Number(lijndikteInvoer.value) || 1;
      renderLaag(laag.id);
      App.slaOp();
    });
    editor.appendChild(veldRij('Lijndikte', lijndikteInvoer));

    const vullingVeld = document.createElement('input');
    vullingVeld.type = 'checkbox';
    vullingVeld.checked = laag.stijl.vulling;
    vullingVeld.addEventListener('change', () => {
      laag.stijl.vulling = vullingVeld.checked;
      renderLaag(laag.id);
      App.slaOp();
    });
    editor.appendChild(veldRij('Vlakken vullen', vullingVeld));

    const puntvormSelect = document.createElement('select');
    for (const vorm of PUNTVORMEN) {
      const optie = document.createElement('option');
      optie.value = vorm;
      optie.textContent = vorm.charAt(0).toUpperCase() + vorm.slice(1);
      if (vorm === laag.stijl.puntvorm) optie.selected = true;
      puntvormSelect.appendChild(optie);
    }
    puntvormSelect.addEventListener('change', () => {
      laag.stijl.puntvorm = puntvormSelect.value;
      renderLaag(laag.id);
      App.slaOp();
    });
    editor.appendChild(veldRij('Puntsymbool', puntvormSelect));

    const labelSelect = document.createElement('select');
    const geenOptie = document.createElement('option');
    geenOptie.value = '';
    geenOptie.textContent = 'Geen label';
    labelSelect.appendChild(geenOptie);
    for (const veldNaam of alleVeldnamenInLaag(laag)) {
      const optie = document.createElement('option');
      optie.value = veldNaam;
      optie.textContent = veldNaam;
      if (laag.stijl.label === veldNaam) optie.selected = true;
      labelSelect.appendChild(optie);
    }
    labelSelect.addEventListener('change', () => {
      laag.stijl.label = labelSelect.value || null;
      renderLaag(laag.id);
      App.slaOp();
    });
    editor.appendChild(veldRij('Label op kaart', labelSelect));

    return editor;
  }

  function verversLegenda() {
    if (legendaControl) { App.kaart.removeControl(legendaControl); legendaControl = null; }
    const zichtbareLagen = App.kaartData.lagen.filter((l) => l.type !== 'raster' && l.zichtbaar && l.features.features.length);
    if (!zichtbareLagen.length) return;
    legendaControl = L.control({ position: 'bottomright' });
    legendaControl.onAdd = function () {
      const div = L.DomUtil.create('div', 'legenda');
      let html = '<h4>Legenda</h4>';
      for (const laag of zichtbareLagen) {
        html += '<div class="legenda-rij"><span class="legenda-swatch" style="background:' + laag.stijl.kleur + '"></span>' + escapeHtml(laag.naam) + '</div>';
      }
      div.innerHTML = html;
      L.DomEvent.disableClickPropagation(div);
      return div;
    };
    legendaControl.addTo(App.kaart);
  }

  function ververs() {
    verversTekenlaagSelect();
    verversLagenlijst();
    verversLegenda();
  }

  // --- Zichtbaarheid tijdelijk wijzigen (voor hoofdstukken/presentatie) ---
  // Zet alleen de opgegeven lagen aan; de rest uit. Wijzigt wel laag.zichtbaar (zodat
  // lagenpaneel/legenda kloppen), maar slaat NIETS op: zie hoofdstukken.js/presentatie.js,
  // die de oorspronkelijke stand bij het afsluiten weer terugzetten.
  function pasZichtbaarheidToe(laagIds) {
    for (const laag of App.kaartData.lagen) {
      laag.zichtbaar = laagIds.includes(laag.id);
      if (laag.zichtbaar) renderLaag(laag.id);
      else if (leafletLagen[laag.id]) App.kaart.removeLayer(leafletLagen[laag.id]);
    }
    ververs();
  }

  function kopieerZichtbaarheid() {
    return App.kaartData.lagen.map((l) => ({ id: l.id, zichtbaar: l.zichtbaar }));
  }

  function zetZichtbaarheidTerug(snapshot) {
    for (const { id, zichtbaar } of snapshot) {
      const laag = vind(id);
      if (!laag) continue;
      laag.zichtbaar = zichtbaar;
      if (laag.zichtbaar) renderLaag(laag.id);
      else if (leafletLagen[laag.id]) App.kaart.removeLayer(leafletLagen[laag.id]);
    }
    ververs();
  }

  // --- Ongedaan maken / opnieuw (Ctrl+Z / Ctrl+Y) ---
  let historieStack = [];
  let historieIndex = -1;

  function pushSnapshot() {
    historieStack = historieStack.slice(0, historieIndex + 1);
    historieStack.push(JSON.stringify(App.kaartData.lagen));
    if (historieStack.length > 50) historieStack.shift();
    historieIndex = historieStack.length - 1;
  }

  function herstelSnapshot(snapshot) {
    App.kaartData.lagen = JSON.parse(snapshot);
    for (const id of Object.keys(leafletLagen)) {
      App.kaart.removeLayer(leafletLagen[id]);
      delete leafletLagen[id];
    }
    renderAlles();
    ververs();
    App.slaOp();
  }

  function ongedaanMaken() {
    if (historieIndex <= 0) return;
    historieIndex--;
    herstelSnapshot(historieStack[historieIndex]);
  }

  function opnieuw() {
    if (historieIndex >= historieStack.length - 1) return;
    historieIndex++;
    herstelSnapshot(historieStack[historieIndex]);
  }

  // --- Leaflet-Geoman integratie ---

  function setupGeoman() {
    App.kaart.pm.setLang('nl');
    App.kaart.pm.setGlobalOptions({ snappable: true, snapDistance: 20, allowSelfIntersection: false });
    App.kaart.pm.addControls({
      position: 'topleft',
      drawMarker: true,
      drawCircleMarker: false,
      drawPolyline: true,
      drawRectangle: true,
      drawPolygon: true,
      drawCircle: true,
      editMode: true,
      dragMode: true,
      cutPolygon: false,
      removalMode: true,
      rotateMode: false,
      drawText: false
    });

    App.kaart.on('pm:drawstart', (e) => {
      if (!tekenbareLagen().length) {
        App.kaart.pm.disableDraw(e.shape);
        toonLaagModal((resultaat) => {
          if (resultaat) {
            const laag = nieuweLaag(resultaat.naam, resultaat.groep);
            actieveLaagId = laag.id;
            verversTekenlaagSelect();
          }
        });
      }
    });

    App.kaart.on('pm:create', (e) => {
      const tekenbaar = tekenbareLagen();
      const laagId = actieveLaagId && vind(actieveLaagId) && vind(actieveLaagId).type !== 'raster' ? actieveLaagId : (tekenbaar[0] && tekenbaar[0].id);
      if (!laagId) { App.kaart.removeLayer(e.layer); return; }
      const laag = vind(laagId);
      const feature = e.layer.toGeoJSON();
      feature.properties = nieuweFeatureEigenschappen();
      laag.features.features.push(feature);
      App.kaart.removeLayer(e.layer);
      renderLaag(laagId);
      ververs();
      App.slaOp();
      pushSnapshot();
    });

    document.getElementById('tekenlaag-select').addEventListener('change', (e) => {
      if (e.target.value === '__nieuw__') {
        toonLaagModal((resultaat) => {
          if (resultaat) {
            const laag = nieuweLaag(resultaat.naam, resultaat.groep);
            actieveLaagId = laag.id;
          }
          verversTekenlaagSelect();
        });
      } else {
        actieveLaagId = e.target.value;
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!App.bewerkbaar) return;
      const actief = document.activeElement;
      const inVeld = actief && (actief.tagName === 'INPUT' || actief.tagName === 'TEXTAREA' || actief.isContentEditable);
      if (inVeld) return;
      const toets = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && toets === 'z') { e.preventDefault(); ongedaanMaken(); }
      else if ((e.ctrlKey || e.metaKey) && (toets === 'y' || (e.shiftKey && toets === 'z'))) { e.preventDefault(); opnieuw(); }
    });
  }

  function init() {
    renderAlles();
    ververs();
    if (App.bewerkbaar) setupGeoman();
    pushSnapshot();
  }

  App.lagen = {
    init, renderLaag, renderAlles, nieuweLaag, verwijderLaag, ververs, verversLegenda, ongedaanMaken, opnieuw,
    nieuweLaagMetFeatures, nieuweRasterLaag, werkRasterPlaatsingBij,
    pasZichtbaarheidToe, kopieerZichtbaarheid, zetZichtbaarheidTerug,
    vind, pushSnapshot
  };
})();
