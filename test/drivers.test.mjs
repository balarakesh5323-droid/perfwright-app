// The L298N board, and the newer sensor boards that share a model with the older ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSimulated } from '../src/core/sim.mjs';
import { makeCatalog } from '../src/core/doc.mjs';
import { catalogFile } from './helpers.mjs';

test('the L298N board and both versions of the two sensors run in the simulator', () => {
  const cat = makeCatalog(structuredClone(catalogFile));
  for (const id of ['l298n-board', 'adafruit-mpr121-qt', 'adafruit-ccs811-qt']) assert.ok(isSimulated(cat, id), id);
});
