// Kopieert Leaflet uit node_modules naar vendor/, zodat de app geen CDN nodig heeft.
// Dit maakt de latere zip-download (fase 5) ook zonder internet-toegang tot node_modules werkend.
const fs = require('fs');
const path = require('path');

const wortel = path.join(__dirname, '..');
const bron = path.join(wortel, 'node_modules', 'leaflet', 'dist');
const doel = path.join(wortel, 'vendor', 'leaflet');

if (!fs.existsSync(bron)) {
  console.warn('Leaflet niet gevonden in node_modules, vendor-kopie overgeslagen.');
  process.exit(0);
}

fs.mkdirSync(doel, { recursive: true });
fs.mkdirSync(path.join(doel, 'images'), { recursive: true });

function kopieerBestand(naam) {
  fs.copyFileSync(path.join(bron, naam), path.join(doel, naam));
}

kopieerBestand('leaflet.js');
kopieerBestand('leaflet.css');

const afbeeldingenMap = path.join(bron, 'images');
if (fs.existsSync(afbeeldingenMap)) {
  for (const bestand of fs.readdirSync(afbeeldingenMap)) {
    fs.copyFileSync(path.join(afbeeldingenMap, bestand), path.join(doel, 'images', bestand));
  }
}

console.log('Leaflet gekopieerd naar vendor/leaflet/.');
