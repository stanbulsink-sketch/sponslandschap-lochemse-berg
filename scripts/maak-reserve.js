// Maakt reserve-screenshots: per hoofdstuk een schermafbeelding van de kaart (1920x1080,
// beamerformaat), plus een reserve.html die deze louter als afbeeldingen toont. Dit is de
// vangnet-versie voor als tijdens een presentatie het wifi uitvalt: geen kaart, geen
// internet nodig, alleen de al gemaakte plaatjes.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const wortel = path.join(__dirname, '..');
const distMap = path.join(wortel, 'dist');
const mediaMap = path.join(distMap, 'reserve-media');

function escapeHtml(tekst) {
  return String(tekst || '').replace(/[&<>"']/g, (teken) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[teken]));
}

async function maakSchermafbeeldingen(kaartData) {
  fs.mkdirSync(mediaMap, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const indexPad = 'file://' + path.join(distMap, 'index.html');
  await page.goto(indexPad);
  await page.waitForTimeout(1500);

  const bestanden = [];
  for (let i = 0; i < kaartData.hoofdstukken.length; i++) {
    await page.evaluate((index) => {
      const hoofdstuk = window.App.kaartData.hoofdstukken[index];
      window.App.hoofdstukken.gaNaar(hoofdstuk);
    }, i);
    await page.waitForTimeout(2000);
    const bestandsnaam = `hoofdstuk-${i + 1}.png`;
    await page.screenshot({ path: path.join(mediaMap, bestandsnaam) });
    bestanden.push(bestandsnaam);
    console.log(`  Schermafbeelding gemaakt: ${bestandsnaam} (${kaartData.hoofdstukken[i].titel || '(naamloos)'})`);
  }

  await browser.close();
  return bestanden;
}

function schrijfReserveHtml(kaartData, bestanden) {
  const dias = kaartData.hoofdstukken.map((hoofdstuk, i) => `
    <section class="dia" data-index="${i}" ${i === 0 ? '' : 'hidden'}>
      <img src="reserve-media/${bestanden[i]}" alt="" />
      <div class="paneel">
        <div class="voortgang">${i + 1} / ${kaartData.hoofdstukken.length}</div>
        <h2>${escapeHtml(hoofdstuk.titel)}</h2>
        <div class="tekst">${hoofdstuk.tekst || ''}</div>
      </div>
    </section>`).join('\n');

  const html = `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(kaartData.titel)} - reserve</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #000; font-family: "Segoe UI", Arial, sans-serif; }
  .dia { position: relative; width: 100%; height: 100vh; }
  .dia img { width: 100%; height: 100%; object-fit: contain; background: #fff; display: block; }
  .paneel {
    position: fixed; left: 0; right: 0; bottom: 0;
    background: rgba(18, 52, 48, 0.92); color: #f4f1ea;
    padding: 1.5rem min(6rem, 10vw); max-height: 40vh; overflow-y: auto;
  }
  .voortgang { font-size: 15px; opacity: 0.8; margin-bottom: 0.3rem; }
  .paneel h2 { font-size: 32px; margin: 0 0 0.5rem; }
  .paneel .tekst { font-size: 18px; line-height: 1.5; }
  .pijl {
    position: fixed; top: 50%; transform: translateY(-50%);
    width: 56px; height: 56px; border-radius: 50%; border: none;
    background: rgba(18, 52, 48, 0.75); color: #fff; font-size: 32px; cursor: pointer;
  }
  .pijl:disabled { opacity: 0.3; cursor: default; }
  .pijl-links { left: 1.5rem; }
  .pijl-rechts { right: 1.5rem; }
  .vangnet-melding {
    position: fixed; top: 0; left: 0; right: 0; background: #c8862e; color: #123430;
    font-weight: 600; text-align: center; padding: 0.4rem; font-size: 14px; z-index: 10;
  }
</style>
</head>
<body>
  <div class="vangnet-melding">Reservevertoning (schermafbeeldingen) - gebruik dit alleen als de live kaart niet beschikbaar is.</div>
  ${dias}
  <button type="button" class="pijl pijl-links" id="vorige">‹</button>
  <button type="button" class="pijl pijl-rechts" id="volgende">›</button>
  <script>
    const dias = Array.from(document.querySelectorAll('.dia'));
    let huidig = 0;
    function toon(i) {
      huidig = Math.max(0, Math.min(i, dias.length - 1));
      dias.forEach((d, j) => { d.hidden = j !== huidig; });
      document.getElementById('vorige').disabled = huidig === 0;
      document.getElementById('volgende').disabled = huidig === dias.length - 1;
    }
    document.getElementById('vorige').addEventListener('click', () => toon(huidig - 1));
    document.getElementById('volgende').addEventListener('click', () => toon(huidig + 1));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); toon(huidig + 1); }
      else if (e.key === 'ArrowLeft') { toon(huidig - 1); }
    });
    toon(0);
  </script>
</body>
</html>
`;
  fs.writeFileSync(path.join(distMap, 'reserve.html'), html, 'utf8');
}

async function main() {
  const kaartData = JSON.parse(fs.readFileSync(path.join(wortel, 'project', 'kaart.json'), 'utf8'));
  if (!kaartData.hoofdstukken.length) {
    console.log('Geen hoofdstukken, reserve.html wordt overgeslagen.');
    return;
  }
  const bestanden = await maakSchermafbeeldingen(kaartData);
  schrijfReserveHtml(kaartData, bestanden);
  console.log('reserve.html gemaakt.');
}

main();
