// What the code editor offers while typing: names, pins of this board and short help, taken from the simulator itself.
import { boardOf } from './boards.mjs';
import { ARDUINO_HELP, PYTHON_HELP } from './codehelp.mjs';
import { LIBRARY, scan } from './cparse.mjs';
import { DRIVERS, driverText } from './drivers.mjs';
import { CLASSES, CONSTANTS, FUNCTIONS, INSTANCES, PRELUDE } from './library.mjs';
import { Func } from './pycompile.mjs';
import { scanPython } from './pyparse.mjs';
import { LIBRARIES } from './pylibraries.mjs';
import { builtIntoBoard, Python } from './python.mjs';
import { reprOf } from './pytext.mjs';
import { Bound, Class, Float, Module, Wrapped, typeOf, types } from './pyvalues.mjs';

const MOST = 40; // entries in a list
const NAME = '[A-Za-z_]\\w*';

// ---- where the cursor is ----
// the call around the end of `before`: { callee, index, key } or null
export function callAt(before) {
  let depth = 0,
    index = 0,
    from = before.length;
  for (let i = before.length - 1; i >= 0 && before.length - i < 600; i--) {
    const c = before[i];
    if (')]}'.includes(c)) depth++;
    else if ('([{'.includes(c)) {
      if (depth--) continue;
      const callee = c === '(' && new RegExp(`(${NAME}(?:\\.${NAME})*)\\s*$`).exec(before.slice(0, i))?.[1];
      if (!callee || /\b(def|class|void)\s+[\w.]+\s*$/.test(before.slice(0, i))) return null;
      const last = before.slice(from === before.length ? i + 1 : from);
      return { callee, index, key: new RegExp(`^\\s*(${NAME})\\s*=`).exec(last)?.[1] ?? null, start: i + 1 };
    } else if (c === ',' && !depth) {
      if (!index++) from = i + 1;
    } else if (c === ';') return null;
  }
  return null;
}
const fields = sign =>
  (sign ?? '')
    .slice(1, -1)
    .split(/,(?![^(]*\))/)
    .map(field => /^\W*(\w*)/.exec(field)[1]);
const byName = (a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1);

// ---- Python ----
const KEYWORDS =
  'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield'.split(
    ' ',
  );
