import { positionAt } from './motion.js';
import { intro, products } from './products.js';
import { buildScenes, storyHtml } from './story.js';

const scenes = buildScenes(intro, products);
const story = document.querySelector('#story');
story.innerHTML = storyHtml(scenes);
const sections = [...story.children];

const getPosition = () => positionAt(
  sections.map((section) => section.offsetTop + section.offsetHeight / 2),
  window.scrollY + window.innerHeight / 2,
);

// Loaded on demand: if three.js or a model fails, the words and links still work.
import('./stage.js')
  .then(({ mountStage }) => mountStage(document.querySelector('#stage'), scenes, getPosition))
  .catch((error) => console.error('Could not show the 3D scene', error));
