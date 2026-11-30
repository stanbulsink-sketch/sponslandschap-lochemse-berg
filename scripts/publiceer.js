// npm run publiceer: openbaarheidscheck, bouwt dist/, maakt reserve-screenshots en de zip,
// en pusht naar GitHub (als daar een remote voor is ingesteld).
const readline = require('readline');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const wortel = path.join(__dirname, '..');

// Stelt de vragen één voor één via het 'line'-event (niet rl.question() herhaald aanroepen -
// dat verwerkt meerdere snel na elkaar binnenkomende regels onbetrouwbaar).
function stelVragen(vragen) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let i = 0;
    let gestopt = false;
    rl.setPrompt(vragen[0]);
    rl.prompt();
    rl.on('line', (regel) => {
      const antwoord = regel.trim().toLowerCase();
      if (antwoord !== 'ja' && antwoord !== 'j') {
        gestopt = true;
        rl.close();
        return;
      }
      i++;
      if (i < vragen.length) {
        rl.setPrompt(vragen[i]);
        rl.prompt();
      } else {
        rl.close();
      }
    });
    rl.on('close', () => resolve(!gestopt));
  });
}

async function openbaarheidscheck() {
  const kaartData = JSON.parse(fs.readFileSync(path.join(wortel, 'project', 'kaart.json'), 'utf8'));
  const lagenZonderBron = kaartData.lagen.filter((l) => !l.bron || !l.bron.trim());

  console.log('\n--- Checklist openbaarheid (vóór publiceren) ---\n');
  if (lagenZonderBron.length) {
    console.log('Let op: deze lagen hebben nog geen bron ingevuld:');
    lagenZonderBron.forEach((l) => console.log('  - ' + l.naam));
    console.log('');
  } else if (kaartData.lagen.length) {
    console.log('Alle lagen hebben een bron ingevuld.\n');
  }

  const vragen = [
    'Hebben alle lagen een bron? (ja/nee) ',
    'Staan er geen namen van grondeigenaren, adressen of perceelnummers in? (ja/nee) ',
    'Mag data van Vitens, waterschap of Arcadis openbaar gedeeld worden? (ja/nee) '
  ];
  const akkoord = await stelVragen(vragen);
  if (!akkoord) {
    console.log('\nPublicatie gestopt. Pas eerst de inhoud aan en probeer het opnieuw.');
    process.exit(1);
  }
}

function stap(omschrijving, commando) {
  console.log('\n' + omschrijving);
  execSync(commando, { cwd: wortel, stdio: 'inherit' });
}

function heeftOnopgeslagenWijzigingen() {
  const status = execSync('git status --porcelain', { cwd: wortel }).toString();
  return status.trim().length > 0;
}

function heeftRemote() {
  try {
    execSync('git remote get-url origin', { cwd: wortel, stdio: 'pipe' });
    return true;
  } catch (fout) {
    return false;
  }
}

async function main() {
  await openbaarheidscheck();

  stap('Kaart wordt gebouwd (dist/)...', 'node scripts/bouw-dist.js');
  stap('Reserve-screenshots maken (dit kan een minuutje duren)...', 'node scripts/maak-reserve.js');
  stap('Zip-bestand maken...', 'node scripts/maak-zip.js');

  if (!heeftRemote()) {
    console.log('\nNog geen GitHub-remote ingesteld. dist/ en de zip staan klaar om lokaal te bekijken.');
    console.log('Zie README.md om de koppeling met GitHub op te zetten.');
    return;
  }

  if (heeftOnopgeslagenWijzigingen()) {
    stap('Wijzigingen committen...', 'git add -A && git commit -m "Publiceren: kaartinhoud bijgewerkt"');
  }

  try {
    stap('Naar GitHub pushen...', 'git push');
    console.log('\nKlaar! Zodra GitHub Actions is doorgelopen, staat de site live op GitHub Pages.');
  } catch (fout) {
    console.log('\nPushen naar GitHub is niet gelukt. Controleer je internetverbinding en GitHub-inloggegevens.');
    process.exit(1);
  }
}

main();
