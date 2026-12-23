import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { intro, products } from './products.js';
import { buildScenes, storyHtml } from './story.js';

const scenes = buildScenes(intro, products);

test('every scene has words, a model file and a complete pose', () => {
  for (const { title, text, model, pose } of scenes) {
    assert.ok(title && text, title);
    assert.ok(existsSync(new URL(model, import.meta.url)), model);
    for (const key of ['open', 'turn', 'distance', 'lookY', 'shiftX', 'shiftY']) {
      assert.ok(Number.isFinite(pose[key]), `${title}: ${key}`);
    }
    assert.ok(pose.open >= 0 && pose.open <= 1, title);
    assert.match(pose.colour, /^#[0-9a-f]{6}$/);
  }
});

test('each product is linked from its first and last screen', () => {
  const links = scenes.filter((scene) => scene.link);
  assert.equal(links.length, products.length * 2);
  assert.ok(links.every(({ link }) => new URL(link.url).protocol === 'https:'));
});

test('renders one section per scene and escapes the words', () => {
  const html = storyHtml([{ ...scenes[0], title: '<b>' }, ...scenes.slice(1)]);
  assert.equal(html.match(/<section/g).length, scenes.length);
  assert.ok(html.includes('<h1>&lt;b&gt;</h1>'));
});
