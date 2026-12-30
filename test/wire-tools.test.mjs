import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applyOps } from '../src/node/edit.mjs';
import { newDoc } from '../src/core/doc.mjs';
import {
  parseProject,
  setWireSpec,
  lockWire,
  drc,
  route,
  withRoutes,
  keepManual,
  exportWires,
  cutSheet,
} from '../src/core/index.mjs';
import { thinWires } from '../src/core/cutlist.mjs';

const cat = new Map(
  JSON.parse(fs.readFileSync(new URL('../src/catalog/catalog.json', import.meta.url))).parts.map(p => [p.id, p]),
);
const load = () => {
  const d = parseProject(fs.readFileSync(new URL('../examples/555-blinker.json', import.meta.url), 'utf8'), cat);
  return d.routes.wires.length ? d : withRoutes(d, route(d, cat).routes);
};

test('a thin wire is reported only when both thickness and current are given and too high', () => {
  const d = load(),
    at = d.routes.wires.findIndex(w => w.net);
  assert.deepEqual(thinWires(d), []);
  assert.deepEqual(thinWires(setWireSpec(d, at, { awg: 26, amps: null })), []);
  assert.deepEqual(thinWires(setWireSpec(d, at, { awg: null, amps: 50 })), []);
  assert.deepEqual(thinWires(setWireSpec(d, at, { awg: 26, amps: 2.2 })), []);
  const hot = setWireSpec(d, at, { awg: 26, amps: 3 });
  assert.equal(thinWires(hot)[0].limit, 2.2);
  assert.equal(drc(hot, cat).filter(f => f.code === 'thin-wire').length, 1);
  // no jumper left on the net: the copper that remains is not this wire
  assert.deepEqual(thinWires({ ...hot, routes: { traces: hot.routes.traces, wires: [] } }), []);
});

test('the thickness is saved and named in the exports, and absent otherwise', () => {
  const d = load(),
    at = d.routes.wires.findIndex(w => w.net),
    set = setWireSpec(d, at, { awg: 24, amps: 1 });
  assert.ok(!exportWires(d, cat).split('\n')[0].includes('awg'));
  assert.ok(exportWires(set, cat).split('\n')[0].endsWith(',awg'));
  assert.match(cutSheet(set, 'x', cat), /AWG 24/);
  const back = parseProject(JSON.stringify(set), cat);
  assert.equal(back.nets.find(n => n.name === d.routes.wires[at].net).awg, 24);
});

test('a locked jumper survives routing and unlocking restores it', () => {
  const d = load(),
    locked = lockWire(d, 0, true);
  assert.equal(keepManual(locked.routes).wires.length, keepManual(d.routes).wires.length + 1);
  assert.equal(parseProject(JSON.stringify(locked), cat).routes.wires[0].locked, 'routed');
  assert.deepEqual(lockWire(locked, 0, false).routes.wires[0], d.routes.wires[0]);
});

test('an agent clearing the routes keeps a locked wire', () => {
  const doc = {
    ...newDoc(),
    routes: {
      traces: [],
      wires: [
        { a: [1, 1], b: [3, 1], manual: true, locked: 'hand' },
        { a: [1, 2], b: [3, 2] },
      ],
    },
  };
  const state = { cat, doc };
  applyOps(state, [{ op: 'clear_routes' }]);
  assert.equal(state.doc.routes.wires.length, 1);
});
