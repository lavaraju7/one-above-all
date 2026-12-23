// Turns the site content into an ordered list of screens. No DOM or three.js here.
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);

/** Where a product can be seen: always its demo here, and the live app if it has one. */
export function linksFor({ slug, name, url }) {
  const demo = { url: `./demo.html?p=${slug}`, label: `See the ${name} demo` };
  return url ? [demo, { url, label: 'Open the live app' }] : [demo];
}

/** One scene per screen: its words, the model on show and the pose. The intro shows the first product. */
export function buildScenes(intro, products) {
  const chapters = products.flatMap((product) =>
    product.chapters.map((chapter, index) => ({
      ...chapter,
      model: product.model,
      // The first and last screen of a product link to it.
      links: index === 0 || index === product.chapters.length - 1 ? linksFor(product) : [],
    })));
  return [{ ...intro, model: products[0].model, links: [] }, ...chapters];
}

const linkHtml = ({ url, label }, index) =>
  `<a class="button${index ? ' quiet' : ''}" href="${escapeHtml(url)}">${escapeHtml(label)}</a>`;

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

function sceneHtml({ title, text, links, pose }, index) {
  const side = pose.shiftX > 0 ? 'left' : pose.shiftX < 0 ? 'right' : 'centre';
  const heading = index === 0 ? 'h1' : 'h2';
  const buttons = links.map(linkHtml).join('');
  return `<section class="scene ${side}">
    <div class="copy"><${heading}>${escapeHtml(title)}</${heading}><p>${escapeHtml(text)}</p>${buttons}</div>
  </section>`;
}

export const storyHtml = (scenes) => scenes.map(sceneHtml).join('');
