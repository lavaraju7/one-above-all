import test from 'node:test';
import assert from 'node:assert/strict';
import { ease, handoff, lerp, positionAt } from './motion.js';

test('maps a scroll point to a fractional scene index', () => {
  const centres = [100, 200, 400];
  assert.equal(positionAt(centres, 0), 0);
  assert.equal(positionAt(centres, 100), 0);
  assert.equal(positionAt(centres, 150), 0.5);
  assert.equal(positionAt(centres, 300), 1.5);
  assert.equal(positionAt(centres, 999), 2);
});

test('interpolates and eases between poses', () => {
  assert.equal(lerp(2, 4, 0.5), 3);
  assert.deepEqual([ease(0), ease(0.5), ease(1)], [0, 0.5, 1]);
});

test('shrinks the old model away before growing the new one', () => {
  assert.deepEqual(handoff(0), { isNext: false, scale: 1 });
  assert.deepEqual(handoff(0.5), { isNext: true, scale: 0 });
  assert.deepEqual(handoff(1), { isNext: true, scale: 1 });
});
