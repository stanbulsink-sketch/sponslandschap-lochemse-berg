// Zet verschillende bestandstypen om naar GeoJSON (WGS84). Geen UI hier, alleen het lezen.
// Elke lees-functie geeft een Promise die een GeoJSON FeatureCollection teruggeeft,
// met op elke feature.properties al de standaard infopaneel-velden (_id, titel, tekst, ...).

function leegFeature(geometry, titel, tekst, velden) {
  return {
    type: 'Feature',
    properties: { _id: crypto.randomUUID(), titel: titel || '', tekst: tekst || '', bron: '', afbeeldingen: [], velden: velden || {} },
    geometry
  };
}

function leesBestandAlsTekst(bestand) {
  return new Promise((resolve, reject) => {
    const lezer = new FileReader();
    lezer.onload = () => resolve(lezer.result);
    lezer.onerror = reject;
    lezer.readAsText(bestand);
  });
}

function leesBestandAlsArrayBuffer(bestand) {
  return new Promise((resolve, reject) => {
    const lezer = new FileReader();
    lezer.onload = () => resolve(lezer.result);
    lezer.onerror = reject;
    lezer.readAsArrayBuffer(bestand);
  });
}

// --- GeoJSON ---
async function leesGeoJSON(bestand) {
  const tekst = await leesBestandAlsTekst(bestand);
  const data = JSON.parse(tekst);
  const fc = data.type === 'FeatureCollection' ? data : { type: 'FeatureCollection', features: data.type === 'Feature' ? [data] : [leegFeature(data)] };
  for (const f of fc.features) {
    if (!f.properties) f.properties = {};
    f.properties = Object.assign({ _id: crypto.randomUUID(), titel: '', tekst: '', bron: '', afbeeldingen: [], velden: {} }, { velden: f.properties });
    if (f.properties.velden.titel || f.properties.velden.naam || f.properties.velden.name) {
      f.properties.titel = f.properties.velden.titel || f.properties.velden.naam || f.properties.velden.name;
    }
  }
  return fc;
}

// --- KML ---
function kmlCoordsNaarPunten(tekst) {
  return tekst.trim().split(/\s+/).map((groep) => groep.split(',').map(Number).slice(0, 2));
}

function kmlGeometrie(geomEl) {
  const naam = geomEl.tagName;
  if (naam === 'Point') {
    const c = kmlCoordsNaarPunten(geomEl.querySelector('coordinates').textContent)[0];
    return { type: 'Point', coordinates: c };
  }
  if (naam === 'LineString') {
    return { type: 'LineString', coordinates: kmlCoordsNaarPunten(geomEl.querySelector('coordinates').textContent) };
  }
  if (naam === 'Polygon') {
    const ringen = [];
    const buiten = geomEl.querySelector('outerBoundaryIs coordinates');
    if (buiten) ringen.push(kmlCoordsNaarPunten(buiten.textContent));
    geomEl.querySelectorAll('innerBoundaryIs coordinates').forEach((el) => ringen.push(kmlCoordsNaarPunten(el.textContent)));
    return { type: 'Polygon', coordinates: ringen };
  }
  return null;
}

async function leesKml(bestand) {
  const tekst = await leesBestandAlsTekst(bestand);
  const dom = new DOMParser().parseFromString(tekst, 'text/xml');
  const features = [];
  dom.querySelectorAll('Placemark').forEach((placemark) => {
    const titelEl = placemark.querySelector(':scope > name');
    const beschrijvingEl = placemark.querySelector(':scope > description');
    const velden = {};
    placemark.querySelectorAll('ExtendedData Data, ExtendedData SimpleData').forEach((veldEl) => {
      const naam = veldEl.getAttribute('name');
      const waarde = veldEl.querySelector('value') ? veldEl.querySelector('value').textContent : veldEl.textContent;
      if (naam) velden[naam] = waarde.trim();
    });
    const geometrieen = [];
    ['Point', 'LineString', 'Polygon'].forEach((tag) => {
      placemark.querySelectorAll(tag).forEach((el) => {
        const g = kmlGeometrie(el);
        if (g) geometrieen.push(g);
      });
    });
    for (const geometrie of geometrieen) {
      features.push(leegFeature(geometrie, titelEl ? titelEl.textContent.trim() : '', beschrijvingEl ? beschrijvingEl.textContent.trim() : '', { ...velden }));
    }
  });
  return { type: 'FeatureCollection', features };
}

// --- GPX ---
async function leesGpx(bestand) {
  const tekst = await leesBestandAlsTekst(bestand);
  const dom = new DOMParser().parseFromString(tekst, 'text/xml');
  const features = [];

  dom.querySelectorAll('wpt').forEach((wpt) => {
    const naamEl = wpt.querySelector('name');
    const beschrijvingEl = wpt.querySelector('desc');
    const punt = { type: 'Point', coordinates: [Number(wpt.getAttribute('lon')), Number(wpt.getAttribute('lat'))] };
    features.push(leegFeature(punt, naamEl ? naamEl.textContent.trim() : '', beschrijvingEl ? beschrijvingEl.textContent.trim() : ''));
  });

  function lijnFeature(container, tagNaam) {
    const naamEl = container.querySelector(':scope > name');
    container.querySelectorAll(tagNaam === 'trk' ? 'trkseg' : ':scope').forEach((segment) => {
      const punten = Array.from(segment.querySelectorAll(tagNaam === 'trk' ? 'trkpt' : 'rtept'))
        .map((p) => [Number(p.getAttribute('lon')), Number(p.getAttribute('lat'))]);
      if (punten.length >= 2) {
        features.push(leegFeature({ type: 'LineString', coordinates: punten }, naamEl ? naamEl.textContent.trim() : ''));
      }
    });
  }

  dom.querySelectorAll('trk').forEach((trk) => lijnFeature(trk, 'trk'));
  dom.querySelectorAll('rte').forEach((rte) => lijnFeature(rte, 'rte'));

  return { type: 'FeatureCollection', features };
}

