// The changes an agent can make to a project, one operation at a time. Each takes the project state { cat, doc, name }
// and changes it in place, or throws with the reason. They are the same functions the page calls.
import {
  addPart,
  connect,
  netMap,
  removePart,
  renameNet,
  nameNet,
  withRoutes,
  canStand,
  keepManual,
} from '../core/doc.mjs';
import { dropGrow, withBoard, applyFix, FIXABLE, removeWithHelpers, fits } from '../core/smart.mjs';
import { CAPPED, addParts } from '../core/intent.mjs';
import { drc, erc } from '../core/checks.mjs';
import { route } from '../core/route.mjs';
import { autoPlace, fitBoard } from '../core/place.mjs';
import { optimise, trimBoard, shrinkBoard } from '../core/optimise.mjs';
import { addConductor, removeConductor, relabel } from '../core/copper.mjs';
import { toStrip, toggleCut } from '../core/strip.mjs';
import { toBread, fromBread } from '../core/breadmove.mjs';
import { toggleMount, cornerMounts, resized } from '../core/mounts.mjs';
import { setDim } from '../core/dims.mjs';
import { addNote, setNote } from '../core/notes.mjs';
import { ignore, restore, findingKey } from '../core/ignore.mjs';
import { setMeasured, useParts } from '../core/measured.mjs';
import { setPinout, isOrder } from '../core/pinout.mjs';
import { makeOwn, addOwn, freeOwnId } from '../core/parts.mjs';
import { extract, insertBlock, moveGroup, turnGroup, lockGroup, alignGroup, spreadGroup } from '../core/group.mjs';
import { setBox, placePart, placeBoard, arrangeCase, BOXES } from '../core/enclosure.mjs';
import { toCase, toBoard, addLead, dropLead, moveLead, setLeadLength, jumperTo } from '../core/leads.mjs';
import { moveSymbol, turnSymbol, tidySheet, drawWire, labelPin, eraseWire } from '../core/sheet.mjs';
import { withProgram, brainOf, boardOf, filesOf, withFiles } from '../core/boards.mjs';
import { MOST_FILES, caseTwin, mainName, validName } from '../core/sources.mjs';
import { exportSketch } from '../core/sketch.mjs';
import { exportPython } from '../core/pystarter.mjs';
import { guide } from '../core/guide.mjs';
import { loadProject, writeNew } from './project.mjs';
import { parseProject } from '../core/project.mjs';

const need = (op, ...keys) => {
  for (const key of keys) if (op[key] === undefined) throw new Error(`"${op.op}" needs "${key}"`);
};
// a function of the core gives null or { error } when it cannot do what was asked
const done = (result, why) => {
  if (!result) throw new Error(why);
  if (result.error) throw new Error(result.error);
  return result;
};

export function partOf(state, ref) {
  const part = state.doc.parts.find(p => p.ref === ref);
  if (!part) throw new Error(`No part ${ref}. Parts: ${state.doc.parts.map(p => p.ref).join(', ') || 'none'}.`);
  return part;
}
const refsOf = (state, refs) => {
  if (!Array.isArray(refs) || !refs.length) throw new Error('"refs" must be a list of part references');
  refs.forEach(ref => partOf(state, ref));
  return refs;
};

// "U1.3" or "U1.VCC" -> "U1.3". A name that sits on several pins means the first one still free.
export function pinId(state, text) {
  const [ref, ...rest] = String(text).split('.'),
    wanted = rest.join('.'),
    part = partOf(state, ref),
    { pins } = state.cat.get(part.id);
  const byNumber = /^\d+$/.test(wanted) && pins.find(p => String(p.n) === wanted);
  if (byNumber) return `${ref}.${byNumber.n}`;
  const named = pins.filter(p => p.name.toLowerCase() === wanted.toLowerCase()),
    used = netMap(state.doc),
    pin = named.find(p => !used.has(`${ref}.${p.n}`)) || named[0];
  if (!pin)
    throw new Error(`${ref} has no pin "${wanted}". Its pins: ${pins.map(p => `${p.n}:${p.name}`).join(', ')}.`);
  return `${ref}.${pin.n}`;
}

