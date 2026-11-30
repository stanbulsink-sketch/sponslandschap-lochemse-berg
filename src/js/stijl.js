// Gedeelde stijlopties voor lagen: kleurenblindvriendelijk palet (Okabe-Ito) en puntsymbolen.

const KLEURENPALET = [
  { naam: 'Zwart', kleur: '#000000' },
  { naam: 'Oranje', kleur: '#E69F00' },
  { naam: 'Hemelsblauw', kleur: '#56B4E9' },
  { naam: 'Blauwgroen', kleur: '#009E73' },
  { naam: 'Geel', kleur: '#F0E442' },
  { naam: 'Blauw', kleur: '#0072B2' },
  { naam: 'Vermiljoen', kleur: '#D55E00' },
  { naam: 'Roze-paars', kleur: '#CC79A7' }
];

const PUNTVORMEN = ['cirkel', 'vierkant', 'driehoek'];

function volgendeKleur(index) {
  return KLEURENPALET[index % KLEURENPALET.length].kleur;
}

// Geeft een Leaflet divIcon voor vierkant/driehoek, of null voor 'cirkel'
// (cirkels worden als L.circleMarker getekend, dat is vloeiender bij zoomen).
function maakPuntIcon(vorm, kleur, grootte) {
  if (vorm === 'vierkant') {
    return L.divIcon({
      className: 'punt-icoon',
      html: `<svg width="${grootte}" height="${grootte}"><rect x="1" y="1" width="${grootte - 2}" height="${grootte - 2}" fill="${kleur}" stroke="#1c1c1a" stroke-width="1"/></svg>`,
      iconSize: [grootte, grootte],
      iconAnchor: [grootte / 2, grootte / 2]
    });
  }
  if (vorm === 'driehoek') {
    const m = grootte;
    return L.divIcon({
      className: 'punt-icoon',
      html: `<svg width="${m}" height="${m}"><polygon points="${m / 2},1 ${m - 1},${m - 1} 1,${m - 1}" fill="${kleur}" stroke="#1c1c1a" stroke-width="1"/></svg>`,
      iconSize: [m, m],
      iconAnchor: [m / 2, m / 2]
    });
  }
  return null;
}
