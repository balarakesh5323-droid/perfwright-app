// Random but repeatable work on a project: whatever is done to a board, it must still save, open and export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applyOps } from '../src/node/edit.mjs';
import { parseProject } from '../src/core/project.mjs';
import { newDoc, nameTaken, pinHoles } from '../src/core/doc.mjs';
import { mulberry32 } from '../src/core/util.mjs';
import { cutList } from '../src/core/cutlist.mjs';
import { guide } from '../src/core/guide.mjs';
import { kicadPcb, gerberFiles } from '../src/core/pcb.mjs';
import { schematic } from '../src/core/schematic.mjs';
import { svg } from '../src/core/draw.mjs';
import { importKicad } from '../src/core/kicad.mjs';
import { readSchematic } from '../src/core/kicadsch.mjs';
import { importWokwi } from '../src/core/wokwi.mjs';
import { makeBackup, readBackup } from '../src/core/backup.mjs';
import * as sheets from './schematics.mjs';
import { cat, read } from './helpers.mjs';

const open = doc => parseProject(JSON.stringify(doc), cat);

function exportsAll(doc, where) {
  for (const [what, make] of [
    ['top', () => svg(doc, cat, { view: 'top' })],
    ['solder side', () => svg(doc, cat, { view: 'bottom' })],
    ['schematic', () => schematic(doc, cat)],
    ['build guide', () => guide(doc, cat)],
    ['cut list', () => cutList(doc, cat)],
    ['KiCad board', () => kicadPcb(doc, cat)],
    ['Gerber', () => gerberFiles(doc, cat, 'x')],
  ]) {
    let made;
    try {
      made = JSON.stringify(make());
    } catch (e) {
      // the one board no PCB can be made from says which part to move
      assert.match(e.message, /is past the board edge\. Move the part inside/, `${what}, ${where}`);
      continue;
    }
    assert.doesNotMatch(made, /NaN|\[object |="undefined|>undefined</, `${what}, ${where}`);
  }
}

// what must hold for any board, however it came about
function sound(doc, where) {
  const refs = doc.parts.map(p => p.ref);
  assert.equal(new Set(refs).size, refs.length, `references are one part each, ${where}`);
  for (const p of doc.parts) if (p.name) assert.ok(!nameTaken(doc, p.ref, p.name), `name ${p.name}, ${where}`);
  const again = open(doc);
  assert.equal(again.parts.length, doc.parts.length, `parts survive saving, ${where}`);
  assert.equal(again.routes.wires.length, doc.routes.wires.length, `jumpers survive saving, ${where}`);
  assert.equal(again.routes.traces.length, doc.routes.traces.length, `traces survive saving, ${where}`);
  assert.deepEqual(open(again), again, `opening twice changes nothing, ${where}`);
}

test('every example opens, stays itself and exports', () => {
  const files = fs.readdirSync(new URL('../examples/', import.meta.url)).filter(f => f.endsWith('.json'));
  assert.ok(files.length > 5);
  for (const f of files) {
    const doc = parseProject(read('examples/' + f).toString(), cat);
    sound(doc, f);
    exportsAll(doc, f);
  }
});

const IDS = ['res-quarter', 'led-5mm', 'ne555', 'arduino-nano', 'cap-elec-16', 'tact-6x6', 'hdr-1x2', 'pot-9mm'];
const NAMES = ['Sender', 'R1', 'M2', 'left', 'LEFT', 'x'.repeat(30), '<b>"&', undefined];

function randomOp(doc, rnd) {
  const int = n => Math.floor(rnd() * n),
    pick = list => list[int(list.length)],
    { cols, rows } = doc.board,
    ref = () => pick(doc.parts)?.ref,
    hole = () => [int(cols), int(rows)],
    pin = () => `${ref()}.${1 + int(4)}`;
  return pick([
    () => ({ op: 'add_part', id: pick(IDS) }),
    () => ({ op: 'add_part', id: pick(IDS) }),
    () => ({ op: 'remove_part', ref: ref() }),
    () => ({ op: 'move_part', ref: ref(), x: int(cols), y: int(rows), rot: int(4) }),
    () => ({ op: 'connect', pins: [pin(), pin()] }),
    () => ({ op: 'connect', pins: [pin(), pin()] }),
    () => ({ op: 'disconnect', pin: pin() }),
    () => ({ op: 'route' }),
    () => ({ op: 'add_conductor', kind: pick(['wire', 'trace']), from: hole(), to: hole() }),
    () => ({
      op: 'remove_conductor',
      kind: pick(['wire', 'trace']),
      index: int(Math.max(1, doc.routes.wires.length)),
    }),
    () => ({ op: 'turn_group', refs: [ref(), ref()] }),
    () => ({ op: 'lock', refs: [ref()], locked: rnd() < 0.5 }),
    () => ({ op: 'toggle_mount', x: int(cols), y: int(rows) }),
    () => ({ op: 'add_note', x: int(cols), y: int(rows), text: 'note' }),
    () => ({ op: 'trim_board' }),
    () => ({ op: 'autofix' }),
    () => ({ op: 'clear_routes' }),
    () => (doc.board.strip ? { op: 'cut_strip', x: int(cols), y: int(rows) } : { op: 'route' }),
    () => (rnd() < 0.1 ? { op: 'set_board', kind: pick(['perf', 'strip', 'bread']) } : { op: 'route' }),
    () => ({ op: 'move_group', refs: [ref(), ref()], dx: int(5) - 2, dy: int(5) - 2 }),
    () => ({ op: 'align', refs: [ref(), ref()], axis: pick(['x', 'y']) }),
  ])();
}

for (const [seed, kind] of [1, 2, 3, 4, 5, 6].flatMap(n => ['perf', 'strip', 'bread'].map(k => [n, k])))
  test(`a few hundred random edits leave a sound project (${kind}, seed ${seed})`, () => {
    const rnd = mulberry32(seed),
      state = { cat, doc: newDoc(30, 24) };
    if (kind !== 'perf') applyOps(state, [{ op: 'set_board', kind }]);
    let done = 0;
    for (let i = 0; i < 300; i++) {
      const op = randomOp(state.doc, rnd);
      try {
        applyOps(state, [op]);
        done++;
      } catch (e) {
        // an edit that cannot be made says so; anything else is a fault in the code
        assert.match(e.message, /Nothing was changed/);
        assert.doesNotMatch(
          e.message,
          /Cannot read|is not a function|is not iterable|is not defined/,
          JSON.stringify(op),
        );
      }
      const part = state.doc.parts[Math.floor(rnd() * state.doc.parts.length)],
        name = NAMES[Math.floor(rnd() * NAMES.length)];
      // a name given the way the panel gives it
      if (part && rnd() < 0.1 && name && !nameTaken(state.doc, part.ref, name)) part.name = name;
      if (i % 25 === 24) {
        state.doc = open(state.doc);
        sound(state.doc, `${kind} seed ${seed}, edit ${i}`);
        exportsAll(state.doc, `${kind} seed ${seed}, edit ${i}`);
      }
    }
    assert.ok(done > 30, `only ${done} edits went through`);
  });

test('a damaged project file is refused or opens into something that draws', () => {
  const rnd = mulberry32(7),
    good = JSON.parse(read('examples/555-blinker.json').toString()),
    junk = [null, -1, 1e9, 0.5, '', 'x', '<img src=x>', [], {}, true];
  // every place in the file, as a way to get there
  const places = (o, at = []) =>
    o && typeof o === 'object' ? Object.keys(o).flatMap(k => [[...at, k], ...places(o[k], [...at, k])]) : [];
  const all = places(good);
  for (let i = 0; i < 600; i++) {
    const bad = structuredClone(good),
      path = all[Math.floor(rnd() * all.length)],
      parent = path.slice(0, -1).reduce((o, k) => o?.[k], bad);
    if (rnd() < 0.2) delete parent[path.at(-1)];
    else parent[path.at(-1)] = junk[Math.floor(rnd() * junk.length)];
    let doc;
    try {
      doc = parseProject(JSON.stringify(bad), cat);
    } catch (e) {
      assert.doesNotMatch(e.message, /Cannot read|is not a function|is not iterable|is not defined/, path.join('.'));
      continue;
    }
    const drawn = svg(doc, cat, { view: 'top' });
    assert.ok(!drawn.includes('<img'), path.join('.'));
    assert.doesNotMatch(drawn, /NaN/, path.join('.'));
  }
});

test('a turned group that must move goes where its pins stay on the board', () => {
  const state = { cat, doc: newDoc(20, 12) };
  applyOps(state, [
    { op: 'add_part', id: 'res-quarter', x: 0, y: 8 },
    { op: 'add_part', id: 'res-quarter', x: 0, y: 9 },
  ]);
  applyOps(state, [{ op: 'turn_group', refs: ['R1'] }]);
  for (const h of pinHoles(state.doc.parts[0], cat))
    assert.ok(h.x >= 0 && h.y >= 0 && h.x < 20 && h.y < 12, `pin at ${h.x},${h.y}`);
});

test('operations given nonsense refuse it or leave a sound project', () => {
  const rnd = mulberry32(9),
    pick = list => list[Math.floor(rnd() * list.length)],
    junk = [
      undefined,
      null,
      -5,
      0,
      1.5,
      1e9,
      NaN,
      '',
      'x',
      'R1',
      'R1.1',
      '<b>',
      [],
      [0],
      [1, 2],
      ['R1', 'R1'],
      {},
      true,
    ],
    keys = ['ref', 'refs', 'id', 'x', 'y', 'rot', 'pin', 'pins', 'net', 'name', 'from', 'to', 'via', 'kind', 'index'],
    more = ['text', 'value', 'dx', 'dy', 'turns', 'axis', 'cols', 'rows', 'strip', 'bread', 'effort', 'board', 'code'];
  let ops = [];
  try {
    applyOps({ cat, doc: newDoc() }, [{ op: '?' }]);
  } catch (e) {
    ops = e.message.match(/Choose one of: (.*)\. Nothing/)[1].split(', ');
  }
  assert.ok(ops.length > 40);
  const start = parseProject(read('examples/555-blinker.json').toString(), cat),
    bad = new Map();
  for (const name of ops.filter(n => n !== 'optimise'))
    for (let i = 0; i < 60; i++) {
      const op = { op: name };
      for (const key of [...keys, ...more]) if (rnd() < 0.35) op[key] = pick(junk);
      const state = { cat, doc: structuredClone(start), name: 'x' };
      try {
        const fault = tryOp(state, op);
        if (fault && !bad.has(name + fault)) bad.set(name + fault, `${JSON.stringify(op)}: ${fault}`);
      } catch (e) {
        if (!bad.has(name + e.message)) bad.set(name + e.message, `${JSON.stringify(op)}: ${e.message}`);
      }
    }
  assert.deepEqual([...bad.values()], []);
});

// what went wrong after one operation, or nothing
function tryOp(state, op) {
  try {
    applyOps(state, [op]);
  } catch (e) {
    const crash = /Cannot (read|set)|is not a function|is not iterable|is not defined|Invalid array length|call stack/;
    return crash.test(e.message) ? e.message : '';
  }
  const again = open(state.doc);
  assert.deepEqual(open(again), again);
  if (again.parts.length !== state.doc.parts.length) return 'a part is lost on opening';
  if (/NaN|<b>/.test(svg(again, cat, { view: 'top' }))) return 'the drawing is broken';
  if (/"(x|y|rot|cols|rows)":(null|"|\[|\{)/.test(JSON.stringify(state.doc))) return 'a place is not a number';
  return '';
}

const NETLIST = `(export (version "E")
  (components
    (comp (ref "R1") (value "1k") (libsource (lib "Device") (part "R")))
    (comp (ref "D1") (value "red") (libsource (lib "Device") (part "LED")))
    (comp (ref "J1") (value "IN") (libsource (lib "Connector") (part "Conn_01x02"))))
  (nets
    (net (code "1") (name "VCC") (node (ref "J1") (pin "1")) (node (ref "R1") (pin "1")))
    (net (code "2") (name "A") (node (ref "R1") (pin "2")) (node (ref "D1") (pin "2")))
    (net (code "3") (name "GND") (node (ref "D1") (pin "1")) (node (ref "J1") (pin "2")))))`;

// a file or a link from anywhere is read or refused in plain words, never with a fault from inside the code
test('damaged import files are refused or give a project that opens', async () => {
  const rnd = mulberry32(13),
    int = n => Math.floor(rnd() * n),
    wokwi = JSON.stringify({
      parts: [
        { type: 'wokwi-arduino-nano', id: 'uno' },
        { type: 'wokwi-led', id: 'led1', attrs: { color: 'red' } },
        { type: 'wokwi-resistor', id: 'r1', attrs: { value: '220' } },
      ],
      connections: [
        ['uno:2', 'r1:1', 'green', []],
        ['r1:2', 'led1:A', 'green', []],
        ['led1:C', 'uno:GND.1', 'black', []],
      ],
    }),
    junk = ['', ' ', '(', ')', '"', '{', '}', '[', ']', ':', ',', '-1', '1e99', 'null', '<b>', '\u0000', 'U1', '.'],
    held = { store: { items: {}, open: null }, blocks: [], stock: {}, measured: {}, pins: {} },
    crash = /Cannot (read|set)|is not a function|is not iterable|is not defined|Invalid array length|call stack/,
    bad = new Map();
  for (const [what, good, take] of [
    ['netlist', NETLIST, t => importKicad(t, cat)],
    ['schematic', sheets.named(), t => importKicad(readSchematic(t), cat)],
    ['wokwi', wokwi, t => importWokwi(t, cat)],
    ['backup', makeBackup(held, cat), t => readBackup(t, held, cat)],
  ]) {
    assert.doesNotThrow(() => take(good), what);
    for (let i = 0; i < 500; i++) {
      const at = int(good.length),
        cut = rnd() < 0.05 ? good.length : int(12),
        text = good.slice(0, at) + (rnd() < 0.7 ? junk[int(junk.length)] : '') + good.slice(at + cut);
      try {
        const made = take(text);
        if (made?.doc) open(made.doc);
      } catch (e) {
        if (crash.test(e.message) && !bad.has(what + e.message))
          bad.set(what + e.message, `${what}: ${e.message} near ${JSON.stringify(text.slice(at - 30, at + 30))}`);
      }
    }
  }
  assert.deepEqual([...bad.values()], []);
});
