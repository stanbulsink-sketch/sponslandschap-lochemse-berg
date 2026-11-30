// Hoofdstukken: aanmaken/bewerken/verslepen/verwijderen (bewerkmodus), en naar een
// hoofdstuk "vliegen" met de juiste lagen aan (bekijkmodus + presentatiemodus).

(function () {
  const open = {}; // hoofdstukId -> is de inline-editor open?

  function vind(id) {
    return App.kaartData.hoofdstukken.find((h) => h.id === id);
  }

  function nieuwHoofdstuk() {
    const hoofdstuk = { id: genereerId('hoofdstuk'), titel: 'Nieuw hoofdstuk', tekst: '', afbeelding: null, beeld: null, zichtbareLagen: null };
    App.kaartData.hoofdstukken.push(hoofdstuk);
    open[hoofdstuk.id] = true;
    ververs();
    App.slaOp();
    const nieuweRij = document.querySelector(`[data-hoofdstuk-id="${hoofdstuk.id}"] .hoofdstuk-editor input[type="text"]`);
    if (nieuweRij) { nieuweRij.focus(); nieuweRij.select(); }
  }

  function verwijderHoofdstuk(id) {
    const hoofdstuk = vind(id);
    if (!hoofdstuk) return;
    if (!confirm(`Hoofdstuk "${hoofdstuk.titel || '(naamloos)'}" verwijderen?`)) return;
    App.kaartData.hoofdstukken = App.kaartData.hoofdstukken.filter((h) => h.id !== id);
    ververs();
    App.slaOp();
  }

  function verplaats(bronId, doelId) {
    const lijst = App.kaartData.hoofdstukken;
    const bronIndex = lijst.findIndex((h) => h.id === bronId);
    const doelIndex = lijst.findIndex((h) => h.id === doelId);
    if (bronIndex === -1 || doelIndex === -1) return;
    const [verplaatst] = lijst.splice(bronIndex, 1);
    lijst.splice(doelIndex, 0, verplaatst);
    ververs();
    App.slaOp();
  }

  function legVast(id) {
    const hoofdstuk = vind(id);
    if (!hoofdstuk) return;
    hoofdstuk.beeld = { centrum: [App.kaart.getCenter().lat, App.kaart.getCenter().lng], zoom: App.kaart.getZoom() };
    hoofdstuk.zichtbareLagen = App.kaartData.lagen.filter((l) => l.zichtbaar).map((l) => l.id);
    App.slaOp();
    const statusEl = document.querySelector(`[data-hoofdstuk-id="${id}"] .hoofdstuk-status`);
    const knop = document.querySelector(`[data-hoofdstuk-id="${id}"] .hoofdstuk-vastleggen-knop`);
    if (statusEl) statusEl.textContent = `Vastgelegd: uitsnede + ${hoofdstuk.zichtbareLagen.length} zichtbare laag/lagen.`;
    if (knop) knop.textContent = 'Huidig kaartbeeld opnieuw vastleggen';
  }

  async function voegAfbeeldingToe(id, bestand) {
    const hoofdstuk = vind(id);
    if (!hoofdstuk || !bestand.type.startsWith('image/')) return;
    try {
      const dataUrl = await verkleinAfbeeldingNaarDataUrl(bestand);
      const pad = await uploadNaarMedia(dataUrl, bestand.name);
      hoofdstuk.afbeelding = { pad };
      open[id] = true;
      ververs();
      App.slaOp();
    } catch (fout) {
      console.error('Afbeelding uploaden mislukt:', fout);
    }
  }

  function verwijderAfbeelding(id) {
    const hoofdstuk = vind(id);
    if (!hoofdstuk) return;
    hoofdstuk.afbeelding = null;
    open[id] = true;
    ververs();
    App.slaOp();
  }

  // Kaart laten "vliegen" naar een hoofdstuk en de bijbehorende lagen aanzetten.
  // Gebruikt door de hoofdstukkenlijst in bekijkmodus en door presentatie.js.
  function gaNaar(hoofdstuk) {
    if (hoofdstuk.beeld) App.kaart.flyTo(hoofdstuk.beeld.centrum, hoofdstuk.beeld.zoom);
    if (hoofdstuk.zichtbareLagen) App.lagen.pasZichtbaarheidToe(hoofdstuk.zichtbareLagen);
  }

  // --- Lagenpaneel-achtige UI ---

  function toggleEditor(li, hoofdstuk) {
    const bestaand = li.querySelector('.hoofdstuk-editor');
    if (bestaand) { bestaand.remove(); open[hoofdstuk.id] = false; return; }
    document.querySelectorAll('.hoofdstuk-editor').forEach((el) => el.remove());
    for (const key of Object.keys(open)) open[key] = false;
    li.appendChild(maakEditor(hoofdstuk));
    open[hoofdstuk.id] = true;
  }

  function maakEditor(hoofdstuk) {
    const editor = document.createElement('div');
    editor.className = 'hoofdstuk-editor';

    function veldRij(labelTekst, element) {
      const wrap = document.createElement('label');
      wrap.className = 'stijl-veld';
      const span = document.createElement('span');
      span.textContent = labelTekst;
      wrap.append(span, element);
      return wrap;
    }

    const titelInvoer = document.createElement('input');
    titelInvoer.type = 'text';
    titelInvoer.value = hoofdstuk.titel;
    titelInvoer.addEventListener('input', () => {
      hoofdstuk.titel = titelInvoer.value;
      const titelSpan = editor.closest('.hoofdstuk-rij').querySelector('.hoofdstuk-titel');
      titelSpan.textContent = hoofdstuk.titel || '(naamloos hoofdstuk)';
      App.slaOp();
    });
    editor.appendChild(veldRij('Titel', titelInvoer));

    const tekstLabel = document.createElement('span');
    tekstLabel.className = 'veld-label';
    tekstLabel.textContent = 'Tekst';
    const toolbar = document.createElement('div');
    toolbar.className = 'teksteditor-knoppen';
    toolbar.innerHTML = `
      <button type="button" data-cmd="bold" title="Vet"><b>V</b></button>
      <button type="button" data-cmd="italic" title="Cursief"><i>C</i></button>
      <button type="button" data-cmd="insertUnorderedList" title="Lijst">&bull; Lijst</button>
      <button type="button" data-cmd="createLink" title="Link">Link</button>
    `;
    const tekstVeld = document.createElement('div');
    tekstVeld.className = 'teksteditor-inhoud';
    tekstVeld.contentEditable = 'true';
    tekstVeld.innerHTML = hoofdstuk.tekst || '';
    tekstVeld.addEventListener('input', () => { hoofdstuk.tekst = tekstVeld.innerHTML; App.slaOp(); });
    toolbar.querySelectorAll('button').forEach((knop) => {
      knop.addEventListener('click', () => {
        const cmd = knop.dataset.cmd;
        tekstVeld.focus();
        if (cmd === 'createLink') {
          const url = prompt('Naar welke link moet dit verwijzen?');
          if (url) document.execCommand(cmd, false, url);
        } else {
          document.execCommand(cmd, false, null);
        }
        hoofdstuk.tekst = tekstVeld.innerHTML;
        App.slaOp();
      });
    });
    editor.append(tekstLabel, toolbar, tekstVeld);

    const afbeeldingLabel = document.createElement('span');
    afbeeldingLabel.className = 'veld-label';
    afbeeldingLabel.textContent = 'Afbeelding (optioneel)';
    editor.appendChild(afbeeldingLabel);
    if (hoofdstuk.afbeelding) {
      const kaartje = document.createElement('div');
      kaartje.className = 'afbeelding-kaart';
      const img = document.createElement('img');
      img.src = hoofdstuk.afbeelding.pad;
      const verwijderKnop = document.createElement('button');
      verwijderKnop.type = 'button';
      verwijderKnop.className = 'icoonknop';
      verwijderKnop.textContent = '×';
      verwijderKnop.title = 'Afbeelding verwijderen';
      verwijderKnop.addEventListener('click', () => verwijderAfbeelding(hoofdstuk.id));
      kaartje.append(img, verwijderKnop);
      editor.appendChild(kaartje);
    } else {
      const dropzone = document.createElement('div');
      dropzone.className = 'dropzone';
      dropzone.textContent = 'Sleep een afbeelding hierheen of klik om te kiezen';
      const bestandsinvoer = document.createElement('input');
      bestandsinvoer.type = 'file';
      bestandsinvoer.accept = 'image/*';
      bestandsinvoer.hidden = true;
      dropzone.addEventListener('click', () => bestandsinvoer.click());
      bestandsinvoer.addEventListener('change', () => { if (bestandsinvoer.files[0]) voegAfbeeldingToe(hoofdstuk.id, bestandsinvoer.files[0]); });
      dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('sleep-doel'); });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('sleep-doel'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('sleep-doel');
        if (e.dataTransfer.files[0]) voegAfbeeldingToe(hoofdstuk.id, e.dataTransfer.files[0]);
      });
      editor.append(dropzone, bestandsinvoer);
    }

    const vastleggenKnop = document.createElement('button');
    vastleggenKnop.type = 'button';
    vastleggenKnop.className = 'knop-klein knop-breed hoofdstuk-vastleggen-knop';
    vastleggenKnop.textContent = hoofdstuk.beeld ? 'Huidig kaartbeeld opnieuw vastleggen' : 'Huidig kaartbeeld vastleggen';
    vastleggenKnop.addEventListener('click', () => legVast(hoofdstuk.id));
    editor.appendChild(vastleggenKnop);

    const statusEl = document.createElement('p');
    statusEl.className = 'hoofdstuk-status';
    statusEl.textContent = hoofdstuk.beeld
      ? `Vastgelegd: uitsnede + ${hoofdstuk.zichtbareLagen ? hoofdstuk.zichtbareLagen.length : 0} zichtbare laag/lagen.`
      : 'Nog geen kaartbeeld vastgelegd.';
    editor.appendChild(statusEl);

    return editor;
  }

  function maakRij(hoofdstuk) {
    const li = document.createElement('li');
    li.className = 'hoofdstuk-rij';
    li.dataset.hoofdstukId = hoofdstuk.id;

    const kop = document.createElement('div');
    kop.className = 'hoofdstuk-rij-kop';
    const titelEl = document.createElement('span');
    titelEl.className = 'hoofdstuk-titel';
    titelEl.textContent = hoofdstuk.titel || '(naamloos hoofdstuk)';
    kop.appendChild(titelEl);

    if (App.bewerkbaar) {
      li.draggable = true;
      const verwijderKnop = document.createElement('button');
      verwijderKnop.type = 'button';
      verwijderKnop.className = 'icoonknop';
      verwijderKnop.title = 'Hoofdstuk verwijderen';
      verwijderKnop.textContent = '🗑';
      verwijderKnop.addEventListener('click', (e) => { e.stopPropagation(); verwijderHoofdstuk(hoofdstuk.id); });
      kop.appendChild(verwijderKnop);
      kop.addEventListener('click', () => toggleEditor(li, hoofdstuk));

      li.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', hoofdstuk.id); e.dataTransfer.effectAllowed = 'move'; });
      li.addEventListener('dragover', (e) => { e.preventDefault(); li.classList.add('sleep-doel'); });
      li.addEventListener('dragleave', () => li.classList.remove('sleep-doel'));
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        li.classList.remove('sleep-doel');
        const bronId = e.dataTransfer.getData('text/plain');
        if (bronId && bronId !== hoofdstuk.id) verplaats(bronId, hoofdstuk.id);
      });
    } else {
      kop.addEventListener('click', () => gaNaar(hoofdstuk));
    }

    li.appendChild(kop);
    if (App.bewerkbaar && open[hoofdstuk.id]) li.appendChild(maakEditor(hoofdstuk));
    return li;
  }

  function ververs() {
    const lijst = document.getElementById('hoofdstukkenlijst');
    lijst.innerHTML = '';
    for (const hoofdstuk of App.kaartData.hoofdstukken) lijst.appendChild(maakRij(hoofdstuk));
  }

  function init() {
    ververs();
    if (App.bewerkbaar) {
      document.getElementById('hoofdstuk-toevoegen-knop').addEventListener('click', nieuwHoofdstuk);
    }
  }

  App.hoofdstukken = { init, ververs, gaNaar };
})();