const netNamed = (doc, name) => {
  const net = doc.nets.find(n => n.name === name);
  if (!net) throw new Error(`No net "${name}". Nets: ${doc.nets.map(n => n.name).join(', ') || 'none'}.`);
  return net;
};

export function joinPins(state, pins, net) {
  if (!Array.isArray(pins) || !pins.length) throw new Error('"pins" must be a list such as ["R1.1", "U1.VCC"]');
  const ids = pins.map(p => pinId(state, p));
  let d = state.doc;
  if (net) {
    let found = d.nets.find(n => n.name === net);
    if (!found) {
      const from = netMap(d).get(ids[0]);
      if (from) d = renameNet(d, from, net) || d;
      else {
        d = structuredClone(d);
        d.nets.push({ name: net, pins: [ids[0]] });
      }
    }
    found = d.nets.find(n => n.name === net);
    for (const id of ids) if (netMap(d).get(id) !== net) d = connect(d, found.pins[0], id);
  } else {
    if (ids.length < 2) throw new Error('"connect" needs two pins or more, or a "net" name');
    for (const id of ids.slice(1)) d = connect(d, ids[0], id);
  }
  state.doc = d;
}

// The board grows in steps until the part has room.
export function addOne(state, { id, value, x, y, rot = 0, auto = false, exact = false }) {
  const { cat } = state;
  if (!cat.get(id)) throw new Error(`Unknown part "${id}". Find ids with search_parts.`);
  const before = state.doc.parts.length;
  if (exact) {
    if (x === undefined || y === undefined) throw new Error('An exact place needs x and y');
    const d = addPart(state.doc, cat, id, x, y, rot, value),
      part = d.parts.at(-1);
    if (!fits({ ...d, parts: d.parts.slice(0, -1) }, cat, part))
      throw new Error(`${cat.get(id).name} does not fit at (${x}, ${y})`);
    state.doc = d;
  } else {
    const made = done(
      dropGrow(state.doc, cat, id, x ?? 2, y ?? 2, rot, { value, auto, aimed: x !== undefined }),
      `No room for ${id}`,
    );
    state.doc = made.doc;
  }
  return state.doc.parts[before].ref;
}

// Everything the netlist says, laid out again and routed. The board grows until all of it fits and routes.
export function layOut(state, { grow = true, profile } = {}) {
  const { cat } = state;
  let d = state.doc,
    best = null;
  for (let step = 0; step < (grow && !d.board.bread ? 6 : 1); step++) {
    if (step) d = { ...d, board: resized(d.board, Math.min(120, d.board.cols + 8), Math.min(80, d.board.rows + 5)) };
    const placed = autoPlace({ ...d, routes: keepManual({ traces: [], wires: [] }) }, cat),
      made = route(placed, cat, { profile }),
      errors = drc(placed, cat).filter(f => f.sev === 'error').length,
      score = made.failed.length * 100 + errors;
    if (!best || score < best.score) best = { score, doc: withRoutes(placed, made.routes), failed: made.failed };
    if (!score) break;
  }
  state.doc = best.doc;
  return best.failed;
}

export function generateProgram(state, board) {
  const part = board ? partOf(state, board) : brainOf(state.doc);
  if (!part || !boardOf(part.id)) throw new Error('No board that runs code in this project.');
  const make = boardOf(part.id).language === 'arduino' ? exportSketch : exportPython,
    { text } = done(make(state.doc, state.cat, state.name, part.ref), 'No starter program for this board');
  state.doc = withProgram(state.doc, part.ref, text);
}

