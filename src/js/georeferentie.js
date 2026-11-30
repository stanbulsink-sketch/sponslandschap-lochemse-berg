// Georefereren: een afbeelding (of PDF-pagina) op de kaart plaatsen en vastzetten.
// Een geplaatste afbeelding wordt bewaard als 3 hoekpunten (linksboven, rechtsboven,
// linksonder) in lat/lon — het vierde hoekpunt (rechtsonder) ligt daarmee automatisch
// vast, net als bij Leaflet.ImageOverlay.Rotated. Dat is altijd een parallellogram:
// genoeg voor verschuiven/schalen/draaien en voor de affiene passing via paspunten,
// maar geen perspectief-vervorming (dat vraagt de opdracht ook niet).

// --- De kaartlaag zelf: tekent de afbeelding met een CSS-matrix-transformatie ---
class GeoreferentieLaag extends L.Layer {
  initialize(url, hoekpunten, opties) {
    this._url = url;
    this._hoekpunten = hoekpunten;
    L.setOptions(this, opties);
  }

  onAdd(map) {
    this._map = map;
    this._image = L.DomUtil.create('img', 'georef-afbeelding');
    this._image.src = this._url;
    this._image.alt = '';
    this._image.style.opacity = this.options.opacity != null ? this.options.opacity : 1;
    this._image.onload = () => this._herteken();
    map.getPanes().overlayPane.appendChild(this._image);
    map.on('zoom move viewreset', this._herteken, this);
    this._herteken();
    return this;
  }

  onRemove(map) {
    L.DomUtil.remove(this._image);
    map.off('zoom move viewreset', this._herteken, this);
  }

  setOpacity(opacity) {
    this.options.opacity = opacity;
    if (this._image) this._image.style.opacity = opacity;
  }

  setHoekpunten(hoekpunten) {
    this._hoekpunten = hoekpunten;
    this._herteken();
  }

  getHoekpunten() {
    return this._hoekpunten;
  }

  bringToFront() {
    if (this._image && this._image.parentNode) this._image.parentNode.appendChild(this._image);
    return this;
  }

  _herteken() {
    if (!this._map || !this._image) return;
    const breedte = this._image.naturalWidth;
    const hoogte = this._image.naturalHeight;
    if (!breedte || !hoogte) return;
    const tl = this._map.latLngToLayerPoint(this._hoekpunten.linksboven);
    const tr = this._map.latLngToLayerPoint(this._hoekpunten.rechtsboven);
    const bl = this._map.latLngToLayerPoint(this._hoekpunten.linksonder);
    const a = (tr.x - tl.x) / breedte;
    const b = (tr.y - tl.y) / breedte;
    const c = (bl.x - tl.x) / hoogte;
    const d = (bl.y - tl.y) / hoogte;
    this._image.style.width = breedte + 'px';
    this._image.style.height = hoogte + 'px';
    this._image.style.transform = `matrix(${a}, ${b}, ${c}, ${d}, ${tl.x}, ${tl.y})`;
  }
}

