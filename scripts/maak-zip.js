// Zet de inhoud van dist/ in een zip-bestand dat na uitpakken werkt door index.html
// te dubbelklikken (geen server nodig). Gebruikt het systeem-commando "zip".
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const wortel = path.join(__dirname, '..');
const distMap = path.join(wortel, 'dist');
const zipPad = path.join(wortel, 'lochemse-berg-kaart.zip');

if (!fs.existsSync(distMap)) {
  console.error('dist/ bestaat niet. Draai eerst: node scripts/bouw-dist.js');
  process.exit(1);
}

fs.rmSync(zipPad, { force: true });
execSync(`zip -r -q "${zipPad}" .`, { cwd: distMap });
const grootteMb = (fs.statSync(zipPad).size / 1024 / 1024).toFixed(1);
console.log(`lochemse-berg-kaart.zip gemaakt (${grootteMb} MB).`);
