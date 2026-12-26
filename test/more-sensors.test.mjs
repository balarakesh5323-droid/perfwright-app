// Angle, compass and colour sensors, read register by register as their datasheets lay them out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { i2cModel } from '../src/core/i2c.mjs';
import { isSimulated } from '../src/core/sim.mjs';
import { cat } from './helpers.mjs';

function chip(id, values) {
  const model = i2cModel(id),
    device = model.make(name => values[name]);
  return {
    model,
    read(register, count) {
      device.start(true);
      device.write(register);
      device.start(false);
      return Array.from({ length: count }, () => device.read());
    },
  };
}

test('AS5600 gives the angle in 4096 steps', () => {
  const sensor = chip('adafruit-as5600', { angle: 90 });
  assert.equal(sensor.model.address, 0x36);
  assert.deepEqual(sensor.read(0x0e, 2), [4, 0]);
  assert.deepEqual(sensor.read(0x0b, 1), [0x20]);
});
test('HMC5883L names itself and points where it is turned', () => {
  const sensor = chip('adafruit-hmc5883l', { heading: 90 });
  assert.deepEqual(sensor.read(0x0a, 3), [0x48, 0x34, 0x33]);
  const [xh, xl, , , yh, yl] = sensor.read(0x03, 6);
  assert.equal((xh << 8) | xl, 0);
  assert.equal((yh << 8) | yl, 218); // 0.2 gauss at 1090 to the gauss
});
test('TCS34725 takes the command bit and gives the low byte first', () => {
  const sensor = chip('adafruit-tcs34725', { red: 200, green: 100, blue: 0 });
  assert.deepEqual(sensor.read(0x80 | 0x12, 1), [0x44]);
  assert.deepEqual(sensor.read(0x80 | 0x14, 8), [0xb0, 4, 0x20, 3, 0x90, 1, 0, 0]);
});
test('the three boards count as simulated', () => {
  for (const id of ['adafruit-as5600', 'adafruit-hmc5883l', 'adafruit-tcs34725']) assert.ok(isSimulated(cat, id), id);
});

const word = ([low, high]) => low | (high << 8);
const put = (model, values, ...bytes) => {
  const device = model.make(name => values[name]);
  const write = (register, value) => {
    device.start(true);
    device.write(register);
    device.write(value);
  };
  const read = (register, count = 1) => {
    device.start(true);
    device.write(register);
    device.start(false);
    return Array.from({ length: count }, () => device.read());
  };
  return { write, read };
};

test('MPR121 starts as the library expects and reports the touched pad', () => {
  const values = { pad: 3 },
    { write, read } = put(i2cModel('adafruit-mpr121'), values);
  write(0x80, 0x63);
  assert.deepEqual(read(0x5d), [0x24]);
  assert.equal(word(read(0x00, 2)), 0, 'nothing is touched while it is stopped');
  write(0x5e, 0x8c);
  assert.equal(word(read(0x00, 2)), 1 << 3);
  values.pad = -1;
  assert.equal(word(read(0x00, 2)), 0);
});
test('CCS811 gives readings once its program runs and a mode is set', () => {
  const { write, read } = put(i2cModel('adafruit-ccs811'), { eco2: 900, tvoc: 120 });
  assert.deepEqual(read(0x20), [0x81]);
  write(0xf4, 0);
  assert.equal(read(0x00)[0] & 0x80, 0x80);
  write(0x01, 0x10);
  assert.equal(read(0x00)[0] & 0x08, 0x08);
  assert.deepEqual(read(0x02, 4), [3, 132, 0, 120]);
});
test('QMC5883P names itself and points where it is turned', () => {
  const { write, read } = put(i2cModel('adafruit-qmc5883p'), { heading: 90 });
  assert.deepEqual(read(0x00), [0x80]);
  write(0x0b, 0x08);
  write(0x0a, 0x01);
  assert.equal(word(read(0x01, 2)), 0);
  assert.equal(word(read(0x03, 2)), 750);
});
test('BNO055 gives its angles in sixteenths of a degree', () => {
  const { read } = put(i2cModel('adafruit-bno055'), { heading: 180, roll: 0, pitch: 0, temperature: 21 });
  assert.deepEqual(read(0x00), [0xa0]);
  assert.equal(word(read(0x1a, 2)), 2880);
  assert.equal(word(read(0x32, 2)), 981);
});
test('LSM6DS3 weighs one g downwards at the range that is set', () => {
  const { write, read } = put(i2cModel('adafruit-lsm6ds3'), { roll: 0, pitch: 0, turn: 0, temperature: 25 });
  assert.deepEqual(read(0x0f), [0x69]);
  write(0x10, 0x48);
  assert.equal(word(read(0x2c, 2)), 8197);
});
test('SCD4x answers its two byte commands with checked words', () => {
  const device = i2cModel('adafruit-scd4x').make(name => ({ co2: 1000, temperature: 30, humidity: 50 })[name]);
  const ask = (high, low, count) => {
    device.start(true);
    device.write(high);
    device.write(low);
    device.start(false);
    return Array.from({ length: count }, () => device.read());
  };
  ask(0x21, 0xb1, 0);
  const got = ask(0xec, 0x05, 9);
  assert.equal((got[0] << 8) | got[1], 1000);
  assert.equal((got[3] << 8) | got[4], Math.round((75 / 175) * 65535));
});
