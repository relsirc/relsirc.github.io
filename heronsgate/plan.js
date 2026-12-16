// The city plan of Heronsgate: wards, streets and heights, as plain maths.
// The wards form a wheel round the lantern tower. Each holds what one of the
// Keepers on the bridge left behind. No three.js in here.
const { max, min, abs, hypot } = Math;
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- open places: flat courts and greens ---------- */
export const COURTS = {
  bell: { x: -58, z: -296, r: 18, y: 9 },
  chart: { x: -40, z: -360, r: 13.5, y: 14 },
  star: { x: 0, z: -404, r: 19, y: 22 },
  mason: { x: 47, z: -356, r: 15, y: 13 },
  mill: { x: 62, z: -292, r: 17, y: 10 },
};
// The quay stands in the water, so it is a box on piles rather than a court.
export const QUAY = { x0: -121, x1: -97, z0: -306, z1: -268, y: -6.3 };
export const JETTIES = [{ x0: -143, x1: -119, z0: -277.6, z1: -274, y: -6.3 }, { x0: -139, x1: -119, z0: -299, z1: -295.4, y: -6.3 }];

/* ---------- streets: [x, z, height] through every bend ---------- */
const RAW = [
  { id: 'rope', name: 'Rope Lane', w: 3.3, ward: 'bell', p: [[-74, -236, 0], [-74, -246, 0], [-70, -262, 4.6], [-63, -279, 9], [-60, -288, 9]] },
  { id: 'lantern', name: 'Lantern Street', w: 3.6, ward: 'bell', p: [[-22, -305, 9], [-32, -304, 9], [-44, -299, 9]] },
  { id: 'fog', name: 'Fog Hill', w: 3.2, ward: 'chart', p: [[-58, -310, 9], [-59, -322, 9.8], [-53, -337, 12.4], [-46, -350, 14], [-43, -354, 14]] },
  { id: 'blank', name: 'Blank Street', w: 3.2, ward: 'chart', p: [[-31, -366, 14], [-24, -373, 15], [-15, -390, 22], [-11, -396, 22]] },
  { id: 'steps', name: 'The Star Steps', w: 4.2, ward: 'star', stairs: true, p: [[0, -321, 9], [0, -331, 9], [0, -345, 14], [0, -352, 14], [0, -375, 22], [0, -390, 22]] },
  { id: 'chisel', name: 'Chisel Row', w: 3.2, ward: 'mason', p: [[12, -394, 22], [20, -386, 22], [28, -376.5, 17.5], [35.5, -366.5, 13], [41, -361.5, 13]] },
  { id: 'honey', name: 'Honey Hill', w: 3.2, ward: 'mill', p: [[51, -344, 13], [57, -332, 12.4], [61, -318, 10.4], [62, -304, 10]] },
  { id: 'miller', name: "Miller's Street", w: 3.6, ward: 'mill', p: [[22, -304, 9], [34, -302, 9], [44, -298, 9.8], [50, -296, 10]] },
  { id: 'orchard', name: 'Orchard Rise', w: 3.2, ward: 'mill', p: [[64.5, -280, 10], [66, -274, 10], [69.5, -264.5, 7], [74, -250, 1.2], [75, -242, 0], [75, -237, 0]] },
  { id: 'ferry', name: 'Ferry Stair', w: 2.6, ward: 'slips', stairs: true, p: [[-81, -233, 0], [-88, -240, 0], [-92, -249, 0], [-99, -267, -6.3], [-101, -274, -6.3]] },
  { id: 'net', name: 'Net Stair', w: 2.6, ward: 'slips', stairs: true, p: [[-101, -300, -6.3], [-99, -307, -6.3], [-94, -325, 0], [-84, -331, 3.6], [-73, -322, 8], [-67, -310, 9], [-64, -305, 9]] },
];
const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const STREETS = RAW.map((s) => {
  const p = s.p, pts = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(p.length - 1, i + 2)], n = max(2, Math.round(hypot(c[0] - b[0], c[1] - b[1]) / 1.6));
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n; pts.push({ x: spline(a[0], b[0], c[0], d[0], t), z: spline(a[1], b[1], c[1], d[1], t), y: mix(b[2], c[2], t) }); }
  }
  let l = 0; pts.forEach((q, i) => { if (i) l += hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z); q.s = l; });
  pts.forEach((q, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], m = hypot(b.x - a.x, b.z - a.z) || 1; q.tx = (b.x - a.x) / m; q.tz = (b.z - a.z) / m; });
  const xs = pts.map((q) => q.x), zs = pts.map((q) => q.z);
  return { ...s, pts, len: l, bb: [min(...xs) - s.w, max(...xs) + s.w, min(...zs) - s.w, max(...zs) + s.w] };
});
// Point on a street at distance s, moved sideways by off.
export function along(st, s, off = 0) {
  const p = st.pts; let i = 1; while (i < p.length - 1 && p[i].s < s) i++;
  const a = p[i - 1], b = p[i], t = max(0, min(1, (s - a.s) / (b.s - a.s || 1))), tx = mix(a.tx, b.tx, t), tz = mix(a.tz, b.tz, t);
  return { x: mix(a.x, b.x, t) - tz * off, z: mix(a.z, b.z, t) + tx * off, y: mix(a.y, b.y, t), tx, tz };
}

