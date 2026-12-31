// The extra files of a board's program: #include and import find them, errors say which file.
import assert from 'node:assert/strict';
import test from 'node:test';
import { compile, Python, readPython } from '../src/core/mcu.mjs';
import { boardOf } from '../src/core/boards.mjs';
import { addPart, newDoc } from '../src/core/doc.mjs';
import { importWokwi } from '../src/core/wokwi.mjs';
import { applyOps } from '../src/node/edit.mjs';
import { cat } from './helpers.mjs';
import { MOST_FILES, caseTwin, lineBase, lineText, pickFiles, validName } from '../src/core/sources.mjs';
import { simulate } from '../src/node/simulate.mjs';
import { packShare, readShare } from '../src/core/share.mjs';

const MAIN = '#include "blink.h"\nvoid setup() { start(); }\nvoid loop() { flash(); }\n';
const FILES = {
  'blink.h': '#ifndef BLINK_H\n#define BLINK_H\n#define LED 13\nvoid start();\nvoid flash();\n#endif\n',
  'blink.cpp':
    '#include "blink.h"\nvoid start() { pinMode(LED, OUTPUT); }\nvoid flash() { digitalWrite(LED, HIGH); }\n',
};

test('a sketch is built from its files', () => {
  assert.doesNotThrow(() => compile(MAIN, FILES));
});

test('a mistake in a file names the file and its line', () => {
  const files = { ...FILES, 'blink.cpp': 'void start() {\n  nothing();\n}\nvoid flash() {}\n' };
  assert.throws(
    () => compile(MAIN, files),
    e => lineText(e.line, files) === 'line 2 of blink.cpp',
  );
});

test('a Python file is checked before the program starts', () => {
  const files = { 'helper.py': 'def a(:\n  pass\n' };
  assert.throws(
    () => readPython('import helper\n', 'micropython', files),
    e => e.line === lineBase(files, 'helper.py') + 1,
  );
});

test('names that would hide the main program or leave the folder are refused', () => {
  assert.ok(validName('motor_2.h', 'arduino') && validName('motor.py', 'python'));
  for (const bad of ['sketch.ino', '../a.h', 'a.py']) assert.ok(!validName(bad, 'arduino'), bad);
  assert.ok(!validName('main.py', 'python') && !validName('MAIN.py', 'python'));
  assert.equal(caseTwin({ 'a.h': '' }, 'A.h'), 'a.h');
  assert.equal(caseTwin({ 'a.h': '' }, 'a.h'), undefined);
});

// runs a program without a circuit and returns what it printed
function printed(source, files, board = 'rpi-pico') {
  const bytes = [],
    about = boardOf(board),
    vm = new Python(
      readPython(source, about.language, files),
      { step() {}, pin() {}, volts: () => new Float64Array(9) },
      { gnd: 0, pins: [], board: about, now: () => 0 },
      b => bytes.push(b),
    );
  try {
    vm.run(1);
  } catch (e) {
    if (!e.line) throw e;
  }
  return new TextDecoder().decode(Uint8Array.from(bytes));
}

test('import runs a file of the program, once', () => {
  const files = { 'helper.py': "print('in helper')\ndef twice(n):\n    return 2 * n\n" };
  assert.match(
    printed('import helper\nfrom helper import twice\nprint(twice(21))\n', files),
    /^in helper\r?\n42\r?\n$/,
  );
});

test('a traceback names the file the error is in', () => {
  const files = { 'helper.py': 'def boom():\n    return 1 / 0\n' };
  assert.match(printed('import helper\nhelper.boom()\n', files), /File "helper\.py", line 2, in boom/);
});

test('set_program writes and removes one file', () => {
  const state = { cat, doc: addPart(newDoc(60, 30), cat, 'rpi-pico', 2, 2) },
    set = (file, code) => applyOps(state, [{ op: 'set_program', file, code }], { reroute: false });
  set('motor.py', 'x = 1\n');
  assert.equal(Object.values(state.doc.files)[0]['motor.py'], 'x = 1\n');
  set('motor.py', '');
  assert.equal(state.doc.files, undefined);
  assert.throws(() => set('../a.py', 'x'), /file name/);
});

