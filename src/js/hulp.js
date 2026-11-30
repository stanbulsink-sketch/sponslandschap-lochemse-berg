// Kleine hulpfuncties die door meerdere scripts gebruikt worden.

function escapeHtml(tekst) {
  return String(tekst).replace(/[&<>"']/g, (teken) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[teken]));
}

function genereerId(voorvoegsel) {
  const willekeurig = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random()).slice(0, 8);
  return voorvoegsel + '-' + willekeurig;
}

function nieuweFeatureEigenschappen() {
  return { _id: crypto.randomUUID(), titel: '', tekst: '', bron: '', afbeeldingen: [], velden: {} };
}

// Verkleint een afbeelding tot webgrootte (max 1600px breed) en geeft een data-URL terug.
// Kleinere afbeeldingen blijven ongewijzigd (geen kwaliteitsverlies voor bijv. kleine iconen).
function verkleinAfbeeldingNaarDataUrl(bestand) {
  return new Promise((resolve, reject) => {
    const lezer = new FileReader();
    lezer.onerror = reject;
    lezer.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (img.width <= 1600) { resolve(lezer.result); return; }
        const schaal = 1600 / img.width;
        const canvas = document.createElement('canvas');
        canvas.width = 1600;
        canvas.height = Math.round(img.height * schaal);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = lezer.result;
    };
    lezer.readAsDataURL(bestand);
  });
}

// Upload een (al verkleinde) data-URL naar project/media/ via de bewerkserver en geeft het webpad terug.
async function uploadNaarMedia(dataUrl, bestandsnaam) {
  const respons = await fetch('/api/media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bestandsnaam, dataUrl })
  });
  const resultaat = await respons.json();
  return resultaat.pad;
}
