import test from 'node:test';
import assert from 'node:assert/strict';
import { PART_WORDS, mentions, addParts } from '../src/core/intent.mjs';
import { RECIPES, circuitAsked } from '../src/core/recipes.mjs';
import { cat } from './helpers.mjs';

test('every suggested part is understood, exists and finds room', () => {
  for (const [say, id] of PART_WORDS) {
    assert.deepEqual(mentions('add ' + say).parts, [id], say);
    assert.ok(cat.get(id), id);
    assert.ok(addParts(null, 'add ' + say, cat).ok, say);
  }
});
test('a circuit is told apart from parts for the open design', () => {
  for (const { say } of RECIPES) assert.ok(circuitAsked(say), say);
  for (const text of [
    'add a relay',
    'add 3 red LEDs',
    '3 LEDs',
    'a servo',
    'shift register',
    'motor driver',
    'load cell amplifier',
  ])
    assert.equal(circuitAsked(text), false, text);
});
