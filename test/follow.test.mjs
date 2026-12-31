// Moving a part takes its wires along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPart, connect, newDoc, pinHoles } from '../src/core/doc.mjs';
import { drc, lvs } from '../src/core/checks.mjs';
import { follow, links, rewire } from '../src/core/smart.mjs';
import { cat } from './helpers.mjs';

const two = () =>
  connect(addPart(addPart(newDoc(30, 20), cat, 'res-quarter', 3, 3), cat, 'res-quarter', 3, 10), 'R1.1', 'R2.1');
const move = (d, ref, x, y) => ({ ...d, parts: d.parts.map(p => (p.ref === ref ? { ...p, x, y } : p)) });

test('a routed board is routed again around the moved part', () => {
  const before = rewire(two(), cat, 'balanced').doc,
    after = follow(before, move(before, 'R2', 15, 12), cat, { profile: 'balanced' });
  assert.ok(lvs(after, cat).ok);
  assert.equal(drc(after, cat).filter(i => i.level === 'error').length, 0);
});

test('a board without copper stays without', () => {
  const d = two(),
    after = follow(d, move(d, 'R2', 15, 12), cat, {});
  assert.deepEqual(after.routes, { traces: [], wires: [] });
});

test('the end of a hand wire stays on its pin', () => {
  const d = two(),
    holes = id =>
      pinHoles(
        d.parts.find(p => p.ref === id),
        cat,
      )[0];
  d.routes.wires = [{ net: 'N1', manual: true, a: [holes('R1').x, holes('R1').y], b: [holes('R2').x, holes('R2').y] }];
  const next = move(d, 'R2', 15, 12),
    pin = pinHoles(next.parts[1], cat)[0],
    after = follow(d, next, cat, {});
  assert.deepEqual(after.routes.wires[0].b, [pin.x, pin.y]);
});

test('a pin that is already wired is not joined to the pin it is moved beside', () => {
  let d = newDoc(30, 20);
  for (const [x, y] of [
    [4, 4],
    [4, 10],
    [20, 4],
  ])
    d = addPart(d, cat, 'res-quarter', x, y);
  d = connect(d, 'R1.1', 'R3.1');
  const loose = { ...d, parts: d.parts.map(p => (p.ref === 'R1' ? { ...p, y: 9 } : p)) };
  const moved = loose.parts[0];
  assert.ok(
    links(loose, cat, moved).every(l => l.a !== 'R1.1'),
    'R1.1 keeps its own net',
  );
  assert.ok(
    links(loose, cat, moved).some(l => l.a === 'R1.2'),
    'the unwired pin still joins',
  );
});
