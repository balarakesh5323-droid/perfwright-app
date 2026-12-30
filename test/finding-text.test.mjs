import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { findingTitle, findingKey, ignore, notIgnored, parseProject } from '../src/core/index.mjs';
import { cat } from './helpers.mjs';

test('every check has a heading of its own', () => {
  const codes = new Set();
  for (const file of ['checks', 'breadboard', 'limits', 'review']) {
    const source = fs.readFileSync(new URL(`../src/core/${file}.mjs`, import.meta.url), 'utf8');
    for (const m of source.matchAll(/(?:\b[EW]\(\s*|code: |'(?:error|warning)',\s*)'([a-z0-9-]+)'/g)) codes.add(m[1]);
  }
  assert.ok(codes.size > 40, String(codes.size));
  for (const code of codes) assert.notEqual(findingTitle(code), code.replace(/-/g, ' '), code);
});

test('a finding ignored before its wording changed stays ignored', () => {
  const doc = parseProject({ board: { cols: 20, rows: 20 }, parts: [], nets: [] }, cat);
  const pairs = [
    ['unrouted', 'net VCC is in 2 separate pieces', 'Net VCC is in 2 separate pieces'],
    [
      'output-contention',
      'net A ties 2 outputs together (U1.3, U2.3); fine only for open-collector or tri-state outputs',
      'Net A joins 2 outputs (U1.3, U2.3); safe only if they are open-collector or tri-state',
    ],
    [
      'i2c-no-pullup',
      'net SDA carries I2C but has no pull-up resistor to a supply (most breakout boards already have one; check yours)',
      'Net SDA carries I2C with no pull-up resistor; check whether your breakout board has one',
    ],
    [
      'pin-overvoltage',
      'M1 GP2 can get 5 V, but stands 3.3 V: it is on the net VCC. Use 3V3 instead',
      'M1 GP2 can get 5 V, above its 3.3 V limit: it is on the net VCC. Use 3V3 instead',
    ],
    ['mount-wire', 'the jumper from (1,2) to (3,4) passes', 'The jumper from (1, 2) to (3, 4) passes'],
    ['pin-off-board', 'R1 is not on the 30x20 board at all', 'R1 is not on the 30 × 20 board at all'],
  ];
  for (const [code, before, after] of pairs) {
    const saved = ignore(doc, findingKey({ code, msg: before }));
    assert.equal(notIgnored(saved, [{ code, msg: after }]).length, 0, after);
  }
});
