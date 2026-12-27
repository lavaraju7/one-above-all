// Turns the story and the products into HTML. No DOM or three.js here.
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);

export const demoUrl = ({ slug }) => `./demo.html?p=${slug}`;

/** Where opening a product takes you: the live app, or its demo here if there is none. */
export const siteUrl = (product) => product.url ?? demoUrl(product);

export function demoHtml(product, { summary, note, screens }) {
  const live = product.url ? `<p><a class="live" href="${escapeHtml(product.url)}">Open the live app</a></p>` : '';
  const tabs = screens.map(({ title }) => `<button type="button">${escapeHtml(title)}</button>`).join('');
  const figures = screens.map(({ file, title, caption }) => `<figure>
      <img src="./demos/${escapeHtml(product.slug)}/${escapeHtml(file)}.webp" alt="${escapeHtml(`${product.name}: ${title}`)}">
      <figcaption>${escapeHtml(caption)}</figcaption>
    </figure>`).join('');
  return `<h1>${escapeHtml(product.name)}</h1><p>${escapeHtml(summary)}</p>
    ${note ? `<p><strong>${escapeHtml(note)}</strong></p>` : ''}${live}
    <nav aria-label="Screens">${tabs}</nav>${figures}`;
}

function actionsHtml({ id, act }, products) {
  const product = products.find(({ slug }) => slug === act.slug);
  const demo = product.url
    ? `<a class="button quiet" href="${escapeHtml(demoUrl(product))}">See the demo</a>`
    : '';
  return `<p class="from">${escapeHtml(product.name)}</p>
    <a class="button" data-act="${escapeHtml(id)}" href="${escapeHtml(siteUrl(product))}">${escapeHtml(act.label)}</a>${demo}`;
}

const allHtml = (products) => `<ul class="all">${products.map((product) =>
  `<li><a href="${escapeHtml(siteUrl(product))}">${escapeHtml(product.name)}</a></li>`).join('')}</ul>`;

function beatHtml(beat, index, products) {
  const heading = index === 0 ? 'h1' : 'h2';
  return `<section class="scene">
    <div class="copy"><${heading}>${escapeHtml(beat.title)}</${heading}><p>${escapeHtml(beat.text)}</p>
    ${beat.act ? actionsHtml(beat, products) : ''}${beat.showsAll ? allHtml(products) : ''}</div>
  </section>`;
}

export const storyHtml = (beats, products) => beats.map((beat, index) => beatHtml(beat, index, products)).join('');
