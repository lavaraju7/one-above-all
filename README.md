# One Above All

A story you scroll through: a boy walks past a TV, a book on a table, a toolbox, a microphone, a new city and the room he finds there, and each one opens one of our products. Plain HTML, CSS and JavaScript with three.js (from a CDN); no build step.

- Run: `npm start`, then open http://localhost:4180
- Test: `npm test`
- Add a product: add it to `products.js`, its demo to `demo-content.js`, and a moment to `beats.js` (where the boy goes, what the camera shows, what can be clicked). A new thing to click also needs placing in `stage.js`.

## Demos

Every product has a walkthrough at `demo.html?p=<slug>`: screens go in `demos/<slug>/`, words in `demo-content.js`.

## 3D scenes

Everything is built by Python scripts in `blender/` from free (CC0) assets kept in `.assets/`, which git ignores.
Run each as `blender --background --python blender/<script>.py`:

1. `python blender/fetch_assets.py` (plain Python) downloads furniture, textures and the sky from Poly Haven.
2. For the boy, install the MPFB add-on in Blender and unpack the MakeHuman system assets into `.assets/human/pack`.
3. `boy.py`, `sky.py`, `things.py` (toolbox and suitcase) and `foliage.py` (pictures of leaves and grass).
4. `home.py -- <room>`, `bus.py` and `outside.py -- <country | city>`. Each works out its scene's light, which takes
   2 to 8 minutes. Add `preview` after the name for a quick still, or `surroundings` for the page's reflections
   (used for `sitting-room` and `city`).

`kit.py` holds what the scenes share. In the page, `stage.js` places the scenes and moves the camera, `rooms.js` shows
a scene with its baked light `loading.js` downloads the scene closest to the reader first and `boy.js` moves his skeleton. Positions in `beats.js` must match the scenes.

`journey.js` turns the beats into one performance (walking, sitting, handling the suitcase, the bus) and
`footsteps.js` plans where each foot lands. The bus door, steps and seat in `journey.js` must match `blender/bus.py`,
and its raised ground the rugs, paths and floors of the scenes.
