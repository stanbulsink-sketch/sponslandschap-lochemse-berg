// Meten: afstand (Haversine, per rechte lijnstuk) en oppervlakte (sferische veelhoek-
// formule), zodat het klopt ongeacht de breedtegraad - anders dan simpelweg pixels meten.
// Klik punten, dubbelklik of Enter om af te ronden, Escape om te annuleren.
(function () {
  const AARDSTRAAL = 6378137;
  const naarRad = (graden) => (graden * Math.PI) / 180;

  function afstand(p1, p2) {
    const dLat = naarRad(p2.lat - p1.lat);
    const dLng = naarRad(p2.lng - p1.lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(naarRad(p1.lat)) * Math.cos(naarRad(p2.lat)) * Math.sin(dLng / 2) ** 2;
    return AARDSTRAAL * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function totaleAfstand(latlngs) {
    let totaal = 0;
    for (let i = 1; i < latlngs.length; i++) totaal += afstand(latlngs[i - 1], latlngs[i]);
    return totaal;
  }

  // Sferische veelhoek-oppervlakte (zelfde formule als Leaflet.Draw's GeometryUtil.geodesicArea).
  function oppervlakte(latlngs) {
    let totaal = 0;
    const n = latlngs.length;
    for (let i = 0; i < n; i++) {
      const p1 = latlngs[i];
      const p2 = latlngs[(i + 1) % n];
      totaal += (naarRad(p2.lng) - naarRad(p1.lng)) * (2 + Math.sin(naarRad(p1.lat)) + Math.sin(naarRad(p2.lat)));
    }
    return Math.abs((totaal * AARDSTRAAL * AARDSTRAAL) / 2);
  }

  function formatteerAfstand(meters) {
    return meters >= 1000 ? (meters / 1000).toFixed(2) + ' km' : Math.round(meters) + ' m';
  }

  function formatteerOppervlakte(m2) {
    return m2 >= 10000 ? (m2 / 10000).toFixed(2) + ' ha' : Math.round(m2) + ' m²';
  }

  function labelIcoon(tekst, definitief) {
    return L.divIcon({ className: 'meten-label' + (definitief ? ' meten-label-definitief' : ''), html: tekst });
  }

  let modus = null; // 'afstand' | 'oppervlakte' | null
  let punten = [];
  let tijdelijkeLaag = null;
  let labelMarker = null;
  let resultaatLaag = null;

  function opruimenTijdelijk() {
    if (tijdelijkeLaag) { App.kaart.removeLayer(tijdelijkeLaag); tijdelijkeLaag = null; }
    if (labelMarker) { App.kaart.removeLayer(labelMarker); labelMarker = null; }
    punten = [];
  }

  function opToets(e) {
    if (e.key === 'Escape') stop();
    else if (e.key === 'Enter') rondAf();
  }

  function opKlik(e) {
    punten.push(e.latlng);
    tekenTijdelijk();
  }

  function opDubbelklik(e) {
    L.DomEvent.stop(e);
    rondAf();
  }

  function opBeweeg(e) {
    if (punten.length) tekenTijdelijk(e.latlng);
  }

  function tekenTijdelijk(muisPunt) {
    if (tijdelijkeLaag) App.kaart.removeLayer(tijdelijkeLaag);
    const alles = muisPunt ? [...punten, muisPunt] : punten;
    if (!alles.length) return;
    if (modus === 'afstand') {
      tijdelijkeLaag = L.polyline(alles, { color: '#c8862e', weight: 3, dashArray: '6 6' }).addTo(App.kaart);
      if (alles.length >= 2) plaatsLabel(alles[alles.length - 1], formatteerAfstand(totaleAfstand(alles)));
    } else if (alles.length >= 2) {
      tijdelijkeLaag = L.polygon(alles, { color: '#c8862e', weight: 3, dashArray: '6 6', fillOpacity: 0.15 }).addTo(App.kaart);
      if (alles.length >= 3) plaatsLabel(alles[alles.length - 1], formatteerOppervlakte(oppervlakte(alles)));
    }
  }

  function plaatsLabel(latlng, tekst) {
    if (labelMarker) App.kaart.removeLayer(labelMarker);
    labelMarker = L.marker(latlng, { icon: labelIcoon(tekst), interactive: false }).addTo(App.kaart);
  }

  function rondAf() {
    if (modus === 'afstand' && punten.length >= 2) {
      const tekst = 'Afstand: ' + formatteerAfstand(totaleAfstand(punten));
      resultaatLaag = L.layerGroup([
        L.polyline(punten, { color: '#1b4b45', weight: 3 }),
        L.marker(punten[punten.length - 1], { icon: labelIcoon(tekst, true), interactive: false })
      ]).addTo(App.kaart);
    } else if (modus === 'oppervlakte' && punten.length >= 3) {
      const tekst = 'Oppervlakte: ' + formatteerOppervlakte(oppervlakte(punten));
      resultaatLaag = L.layerGroup([
        L.polygon(punten, { color: '#1b4b45', weight: 3, fillOpacity: 0.2 }),
        L.marker(L.polygon(punten).getBounds().getCenter(), { icon: labelIcoon(tekst, true), interactive: false })
      ]).addTo(App.kaart);
    }
    stop();
  }

  function stop() {
    opruimenTijdelijk();
    modus = null;
    App.kaart.getContainer().classList.remove('meten-cursor');
    document.querySelectorAll('.meten-knop.actief').forEach((k) => k.classList.remove('actief'));
    document.removeEventListener('keydown', opToets);
    App.kaart.off('click', opKlik);
    App.kaart.off('dblclick', opDubbelklik);
    App.kaart.off('mousemove', opBeweeg);
  }

  function start(nieuweModus) {
    const wasActief = modus === nieuweModus;
    stop();
    if (wasActief) return;
    if (resultaatLaag) { App.kaart.removeLayer(resultaatLaag); resultaatLaag = null; }
    modus = nieuweModus;
    App.kaart.getContainer().classList.add('meten-cursor');
    document.getElementById('meten-' + nieuweModus).classList.add('actief');
    App.kaart.on('click', opKlik);
    App.kaart.on('dblclick', opDubbelklik);
    App.kaart.on('mousemove', opBeweeg);
    document.addEventListener('keydown', opToets);
  }

  function init() {
    const Bediening = L.Control.extend({
      options: { position: 'topleft' },
      onAdd() {
        const div = L.DomUtil.create('div', 'leaflet-bar meten-controls');
        div.innerHTML =
          '<a href="#" id="meten-afstand" class="meten-knop" title="Afstand meten (klik punten, dubbelklik/Enter om af te ronden)">📏</a>' +
          '<a href="#" id="meten-oppervlakte" class="meten-knop" title="Oppervlakte meten (klik punten, dubbelklik/Enter om af te ronden)">⬟</a>';
        L.DomEvent.disableClickPropagation(div);
        div.querySelector('#meten-afstand').addEventListener('click', (e) => { e.preventDefault(); start('afstand'); });
        div.querySelector('#meten-oppervlakte').addEventListener('click', (e) => { e.preventDefault(); start('oppervlakte'); });
        return div;
      }
    });
    new Bediening().addTo(App.kaart);
  }

  App.meten = { init };
})();
