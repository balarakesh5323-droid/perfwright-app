import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { exportProject, routeProject } from '../src/node/api.mjs';
import { answer } from '../src/node/mcp.mjs';

const at = file => fileURLToPath(new URL('../' + file, import.meta.url));
const bin = at('bin/perfwright.mjs'),
  blinker = at('examples/555-blinker.json');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfwright-'));
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { cwd: dir, encoding: 'utf8' });
const call = (name, args) =>
  answer({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }).result;

test('check, route and export from the command line', () => {
  assert.equal(run('check', blinker).status, 0);
  const out = path.join(dir, 'routed.json');
  execFileSync(process.execPath, [bin, 'route', blinker, '-o', out]);
  const routed = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(routed.name, '555 blinker'); // the rest of the file is kept
  assert.equal(run('check', out).status, 0);
  assert.equal(run('export', out, 'gerber', '-o', 'g.zip').status, 0);
  assert.equal(fs.readFileSync(path.join(dir, 'g.zip')).subarray(0, 2).toString(), 'PK');
  // a file that is there is not replaced without --force
  assert.equal(run('export', out, 'bom', '-o', 'routed.json').status, 2);
  assert.equal(run('export', out, 'nonsense').status, 2);
  assert.equal(run('check', 'missing.json').status, 2);
});

test('the STEP model has a solid for the board, each body and each joint', () => {
  const text = exportProject(blinker, 'step').data,
    project = JSON.parse(fs.readFileSync(blinker, 'utf8')),
    solids = text.match(/MANIFOLD_SOLID_BREP\('[^']*'/g);
  assert.ok(text.startsWith('ISO-10303-21;') && text.endsWith('END-ISO-10303-21;\n'));
  assert.ok(solids.some(s => s.includes("'Board'")));
  for (const part of project.parts)
    assert.ok(
      solids.some(s => s.includes(`'${part.ref} `)),
      part.ref,
    );
  // every reference points at a line that exists
  const count = text.match(/^#\d+=/gm).length;
  for (const [, n] of text.matchAll(/#(\d+)/g)) assert.ok(+n >= 1 && +n <= count);
  assert.equal(routeProject(blinker).failed.length, 0);
});

const TOOL_NAMES = [
  'guide',
  'search_parts',
  'describe_part',
  'list_library',
  'create_project',
  'edit_project',
  'import_project',
  'inspect_project',
  'check_project',
  'route_project',
  'simulate_project',
  'diagnose_board',
  'export_project',
  'share_link',
];

test('an agent can call the same things over MCP', () => {
  const names = answer({ jsonrpc: '2.0', id: 1, method: 'tools/list' }).result.tools.map(t => t.name);
  assert.deepEqual(names, TOOL_NAMES);
  assert.equal(answer({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  assert.ok(JSON.parse(call('check_project', { project: blinker }).content[0].text).ok);
  const out = path.join(dir, 'mcp.step');
  assert.ok(!call('export_project', { project: blinker, format: 'step', out }).isError);
  assert.ok(call('export_project', { project: blinker, format: 'step', out }).isError); // already there
  assert.ok(call('check_project', {}).isError);
  assert.equal(answer({ jsonrpc: '2.0', id: 2, method: 'nope' }).error.code, -32601);
});