// one quiet interpreter for each board, to look at what its modules have
const looking = new Map();
function modulesOf(boardId) {
  if (!looking.has(boardId)) {
    const board = boardOf(boardId),
      vm = new Python(
        { source: '', language: board.language },
        { step() {}, pin() {}, volts: () => new Float64Array(1) },
        { gnd: 0, pins: [], board },
      );
    looking.set(boardId, {
      vm,
      names: vm.knownModules(),
      module(name) {
        try {
          return vm.quickly(vm.import(name));
        } catch {
          return null;
        }
      },
    });
  }
  return looking.get(boardId);
}
const signOf = (vm, fn, method) => {
  const code = (fn instanceof Bound ? fn.fn : fn)?.code;
  if (!code) return null;
  const usual = (v, name) => {
    const text =
      v === null || ['string', 'number', 'boolean'].includes(typeof v) || v instanceof Float ? reprOf(vm, v) : '...';
    return `${name}=${text}`;
  };
  const list = [
    ...code.names.map((name, i) => (i < code.needed ? name : usual(fn.usual[i - code.needed], name))),
    ...(code.rest ? ['*' + code.rest] : []),
    ...code.keys.map((name, i) => (fn.keys[i] === undefined ? name : usual(fn.keys[i], name))),
  ];
  return `(${(method ? list.slice(1) : list).join(', ')})`;
};
// what a value is, for the list. owner: the module or class it was found in
function describe(vm, name, v, owner, method) {
  const known = [...(owner instanceof Class ? owner.line : []).map(c => c.name), owner?.name]
      .map(home => PYTHON_HELP.get(`${home}.${name}`))
      .find(Boolean),
    entry = known ?? (owner ? null : PYTHON_HELP.get(name));
  const kind =
    v instanceof Module
      ? 'module'
      : v instanceof Class
        ? 'class'
        : v instanceof Func ||
            v instanceof Bound ||
            (typeof v === 'function' && v) ||
            (v instanceof Wrapped && v.kind !== 'property')
          ? 'function'
          : 'value';
  const init = v instanceof Class && v.find('__init__');
  const own =
    kind === 'function' ? signOf(vm, v instanceof Wrapped ? v.fn : v, method) : init ? signOf(vm, init, true) : null;
  return { name, kind, sign: entry?.sign ?? own ?? (kind === 'function' ? '(...)' : null), help: entry?.help ?? '' };
}
const LITERAL = [
  [/^[rfRF]*['"]/, 'str'],
  [/^[bB]['"]/, 'bytes'],
  [/^\[/, 'list'],
  [/^\{\s*(\}|[^:{}]+:)/, 'dict'],
  [/^\{/, 'set'],
];
// The names a program gives itself, read from its text, which may be half finished.
function programOf(text) {
  const names = new Map(),
    classes = new Map(),
    lines = text.split('\n');
  const program = { names, classes, lines };
  let inside = null;
  const note = (map, name, from) => map.has(name) || map.set(name, from);
  lines.forEach((line, i) => {
    const indent = /^\s*/.exec(line)[0].length;
    let m;
    if (inside && line.trim() && !line.trim().startsWith('#') && indent <= inside.indent) inside = null;
    if ((m = new RegExp(`^\\s*class\\s+(${NAME})(?:\\(([^)]*)\\))?`).exec(line))) {
      inside = {
        indent,
        name: m[1],
        bases: (m[2] || '')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
        members: new Map(),
        line: i,
        program, // where the names it uses are looked up
      };
      classes.set(m[1], inside);
      note(names, m[1], { made: inside });
    } else if ((m = new RegExp(`^\\s*(?:async\\s+)?def\\s+(${NAME})\\s*\\(([^)]*)\\)?`).exec(line))) {
      const said = lines[i - 1]?.trim().startsWith('#') ? lines[i - 1].trim().replace(/^#+\s*/, '') : '',
        doc = /^\s*(['"]{1,3})(.+?)\1/.exec(lines[i + 1] || '')?.[2] ?? '',
        entry = { params: m[2].trim(), help: (doc || said).slice(0, 120) };
      if (inside && indent > inside.indent) inside.members.set(m[1], entry);
      else note(names, m[1], entry);
      if (!inside) for (const p of m[2].split(',')) note(names, /^\W*(\w*)/.exec(p)[1], { param: true });
    } else if ((m = /^\s*import\s+(.+)/.exec(line))) {
      for (const part of m[1].split(',')) {
        const [, module, as] = /^\s*([\w.]+)(?:\s+as\s+(\w+))?/.exec(part) || [];
        if (module) names.set(as ?? module.split('.')[0], { module: as ? module : module.split('.')[0], also: module });
      }
    } else if ((m = /^\s*from\s+([\w.]+)\s+import\s+\(?([^#]*)/.exec(line))) {
      for (const part of m[2].split(',')) {
        const [, name, as] = /^\s*(\w+)(?:\s+as\s+(\w+))?/.exec(part) || [];
        if (name) names.set(as ?? name, { module: m[1], name });
      }
      if (m[2].trim().startsWith('*')) names.set('*' + m[1], { all: m[1] });
    } else {
      for (const [, name, value] of line.matchAll(/\bself\.(\w+)\s*=(?!=)\s*(.*)/g))
        if (inside) note(inside.members, name, { value });
      if ((m = new RegExp(`^\\s*(${NAME}(?:\\s*,\\s*${NAME})*)\\s*(?::[^=]*)?=(?!=)\\s*(.*)`).exec(line))) {
        const many = m[1].split(',');
        for (const name of many) note(names, name.trim(), many.length > 1 ? {} : { value: m[2] });
      }
      if ((m = new RegExp(`\\bfor\\s+(${NAME}(?:\\s*,\\s*${NAME})*)\\s+in\\b`).exec(line)))
        for (const name of m[1].split(',')) note(names, name.trim(), {});
      if ((m = new RegExp(`^\\s*with\\s+(.*)\\s+as\\s+(${NAME})`).exec(line))) note(names, m[2], { value: m[1] });
    }
  });
  names.delete('');
  return program;
}
function python(text, at, word, boardId, others) {
  const { vm, names: modules, module } = modulesOf(boardId),
    program = programOf(text),
    before = text.slice(0, at - word.length),
    line = before.slice(before.lastIndexOf('\n') + 1),
    row = before.split('\n').length - 1,
    deep = text => /^\s*/.exec(text)[0].length;
  // the class of the program the cursor is in: no line on the way there stands as far left as its own
  const home = [...program.classes.values()]
    .filter(({ line: top, indent }) => {
      const between = [...program.lines.slice(top + 1, row), line + word];
      return top < row && between.every(l => !l.trim() || deep(l) > indent);
    })
    .at(-1);

  // the other files of the program, read when a name leads into one
  const read = new Map(),
    userModule = name => {
      if (!Object.hasOwn(others, `${name}.py`) || builtIntoBoard(name)) return null;
      if (!read.has(name)) read.set(name, programOf(others[`${name}.py`]));
      return read.get(name);
    };

  // Something found is { v } for a value of the simulator, { of } for an object of a class, { made }, { mine } for a class of
  // the program and an object of it, { file } for another file of it, or an entry of programOf.
  // from: the file whose names the entry is written with
  const follow = (entry, depth, from = program) => {
    if (!entry || depth > 6) return null;
    if (entry.made) return entry;
    if (entry.module) {
      const file = userModule(entry.module);
      if (file) return entry.name ? follow(file.names.get(entry.name), depth + 1, file) : { file };
      const m = module(entry.module);
      if (entry.also && entry.also !== entry.module) module(entry.also);
      const v = entry.name && m ? m.dict.get(entry.name) : m;
      return v === undefined || v === null ? null : { v };
    }
    if (entry.params !== undefined) return entry;
    return entry.value === undefined ? null : result(entry.value, depth + 1, from);
  };
  const builtIn = name => (vm.builtins.has(name) ? { v: vm.builtins.get(name) } : null);
  const starred = (name, from) => {
    for (const { all } of from.names.values()) {
      if (!all) continue;
      const file = userModule(all),
        found = file
          ? follow(file.names.get(name), 1, file)
          : module(all)?.dict.has(name)
            ? { v: module(all).dict.get(name) }
            : null;
      if (found) return found;
    }
    return null;
  };
  const named = (name, depth, from = program) => {
    if (name === 'self' && home && from === program) return { mine: home };
    if (from.names.has(name)) return follow(from.names.get(name), depth, from);
    return starred(name, from) ?? builtIn(name);
  };
  // a class of the program and everything it inherits from, each one once: a class can name itself as its base
  const lineage = (c, depth, seen = new Set()) => {
    if (seen.has(c)) return [];
    seen.add(c);
    const above = c.bases.flatMap(base => {
      const up = named(base, depth + 1, c.program);
      return up?.made ? lineage(up.made, depth, seen) : up ? [{ of: up.v }] : [];
    });
    return [{ own: c }, ...above];
  };
  const member = (found, name, depth) => {
    if (!found) return null;
    if (found.file) return follow(found.file.names.get(name), depth + 1, found.file);
    if (found.mine || found.made) {
      for (const { own, of } of lineage(found.mine ?? found.made, depth)) {
        const got = own
          ? own.members.has(name) && follow(own.members.get(name), depth + 1, own.program)
          : member({ of }, name, depth + 1);
        if (got) return got;
      }
      return null;
    }
    if (found.of) {
      const v = found.of.find(name);
      return v === undefined || v instanceof Wrapped ? null : { v };
    }
    const { v } = found;
    if (v instanceof Module) return v.dict.has(name) ? { v: v.dict.get(name) } : null;
    if (v instanceof Class) return v.find(name) === undefined ? null : { v: v.find(name) };
    return v === undefined ? null : member({ of: typeOf(v) }, name, depth);
  };
  // what comes out of an expression such as Pin(2) or machine.Pin(2, Pin.OUT)
  const result = (value, depth, from) => {
    for (const [test, type] of LITERAL) if (test.test(value)) return { of: types[type] };
    const m = new RegExp(`^(${NAME}(?:\\.${NAME})*)\\s*(\\(?)`).exec(value);
    if (!m) return null;
    const found = chain(m[1].split('.'), depth, from);
    if (!m[2]) return found;
    if (found?.made) return { mine: found.made };
    if (found?.v instanceof Class) return { of: found.v };
    // the LED of picozero is a function that makes one of two classes
    if (found?.v instanceof Func && found.v.name === 'LED') return { of: found.v.globals.get('PWMLED') };
    return null;
  };
  const chain = ([first, ...rest], depth = 0, from = program) =>
    rest.reduce((found, name) => member(found, name, depth), named(first, depth, from));

  const shown = (name, entry, from = program) => {
    const { made, params, help = '' } = entry;
    if (made) {
      const init = made.members.get('__init__');
      return { name, kind: 'class', sign: init ? `(${init.params.replace(/^self,?\s*/, '')})` : null, help };
    }
    if (params !== undefined)
      return { name, kind: 'function', sign: `(${params.replace(/^(self|cls),?\s*/, '')})`, help };
    const found = follow(entry, 0, from);
    if (found?.file) return { name, kind: 'module', sign: null, help: '' };
    // a class or a function that is imported from another file
    if (found?.made) return shown(name, { made: found.made });
    if (found?.params !== undefined) return shown(name, found);
    if (found?.v === undefined) return { name, kind: 'value', sign: null, help: '' };
    return { ...describe(vm, entry.name ?? name, found.v, entry.name && module(entry.module)), name };
  };
  const members = found => {
    const out = new Map(),
      add = item => out.has(item.name) || out.set(item.name, item);
    const ofClass = (cls, method) => {
      for (const c of cls.line)
        for (const [name, v] of c.dict) if (!name.startsWith('_')) add(describe(vm, name, v, cls, method));
    };
    const walk = f => {
      if (!f) return;
      if (f.file) {
        for (const [name, entry] of f.file.names)
          if (!entry.all && !entry.param && !entry.module && !name.startsWith('_')) add(shown(name, entry, f.file));
      } else if (f.mine || f.made) {
        for (const { own, of } of lineage(f.mine ?? f.made, 0))
          if (!own) walk(of instanceof Class ? { of } : null);
          else
            for (const [name, entry] of own.members) if (!name.startsWith('__')) add(shown(name, entry, own.program));
      } else if (f.of) ofClass(f.of, true);
      else if (f.v instanceof Module) {
        for (const [name, v] of f.v.dict) {
          const passing = v instanceof Module && LIBRARIES[f.v.name]; // what a library imports for itself
          if (!name.startsWith('_') && !passing) add(describe(vm, name, v, f.v));
        }
      } else if (f.v instanceof Class) ofClass(f.v, false);
      else if (f.v !== undefined) ofClass(typeOf(f.v), true);
    };
    walk(found);
    return [...out.values()].sort(byName);
  };

  // ---- the list ----
  const lead = new RegExp(`(${NAME}(?:\\.${NAME})*)\\.$`).exec(before)?.[1];
  let list = [];
  let m;
  if ((m = /^\s*from\s+([\w.]+)\s+import\s+[\w\s,(]*$/.exec(line))) {
    const file = userModule(m[1]),
      found = file ? { file } : module(m[1]) && { v: module(m[1]) };
    if (found) list = members(found);
  } else if (/^\s*(from|import)\s+[\w.]*$|^\s*import\s+.*,\s*$/.test(line)) {
    const start = /[\w.]*$/.exec(line)[0];
    const files = Object.keys(others)
      .filter(name => name.endsWith('.py') && name !== 'main.py')
      .map(name => name.slice(0, -3));
    list = [...new Set([...files, ...modules])]
      .filter(name => name.startsWith(start))
      .map(name => ({ name: name.slice(start.length), kind: 'module', sign: null, help: '' }));
  } else if (lead) list = members(chain(lead.split('.')));
  else if (!/[.\w]$/.test(before)) {
    const seen = new Set(),
      add = item => seen.has(item.name) || (seen.add(item.name), list.push(item));
    if (home) add({ name: 'self', kind: 'value', sign: null, help: '' });
    for (const [name, entry] of program.names)
      if (entry.all) {
        const file = userModule(entry.all);
        members(file ? { file } : { v: module(entry.all) }).forEach(add);
      } else if (name !== word || entry.module) add(shown(name, entry));
    for (const name of KEYWORDS) add({ name, kind: 'keyword', sign: null, help: '' });
    for (const [name, v] of vm.builtins) if (!name.startsWith('_')) add(describe(vm, name, v));
  }

  // ---- the call around it ----
  const call = callAt(before);
  if (call) {
    const path = call.callee.split('.'),
      found = chain(path),
      name = path.at(-1);
    const entry = path.length === 1 && program.names.get(name);
    if (entry && (entry.made || entry.params !== undefined)) call.sign = shown(name, entry);
    else if (found?.made) call.sign = shown(name, { made: found.made });
    else if (found?.params !== undefined) call.sign = shown(name, found);
    else if (found?.v !== undefined) {
      const owner = path.length > 1 ? chain(path.slice(0, -1)) : entry?.name ? { v: module(entry.module) } : null,
        real = entry?.name ?? name;
      call.sign = describe(vm, real, found.v, owner?.of ?? owner?.v, !!(owner?.of ?? owner?.mine));
    }
  }
  return { list, call };
}

// ---- Arduino ----
const CPP_WORDS =
  'bool break byte case char const continue default do else false float for if int long return static String struct switch true uint8_t unsigned void volatile while'.split(
    ' ',
  );
const TYPE =
  /^(void|bool|boolean|byte|char|word|(?:unsigned )?(?:int|long|short|char)|unsigned|u?int(?:8|16|32)_t|size_t|float|double|String)$/;
const COUNTS = {
  u8: 'number',
  u16: 'number',
  i16: 'number',
  u32: 'number',
  f: 'number',
  b: 'true or false',
  s: 'text',
  z: 'text',
  t: 'text',
  fn: 'function',
  x: 'value',
  p: 'address',
};
const paramsOf = list =>
  `(${list.map(p => (COUNTS[p.replace('?', '')] ?? 'value') + (p.endsWith('?') ? '?' : '')).join(', ')})`;
// functions and variables in a text of the sketch language
function declared(text) {
  const out = new Map();
  for (const [, type, name, params] of text.matchAll(
    /^[ \t]*((?:(?:const|static|volatile|unsigned)\s+)*[A-Za-z_]\w*[\s*&]+)([A-Za-z_]\w*)\s*(?:\(([^()]*)\)\s*(?:\{|:)|(?=[=;,[(]))/gm,
  ))
    if (!/^(return|else|new|delete|case|goto|class|struct|public|private)\b/.test(type) && !out.has(name))
      out.set(name, {
        type: type
          .replace(/\b(const|static|volatile)\b/g, '')
          .replace(/[*&]/g, '')
          .trim(),
        params,
      });
  return out;
}
// what stands between the braces that open just before `from`: one member a line, without the insides of methods
function inside(code, from) {
  let depth = 0,
    body = '';
  for (let i = from; i < code.length; i++) {
    const c = code[i];
    if (c === '{' && !depth++) body += c;
    else if (c === '}' && !depth--) return { body, end: i + 1 };
    else if (c === '}' && !depth) body += '}\n';
    else if (!depth) body += /;/.test(c) || (c === ':' && /\b(public|private|protected)$/.test(body)) ? c + '\n' : c;
  }
  return { body, end: code.length };
}
// the members of the class or struct of that name, however its braces are laid out
function bodyOf(text, type) {
  const code = text.replace(/\/\/.*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, m =>
    m[0] === '/' ? ' ' : '""',
  );
  const named = new RegExp(`\\b(?:class|struct)\\s+${type}\\b[^{;()]*\\{`).exec(code);
  let body = named && inside(code, named.index + named[0].length).body;
  if (!named)
    for (const open of code.matchAll(/\btypedef\s+struct\b[^{;]*\{/g)) {
      const found = inside(code, open.index + open[0].length);
      if (new RegExp(`^\\s*${type}\\s*;`).test(code.slice(found.end))) body = found.body;
    }
  // a method that is only announced is a function too
  return body
    ?.replace(/\bvirtual\s+/g, '')
    .replace(/\)\s*const\b/g, ')')
    .replace(/\)\s*;/g, ') {\n');
}
// the program as the compiler sees it: the source files, and the headers that one of them includes
function joined(text, others) {
  const included = t => [...t.matchAll(/#include\s*[<"]([\w.-]+)[">]/g)].map(m => m[1]),
    parts = new Set(Object.keys(others).filter(name => /\.(c|cpp|ino)$/.test(name))),
    wanted = [text, ...[...parts].map(name => others[name])].flatMap(included);
  for (let i = 0; i < wanted.length; i++) {
    const name = wanted[i];
    if (!Object.hasOwn(others, name) || parts.has(name)) continue;
    parts.add(name);
    wanted.push(...included(others[name]));
  }
  const all = [text, ...[...parts].map(name => others[name])].join('\n');
  return { all, files: included(all) };
}
function arduino(text, at, word, others) {
  const before = text.slice(0, at - word.length),
    { all, files } = joined(text, others),
    drivers = driverText(files.filter(file => DRIVERS.includes(file))),
    own = declared(all);
  // a parameter or a variable inside a function counts as well
  const item = (name, { params, type }) => ({
    name,
    kind: params === undefined ? 'value' : 'function',
    sign: params === undefined ? null : `(${params.trim()})`,
    help: params === undefined && !TYPE.test(type) ? type : '',
  });
  const methods = (type, name) => {
    if (CLASSES[type])
      return Object.entries(CLASSES[type].methods).map(([key, { params = [] }]) => {
        const known = ARDUINO_HELP.get(`${name}.${key}`);
        return { name: key, kind: 'function', sign: known?.sign ?? paramsOf(params), help: known?.help ?? '' };
      });
    const body = bodyOf(all, type) ?? bodyOf(drivers, type)?.replace(/^[\s\S]*?\bpublic:/, '');
    return body ? [...declared(body)].filter(([key]) => key !== type).map(([key, entry]) => item(key, entry)) : [];
  };
  const objectType = name => INSTANCES[name]?.cls ?? own.get(name)?.type;
  const plain = name => {
    const known = ARDUINO_HELP.get(name),
      f = FUNCTIONS[name];
    return { name, kind: 'function', sign: known?.sign ?? (f ? paramsOf(f.params) : '(...)'), help: known?.help ?? '' };
  };
  const lead = new RegExp(`(${NAME})\\.$`).exec(before)?.[1];
  let list = [];
  if (lead) list = methods(objectType(lead), lead).sort(byName);
  else if (/#include\s*[<"]?$/.test(before)) list = [];
  else if (!/[.\w#]$/.test(before)) {
    for (const [name, entry] of own) if (name !== word) list.push(item(name, entry));
    for (const name of [...Object.keys(FUNCTIONS), ...Object.keys(PRELUDE)])
      if (/^[a-z]/.test(name)) list.push(plain(name));
    for (const name of Object.keys(INSTANCES)) list.push({ name, kind: 'value', sign: null, help: '' });
    for (const name of [...CPP_WORDS, ...Object.keys(CONSTANTS).filter(name => !CPP_WORDS.includes(name))])
      list.push({ name, kind: 'keyword', sign: null, help: '' });
    for (const [, name] of drivers.matchAll(/^(?:class|struct) (\w+)/gm))
      list.push({ name, kind: 'class', sign: null, help: '' });
    const seen = new Set();
    list = list.filter(({ name }) => !seen.has(name) && seen.add(name));
  }
  const call = callAt(before);
  if (call) {
    const [name, method] = call.callee.split('.');
    call.sign = method
      ? methods(objectType(name), name).find(m => m.name === method)
      : own.get(name)?.params !== undefined
        ? item(name, own.get(name))
        : FUNCTIONS[name] || PRELUDE[name]
          ? plain(name)
          : undefined;
  }
  return { list, call };
}

// ---- both ----
const PIN =
  /pin$|^(pin_|echo$|trigger$|sda$|scl$|sck$|mosi$|miso$|red$|green$|blue$|amber$|forward$|backward$|channel$)/i;
const ARDUINO_PINS = /^(pinMode|digital(Write|Read|PinToInterrupt)|analog(Read|Write)|tone|noTone|pulseIn|shiftOut)$/;
// Does this place of the call want the number of a pin?
function wantsPin(call, language, text) {
  const { callee, index, key, sign } = call,
    name = callee.split('.').at(-1),
    field = key ?? fields(sign?.sign)[index] ?? '';
  if (language === 'arduino') return ARDUINO_PINS.test(name) && index < (name === 'shiftOut' ? 2 : 1);
  if (callee.endsWith('Pin')) return !key && !index;
  if (/channel/i.test(field)) return /^GPIO\./.test(callee) && !/GPIO\.BOARD/.test(text);
  // MicroPython wants a Pin object for its buses and PWM
  return (
    PIN.test(field) &&
    !!sign &&
    !(language === 'micropython' && /^(PWM|I2C|SoftI2C|SPI|SoftSPI|NeoPixel|DHT\d+|OneWire)$/.test(name))
  );
}
// the files and libraries that can stand after #include; quote: the " or < before the name
function includes(quote, word, text, at, others) {
  const close = quote === '<' ? '>' : '"',
    closed = text[at] === close,
    names = quote === '<' ? Object.keys(LIBRARY) : Object.keys(others).filter(name => /\.(h|hpp)$/.test(name)),
    list = names
      .filter(name => name.toLowerCase().startsWith(word.toLowerCase()) && !(closed && name === word))
      .sort()
      .slice(0, MOST)
      .map(name => ({
        name,
        kind: quote === '<' ? 'library' : 'file',
        sign: null,
        help: '',
        insert: closed ? name : name + close,
      }));
  return { from: at - word.length, list, call: null };
}
// text: the program, at: the cursor, boardId: which board runs it, pins: [{ code, note }] as boardPins in roles.mjs gives them.
// others: the other files of the program as { name: text }, the main one among them.
// Returns { from, list: [{ name, kind, sign, help }], call: { sign, help, name, index } or null }; from is where the word begins.
export function suggest(text, at, boardId, pins = [], others = {}) {
  const { language } = boardOf(boardId),
    word = /[A-Za-z_]?\w*$/.exec(text.slice(0, at))[0],
    nothing = { from: at, list: [], call: null },
    pieces = (language === 'arduino' ? p => scan(p, true) : scanPython)(text.slice(0, at)),
    last = pieces.at(-1);
  if (last?.t === 'com' && !(last.v.startsWith('/*') && last.v.endsWith('*/'))) return nothing;
  const header = language === 'arduino' && /(?:^|\n)[ \t]*#[ \t]*include[ \t]*([<"])([\w.-]*)$/.exec(text.slice(0, at));
  if (header) return includes(header[1], header[2], text, at, others);
  if (last?.t === 'bad' && /['"]/.test(last.v)) return nothing;
  if (language === 'arduino' && pieces.slice(pieces.findLastIndex(p => p.v === '\n') + 1).some(p => p.v === '"'))
    return nothing;
  const { list, call } =
      language === 'arduino' ? arduino(text, at, word, others) : python(text, at, word, boardId, others),
    from = at - word.length,
    empty =
      call &&
      /^[\s(,]*(\w+\s*=\s*)?$/.test(text.slice(Math.max(call.start - 1, text.lastIndexOf(',', from - 1)), from));
  let shown = list;
  if (empty && wantsPin(call, language, text))
    shown = [
      ...pins.map(({ code, note }) => ({ name: String(code), kind: 'pin', sign: null, help: note })),
      ...(word && !/^\d/.test(word) ? list : []),
    ];
  else if (/^\d/.test(word)) shown = [];
  const low = word.toLowerCase(),
    fits = shown.filter(({ name }) => name.toLowerCase().startsWith(low));
  fits.sort((a, b) => b.name.startsWith(word) - a.name.startsWith(word));
  return { from, list: fits.slice(0, MOST), call: call?.sign ? { ...call.sign, index: call.index } : null };
}
