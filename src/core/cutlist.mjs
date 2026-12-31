// The wires to cut before soldering: length, colour and label of each, and a sheet to lay them on.
import { pathLength, wirePaths } from './wirepath.mjs';
import { PITCH, netMap, pinHoles } from './doc.mjs';
import { holeName } from './breadboard.mjs';
import { leadLength } from './enclosure.mjs';
import { isGround, isSupply, railVolts } from './names.mjs';
import { clone, esc } from './util.mjs';

export const BARE_ENDS = 3; // mm without insulation at each end of a wire
const PLUG_ENDS = 7; // mm for an end that is pushed into a breadboard
export const bareEnds = doc => (doc.board.bread ? PLUG_ENDS : BARE_ENDS);
// how a lead's place on the board is written: a breadboard has its holes named
export const padName = (doc, pad) => (doc.board.bread ? holeName(...pad) : `pad (${pad})`);
export const LEAD_MM = 100; // the length of a flying lead when neither the part nor the case says
// Red and orange are for supplies and black is for ground, never for signals.
const SIGNAL = [
  ['yellow', '#e8c51e'],
  ['green', '#2f9e57'],
  ['blue', '#3b7ddd'],
  ['white', '#e6e8ea'],
  ['violet', '#8d5bd0'],
  ['brown', '#8a5a34'],
];
// the insulation colours a wire can be given
export const WIRE_COLOURS = Object.fromEntries([
  ['black', '#23262b'],
  ['red', '#d63a30'],
  ['orange', '#ee8a2c'],
  ...SIGNAL,
  ['grey', '#8b939c'],
]);
// The colour picked for a jumper, or null. It belongs to the net, so it stays when the board is routed again; a wire
// on no net keeps its own.
export const chosenColour = (doc, wire) => owner(doc, wire)?.colour || null;
// what a jumper's look is stored on: its net, or itself when it is on none, or its net is gone
const owner = (d, wire) => wire && (d.nets.find(n => n.name === wire.net) ?? wire);
// Picks the colour of the jumper at `index` and of the others on its net; null goes back to the usual one.
export function setWireColour(doc, index, name) {
  const d = clone(doc),
    on = owner(d, d.routes.wires[index]);
  return paint(doc, d, on, name);
}
// the same for a net that has only flying leads, so no jumper to pick it from
export function setNetColour(doc, net, name) {
  const d = clone(doc);
  return paint(
    doc,
    d,
    d.nets.find(n => n.name === net),
    name,
  );
}
function paint(before, after, on, name) {
  if (!on || (name && !WIRE_COLOURS[name])) return before;
  if (name) on.colour = name;
  else delete on.colour;
  return after;
}
// Amps a short piece of hook-up wire in free air can carry, by AWG: the "chassis wiring" column of
// powerstream.com/Wire_Size.htm, the most lenient of the usual tables, so that a warning is never early.
export const WIRE_GAUGES = { 20: 11, 22: 7, 24: 3.5, 26: 2.2, 28: 1.4, 30: 0.86 };
export const wireSpec = (doc, wire) => {
  const { awg = null, amps = null } = owner(doc, wire) || {};
  return { awg, amps };
};
// Sets the thickness of the jumpers of a net and the largest current the user expects in them. Null takes it away.
export function setWireSpec(doc, index, { awg, amps }) {
  const d = clone(doc),
    on = owner(d, d.routes.wires[index]);
  if (!on || (awg && !WIRE_GAUGES[awg])) return doc;
  if (awg) on.awg = +awg;
  else delete on.awg;
  if (amps > 0) on.amps = +amps;
  else delete on.amps;
  return d;
}
// The nets whose given current is more than their given wire carries. Both come from the user, so nothing is guessed,
// and a net without a jumper or lead is left out: its copper is not this wire.
export function thinWires(doc) {
  const wired = new Set(doc.routes.wires.map(w => w.net).filter(Boolean)),
    lead = new Set(doc.parts.filter(p => p.onCase).flatMap(p => Object.keys(p.leads || {}).map(n => `${p.ref}.${n}`)));
  return [
    ...doc.nets
      .filter(n => wired.has(n.name) || n.pins.some(id => lead.has(id)))
      .map(n => ({ ...n, name: `Net ${n.name}` })),
    ...doc.routes.wires
      .filter(w => !doc.nets.some(n => n.name === w.net))
      .map(w => ({ ...w, name: `The jumper from (${w.a.join(', ')}) to (${w.b.join(', ')})` })),
  ]
    .filter(n => n.awg && n.amps > WIRE_GAUGES[n.awg])
    .map(({ name, awg, amps }) => ({ name, awg, amps, limit: WIRE_GAUGES[awg] }));
}
// A locked jumper stays through Route, Clear routes and Remove all wires. To the router it is a hand-laid one.
export function lockWire(doc, index, on) {
  const d = clone(doc),
    wire = d.routes.wires[index];
  if (!wire) return doc;
  if (on) {
    wire.locked = wire.manual ? 'hand' : 'routed';
    wire.manual = true;
  } else {
    if (wire.locked === 'routed') delete wire.manual;
    delete wire.locked;
  }
  return d;
}
// The colour a net's wires should have: { name, hex }. A picked one wins; signals otherwise take turns in the order
// of the nets.
export function wireColour(doc, net, wire) {
  const picked = chosenColour(doc, wire || { net });
  if (picked) return { name: picked, hex: WIRE_COLOURS[picked] };
  const volts = railVolts(net);
  if (isGround(net)) return { name: 'black', hex: '#23262b' };
  if (isSupply(net) && volts !== null && volts < 4) return { name: 'orange', hex: '#ee8a2c' };
  if (isSupply(net)) return { name: 'red', hex: '#d63a30' };
  const signals = doc.nets.filter(n => !isGround(n.name) && !isSupply(n.name)).map(n => n.name);
  const [name, hex] = SIGNAL[Math.max(0, signals.indexOf(net)) % SIGNAL.length];
  return { name, hex };
}
export const span = ([ax, ay], [bx, by]) => Math.hypot(ax - bx, ay - by) * PITCH;
export const wireKey = wire => `wire:${wire.a};${wire.b}`;

