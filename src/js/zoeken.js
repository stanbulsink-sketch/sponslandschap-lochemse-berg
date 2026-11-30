// Zoeken op plaats/adres via de PDOK Locatieserver (type-ahead suggesties + exacte opzoeking).
// Let op: dit vindt officiële adressen, plaatsen, wegen enz.; een informele naam als "de
// Lochemse Berg" zelf staat niet in deze dienst (zie OPDRACHT.md) - zoek dan op een
// nabijgelegen straat of plaatsnaam.
(function () {
  const BASIS = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1';
  let zoekTimer = null;
  let markering = null;

  async function haalSuggesties(zoekterm) {
    const respons = await fetch(`${BASIS}/suggest?q=${encodeURIComponent(zoekterm)}&fl=id,weergavenaam,type`);
    const data = await respons.json();
    return data.response.docs;
  }

  async function haalPunt(id) {
    const respons = await fetch(`${BASIS}/lookup?id=${encodeURIComponent(id)}&fl=centroide_ll,weergavenaam`);
    const data = await respons.json();
    const doc = data.response.docs[0];
    if (!doc) return null;
    const match = doc.centroide_ll.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
    if (!match) return null;
    return { lat: parseFloat(match[2]), lng: parseFloat(match[1]), naam: doc.weergavenaam };
  }

  function toonResultaat(punt) {
    if (markering) App.kaart.removeLayer(markering);
    markering = L.marker([punt.lat, punt.lng]).addTo(App.kaart).bindPopup(escapeHtml(punt.naam)).openPopup();
    App.kaart.flyTo([punt.lat, punt.lng], 16);
  }

  function init() {
    const Zoekbalk = L.Control.extend({
      options: { position: 'topright' },
      onAdd() {
        const div = L.DomUtil.create('div', 'zoekbalk');
        const plaatshouder = window.matchMedia('(max-width: 760px)').matches ? 'Zoeken…' : 'Zoek een plaats of adres…';
        div.innerHTML =
          `<input type="text" id="zoek-invoer" placeholder="${plaatshouder}" autocomplete="off" />` +
          '<ul id="zoek-suggesties" hidden></ul>';
        L.DomEvent.disableClickPropagation(div);

        const invoer = div.querySelector('#zoek-invoer');
        const lijst = div.querySelector('#zoek-suggesties');

        invoer.addEventListener('input', () => {
          clearTimeout(zoekTimer);
          const waarde = invoer.value.trim();
          if (waarde.length < 2) { lijst.hidden = true; return; }
          zoekTimer = setTimeout(async () => {
            const suggesties = await haalSuggesties(waarde);
            lijst.innerHTML = '';
            if (!suggesties.length) {
              const li = document.createElement('li');
              li.className = 'zoek-leeg';
              li.textContent = 'Niets gevonden';
              lijst.appendChild(li);
            }
            for (const suggestie of suggesties.slice(0, 8)) {
              const li = document.createElement('li');
              li.textContent = suggestie.weergavenaam;
              li.addEventListener('click', async () => {
                lijst.hidden = true;
                invoer.value = suggestie.weergavenaam;
                const punt = await haalPunt(suggestie.id);
                if (punt) toonResultaat(punt);
              });
              lijst.appendChild(li);
            }
            lijst.hidden = false;
          }, 300);
        });

        document.addEventListener('click', (e) => { if (!div.contains(e.target)) lijst.hidden = true; });

        return div;
      }
    });
    new Zoekbalk().addTo(App.kaart);
  }

  App.zoeken = { init };
})();
