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

// Room left comes from the MIN setbacks only. Smallest lot 24 x 8 m, min left/right 4, min front/rear 2: room 16 x 4.
let r = roomLeft({ w: 24, d: 8 }, { ...base, left: [4, 4], right: [4, 4], rear: [2, 2], front: [2, 2] });
assert.equal(r.w, 16); assert.equal(r.h, 4); assert.equal(r.badX, false); assert.equal(r.badY, false);
// Front 3 and rear 2 on a depth of 8 leaves 3: warning on the depth only.
r = roomLeft({ w: 24, d: 8 }, { ...base, left: [4, 4], right: [4, 4], rear: [2, 2], front: [3, 3] });
assert.equal(r.h, 3); assert.equal(r.badY, true); assert.equal(r.badX, false);
// Large maximums with no minimums never warn, and neither do Any minimums.
r = roomLeft({ w: 24, d: 8 }, { ...base, left: [0, 40], right: [0, 40], rear: [0, 40], front: [0, 40] });
assert.equal(r.badX, false); assert.equal(r.badY, false);
r = roomLeft({ w: 24, d: 8 }, base);
assert.equal(r.badX, false); assert.equal(r.badY, false);
// Whole metres survive a round trip through the display unit (the tab stores whole metres).
for (const perMetre of [3, 1 / 0.9144]) {
  for (let m = 0; m <= 48; m++) {
    const shown = Math.round(m * perMetre);
    assert.equal(Math.round(shown / perMetre), m, `m=${m} perMetre=${perMetre}`);
  }
}
console.log('setback maths: all checks passed');