const BOARD_KINDS = ['perf', 'strip', 'bread'];
function setBoard(state, op) {
  const { cat } = state;
  if (op.kind) {
    if (!BOARD_KINDS.includes(op.kind)) throw new Error(`"kind" is one of ${BOARD_KINDS.join(', ')}`);
    const now = state.doc.board.bread ? 'bread' : state.doc.board.strip ? 'strip' : 'perf';
    if (op.kind !== now) {
      if (now === 'bread') state.doc = done(fromBread(state.doc, cat), 'Cannot leave the breadboard').doc;
      if (op.kind === 'bread') state.doc = done(toBread(state.doc, cat), 'Cannot go on a breadboard').doc;
      else if (op.kind === 'strip') state.doc = toStrip(state.doc, true, cat, { autoPlace, route }).doc;
      else if (now === 'strip') state.doc = toStrip(state.doc, false, cat, { autoPlace, route }).doc;
    }
  }
  if (op.cols !== undefined || op.rows !== undefined) {
    const { board } = state.doc;
    state.doc = { ...state.doc, board: resized(board, op.cols ?? board.cols, op.rows ?? board.rows) };
  }
  for (const key of ['pitch', 'border', 'thickness', 'maxH'])
    if (op[key] !== undefined) {
      if (key === 'maxH') state.doc = { ...state.doc, board: { ...state.doc.board, maxH: Number(op.maxH) || 0 } };
      else state.doc = done(setDim(state.doc, key, op[key]), `That ${key} is out of range`);
      useParts(cat, state.doc);
    }
}

const inCase = state => {
  if (!state.doc.enclosure) throw new Error('Choose a box first with {"op": "set_case", "box": "125B"}.');
};

