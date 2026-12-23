// Full-screen 3D stage. Knows nothing about any particular product: it shows the scene's model,
// and a model opens by playing whatever animations it was exported with.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ease, handoff, lerp } from './motion.js';

const NARROW_ASPECT = 0.9;
// On a narrow screen the model sits above the words, further from the camera.
const NARROW_SHIFT_Y = -0.18;
const NARROW_DISTANCE_SCALE = 1.65;
const FOLLOW_RATE = 6;
const SWAY_RADIANS = 0.15;
const RADIANS_PER_PIXEL = 0.01;

async function loadModel(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const actions = gltf.animations.map((clip) => {
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();
    return action;
  });
  const duration = Math.max(0, ...gltf.animations.map((clip) => clip.duration));
  const setOpen = (amount) => {
    for (const action of actions) action.time = amount * duration;
    mixer.update(0);
  };
  return { object: gltf.scene, setOpen };
}

/** getPosition returns the fractional index of the scene the reader is on. */
export async function mountStage(canvas, scenes, getPosition) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const turntable = new THREE.Group();
  scene.add(turntable);

  const urls = [...new Set(scenes.map(({ model }) => model))];
  const models = new Map(await Promise.all(urls.map(async (url) => [url, await loadModel(url)])));
  for (const { object } of models.values()) turntable.add(object);
  const colours = scenes.map(({ pose }) => new THREE.Color(pose.colour));

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  let dragFrom = null;
  let dragTurn = 0;
  window.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('a, .copy')) dragFrom = event.clientX;
  });
  window.addEventListener('pointermove', (event) => {
    if (dragFrom === null) return;
    dragTurn += (event.clientX - dragFrom) * RADIANS_PER_PIXEL;
    dragFrom = event.clientX;
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { dragFrom = null; });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timer = new THREE.Timer();
  let position = getPosition();

  renderer.setAnimationLoop((timestamp) => {
    timer.update(timestamp);
    const seconds = Math.min(timer.getDelta(), 0.1);
    // Reduced motion: cut between chapters instead of flying between them.
    position = reducedMotion.matches
      ? Math.round(getPosition())
      : lerp(position, getPosition(), 1 - Math.exp(-FOLLOW_RATE * seconds));

    const index = Math.min(Math.floor(position), scenes.length - 2);
    const t = ease(Math.min(Math.max(position - index, 0), 1));
    const from = scenes[index].pose;
    const to = scenes[index + 1].pose;
    const at = (key) => lerp(from[key], to[key], t);

    const changesModel = scenes[index].model !== scenes[index + 1].model;
    const { isNext, scale } = changesModel ? handoff(t) : { isNext: false, scale: 1 };
    const shown = scenes[isNext ? index + 1 : index].model;
    for (const [url, model] of models) model.object.visible = url === shown;
    // While models swap, each keeps its own pose's opening.
    models.get(shown).setOpen(changesModel ? (isNext ? to : from).open : at('open'));
    turntable.scale.setScalar(scale);

    const sway = reducedMotion.matches ? 0 : Math.sin(timestamp / 1400) * SWAY_RADIANS;
    turntable.rotation.y = at('turn') + dragTurn + sway;
    scene.background.lerpColors(colours[index], colours[index + 1], t);

    const narrow = camera.aspect < NARROW_ASPECT;
    const distance = at('distance') * (narrow ? NARROW_DISTANCE_SCALE : 1);
    const lookY = at('lookY');
    camera.position.set(0, lookY + distance * 0.11, distance);
    camera.lookAt(0, lookY, 0);
    const { clientWidth: width, clientHeight: height } = canvas;
    const shiftX = narrow ? 0 : at('shiftX');
    const shiftY = narrow ? NARROW_SHIFT_Y : at('shiftY');
    camera.setViewOffset(width, height, -shiftX * width, -shiftY * height, width, height);

    renderer.render(scene, camera);
  });
}
