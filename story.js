// Turns the site content into an ordered list of screens. No DOM or three.js here.
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);

/** One scene per screen: its words, the model on show and the pose. The intro shows the first product. */
export function buildScenes(intro, products) {
  const chapters = products.flatMap(({ name, url, model, chapters }) =>
    chapters.map((chapter, index) => ({
      ...chapter,
      model,
      // The first and last screen of a product link to it.
      link: index === 0 || index === chapters.length - 1 ? { url, label: `Open ${name}` } : null,
    })));
  return [{ ...intro, model: products[0].model, link: null }, ...chapters];
}

function sceneHtml({ title, text, link, pose }, index) {
  const side = pose.shiftX > 0 ? 'left' : pose.shiftX < 0 ? 'right' : 'centre';
  const heading = index === 0 ? 'h1' : 'h2';
  const button = link ? `<a class="button" href="${escapeHtml(link.url)}">${escapeHtml(link.label)}</a>` : '';
  return `<section class="scene ${side}">
    <div class="copy"><${heading}>${escapeHtml(title)}</${heading}><p>${escapeHtml(text)}</p>${button}</div>
  </section>`;
}

export const storyHtml = (scenes) => scenes.map(sceneHtml).join('');
