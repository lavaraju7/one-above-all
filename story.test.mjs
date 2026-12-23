import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { intro, products } from './products.js';
import { buildScenes, linksFor, storyHtml } from './story.js';
import { demos } from './demo-content.js';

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
  assert.equal(scenes.filter((scene) => scene.links.length).length, products.length * 2);
});

test('every product has a demo with real screen files, and live links are https', () => {
  for (const product of products) {
    const demo = demos[product.slug];
    assert.ok(demo?.screens.length, product.slug);
    for (const { file } of demo.screens) {
      assert.ok(existsSync(new URL(`./demos/${product.slug}/${file}.webp`, import.meta.url)), `${product.slug}/${file}`);
    }
    assert.equal(linksFor(product)[0].url, `./demo.html?p=${product.slug}`);
    if (product.url) assert.equal(new URL(product.url).protocol, 'https:');
  }
});

test('renders one section per scene and escapes the words', () => {
  const html = storyHtml([{ ...scenes[0], title: '<b>' }, ...scenes.slice(1)]);
  assert.equal(html.match(/<section/g).length, scenes.length);
  assert.ok(html.includes('<h1>&lt;b&gt;</h1>'));
});
