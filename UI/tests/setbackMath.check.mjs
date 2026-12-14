// Run: node --experimental-strip-types UI/tests/setbackMath.check.mjs
import assert from 'node:assert/strict';
import { withSetback, roomLeft, ANY_MAX } from '../src/mods/components/DimensionEditor/setbackMath.ts';

const base = { rear: [0, ANY_MAX], front: [0, ANY_MAX], left: [0, ANY_MAX], right: [0, ANY_MAX] };
const CAP = 48;

// Min pushes max along, and a pushed max stays put when the min comes back in.
let s = withSetback({ ...base, left: [2, 5] }, 'left', 0, 8, CAP);
assert.deepEqual(s.left, [8, 8]);
s = withSetback(s, 'left', 0, 3, CAP);
assert.deepEqual(s.left, [3, 8]);
// Max pushes min down.
assert.deepEqual(withSetback({ ...base, left: [6, 9] }, 'left', 1, 4, CAP).left, [4, 4]);
// Cap: a max at the lot size is Any, a min past it is held at the cap, negatives clamp to 0.
assert.deepEqual(withSetback(base, 'rear', 1, 48, CAP).rear, [0, ANY_MAX]);
assert.deepEqual(withSetback(base, 'rear', 0, 60, CAP).rear, [48, ANY_MAX]);
assert.deepEqual(withSetback(base, 'rear', 0, -3, CAP).rear, [0, ANY_MAX]);

// Room left on a 24 x 32 m lot with max setbacks.
let r = roomLeft({ w: 24, d: 32 }, { ...base, left: [0, 10], right: [0, 11], rear: [0, 10], front: [0, 10] });
assert.equal(r.w, 3); assert.equal(r.h, 12); assert.equal(r.badX, true); assert.equal(r.badY, false);
// Exactly 4 m is fine, an open maximum never warns.
r = roomLeft({ w: 24, d: 32 }, { ...base, left: [0, 10], right: [0, 10], rear: [0, 5], front: [0, 5] });
assert.equal(r.badX, false);
r = roomLeft({ w: 24, d: 32 }, { ...base, left: [0, 30], right: [0, ANY_MAX] });
assert.equal(r.badX, false);
// Whole metres survive a round trip through the display unit (the tab stores whole metres).
for (const perMetre of [3, 1 / 0.9144]) {
  for (let m = 0; m <= 48; m++) {
    const shown = Math.round(m * perMetre);
    assert.equal(Math.round(shown / perMetre), m, `m=${m} perMetre=${perMetre}`);
  }
}
console.log('setback maths: all checks passed');
