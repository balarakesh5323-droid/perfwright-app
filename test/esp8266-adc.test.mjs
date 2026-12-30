// The one analog input of the NodeMCU and the Wemos D1 mini.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Python, readPython } from '../src/core/python.mjs';
import { exportPython } from '../src/core/pystarter.mjs';
import { cat, load, wire } from './helpers.mjs';

const BOARDS = ['nodemcu-devkit-1.0', 'wemos-d1-mini'];
// a potentiometer across 3V3 and ground with its wiper on A0, turned to `turn`
function run(board, source, turn = 0.5) {
  const doc = wire('rv09-pot', { 1: 'GND', W: 'A0', 3: '3V3' }, { board, value: '10k' }),
    { net, sim } = load(doc, { [doc.parts[1].ref]: turn }),
    bytes = [],
    vm = new Python(readPython(source, net.mcu.board.language), sim, net.mcu, b => bytes.push(b));
  let error = null;
  try {
    vm.run(0.1);
  } catch (e) {
    if (!e.line) throw e;
    error = e.message;
  }
  return { doc, error, out: new TextDecoder().decode(Uint8Array.from(bytes)).trim() };
}

test('ADC(0) reads the voltage on A0', () => {
  for (const board of BOARDS) {
    const { out, error } = run(board, 'from machine import ADC\na = ADC(0)\nprint(a.read(), a.read_u16())');
    assert.equal(error, null);
    const [ten, sixteen] = out.split(' ').map(Number);
    assert.ok(ten > 480 && ten < 545, `${board} ${out}`);
    assert.equal(sixteen, Math.round((ten * 65535) / 1023));
  }
});
test('A0 is not a digital pin, and there is no other converter', () => {
  assert.match(run(BOARDS[0], "from machine import Pin\nPin('A0', Pin.OUT)").error, /invalid|unknown/);
  assert.match(run(BOARDS[0], 'from machine import ADC\nADC(1)').error, /ADC\(0\)/);
});
test('the starter program reads a potentiometer on A0', () => {
  for (const board of BOARDS) {
    const { doc } = run(board, ''),
      { text } = exportPython(doc, cat);
    assert.match(text, /= ADC\(0\)/);
    assert.equal(run(board, text).error, null);
  }
});