export const OPS = {
  set_name: (s, op) => {
    need(op, 'name');
    s.name = String(op.name).slice(0, 60);
  },
  set_info: (s, op) => {
    const info = { ...s.doc.info };
    for (const key of ['name', 'description', 'author', 'version']) if (op[key] !== undefined) info[key] = op[key];
    s.doc = { ...s.doc, info };
  },
  set_board: setBoard,
  add_part: (s, op) => {
    need(op, 'id');
    const ref = addOne(s, op);
    if (op.fixed) partOf(s, ref).fixed = true;
    if (op.on_case) s.doc = done(toCase(s.doc, s.cat, ref), `${ref} cannot go on the case`);
    return ref;
  },
  add_parts_from_text: (s, op) => {
    need(op, 'text');
    if (typeof op.text !== 'string') throw new Error('"text" must be text');
    const made = withBoard(op.text, s.cat),
      added = made && !s.doc.parts.length ? made : addParts(s.doc, op.text, s.cat);
    done(added.doc && added, `No parts found in "${op.text}". See list_library for the words it knows.`);
    s.doc = added.doc;
    useParts(s.cat, s.doc);
    return added.capped ? [...added.added, CAPPED] : added.added;
  },
  remove_part: (s, op) => {
    need(op, 'ref');
    partOf(s, op.ref);
    s.doc = op.with_helpers === false ? removePart(s.doc, op.ref) : removeWithHelpers(s.doc, op.ref);
  },
  move_part: (s, op) => {
    need(op, 'ref');
    const d = structuredClone(s.doc),
      part = d.parts.find(p => p.ref === op.ref) || partOf(s, op.ref);
    for (const key of ['x', 'y', 'rot']) if (op[key] !== undefined) part[key] = op[key];
    if (!fits({ ...d, parts: d.parts.filter(p => p !== part) }, s.cat, part))
      throw new Error(`${op.ref} does not fit there`);
    d.routes = keepManual(d.routes);
    s.doc = d;
  },
  set_value: (s, op) => {
    need(op, 'ref', 'value');
    partOf(s, op.ref);
    const d = structuredClone(s.doc),
      part = d.parts.find(p => p.ref === op.ref);
    if (op.value === '' || op.value === null) delete part.value;
    else part.value = String(op.value);
    s.doc = d;
  },
  stand_up: (s, op) => {
    need(op, 'ref');
    const part = partOf(s, op.ref);
    if (!canStand(s.cat.get(part.id))) throw new Error(`${op.ref} cannot stand on end`);
    s.doc = structuredClone(s.doc);
    const next = partOf(s, op.ref);
    if (op.up === false) delete next.up;
    else next.up = true;
  },
  lock: (s, op) => {
    refsOf(s, op.refs);
    const d = structuredClone(s.doc);
    for (const p of d.parts)
      if (op.refs.includes(p.ref)) {
        if (op.locked === false) delete p.fixed;
        else p.fixed = true;
      }
    s.doc = d;
  },
  move_group: (s, op) => {
    need(op, 'dx', 'dy');
    s.doc = done(moveGroup(s.doc, s.cat, refsOf(s, op.refs), op.dx, op.dy), 'They do not fit there');
  },
  turn_group: (s, op) => {
    s.doc = done(turnGroup(s.doc, s.cat, refsOf(s, op.refs), op.turns ?? 1), 'No room to turn them');
  },
  lock_group: (s, op) => {
    s.doc = lockGroup(s.doc, refsOf(s, op.refs));
  },
  align: (s, op) => {
    need(op, 'axis');
    s.doc = done(alignGroup(s.doc, s.cat, refsOf(s, op.refs), op.axis), 'No room to line them up');
  },
  spread: (s, op) => {
    need(op, 'axis');
    s.doc = done(spreadGroup(s.doc, s.cat, refsOf(s, op.refs), op.axis), 'Needs three parts or more, with room');
  },
  connect: (s, op) => joinPins(s, op.pins, op.net),
  disconnect: (s, op) => {
    need(op, 'pin');
    const id = pinId(s, op.pin),
      d = structuredClone(s.doc);
    for (const n of d.nets) n.pins = n.pins.filter(p => p !== id);
    d.nets = d.nets.filter(n => n.pins.length > 1);
    d.routes = keepManual(d.routes);
    s.doc = d;
  },
  rename_net: (s, op) => {
    need(op, 'from', 'to');
    netNamed(s.doc, op.from);
    s.doc = done(renameNet(s.doc, op.from, op.to), 'Another net already has that name');
  },
  name_pin: (s, op) => {
    need(op, 'pin', 'name');
    s.doc = done(nameNet(s.doc, pinId(s, op.pin), op.name), 'That pin cannot take the name');
  },
  delete_net: (s, op) => {
    need(op, 'name');
    netNamed(s.doc, op.name);
    s.doc = { ...s.doc, nets: s.doc.nets.filter(n => n.name !== op.name), routes: keepManual(s.doc.routes) };
  },
  clear_nets: (s, op) => {
    const unnamed = n => /^N\d+$/.test(n.name);
    s.doc = {
      ...s.doc,
      nets: op.unnamed_only ? s.doc.nets.filter(n => !unnamed(n)) : [],
      routes: keepManual(s.doc.routes),
    };
  },
  place: (s, op) => {
    const failed = layOut(s, op);
    return failed.length ? `not routed: ${failed.join(', ')}` : undefined;
  },
  route: (s, op) => {
    const made = route(s.doc, s.cat, { profile: op.profile });
    s.doc = withRoutes(s.doc, made.routes);
    return made.failed.length ? `not routed: ${made.failed.join(', ')}` : made.stats;
  },
  optimise: (s, op) => {
    const made = optimise(s.doc, s.cat, { effort: Math.min(3, op.effort ?? 1) });
    s.doc = made.doc;
    return made.improved ? made.after : 'no better layout found';
  },
  trim_board: s => {
    const made = trimBoard(s.doc, s.cat);
    if (!made) return 'nothing to trim';
    s.doc = made;
  },
  shrink_board: s => {
    const made = shrinkBoard(s.doc, s.cat);
    if (!made) return 'the board cannot be any smaller';
    s.doc = made;
  },
  fit_board: s => {
    const best = fitBoard(s.doc, s.cat).find(size => size.fits);
    s.doc = done(best, 'No stock board fits this circuit').doc;
  },
  autofix: s => {
    const notes = [],
      tried = new Set();
    for (;;) {
      const issue = [...drc(s.doc, s.cat), ...erc(s.doc, s.cat)].find(
        f => FIXABLE.includes(f.code) && !tried.has(findingKey(f)),
      );
      if (!issue) break;
      tried.add(findingKey(issue));
      const fixed = applyFix(s.doc, s.cat, issue);
      if (fixed) {
        s.doc = fixed.doc;
        notes.push(fixed.note);
      }
    }
    return notes.length ? notes : 'nothing to fix automatically';
  },
  add_conductor: (s, op) => {
    need(op, 'from', 'to');
    const kind = op.kind || 'wire';
    s.doc = done(
      addConductor(s.doc, s.cat, kind, [op.from, op.to], op.via || []),
      `A ${kind} cannot go from (${op.from}) to (${op.to})`,
    );
  },
  remove_conductor: (s, op) => {
    need(op, 'kind', 'index');
    const list = s.doc.routes[{ wire: 'wires', trace: 'traces', cut: 'cuts' }[op.kind]];
    if (!list?.[op.index]) throw new Error(`No ${op.kind} number ${op.index}`);
    s.doc = removeConductor(s.doc, s.cat, op.kind, op.index);
  },
  cut_strip: (s, op) => {
    need(op, 'x', 'y');
    if (!s.doc.board.strip) throw new Error('Cuts are for stripboard only');
    s.doc = relabel(done(toggleCut(s.doc, s.cat, op.x, op.y, !!op.between), 'No cut possible there'), s.cat);
  },
  clear_routes: s => {
    const wires = s.doc.routes.wires.filter(w => w.locked);
    s.doc = { ...s.doc, routes: { traces: [], wires, ...(s.doc.board.strip ? { cuts: [] } : {}) } };
  },
  corner_mounts: s => {
    const made = cornerMounts(s.doc, s.cat);
    s.doc = made.doc;
    return made.blocked.length ? { blocked: made.blocked } : undefined;
  },
  toggle_mount: (s, op) => {
    need(op, 'x', 'y');
    s.doc = done(toggleMount(s.doc, s.cat, op.x, op.y), 'No mounting hole possible there').doc;
  },
  add_note: (s, op) => {
    need(op, 'x', 'y', 'text');
    const next = addNote(s.doc, op.x, op.y, op.text);
    if (next === s.doc) throw new Error('A note needs some text, and a project holds a limited number of notes');
    s.doc = next;
  },
  edit_note: (s, op) => {
    need(op, 'index');
    if (!s.doc.notes?.[op.index]) throw new Error(`No note number ${op.index}`);
    const change = {};
    for (const key of ['x', 'y', 'text']) if (op[key] !== undefined) change[key] = op[key];
    s.doc = setNote(s.doc, op.index, change);
  },
  ignore_finding: (s, op) => {
    need(op, 'code');
    const found = [...drc(s.doc, s.cat), ...erc(s.doc, s.cat)].find(
      f => f.code === op.code && (!op.message || f.msg === op.message),
    );
    s.doc = ignore(s.doc, op.message && found ? findingKey(found) : op.code);
  },
  restore_finding: (s, op) => {
    need(op, 'key');
    s.doc = restore(s.doc, op.key);
  },
  set_program: (s, op) => {
    if (typeof op.code !== 'string' || (!op.code && !op.file)) need(op, 'code');
    const part = op.board ? partOf(s, op.board) : brainOf(s.doc);
    if (!part || !boardOf(part.id)) throw new Error('No board that runs code in this project.');
    const { language } = boardOf(part.id);
    if (!op.file || op.file === mainName(language)) return void (s.doc = withProgram(s.doc, part.ref, op.code));
    if (!validName(op.file, language)) throw new Error(`"${op.file}" is not a file name this board takes.`);
    const twin = caseTwin(filesOf(s.doc, part.ref), op.file);
    if (twin) throw new Error(`There is already a file named ${twin}.`);
    const mine = { ...filesOf(s.doc, part.ref), [op.file]: op.code };
    if (!op.code) delete mine[op.file]; // no text takes the file away
    if (Object.keys(mine).length > MOST_FILES) throw new Error(`A board can have ${MOST_FILES} extra files.`);
    s.doc = withFiles(s.doc, part.ref, mine);
  },
  generate_program: (s, op) => generateProgram(s, op.board),
  define_part: (s, op) => {
    need(op, 'spec');
    const def = makeOwn(op.spec, freeOwnId(s.cat));
    addOwn(s.cat, def);
    // it is saved with the project only when the project uses it
    const ref = addOne(s, { ...op, id: def.id });
    return { id: def.id, ref };
  },
  set_pinout: (s, op) => {
    need(op, 'id', 'order');
    const def = s.cat.get(op.id);
    if (!def) throw new Error(`Unknown part "${op.id}"`);
    if (!isOrder(op.order, def.pins.length))
      throw new Error(`"order" lists the pin numbers 1 to ${def.pins.length}, each once`);
    s.doc = setPinout(s.doc, s.cat, op.id, op.order);
    useParts(s.cat, s.doc);
  },
  set_measured: (s, op) => {
    need(op, 'id', 'size');
    s.doc = done(setMeasured(s.doc, s.cat, op.id, op.size), 'Those sizes are not valid for this part');
    useParts(s.cat, s.doc);
  },
  save_block: (s, op) => {
    need(op, 'out');
    const made = done(extract(s.doc, s.cat, refsOf(s, op.refs)), 'Nothing to save');
    writeNew(op.out, JSON.stringify({ name: op.name || 'block', ...made, format: 1 }, null, 1), op.overwrite === true);
    return `written ${op.out}`;
  },
  insert_block: (s, op) => {
    need(op, 'file');
    const block = loadProject(op.file).doc,
      made = done(insertBlock(s.doc, s.cat, block, op.x ?? 1, op.y ?? 1), 'No room for the block');
    s.doc = made.doc;
    return made.refs;
  },
  set_case: (s, op) => {
    if (op.box && op.box !== 'custom' && !BOXES.some(b => b.id === op.box))
      throw new Error(`Box is one of ${BOXES.map(b => b.id).join(', ')}, custom, or null for none`);
    s.doc = setBox(s.doc, op.box, op.size);
  },
  arrange_case: s => {
    inCase(s);
    s.doc = arrangeCase(s.doc, s.cat);
  },
  place_on_case: (s, op) => {
    inCase(s);
    need(op, 'ref');
    partOf(s, op.ref);
    const at = {};
    for (const key of ['face', 'x', 'y', 'd']) if (op[key] !== undefined) at[key] = op[key];
    s.doc = placePart(s.doc, op.ref, at);
  },
  case_board: (s, op) => {
    inCase(s);
    const at = {};
    for (const key of ['face', 'x', 'y', 'turn']) if (op[key] !== undefined) at[key] = op[key];
    s.doc = placeBoard(s.doc, at);
  },
  part_to_case: (s, op) => {
    need(op, 'ref');
    partOf(s, op.ref);
    s.doc = done(toCase(s.doc, s.cat, op.ref), `${op.ref} cannot go on the case`);
  },
  part_to_board: (s, op) => {
    need(op, 'ref');
    partOf(s, op.ref);
    s.doc = done(toBoard(s.doc, s.cat, op.ref), 'No room for it on the board').doc;
  },
  add_lead: (s, op) => {
    need(op, 'ref', 'pin');
    if (!partOf(s, op.ref).onCase) throw new Error('Leads belong to parts on the case');
    const [, n] = pinId(s, `${op.ref}.${op.pin}`).split('.');
    s.doc = done(addLead(s.doc, s.cat, op.ref, n), 'No free pad for a lead').doc;
  },
  move_lead: (s, op) => {
    need(op, 'ref', 'pin', 'x', 'y');
    if (!partOf(s, op.ref).onCase) throw new Error('Leads belong to parts on the case');
    const [, n] = pinId(s, `${op.ref}.${op.pin}`).split('.');
    s.doc = done(moveLead(s.doc, s.cat, op.ref, n, op.x, op.y), 'No pad there').doc;
  },
  drop_lead: (s, op) => {
    need(op, 'ref', 'pin');
    if (!partOf(s, op.ref).onCase) throw new Error('Leads belong to parts on the case');
    s.doc = dropLead(s.doc, op.ref, pinId(s, `${op.ref}.${op.pin}`).split('.')[1]);
  },
  lead_length: (s, op) => {
    need(op, 'ref', 'mm');
    partOf(s, op.ref);
    if (op.mm !== 0 && !(op.mm >= 10 && op.mm <= 2000)) throw new Error('"mm" is 10 to 2000, or 0 for automatic');
    s.doc = setLeadLength(s.doc, op.ref, op.mm);
  },
  jumper_pad: (s, op) => {
    need(op, 'id', 'x', 'y');
    const id = pinId(s, op.id);
    if (!partOf(s, id.split('.')[0]).onCase) throw new Error('Jumpers by hand start at a part on the case');
    s.doc = done(jumperTo(s.doc, s.cat, id, op.x, op.y), 'No jumper possible there').doc;
  },
  move_symbol: (s, op) => {
    need(op, 'ref', 'x', 'y');
    partOf(s, op.ref);
    s.doc = done(moveSymbol(s.doc, s.cat, op.ref, op.x, op.y), 'The symbol cannot go there');
  },
  turn_symbol: (s, op) => {
    need(op, 'ref');
    partOf(s, op.ref);
    s.doc = done(turnSymbol(s.doc, s.cat, op.ref), 'The symbol cannot turn');
  },
  draw_wire: (s, op) => {
    need(op, 'from', 'to');
    s.doc = done(drawWire(s.doc, pinId(s, op.from), pinId(s, op.to), op.via || []), 'No schematic wire possible');
  },
  erase_wire: (s, op) => {
    need(op, 'index');
    const next = eraseWire(s.doc, op.index);
    if (next === s.doc) throw new Error(`No schematic wire ${op.index}`);
    s.doc = next;
  },
  label_pin: (s, op) => {
    need(op, 'pin', 'text');
    s.doc = done(labelPin(s.doc, pinId(s, op.pin), op.text), 'That pin cannot take the label');
  },
  tidy_schematic: s => {
    s.doc = tidySheet(s.doc, s.cat);
  },
  mark_built: (s, op) => {
    const keys = guide(s.doc, s.cat).steps.map(step => step.key),
      count = op.steps === 'all' ? keys.length : op.steps;
    if (!Number.isInteger(count) || count < 0) throw new Error('"steps" is how many build steps are done, or "all"');
    s.doc = { ...s.doc, done: keys.slice(0, count) };
  },
  set_readings: (s, op) => {
    need(op, 'readings');
    s.doc = { ...s.doc, readings: op.readings };
  },
};

