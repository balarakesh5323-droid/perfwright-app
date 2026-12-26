// What the command line and the MCP server can do with a project file: search parts, check, route and export.
// Reading and writing files happens only here; the core stays the same as in the page.
import fs from 'node:fs';
import { makeCatalog, withRoutes } from '../core/doc.mjs';
import { parseWithOwn } from '../core/parts.mjs';
import { useParts } from '../core/measured.mjs';
import { drc, erc, lvs } from '../core/checks.mjs';
import { notIgnored } from '../core/ignore.mjs';
import { route } from '../core/route.mjs';
import { exportBom, exportNetlist, exportReport, exportSpice, exportWires } from '../core/exports.mjs';
import { exportSketch } from '../core/sketch.mjs';
import { exportPython } from '../core/pystarter.mjs';
import { guide } from '../core/guide.mjs';
import { guidebook } from '../core/guidebook.mjs';
import { cutSheet } from '../core/cutlist.mjs';
import { schematic, printSheet } from '../core/schematic.mjs';
import { svg } from '../core/draw.mjs';
import { gerberFiles, kicadPcb } from '../core/pcb.mjs';
import { makeZip } from '../core/zip.mjs';
import { stepFile } from '../core/step.mjs';
import { buildScene } from '../core/scene.mjs';
import { glb } from '../core/gltf.mjs';

const catalog = () => makeCatalog(JSON.parse(fs.readFileSync(new URL('../catalog/catalog.json', import.meta.url))));

export function loadProject(file) {
  const text = fs.readFileSync(file, 'utf8'),
    cat = catalog(),
    { doc } = parseWithOwn(text, cat),
    name = JSON.parse(text).name;
  useParts(cat, doc);
  return { cat, doc, name: typeof name === 'string' && name.trim() ? name.trim() : 'board' };
}

// Refuses to replace a file unless it is asked to.
export function writeNew(file, data, force) {
  try {
    fs.writeFileSync(file, data, { flag: force ? 'w' : 'wx' });
  } catch (e) {
    if (e.code === 'EEXIST') throw new Error(`${file} is already there. Pick another name, or ask to overwrite it.`);
    throw e;
  }
}

export function searchParts(query = '', limit = 20) {
  const words = String(query).toLowerCase().split(/\s+/).filter(Boolean);
  return catalog()
    .parts.filter(p => {
      const text = `${p.id} ${p.name} ${p.cat} ${p.fp}`.toLowerCase();
      return words.every(w => text.includes(w));
    })
    .slice(0, limit)
    .map(p => ({ id: p.id, name: p.name, kind: p.cat, package: p.fp, pins: p.pins.map(q => `${q.n}:${q.name}`) }));
}

export function checkProject(file) {
  const { cat, doc } = loadProject(file),
    wiring = lvs(doc, cat),
    findings = notIgnored(doc, [...drc(doc, cat), ...erc(doc, cat)]).map(({ sev, code, msg }) => ({
      severity: sev,
      code,
      message: msg,
    }));
  return {
    board: `${doc.board.cols} x ${doc.board.rows}`,
    parts: doc.parts.length,
    nets: doc.nets.length,
    wired: wiring.matched,
    open: wiring.opens.length,
    short: wiring.shorts.length,
    ok: !findings.some(f => f.severity === 'error') && !wiring.opens.length && !wiring.shorts.length,
    findings,
  };
}

// Routes every net and returns the project text with the new routes in it. Everything else in the file is kept.
export function routeProject(file, { profile } = {}) {
  const { cat, doc } = loadProject(file),
    made = route(doc, cat, { profile }),
    routed = withRoutes(doc, made.routes),
    kept = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    text: JSON.stringify({ ...kept, routes: routed.routes }, null, 1),
    failed: made.failed,
    stats: made.stats,
  };
}

const must = result => {
  if (result.error) throw new Error(result.error);
  return result;
};
const complete = result => {
  if (result.failed.length)
    throw new Error(`No room to route ${result.failed.join(', ')}. Move parts apart and export again.`);
  return result;
};

export const FORMATS = {
  bom: ['csv', d => exportBom(d.doc, d.cat)],
  wires: ['csv', d => exportWires(d.doc, d.cat)],
  netlist: ['txt', d => exportNetlist(d.doc, d.cat)],
  spice: ['cir', d => exportSpice(d.doc, d.cat)],
  report: ['txt', d => exportReport(d.doc, d.cat)],
  step: ['step', d => stepFile(d.doc, d.cat, d.name)],
  glb: ['glb', d => glb(buildScene(d.doc, d.cat))],
  svg: ['svg', d => svg(d.doc, d.cat, {})],
  schematic: ['svg', d => schematic(d.doc, d.cat)],
  print: ['svg', d => printSheet(d.doc, d.cat)],
  cuts: ['svg', d => cutSheet(d.doc, d.name, d.cat)],
  guide: ['html', d => guidebook(d.doc, d.cat, guide(d.doc, d.cat).steps, d.name)],
  kicad: ['kicad_pcb', d => complete(kicadPcb(d.doc, d.cat)).text],
  gerber: ['zip', d => makeZip(complete(gerberFiles(d.doc, d.cat, 'board')).files)],
  sketch: ['ino', d => must(exportSketch(d.doc, d.cat, d.name)).text],
  python: ['py', d => must(exportPython(d.doc, d.cat, d.name)).text],
};

export function exportProject(file, format) {
  if (!Object.hasOwn(FORMATS, format))
    throw new Error(`Unknown format "${format}". Choose one of: ${Object.keys(FORMATS).join(', ')}.`);
  const project = loadProject(file),
    [ending, make] = FORMATS[format];
  if (!project.doc.parts.length) throw new Error('The project has no parts yet.');
  return { ending, data: make(project) };
}
