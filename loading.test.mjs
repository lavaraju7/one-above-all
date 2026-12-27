import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { beats } from './beats.js';
import { byCloseness, createSceneQueue, scenesAt } from './loading.js';

const indexOf = (id) => beats.findIndex((beat) => beat.id === id);

/** A queue whose downloads finish when the test says so. */
function fakeQueue() {
  const downloads = new Map();
  const errors = [];
  const load = (name) => new Promise((resolve, reject) => { downloads.set(name, { resolve, reject }); });
  const settle = () => new Promise((resolve) => { setImmediate(resolve); });
  return { queue: createSceneQueue(beats, load, (error) => errors.push(error)), downloads, errors, settle };
}

test('every beat names scenes that exist', () => {
  for (const { id, scenes } of beats) {
    assert.ok(scenes?.length, id);
    for (const name of scenes) assert.ok(existsSync(new URL(`./models/${name}.glb`, import.meta.url)), name);
  }
});

test('at a beat only its own scenes are needed, on the way both ends are', () => {
  assert.deepEqual(scenesAt(beats, indexOf('phone')), ['city']);
  assert.deepEqual(scenesAt(beats, indexOf('book') + 0.5), ['sitting-room', 'work-room']);
  assert.deepEqual(scenesAt(beats, beats.length - 1), ['new-room', 'city']);
  assert.ok(scenesAt(beats, 0).includes('tv-room'));
});

test('the closest scene comes first, and the one ahead before the one behind', () => {
  assert.equal(byCloseness(beats, indexOf('phone'))[0], 'city');
  const order = byCloseness(beats, indexOf('tools'));
  assert.deepEqual(order.slice(0, 3), ['work-room', 'bedroom', 'sitting-room']);
  assert.equal(new Set(order).size, new Set(beats.flatMap(({ scenes }) => scenes)).size);
});

test('jumping ahead starts that scene at once, and nothing is downloaded twice', async () => {
  const { queue, downloads, settle } = fakeQueue();
  let position = 0;
  const all = queue.fetchAll(() => position);
  assert.equal(downloads.size, 1);
  position = indexOf('phone');
  queue.fetchFor(position);
  assert.ok(downloads.has('city'));
  assert.equal(queue.isReady(position), false);
  downloads.get('city').resolve();
  await settle();
  assert.equal(queue.isReady(position), true);
  const city = downloads.get('city');
  while (downloads.size < byCloseness(beats, 0).length) {
    for (const { resolve } of downloads.values()) resolve();
    await settle();
  }
  for (const { resolve } of downloads.values()) resolve();
  await all;
  assert.equal(downloads.get('city'), city);
});

test('a scene that fails is reported and does not hold up the story', async () => {
  const { queue, downloads, errors, settle } = fakeQueue();
  queue.fetchFor(indexOf('phone'));
  downloads.get('city').reject(new Error('offline'));
  await settle();
  assert.equal(errors.length, 1);
  assert.equal(queue.isReady(indexOf('phone')), true);
});
