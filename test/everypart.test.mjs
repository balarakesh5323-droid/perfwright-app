// Every part in the catalogue, drawn on the board, in the schematic, in 3D and in the STEP file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDoc, addPart, bodyRect } from '../src/core/doc.mjs';
import { svg } from '../src/core/draw.mjs';
import { schematic } from '../src/core/schematic.mjs';
import { buildScene } from '../src/core/scene.mjs';
import { glb } from '../src/core/gltf.mjs';
import { stepFile } from '../src/core/step.mjs';
import { explain } from '../src/core/explain.mjs';
import { cat } from './helpers.mjs';

const BROKEN = /NaN|undefined|Infinity|\[object/;
const alone = def => {
  const at = def.g.pins;
  const x = 8 - Math.min(0, ...at.map(p => p[0]), Math.floor(def.g.body.x));
  const y = 8 - Math.min(0, ...at.map(p => p[1]), Math.floor(def.g.body.y));
  return addPart(newDoc(x + 60, y + 60), cat, def.id, x, y);
};

for (const def of cat.byId.values())
  test(def.id, () => {
    const doc = alone(def),
      part = doc.parts[0];
    for (const rot of [0, 90, 180, 270]) {
      const turned = { ...doc, parts: [{ ...part, rot }] };
      const r = bodyRect(turned.parts[0], cat);
      assert.ok(r.x1 > r.x0 && r.y1 > r.y0, 'body');
      assert.doesNotMatch(svg(turned, cat, {}), BROKEN, `board at ${rot}`);
    }
    assert.doesNotMatch(schematic(doc, cat), BROKEN, 'schematic');
    assert.doesNotMatch(stepFile(doc, cat), BROKEN, 'STEP');
    assert.ok(glb(buildScene(doc, cat)).length > 100, '3D');
    explain(doc, cat, part.ref);
  });
