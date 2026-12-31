import { newDoc } from '../src/core/doc.mjs';
import { CAPPED } from '../src/core/intent.mjs';
import { applyOps } from '../src/node/edit.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mentions, addParts, generate, lvs, sentenceDemo } from '../src/core/index.mjs';
import { cat } from './helpers.mjs';

test('a sentence names boards and parts by whole words', () => {
  assert.deepEqual(mentions('Pico 2 W with OLED and distance sensor'), {
    boards: ['rpi-pico-2-w'],
    parts: ['sh1106-oled', 'hc-sr04'],
  });
  assert.deepEqual(mentions('add two buttons and a red led').parts, ['tact-6x6', 'tact-6x6', 'led-5mm']);
  assert.deepEqual(mentions('a power source').parts, []);
});
test('"source" is not an RC filter', () => assert.equal(generate('power source for my project', cat).ok, false));
test('parts join the open design and keep what was there', () => {
  const doc = sentenceDemo('servo with Pico', cat);
  const made = addParts(doc, 'add a buzzer and a button', cat);
  assert.ok(made.ok);
  for (const p of doc.parts) assert.ok(made.doc.parts.some(q => q.ref === p.ref && q.id === p.id));
  assert.equal(made.doc.parts.filter(p => p.id === 'rpi-pico').length, 1);
  assert.ok(made.doc.parts.some(p => p.id === 'buzzer-active'));
  assert.ok(lvs(made.doc, cat).ok, 'what was added is wired');
});

test('a count can have two digits, and a value or a pin number is not a count', () => {
  const count = t => mentions(t).parts.length;
  assert.equal(count('add 3 LEDs'), 3);
  assert.equal(count('add 10 LEDs'), 8);
  assert.equal(mentions('add ten LEDs').capped, true);
  assert.equal(mentions('add 8 LEDs').capped, undefined);
  for (const one of ['add a 5 volt relay', 'add a 5 v relay', 'add a 3 mm LED', 'a 220 ohm resistor', 'pin 13 LED'])
    assert.equal(count(one), 1, one);
});

test('a 3 mm LED is the 3 mm part', () => {
  for (const said of ['add a 3 mm LED', 'two 3mm red LEDs'])
    assert.ok(
      mentions(said).parts.every(id => id === 'led-3mm'),
      said,
    );
  assert.equal(mentions('two 3mm red LEDs').parts.length, 2);
  assert.deepEqual(mentions('add 3 LEDs').parts, ['led-5mm', 'led-5mm', 'led-5mm']);
});

test('the command line says when it added fewer than asked for', () => {
  const [{ result }] = applyOps({ cat, doc: newDoc(60, 60) }, [{ op: 'add_parts_from_text', text: 'add 10 LEDs' }]);
  assert.equal(result.at(-1), CAPPED);
});
