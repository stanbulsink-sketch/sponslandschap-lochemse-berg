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
