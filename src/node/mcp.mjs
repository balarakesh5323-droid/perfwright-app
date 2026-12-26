// A small MCP server over stdio, so an agent can check, route and export a project: one JSON-RPC message a line.
import fs from 'node:fs';
import readline from 'node:readline';
import { FORMATS, checkProject, exportProject, routeProject, searchParts, writeNew } from './api.mjs';

const VERSION = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url))).version;
const PROTOCOL = '2025-06-18';

const text = description => ({ type: 'string', description });
const project = text('Path of a Perfwright project file (.json)');
const overwrite = { type: 'boolean', description: 'Replace the output file if it is already there' };
const tool = (name, description, properties, required, run) => ({
  name,
  description,
  inputSchema: { type: 'object', properties, required },
  run,
});

const TOOLS = [
  tool(
    'search_parts',
    'Search the parts catalogue. Returns ids, packages and pin names.',
    { query: text('Words to look for, such as "esp32" or "relay module"') },
    ['query'],
    a => searchParts(a.query),
  ),
  tool(
    'check_project',
    'Check a project: board rules, electrical rules and whether the routes match the nets.',
    { project },
    ['project'],
    a => checkProject(a.project),
  ),
  tool(
    'route_project',
    'Route every net of a project and write the routed project to a new file.',
    { project, out: text('Where to write the routed project'), profile: text('Router profile'), overwrite },
    ['project', 'out'],
    a => {
      const made = routeProject(a.project, { profile: a.profile });
      writeNew(a.out, made.text, a.overwrite === true);
      return { written: a.out, notRouted: made.failed, ...made.stats };
    },
  ),
  tool(
    'export_project',
    `Write one file from a project. Formats: ${Object.keys(FORMATS).join(', ')}.`,
    { project, format: { type: 'string', enum: Object.keys(FORMATS) }, out: text('Where to write it'), overwrite },
    ['project', 'format', 'out'],
    a => {
      writeNew(a.out, exportProject(a.project, a.format).data, a.overwrite === true);
      return { written: a.out };
    },
  ),
];

// The answer to one message, or null when it needs none.
export function answer(message) {
  const { id, method, params } = message || {};
  const reply = result => ({ jsonrpc: '2.0', id, result });
  const fail = (code, msg) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message: msg } });
  if (typeof method !== 'string') return fail(-32600, 'Not a request');
  if (id === undefined) return null; // a notification
  if (method === 'initialize')
    return reply({
      protocolVersion: params?.protocolVersion || PROTOCOL,
      capabilities: { tools: {} },
      serverInfo: { name: 'perfwright', version: VERSION },
    });
  if (method === 'ping') return reply({});
  if (method === 'tools/list') return reply({ tools: TOOLS.map(({ run, ...shown }) => shown) });
  if (method === 'tools/call') {
    const found = TOOLS.find(t => t.name === params?.name);
    if (!found) return fail(-32602, `Unknown tool ${params?.name}`);
    const args = params.arguments || {};
    try {
      const missing = found.inputSchema.required.filter(k => typeof args[k] !== 'string');
      if (missing.length) throw new Error(`Missing: ${missing.join(', ')}`);
      return reply({ content: [{ type: 'text', text: JSON.stringify(found.run(args), null, 1) }] });
    } catch (e) {
      return reply({ content: [{ type: 'text', text: e.message }], isError: true });
    }
  }
  return fail(-32601, `Unknown method ${method}`);
}

export function serve(input = process.stdin, output = process.stdout) {
  const send = message => message && output.write(JSON.stringify(message) + '\n');
  readline.createInterface({ input }).on('line', line => {
    if (!line.trim()) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Not JSON' } });
    }
    send(answer(message));
  });
}
