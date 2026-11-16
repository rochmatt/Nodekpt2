/**
 * Hex network map for the homepage hero — the NodeKPT logo's geometry (a pointy-top
 * hexagon whose centre node branches to nodes on its corners) scaled up into a world
 * map: land as pointy-top hex cells, each country that lists products as a lit node
 * (opacity by product count), lines branching from Indonesia, the home market.
 *
 * Land lattice: Natural Earth 1:50m land (public domain), 64 columns over an
 * equirectangular world, built offline (a cell is land when its centre or 2 of 7
 * sample points fall on land). Pure data + layout, no React — HomeV2 renders it.
 */
import { countryCodeFromLocation } from './countryFlag';

// 28 rows × 64 columns, '1' = land. Odd rows are shifted half a cell right.
const ROWS = ["0000000000111111110001111111100000000000011000011111100001000000","1111111111111111111111111111111111011011110111111111111111110100","0111111111111111111111111111111111111111111111111111111111111111","0011111111111110011000010000000011111111111111111111111111111100","0000000011111111101111000000001101111111111111111111111110011100","0000000001111111111111000000000111111111111111111111111110000000","0000000000111111111110000000000111111111111111111111111110000000","0000000001111111111000000000001101111111011111111111111010000000","0000000000111111111000000000000111000111111111111111110010000000","0000000000011111100000000000001111111111111111111111100000000000","0000000000001110010000000000011111111111111111111111110000000000","0000000000001101011000000000111111111111110011111111000000000000","0000000000000011100000000000011111111111110001100110010000000000","0000000000000000101110000000011111111111100001000110000000000000","0000000000000000001111100000001111111111100000100100100000000000","0000000000000000011111100000000001111111000000000101100000000000","0000000000000000001111111100000000111110000000000010111111010000","0000000000000000011111111100000000111110000000000011010011010000","0000000000000000001111111000000000111111100000000000000101000000","0000000000000000001111111000000001111111100000000000011111000000","0000000000000000000111111000000000111111100000000000111111100000","0000000000000000000111100000000000111100000000000000111111100000","0000000000000000000111100000000000011000000000000000111111100000","0000000000000000001111000000000000000000000000000000000011000010","0000000000000000000110000000000000000000000000000000000000100010","0000000000000000001100000000000000000000000000000000000000000100","0000000000000000000101000000000000000000000000000000000000000000","0000000000000000000000000000000000000000000000000000000000000000"];
const W = 5.625;            // cell width in degrees (projected units)
const S = W / Math.sqrt(3); // hex circumradius
const DY = 1.5 * S;         // row spacing
const LON0 = -180;
const LAT0 = 78;

// One hosting city per country, [lon, lat] — a stylised map needs one point per country.
const GEO = {
  ID: [106.8, -6.2], SG: [103.8, 1.35], MY: [101.7, 3.1], TH: [100.5, 13.75], VN: [105.8, 21.0], PH: [121.0, 14.6],
  KH: [104.9, 11.6], JP: [139.7, 35.7], KR: [127.0, 37.6], HK: [114.2, 22.3], TW: [121.5, 25.0], CN: [116.4, 39.9],
  IN: [72.9, 19.1], BD: [90.4, 23.8], PK: [67.0, 24.9], LK: [79.9, 6.9], AU: [151.2, -33.9], NZ: [174.8, -36.8],
  AE: [55.3, 25.2], SA: [46.7, 24.7], TR: [28.98, 41.0], IL: [34.8, 32.1], DE: [8.7, 50.1], NL: [4.9, 52.4],
  FR: [2.35, 48.85], GB: [-0.1, 51.5], IE: [-6.26, 53.35], ES: [-3.7, 40.4], PT: [-9.1, 38.7], IT: [9.19, 45.46],
  PL: [21.0, 52.2], CZ: [14.4, 50.1], AT: [16.4, 48.2], CH: [8.5, 47.4], SE: [18.1, 59.3], NO: [10.8, 59.9],
  FI: [24.9, 60.2], DK: [12.6, 55.7], BE: [4.35, 50.85], LU: [6.13, 49.6], RU: [37.6, 55.75], UA: [30.5, 50.45],
  RO: [26.1, 44.4], BG: [23.3, 42.7], GR: [23.7, 37.98], HU: [19.04, 47.5], LT: [25.3, 54.7], LV: [24.1, 56.95],
  EE: [24.75, 59.44], MD: [28.8, 47.0], RS: [20.46, 44.8], US: [-77.5, 39.0], CA: [-79.4, 43.7], MX: [-99.1, 19.4],
  BR: [-46.6, -23.55], CL: [-70.65, -33.45], AR: [-58.4, -34.6], CO: [-74.1, 4.7], ZA: [28.0, -26.2], NG: [3.4, 6.45],
  KE: [36.8, -1.3], EG: [31.2, 30.0], MA: [-7.6, 33.6], KZ: [76.9, 43.2],
};