// --- Shapefile (.zip), via het gevendorde shpjs (globale functie `shp`) ---
async function leesShapefile(bestand) {
  const buffer = await leesBestandAlsArrayBuffer(bestand);
  const resultaat = await shp(buffer);
  const lagen = Array.isArray(resultaat) ? resultaat : [resultaat];
  // shpjs reprojecteert zelf al naar WGS84 op basis van het .prj-bestand in de zip.
  // We geven alle lagen terug; kaarten-invoegen.js maakt er één of meer eigen lagen van.
  return lagen.map((fc, index) => {
    for (const f of fc.features) {
      const bronVelden = f.properties || {};
      f.properties = { _id: crypto.randomUUID(), titel: bronVelden.naam || bronVelden.name || bronVelden.titel || '', tekst: '', bron: '', afbeeldingen: [], velden: bronVelden };
    }
    return { naam: fc.fileName || (lagen.length > 1 ? `laag ${index + 1}` : null), geojson: fc };
  });
}

// --- CSV (en simpele puntentabellen) ---
function parseCsvRegel(regel, scheidingsteken) {
  const velden = [];
  let huidig = '';
  let inAanhalingstekens = false;
  for (let i = 0; i < regel.length; i++) {
    const teken = regel[i];
    if (teken === '"') {
      if (inAanhalingstekens && regel[i + 1] === '"') { huidig += '"'; i++; }
      else inAanhalingstekens = !inAanhalingstekens;
    } else if (teken === scheidingsteken && !inAanhalingstekens) {
      velden.push(huidig); huidig = '';
    } else {
      huidig += teken;
    }
  }
  velden.push(huidig);
  return velden.map((v) => v.trim());
}

function parseCsvTekst(tekst) {
  const regels = tekst.split(/\r\n|\n|\r/).filter((r) => r.trim() !== '');
  if (!regels.length) return { kolommen: [], rijen: [] };
  const eersteRegel = regels[0];
  const scheidingsteken = (eersteRegel.match(/;/g) || []).length >= (eersteRegel.match(/,/g) || []).length ? ';' : ',';
  const kolommen = parseCsvRegel(eersteRegel, scheidingsteken);
  const rijen = regels.slice(1).map((regel) => {
    const waarden = parseCsvRegel(regel, scheidingsteken);
    const rij = {};
    kolommen.forEach((kolom, i) => { rij[kolom] = waarden[i]; });
    return rij;
  });
  return { kolommen, rijen };
}

// Probeert zelf x/y-, lat/lon- of RD-kolommen te herkennen. Geeft null terug als dat niet lukt
// (dan moet de gebruiker zelf kiezen, zie kaarten-invoegen.js).
function herkenCoordinaatkolommen(kolommen) {
  const genormaliseerd = kolommen.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, ''));
  function vindEerste(patroon) {
    const i = genormaliseerd.findIndex((k) => patroon.test(k));
    return i === -1 ? null : kolommen[i];
  }
  const lon = vindEerste(/^(lon|lng|long|longitude|lengtegraad|x)$/);
  const lat = vindEerste(/^(lat|latitude|breedtegraad|y)$/);
  if (lon && lat) return { xKolom: lon, yKolom: lat };
  const rdX = vindEerste(/^(rdx|xrd|rijksdriehoekx)$/);
  const rdY = vindEerste(/^(rdy|yrd|rijksdriehoeky)$/);
  if (rdX && rdY) return { xKolom: rdX, yKolom: rdY };
  return null;
}

// Zet rijen + gekozen x/y-kolommen om naar een FeatureCollection (nog in het oorspronkelijke stelsel).
function csvNaarFeatureCollection(rijen, xKolom, yKolom) {
  const titelKolom = Object.keys(rijen[0] || {}).find((k) => /^(naam|name|titel|title)$/i.test(k));
  const features = [];
  for (const rij of rijen) {
    const x = Number(String(rij[xKolom]).replace(',', '.'));
    const y = Number(String(rij[yKolom]).replace(',', '.'));
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const velden = { ...rij };
    delete velden[xKolom];
    delete velden[yKolom];
    features.push(leegFeature({ type: 'Point', coordinates: [x, y] }, titelKolom ? rij[titelKolom] : '', '', velden));
  }
  return { type: 'FeatureCollection', features };
}

async function leesCsvRuw(bestand) {
  const tekst = await leesBestandAlsTekst(bestand);
  return parseCsvTekst(tekst);
}
