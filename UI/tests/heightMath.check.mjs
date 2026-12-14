// Run: node --experimental-strip-types UI/tests/heightMath.check.mjs
import assert from 'node:assert/strict';
import { heightToPos, posToHeight, snapHeight, stepHeight, withHeight, storeys, MAX_HEIGHT_M } from '../src/mods/components/DimensionEditor/heightMath.ts';

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

// Boundary values map to the bend points and back.
close(heightToPos(0), 0, 'pos 0');
close(heightToPos(30), 0.5, 'pos 30');
close(heightToPos(150), 0.75, 'pos 150');
close(heightToPos(830), 1, 'pos 830');
close(posToHeight(0), 0, 'height 0');
close(posToHeight(0.5), 30, 'height 30');
close(posToHeight(0.75), 150, 'height 150');
close(posToHeight(1), 830, 'height 830');
// Outside the range clamps.
assert.equal(heightToPos(-5), 0); assert.equal(heightToPos(900), 1);
assert.equal(posToHeight(-1), 0); assert.equal(posToHeight(2), MAX_HEIGHT_M);

// Round trip for every whole metre, and monotonic.
let last = -1;
for (let m = 0; m <= MAX_HEIGHT_M; m++) {
  const u = heightToPos(m);
  close(posToHeight(u), m, `round trip ${m}`);
  assert.ok(u >= last, `monotonic at ${m}`);
  last = u;
}
// Snapping: 1 m, 5 m, 10 m.
assert.equal(snapHeight(12.4), 12); assert.equal(snapHeight(33), 35); assert.equal(snapHeight(154), 150);
assert.equal(snapHeight(156), 160); assert.equal(snapHeight(829), 830); assert.equal(snapHeight(-3), 0);
// Steps change at the bends.
assert.equal(stepHeight(10, 1), 1); assert.equal(stepHeight(30, 1), 5); assert.equal(stepHeight(30, -1), 1);
assert.equal(stepHeight(150, 1), 10); assert.equal(stepHeight(150, -1), 5);
// Push rule keeps min <= max, and a pushed end stays where it was pushed.
assert.deepEqual(withHeight([10, 20], 0, 40), [40, 40]);
assert.deepEqual(withHeight([10, 20], 1, 5), [5, 5]);
assert.deepEqual(withHeight([0, 830], 0, 2000), [830, 830]);
// Storeys: about 3 m each, at least one.
assert.equal(storeys(0), 1); assert.equal(storeys(9), 3); assert.equal(storeys(100), 33);
console.log('height maths: all checks passed');

// ---- scene ----
import { MAX_HEIGHT_M as SCENE_MAX, chooseZoom, chooseStep, pickLandmarks, buildScene } from '../src/mods/components/DimensionEditor/heightScene.ts';
assert.equal(chooseZoom(0, 10), 12); assert.equal(chooseZoom(0, 100), 192); assert.equal(chooseZoom(0, 830), 48); assert.equal(chooseZoom(400, 830), 830);
assert.equal(chooseZoom(30, 830), 96); // Any max: 1.5 x min, at least 24
assert.equal(chooseStep(2), 20);
assert.ok(pickLandmarks(12, 8).some(r => r.id == 'person'));
assert.ok(pickLandmarks(830, 0.25).length <= 4);
const names = { person: 'P', house: 'H', tenStorey: 'T', bigBen: 'B', eiffel: 'E', cn: 'C', burj: 'J' };
const input = (minM, maxM) => ({ minM, maxM, lotLarge: { w: 48, d: 48 }, lotSmall: { w: 8, d: 8 }, setbacks: { left: 2, right: 2, front: 0, rear: 4 }, fmt: m => m + ' m', anyText: 'Any', streetText: 'street', names });
for (const [a, b] of [[0, 830], [0, 0], [10, 10], [30, 100], [330, 830], [830, 830], [7, 33]]) {
  const sc = buildScene(input(a, b));
  assert.ok(sc.shapes.length > 20, `shapes at ${a}-${b}`);
  for (const s of sc.shapes) if (s.kind == 'poly') for (const p of s.pts) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), `finite at ${a}-${b}`);
}

// Geometry: every label box and shape lies inside the picture's box, in metric and imperial, and axis labels fit their column.
import { SCENE_W, SCENE_H } from '../src/mods/components/DimensionEditor/heightScene.ts';
const units = {
  metric: { fmt: m => m + ' m', axis: m => String(m) },
  imperial: { fmt: m => Math.round(m * 3.28084).toLocaleString('en-US') + ' ft', axis: m => Math.round(m * 3.28084).toLocaleString('en-US') },
};
const longNames = { person: 'Person', house: 'House', tenStorey: '10-storey building', bigBen: 'Big Ben', eiffel: 'Eiffel Tower', cn: 'CN Tower', burj: 'Burj Khalifa' };
for (const [unit, u] of Object.entries(units)) {
  for (const [a, b] of [[0, 10], [20, 100], [330, 830], [0, 830], [0, 0], [830, 830]]) {
    const sc = buildScene({ ...input(a, b), fmt: u.fmt, fmtAxis: u.axis, names: longNames });
    const where = `${unit} ${a}-${b}`;
    for (const l of sc.labels) {
      const h = Math.ceil(l.size * 1.2);
      assert.ok(l.x >= 0 && l.x + l.w <= SCENE_W && l.y >= 0 && l.y + h <= SCENE_H, `label "${l.text}" inside the box at ${where}`);
      // Right-aligned axis labels must be wide enough for their text (about 0.58 x the font size per character).
      if (l.align == 'right') assert.ok(l.text.length * l.size * 0.58 <= l.w, `axis label "${l.text}" fits its column at ${where}`);
    }
    for (const s of sc.shapes) {
      const pts = s.kind == 'poly' ? s.pts : [[s.cx - s.r, s.cy - s.r], [s.cx + s.r, s.cy + s.r]];
      for (const p of pts) assert.ok(p[0] >= 0 && p[0] <= SCENE_W && p[1] >= 0 && p[1] <= SCENE_H, `shape point ${p} inside the box at ${where}`);
    }
  }
}
console.log('height scene: all checks passed');

assert.equal(SCENE_MAX, MAX_HEIGHT_M); // the scene's copy of the cap matches the slider's
console.log('height cap: scene and slider agree');
