import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const { parts } = JSON.parse(fs.readFileSync(new URL('../src/catalog/catalog.json', import.meta.url)));
/** Pin names in one row of holes, left to right. */
const row = (id, y = 0) => {
  const p = parts.find(q => q.id === id);
  return p.pins
    .map((q, i) => [p.g.pins[i], q.name])
    .filter(([at]) => at[1] === y)
    .sort((a, b) => a[0][0] - b[0][0])
    .map(([, name]) => name)
    .join(' ');
};

test('module headers read as on the maker board, not back to front', () => {
  for (const [id, order] of [
    ['adafruit-mpr121', 'IRQ SCL SDA ADDR GND 3Vo VIN'],
    ['adafruit-max98357', 'LRC BCLK DIN GAIN SD GND Vin'],
    ['adafruit-max9814', 'GND VDD GAIN OUT AR'],
    ['adafruit-max4466', 'VCC GND OUT'],
    ['adafruit-tcs34725', 'LED INT SDA SCL 3V3 GND VIN'],
    ['adafruit-tft-1-14', 'LIT SDCS DC RST TFTCS MOSI MISO SCK GND 3V VIN'],
    ['sparkfun-max30105', '!INT GND 5V SDA SCL'],
    ['sparkfun-temt6000', 'SIG GND VCC'],
    ['adafruit-bme280', 'VIN 3Vo GND SCK SDO SDI CS'],
  ])
    assert.equal(row(id), order, id);
});

test('two-row modules keep their second row where the board has it', () => {
  assert.equal(row('adafruit-pcf8574-qt', 5), 'VIN GND SCL SDA INT A0');
  const short = parts.find(q => q.id === 'adafruit-pcf8574-qt');
  assert.equal(short.g.pins[10][0], 2);
  assert.equal(row('adafruit-lsm6ds3', 0), 'GND I2 DO CS');
  assert.equal(row('adafruit-lsm6ds3', 5), 'VIN 3Vo GND SCL SDA I1');
  const drv = parts.find(q => q.id === 'drv8825');
  const column = drv.pins.map((q, i) => [drv.g.pins[i], q.name]).filter(([at]) => at[0] > 0);
  assert.equal(
    column
      .sort((a, b) => a[0][1] - b[0][1])
      .map(q => q[1])
      .join(' '),
    'VMOT GND B2 B1 A1 A2 FAULT GND',
  );
});
