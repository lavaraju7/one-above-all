// One page for every demo: demo.html?p=<slug>
import { demos } from './demo-content.js';
import { products } from './products.js';
import { demoHtml } from './story.js';

const slug = new URLSearchParams(location.search).get('p');
const product = products.find((item) => item.slug === slug);
const main = document.querySelector('#demo');

if (!product) {
  location.replace('./');
} else {
  document.title = `${product.name} demo — One Above All`;
  main.innerHTML = demoHtml(product, demos[slug]);

  const tabs = [...main.querySelectorAll('nav button')];
  const figures = [...main.querySelectorAll('figure')];
  const show = (index) => {
    figures.forEach((figure, i) => { figure.hidden = i !== index; });
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
  };
  tabs.forEach((tab, index) => tab.addEventListener('click', () => show(index)));
  // Clicking a screen moves to the next one.
  figures.forEach((figure, index) => figure.addEventListener('click', () => show((index + 1) % figures.length)));
  show(0);
}
