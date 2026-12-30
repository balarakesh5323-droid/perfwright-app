// What an agent can read: the catalogue, the built-in circuits and everything the page can tell about a project.
import { netMap, pinHoles, partDef } from '../core/doc.mjs';
import { drc, erc, lvs } from '../core/checks.mjs';
import { notIgnored, findingKey } from '../core/ignore.mjs';
import { causeOf } from '../core/cause.mjs';
import { score, powerBudget, mcuPinCheck } from '../core/review.mjs';
import { explain } from '../core/explain.mjs';
import { guide } from '../core/guide.mjs';
import { partList } from '../core/bom.mjs';
import { compareStock, readStock } from '../core/stock.mjs';
import { cutList } from '../core/cutlist.mjs';
import { progress } from '../core/flow.mjs';
import { compareRouters } from '../core/route.mjs';
import { checkEnclosure, boxOf, BOXES, FACES } from '../core/enclosure.mjs';
import { sheetLayout } from '../core/sheet.mjs';
import { layoutStats } from '../core/optimise.mjs';
import { findFault, makeRunner } from '../core/bench.mjs';
import { tolerances } from '../core/tolerance.mjs';
import { changeNote } from '../core/changes.mjs';
import { RECIPES } from '../core/recipes.mjs';
import { PART_WORDS } from '../core/intent.mjs';
import { BOARD_WORDS } from '../core/smart.mjs';
import { DEMO_GROUPS } from '../core/demos.mjs';
import { boardOf, filesOf, programOf } from '../core/boards.mjs';
import { hookupOf } from '../core/hookup.mjs';
import { isSimulated } from '../core/sim.mjs';
import { catalog } from './project.mjs';
import { engine } from './simulate.mjs';

export function describePart(id) {
  const cat = catalog(),
    def = cat.get(id);
  if (!def) throw new Error(`Unknown part "${id}". Find ids with search_parts.`);
  const { g } = def,
    xs = g.pins.map(p => p[0]),
    ys = g.pins.map(p => p[1]),
    board = boardOf(id);
  return {
    id,
    name: def.name,
    category: def.cat,
    package: def.fp,
    value: def.value,
    pins: def.pins.map((p, i) => ({ n: p.n, name: p.name, role: p.role, hole: g.pins[i] })),
    holesUsed: [Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1],
    simulated: isSimulated(cat, id),
    ...(board ? { programLanguage: board.language } : {}),
    ...(Object.keys(hookupOf(id)).length ? { hookup: hookupOf(id) } : {}),
  };
}

export function listLibrary(kind) {
  const all = {
    demos: DEMO_GROUPS.map(([group, list]) => ({
      group,
      demos: list.map(([ask, title]) => ({ ask, title })),
    })),
    circuits: RECIPES.map(r => r.say),
    partWords: PART_WORDS.map(([say, id]) => `${say} = ${id}`),
    boardWords: BOARD_WORDS.map(([, id]) => id),
    categories: [...new Set(catalog().parts.map(p => p.cat))],
    boxes: BOXES.map(b => ({ id: b.id, maker: b.maker, outside: b.out, inside: b.in })),
    faces: FACES,
  };
  if (!kind) return all;
  if (!Object.hasOwn(all, kind)) throw new Error(`"kind" is one of ${Object.keys(all).join(', ')}`);
  return { [kind]: all[kind] };
}

export function findings({ cat, doc }) {
  return notIgnored(doc, [...drc(doc, cat), ...erc(doc, cat)]).map(f => {
    const cause = causeOf(doc, cat, f);
    return {
      severity: f.sev,
      code: f.code,
      message: f.msg,
      refs: cause?.refs ?? f.refs,
      ...(cause?.pins?.length ? { pins: cause.pins.map(p => p.id ?? p) } : {}),
    };
  });
}

export function summary(state) {
  const { cat, doc, name } = state,
    wiring = lvs(doc, cat),
    found = findings(state);
  return {
    name,
    board: `${doc.board.cols} x ${doc.board.rows} ${doc.board.bread ? 'breadboard' : doc.board.strip ? 'stripboard' : 'perfboard'}`,
    parts: doc.parts.length,
    nets: doc.nets.length,
    wired: wiring.matched,
    open: wiring.opens.map(o => o.net ?? o),
    short: wiring.shorts.map(s => s.nets ?? s),
    errors: found.filter(f => f.severity === 'error').map(f => f.message),
    warnings: found.filter(f => f.severity === 'warning').map(f => f.message),
  };
}

