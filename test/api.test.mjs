// Every export the command line offers, and what the MCP server says to bad messages.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { FORMATS, exportProject, routeProject, searchParts, writeNew } from '../src/node/api.mjs';
import { answer, serve } from '../src/node/mcp.mjs';
import { generate } from '../src/core/recipes.mjs';
import { cat } from './helpers.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfwright-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const save = (name, doc) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, JSON.stringify(doc));
  return file;
};

test('every format makes a file from a routed board', () => {
  const bare = save('bare.json', generate('traffic light with an arduino', cat).doc);
  const file = path.join(dir, 'routed.json');
  fs.writeFileSync(file, routeProject(bare).text);
  for (const format of Object.keys(FORMATS)) {
    // the recipe is an Arduino board, so it has no Python program
    if (format === 'python') continue;
    // a drill sheet needs a case
    if (format === 'drill') continue;
    const { data, ending } = exportProject(file, format);
    assert.ok(data.length > 40, format);
    assert.ok(ending, format);
  }
});

test('exports that cannot be made say why', () => {
  const empty = save('empty.json', { board: { cols: 10, rows: 10 }, parts: [], nets: [], routes: {} });
  assert.throws(() => exportProject(empty, 'bom'), /no parts/);
  assert.throws(() => exportProject(empty, 'docx'), /Unknown format/);
  assert.throws(() => exportProject(empty, 'toString'), /Unknown format/);
});

test('a written file is not replaced unless asked', () => {
  const file = path.join(dir, 'once.txt');
  writeNew(file, 'a');
  assert.throws(() => writeNew(file, 'b'), /already there/);
  writeNew(file, 'b', true);
  assert.equal(fs.readFileSync(file, 'utf8'), 'b');
  writeNew(path.join(dir, 'new', 'folder'), 'a');
  assert.ok(fs.existsSync(path.join(dir, 'new', 'folder')));
  // a folder that cannot be made is not reported as a file already there
  assert.throws(() => writeNew(path.join(file, 'below'), 'a'), /EEXIST|ENOTDIR/);
});

test('search needs every word and stops at the limit', () => {
  assert.ok(searchParts('relay module').every(p => /relay/i.test(p.id + p.name + p.kind)));
  assert.equal(searchParts('', 3).length, 3);
  assert.deepEqual(searchParts('nothingcalledthis'), []);
});

test('the MCP server answers mistakes with errors and stays up', () => {
  assert.equal(answer(null).error.code, -32600);
  assert.equal(answer({ method: 'notifications/initialized' }), null);
  assert.deepEqual(answer({ id: 1, method: 'ping' }).result, {});
  assert.equal(answer({ id: 1, method: 'nope' }).error.code, -32601);
  assert.equal(answer({ id: 1, method: 'tools/call', params: { name: 'nope' } }).error.code, -32602);
  const missing = answer({ id: 1, method: 'tools/call', params: { name: 'check_project' } }).result;
  assert.ok(missing.isError);
  assert.match(missing.content[0].text, /Missing: project/);
  assert.equal(answer({ id: 1, method: 'initialize' }).result.serverInfo.name, 'perfwright');
});

test('the MCP server reads one message a line', async () => {
  const input = new PassThrough(),
    output = new PassThrough();
  let said = '';
  output.on('data', d => (said += d));
  serve(input, output);
  input.end('\nnot json\n{"id":2,"method":"ping"}\n');
  await new Promise(done => setTimeout(done, 50));
  const [bad, ping] = said.trim().split('\n').map(JSON.parse);
  assert.equal(bad.error.code, -32700);
  assert.equal(ping.id, 2);
});