// Region per country, for the colour version (one hue per region, legend with totals).
// Order = legend order when counts tie.
export const REGIONS = ['eu', 'sea', 'ea', 'sa', 'me', 'am', 'oc', 'af'];
const REGION_OF = {
  eu: ['DE', 'NL', 'FR', 'GB', 'IE', 'ES', 'PT', 'IT', 'PL', 'CZ', 'AT', 'CH', 'SE', 'NO', 'FI', 'DK', 'BE', 'LU', 'RU', 'UA', 'RO', 'BG', 'GR', 'HU', 'LT', 'LV', 'EE', 'MD', 'RS'],
  sea: ['ID', 'SG', 'MY', 'TH', 'VN', 'PH', 'KH'],
  ea: ['JP', 'KR', 'HK', 'TW', 'CN'],
  sa: ['IN', 'BD', 'PK', 'LK', 'KZ'],
  me: ['AE', 'SA', 'IL', 'TR'],
  am: ['US', 'CA', 'MX', 'BR', 'CL', 'AR', 'CO'],
  oc: ['AU', 'NZ'],
  af: ['ZA', 'NG', 'KE', 'EG', 'MA'],
};
const REGION = Object.fromEntries(Object.entries(REGION_OF).flatMap(([reg, ccs]) => ccs.map((cc) => [cc, reg])));

/** Region key of a free-text location ("Germany", "Jakarta, Indonesia"), null when unknown. */
export function regionOf(name) {
  const cc = (countryCodeFromLocation(name) || '').toUpperCase();
  return REGION[cc] || null;
}

// The hero shows Europe → Asia-Pacific (where nearly all products are); anything
// outside becomes an edge marker with its line leaving the map.
export const HEX_CROP = { lonMin: -16, lonMax: 160, latMax: 72, latMin: -46 };

const cx = (c, r) => (c + 0.5 + (r % 2 ? 0.5 : 0)) * W;
const cy = (r) => r * DY + S;
const toXY = ([lon, lat]) => [lon - LON0, LAT0 - lat];
const hexPath = (x, y, s) => {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3;
    d += (k ? 'L' : 'M') + (x + s * Math.cos(a)).toFixed(2) + ',' + (y + s * Math.sin(a)).toFixed(2);
  }
  return d + 'Z';
};
export const hexPoints = (x, y, s) => Array.from({ length: 6 }, (_, k) => {
  const a = Math.PI / 6 + (k * Math.PI) / 3;
  return (x + s * Math.cos(a)).toFixed(2) + ',' + (y + s * Math.sin(a)).toFixed(2);
}).join(' ');

/**
 * locations: [{ name, count, label? }] (feed facets.locations, any order).
 * Returns plain data for the SVG: viewBox, one land path, nodes (x, y, k = fill
 * strength), the hub, curved links, edge markers and collision-free labels.
 */
