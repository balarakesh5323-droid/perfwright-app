import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARDUINO_HELP, PYTHON_HELP } from '../src/core/codehelp.mjs';
import { callAt, suggest } from '../src/core/complete.mjs';
import { boardPins } from '../src/core/roles.mjs';
import { withBoard } from '../src/core/smart.mjs';
import { cat } from './helpers.mjs';

const PINS = [{ code: '2', note: 'D1 LED' }];
// text with | where the cursor is
const at = (board, text, pins = PINS) => {
  const r = suggest(text.replace('|', ''), text.indexOf('|'), board, pins);
  return { ...r, names: r.list.map(({ name }) => name) };
};
const PICO = 'rpi-pico',
  PI = 'rpi-5',
  NANO = 'arduino-nano';

test('Python: what an object, a module and a class have', () => {
  const pin = at(PICO, 'from machine import Pin\nled = Pin(2, Pin.OUT)\nled.to|');
  assert.deepEqual(pin.names, ['toggle']);
  assert.match(pin.list[0].help, /other level/);
  assert.deepEqual(at(PICO, 'import time\ntime.sl|').names, ['sleep', 'sleep_ms', 'sleep_us']);
  assert.deepEqual(at(PI, 'import time\ntime.sl|').names, ['sleep']);
  assert.deepEqual(at(PICO, 'from machine import PW|').names, ['PWM']);
  assert.deepEqual(at(PICO, 'import picoz|').names, ['picozero']);
  assert.deepEqual(at(PI, 'import picoz|').names, []);
  assert.deepEqual(at(PI, 'from gpiozero import Button\nb = Button(2)\nb.when_p|').names, ['when_pressed']);
  assert.ok(at(PICO, 'from picozero import LED\nled = LED(2)\nled.b|').names.includes('brightness'));
  assert.deepEqual(at(PICO, 'x = "a"\nx.upp|').names, ['upper']);
  assert.deepEqual(at(PICO, 'nope.|').names, []);
});

test('Python: names and classes of the program, also when it is not finished', () => {
  const lamp =
    'class Lamp:\n    def __init__(self, pin):\n        self.level = 0\n    # makes it brighter\n    def up(self, by=1):\n        pass\n';
  const mine = at(PICO, lamp + 'l = Lamp(2)\nl.|');
  assert.deepEqual(mine.names, ['level', 'up']);
  assert.deepEqual([mine.list[1].sign, mine.list[1].help], ['(by=1)', 'makes it brighter']);
  assert.deepEqual(at(PICO, lamp + '    def off(self):\n        self.le|').names, ['level']);
  assert.deepEqual(at(PICO, lamp + 'sel|').names, []);
  assert.deepEqual(at(PICO, 'broken(((\nbrightness = 5\nbri|').names, ['brightness']);
  for (const quiet of ['# the pri|', 'print("pri|', '"""\npri|']) assert.deepEqual(at(PICO, quiet).names, [], quiet);
});

test('pins of the board where a pin is asked for, with what hangs on them', () => {
  for (const [board, text] of [
    [PICO, 'from machine import Pin\nPin(|'],
    [PI, 'from gpiozero import LED\nLED(|'],
    [PI, 'from gpiozero import DistanceSensor\nDistanceSensor(echo=|'],
    [PI, 'import RPi.GPIO as GPIO\nGPIO.setup(|'],
    [NANO, 'void setup() {\n  pinMode(|'],
  ])
    assert.deepEqual(at(board, text).list, [{ name: '2', kind: 'pin', sign: null, help: 'D1 LED' }], text);
  assert.ok(!at(PICO, 'from machine import Pin\nPin(2, |').names.includes('2'));
  assert.ok(!at(PI, 'import RPi.GPIO as GPIO\nGPIO.setmode(GPIO.BOARD)\nGPIO.setup(|').names.includes('2'));
  for (const [what, code] of [
    ['LED with Pico', '2'],
    ['LED with Arduino', '2'],
  ]) {
    const { doc } = withBoard(what, cat),
      board = doc.parts.find(p => /pico|nano/.test(p.id)),
      pins = boardPins(doc, cat, board);
    assert.equal(pins.length, 1);
    assert.equal(pins[0].code, code, what);
    assert.match(pins[0].note, /LED/);
  }
});

