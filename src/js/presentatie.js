// Presentatiemodus: volledig scherm, met pijltjestoetsen/spatie door de hoofdstukken heen.
// Werkt zowel in bewerk- als in bekijkmodus; de oorspronkelijke laag-zichtbaarheid wordt
// bij het afsluiten weer teruggezet (zie lagen.js: kopieerZichtbaarheid/zetZichtbaarheidTerug).

(function () {
  let huidigeIndex = 0;
  let actief = false;
  let zichtbaarheidBijStart = null;

  function hoofdstukken() {
    return App.kaartData.hoofdstukken || [];
  }

  function toonHoofdstuk(index) {
    const lijst = hoofdstukken();
    if (!lijst.length) return;
    huidigeIndex = Math.max(0, Math.min(index, lijst.length - 1));
    const hoofdstuk = lijst[huidigeIndex];

    document.getElementById('presentatie-titel').textContent = hoofdstuk.titel || '';
    document.getElementById('presentatie-tekst').innerHTML = hoofdstuk.tekst || '';
    document.getElementById('presentatie-voortgang').textContent = (huidigeIndex + 1) + ' / ' + lijst.length;
    document.getElementById('presentatie-vorige').disabled = huidigeIndex === 0;
    document.getElementById('presentatie-volgende').disabled = huidigeIndex === lijst.length - 1;

    App.hoofdstukken.gaNaar(hoofdstuk);
  }

  async function start() {
    if (!hoofdstukken().length) {
      alert('Er zijn nog geen hoofdstukken om te presenteren. Maak er eerst een aan in het paneel "Hoofdstukken".');
      return;
    }
    actief = true;
    zichtbaarheidBijStart = App.lagen.kopieerZichtbaarheid();
    document.getElementById('presentatie-overlay').hidden = false;
    document.body.classList.add('presentatie-actief');
    try { await document.documentElement.requestFullscreen(); } catch (fout) { /* werkt ook prima zonder volledig scherm */ }
    setTimeout(() => App.kaart.invalidateSize(), 150);
    toonHoofdstuk(0);
    document.addEventListener('keydown', opToets);
  }

  function stop() {
    if (!actief) return;
    actief = false;
    document.getElementById('presentatie-overlay').hidden = true;
    document.body.classList.remove('presentatie-actief');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.removeEventListener('keydown', opToets);
    if (zichtbaarheidBijStart) App.lagen.zetZichtbaarheidTerug(zichtbaarheidBijStart);
    setTimeout(() => App.kaart.invalidateSize(), 150);
  }

  function opToets(e) {
    if (!actief) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); toonHoofdstuk(huidigeIndex + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); toonHoofdstuk(huidigeIndex - 1); }
    else if (e.key === 'Escape') { stop(); }
  }

  function init() {
    document.getElementById('presenteren-knop').addEventListener('click', start);
    document.getElementById('presentatie-sluiten').addEventListener('click', stop);
    document.getElementById('presentatie-vorige').addEventListener('click', () => toonHoofdstuk(huidigeIndex - 1));
    document.getElementById('presentatie-volgende').addEventListener('click', () => toonHoofdstuk(huidigeIndex + 1));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) stop(); });
  }

  App.presentatie = { init, start, stop };
})();