/* ---------- distances ---------- */
const boxD = (x, z, b) => { const dx = max(b.x0 - x, x - b.x1), dz = max(b.z0 - z, z - b.z1); return hypot(max(dx, 0), max(dz, 0)) + min(max(dx, dz), 0); };
// Nearest part of the new city: { d: signed distance to its edge, y: its height, pier }
const hit = { d: 1e3, y: 0, pier: false, st: null };
export function city(x, z, skipPier = false) {
  hit.d = 1e3; hit.y = 0; hit.pier = false; hit.st = null;
  if (z > -228 || x < -160 || x > 100) return hit;
  for (const k in COURTS) { const c = COURTS[k], d = hypot(x - c.x, z - c.z) - c.r; if (d < hit.d) { hit.d = d; hit.y = c.y; } }
  if (!skipPier) for (const b of [QUAY, ...JETTIES]) { const d = boxD(x, z, b); if (d < hit.d) { hit.d = d; hit.y = b.y; hit.pier = true; } }
  if (hit.d < -4) return hit; // well inside an open place: flat. Nearer the rim a street may reach further in, which matters to anything wide
  for (const s of STREETS) {
    const b = s.bb, far = hypot(max(b[0] - x, 0, x - b[1]), max(b[2] - z, 0, z - b[3])); if (far > max(hit.d, 0)) continue;
    const p = s.pts;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], c = p[i], ux = c.x - a.x, uz = c.z - a.z, t = max(0, min(1, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz))), d = hypot(x - a.x - ux * t, z - a.z - uz * t) - s.w;
      if (d < hit.d) { hit.d = d; hit.y = mix(a.y, c.y, t); hit.pier = false; hit.st = s; }
    }
  }
  return hit;
}