// after one of these the old routes no longer say what the netlist says, or where the parts are
const REWIRES = new Set([
  'add_part',
  'add_parts_from_text',
  'remove_part',
  'move_part',
  'move_group',
  'turn_group',
  'align',
  'spread',
  'connect',
  'disconnect',
  'delete_net',
  'clear_nets',
  'autofix',
  'insert_block',
  'define_part',
  'set_pinout',
  'part_to_case',
  'part_to_board',
]);

// Runs the operations in order on a project that is already open. All of them must work, or nothing is changed.
export function applyOps(state, ops, { reroute = true } = {}) {
  if (!Array.isArray(ops) || !ops.length) throw new Error('"ops" must be a list of operations');
  const results = [];
  let stale = false;
  ops.forEach((op, i) => {
    try {
      if (!Object.hasOwn(OPS, op?.op))
        throw new Error(`unknown operation. Choose one of: ${Object.keys(OPS).join(', ')}`);
      const result = OPS[op.op](state, op);
      // a file that would not open again is never written
      parseProject(JSON.stringify(state.doc), state.cat);
      if (result !== undefined) results.push({ op: op.op, result });
      if (REWIRES.has(op.op)) stale = true;
      else if (['route', 'place', 'clear_routes', 'add_conductor', 'remove_conductor', 'set_board'].includes(op.op))
        stale = false;
    } catch (e) {
      throw new Error(`Operation ${i + 1} (${op?.op}): ${e.message}. Nothing was changed.`);
    }
  });
  if (stale && reroute && state.doc.nets.length) state.doc = withRoutes(state.doc, route(state.doc, state.cat).routes);
  return results;
}