test('the function around the cursor', () => {
  assert.deepEqual(callAt('a = Pin(2, Pin.OUT, '), { callee: 'Pin', index: 2, key: null, start: 8 });
  assert.equal(callAt('f(g(1, 2), value=').key, 'value');
  assert.equal(callAt('f(g(1, 2), ').index, 1);
  for (const none of ['a = (1, ', 'f(1) ', 'def f(', 'f(1); ']) assert.equal(callAt(none), null, none);
  assert.equal(at(PICO, 'def beat(n, m=2):\n    pass\nbeat(1, |').call.sign, '(n, m=2)');
  assert.match(at(PICO, 'import time\ntime.sleep_ms(5|').call.help, /milliseconds/);
});

test('Arduino: functions, libraries and names of the sketch', () => {
  assert.deepEqual(at(NANO, 'void loop() {\n  digitalW|').names, ['digitalWrite']);
  assert.deepEqual(at(NANO, 'void loop() {\n  Serial.printl|').names, ['println']);
  assert.ok(at(NANO, '#include <Servo.h>\nServo arm;\nvoid loop() {\n  arm.|').names.includes('write'));
  assert.deepEqual(at(NANO, '#include <Adafruit_BME280.h>\nAdafruit_BME280 air;\nvoid loop() {\n  air.readT|').names, [
    'readTemperature',
  ]);
  const own = at(NANO, 'void blinkLed(int n) {\n}\nvoid loop() {\n  blinkL|').list;
  assert.deepEqual(own, [{ name: 'blinkLed', kind: 'function', sign: '(int n)', help: '' }]);
  assert.deepEqual(at(NANO, 'void loop() {\n  Serial.print("dig|').names, []);
});

test('the help is about things the simulator has', () => {
  // the owner of a name, and a program that makes one
  const micro = { machine: '', time: '', random: '', neopixel: '', dht: '', picozero: '' },
    objects = { Pin: 'Pin(2)', PWM: 'PWM(2)', ADC: 'ADC(26)', I2C: 'I2C(0)', Timer: 'Timer()' };
  for (const name of PYTHON_HELP.keys()) {
    const [owner, member] = name.split('.'),
      ask = (board, text) => at(board, text).names.includes(member ?? owner);
    const found = !member
      ? ask(PICO, name + '|')
      : objects[owner]
        ? ask(PICO, `from machine import *\nx = ${objects[owner]}\nx.${member}|`)
        : owner === 'Button'
          ? ask(PI, `from gpiozero import Button\nx = Button(2)\nx.${member}|`)
          : (owner in micro && ask(PICO, `import ${owner}\n${name}|`)) || ask(PI, `import ${owner}\n${name}|`);
    assert.ok(found, name);
  }
  for (const name of ARDUINO_HELP.keys())
    assert.ok(at(NANO, `void loop() {\n  ${name}|`).names.includes(name.split('.').at(-1)), name);
});

