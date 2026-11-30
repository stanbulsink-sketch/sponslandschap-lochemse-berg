// PDF-pagina kiezen en als afbeelding plaatsen (via georeferentie.js).
// pdf.js wordt pas geladen op het moment dat iemand echt een PDF toevoegt: het zijn
// ES-modules (de nieuwste, veilige pdf.js-versie levert geen oudere "gewone script"-
// vorm meer), die via de bewerkserver en de gepubliceerde website werken maar niet in
// het losse zip-bestand (file://) — Chrome blokkeert modules daar. Zie ook OPDRACHT.md.

(function () {
  let pdfjsLib = null;

  async function laadPdfJs() {
    if (pdfjsLib) return pdfjsLib;
    pdfjsLib = await import('/vendor/pdfjs/pdf.min.mjs');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
    return pdfjsLib;
  }

  async function renderPaginaNaarDataUrl(pdfDocument, paginaNummer, schaal) {
    const pagina = await pdfDocument.getPage(paginaNummer);
    const viewport = pagina.getViewport({ scale: schaal });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await pagina.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    return canvas.toDataURL('image/png');
  }

  async function voegPdfToe(bestand) {
    let lib;
    try {
      lib = await laadPdfJs();
    } catch (fout) {
      alert(
        'PDF\'s inlezen lukt hier niet. Dit werkt wel via "npm run bewerk" of de gepubliceerde ' +
        'website, maar niet vanuit het losse zip-bestand — dat is een bewuste keuze, omdat een ' +
        'oudere PDF-bibliotheek die dat wel zou kunnen een bekend beveiligingslek heeft.'
      );
      return;
    }

    const buffer = await bestand.arrayBuffer();
    const pdfDocument = await lib.getDocument({ data: buffer }).promise;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal modal-breed">
        <h2>Kies een pagina uit ${escapeHtml(bestand.name)}</h2>
        <div class="pdf-paginas"></div>
        <div class="modal-knoppen"><button type="button" class="knop knop-licht" data-actie="annuleren">Annuleren</button></div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector('[data-actie="annuleren"]').addEventListener('click', () => overlay.remove());

    const paginasEl = overlay.querySelector('.pdf-paginas');
    for (let i = 1; i <= pdfDocument.numPages; i++) {
      const miniatuur = await renderPaginaNaarDataUrl(pdfDocument, i, 0.35);
      const knop = document.createElement('button');
      knop.type = 'button';
      knop.className = 'pdf-pagina-knop';
      knop.innerHTML = `<img src="${miniatuur}" alt="" /><span>Pagina ${i}</span>`;
      knop.addEventListener('click', async () => {
        overlay.remove();
        const basis = bestand.name.replace(/\.pdf$/i, '');
        const volledigeDataUrl = await renderPaginaNaarDataUrl(pdfDocument, i, 2);
        App.georeferentie.plaatsNieuweAfbeelding(volledigeDataUrl, {
          naam: `${basis} (pagina ${i})`,
          groep: 'Ondergrond',
          bronBestandsnaam: `${basis}-pagina${i}.png`
        });
      });
      paginasEl.appendChild(knop);
    }
  }

  App.pdfPlaatsen = { voegPdfToe };
})();
