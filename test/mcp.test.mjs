import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { answer } from '../src/node/mcp.mjs';
import { OPS } from '../src/node/edit.mjs';
import { loadProject } from '../src/node/project.mjs';
import { readShare } from '../src/core/share.mjs';
import { catalog } from '../src/node/project.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfwright-mcp-'));
const at = name => path.join(dir, name);
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

async function call(name, args = {}) {
  const reply = await answer({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  assert.ok(reply.result, reply.error?.message);
  const [{ text }] = reply.result.content;
  if (reply.result.isError) throw new Error(text);
  return name === 'guide' ? text : JSON.parse(text);
}

const BLINK = {
  parts: [
    { ref: 'M1', id: 'arduino-nano', x: 2, y: 2 },
    { ref: 'R1', id: 'res-quarter', value: '330' },
    { ref: 'D1', id: 'led-5mm' },
  ],
  nets: { LED: ['M1.D13', 'R1.1'], A: ['R1.2', 'D1.A'], GND: ['D1.K', 'M1.GND'] },
};

test('the catalogue and the library can be read', async () => {
  assert.match(await call('guide'), /edit_project/);
  assert.ok((await call('search_parts', { query: 'relay module' })).length);
  const nano = await call('describe_part', { id: 'arduino-nano' });
  assert.equal(nano.programLanguage, 'arduino');
  assert.ok((await call('list_library')).circuits.length > 20);
});

test('a project from parts and nets is wired, runs and opens from its link', async () => {
  const made = await call('create_project', { out: at('blink.json'), ...BLINK, program: true, share: true });
  assert.equal(made.wired, 3);
  assert.deepEqual([made.open, made.short, made.errors], [[], [], []]);
  const shared = await readShare(made.link.slice(made.link.indexOf('#')), catalog());
  assert.equal(shared.doc.parts.length, 3);

  const run = await call('simulate_project', { project: at('blink.json'), seconds: 2 });
  assert.equal(run.nets.LED.period, 1);
  assert.ok(run.loads[0].peakMA > 5 && run.loads[0].peakMA < 12);

  const again = await call('import_project', { from: made.link, out: at('linked.json') });
  assert.equal(again.parts, 3);
});

test('descriptions and demos make working projects', async () => {
  const timer = await call('create_project', { out: at('timer.json'), description: '555 blinker 2 Hz' });
  assert.deepEqual([timer.open, timer.short, timer.errors], [[], [], []]);
  const { demos } = await call('list_library', { kind: 'demos' });
  const all = demos.flatMap(group => group.demos);
  for (const [i, { ask }] of all.entries()) {
    const made = await call('create_project', { out: at(`demo-${i}.json`), demo: ask });
    assert.ok(made.parts.length, ask);
  }
});

test('every operation runs and the result still loads', async () => {
  const project = at('ops.json'),
    used = new Set();
  await call('create_project', { out: project, ...BLINK });
  const edit = async (...ops) => {
    ops.forEach(op => used.add(op.op));
    const made = await call('edit_project', { project, ops });
    loadProject(project);
    return made;
  };
  await edit(
    { op: 'set_name', name: 'All operations' },
    { op: 'set_info', author: 'Tester', description: 'x' },
    { op: 'set_board', cols: 60, rows: 40, pitch: 2.54, border: 2, thickness: 1.6, maxH: 30 },
    { op: 'add_part', id: 'res-quarter', value: '1k', x: 40, y: 5, exact: true },
    { op: 'add_part', id: 'led-5mm', x: 40, y: 12, exact: true },
    { op: 'add_part', id: 'tact-6x6', x: 40, y: 20, exact: true },
    { op: 'add_parts_from_text', text: 'a buzzer' },
  );
  const ref = id =>
    loadProject(project)
      .doc.parts.filter(p => p.id === id)
      .at(-1).ref;
  const r = ref('res-quarter'),
    d = ref('led-5mm'),
    s = ref('tact-6x6');
  await edit(
    { op: 'connect', pins: [`${r}.2`, `${d}.A`] },
    { op: 'connect', net: 'GND', pins: [`${d}.K`] },
    { op: 'connect', net: 'IN', pins: [`${r}.1`, `${s}.1`] },
    { op: 'rename_net', from: 'IN', to: 'KEY' },
    { op: 'name_pin', pin: `${s}.3`, name: 'SPARE' },
    { op: 'disconnect', pin: `${s}.3` },
    { op: 'connect', net: 'TEMP', pins: [`${s}.3`, `${s}.4`] },
    { op: 'delete_net', name: 'TEMP' },
    { op: 'move_part', ref: r, x: 45, y: 5 },
    { op: 'set_value', ref: r, value: '2.2k' },
    { op: 'stand_up', ref: r },
    { op: 'stand_up', ref: r, up: false },
    { op: 'lock', refs: [r] },
    { op: 'lock', refs: [r], locked: false },
    { op: 'move_group', refs: [r, d], dx: 1, dy: 1 },
    { op: 'turn_group', refs: [r, d] },
    { op: 'lock_group', refs: [r, d] },
    { op: 'align', refs: [r, d, s], axis: 'x' },
    { op: 'spread', refs: [r, d, s], axis: 'y' },
    { op: 'route' },
  );
  await edit(
    { op: 'clear_routes' },
    { op: 'add_conductor', kind: 'wire', from: [55, 35], to: [50, 35] },
    { op: 'remove_conductor', kind: 'wire', index: 0 },
    { op: 'route' },
    { op: 'corner_mounts' },
    { op: 'toggle_mount', x: 30, y: 37 },
    { op: 'add_note', x: 1, y: 38, text: 'hello' },
    { op: 'edit_note', index: 0, text: 'there' },
    { op: 'ignore_finding', code: 'floating' },
    { op: 'restore_finding', key: 'floating' },
    { op: 'autofix' },
    { op: 'set_program', code: 'void setup(){}\nvoid loop(){}' },
    { op: 'generate_program' },
    {
      op: 'define_part',
      spec: {
        name: 'My module',
        rows: 1,
        count: 2,
        width: 10,
        length: 8,
        height: 5,
        pins: [{ name: 'A' }, { name: 'B' }],
      },
    },
    { op: 'set_pinout', id: 'led-5mm', order: [2, 1] },
    { op: 'set_measured', id: 'tact-6x6', size: { width: 6, length: 6, height: 9 } },
    { op: 'save_block', refs: [r, d], out: at('block.json'), overwrite: true },
    { op: 'insert_block', file: at('block.json') },
    { op: 'move_symbol', ref: r, x: 5, y: 5 },
    { op: 'turn_symbol', ref: r },
    { op: 'label_pin', pin: `${r}.1`, text: 'KEY' },
    { op: 'draw_wire', from: `${r}.2`, to: `${d}.1` },
    { op: 'erase_wire', index: 0 },
    { op: 'tidy_schematic' },
    { op: 'mark_built', steps: 2 },
    { op: 'set_readings', readings: { GND: 0 } },
  );
  await edit(
    { op: 'set_case', box: '1590BB' },
    { op: 'arrange_case' },
    { op: 'case_board', x: 0, y: 0 },
    { op: 'part_to_case', ref: s },
    { op: 'place_on_case', ref: s, face: 'lid', x: 10, y: 10 },
    { op: 'add_lead', ref: s, pin: '1' },
    { op: 'move_lead', ref: s, pin: '1', x: 2, y: 30 },
    { op: 'lead_length', ref: s, mm: 120 },
    { op: 'jumper_pad', id: `${s}.2`, x: 20, y: 35 },
    { op: 'drop_lead', ref: s, pin: '1' },
    { op: 'part_to_board', ref: s },
  );
  await edit({ op: 'place' }, { op: 'optimise' }, { op: 'trim_board' });
  await edit({ op: 'set_board', cols: 60, rows: 40 }, { op: 'shrink_board' });
  await edit({ op: 'fit_board' });
  await edit({ op: 'remove_part', ref: r }, { op: 'clear_nets', unnamed_only: true }, { op: 'clear_nets' });
  const strip = at('strip.json');
  await call('create_project', { out: strip, ...BLINK, board: { kind: 'strip', cols: 40, rows: 25 } });
  await call('edit_project', { project: strip, ops: [{ op: 'cut_strip', x: 35, y: 20 }] });
  used.add('cut_strip');
  assert.deepEqual(
    Object.keys(OPS).filter(op => !used.has(op)),
    [],
  );
});

test('a failing operation changes nothing', async () => {
  const project = at('atomic.json');
  await call('create_project', { out: project, ...BLINK });
  const before = fs.readFileSync(project, 'utf8');
  const ops = [
    { op: 'set_name', name: 'x' },
    { op: 'remove_part', ref: 'Q9' },
  ];
  await assert.rejects(call('edit_project', { project, ops }), /Operation 2.*Nothing was changed/s);
  assert.equal(fs.readFileSync(project, 'utf8'), before);
  await assert.rejects(call('create_project', { out: project }), /already there/);
});

test('a project can be read, diagnosed and exported in every format', async () => {
  const project = at('read.json');
  await call('create_project', { out: project, description: '555 blinker 2 Hz' });
  const { SECTION_NAMES } = await import('../src/node/inspect.mjs');
  const seen = await call('inspect_project', { project, include: SECTION_NAMES });
  assert.deepEqual(Object.keys(seen), SECTION_NAMES);
  assert.ok((await call('inspect_project', { project, explain: 'U1' })).explanation.length);
  assert.ok(await call('check_project', { project }));
  assert.equal((await call('diagnose_board', { project, readings: { OUT: 0 } })).healthy, false);
  assert.ok((await call('diagnose_board', { project, tolerance: true })).rows.length);
  assert.ok((await call('route_project', { project, out: at('routed.json') })).written);

  await call('edit_project', { project, ops: [{ op: 'set_case', box: '1590B' }] });
  const { FORMATS } = await import('../src/node/api.mjs');
  const formats = Object.keys(FORMATS).filter(f => f !== 'sketch' && f !== 'python');
  const out = await call('export_project', { project, formats, out: at('all') });
  assert.deepEqual(out.failed, {});
  assert.equal(out.written.length, formats.length);
  await call('export_project', { project, format: 'footprint', part: 'ne555', out: at('ne555.svg') });
  assert.ok((await call('share_link', { project })).link.includes('#share='));
});

test('a KiCad netlist and a Wokwi diagram come in', async () => {
  await call('create_project', { out: at('source.json'), ...BLINK });
  await call('export_project', { project: at('source.json'), format: 'netlist', out: at('source.net') });
  const diagram = {
    parts: [
      { type: 'wokwi-arduino-uno', id: 'uno' },
      { type: 'wokwi-led', id: 'led1' },
    ],
    connections: [
      ['uno:13', 'led1:A', 'green', []],
      ['uno:GND.1', 'led1:C', 'black', []],
    ],
  };
  fs.writeFileSync(at('diagram.json'), JSON.stringify(diagram));
  const netlist = `(export (version "E")
    (components (comp (ref "R1") (value "330") (libsource (lib "Device") (part "R")))
      (comp (ref "D1") (value "LED") (libsource (lib "Device") (part "LED"))))
    (nets (net (code "1") (name "A") (node (ref "R1") (pin "2")) (node (ref "D1") (pin "2")))
      (net (code "2") (name "GND") (node (ref "D1") (pin "1")) (node (ref "R1") (pin "1")))))`;
  fs.writeFileSync(at('k.net'), netlist);
  assert.equal((await call('import_project', { from: at('k.net'), out: at('kicad.json') })).wired, 2);
  const update = { from: at('k.net'), update: at('kicad.json'), out: at('updated.json') };
  assert.equal((await call('import_project', update)).parts, 2);
  await assert.rejects(call('import_project', { from: at('source.net'), out: at('no.json') }), /Not a KiCad netlist/);
  const wokwi = await call('import_project', { from: at('diagram.json'), out: at('wokwi.json') });
  assert.equal(wokwi.parts, 2);
});

test('a compiled file, the pin timeline, real serial output and the parts drawer', async () => {
  const project = at('talk.json');
  await call('create_project', { out: project, ...BLINK });
  const code =
    'void setup(){ Serial.begin(9600); Serial.println("hi"); pinMode(13,OUTPUT); }\n' +
    'void loop(){ digitalWrite(13,HIGH); delay(100); digitalWrite(13,LOW); delay(100); }';
  await call('edit_project', { project, ops: [{ op: 'set_program', code }] });
  const run = await call('simulate_project', { project, timeline: at('pins.vcd'), real_serial: 'hi\n' });
  assert.match(fs.readFileSync(at('pins.vcd'), 'utf8'), /\$var/);
  assert.ok(run.serialCompared);
  // ldi r16,32; out DDRB,r16; out PORTB,r16; rjmp .
  fs.writeFileSync(at('on.hex'), ':0800000000E204B905B9FFCFCD\n:00000001FF\n');
  const compiled = await call('simulate_project', { project, hex: at('on.hex'), seconds: 0.1 });
  assert.ok(compiled.nets.LED.max > 4);
  const { drawer } = await call('inspect_project', { project, stock: [{ id: 'led-5mm', value: '', count: 1 }] });
  assert.ok(drawer.some(line => line.missing === 0));
  await call('export_project', { project, format: 'shopping', out: at('buy.csv'), stock: [] });
});

test('the server speaks the rest of the protocol', async () => {
  const ask = (method, params) => answer({ jsonrpc: '2.0', id: 1, method, params });
  assert.ok(ask('initialize', {}).result.capabilities.resources);
  assert.equal(ask('tools/list').result.tools.length, 14);
  for (const { uri } of ask('resources/list').result.resources)
    assert.ok(ask('resources/read', { uri }).result.contents[0].text.length > 500);
  await assert.rejects(call('search_parts', { query: 'x', nope: 1 }), /Unknown argument/);
  await assert.rejects(call('edit_project', { project: 'a', ops: 'x' }), /must be of type array/);
});

test('a part on the case with no wires yet is not reported as off the board', async () => {
  const project = at('unwired.json');
  await call('create_project', { out: project, parts: [{ ref: 'S1', id: 'tact-6x6' }] });
  await call('edit_project', {
    project,
    ops: [
      { op: 'set_case', box: '125B' },
      { op: 'part_to_case', ref: 'S1' },
    ],
  });
  assert.deepEqual(
    (await call('check_project', { project })).findings?.filter(f => f.code === 'pin-off-board') ?? [],
    [],
  );
  assert.deepEqual((await call('inspect_project', { project, include: ['summary'] })).summary.errors, []);
});

test('parts added from text keep the size of an empty board', async () => {
  const project = at('sized.json');
  await call('create_project', { out: project, board: { cols: 30, rows: 20 } });
  await call('edit_project', { project, ops: [{ op: 'add_parts_from_text', text: '2 led' }] });
  const { board } = loadProject(project).doc;
  assert.deepEqual([board.cols, board.rows], [30, 20]);
});
