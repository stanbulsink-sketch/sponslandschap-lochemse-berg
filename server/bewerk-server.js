// Lokale server voor bewerkmodus ("npm run bewerk").
// Serveert de app en biedt /api/kaart aan om project/kaart.json te lezen en op te slaan.
// Draait alleen lokaal bij de groepsleden; GitHub Pages heeft deze server niet,
// waardoor de app daar automatisch in alleen-lezenmodus valt (zie src/js/app.js).
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const wortel = path.join(__dirname, '..');
const kaartBestand = path.join(wortel, 'project', 'kaart.json');
const poort = 8420;

const app = express();
app.use(express.json({ limit: '25mb' }));

app.use('/vendor', express.static(path.join(wortel, 'vendor')));
app.use('/src', express.static(path.join(wortel, 'src')));
app.use('/project/media', express.static(path.join(wortel, 'project', 'media')));
app.get('/', (req, res) => {
  res.sendFile(path.join(wortel, 'src', 'index.html'));
});

app.get('/api/kaart', (req, res) => {
  fs.readFile(kaartBestand, 'utf8', (fout, inhoud) => {
    if (fout) {
      res.status(500).json({ fout: 'Kan project/kaart.json niet lezen: ' + fout.message });
      return;
    }
    res.type('application/json').send(inhoud);
  });
});

app.post('/api/kaart', (req, res) => {
  const inhoud = JSON.stringify(req.body, null, 2);
  fs.writeFile(kaartBestand, inhoud, 'utf8', (fout) => {
    if (fout) {
      res.status(500).json({ fout: 'Kan project/kaart.json niet opslaan: ' + fout.message });
      return;
    }
    res.json({ ok: true });
  });
});

// Slaat een afbeelding (als data-URL vanuit het infopaneel) op in project/media/
// en geeft het webpad terug waaronder de app hem meteen kan tonen.
app.post('/api/media', (req, res) => {
  const { bestandsnaam, dataUrl } = req.body || {};
  const overeenkomst = typeof dataUrl === 'string' && dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (!overeenkomst) {
    res.status(400).json({ fout: 'Geen geldige afbeelding ontvangen' });
    return;
  }
  const mediaMap = path.join(wortel, 'project', 'media');
  fs.mkdirSync(mediaMap, { recursive: true });

  const data = Buffer.from(overeenkomst[2], 'base64');
  const extensie = overeenkomst[1].split('/')[1].replace('jpeg', 'jpg');
  const veiligeNaam = (bestandsnaam || 'afbeelding')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 60) || 'afbeelding';
  const bestand = Date.now() + '-' + crypto.randomBytes(3).toString('hex') + '-' + veiligeNaam + '.' + extensie;

  fs.writeFile(path.join(mediaMap, bestand), data, (fout) => {
    if (fout) {
      res.status(500).json({ fout: 'Kan afbeelding niet opslaan: ' + fout.message });
      return;
    }
    res.json({ pad: '/project/media/' + bestand });
  });
});

app.listen(poort, () => {
  console.log('');
  console.log('  Sponslandschap Lochemse Berg - bewerkserver');
  console.log('  Open in je browser: http://localhost:' + poort + '/');
  console.log('  Stoppen met Ctrl+C');
  console.log('');
});
