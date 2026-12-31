// The tidy button: connected parts end up beside each other, and nothing overlaps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPart, connect, newDoc } from '../src/core/doc.mjs';
import { sheetLayout, symbolShape, tidySheet } from '../src/core/sheet.mjs';
import { cat } from './helpers.mjs';

test('tidying puts connected parts beside each other without overlap', () => {
  let d = newDoc(40, 24);
  for (const id of ['res-quarter', 'ne555', 'res-quarter', 'res-quarter']) d = addPart(d, cat, id, 3, 3);
  const chip = d.parts[1].ref;
  d = connect(d, chip + '.3', 'R2.1');
  d = connect(d, chip + '.6', 'R3.1');
  const at = sheetLayout(tidySheet(d, cat), cat);
  for (const ref of ['R2', 'R3']) assert.equal(Math.abs(at.get(ref).x - at.get(chip).x), 260);
  const boxes = d.parts.map(p => ({ ...at.get(p.ref), box: symbolShape(p, cat).box }));
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1))
      assert.ok(Math.abs(a.x - b.x) >= 120 || a.y + a.box.y1 < b.y + b.box.y0 || b.y + b.box.y1 < a.y + a.box.y0);
});
