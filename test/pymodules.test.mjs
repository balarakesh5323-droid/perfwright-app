// The corners of the Python runtime: library modules, files and the machine module.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardOf } from '../src/core/boards.mjs';
import { Python, readPython } from '../src/core/python.mjs';

const NOW = Date.UTC(2026, 1, 3, 4, 5, 6);
// a program without a circuit
function alone(source, { board = 'rpi-pico', seconds = 1, input = '' } = {}) {
  const bytes = [],
    about = boardOf(board),
    vm = new Python(
      readPython(source, about.language),
      { step() {}, pin() {}, volts: () => new Float64Array(9) },
      { gnd: 0, pins: [], board: about, now: () => NOW },
      b => bytes.push(b),
    );
  if (input) vm.send(input);
  let error = null;
  try {
    vm.run(seconds);
  } catch (e) {
    if (!e.line) throw e;
    error = e;
  }
  return { vm, error, out: new TextDecoder().decode(Uint8Array.from(bytes)) };
}
const says = (source, options, lines) => {
  const { out, error } = alone(source, options);
  assert.equal(error, null);
  assert.deepEqual(out.trimEnd().split('\n'), lines);
};

test('CPython modules: math, random, deque, array, binascii and reduce', () => {
  says(
    String.raw`
import math, random, gc, errno, binascii, functools, collections, array
print(math.isclose(1.0, 1.0 + 1e-12), math.isclose(1.0, 1.1), math.isclose(1, 1.1, abs_tol=0.2))
random.seed(5); a = [random.randrange(2, 20, 3) for i in range(50)]
print(set(a) <= {2, 5, 8, 11, 14, 17})
x = list(range(8)); random.shuffle(x); print(sorted(x) == list(range(8)))
print(random.choices('ab', weights=[0, 1], k=4), len(random.choices('ab', k=3)), abs(random.gauss(10, 0.001) - 10) < 0.1)
random.seed(1); p = random.random(); random.seed(1); print(p == random.random())
d = collections.deque([3, 4]); d.extendleft([2, 1]); print(list(d))
d.rotate(1); print(list(d)); d.rotate(-1); d.remove(1); print(list(d))
try:
    d.remove(99)
except ValueError:
    print('gone')
a = array.array('h', [1, 2]); a.append(3); a.extend([4, 5]); a[-1] = 9
print(a, len(a), a[0], a[1:3], sum(a))
print(array.array('f', [1.5]), array.array('B', 2))
try:
    array.array('q')
except ValueError:
    print('bad code')
print(binascii.hexlify(b'AB'), binascii.hexlify(b'AB', ':'), binascii.unhexlify('4142'))
print(functools.reduce(lambda p, q: p + q, [1, 2, 3], 10), errno.ENOENT, gc.collect())
`,
    { board: 'rpi-5' },
    [
      'True False True',
      'True',
      'True',
      "['b', 'b', 'b', 'b'] 3 True",
      'True',
      '[1, 2, 3, 4]',
      '[4, 1, 2, 3]',
      '[2, 3, 4]',
      'gone',
      "array('h', [1, 2, 3, 4, 9]) 5 1 array('h', [2, 3]) 19",
      "array('f', [1.5]) array('B', [0, 0])",
      'bad code',
      "b'4142' b'41:42' b'AB'",
      '16 2 0',
    ],
  );
});

test('MicroPython files: lines, wrong use and reading into a buffer', () => {
  says(
    String.raw`
import os
with open('a.txt', 'w') as f:
    f.write('one\ntwo\n')
with open('a.txt') as f:
    print(f.readlines())
    try:
        f.write('x')
    except OSError as e:
        print('read only')
with open('a.txt', 'w') as f:
    try:
        f.write(5)
    except TypeError:
        print('text only')
b = bytearray(3)
open('a.txt', 'w').write('abcdef')
print(open('a.txt', 'rb').readinto(b), b)
print(os.uname().sysname, os.statvfs('/')[0], list(os.ilistdir())[0])
`,
    {},
    ["['one\\n', 'two\\n']", 'read only', 'text only', "3 bytearray(b'abc')", "rp2 4096 ('a.txt', 32768, 0, 6)"],
  );
});

test('machine and framebuf: pins, shared PWM, ADC limits, the clock, pulses and every colour format', () => {
  says(
    String.raw`
from machine import Pin, PWM, ADC, UART, RTC, time_pulse_us, I2C, SPI
import framebuf
p = Pin(15, Pin.IN, Pin.PULL_UP); print(p)
print(Pin(25, Pin.OUT))
a = PWM(Pin(0), freq=1000, duty_u16=100); b = PWM(Pin(1), freq=2000)
print(a.freq())
try:
    ADC(Pin(3))
except ValueError as err:
    print(err)
u = UART(0, 9600, tx=Pin(0), rx=Pin(1))
r = RTC(); r.datetime((2030, 5, 6, 0, 7, 8, 9, 0)); print(r.datetime()[:7])
print(time_pulse_us(Pin(15), 0, 100), time_pulse_us(Pin(15), 1, 100) >= 0)
for kind in (framebuf.MONO_VLSB, framebuf.MONO_HMSB, framebuf.GS2_HMSB, framebuf.GS4_HMSB, framebuf.GS8, framebuf.RGB565):
    fb = framebuf.FrameBuffer(bytearray(16 * 16 * 2), 16, 16, kind)
    fb.pixel(3, 2, 1); fb.rect(0, 0, 8, 8, 1); fb.line(0, 0, 15, 15, 1); fb.ellipse(8, 8, 5, 3, 1)
    other = framebuf.FrameBuffer(bytearray(8), 8, 8, framebuf.MONO_VLSB); other.fill(1)
    fb.blit(other, 8, 0); fb.scroll(1, 0)
    print(fb.pixel(4, 2), fb.pixel(15, 15), fb.pixel(10, 1), end=' | ')
`,
    { seconds: 5 },
    [
      'Pin(GPIO15, mode=IN, pull=PULL_UP)',
      'Pin(GPIO25, mode=OUT)',
      '2000',
      "Pin doesn't have ADC capabilities",
      '(2030, 5, 6, 0, 7, 8, 9)',
      '-1 False',
      '1 0 1 | '.repeat(6).trimEnd(),
    ],
  );
});
