// Bouwt de alleen-lezenversie in dist/: een kopie van de app die zonder lokale server werkt,
// met de inhoud van project/kaart.json ingebakken in data.js (geen fetch, dat blokkeert bij
// file:// en bestaat niet op GitHub Pages). Wordt gebruikt door zowel "npm run publiceer"
// (lokaal) als de GitHub Actions-workflow die naar GitHub Pages publiceert.
const fs = require('fs');
const path = require('path');

const wortel = path.join(__dirname, '..');
const distMap = path.join(wortel, 'dist');

function schoon() {
  fs.rmSync(distMap, { recursive: true, force: true });
  fs.mkdirSync(distMap, { recursive: true });
}

function kopieer(bron, doelnaam) {
  const doel = path.join(distMap, doelnaam);
  if (!fs.existsSync(bron)) return;
  fs.cpSync(bron, doel, { recursive: true });
}

function schrijfDataJs() {
  const kaartBestand = path.join(wortel, 'project', 'kaart.json');
  const kaartData = JSON.parse(fs.readFileSync(kaartBestand, 'utf8'));
  const inhoud = '// Automatisch gegenereerd door scripts/bouw-dist.js - bevat de inhoud van project/kaart.json.\n' +
    'window.KAART_DATA = ' + JSON.stringify(kaartData, null, 2) + ';\n';
  fs.writeFileSync(path.join(distMap, 'data.js'), inhoud, 'utf8');
}

function voegDataJsToeAanHtml() {
  const indexPad = path.join(distMap, 'index.html');
  let html = fs.readFileSync(indexPad, 'utf8');
  if (html.includes('data.js')) return;
  html = html.replace(
    '<script>window.App = {};</script>',
    '<script src="data.js"></script>\n  <script>window.App = {};</script>'
  );
  fs.writeFileSync(indexPad, html, 'utf8');
}

function bouw() {
  schoon();
  kopieer(path.join(wortel, 'src', 'index.html'), 'index.html');
  kopieer(path.join(wortel, 'src', 'css'), path.join('src', 'css'));
  kopieer(path.join(wortel, 'src', 'js'), path.join('src', 'js'));
  kopieer(path.join(wortel, 'vendor'), 'vendor');
  kopieer(path.join(wortel, 'project', 'media'), path.join('project', 'media'));
  schrijfDataJs();
  voegDataJsToeAanHtml();
  console.log('dist/ gebouwd.');
}

bouw();
