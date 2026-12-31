import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cutList, newDoc, parseProject, setWireColour } from '../src/core/index.mjs';
import { changeNote, chosenColour, connect, lockWire, renameNet, setNetColour } from '../src/core/index.mjs';
import { wireColour } from '../src/core/cutlist.mjs';
import { extract, insertBlock } from '../src/core/group.mjs';
import { cat as catalog } from './helpers.mjs';

const cat = new Map(
  JSON.parse(fs.readFileSync(new URL('../src/catalog/catalog.json', import.meta.url))).parts.map(p => [p.id, p]),
);
const board = () => {
  const doc = newDoc(20, 20);
  doc.nets = [{ name: 'N1', pins: [] }];
  doc.routes.wires = [
    { net: 'N1', a: [0, 0], b: [3, 0] },
    { net: 'N1', a: [0, 1], b: [3, 1] },
    { net: '', a: [0, 2], b: [3, 2] },
  ];
  return doc;
};

test('a picked colour covers the net and shows in the cut list', () => {
  const doc = setWireColour(board(), 0, 'violet');
  assert.deepEqual(
    cutList(doc)
      .wires.filter(w => w.net === 'N1')
      .map(w => w.colour.name),
    ['violet', 'violet'],
  );
});

test('a wire on no net keeps a colour of its own', () => {
  const doc = setWireColour(board(), 2, 'red');
  assert.equal(wireColour(doc, '', doc.routes.wires[2]).name, 'red');
  assert.equal(doc.nets[0].colour, undefined);
});

test('the usual colour comes back, and an unknown one is refused', () => {
  const start = board(),
    doc = setWireColour(setWireColour(start, 0, 'blue'), 0, null);
  assert.deepEqual(doc, start);
  assert.equal(setWireColour(start, 0, 'pink'), start);
  assert.equal(setWireColour(start, 9, 'red'), start);
});

test('colours survive saving and opening, and made-up ones are dropped', () => {
  const doc = setWireColour(setWireColour(board(), 0, 'green'), 2, 'white');
  doc.nets[0].pins = ['R1.1', 'R1.2'];
  const read = text => parseProject(text, cat);
  const back = read(JSON.stringify(doc));
  assert.equal(back.nets[0].colour, 'green');
  assert.equal(back.routes.wires[2].colour, 'white');
  const bad = read(JSON.stringify(doc).replace('"green"', '"__proto__"').replace('"white"', '"red\\"/><x"'));
  assert.equal(bad.nets[0].colour, undefined);
  assert.equal(bad.routes.wires[2].colour, undefined);
});

test('colour and thickness stay when nets are joined, copied or lose their name', () => {
  const two = {
    ...newDoc(),
    nets: [
      { name: 'A', pins: ['R1.1', 'R2.1'] },
      { name: 'B', pins: ['R1.2', 'R2.2'], colour: 'blue', awg: 24 },
    ],
  };
  for (const d of [connect(two, 'R1.1', 'R1.2'), connect(two, 'R1.2', 'R1.1'), renameNet(two, 'B', 'A')])
    assert.deepEqual([d.nets[0].colour, d.nets[0].awg], ['blue', 24]);
  const orphan = { ...newDoc(), routes: { traces: [], wires: [{ a: [1, 1], b: [3, 1], net: 'GONE', manual: true }] } };
  const red = setWireColour(orphan, 0, 'red');
  assert.equal(chosenColour(red, red.routes.wires[0]), 'red');
  assert.equal(changeNote(orphan, red), 'Changed wire colour or thickness');
  assert.equal(changeNote(orphan, lockWire(orphan, 0, true)), 'Locked a wire');
});

test('a saved block brings the colour of its nets', () => {
  const doc = { ...newDoc(), parts: [], nets: [{ name: 'SIG', pins: ['R1.2', 'R2.2'], colour: 'blue', amps: 0.1 }] };
  doc.parts = ['R1', 'R2'].map((ref, i) => ({ ref, id: 'res-eighth', x: 2, y: 2 + 3 * i, rot: 0 }));
  const put = insertBlock(newDoc(), catalog, extract(doc, catalog, ['R1', 'R2']), 5, 5);
  assert.deepEqual([put.doc.nets[0].colour, put.doc.nets[0].amps], ['blue', 0.1]);
});

test('a net with only flying leads can be given a colour and lose it again', () => {
  const start = board(),
    doc = setNetColour(start, 'N1', 'violet');
  assert.equal(wireColour(doc, 'N1').name, 'violet');
  assert.deepEqual(setNetColour(doc, 'N1', null), start);
  assert.equal(setNetColour(start, 'N1', 'pink'), start);
  assert.equal(setNetColour(start, 'nothing', 'red'), start);
});
