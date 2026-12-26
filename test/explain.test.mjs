// What the inspector says about diodes and transistors, the live readings, and a circuit too big for a breadboard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDoc, addPart } from '../src/core/doc.mjs';
import { explain, sayAmps, working } from '../src/core/explain.mjs';
import { toBread } from '../src/core/breadmove.mjs';
import { cat } from './helpers.mjs';

const circuit = (parts, nets) => ({
  ...parts.reduce((d, [id, value], i) => addPart(d, cat, id, 3 + i * 8, 4, 0, value), newDoc(60, 20)),
  nets: Object.entries(nets).map(([name, pins]) => ({ name, pins })),
});

test('a diode, a transistor and a MOSFET are explained by what they are wired to', () => {
  const diode = circuit([['1n4007']], { IN: ['D1.1'], OUT: ['D1.2'] });
  assert.match(explain(diode, cat, 'D1'), /flow from IN to OUT only/);
  for (const [id, control, out] of [
    ['2n2222a', 'B', 'C'],
    ['irlz44n', 'G', 'D'],
  ]) {
    const bare = circuit([[id]], {}),
      ref = bare.parts[0].ref,
      pin = name => `${ref}.${cat.get(id).pins.find(p => p.name === name).n}`,
      wired = circuit([[id]], { CTL: [pin(control)], LOAD: [pin(out)] });
    assert.match(explain(wired, cat, ref), /Switches LOAD when CTL changes/, id);
    assert.match(explain(bare, cat, ref), /Not connected/, id);
  }
});

test('currents are said in the unit that fits', () => {
  assert.equal(sayAmps(1.5), '1.50 A');
  assert.equal(sayAmps(-0.0123), '-12.3 mA');
  assert.match(sayAmps(0.000012), /µA/);
});

test('a resistor with a voltage across it has a current and a power', () => {
  const doc = circuit([['res-quarter', '1k']], { A: ['R1.1'], B: ['R1.2'] }),
    steady = v => ({ mean: v, min: v, max: v });
  const got = working(doc, cat, 'R1', { A: steady(5), B: steady(1) });
  assert.equal(got.volts, 4);
  assert.equal(got.amps, 0.004);
  assert.equal(got.watts, 0.016);
  assert.equal(got.moving, false);
  assert.equal(working(doc, cat, 'R1', {}), null);
  assert.equal(working(doc, cat, 'R9', {}), null);
});

test('a circuit that does not fit any breadboard says which part it could not place', () => {
  let doc = newDoc(150, 150);
  for (let i = 0; i < 6; i++) doc = addPart(doc, cat, 'lcd-2004', 3 + 3, 3 + 24 * i);
  const got = toBread(doc, cat);
  assert.match(got.error, /no room/);
  assert.equal(got.refs.length, 1);
  assert.ok(got.error.endsWith(`starting with ${got.refs[0]}.`));
});
