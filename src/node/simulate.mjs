// Runs a project in the same simulator the page uses, with its programs, and says what happened.
import fs from 'node:fs';
import { netMap } from '../core/doc.mjs';
import { parseValue } from '../core/names.mjs';
import { simNetlist } from '../core/sim.mjs';
import { measure } from '../core/measure.mjs';
import { brainsOf, boardOf, filesOf, programOf, speaks } from '../core/boards.mjs';
import { lineText } from '../core/sources.mjs';
import { compile, Sketch, Python, Nano, readHex, readPython, runTogether, linkSerial, linkI2c } from '../core/mcu.mjs';
import { Signals, spiWires } from '../core/signals.mjs';
import { compareOutput } from '../core/compare.mjs';

const at = file => new URL('../../' + file, import.meta.url);

// the compiled simulator: from the Rust build, or out of the built page
export async function engine() {
  let bytes;
  try {
    bytes = fs.readFileSync(at('sim/target/wasm32-unknown-unknown/release/perfsim.wasm'));
  } catch {
    let page = '';
    try {
      page = fs.readFileSync(at('dist/index.html'), 'utf8');
    } catch {
      // not built
    }
    const found = /SIMWASM\s*[:=]\s*["'`]([A-Za-z0-9+/=]{1000,})/.exec(page);
    if (!found) throw new Error('The simulator is not built. Run: npm run build (needs Rust, see docs).');
    bytes = Buffer.from(found[1], 'base64');
  }
  return (await WebAssembly.instantiate(bytes, {})).instance.exports;
}

const isSwitch = item => ['button', 'dip', 'spdt'].includes(item.kind);
const switchKey = item => (item.kind === 'dip' ? `${item.ref}:${item.way}` : item.ref);

// seconds: circuit time. inputs: values set from the start. events: [{ at, set, send, board }].
export async function simulate(
  { cat, doc },
  { seconds = 1, inputs = {}, events = [], programs = {}, watch, hex, timeline, real_serial, board } = {},
) {
  if (!(seconds > 0 && seconds <= 30)) throw new Error('"seconds" is more than 0 and at most 30');
  const x = await engine(),
    says = n => new TextDecoder().decode(new Uint8Array(x.memory.buffer, x.sim_text(), n));
  const notes = [],
    run = [];
  // "board": the one a .hex file, the timeline or the real serial output belongs to
  const brains = brainsOf(doc),
    chosen = board ? brains.find(p => p.ref === board) : brains[0];
  if (board && !chosen)
    throw new Error(`No board ${board} that runs code. Boards: ${brains.map(p => p.ref).join(', ')}`);
  if ((hex || timeline || real_serial !== undefined) && !chosen) throw new Error('No board that runs code here.');
  for (const part of brains) {
    if (hex && part === chosen) {
      if (boardOf(part.id).language !== 'arduino' || boardOf(part.id).tiny)
        throw new Error('A .hex file runs on an ATmega328P board only.');
      run.push({ ref: part.ref, sketch: readHex(hex).program, Run: Nano });
      continue;
    }
    const source = programs[part.ref] ?? programOf(doc, part.ref);
    if (!source) {
      notes.push(`${part.ref} has no program, so its pins stay quiet. Use set_program or generate_program.`);
      continue;
    }
    const { language } = boardOf(part.id);
    if (!speaks(part.id, source)) throw new Error(`The program of ${part.ref} is not ${language} code.`);
    try {
      const files = filesOf(doc, part.ref),
        sketch = language === 'arduino' ? compile(source, files) : readPython(source, language, files);
      run.push({ ref: part.ref, sketch, Run: language === 'arduino' ? Sketch : Python });
    } catch (e) {
      throw new Error(`${part.ref} does not compile, ${lineText(e.line, filesOf(doc, part.ref))}: ${e.message}`);
    }
  }
  const state = { ...inputs },
    net = simNetlist(doc, cat, state, { mcu: run.length ? run.map(r => r.ref) : false });
  if (!/^V /m.test(net.text) && !run.length)
    throw new Error(
      ['Nothing powers this circuit: add a battery or supply, or a board with a program.', ...notes].join(' '),
    );
  const bytes = new TextEncoder().encode(net.text),
    address = x.sim_buffer(bytes.length);
  new Uint8Array(x.memory.buffer, address, bytes.length).set(bytes);
  const bad = x.sim_load();
  if (bad) throw new Error(says(bad));
  const count = Math.max(1, ...Object.values(net.nodes), ...Object.values(net.holes)) + 1,
    volts = () => new Float64Array(x.memory.buffer, x.sim_voltages(), count);
  let record = null; // filled in once the boards exist
  const sim = {
    step: s => {
      const n = x.sim_step(1, s);
      if (n) throw new Error(says(n));
      record?.();
    },
    pin: (k, v, o) => x.sim_pin(k, v, o),
    volts,
  };
  const serial = {};
  for (const mcu of net.mcus) {
    for (const s of mcu.sonars) s.cm = () => state[s.ref + ':cm'] ?? 20;
    for (const d of [...mcu.i2c, ...mcu.lines, ...mcu.listeners]) d.see = name => state[`${d.ref}:${name}`];
  }
  const boards = net.mcus.map(mcu => {
    const own = run.find(r => r.ref === mcu.ref),
      decoder = new TextDecoder();
    serial[mcu.ref] = '';
    return Object.assign(
      new own.Run(own.sketch, sim, mcu, b => {
        if (serial[mcu.ref].length < 20000) serial[mcu.ref] += decoder.decode(Uint8Array.of(b), { stream: true });
      }),
      { ref: mcu.ref },
    );
  });
  linkSerial(boards);
  linkI2c(boards);
  let signals = null;
  if (timeline) {
    const own = boards.find(b => b.ref === chosen.ref),
      mcu = net.mcus.find(m => m.ref === chosen.ref);
    if (!own) throw new Error(`${chosen.ref} has no program, so there is no timeline.`);
    const nets = netMap(doc),
      wired = mcu.pins
        .filter(p => p.used)
        .map(({ name, node }) => ({
          name,
          node,
          net: nets.get(`${mcu.ref}.${mcu.def.pins.find(pin => pin.name === name).n}`),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    signals = new Signals(wired, spiWires(doc, cat, mcu), mcu.board);
    own.heard = talk => signals.hear(talk);
    record = () => {
      const v = volts();
      signals.sample(x.sim_time(), v, v[mcu.gnd], own.cycles);
    };
  }

  const apply = (key, value) => {
    const items = net.items.filter(i => (isSwitch(i) ? switchKey(i) === key : (i.key ?? i.ref) === key));
    state[key] = value;
    if (!items.length) {
      if (!key.includes(':')) throw new Error(`No input "${key}". Inputs: ${inputNames().join(', ') || 'none'}.`);
      return;
    }
    for (const item of items) {
      if (item.kind === 'spdt') {
        x.sim_switch(item.index, value ? 0 : 1);
        x.sim_switch(item.index + 1, value ? 1 : 0);
      } else if (isSwitch(item)) x.sim_switch(item.index, value ? 1 : 0);
      else if (item.kind === 'pot') {
        const share = Math.min(0.999, Math.max(0.001, value)),
          total = parseValue(doc.parts.find(p => p.ref === item.ref).value, 10000);
        x.sim_set(item.index, total * share);
        x.sim_set(item.index + 1, total * (1 - share));
      } else if (item.kind === 'sensor') x.sim_set(item.index, value);
      else if (item.kind === 'reading' || item.kind === 'thermometer') x.sim_pin(item.index, item.of(value), 100);
    }
  };
  const inputNames = () => [
    ...new Set([
      ...net.items
        .filter(i => isSwitch(i) || ['pot', 'sensor', 'reading', 'thermometer'].includes(i.kind))
        .map(i => (isSwitch(i) ? switchKey(i) : (i.key ?? i.ref))),
      ...net.mcus.flatMap(m => m.sonars.map(s => s.ref + ':cm')),
      ...net.mcus.flatMap(m =>
        [...m.i2c, ...m.lines, ...m.listeners].flatMap(d => (d.knobs || []).map(k => `${d.ref}:${k.name}`)),
      ),
    ]),
  ];
  for (const [key, value] of Object.entries(inputs)) apply(key, value);

  const todo = [...events].sort((a, b) => a.at - b.at),
    step = 1e-3,
    steps = Math.round(seconds / step),
    every = Math.max(1, Math.floor(steps / 2000)),
    times = [],
    curves = Array.from({ length: count }, () => []),
    deadline = Date.now() + 60000,
    shown = net.items.filter(i => ['led', 'lamp', 'segment', 'motor', 'buzzer', 'speaker', 'relay'].includes(i.kind)),
    amps = shown.map(() => []),
    lines = net.text.split('\n').length;
  for (let k = 0; k < steps; k++) {
    while (todo.length && todo[0].at <= k * step) {
      const event = todo.shift();
      for (const [key, value] of Object.entries(event.set || {})) apply(key, value);
      if (event.send !== undefined)
        for (const b of boards) if (!event.board || b.ref === event.board) b.send(event.send);
    }
    try {
      if (boards.length) runTogether(boards, sim, step);
      else for (let i = 0; i < 10; i++) sim.step(step / 10);
    } catch (e) {
      const who = e.board?.ref ?? boards[0]?.ref;
      throw new Error(e.line ? `${who} stopped in ${lineText(e.line, filesOf(doc, who))}: ${e.message}` : e.message);
    }
    if (!(k % every)) {
      const v = volts();
      times.push(k * step);
      curves.forEach((curve, i) => curve.push(v[i]));
      const now = new Float64Array(x.memory.buffer, x.sim_currents(), lines);
      shown.forEach((item, i) => amps[i].push(now[item.index]));
    }
    if (!(k % 200) && Date.now() > deadline) {
      notes.push(`Stopped after ${(k * step).toFixed(2)} s of circuit time: the run took too long.`);
      break;
    }
  }
  const round = v => (v === null ? null : Math.round(v * 1000) / 1000),
    nm = netMap(doc);
  const wanted = watch?.map(w => (net.nodes[w] !== undefined ? w : (nm.get(w) ?? w)));
  const nets = {};
  for (const [name, node] of Object.entries(net.nodes)) {
    if (wanted && !wanted.includes(name)) continue;
    const m = measure(curves[node], times);
    nets[name] = { mean: round(m.mean), min: round(m.min), max: round(m.max), period: round(m.period) };
  }
  for (const w of wanted || []) if (!nets[w]) notes.push(`No net "${w}" in the simulation.`);
  const loads = shown.map((item, i) => {
    const seen = amps[i].map(Math.abs),
      mean = seen.reduce((sum, a) => sum + a, 0) / (seen.length || 1);
    return {
      ref: item.ref,
      kind: item.kind,
      ...(item.colour ? { colour: item.colour } : {}),
      ...(item.kind === 'segment' ? { digit: item.digit, segment: item.bit } : {}),
      mA: round(mean * 1000),
      peakMA: round(Math.max(0, ...seen) * 1000),
    };
  });
  const outputs = boards.flatMap(b => [
    ...b.displays.map(d => ({ ref: d.ref, kind: d.kind, ...(d.device.lines ? { lines: d.device.lines() } : {}) })),
    ...b.servos.map(s => ({ ref: s.ref, kind: 'servo', degrees: round(s.angle) })),
    ...b.steppers.map(s => ({ ref: s.ref, kind: 'stepper', turns: round(s.angle), skips: s.skips })),
    ...b.tones.map(t => ({ ref: t.ref, kind: 'tone', hertz: t.period ? round(1 / t.period) : 0 })),
  ]);
  return {
    ...(signals ? { vcd: signals.vcd() } : {}),
    ...(real_serial !== undefined ? { serialCompared: compareOutput(serial[chosen.ref] ?? '', real_serial) } : {}),
    seconds: round(x.sim_time()),
    nets,
    loads,
    outputs,
    serial,
    inputs: inputNames(),
    notSimulated: net.skipped,
    notes: [...notes, ...net.notes, ...boards.flatMap(b => [...(b.hints?.keys() ?? [])].map(h => `${b.ref}: ${h}`))],
  };
}