(function () {
  // --- Een 3x3-stelsel oplossen (Gauss-eliminatie met partiële pivotering) ---
  function losOp3x3(matrix, rechterkant) {
    const m = matrix.map((rij, i) => [...rij, rechterkant[i]]);
    for (let kol = 0; kol < 3; kol++) {
      let pivot = kol;
      for (let r = kol + 1; r < 3; r++) if (Math.abs(m[r][kol]) > Math.abs(m[pivot][kol])) pivot = r;
      [m[kol], m[pivot]] = [m[pivot], m[kol]];
      if (Math.abs(m[kol][kol]) < 1e-9) return null;
      for (let r = 0; r < 3; r++) {
        if (r === kol) continue;
        const factor = m[r][kol] / m[kol][kol];
        for (let c = kol; c <= 3; c++) m[r][c] -= factor * m[kol][c];
      }
    }
    return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
  }

  // Berekent met de kleinste-kwadratenmethode een affiene passing (pixel -> lat/lon)
  // uit 3 of meer paspunten. Geeft null bij te weinig of te veel op-een-lijn-liggende punten.
  function berekenAffiene(paren) {
    let Sxx = 0, Sxy = 0, Syy = 0, Sx = 0, Sy = 0, n = paren.length;
    let Slat = 0, Slng = 0, Sxlat = 0, Sylat = 0, Sxlng = 0, Sylng = 0;
    for (const { afbeelding, kaart } of paren) {
      const [x, y] = afbeelding;
      const [lat, lng] = kaart;
      Sxx += x * x; Sxy += x * y; Syy += y * y; Sx += x; Sy += y;
      Slat += lat; Slng += lng; Sxlat += x * lat; Sylat += y * lat; Sxlng += x * lng; Sylng += y * lng;
    }
    const A = [[Sxx, Sxy, Sx], [Sxy, Syy, Sy], [Sx, Sy, n]];
    const latCoeff = losOp3x3(A, [Sxlat, Sylat, Slat]);
    const lngCoeff = losOp3x3(A, [Sxlng, Sylng, Slng]);
    if (!latCoeff || !lngCoeff) return null;
    return { latCoeff, lngCoeff };
  }

  function affineHoekpunten(affiene, breedtePx, hoogtePx) {
    function evalueer(x, y) {
      const [p, q, r] = affiene.latCoeff;
      const [s, t, u] = affiene.lngCoeff;
      return [p * x + q * y + r, s * x + t * y + u];
    }
    return {
      linksboven: evalueer(0, 0),
      rechtsboven: evalueer(breedtePx, 0),
      linksonder: evalueer(0, hoogtePx)
    };
  }

  // --- Afmetingen van een afbeelding opvragen ---
  function afbeeldingsAfmetingen(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ breedte: img.naturalWidth, hoogte: img.naturalHeight });
      img.onerror = reject;
      img.src = url;
    });
  }

  // --- Schermpixel-hulpfuncties ---
  function puntVanEvent(e) {
    const bron = e.touches && e.touches[0] ? e.touches[0] : e;
    return { x: bron.clientX, y: bron.clientY };
  }

  function naarLatLngObject(latlng) {
    return Array.isArray(latlng) ? latlng : [latlng.lat, latlng.lng];
  }

  // --- De interactieve editor: verschuiven, schalen (hoekgrepen), draaien (draaigreep) ---
  function VrijeTransformatieEditor(map, afbeeldingUrl, breedtePx, hoogtePx) {
    this.map = map;
    this.url = afbeeldingUrl;
    this.breedtePx = breedtePx;
    this.hoogtePx = hoogtePx;
    this.transparantie = 0.75;
    this.container = map.getContainer();
    this.handles = [];
    this.laag = null;
  }

  VrijeTransformatieEditor.prototype._containerPunt = function (latlng) {
    const p = this.map.latLngToContainerPoint(latlng);
    return { x: p.x, y: p.y };
  };

  VrijeTransformatieEditor.prototype._latlngVanContainerPunt = function (punt) {
    const ll = this.map.containerPointToLatLng(L.point(punt.x, punt.y));
    return [ll.lat, ll.lng];
  };

  VrijeTransformatieEditor.prototype._beginplaatsing = function (beginHoekpunten) {
    if (beginHoekpunten) {
      this.hoekpunten = beginHoekpunten;
    } else {
      const rect = this.container.getBoundingClientRect();
      const maxB = Math.min(rect.width, rect.height) * 0.55;
      let schermBreedte = maxB, schermHoogte = maxB * (this.hoogtePx / this.breedtePx);
      if (schermHoogte > maxB) { schermHoogte = maxB; schermBreedte = maxB * (this.breedtePx / this.hoogtePx); }
      const midX = rect.width / 2, midY = rect.height / 2;
      this.hoekpunten = {
        linksboven: this._latlngVanContainerPunt({ x: midX - schermBreedte / 2, y: midY - schermHoogte / 2 }),
        rechtsboven: this._latlngVanContainerPunt({ x: midX + schermBreedte / 2, y: midY - schermHoogte / 2 }),
        linksonder: this._latlngVanContainerPunt({ x: midX - schermBreedte / 2, y: midY + schermHoogte / 2 })
      };
    }
    this.laag = new GeoreferentieLaag(this.url, this.hoekpunten, { opacity: this.transparantie });
    this.laag.addTo(this.map);
    this.laag._image.classList.add('georef-bewerkbaar');
  };

  // Rechtsonder volgt automatisch uit de andere 3 (parallellogram).
  VrijeTransformatieEditor.prototype._rechtsonder = function () {
    const tl = this._containerPunt(this.hoekpunten.linksboven);
    const tr = this._containerPunt(this.hoekpunten.rechtsboven);
    const bl = this._containerPunt(this.hoekpunten.linksonder);
    return { x: tr.x + bl.x - tl.x, y: tr.y + bl.y - tl.y };
  };

  VrijeTransformatieEditor.prototype._middenScherm = function () {
    const tl = this._containerPunt(this.hoekpunten.linksboven);
    const ro = this._rechtsonder();
    return { x: (tl.x + ro.x) / 2, y: (tl.y + ro.y) / 2 };
  };

  VrijeTransformatieEditor.prototype._tekenHandles = function () {
    this.handles.forEach((h) => h.remove());
    this.handles = [];

    const tl = this._containerPunt(this.hoekpunten.linksboven);
    const tr = this._containerPunt(this.hoekpunten.rechtsboven);
    const bl = this._containerPunt(this.hoekpunten.linksonder);
    const br = this._rechtsonder();
    const midden = this._middenScherm();

    const hoekPunten = [
      { naam: 'linksboven', punt: tl },
      { naam: 'rechtsboven', punt: tr },
      { naam: 'linksonder', punt: bl },
      { naam: 'rechtsonder', punt: br }
    ];
    for (const { naam, punt } of hoekPunten) {
      this._maakHandle('georef-handle-hoek', punt, (e) => this._beginSchalen(e, naam));
    }

    const afstandMidTop = Math.hypot(tl.x - bl.x, tl.y - bl.y) / 2 + 28;
    const topVector = { x: (tl.x + tr.x) / 2 - midden.x, y: (tl.y + tr.y) / 2 - midden.y };
    const topLengte = Math.hypot(topVector.x, topVector.y) || 1;
    const draaiPunt = {
      x: midden.x + (topVector.x / topLengte) * (topLengte + 28),
      y: midden.y + (topVector.y / topLengte) * (topLengte + 28)
    };
    this._maakHandle('georef-handle-draai', draaiPunt, (e) => this._beginDraaien(e));

    // Verbindingslijntje naar de draaigreep, puur decoratief.
    const lijn = document.createElement('div');
    lijn.className = 'georef-draailijn';
    const midTop = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 };
    const lengte = Math.hypot(draaiPunt.x - midTop.x, draaiPunt.y - midTop.y);
    const hoek = Math.atan2(draaiPunt.y - midTop.y, draaiPunt.x - midTop.x);
    lijn.style.left = midTop.x + 'px';
    lijn.style.top = midTop.y + 'px';
    lijn.style.width = lengte + 'px';
    lijn.style.transform = `rotate(${hoek}rad)`;
    this.container.appendChild(lijn);
    this.handles.push({ remove: () => lijn.remove() });

    this._maakHandle('georef-handle-verplaats', midden, (e) => this._beginVerplaatsen(e), '✥');
  };

  VrijeTransformatieEditor.prototype._maakHandle = function (klasse, punt, opStart, tekst) {
    const el = document.createElement('div');
    el.className = 'georef-handle ' + klasse;
    if (tekst) el.textContent = tekst;
    el.style.left = punt.x + 'px';
    el.style.top = punt.y + 'px';
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); opStart(e); });
    this.container.appendChild(el);
    this.handles.push(el);
    return el;
  };

  VrijeTransformatieEditor.prototype._opnieuwTekenen = function () {
    this.laag.setHoekpunten(this.hoekpunten);
    this._tekenHandles();
  };

  VrijeTransformatieEditor.prototype._sleepListeners = function (opBeweeg) {
    const opUp = () => {
      window.removeEventListener('pointermove', opBeweeg);
      window.removeEventListener('pointerup', opUp);
    };
    window.addEventListener('pointermove', opBeweeg);
    window.addEventListener('pointerup', opUp, { once: true });
  };

  VrijeTransformatieEditor.prototype._beginVerplaatsen = function (e) {
    const start = puntVanEvent(e);
    const beginHoekpunten = this.hoekpunten;
    const beginContainerPunten = {
      linksboven: this._containerPunt(beginHoekpunten.linksboven),
      rechtsboven: this._containerPunt(beginHoekpunten.rechtsboven),
      linksonder: this._containerPunt(beginHoekpunten.linksonder)
    };
    const opBeweeg = (ev) => {
      const huidig = puntVanEvent(ev);
      const dx = huidig.x - start.x, dy = huidig.y - start.y;
      this.hoekpunten = {
        linksboven: this._latlngVanContainerPunt({ x: beginContainerPunten.linksboven.x + dx, y: beginContainerPunten.linksboven.y + dy }),
        rechtsboven: this._latlngVanContainerPunt({ x: beginContainerPunten.rechtsboven.x + dx, y: beginContainerPunten.rechtsboven.y + dy }),
        linksonder: this._latlngVanContainerPunt({ x: beginContainerPunten.linksonder.x + dx, y: beginContainerPunten.linksonder.y + dy })
      };
      this._opnieuwTekenen();
    };
    this._sleepListeners(opBeweeg);
  };

  VrijeTransformatieEditor.prototype._beginSchalen = function (e) {
    const start = puntVanEvent(e);
    const midden = this._middenScherm();
    const beginAfstand = Math.max(10, Math.hypot(start.x - midden.x, start.y - midden.y));
    const beginVectoren = {
      linksboven: this._vectorVanafMidden(this._containerPunt(this.hoekpunten.linksboven), midden),
      rechtsboven: this._vectorVanafMidden(this._containerPunt(this.hoekpunten.rechtsboven), midden),
      linksonder: this._vectorVanafMidden(this._containerPunt(this.hoekpunten.linksonder), midden)
    };
    const opBeweeg = (ev) => {
      const huidig = puntVanEvent(ev);
      let schaal = Math.hypot(huidig.x - midden.x, huidig.y - midden.y) / beginAfstand;
      schaal = Math.min(50, Math.max(0.02, schaal));
      this.hoekpunten = {
        linksboven: this._latlngVanContainerPunt({ x: midden.x + beginVectoren.linksboven.x * schaal, y: midden.y + beginVectoren.linksboven.y * schaal }),
        rechtsboven: this._latlngVanContainerPunt({ x: midden.x + beginVectoren.rechtsboven.x * schaal, y: midden.y + beginVectoren.rechtsboven.y * schaal }),
        linksonder: this._latlngVanContainerPunt({ x: midden.x + beginVectoren.linksonder.x * schaal, y: midden.y + beginVectoren.linksonder.y * schaal })
      };
      this._opnieuwTekenen();
    };
    this._sleepListeners(opBeweeg);
  };

  VrijeTransformatieEditor.prototype._beginDraaien = function (e) {
    const midden = this._middenScherm();
    const start = puntVanEvent(e);
    const beginHoek = Math.atan2(start.y - midden.y, start.x - midden.x);
    const beginVectoren = {
      linksboven: this._vectorVanafMidden(this._containerPunt(this.hoekpunten.linksboven), midden),
      rechtsboven: this._vectorVanafMidden(this._containerPunt(this.hoekpunten.rechtsboven), midden),
      linksonder: this._vectorVanafMidden(this._containerPunt(this.hoekpunten.linksonder), midden)
    };
    const opBeweeg = (ev) => {
      const huidig = puntVanEvent(ev);
      const huidigeHoek = Math.atan2(huidig.y - midden.y, huidig.x - midden.x);
      const delta = huidigeHoek - beginHoek;
      const roteer = (v) => ({ x: v.x * Math.cos(delta) - v.y * Math.sin(delta), y: v.x * Math.sin(delta) + v.y * Math.cos(delta) });
      const lb = roteer(beginVectoren.linksboven), rb = roteer(beginVectoren.rechtsboven), lo = roteer(beginVectoren.linksonder);
      this.hoekpunten = {
        linksboven: this._latlngVanContainerPunt({ x: midden.x + lb.x, y: midden.y + lb.y }),
        rechtsboven: this._latlngVanContainerPunt({ x: midden.x + rb.x, y: midden.y + rb.y }),
        linksonder: this._latlngVanContainerPunt({ x: midden.x + lo.x, y: midden.y + lo.y })
      };
      this._opnieuwTekenen();
    };
    this._sleepListeners(opBeweeg);
  };

  VrijeTransformatieEditor.prototype._vectorVanafMidden = function (punt, midden) {
    return { x: punt.x - midden.x, y: punt.y - midden.y };
  };

  VrijeTransformatieEditor.prototype.opruimen = function () {
    this.handles.forEach((h) => h.remove());
    this.handles = [];
    if (this.laag) { this.map.removeLayer(this.laag); this.laag = null; }
    if (this._herherteken) this.map.off('zoom move viewreset', this._herherteken, this);
  };

  // --- Zwevende werkbalk tijdens het plaatsen ---
  function maakWerkbalk(editor, callbacks) {
    const balk = document.createElement('div');
    balk.className = 'georef-werkbalk';
    balk.innerHTML = `
      <label class="georef-werkbalk-label">Doorzichtigheid
        <input type="range" min="10" max="100" value="${Math.round(editor.transparantie * 100)}" class="georef-transparantie" />
      </label>
      <button type="button" class="knop-klein" data-actie="paspunten">Nauwkeuriger: paspunten…</button>
      <button type="button" class="knop knop-licht" data-actie="annuleren">Annuleren</button>
      <button type="button" class="knop knop-accent" data-actie="vastzetten">Vastzetten</button>
    `;
    document.body.appendChild(balk);
    balk.querySelector('.georef-transparantie').addEventListener('input', (e) => {
      editor.transparantie = Number(e.target.value) / 100;
      editor.laag.setOpacity(editor.transparantie);
    });
    balk.querySelector('[data-actie="paspunten"]').addEventListener('click', () => callbacks.paspunten());
    balk.querySelector('[data-actie="annuleren"]').addEventListener('click', () => callbacks.annuleren());
    balk.querySelector('[data-actie="vastzetten"]').addEventListener('click', () => callbacks.vastzetten());
    return balk;
  }

  // --- Paspunten-paneel: klik een punt in de afbeelding, dan het overeenkomstige punt op de kaart ---
  function PaspuntenEditor(map, afbeeldingUrl, breedtePx, hoogtePx) {
    this.map = map;
    this.url = afbeeldingUrl;
    this.breedtePx = breedtePx;
    this.hoogtePx = hoogtePx;
    this.paren = [];
    this.wachtOpKaartklik = false;
    this.kaartMarkers = [];
  }

  PaspuntenEditor.prototype.start = function () {
    App.paspuntenActief = true;
    this.paneel = document.createElement('div');
    this.paneel.className = 'paspunten-paneel';
    this.paneel.innerHTML = `
      <h2>Paspunten</h2>
      <p class="paspunten-uitleg">Klik een herkenbaar punt in de afbeelding, en klik daarna hetzelfde punt op de kaart. Minstens 3 paspunten nodig.</p>
      <div class="paspunten-afbeelding-wrap">
        <img class="paspunten-afbeelding" src="${this.url}" alt="" />
      </div>
      <ol class="paspunten-lijst"></ol>
      <p class="paspunten-status"></p>
      <div class="modal-knoppen">
        <button type="button" class="knop knop-licht" data-actie="annuleren">Annuleren</button>
        <button type="button" class="knop knop-accent" data-actie="berekenen" disabled>Bereken passing</button>
      </div>
    `;
    document.body.appendChild(this.paneel);
    this.afbeeldingEl = this.paneel.querySelector('.paspunten-afbeelding');
    this.lijstEl = this.paneel.querySelector('.paspunten-lijst');
    this.statusEl = this.paneel.querySelector('.paspunten-status');
    this.berekenKnop = this.paneel.querySelector('[data-actie="berekenen"]');

    this.afbeeldingEl.addEventListener('click', (e) => this._klikOpAfbeelding(e));
    this.paneel.querySelector('[data-actie="annuleren"]').addEventListener('click', () => this._annuleer());
    this.berekenKnop.addEventListener('click', () => this._berekenEnToon());
    this._werkStatusBij();
  };

  PaspuntenEditor.prototype._klikOpAfbeelding = function (e) {
    if (this.wachtOpKaartklik) return;
    const rect = this.afbeeldingEl.getBoundingClientRect();
    const schaal = this.afbeeldingEl.naturalWidth / rect.width;
    const x = (e.clientX - rect.left) * schaal;
    const y = (e.clientY - rect.top) * schaal;
    this._tijdelijkPunt = [x, y];
    this.wachtOpKaartklik = true;
    this._werkStatusBij('Klik nu hetzelfde punt op de kaart…');
    this._afbeeldingMarker(e.clientX - rect.left, e.clientY - rect.top, this.paren.length + 1);
    this.map.once('click', (ev) => this._klikOpKaart(ev));
  };

  PaspuntenEditor.prototype._afbeeldingMarker = function (x, y, nummer) {
    const marker = document.createElement('div');
    marker.className = 'paspunten-marker';
    marker.textContent = nummer;
    marker.style.left = x + 'px';
    marker.style.top = y + 'px';
    this.afbeeldingEl.parentElement.appendChild(marker);
  };

  PaspuntenEditor.prototype._klikOpKaart = function (e) {
    if (!this.wachtOpKaartklik) return;
    this.wachtOpKaartklik = false;
    const nummer = this.paren.length + 1;
    this.paren.push({ afbeelding: this._tijdelijkPunt, kaart: [e.latlng.lat, e.latlng.lng] });
    const marker = L.marker(e.latlng, { icon: L.divIcon({ className: 'paspunten-kaartmarker', html: String(nummer), iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(this.map);
    this.kaartMarkers.push(marker);
    this._werkLijstBij();
    this._werkStatusBij();
  };

  PaspuntenEditor.prototype._werkLijstBij = function () {
    this.lijstEl.innerHTML = '';
    this.paren.forEach((paar, i) => {
      const li = document.createElement('li');
      li.textContent = `Punt ${i + 1}: afbeelding (${Math.round(paar.afbeelding[0])}, ${Math.round(paar.afbeelding[1])}) ↔ kaart (${paar.kaart[0].toFixed(5)}, ${paar.kaart[1].toFixed(5)})`;
      const verwijderKnop = document.createElement('button');
      verwijderKnop.type = 'button';
      verwijderKnop.className = 'icoonknop';
      verwijderKnop.textContent = '×';
      verwijderKnop.title = 'Punt verwijderen';
      verwijderKnop.addEventListener('click', () => {
        this.paren.splice(i, 1);
        this.map.removeLayer(this.kaartMarkers[i]);
        this.kaartMarkers.splice(i, 1);
        this.afbeeldingEl.parentElement.querySelectorAll('.paspunten-marker').forEach((m) => m.remove());
        this.paren.forEach((p, j) => {
          const rect = this.afbeeldingEl.getBoundingClientRect();
          const schaal = rect.width / this.afbeeldingEl.naturalWidth;
          this._afbeeldingMarker(p.afbeelding[0] * schaal, p.afbeelding[1] * schaal, j + 1);
        });
        this._werkLijstBij();
        this._werkStatusBij();
      });
      li.appendChild(verwijderKnop);
      this.lijstEl.appendChild(li);
    });
  };

  PaspuntenEditor.prototype._werkStatusBij = function (bericht) {
    this.berekenKnop.disabled = this.paren.length < 3;
    this.statusEl.textContent = bericht || `${this.paren.length} paspunt(en) geplaatst${this.paren.length < 3 ? ' (minstens 3 nodig)' : ''}.`;
  };

  PaspuntenEditor.prototype._berekenEnToon = function () {
    const affiene = berekenAffiene(this.paren);
    if (!affiene) {
      this._werkStatusBij('Deze punten liggen te dicht bij elkaar of op één lijn. Kies andere punten.');
      return;
    }
    const hoekpunten = affineHoekpunten(affiene, this.breedtePx, this.hoogtePx);
    this._opresultaat(hoekpunten);
  };

  PaspuntenEditor.prototype._annuleer = function () {
    this._opruimen();
    if (this._opGeannuleerd) this._opGeannuleerd();
  };

  PaspuntenEditor.prototype._opruimen = function () {
    App.paspuntenActief = false;
    this.paneel.remove();
    this.kaartMarkers.forEach((m) => this.map.removeLayer(m));
  };

  // --- Openbare API ---
  App.georeferentie = {
    // Plaatst een nieuwe afbeelding (generieke afbeelding of PDF-pagina). `bron` is een
    // File of dataURL; wordt pas naar project/media/ geüpload bij "Vastzetten".
    async plaatsNieuweAfbeelding(bron, { naam, groep, bronBestandsnaam } = {}) {
      const tijdelijkeUrl = bron instanceof Blob ? URL.createObjectURL(bron) : bron;
      const { breedte, hoogte } = await afbeeldingsAfmetingen(tijdelijkeUrl);
      const editor = new VrijeTransformatieEditor(App.kaart, tijdelijkeUrl, breedte, hoogte);
      editor._beginplaatsing();
      editor._tekenHandles();
      const herherteken = () => editor._tekenHandles();
      App.kaart.on('zoom move viewreset', herherteken);
      editor._herherteken = herherteken;

      async function naarMediaPad() {
        const dataUrl = bron instanceof Blob ? await blobNaarDataUrl(bron) : bron;
        const respons = await fetch('/api/media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bestandsnaam: bronBestandsnaam || 'afbeelding.png', dataUrl })
        });
        const resultaat = await respons.json();
        return resultaat.pad;
      }

      function opruimenAlles() {
        App.kaart.off('zoom move viewreset', herherteken);
        editor.opruimen();
        werkbalk.remove();
      }

      const werkbalk = maakWerkbalk(editor, {
        annuleren: () => { opruimenAlles(); if (tijdelijkeUrl.startsWith('blob:')) URL.revokeObjectURL(tijdelijkeUrl); },
        paspunten: () => {
          werkbalk.remove();
          editor.handles.forEach((h) => h.remove());
          App.kaart.off('zoom move viewreset', herherteken);
          const paspuntenEditor = new PaspuntenEditor(App.kaart, tijdelijkeUrl, breedte, hoogte);
          paspuntenEditor._opGeannuleerd = () => {
            App.kaart.on('zoom move viewreset', herherteken);
            editor._tekenHandles();
            document.body.appendChild(werkbalk);
          };
          paspuntenEditor._opresultaat = async (hoekpunten) => {
            paspuntenEditor._opruimen();
            editor.hoekpunten = hoekpunten;
            editor.laag.setHoekpunten(hoekpunten);
            App.kaart.on('zoom move viewreset', herherteken);
            editor._tekenHandles();
            document.body.appendChild(werkbalk);
          };
          paspuntenEditor.start();
        },
        vastzetten: async () => {
          const pad = await naarMediaPad();
          const hoekpunten = editor.hoekpunten;
          opruimenAlles();
          if (tijdelijkeUrl.startsWith('blob:')) URL.revokeObjectURL(tijdelijkeUrl);
          App.lagen.nieuweRasterLaag(naam || 'Geplaatste afbeelding', groep || 'Ondergrond', { pad, breedtePx: breedte, hoogtePx: hoogte, hoekpunten });
        }
      });
    },

    // Rechtstreeks plaatsen zonder editor, voor PNG/JPG met world file (al precies bekend).
    async plaatsDirect(bron, hoekpunten, { naam, groep, bronBestandsnaam } = {}) {
      const dataUrl = bron instanceof Blob ? await blobNaarDataUrl(bron) : bron;
      const { breedte, hoogte } = await afbeeldingsAfmetingen(dataUrl);
      const respons = await fetch('/api/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bestandsnaam: bronBestandsnaam || 'afbeelding.png', dataUrl })
      });
      const resultaat = await respons.json();
      App.lagen.nieuweRasterLaag(naam || 'Geplaatste afbeelding', groep || 'Ondergrond', { pad: resultaat.pad, breedtePx: breedte, hoogtePx: hoogte, hoekpunten });
    },

    // "Opnieuw plaatsen" voor een al bestaande rasterlaag.
    bewerkBestaandeLaag(laagId) {
      const laag = App.lagen.vind(laagId);
      if (!laag || laag.type !== 'raster') return;
      const editor = new VrijeTransformatieEditor(App.kaart, laag.raster.pad, laag.raster.breedtePx, laag.raster.hoogtePx);
      editor.transparantie = laag.transparantie;
      editor._beginplaatsing(laag.raster.hoekpunten);
      editor._tekenHandles();
      const herherteken = () => editor._tekenHandles();
      App.kaart.on('zoom move viewreset', herherteken);
      editor._herherteken = herherteken;

      function opruimenAlles() {
        App.kaart.off('zoom move viewreset', herherteken);
        editor.opruimen();
        werkbalk.remove();
      }

      const werkbalk = maakWerkbalk(editor, {
        annuleren: () => opruimenAlles(),
        paspunten: () => {
          werkbalk.remove();
          editor.handles.forEach((h) => h.remove());
          App.kaart.off('zoom move viewreset', herherteken);
          const paspuntenEditor = new PaspuntenEditor(App.kaart, laag.raster.pad, laag.raster.breedtePx, laag.raster.hoogtePx);
          paspuntenEditor._opGeannuleerd = () => {
            App.kaart.on('zoom move viewreset', herherteken);
            editor._tekenHandles();
            document.body.appendChild(werkbalk);
          };
          paspuntenEditor._opresultaat = (hoekpunten) => {
            paspuntenEditor._opruimen();
            editor.hoekpunten = hoekpunten;
            editor.laag.setHoekpunten(hoekpunten);
            App.kaart.on('zoom move viewreset', herherteken);
            editor._tekenHandles();
            document.body.appendChild(werkbalk);
          };
          paspuntenEditor.start();
        },
        vastzetten: () => {
          const hoekpunten = editor.hoekpunten;
          opruimenAlles();
          App.lagen.werkRasterPlaatsingBij(laagId, hoekpunten);
          App.lagen.renderLaag(laagId);
        }
      });
    },

    // Voor PNG/JPG + world file: zet de 4 bekende hoekpunten (in WGS84) rechtstreeks om
    // naar het 3-hoekpuntenformaat van GeoreferentieLaag.
    hoekpuntenUitRechthoek(linksboven, rechtsboven, linksonder) {
      return { linksboven, rechtsboven, linksonder };
    }
  };

  function blobNaarDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const lezer = new FileReader();
      lezer.onload = () => resolve(lezer.result);
      lezer.onerror = reject;
      lezer.readAsDataURL(blob);
    });
  }
})();