// the board as text, one character a hole, seen from the component side
function map({ cat, doc }) {
  const { cols, rows } = doc.board,
    grid = Array.from({ length: rows }, () => Array(cols).fill('.')),
    letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
    legend = {};
  const put = (x, y, c) => {
    if (grid[y]?.[x] !== undefined) grid[y][x] = c;
  };
  for (const t of doc.routes.traces) for (const [x, y] of t.cells) put(x, y, '+');
  for (const w of doc.routes.wires) for (const [x, y] of [w.a, w.b]) put(x, y, '*');
  for (const [x, y] of doc.board.mounts || []) put(x, y, '@');
  doc.parts.forEach((part, i) => {
    const c = letters[i % letters.length];
    legend[c] = part.ref;
    for (const p of pinHoles(part, cat)) put(p.x, p.y, c);
  });
  return { holes: grid.map(row => row.join('')), legend, key: '. free  + solder trace  * jumper end  @ screw' };
}

const SECTIONS = {
  summary,
  parts: ({ cat, doc }) =>
    doc.parts.map(part => {
      const nm = netMap(doc),
        def = partDef(part, cat);
      return {
        ref: part.ref,
        id: part.id,
        name: cat.get(part.id).name,
        value: part.value,
        at: part.onCase ? 'case' : [part.x, part.y],
        rot: part.rot,
        locked: part.fixed,
        pins: def.pins.map(
          p => `${p.n}:${p.name}${nm.has(`${part.ref}.${p.n}`) ? '=' + nm.get(`${part.ref}.${p.n}`) : ''}`,
        ),
      };
    }),
  nets: ({ doc }) => doc.nets,
  map,
  routes: ({ doc }) => doc.routes,
  findings,
  review: ({ cat, doc }) => ({
    score: score(doc, cat),
    power: powerBudget(doc, cat),
    boardPins: mcuPinCheck(doc, cat),
    layout: layoutStats(doc, cat),
  }),
  routers: ({ cat, doc }) => compareRouters(doc, cat).map(({ routes, ...stats }) => stats),
  bom: ({ cat, doc }) =>
    partList(doc, cat).map(({ def, value, refs }) => ({ part: def.name, value, count: refs.length, refs })),
  wires: ({ cat, doc }) => cutList(doc, cat),
  steps: ({ cat, doc }) => guide(doc, cat).steps.map(({ key, phase, text, tip }) => ({ key, phase, text, tip })),
  progress: ({ cat, doc }) => progress(doc, cat),
  case: ({ cat, doc }) =>
    doc.enclosure ? { ...doc.enclosure, box: boxOf(doc.enclosure), problems: checkEnclosure(doc, cat) } : 'no case',
  schematic: ({ cat, doc }) => ({ drawing: doc.sheet ?? 'automatic', layout: sheetLayout(doc, cat) }),
  programs: ({ doc }) =>
    Object.fromEntries(doc.parts.flatMap(p => (programOf(doc, p.ref) ? [[p.ref, programOf(doc, p.ref)]] : []))),
  files: ({ doc }) =>
    Object.fromEntries(doc.parts.flatMap(p => (doc.files?.[p.ref] ? [[p.ref, filesOf(doc, p.ref)]] : []))),
  notes: ({ doc }) => ({ notes: doc.notes ?? [], info: doc.info, ignored: doc.ignored, readings: doc.readings }),
};
export const SECTION_NAMES = Object.keys(SECTIONS);

export function inspect(state, include = ['summary', 'parts', 'nets']) {
  return Object.fromEntries(
    include.map(key => {
      if (!Object.hasOwn(SECTIONS, key)) throw new Error(`"include" takes: ${SECTION_NAMES.join(', ')}`);
      return [key, SECTIONS[key](state)];
    }),
  );
}

export function explainPart({ cat, doc }, ref) {
  const found = explain(doc, cat, ref);
  if (!found) throw new Error(`No part ${ref}`);
  return { ref, explanation: found };
}

const exhaust = work => {
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
};

// which fault explains what was measured; readings: volts by net, or "moving"
export async function diagnose({ cat, doc }, readings) {
  if (!readings || !Object.keys(readings).length)
    throw new Error('"readings" is volts by net name, such as {"OUT": 0}');
  const result = exhaust(findFault(doc, cat, readings, makeRunner(await engine())));
  if (result?.error) throw new Error(result.error);
  // the simulated voltages behind each guess are for the page's plots, far too long to read here
  return { ...result, found: result.found.map(({ volts: _volts, ...fault }) => fault) };
}

export async function drift({ cat, doc }) {
  const result = exhaust(tolerances(doc, cat, makeRunner(await engine())));
  if (result?.error) throw new Error(result.error);
  return result;
}

// the parts drawer: what is owned against what the board needs
export const drawer = ({ cat, doc }, stock) =>
  compareStock(partList(doc, cat), readStock(JSON.stringify(stock), cat)).lines.map(
    ({ def, refs, have, missing, near, value }) => ({
      part: def.name,
      value,
      refs,
      have,
      missing,
      ...(near ? { closest: near } : {}),
    }),
  );

export const changes = (before, after) => changeNote(before.doc, after.doc);
