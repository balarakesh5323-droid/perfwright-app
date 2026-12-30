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
