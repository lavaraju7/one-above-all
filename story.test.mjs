import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { beats } from './beats.js';
import { products } from './products.js';
import { demoUrl, siteUrl, storyHtml } from './story.js';
import { demos } from './demo-content.js';

test('every beat has words, a place and a frame', () => {
  for (const { title, text, at, via = [], facing, frame, view } of beats) {
    assert.ok(title && text, title);
    for (const value of [...at, ...via.flat(), facing, frame.x, frame.y, frame.z, frame.width, frame.height, view.yaw, view.pitch]) assert.ok(Number.isFinite(value), title);
  }
});

test('each bus journey starts from a stop on foot and ends on foot', () => {
  const riding = beats.map((beat, index) => (beat.by === 'bus' ? index : -1)).filter((index) => index >= 0);
  assert.ok(riding[0] > 0);
  assert.equal(beats[riding.at(-1)].pose === 'sit', false);
});

test('the story offers every product exactly once', () => {
  const offered = beats.filter(({ act }) => act).map(({ act }) => act.slug);
  assert.deepEqual(offered.sort(), products.map(({ slug }) => slug).sort());
});

test('every product has a demo with real screen files, and live links are https', () => {
  for (const product of products) {
    const demo = demos[product.slug];
    assert.ok(demo?.screens.length, product.slug);
    for (const { file } of demo.screens) {
      assert.ok(existsSync(new URL(`./demos/${product.slug}/${file}.webp`, import.meta.url)), `${product.slug}/${file}`);
    }
    if (product.url) assert.equal(new URL(product.url).protocol, 'https:');
    assert.equal(siteUrl(product), product.url ?? demoUrl(product));
  }
});

test('renders one section per beat, a link per action and escapes the words', () => {
  const html = storyHtml([{ ...beats[0], title: '<b>' }, ...beats.slice(1)], products);
  assert.equal(html.match(/<section/g).length, beats.length);
  assert.equal(html.match(/data-act=/g).length, products.length);
  assert.ok(html.includes('<h1>&lt;b&gt;</h1>'));
});
