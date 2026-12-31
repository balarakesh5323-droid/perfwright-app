import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../src/core/route.mjs';
import { allPins, withRoutes, nameTaken, nextRef } from '../src/core/doc.mjs';
import { lvs } from '../src/core/checks.mjs';
import { parseProject } from '../src/core/project.mjs';
import { cat } from './helpers.mjs';

// two Nanos side by side share only ground: nothing may be soldered beside a supply pin of another net
test('the router keeps solder away from supply pins it has no business with', () => {
  const doc = parseProject(
    JSON.stringify({
      board: { cols: 24, rows: 18 },
      parts: [
        { id: 'arduino-nano', ref: 'M1', x: 2, y: 3 },
        { id: 'arduino-nano', ref: 'M2', x: 13, y: 3 },
      ],
      nets: [],
    }),
    cat,
  );
  const pins = allPins(doc, cat),
    of = (ref, name) => pins.find(p => p.ref === ref && p.name === name);
  const grounds = pins.filter(p => p.role === 'ground').map(p => p.id);
  doc.nets = [{ name: 'GND', pins: grounds }];
  const made = route(doc, cat),
    next = withRoutes(doc, made.routes);
  assert.equal(made.failed.length, 0);
  assert.ok(lvs(next, cat).ok);
  // the ground pins themselves are where they are, whatever stands beside them
  const own = new Set(pins.filter(p => grounds.includes(p.id)).map(p => p.x + ',' + p.y));
  const soldered = [...made.routes.traces.flatMap(t => t.cells), ...made.routes.wires.flatMap(w => [w.a, w.b])].filter(
    q => !own.has(q.join(',')),
  );
  const supplies = pins.filter(p => p.role.startsWith('power') && !grounds.includes(p.id));
  assert.ok(of('M1', '5V') && supplies.length);
  const beside = supplies.filter(p => soldered.some(([x, y]) => Math.abs(x - p.x) + Math.abs(y - p.y) === 1));
  assert.deepEqual(
    beside.map(p => p.id),
    [],
  );
});

test('a name is one part only: no copy of it, none on load, no reference reuses it', () => {
  const doc = parseProject(
    JSON.stringify({
      board: { cols: 24, rows: 18 },
      parts: [
        { id: 'arduino-nano', ref: 'M1', x: 2, y: 3, name: 'Left' },
        { id: 'arduino-nano', ref: 'M3', x: 13, y: 3, name: 'left' },
      ],
      nets: [],
    }),
    cat,
  );
  assert.deepEqual(
    doc.parts.map(p => p.name),
    [undefined, 'left'],
  );
  assert.equal(nextRef(doc, cat, 'arduino-nano'), 'M2');
  assert.ok(nameTaken(doc, 'M1', 'LEFT') && nameTaken(doc, 'M3', 'm1'));
});
