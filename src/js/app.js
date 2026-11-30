// Sponslandschap Lochemse Berg - hoofdscript: laadt/bewaart project/kaart.json,
// zet de achtergrondkaart en de hoofdstukkenlijst op, en start lagen.js + infopaneel.js.

window.App = window.App || {};

// Reservekopie van project/kaart.json, voor als er geen lokale server bereikbaar is
// (bijv. GitHub Pages of de ingepakte zip). Vanaf fase 5 (npm run publiceer) wordt dit
// vervangen door een gegenereerd data.js.
const STANDAARD_KAART = {
  versie: 1,
  titel: 'Sponslandschap Lochemse Berg',
  beeld: { centrum: [52.1417671, 6.4284834], zoom: 15 },
  ondergrond: { actief: 'brt-kleur' },
  lagen: [],
  hoofdstukken: [
    { id: 'hoofdstuk-1', titel: 'Voorbeeldhoofdstuk', tekst: '', afbeelding: null, beeld: null, zichtbareLagen: null }
  ]
};

// PDOK-tegeldiensten gebruiken een TileMatrix-identifier met voorloopnul ("00", "01", ...),
// terwijl Leaflet's standaard {z} geen opvulling toepast. Vandaar deze kleine subklasse.
const PdokWmtsLaag = L.TileLayer.extend({
  getTileUrl: function (coords) {
    const origineel = L.TileLayer.prototype.getTileUrl.call(this, coords);
    const z = coords.z;
    const opgevuld = z < 10 ? '0' + z : '' + z;
    return origineel.replace('/' + z + '/', '/' + opgevuld + '/');
  }
});

function maakPdokLaag(url, opties) {
  return new PdokWmtsLaag(url, opties);
}

const ACHTERGROND_ATTRIBUTIE = 'Kaartgegevens: &copy; <a href="https://www.pdok.nl/">PDOK</a>, Kadaster (CC BY 4.0)';

const ACHTERGRONDEN = {
  luchtfoto: maakPdokLaag(
    'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg',
    { maxZoom: 21, maxNativeZoom: 21, minZoom: 7, attribution: ACHTERGROND_ATTRIBUTIE }
  ),
  'brt-kleur': maakPdokLaag(
    'https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/standaard/EPSG:3857/{z}/{x}/{y}.png',
    { maxZoom: 21, maxNativeZoom: 19, minZoom: 7, attribution: ACHTERGROND_ATTRIBUTIE }
  ),
  'brt-grijs': maakPdokLaag(
    'https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/{z}/{x}/{y}.png',
    { maxZoom: 21, maxNativeZoom: 19, minZoom: 7, attribution: ACHTERGROND_ATTRIBUTIE }
  )
};

let opslaanTimer = null;
let huidigeAchtergrond = null;

async function laadKaartData() {
  // Op de gepubliceerde website en in de losse zip staat de inhoud al klaar in data.js
  // (door scripts/bouw-dist.js gegenereerd uit project/kaart.json) - geen server nodig.
  if (window.KAART_DATA) {
    App.kaartData = window.KAART_DATA;
    App.bewerkbaar = false;
    if (!App.kaartData.lagen) App.kaartData.lagen = [];
    return;
  }
  try {
    const respons = await fetch('api/kaart', { cache: 'no-store' });
    if (!respons.ok) throw new Error('geen lokale server');
    App.kaartData = await respons.json();
    App.bewerkbaar = true;
  } catch (fout) {
    App.kaartData = STANDAARD_KAART;
    App.bewerkbaar = false;
  }
  if (!App.kaartData.lagen) App.kaartData.lagen = [];
}

function toonStatus() {
  const bewerkChip = document.getElementById('bewerk-status');
  const alleenLezenChip = document.getElementById('alleen-lezen-status');
  if (App.bewerkbaar) {
    bewerkChip.hidden = false;
    bewerkChip.textContent = 'Bewerkmodus';
    alleenLezenChip.hidden = true;
  } else {
    bewerkChip.hidden = true;
    alleenLezenChip.hidden = false;
  }
  // Tekenen en kaarten toevoegen kan alleen in bewerkmodus.
  document.querySelectorAll('.alleen-bewerkmodus').forEach((el) => { el.hidden = !App.bewerkbaar; });
}

function toonOpslaanMelding() {
  const melding = document.getElementById('opslaan-melding');
  melding.hidden = false;
  melding.classList.remove('verdwijnend');
  melding.classList.add('zichtbaar');
  clearTimeout(melding._tijdje);
  melding._tijdje = setTimeout(() => {
    melding.classList.remove('zichtbaar');
    melding.classList.add('verdwijnend');
    setTimeout(() => { melding.hidden = true; }, 400);
  }, 1200);
}

App.slaOp = function slaOp() {
  if (!App.bewerkbaar) return;
  clearTimeout(opslaanTimer);
  opslaanTimer = setTimeout(async () => {
    try {
      const respons = await fetch('api/kaart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(App.kaartData)
      });
      if (respons.ok) toonOpslaanMelding();
    } catch (fout) {
      console.error('Opslaan mislukt:', fout);
    }
  }, 600);
};

// Toont een melding als de achtergrondkaart niet kan laden (geen internet, bijv. bij de
// losse zip), zonder de eigen lagen te verbergen - die staan los van de achtergrondkaart.
function koppelOfflineDetectie(laag) {
  if (laag._offlineDetectieGekoppeld) return;
  laag._offlineDetectieGekoppeld = true;
  const melding = document.getElementById('offline-melding');
  laag.on('tileerror', () => { melding.hidden = false; });
  laag.on('tileload', () => { melding.hidden = true; });
}

function zetAchtergrond(naam) {
  if (!ACHTERGRONDEN[naam]) naam = 'brt-kleur';
  if (huidigeAchtergrond) App.kaart.removeLayer(huidigeAchtergrond);
  huidigeAchtergrond = ACHTERGRONDEN[naam];
  koppelOfflineDetectie(huidigeAchtergrond);
  huidigeAchtergrond.addTo(App.kaart);
  App.kaartData.ondergrond.actief = naam;

  const radio = document.querySelector(`input[name="ondergrond"][value="${naam}"]`);
  if (radio) radio.checked = true;
}

async function start() {
  await laadKaartData();
  toonStatus();

  App.kaart = L.map('kaart', {
    center: App.kaartData.beeld.centrum,
    zoom: App.kaartData.beeld.zoom
  });

  zetAchtergrond(App.kaartData.ondergrond.actief);

  document.querySelectorAll('input[name="ondergrond"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) { zetAchtergrond(e.target.value); App.slaOp(); }
    });
  });

  App.kaart.on('moveend', () => {
    App.kaartData.beeld = {
      centrum: [App.kaart.getCenter().lat, App.kaart.getCenter().lng],
      zoom: App.kaart.getZoom()
    };
    App.slaOp();
  });

  App.infopaneel.init();
  App.lagen.init();
  App.hoofdstukken.init();
  App.presentatie.init();
  App.meten.init();
  App.muiscoordinaten.init();
  App.zoeken.init();
  if (App.bewerkbaar) {
    App.kaartenInvoegen.init();
    App.pakket.init();
  }
}

start();
