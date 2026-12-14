// Run: node --experimental-strip-types UI/tests/anyNumberText.check.mjs
import assert from 'node:assert/strict';
import { parseFieldText, rightClickValue } from '../src/mods/atoms/anyNumberText.ts';

assert.equal(parseFieldText(''), 'any');
assert.equal(parseFieldText('   '), 'any');
assert.equal(parseFieldText('abc'), 'any');
assert.equal(parseFieldText('0'), 0);
assert.equal(parseFieldText('00'), 0);
assert.equal(parseFieldText('12'), 12);
assert.equal(parseFieldText('1x2'), 12);
assert.equal(parseFieldText('-3'), 3);
assert.equal(rightClickValue('low', 0, 99), 0);
assert.equal(rightClickValue('high', 0, 99), 99);
assert.equal(rightClickValue('high', 0, 830), 830);
console.log('any-number text: all checks passed');