test('names from the other files of the program', () => {
  const motor =
      'from machine import Pin, PWM\nLIMIT = 100\n\nclass Motor:\n    def __init__(self, pin):\n        self.pwm = PWM(Pin(pin))\n\n    def run(self, speed):\n        pass\n\ndef stop(all):\n    pass\n',
    others = { 'motor.py': motor },
    ask = text => {
      const r = suggest(text.replace('|', ''), text.indexOf('|'), PICO, PINS, others);
      return { ...r, names: r.list.map(({ name }) => name) };
    };
  assert.deepEqual(ask('import mot|').names, ['motor']);
  assert.deepEqual(ask('import motor\nmotor.st|').names, ['stop']);
  assert.ok(!ask('import motor\nmotor.|').names.includes('all'));
  assert.deepEqual(ask('from motor import Mo|').names, ['Motor']);
  assert.deepEqual(ask('from motor import Motor\nm = Motor(2)\nm.ru|').names, ['run']);
  // a name the other file imported for itself is followed there
  assert.ok(ask('import motor\nm = motor.Motor(2)\nm.pwm.du|').names.includes('duty_u16'));
  assert.deepEqual(ask('from motor import *\nLIM|').names, ['LIMIT']);
  assert.equal(ask('import motor\nmotor.Motor(|').call.sign, '(pin)');
  assert.equal(ask('from motor import stop\nstop(|').call.sign, '(all)');

  const sketch = { 'motor.h': '#pragma once\nvoid motorRun(int speed);\n', 'unused.h': 'int motorUnused;\n' },
    r = suggest('#include "motor.h"\nmotor', 24, NANO, PINS, sketch);
  assert.deepEqual(
    r.list.map(({ name }) => name),
    ['motorRun'],
  );
});

test('Arduino: members of a class or struct, however its braces are laid out', () => {
  const names = type => {
    const code = `${type}\nThing t;\nvoid setup() {\n  t.|`;
    return at(NANO, code).names;
  };
  assert.deepEqual(names('class Thing { public: void go(); };'), ['go']);
  assert.deepEqual(names('struct Thing { int rate; int min = 0; };'), ['min', 'rate']);
  assert.deepEqual(names('typedef struct { int rate; } Thing;'), ['rate']);
  assert.deepEqual(names('typedef struct {\n  int rate;\n} Thing;'), ['rate']);
  assert.deepEqual(names('class Thing {\n  public:\n    int level() const { int inner = 1; return inner; }\n  };'), [
    'level',
  ]);
  assert.deepEqual(names('class Thing { public: virtual void stop() const; // };\n  int left; };'), ['left', 'stop']);
  assert.deepEqual(names('struct Thing { char name[4] = "};"; int after; };'), ['after', 'name']);
});

test('Arduino: the files and libraries after #include', () => {
  const others = { 'motor.h': '', 'motor.cpp': '', 'sketch.ino': '', 'pins.hpp': '' },
    ask = text => {
      const r = suggest(text.replace('|', ''), text.indexOf('|'), NANO, PINS, others);
      return { names: r.list.map(({ name }) => name), inserts: r.list.map(({ insert }) => insert) };
    };
  assert.deepEqual(ask('#include "|').names, ['motor.h', 'pins.hpp']);
  assert.deepEqual(ask('#include "mo|').inserts, ['motor.h"']);
  // the closing quote that is there already is not written twice
  assert.deepEqual(ask('#include "mo|"').inserts, ['motor.h']);
  assert.deepEqual(ask('#include "motor.h|"').names, []);
  assert.ok(ask('#include <|').names.includes('Servo.h'));
  assert.deepEqual(ask('#include <Ser|').inserts, ['Servo.h>']);
  // only on an #include line of a sketch
  assert.deepEqual(ask('Serial.print("mo|').names, []);
  assert.deepEqual(suggest('#include "', 10, PICO, PINS, others).list, []);
});

test('a name that every object has inherited is an ordinary name', () => {
  for (const name of ['constructor', 'toString', 'valueOf']) {
    assert.doesNotThrow(() => at(NANO, `${name}(|`));
    assert.doesNotThrow(() => at(NANO, `${name} a;\na.|`));
  }
});

test('a class that names itself as its base still lists its members', () => {
  assert.ok(at(PICO, 'class A(A):\n    def go(self):\n        self.|').names.includes('go'));
  assert.doesNotThrow(() => at(PICO, 'class A(B):\n    pass\nclass B(A):\n    pass\nA().|'));
});
