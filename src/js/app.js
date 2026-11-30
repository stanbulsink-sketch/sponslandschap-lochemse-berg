// Sponslandschap Lochemse Berg - hoofdscript van de kaart-app.
// Fase 1: achtergrondkaarten, lagenpaneel (ondergrond-keuze), hoofdstukkenlijst en opslaan.

// Deze standaardinhoud is een reservekopie van project/kaart.json, voor als er geen
// lokale server bereikbaar is (bijv. GitHub Pages of de ingepakte zip).
// Vanaf fase 5 (npm run publiceer) wordt dit vervangen door een gegenereerd data.js.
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

let kaartData = STANDAARD_KAART;
let bewerkbaar = false;
let huidigeAchtergrond = null;
let opslaanTimer = null;

async function laadKaartData() {
  try {
    const respons = await fetch('/api/kaart', { cache: 'no-store' });
    if (!respons.ok) throw new Error('geen lokale server');
    kaartData = await respons.json();
    bewerkbaar = true;
  } catch (fout) {
    kaartData = STANDAARD_KAART;
    bewerkbaar = false;
  }
}

function toonStatus() {
  const bewerkChip = document.getElementById('bewerk-status');
  const alleenLezenChip = document.getElementById('alleen-lezen-status');
  if (bewerkbaar) {
    bewerkChip.hidden = false;
    bewerkChip.textContent = 'Bewerkmodus';
    alleenLezenChip.hidden = true;
  } else {
    bewerkChip.hidden = true;
    alleenLezenChip.hidden = false;
  }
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

function slaOp() {
  if (!bewerkbaar) return;
  clearTimeout(opslaanTimer);
  opslaanTimer = setTimeout(async () => {
    try {
      const respons = await fetch('/api/kaart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kaartData)
      });
      if (respons.ok) toonOpslaanMelding();
    } catch (fout) {
      console.error('Opslaan mislukt:', fout);
    }
  }, 600);
}

function zetAchtergrond(kaart, naam) {
  if (!ACHTERGRONDEN[naam]) naam = 'brt-kleur';
  if (huidigeAchtergrond) kaart.removeLayer(huidigeAchtergrond);
  huidigeAchtergrond = ACHTERGRONDEN[naam];
  huidigeAchtergrond.addTo(kaart);
  kaartData.ondergrond.actief = naam;

  const radio = document.querySelector(`input[name="ondergrond"][value="${naam}"]`);
  if (radio) radio.checked = true;
}

function rendeerHoofdstukken() {
  const lijst = document.getElementById('hoofdstukkenlijst');
  lijst.innerHTML = '';
  for (const hoofdstuk of kaartData.hoofdstukken) {
    const item = document.createElement('li');
    item.textContent = hoofdstuk.titel || '(naamloos hoofdstuk)';
    lijst.appendChild(item);
  }
}

async function start() {
  await laadKaartData();
  toonStatus();

  const kaart = L.map('kaart', {
    center: kaartData.beeld.centrum,
    zoom: kaartData.beeld.zoom
  });

  zetAchtergrond(kaart, kaartData.ondergrond.actief);
  rendeerHoofdstukken();

  document.querySelectorAll('input[name="ondergrond"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) {
        zetAchtergrond(kaart, e.target.value);
        slaOp();
      }
    });
  });

  kaart.on('moveend', () => {
    kaartData.beeld = {
      centrum: [kaart.getCenter().lat, kaart.getCenter().lng],
      zoom: kaart.getZoom()
    };
    slaOp();
  });
}

start();
