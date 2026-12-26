import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drc } from '../src/core/checks.mjs';
import { checkEnclosure } from '../src/core/enclosure.mjs';
import { newDoc, addPart } from '../src/core/doc.mjs';
import { stepFile } from '../src/core/step.mjs';
import { cat } from './helpers.mjs';

const hot = (sensor, x) => {
  let d = addPart(newDoc(30, 12), cat, '7805', 1, 3);
  d = addPart(d, cat, sensor, x, 3);
  return drc(d, cat).filter(f => f.code === 'hot-neighbour');
};

test('a temperature sensor beside a regulator is flagged, a far one is not', () => {
  assert.deepEqual(hot('lm35', 6)[0]?.refs.length, 2);
  assert.equal(hot('lm35', 20).length, 0);
  assert.equal(hot('cap-elec-10', 6).length, 0);
});

test('the box warning names the parts that are too tall', () => {
  const d = addPart(newDoc(10, 10), cat, 'cap-elec-16', 2, 2);
  d.enclosure = { box: 'custom', size: { l: 80, w: 60, h: 10, wall: 2 }, place: {} };
  const found = checkEnclosure(d, cat).find(w => /does not fit/.test(w.msg));
  assert.match(found.msg, /Too tall: C1 \(/);
  assert.deepEqual(found.refs, ['C1']);
});

test('the STEP file has round solids for round parts and a colour for every solid', () => {
  let d = addPart(newDoc(20, 10), cat, 'cap-elec-10', 2, 4);
  d = addPart(d, cat, 'res-quarter', 8, 3);
  d = addPart(d, cat, 'ne555', 14, 3);
  const text = stepFile(d, cat);
  const count = what => text.split(`=${what}(`).length - 1;
  assert.equal(count('CYLINDRICAL_SURFACE'), 2, 'the capacitor and the resistor, not the chip');
  assert.equal(count('STYLED_ITEM'), count('MANIFOLD_SOLID_BREP'));
  assert.equal(count('MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION'), 1);
});