// How to cut one jumper: insulation reaches from hole to hole, the bare ends come on top. Lengths are whole mm, rounded up.
export function cutOf(doc, wire, path) {
  // round the parts it is longer than straight across
  const insulation = Math.ceil(
    path ? span(wire.a, wire.b) * (pathLength(path) / pathLength([wire.a, wire.b])) : span(wire.a, wire.b),
  );
  const { awg } = wireSpec(doc, wire);
  return {
    insulation,
    cut: insulation + 2 * bareEnds(doc),
    colour: wireColour(doc, wire.net, wire),
    ...(awg ? { awg } : {}),
  };
}
// The flying leads of the parts on the case, one for each pad.
export function leadList(doc, cat) {
  const nm = netMap(doc);
  return doc.parts
    .filter(part => part.onCase)
    .flatMap(part =>
      pinHoles(part, cat).map(({ pin, name, id, x, y }) => {
        const net = nm.get(id) || '',
          length = part.lead || leadLength(doc, part, [x, y]) || LEAD_MM;
        return { ref: part.ref, pin, name, net, pad: [x, y], length, cut: length + 2 * bareEnds(doc) };
      }),
    )
    .map((lead, i) => ({
      ...lead,
      colour: wireColour(doc, lead.net),
      ...(doc.nets.find(n => n.name === lead.net)?.awg ? { awg: doc.nets.find(n => n.name === lead.net).awg } : {}),
      key: `lead:${lead.ref}.${lead.pin}:${lead.pad}`,
      label: `L${i + 1}`,
    }));
}
// Every jumper, grouped by colour and longest first, so offcuts are still long enough for the next one. With a
// catalogue the leads of the case parts come too, and count in the totals.
export function cutList(doc, cat) {
  const paths = cat ? wirePaths(doc, cat) : [];
  const wires = doc.routes.wires.map((wire, i) => ({ ...wire, key: wireKey(wire), ...cutOf(doc, wire, paths[i]) }));
  wires.sort((a, b) => a.colour.name.localeCompare(b.colour.name) || b.cut - a.cut || a.key.localeCompare(b.key));
  wires.forEach((wire, i) => (wire.label = `W${i + 1}`));
  const leads = cat ? leadList(doc, cat) : [];
  const totals = new Map();
  for (const { colour, cut } of [...wires, ...leads]) totals.set(colour.name, (totals.get(colour.name) || 0) + cut);
  return { wires, leads, totals: [...totals].map(([colour, mm]) => ({ colour, mm })) };
}

// An A4 sheet with every wire drawn in its true length: lay the wire on it and cut.
export function cutSheet(doc, title = 'board', cat) {
  const list = cutList(doc, cat),
    wires = [...list.wires, ...list.leads],
    row = 9,
    left = 32,
    room = 150;
  const height = Math.max(297, 40 + wires.length * row);
  const text = (x, y, s, size = 3.2, more = '') =>
    `<text x="${x}" y="${y}" font-family="sans-serif" font-size="${size}" ${more}>${esc(s)}</text>`;
  const line = (wire, i) => {
    const y = 38 + i * row,
      fits = wire.cut <= room,
      end = left + Math.min(wire.cut, room);
    const bar = (x0, x1, stroke, width) =>
      `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${stroke}" stroke-width="${width}"/>`;
    const where = `${wire.net || 'no net'}: ${wire.pad ? `${padName(doc, wire.pad)} to ${wire.ref} ${wire.name}` : `(${wire.a}) to (${wire.b})`}`;
    return [
      text(10, y + 1, wire.label, 3.6, 'font-weight="bold"'),
      bar(left, end, '#9a9a9a', 0.7),
      bar(left + bareEnds(doc), end - bareEnds(doc), '#000', 2.3),
      bar(left + bareEnds(doc) + 0.2, end - bareEnds(doc) - 0.2, wire.colour.hex, 1.9),
      `<path d="M${left} ${y - 2.5}v5M${end} ${y - 2.5}v5" stroke="#000" stroke-width=".25"/>`,
      text(
        left,
        y + 4.6,
        `${wire.cut} mm ${wire.colour.name}${wire.awg ? `, AWG ${wire.awg}` : ''}, ${where}${fits ? '' : '. Too long for this sheet, use a ruler'}`,
        2.4,
      ),
    ].join('');
  };
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="${height}mm" viewBox="0 0 210 ${height}">`,
    '<rect width="100%" height="100%" fill="#fff"/>',
    text(10, 14, `Wires for ${title}`, 5.5, 'font-weight="bold"'),
    text(
      10,
      20,
      `Print at 100 %, not "fit to page". Lay the wire on its bar, cut at the end marks, strip the thin parts (${bareEnds(doc)} mm).`,
      3,
    ),
    '<path d="M10 27h50M10 25.5v3M60 25.5v3" stroke="#000" stroke-width=".3" fill="none"/>',
    text(62, 28, 'This line must measure 50 mm.', 3),
    ...wires.map(line),
    wires.length ? '' : text(10, 40, 'This board needs no jumper wires.'),
    '</svg>',
  ].join('\n');
}
