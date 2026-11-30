// Toont de muispositie op de kaart in zowel RD New als WGS84 (linksonder).
(function () {
  function init() {
    const Weergave = L.Control.extend({
      options: { position: 'bottomleft' },
      onAdd() {
        const div = L.DomUtil.create('div', 'muiscoordinaten');
        div.textContent = 'Beweeg over de kaart voor coördinaten';
        L.DomEvent.disableClickPropagation(div);
        App.kaart.on('mousemove', (e) => {
          const { lat, lng } = e.latlng;
          const [rdX, rdY] = proj4('WGS84', 'EPSG:28992', [lng, lat]);
          div.textContent = `RD: ${Math.round(rdX)}, ${Math.round(rdY)}   WGS84: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        });
        return div;
      }
    });
    new Weergave().addTo(App.kaart);
  }

  App.muiscoordinaten = { init };
})();
