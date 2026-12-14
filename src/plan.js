// Plan geometry, measured from the drawing in pixels (≈22.2 px per foot).
// x grows to the east, y grows to the south (north is up on the drawing).
export const PX_PER_FT = 22.2;
export const S = 0.3048 / PX_PER_FT; // metres per pixel
export const OX = 561, OY = 553;     // pixel at the scene origin
export const H = 11 * 0.3048;         // floor-to-ceiling height: 11 ft (3.35 m)
export const EXT = 0.23, INT = 0.115; // 9" exterior, 4.5" interior walls

export const X = (p) => (p - OX) * S;
export const Z = (p) => (p - OY) * S;
export const toPx = (x, z) => [x / S + OX, z / S + OY];

// Openings: door | window | vent | slider | grill
// door: hinge 'a'|'b' (which end along the wall), swing +1/-1 (towards +x/+z or -x/-z)
export const WALLS = [
  // exterior shell
  { o: 'h', c: 136, a: 123, b: 944, t: EXT, open: [
    { a: 233, b: 340, type: 'window', curtain: +1, cl: 0.3, cr: 0.3 },
    { a: 419, b: 462, type: 'vent' },
    { a: 543, b: 586, type: 'vent' },
  ] },
  { o: 'h', c: 964, a: 123, b: 944, t: EXT, open: [
    { a: 368, b: 475, type: 'window', curtain: -1, cl: -0.02, cr: -0.02 },
    { a: 546, b: 588, type: 'vent' },
    { a: 641, b: 725, type: 'grill' },
  ] },
  { o: 'v', c: 123, a: 136, b: 964, t: EXT, open: [
    { a: 436, b: 505, type: 'door', hinge: 'a', swing: +1, kind: 'main', ang: 1.05 },
  ] },
  { o: 'v', c: 944, a: 136, b: 405, t: EXT, open: [
    { a: 217, b: 322, type: 'window', curtain: -1, cl: 0.3, cr: 0.3 },
  ] },
  { o: 'v', c: 944, a: 690, b: 964, t: EXT, open: [
    { a: 795, b: 859, type: 'window', sill: 1.05 },
  ] },
  { o: 'v', c: 872, a: 405, b: 690, t: EXT, open: [
    { a: 460, b: 637, type: 'slider', curtain: -1, cl: 0.3, cr: 0.3 },
  ] },
  { o: 'h', c: 688, a: 872, b: 944, t: EXT },
  { o: 'h', c: 405, a: 650, b: 944, t: EXT },
  // interior partitions
  { o: 'h', c: 405, a: 123, b: 410, t: INT },
  { o: 'v', c: 410, a: 136, b: 405, t: INT, open: [
    { a: 200, b: 247, type: 'door', hinge: 'a', swing: +1, kind: 'bath', ang: 1.2 },
    { a: 336, b: 394, type: 'door', hinge: 'b', swing: -1, kind: 'room', ang: 1.35 },
  ] },
  { o: 'v', c: 529, a: 136, b: 325, t: INT },
  { o: 'h', c: 325, a: 410, b: 650, t: INT },
  { o: 'v', c: 650, a: 136, b: 405, t: INT, open: [
    { a: 200, b: 247, type: 'door', hinge: 'a', swing: -1, kind: 'bath', ang: 1.2 },
    { a: 332, b: 398, type: 'door', hinge: 'b', swing: +1, kind: 'room', ang: 1.35 },
  ] },
  { o: 'h', c: 685, a: 123, b: 483, t: INT, open: [
    { a: 408, b: 466, type: 'door', hinge: 'b', swing: +1, kind: 'room', ang: 1.35 },
  ] },
  { o: 'v', c: 483, a: 685, b: 964, t: INT, open: [
    { a: 851, b: 898, type: 'door', hinge: 'a', swing: +1, kind: 'bath', ang: 1.2 },
  ] },
  { o: 'h', c: 773, a: 483, b: 731, t: INT, open: [
    { a: 663, b: 718, type: 'door', hinge: 'b', swing: +1, kind: 'bath', ang: 1.2 },
  ] },
  { o: 'v', c: 603, a: 773, b: 964, t: INT },
  { o: 'v', c: 731, a: 773, b: 964, t: INT },
  // plumbing (PHE) shafts
  { o: 'v', c: 468, a: 80, b: 136, t: INT, shaft: true },
  { o: 'v', c: 650, a: 80, b: 136, t: INT, shaft: true },
  { o: 'h', c: 80, a: 468, b: 650, t: INT, shaft: true },
  { o: 'v', c: 483, a: 964, b: 1026, t: INT, shaft: true },
  { o: 'v', c: 635, a: 964, b: 1026, t: INT, shaft: true },
  { o: 'h', c: 1026, a: 483, b: 635, t: INT, shaft: true },
];

