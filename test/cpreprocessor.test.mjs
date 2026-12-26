// The preprocessor and the messages for C++ the simulator does not take.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardOf } from '../src/core/boards.mjs';
import { compile } from '../src/core/compile.mjs';
import { Sketch } from '../src/core/arduino.mjs';

function printed(source) {
  let out = '';
  const s = new Sketch(
    compile(source),
    { step() {}, pin() {}, volts: () => new Float64Array(9) },
    { pins: [], gnd: 0, board: boardOf('arduino-nano') },
    b => (out += String.fromCharCode(b)),
  );
  s.run(1);
  return out;
}

test('#if works out its sum, and typedef, using, methods outside a struct and casts work', () => {
  assert.equal(
    printed(`#define A 3
#define B (A*2)
#if defined(A) && B == 6 && (B % 4) == 2 && B/2 >= 3 && B <= 6 && B > 1 && B < 9 && B != 5 && (B|1) == 7 && (B&2) == 2
int x = 1;
#else
int x = 2;
#endif
#if !defined B || -A + 3 || ~0 == 0
int y = 1;
#elif +A - 3 == 0
int y = 2;
#else
int y = 3;
#endif
#if UNKNOWN
int z = 1;
#else
int z = 0;
#endif
typedef unsigned char u8;
using word16 = unsigned int;
struct P { int v; P(); void up(); };
P::P() { v = 5; }
void P::up() { v++; }
void setup() { Serial.begin(9600); u8 a = 250; a += 10; word16 w = 65535; w++; P p; p.up();
  Serial.print(x); Serial.print(y); Serial.print(z); Serial.print(' '); Serial.print(a); Serial.print(' '); Serial.print(w); Serial.print(' '); Serial.print(p.v);
  float f = 2.7; Serial.print(' '); Serial.print(static_cast<int>(f)); }
void loop() {}`),
    '120 4 0 6 2',
  );
});

test('what is not supported is named', () => {
  const sketch = top => `${top}\nvoid setup() {}\nvoid loop() {}`;
  for (const [source, message] of [
    ['int64_t a;', /64-bit numbers/],
    ['uint64_t f() { return 1; }', /64-bit numbers/],
    ['void g() { int64_t a = 1; }', /64-bit numbers/],
    ['ISR(TIMER1_COMPA_vect) {}', /Timer interrupts/],
    ['template <typename T> T f(T a) { return a; }', /Templates are not supported/],
    ['namespace n {}', /Namespaces are not supported/],
    ['void g() { goto end; }', /goto is not supported/],
    ['}', /one } too many/],
    ['; + 1', /does not belong here/],
    ['#if 1 ? 2 : 3\n#endif', /#if is too complicated/],
  ])
    assert.throws(() => compile(sketch(source)), message, source);
});
