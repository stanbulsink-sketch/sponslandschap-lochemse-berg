// Helpers voor coördinaten: RD New (EPSG:28992) herkennen en omzetten naar WGS84 (lat/lon),
// zodat Leaflet (dat altijd in WGS84 werkt) alles correct kan tonen.
// Gebruikt de globale `proj4` uit vendor/proj4/proj4.js.

proj4.defs('EPSG:28992', '+proj=sterea +lat_0=52.1561605555556 +lon_0=5.38763888888889 ' +
  '+k=0.9999079 +x_0=155000 +y_0=463000 +ellps=bessel ' +
  '+towgs84=565.4171,50.3319,465.5524,-0.398957,0.343988,-1.8774,4.0725 +units=m +no_defs');

// Ruime bounding box van RD New (Nederland + een marge), in meters.
const RD_BBOX = { xMin: -50000, xMax: 320000, yMin: 250000, yMax: 650000 };
// Geldig bereik voor lengte-/breedtegraad rond Nederland.
const WGS84_BBOX = { lonMin: -10, lonMax: 15, latMin: 40, latMax: 60 };

function lijktOpRd([x, y]) {
  return x >= RD_BBOX.xMin && x <= RD_BBOX.xMax && y >= RD_BBOX.yMin && y <= RD_BBOX.yMax;
}

function lijktOpWgs84([x, y]) {
  return x >= WGS84_BBOX.lonMin && x <= WGS84_BBOX.lonMax && y >= WGS84_BBOX.latMin && y <= WGS84_BBOX.latMax;
}

function rdNaarWgs84(punt) {
  const [lon, lat] = proj4('EPSG:28992', 'WGS84', [punt[0], punt[1]]);
  return punt.length > 2 ? [lon, lat, punt[2]] : [lon, lat];
}

// Vindt het eerste coördinatenpaar in een GeoJSON-structuur (Feature, FeatureCollection of Geometry).
function eersteCoordinaat(geojsonDeel) {
  if (!geojsonDeel) return null;
  if (geojsonDeel.type === 'FeatureCollection') {
    for (const feature of geojsonDeel.features) {
      const gevonden = eersteCoordinaat(feature);
      if (gevonden) return gevonden;
    }
    return null;
  }
  if (geojsonDeel.type === 'Feature') return eersteCoordinaat(geojsonDeel.geometry);
  if (geojsonDeel.type === 'GeometryCollection') {
    for (const geometrie of geojsonDeel.geometries) {
      const gevonden = eersteCoordinaat(geometrie);
      if (gevonden) return gevonden;
    }
    return null;
  }
  let c = geojsonDeel.coordinates;
  if (!c) return null;
  while (Array.isArray(c[0])) c = c[0];
  return c;
}

// Past `transformeer([x,y]) => [x,y]` toe op elk coördinatenpaar in een GeoJSON-structuur (in-place).
function transformeerCoordinaten(geojsonDeel, transformeer) {
  if (!geojsonDeel) return;
  if (geojsonDeel.type === 'FeatureCollection') {
    geojsonDeel.features.forEach((f) => transformeerCoordinaten(f, transformeer));
    return;
  }
  if (geojsonDeel.type === 'Feature') { transformeerCoordinaten(geojsonDeel.geometry, transformeer); return; }
  if (geojsonDeel.type === 'GeometryCollection') {
    geojsonDeel.geometries.forEach((g) => transformeerCoordinaten(g, transformeer));
    return;
  }
  function verwerk(c) {
    if (typeof c[0] === 'number') { const nieuw = transformeer(c); c[0] = nieuw[0]; c[1] = nieuw[1]; return; }
    c.forEach(verwerk);
  }
  if (geojsonDeel.coordinates) verwerk(geojsonDeel.coordinates);
}

// Bepaalt of een GeoJSON-structuur in RD New, WGS84 staat, of onduidelijk is.
function bepaalCoordinaatstelsel(geojsonDeel) {
  const punt = eersteCoordinaat(geojsonDeel);
  if (!punt) return 'leeg';
  if (lijktOpWgs84(punt)) return 'WGS84';
  if (lijktOpRd(punt)) return 'RD';
  return 'onbekend';
}

// Zet een hele GeoJSON-structuur om naar WGS84 als dat nodig is. `stelsel` mag 'RD', 'WGS84'
// of 'auto' zijn (automatisch bepalen via bepaalCoordinaatstelsel).
function zetGeoJsonOmNaarWgs84(geojsonDeel, stelsel) {
  const gebruiktStelsel = stelsel === 'auto' ? bepaalCoordinaatstelsel(geojsonDeel) : stelsel;
  if (gebruiktStelsel === 'RD') transformeerCoordinaten(geojsonDeel, rdNaarWgs84);
  return gebruiktStelsel;
}