test('a Wokwi project brings its other files', () => {
  const diagram = JSON.stringify({ parts: [{ type: 'wokwi-arduino-nano', id: 'uno' }], connections: [] }),
    made = importWokwi(diagram, cat, '#include "a.h"\nvoid setup() {}\nvoid loop() {}\n', [['x/a.h', 'int a;\n']]);
  assert.deepEqual(Object.values(made.doc.files)[0], { 'a.h': 'int a;\n' });
});

test('a mistake in the preprocessor names its own line', () => {
  const main = 'void setup() {}\nvoid loop() {}\n';
  assert.throws(
    () => compile('#include "a.h"\n' + main, { 'a.h': '#ifndef A\n#define A\n' }),
    e => e.line === 1000001,
  );
  assert.throws(() => compile('#include "nothere.h"\n' + main), /no file or library named nothere\.h/);
});

async function ran(main, files, board = 'rpi-pico') {
  const state = { cat, doc: addPart(newDoc(60, 30), cat, board, 2, 2) };
  applyOps(state, [
    { op: 'set_program', code: main },
    ...Object.entries(files).map(([file, code]) => ({ op: 'set_program', file, code })),
  ]);
  return (await simulate(state, { seconds: 0.3 })).serial.M1;
}

test('a mistake while a module runs or loads names that module and its line', async () => {
  await assert.rejects(
    ran('import motor\nmotor.go()\n', { 'motor.py': 'def go():\n    return 1 / 0\n' }),
    /line 2 of motor\.py: ZeroDivisionError/,
  );
  await assert.rejects(
    ran('import motor\n', { 'motor.py': '\n\nraise ValueError("no")\n' }),
    /line 3 of motor\.py: ValueError/,
  );
});

test('modules may import each other, and a file of your own goes before a library', async () => {
  assert.equal(await ran('import a\nprint("done")\n', { 'a.py': 'import b\n', 'b.py': 'import a\n' }), 'done\n');
  assert.equal(await ran('import dht\nprint(dht.X)\n', { 'dht.py': 'X = "mine"\n' }), 'mine\n');
});

test('a share link carries the files of both boards', async () => {
  const doc = addPart(addPart(newDoc(60, 60), cat, 'arduino-nano', 2, 2), cat, 'rpi-pico', 30, 2),
    state = { cat, doc };
  applyOps(state, [
    { op: 'set_program', board: 'M1', file: 'n.h', code: '#define N 11 // "ü" <b>\n' },
    { op: 'set_program', board: 'M2', file: 'n.py', code: 'N = 22\n' },
  ]);
  const back = await readShare(await packShare(JSON.stringify(state.doc)), cat);
  assert.deepEqual(back.doc.files, state.doc.files);
});

test('a module that failed to import is run again by the next import', async () => {
  const main =
    'for i in range(2):\n    try:\n        import bad\n        print("loaded")\n    except ValueError:\n        print("failed")\n';
  assert.equal(await ran(main, { 'bad.py': 'raise ValueError("no")\n' }), 'failed\nfailed\n');
});

test('of two names that differ only in capitals one file is taken, and no more than a board holds', () => {
  const any = () => true;
  assert.deepEqual(
    pickFiles(
      [
        ['a.h', '1'],
        ['A.h', '2'],
        ['a.h', '3'],
      ],
      any,
    ),
    {
      files: { 'a.h': '1' },
      left: ['A.h', 'a.h'],
    },
  );
  const many = Array.from({ length: MOST_FILES + 1 }, (_, i) => [`f${i}.h`, '']);
  assert.equal(pickFiles(many, any).left.length, 1);
});

test('a file or a function called constructor or toString is the program’s own', async () => {
  assert.equal(await ran('import constructor\nprint(constructor.X)\n', { 'constructor.py': 'X = 5\n' }), '5\n');
  assert.doesNotThrow(() => compile('int toString() { return 7; }\nvoid setup() { toString(); }\nvoid loop() {}\n'));
});
