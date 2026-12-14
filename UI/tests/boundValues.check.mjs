// Run: node --experimental-strip-types UI/tests/boundValues.check.mjs
import assert from 'node:assert/strict';
import { openIfNegative, minMetresToCells, maxMetresToCells } from '../src/mods/hooks/boundValues.ts';
import { GRIP_HIT_REM, GRIP_NUDGE_REM, GRIP_BAR_THICK_REM, nudgeClearsHitArea } from '../src/mods/components/DimensionEditor/gripGeometry.ts';

// Any negative end is open (-1 sentinel, and the -8 older editors saved).
assert.equal(openIfNegative(-1), undefined);
assert.equal(openIfNegative(-8), undefined);
assert.equal(openIfNegative(0), 0);
assert.equal(openIfNegative(24), 24);

// 9 to 23 m permits only 2-cell lots: min rounds up, max rounds down.
assert.equal(minMetresToCells(9, 8), 2);
assert.equal(maxMetresToCells(23, 8), 2);
assert.equal(minMetresToCells(16, 8), 2);
assert.equal(maxMetresToCells(16, 8), 2);
// 9 to 15 m has no whole-cell size: ceil(min) > floor(max).
assert.ok(minMetresToCells(9, 8) > maxMetresToCells(15, 8));

// The nudged max bar lies completely outside the min knob's hit area, so it can be grabbed on its own.
assert.ok(nudgeClearsHitArea());
assert.ok(GRIP_NUDGE_REM - GRIP_BAR_THICK_REM / 2 >= GRIP_HIT_REM / 2);
assert.equal(nudgeClearsHitArea(14), false); // the old 14rem nudge did not
console.log('bound values and grip geometry: all checks passed');
