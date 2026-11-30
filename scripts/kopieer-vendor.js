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

// Leaflet-Geoman (tekenen en bewerken van vormen)
const geomanBron = path.join(wortel, 'node_modules', '@geoman-io', 'leaflet-geoman-free', 'dist');
const geomanDoel = path.join(wortel, 'vendor', 'geoman');
if (fs.existsSync(geomanBron)) {
  fs.mkdirSync(geomanDoel, { recursive: true });
  fs.copyFileSync(path.join(geomanBron, 'leaflet-geoman.js'), path.join(geomanDoel, 'leaflet-geoman.js'));
  fs.copyFileSync(path.join(geomanBron, 'leaflet-geoman.css'), path.join(geomanDoel, 'leaflet-geoman.css'));
  console.log('Leaflet-Geoman gekopieerd naar vendor/geoman/.');
} else {
  console.warn('Leaflet-Geoman niet gevonden in node_modules, vendor-kopie overgeslagen.');
}

// proj4 (omzetten tussen RD New en WGS84)
const proj4Bron = path.join(wortel, 'node_modules', 'proj4', 'dist', 'proj4.js');
const proj4Doel = path.join(wortel, 'vendor', 'proj4');
if (fs.existsSync(proj4Bron)) {
  fs.mkdirSync(proj4Doel, { recursive: true });
  fs.copyFileSync(proj4Bron, path.join(proj4Doel, 'proj4.js'));
  console.log('proj4 gekopieerd naar vendor/proj4/.');
} else {
  console.warn('proj4 niet gevonden in node_modules, vendor-kopie overgeslagen.');
}

// shpjs (Shapefile .zip inlezen)
const shpBron = path.join(wortel, 'node_modules', 'shpjs', 'dist', 'shp.js');
const shpDoel = path.join(wortel, 'vendor', 'shpjs');
if (fs.existsSync(shpBron)) {
  fs.mkdirSync(shpDoel, { recursive: true });
  fs.copyFileSync(shpBron, path.join(shpDoel, 'shp.js'));
  console.log('shpjs gekopieerd naar vendor/shpjs/.');
} else {
  console.warn('shpjs niet gevonden in node_modules, vendor-kopie overgeslagen.');
}

// JSZip (pakketten exporteren/importeren en de knop Downloads)
const jszipBron = path.join(wortel, 'node_modules', 'jszip', 'dist', 'jszip.js');
const jszipDoel = path.join(wortel, 'vendor', 'jszip');
if (fs.existsSync(jszipBron)) {
  fs.mkdirSync(jszipDoel, { recursive: true });
  fs.copyFileSync(jszipBron, path.join(jszipDoel, 'jszip.js'));
  console.log('JSZip gekopieerd naar vendor/jszip/.');
} else {
  console.warn('JSZip niet gevonden in node_modules, vendor-kopie overgeslagen.');
}

// pdf.js (PDF-pagina's omzetten naar afbeelding). Dit zijn ES-modules en worden
// daarom pas geladen op het moment dat iemand echt een PDF toevoegt (zie pdf-plaatsen.js);
// dat werkt via de bewerkserver en de gepubliceerde website, maar niet bij het losse
// zip-bestand (file://), omdat Chrome modules dan blokkeert. Een oudere, niet-module
// versie van pdf.js bevat een bekend lek (CVE/GHSA-wgrm-67xf-hhpq) en is daarom bewust
// niet gebruikt.
const pdfjsBron = path.join(wortel, 'node_modules', 'pdfjs-dist', 'build');
const pdfjsDoel = path.join(wortel, 'vendor', 'pdfjs');
if (fs.existsSync(pdfjsBron)) {
  fs.mkdirSync(pdfjsDoel, { recursive: true });
  fs.copyFileSync(path.join(pdfjsBron, 'pdf.min.mjs'), path.join(pdfjsDoel, 'pdf.min.mjs'));
  fs.copyFileSync(path.join(pdfjsBron, 'pdf.worker.min.mjs'), path.join(pdfjsDoel, 'pdf.worker.min.mjs'));
  console.log('pdf.js gekopieerd naar vendor/pdfjs/.');
} else {
  console.warn('pdf.js niet gevonden in node_modules, vendor-kopie overgeslagen.');
}