export function buildHexNetwork(locations, crop = HEX_CROP, fontSize = 3.6, minLabel = 4) {
  const [x0, y0] = toXY([crop.lonMin, crop.latMax]);
  const [x1, y1] = toXY([crop.lonMax, crop.latMin]);
  const inside = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

  let land = '';
  const isLand = new Set();
  ROWS.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== '1') continue;
      const x = cx(c, r), y = cy(r);
      isLand.add(c + ',' + r);
      if (x > x0 - W && x < x1 + W && y > y0 - S && y < y1 + S) land += hexPath(x, y, S * 0.86);
    }
  });

  const list = (locations || [])
    .map((l) => {
      const cc = (countryCodeFromLocation(l.name) || '').toUpperCase();
      return { ...l, cc, region: REGION[cc] || 'af' };
    })
    .filter((l) => GEO[l.cc] && l.count > 0)
    .sort((a, b) => b.count - a.count);
  const max = list.length ? list[0].count : 1;
  const taken = new Set();
  const nodes = [];
  const edges = [];
  for (const l of list) {
    const [tx, ty] = toXY(GEO[l.cc]);
    const k = +(0.35 + (0.65 * Math.log(1 + l.count)) / Math.log(1 + max)).toFixed(2);
    if (!inside(tx, ty)) {
      // inset by the marker radius so the clipped map still shows the whole dot
      edges.push({ ...l, k, x: tx < x0 ? x0 + S * 0.35 : x1 - S * 0.35, y: Math.min(y1, Math.max(y0, ty)), side: tx < x0 ? 'left' : 'right' });
      continue;
    }
    // nearest free lattice cell (land preferred), so neighbours never stack
    let best = null;
    for (let r = 0; r < ROWS.length; r++) {
      for (let c = 0; c < ROWS[r].length; c++) {
        const key = c + ',' + r;
        if (taken.has(key)) continue;
        const x = cx(c, r), y = cy(r);
        if (!inside(x, y)) continue;
        const d = (x - tx) ** 2 + (y - ty) ** 2 + (isLand.has(key) ? 0 : 6);
        if (!best || d < best.d) best = { d, key, x, y };
      }
    }
    if (!best) continue;
    taken.add(best.key);
    nodes.push({ ...l, k, x: +best.x.toFixed(2), y: +best.y.toFixed(2) });
  }

  const hub = nodes.find((n) => n.cc === 'ID') || nodes[0] || null;
  const curve = (ax, ay, bx, by, bend) => {
    const mx = (ax + bx) / 2, my = (ay + by) / 2 - Math.hypot(bx - ax, by - ay) * bend;
    return 'M' + ax.toFixed(2) + ',' + ay.toFixed(2) + 'Q' + mx.toFixed(2) + ',' + my.toFixed(2) + ' ' + bx.toFixed(2) + ',' + by.toFixed(2);
  };
  const links = hub
    ? [...nodes.filter((n) => n !== hub), ...edges].map((n, i) => ({ cc: n.cc, region: n.region, d: curve(hub.x, hub.y, n.x, n.y, 0.18 + (i % 3) * 0.04) }))
    : [];

  // Labels: the hub, every edge marker and the busiest nodes; greedy placement that
  // tries right / left / above / below, then the same a cell further out with a
  // leader line (dense clusters like Europe), and skips a label that would collide.
  const charW = fontSize * 0.62, padX = fontSize * 0.55, h = fontSize * 1.7;
  const boxes = nodes.map((n) => ({ x: n.x - S, y: n.y - S, w: 2 * S, h: 2 * S }));
  const hit = (b) => boxes.some((o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
  const labels = [];
  const want = [...(hub ? [hub] : []), ...edges, ...nodes.filter((n) => n !== hub && n.count >= minLabel)];
  for (const n of want) {
    const text = n.cc + ' ' + n.count;
    const w = text.length * charW + 2 * padX;
    const edge = edges.includes(n);
    const near = (f) => [[n.x + S * f, n.y - h / 2], [n.x - S * f - w, n.y - h / 2], [n.x - w / 2, n.y - S * f - h], [n.x - w / 2, n.y + S * f]];
    const tries = edge ? [[n.side === 'left' ? n.x + 1 : n.x - w - 1, n.y - h / 2]] : [...near(1.1), ...near(2.6)];
    for (let i = 0; i < tries.length; i++) {
      const [lx, ly] = tries[i];
      const b = { x: lx, y: ly, w, h };
      if (b.x < x0 || b.x + w > x1 || b.y < y0 || b.y + h > y1 || hit(b)) continue;
      boxes.push(b);
      // far placement: a leader from the node to the nearest point of the label
      const lead = !edge && i >= 4
        ? { x2: +Math.min(Math.max(n.x, lx), lx + w).toFixed(2), y2: +Math.min(Math.max(n.y, ly), ly + h).toFixed(2) }
        : null;
      labels.push({ cc: n.cc, region: n.region, text, x: +lx.toFixed(2), y: +ly.toFixed(2), w: +w.toFixed(2), h: +h.toFixed(2), hub: n === hub, nx: n.x, ny: n.y, lead });
      break;
    }
  }

  // Product totals per region (every country, on the map or not), biggest first.
  const totals = {};
  for (const l of list) totals[l.region] = (totals[l.region] || 0) + l.count;
  const regions = REGIONS.filter((r) => totals[r]).map((r) => ({ region: r, count: totals[r] }))
    .sort((a, b) => b.count - a.count);

  return {
    viewBox: [x0, y0, x1 - x0, y1 - y0].map((v) => +v.toFixed(2)).join(' '),
    x0, x1, land, nodes, hub, edges, links, labels, regions, s: S, fontSize,
    countries: list.length,
  };
}
