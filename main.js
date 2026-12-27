import { beats } from './beats.js';
import { positionAt } from './motion.js';
import { products } from './products.js';
import { storyHtml } from './story.js';

const story = document.querySelector('#story');
story.innerHTML = storyHtml(beats, products);
const sections = [...story.children];

const getPosition = () => positionAt(
  sections.map((section) => section.offsetTop + section.offsetHeight / 2),
  window.scrollY + window.innerHeight / 2,
);

let stage = null;
const buttonFor = (id) => story.querySelector(`[data-act="${id}"]`);

// A button plays its moment in the scene first, then opens the site. Without the scene it is a plain link.
story.addEventListener('click', (event) => {
  const button = event.target.closest('[data-act]');
  const isNewTabClick = event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey;
  if (!button || !stage || isNewTabClick) return;
  event.preventDefault();
  stage.perform(button.dataset.act).then(() => window.location.assign(button.href));
});

// Coming back with the browser's back button restores the page as it was left: start the moment over.
window.addEventListener('pageshow', () => stage?.reset());

// Loaded on demand: if three.js or a model fails, the words and links still work.
import('./stage.js')
  .then(({ mountStage }) =>
    mountStage(document.querySelector('#stage'), beats, getPosition, (id) => buttonFor(id)?.click()))
  .then((mounted) => { stage = mounted; })
  .catch((error) => console.error('Could not show the 3D scene', error));
