// Samenwerken zonder git: lagen + hoofdstukken (met hun afbeeldingen) exporteren als één
// zip-pakket, dat een ander (of jijzelf op een andere computer) weer kan importeren door
// het pakket gewoon op de kaart te slepen - net als elk ander bestand bij "+ Kaart toevoegen".

(function () {
  function verzamelMediaPaden(lagen, hoofdstukken) {
    const paden = new Set();
    for (const laag of lagen) {
      if (laag.type === 'raster' && laag.raster && laag.raster.pad) paden.add(laag.raster.pad);
      if (laag.features) {
        for (const feature of laag.features.features) {
          for (const afb of (feature.properties && feature.properties.afbeeldingen) || []) paden.add(afb.pad);
        }
      }
    }
    for (const hoofdstuk of hoofdstukken) {
      if (hoofdstuk.afbeelding && hoofdstuk.afbeelding.pad) paden.add(hoofdstuk.afbeelding.pad);
    }
    return Array.from(paden);
  }

  function herschrijfMediaPaden(lagen, hoofdstukken, mapping) {
    for (const laag of lagen) {
      if (laag.type === 'raster' && laag.raster && mapping[laag.raster.pad]) laag.raster.pad = mapping[laag.raster.pad];
      if (laag.features) {
        for (const feature of laag.features.features) {
          for (const afb of (feature.properties && feature.properties.afbeeldingen) || []) {
            if (mapping[afb.pad]) afb.pad = mapping[afb.pad];
          }
        }
      }
    }
    for (const hoofdstuk of hoofdstukken) {
      if (hoofdstuk.afbeelding && mapping[hoofdstuk.afbeelding.pad]) hoofdstuk.afbeelding.pad = mapping[hoofdstuk.afbeelding.pad];
    }
  }

  function gokMimeType(bestandsnaam) {
    const ext = bestandsnaam.split('.').pop().toLowerCase();
    if (ext === 'png') return 'image/png';
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    if (ext === 'gif') return 'image/gif';
    if (ext === 'webp') return 'image/webp';
    return 'application/octet-stream';
  }

  async function exporteerPakket() {
    const lagen = JSON.parse(JSON.stringify(App.kaartData.lagen));
    const hoofdstukken = JSON.parse(JSON.stringify(App.kaartData.hoofdstukken));
    const paden = verzamelMediaPaden(lagen, hoofdstukken);

    const zip = new JSZip();
    const mapping = {};
    for (const pad of paden) {
      try {
        const respons = await fetch(pad);
        const blob = await respons.blob();
        const bestandsnaam = pad.split('/').pop();
        zip.file('media/' + bestandsnaam, blob);
        mapping[pad] = 'media/' + bestandsnaam;
      } catch (fout) {
        console.error('Kon afbeelding niet meenemen in het pakket:', pad, fout);
      }
    }
    herschrijfMediaPaden(lagen, hoofdstukken, mapping);
    zip.file('pakket.json', JSON.stringify({ versie: 1, lagen, hoofdstukken }, null, 2));

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sponslandschap-pakket-' + new Date().toISOString().slice(0, 10) + '.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function isPakketZip(bestand) {
    try {
      const buffer = await leesBestandAlsArrayBuffer(bestand);
      const zip = await JSZip.loadAsync(buffer);
      return !!zip.file('pakket.json');
    } catch (fout) {
      return false;
    }
  }

  async function importeerPakket(bestand) {
    const buffer = await leesBestandAlsArrayBuffer(bestand);
    const zip = await JSZip.loadAsync(buffer);
    const pakketBestand = zip.file('pakket.json');
    if (!pakketBestand) { alert('Dit zip-bestand is geen sponslandschap-pakket (mist pakket.json).'); return; }
    const pakketData = JSON.parse(await pakketBestand.async('string'));

    const mapping = {};
    const mediaNamen = Object.keys(zip.files).filter((naam) => naam.startsWith('media/') && !zip.files[naam].dir);
    for (const naam of mediaNamen) {
      const base64 = await zip.file(naam).async('base64');
      const dataUrl = `data:${gokMimeType(naam)};base64,${base64}`;
      const nieuwPad = await uploadNaarMedia(dataUrl, naam.split('/').pop());
      mapping[naam] = nieuwPad;
    }
    herschrijfMediaPaden(pakketData.lagen, pakketData.hoofdstukken, mapping);

    for (const laag of pakketData.lagen) {
      laag.id = genereerId('laag');
      if (laag.features) {
        for (const feature of laag.features.features) {
          if (feature.properties) feature.properties._id = crypto.randomUUID();
        }
      }
      App.kaartData.lagen.push(laag);
    }
    for (const hoofdstuk of pakketData.hoofdstukken) {
      hoofdstuk.id = genereerId('hoofdstuk');
      App.kaartData.hoofdstukken.push(hoofdstuk);
    }

    App.lagen.renderAlles();
    App.lagen.ververs();
    App.hoofdstukken.ververs();
    App.slaOp();
    alert(`Pakket geïmporteerd: ${pakketData.lagen.length} laag/lagen en ${pakketData.hoofdstukken.length} hoofdstuk(ken) toegevoegd.`);
  }

  function init() {
    const knop = document.getElementById('pakket-exporteren-knop');
    if (knop) knop.addEventListener('click', exporteerPakket);
  }

  App.pakket = { init, isPakketZip, importeerPakket, exporteerPakket };
})();