export const OPEN_DEF = {
  door: { sill: 0, head: 2.1 },
  window: { sill: 0.9, head: 2.1 },
  vent: { sill: 1.75, head: 2.15 },
  slider: { sill: 0, head: 2.15 },
  grill: { sill: 0.9, head: 2.1 },
};
for (const w of WALLS) for (const o of (w.open || [])) {
  o.sill ??= OPEN_DEF[o.type].sill;
  o.head ??= OPEN_DEF[o.type].head;
}

// Rooms: r = [x0, y0, x1, y1] in plan pixels (wall centre lines)
export const ROOMS = [
  { id: 'living', name: 'Living', dims: '16′0″ × 12′0″', ft: [16, 12], r: [123, 405, 483, 685], floor: 'tile', col: '#d9cbb3' },
  { id: 'dining', name: 'Dining', dims: '16′9″ × 12′8″', ft: [16.75, 12.667], r: [483, 405, 872, 690], extra: [[410, 325, 650, 405], [483, 690, 731, 773]], floor: 'tile', col: '#d9cbb3' },
  { id: 'kitchen', name: 'Kitchen', dims: '9′0″ × 11′9″', ft: [9, 11.75], r: [731, 690, 944, 964], floor: 'tile', col: '#b7b3ab' },
  { id: 'mbed', name: 'Master bedroom', dims: '15′6″ × 12′0″', ft: [15.5, 12], r: [123, 685, 483, 964], floor: 'tile', col: '#c7a88b' },
  { id: 'bed1', name: 'Bedroom 1', dims: '12′9″ × 11′6″', ft: [12.75, 11.5], r: [650, 136, 944, 405], floor: 'tile', col: '#9fb0bf' },
  { id: 'bed2', name: 'Bedroom 2', dims: '12′3″ × 11′6″', ft: [12.25, 11.5], r: [123, 136, 410, 405], floor: 'tile', col: '#a7b59d' },
  { id: 'mt', name: 'Master toilet', dims: '5′0″ × 8′0″', ft: [5, 8], r: [483, 773, 603, 964], floor: 'bath', wet: true, col: '#a49c92' },
  { id: 't1', name: 'Toilet (Bedroom 2)', dims: '5′0″ × 7′11″', ft: [5, 7.917], r: [410, 136, 529, 325], floor: 'bath', wet: true, col: '#a49c92' },
  { id: 't2', name: 'Toilet (Bedroom 1)', dims: '5′0″ × 7′11″', ft: [5, 7.917], r: [529, 136, 650, 325], floor: 'bath', wet: true, col: '#a49c92' },
  { id: 'utility', name: 'Utility', dims: '5′2″ × 8′0″', ft: [5.167, 8], r: [603, 773, 731, 964], floor: 'bath', wet: true, col: '#a49c92' },
  { id: 'balcony', name: 'Balcony', dims: '5′6″ wide', ft: [5.5, 12.8], r: [872, 405, 1000, 690], floor: 'deck', col: '#a77a55', outdoor: true },
];

export const SHAFTS = [[468, 80, 650, 136], [483, 964, 635, 1026]];

// Slab footprint (union of rects)
export const FOOTPRINT = [[123, 136, 944, 964], [872, 405, 1000, 690], [468, 80, 650, 136], [483, 964, 635, 1026]];
