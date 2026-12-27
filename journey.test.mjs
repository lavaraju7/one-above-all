import test from 'node:test';
import assert from 'node:assert/strict';
import { beats } from './beats.js';
import { planWalk, walkAt } from './footsteps.js';
import { BUS_LEAVES_IN, busGone, createJourney } from './journey.js';

const journey = createJourney(beats);
const SAMPLES = 400;
const moments = (from, to, backwards) => Array.from({ length: (to - from) * SAMPLES + 1 }, (_, i) =>
  journey.stateAt(from + i / SAMPLES, backwards));
const LAST = beats.length - 1;
const isRiding = ({ isOnBus, pose }) => isOnBus && pose.from === 'sit' && pose.to === 'sit';
// The fastest anything should go at his natural pace, in metres a second.
const FASTEST = 3.2;
const beatIndex = (id) => beats.findIndex((beat) => beat.id === id);

test('walks from one place to another and faces the right way', () => {
  const plan = planWalk([[0, 0], [3, 0], [3, 2]], 0, 1);
  const [start, end] = [walkAt(plan, 0), walkAt(plan, 1)];
  assert.ok(Math.hypot(start.x, start.z) < 0.02 && Math.abs(start.facing) < 0.01);
  assert.ok(Math.hypot(end.x - 3, end.z - 2) < 0.02 && Math.abs(end.facing - 1) < 0.01);
});

test('a foot on the ground never slides', () => {
  const all = moments(0, LAST);
  let worst = 0;
  all.slice(1).forEach((now, i) => now.feet.forEach((foot, side) => {
    const before = all[i].feet[side];
    // Between two beats a tiny shuffle from one plan to the next is fine. On the moving bus his feet travel with it.
    if (!foot.isDown || !before.isDown || isRiding(now) || isRiding(all[i]) || (i + 1) % SAMPLES === 0) return;
    worst = Math.max(worst, Math.hypot(foot.x - before.x, foot.z - before.z));
  }));
  assert.ok(worst < 1e-6, `slid ${worst}`);
});

for (const [name, backwards] of [['on', 0], ['back', 1]]) {
  test(`nothing jumps when scrolling ${name}`, () => {
    const all = moments(0, LAST, backwards);
    all.slice(1).forEach((now, i) => {
      const before = all[i];
      if (isRiding(now) || isRiding(before)) return;
      const seconds = journey.secondsAt(i / SAMPLES) / SAMPLES;
      for (const key of ['suitcase', null]) {
        const [a, b] = key ? [before[key], now[key]] : [before, now];
        const moved = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        assert.ok(moved / seconds < FASTEST, `${key ?? 'he'} goes ${(moved / seconds).toFixed(1)} m/s at ${((i + 1) / SAMPLES).toFixed(3)}`);
      }
    });
  });
}

test('the suitcase only moves in his hand or on the bus', () => {
  const all = moments(0, LAST);
  all.slice(1).forEach((now, i) => {
    const [a, b] = [all[i].suitcase, now.suitcase];
    const isMoving = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 1e-6;
    if (isMoving) assert.ok(now.hold?.amount > 0.98 || isRiding(now) || isRiding(all[i]), `moves alone at ${(i + 1) / SAMPLES}`);
  });
});

test('gets on before the bus leaves and off after it stops', () => {
  const ride = beatIndex('ride');
  const boarding = moments(ride - 1, ride);
  const [startX] = [boarding[0].busX];
  for (const { busX, pose } of boarding) if (busX > startX + 0.01) assert.equal(pose.from, 'sit');
  const alighting = moments(ride, ride + 1);
  const seated = alighting.filter(({ driving }) => driving > 0);
  assert.ok(seated.every(({ pose }) => pose.from === 'sit'));
  // It waits until he is out of its way.
  assert.ok(alighting.some(({ hasBusLeft }) => hasBusLeft));
  assert.ok(alighting.every(({ hasBusLeft, z }) => !hasBusLeft || z > -3));
});

test('the bus drives off gently and gets out of sight', () => {
  assert.equal(busGone(0), 0);
  assert.ok(busGone(1) < 1.5);
  assert.ok(busGone(BUS_LEAVES_IN) > 40);
});
