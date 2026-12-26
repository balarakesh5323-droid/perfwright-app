import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { routePcb, kicadPcb, gerberFiles, PCB_RULES as R } from '../src/core/pcb.mjs';
import { makeZip, readZip } from '../src/core/zip.mjs';
import { setDim } from '../src/core/dims.mjs';
import { addPart, hanging, newDoc, pinHoles } from '../src/core/doc.mjs';
import { cat } from './helpers.mjs';

const examples = readdirSync('examples')
  .filter(f => f.endsWith('.json'))
  .map(f => [f, JSON.parse(readFileSync('examples/' + f, 'utf8'))]);

// every piece of copper as a thick line; a pad or via is a line of no length on both layers
const shapes = pcb => [
  ...pcb.pads.map((p, i) => ({ net: p.net || 'none' + i, layers: 'FB', a: [p.x, p.y], b: [p.x, p.y], r: R.pad / 2 })),
  ...pcb.vias.map(v => ({ net: v.net, layers: 'FB', a: v.at, b: v.at, r: R.via / 2 })),
  ...pcb.tracks.map(t => ({ net: t.net, layers: t.layer, a: t.a, b: t.b, r: R.track / 2 })),
];
// tracks are straight along an axis, so the distance between two is that between their boxes
const gap = (p, q) => {
  const side = k =>
    Math.max(
      0,
      Math.min(p.a[k], p.b[k]) - Math.max(q.a[k], q.b[k]),
      Math.min(q.a[k], q.b[k]) - Math.max(p.a[k], p.b[k]),
    );
  return Math.hypot(side(0), side(1)) - p.r - q.r;
};
const meet = (p, q) => [...p.layers].some(l => q.layers.includes(l));

for (const [name, doc] of examples) {
  test(`${name} becomes a board with every net joined and no two nets too close`, () => {
    const pcb = routePcb(doc, cat),
      all = shapes(pcb);
    assert.deepEqual(pcb.failed, []);
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++)
        if (all[i].net !== all[j].net && meet(all[i], all[j]))
          assert.ok(gap(all[i], all[j]) >= R.clearance - 1e-6, `${all[i].net} and ${all[j].net} at ${all[j].a}`);
    for (const net of pcb.nets) {
      const mine = all.filter(s => s.net === net),
        reached = new Set([0]);
      for (const i of reached) mine.forEach((s, j) => meet(mine[i], s) && gap(mine[i], s) <= 1e-6 && reached.add(j));
      assert.equal(reached.size, mine.length, `${net} is in one piece`);
    }
  });
}

test('the KiCad file and the Gerber set hold what the board has', () => {
  const [, doc] = examples.find(([n]) => n === '555-blinker.json'),
    kicad = kicadPcb(doc, cat),
    { files } = gerberFiles(doc, cat, 'blinker');
  assert.match(kicad.text, /^\(kicad_pcb /);
  assert.equal(kicad.text.split('(').length, kicad.text.split(')').length);
  for (const net of doc.nets) assert.ok(kicad.text.includes(`"${net.name}"`), net.name);
  assert.deepEqual(Object.keys(files).sort().slice(0, 3), [
    'blinker-B_Cu.gbl',
    'blinker-B_Mask.gbs',
    'blinker-Edge_Cuts.gm1',
  ]);
  for (const [name, text] of Object.entries(files))
    assert.ok(text.endsWith(name.endsWith('.drl') ? 'M30\n' : 'M02*\n'));
});

test('a board too fine for a PCB is refused with the setting to change', () => {
  assert.throws(() => routePcb(setDim(examples[0][1], 'pitch', 1.5), cat), /hole spacing/);
});

test('the archive reads back as it was written', async () => {
  const files = { 'a.gtl': 'G04*\n', 'ü.drl': 'M30\n' },
    back = await readZip(makeZip(files), () => true);
  assert.deepEqual(Object.fromEntries(back), files);
});

test('pads keep 0.5 mm from the edge, as KiCad asks by default', () => {
  for (const [name, doc] of examples) {
    const pcb = routePcb(doc, cat);
    for (const p of pcb.pads)
      assert.ok(Math.min(p.x, p.y, pcb.width - p.x, pcb.height - p.y) - R.pad / 2 >= 0.5 - 1e-6, `${name} ${p.ref}`);
  }
});

const hangingPico = () => {
  const r = addPart(newDoc(), cat, 'rpi-pico', -3, -5);
  return r.doc ?? r;
};

test('no pad lands outside the board when a part hangs past the edge', () => {
  const doc = hangingPico(),
    pcb = routePcb(doc, cat);
  assert.ok(pcb.pads.length > 0 && pcb.pads.length < 40);
  for (const p of pcb.pads) assert.ok(p.x > 0 && p.y > 0 && p.x < pcb.width && p.y < pcb.height, `pin ${p.pin}`);
});

test('a connected pin past the edge refuses the export and names it', () => {
  const doc = hangingPico(),
    pin = pinHoles(doc.parts[0], cat).find(h => hanging(doc.board, h));
  doc.nets = [{ name: 'N1', pins: [pin.id] }];
  assert.throws(() => routePcb(doc, cat), new RegExp(pin.id.replace('.', '\\.') + ' is past the board edge'));
});
