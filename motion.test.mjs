import test from 'node:test';
import assert from 'node:assert/strict';
import { along, busRide, ease, fitDistance, journey, lerp, lerpAngle, positionAt } from './motion.js';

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

test('follows a path through its corners', () => {
  const path = [[0, 0], [3, 0], [3, 1]];
  assert.deepEqual(along(path, 0.5), { x: 2, z: 0, heading: Math.PI / 2, travelled: 2 });
  assert.deepEqual(along(path, 1), { x: 3, z: 1, heading: 0, travelled: 4 });
});

test('walks between places, standing still at both ends', () => {
  const from = { at: [0, 0] };
  const to = { at: [10, 0] };
  assert.equal(journey(from, to, 0).walking, 0);
  assert.equal(journey(from, to, 1).x, 10);
  assert.equal(journey(from, to, 0.5).walking, 1);
});

test('does not walk when both beats are in the same place', () => {
  assert.equal(journey({ at: [40, 1] }, { at: [40, 1] }, 0.5).walking, 0);
});

test('turns the short way round', () => {
  assert.ok(Math.abs(lerpAngle(3, -3, 0.5) - Math.PI) < 1e-9);
});

test('gets on before the bus leaves and off after it stops', () => {
  const stop = { pose: 'stand' };
  const seat = { by: 'bus', pose: 'sit' };
  const city = { by: 'bus', pose: 'sad' };
  assert.deepEqual(busRide(stop, seat, 0), { aboard: 0, drive: 0, leaving: 0 });
  assert.deepEqual(busRide(stop, seat, 0.3), { aboard: 1, drive: 0, leaving: 0 });
  assert.deepEqual(busRide(seat, city, 0.5), { aboard: 1, drive: busRide(seat, city, 0.5).drive, leaving: 0 });
  assert.deepEqual(busRide(seat, city, 0.56), { aboard: 1, drive: 1, leaving: 0 });
  assert.deepEqual(busRide(seat, city, 1), { aboard: 0, drive: 1, leaving: 1 });
});

test('backs the camera off until the frame fits both ways', () => {
  const view = { usableWidth: 1, usableHeight: 1, fovDegrees: 90 };
  assert.ok(Math.abs(fitDistance({ width: 2, height: 2 }, { ...view, aspect: 1 }) - 1) < 1e-9);
  assert.ok(Math.abs(fitDistance({ width: 2, height: 2 }, { ...view, aspect: 0.5 }) - 2) < 1e-9);
});