/* ---------- named places, for cards and the chart ---------- */
export const PLACES = [
  { id: 'lamp', x: 0, z: -90, r: 9, name: 'The Lamplighter', title: 'name unrecorded', text: 'The city remembers seven Keepers by name. The eighth lit the way for all of them, and asked to be left out of the book.' },
  { id: 'gate', x: 0, z: -190, r: 9, name: 'The Open Gate', title: 'left by Orrin Locke', text: 'There is a lock, and nobody has the key. Orrin dropped it off the bridge the day the city voted to keep the gate open.' },
  { id: 'square', x: 0, z: -228, r: 11, name: 'Tide Square', title: 'the heron fountain', text: 'The basin fills and empties with the estuary. At the lowest tide of the year the heron stands dry, and nobody works.' },
  { id: 'salt', x: -75, z: -228, r: 8, name: 'The Salt Balcony', title: 'western overlook', text: 'Families wait here for sails. The telescope is free, and has been since the fog winter.' },
  { id: 'orchard', x: 75, z: -227, r: 10, under: true, name: 'The Humming Orchard', title: 'planted from forty hives', text: 'Every tree here descends from blossom Wenna’s bees carried over the causeway.' },
  { id: 'tower', x: 0, z: -307, r: 15, name: 'The Great Lantern', title: 'seventy metres of good intentions', text: 'It burns only when all seven braziers on the bridge are lit, so the city must remember everyone or sit in the dark.' },
  { id: 'slips', x: -109, z: -286, r: 16, name: 'The Slips', title: 'left by Ysolde Marrin', text: 'Boats are still built here to the lines of her ferry. The first plank of each is fitted free, for whoever needs to cross.' },
  { id: 'bell', x: -58, z: -296, r: 13, act: 'Ring the bells', name: 'Bell Green', title: 'left by Tobren Ash', text: 'Seven bells, low enough for a child to reach. The only rule is that you ring them when somebody is late home.' },
  { id: 'chart', x: -40, z: -360, r: 12, name: 'The Chart Court', title: 'left by Ilvane Corr', text: 'The whole city is laid out underfoot. Each new street is set in the paving only after its neighbours have walked it.' },
  { id: 'star', x: 0, z: -404, r: 16, name: 'The Star Court', title: 'left by Cassim Vael', text: 'The brass worlds turn with the tide, pushed by water under the hill. Nobody has wound them, and nobody is sure who would.' },
  { id: 'mason', x: 47, z: -356, r: 13, name: 'The Unfinished Arch', title: 'left by Pell Harrow', text: 'Each apprentice lays one stone and may not add a second. It should close in about sixty years.' },
  { id: 'mill', x: 62, z: -292, r: 14, name: 'Honey Mill', title: 'left by Wenna Brake', text: 'The mill stops its sails on the two warmest days of June, so the swarms can cross the hill.' },
];

/* ---------- the Stacks: sea pillars west of the bridge, reached only on the wing ----------
   b: where the beacon stands, from the middle. The open side is for landing. */
export const ISLES = [
  { x: -212, z: -74, r: 10, y: 20, b: [-4.6, 1.6], name: 'Herring Stack', title: 'the first beacon', text: 'The fishing boats steered by this one. There was never a stair. The keepers came by drake.' },
  { x: -256, z: -126, r: 11, y: 36, b: [-4.4, -3.4], name: 'The Anvil', title: 'the storm beacon', text: 'Lit only in bad weather. The bowl is cracked from being used so often.' },
  { x: -270, z: -22, r: 9.5, y: 29, b: [-3.6, 3.4], name: 'Gannet Stack', title: 'the south beacon', text: 'Somebody scratched a tally of ships on the plinth. It stops at four hundred and one.' },
  { x: -318, z: -92, r: 12, y: 52, b: [-5.6, -1], name: 'High Candle', title: 'the long beacon', text: 'On a clear night they could see this from three harbours away.' },
  { x: -344, z: 6, r: 10, y: 25, b: [-4.2, 2.2], name: 'Low Candle', title: 'the last beacon', text: 'The furthest out. Whoever lit it had to wait for morning to fly home.' },
  { x: -382, z: -62, r: 14, y: 66, b: null, name: 'The Old Nest', title: 'driftwood and eggshell', text: 'Drakes were hatched here, back when the city kept its beacons with them. Skerry was the last.' },
];
export const atSea = (x, z) => x < -184 && z > -215;
// Height of whatever stands at a point out there, widened by g metres.
export function isleTop(x, z, g = 0) {
  for (const s of ISLES) { const d = hypot(x - s.x, z - s.z) - g; if (d > s.r * 1.5) continue; if (s.b && hypot(x - s.x - s.b[0], z - s.z - s.b[1]) < 2.3 + g) return s.y + 5; return d < s.r + 0.5 ? s.y : -9 + (s.y + 9) * (1 - (d - s.r) / (s.r * 0.5)) ** 1.6; }
  return -9;
}
