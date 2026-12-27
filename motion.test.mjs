import test from 'node:test';
import assert from 'node:assert/strict';
import { ease, fitDistance, lerp, lerpAngle, positionAt } from './motion.js';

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

test('turns the short way round', () => {
  assert.ok(Math.abs(lerpAngle(3, -3, 0.5) - Math.PI) < 1e-9);
});

test('backs the camera off until the frame fits both ways', () => {
  const view = { usableWidth: 1, usableHeight: 1, fovDegrees: 90 };
  assert.ok(Math.abs(fitDistance({ width: 2, height: 2 }, { ...view, aspect: 1 }) - 1) < 1e-9);
  assert.ok(Math.abs(fitDistance({ width: 2, height: 2 }, { ...view, aspect: 0.5 }) - 2) < 1e-9);
});
