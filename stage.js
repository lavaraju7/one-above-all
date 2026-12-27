// The full-screen 3D world: places the models, moves the boy and the camera as the reader scrolls,
// and plays what happens when something is clicked. The words and links live in the page.
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createBoy } from './boy.js';
import { along, busRide, clamp01, ease, fitDistance, journey, lerp, lerpAngle } from './motion.js';
import * as props from './props.js';
import { loadRoom } from './rooms.js';

// Unpacks the compressed models. Comes with three.js, at the version index.html asks for.
const DRACO_DECODER = new URL('../examples/jsm/libs/draco/gltf/', import.meta.resolve('three')).href;
const NARROW_ASPECT = 0.9;
const FOV = 32;
const ROAD_Z = -5.2;
// Places on the bus, measured from the middle of its underside. Match blender/bus.py.
const BUS = { door: { x: 3.1, z: 1.55 }, aisle: 0.1, seat: { x: 0.62, z: 0.66 }, floor: 0.85, wheel: 0.47 };
// He has climbed the step by the time he is this near the middle of the bus.
const STEP = { bottom: 1.5, top: 0.95 };
// How much of getting on is spent sitting down.
const SITTING_DOWN = 0.18;
const PULLS_AWAY_TO = 48;
// Where the sun is. Matches daylight() in blender/kit.py.
const SUN = new THREE.Vector3(-2.2, 4.2, 2.6);
const SKY_LIFT = 0.12;
const EXPOSURE = { indoors: 1.6, outdoors: 2.05 };
const HAZE = { colour: '#b9c3cf', near: 30, far: 170 };
const FOLLOW_RATE = 5;
const ACTION_SECONDS = 1.6;
// How much of the screen the words leave free, and how far the picture moves away from them.
const WIDE = { usableWidth: 0.55, usableHeight: 0.8, shiftX: 0.2, shiftY: 0 };
const NARROW = { usableWidth: 0.92, usableHeight: 0.46, shiftX: 0, shiftY: -0.2 };

// Where each scene stands. The first ones are needed to start; the rest arrive while the reader reads.
const FIRST_SCENES = [['tv-room', [3, 0, -0.1]], ['sitting-room', [9, 0, -0.1]]];
const LATER_SCENES = [['work-room', [15, 0, -0.1]], ['bedroom', [21, 0, -0.1]], ['country', [0, 0, 0]], ['city', [0, 0, 0]]];
const HOME_END = 24;

const TV = { x: 1.8, y: 0.68, z: -2.2, turn: 0.14, scale: 1.3 };
const TOOLBOX = { x: 15.45, y: 0.7425, z: -1.95, scale: 1.15 };
const BOOK_ON_TABLE = new THREE.Vector3(9.5, 0.445, -0.4);
const BOOK_IN_HANDS = new THREE.Vector3(9.0, 0.98, -1.2);
const PHONE_SCALE = 0.52;

/** Loads what the story starts with and the things that react to clicks, and places them. */
async function buildWorld(scene, addScene, loader) {
  const model = async (name) => (await loader.loadAsync(`./models/${name}.glb`)).scene;
  const [boy, toolbox, suitcase] = await Promise.all([
    model('boy'), model('toolbox'), model('suitcase'), ...FIRST_SCENES.map(addScene),
  ]);
  for (const object of [boy, toolbox, suitcase]) {
    object.traverse((part) => { if (part.isMesh) Object.assign(part, { castShadow: true, receiveShadow: true }); });
    scene.add(object);
  }
  // A moving skeleton leaves the box the renderer would use to decide he is out of sight.
  boy.traverse((part) => { part.frustumCulled = false; });

  const tv = new THREE.Group();
  tv.position.set(TV.x, TV.y, TV.z);
  tv.rotation.y = TV.turn;
  tv.scale.setScalar(TV.scale);
  tv.add(props.tvPicture('./demos/kids-tv-rewind/home.webp'), props.clickBox(0.6, 0.46, 0.4, 0, 0.23, 0));

  toolbox.position.set(TOOLBOX.x, TOOLBOX.y, TOOLBOX.z);
  toolbox.scale.setScalar(TOOLBOX.scale);
  const lid = toolbox.getObjectByName('lid');
  // The model comes with its lid open; at no angle at all it is shut.
  const lidOpen = lid.rotation.x;
  const setLidOpen = (amount) => { lid.rotation.x = lidOpen * amount; };

  const microphone = props.clickBox(0.4, 1.6, 0.4, 21.68, 0.8, -0.4);
  const book = props.book();
  book.object.scale.setScalar(0.78);
  book.object.traverse((part) => { part.castShadow = true; });
  const phone = props.phone('NestSpace');
  phone.object.scale.setScalar(PHONE_SCALE);
  const memory = props.memory();
  memory.position.set(78.85, 2.25, -2.5);
  const hint = props.hint();
  scene.add(tv, microphone, book.object, phone.object, memory, hint);
  return { boy, tv, toolbox, setLidOpen, microphone, book, phone, memory, suitcase, hint };
}

/** The bus, with wheels that roll. */
async function loadBus(loader) {
  const object = await loadRoom(loader, 'bus');
  const wheels = [];
  object.traverse((part) => { if (part.name.startsWith('wheel')) wheels.push({ part, rest: part.quaternion.clone() }); });
  object.add(props.groundShadow(9.6, 3.6));
  const axle = new THREE.Vector3(0, 0, 1);
  const roll = new THREE.Quaternion();
  const moveTo = (x, y) => {
    object.position.set(x, y, ROAD_Z);
    for (const { part, rest } of wheels) part.quaternion.copy(roll.setFromAxisAngle(axle, -x / BUS.wheel)).multiply(rest);
  };
  return { object, moveTo };
}

/** Where he is on his way from the pavement at [x, z] to his seat: in by the door, down the aisle, and sit. */
function boarding(feet, busX, aboard) {
  const door = busX + BUS.door.x;
  const seat = busX + BUS.seat.x;
  const aisle = ROAD_Z + BUS.aisle;
  const walked = clamp01(aboard / (1 - SITTING_DOWN));
  const route = along([feet, [door, ROAD_Z + BUS.door.z], [door, aisle], [seat, aisle], [seat, ROAD_Z + BUS.seat.z]], walked);
  const inwards = route.z - ROAD_Z;
  return {
    ...route,
    y: BUS.floor * ease(clamp01((STEP.bottom - inwards) / (STEP.bottom - STEP.top))),
    walking: aboard > 0 && aboard < 1 ? ease(clamp01(Math.min(walked, 1 - walked) / 0.08)) : 0,
    sitting: ease(clamp01((aboard - (1 - SITTING_DOWN)) / SITTING_DOWN)),
  };
}

// Where a click counts for each beat, and where the pulsing ring sits.
// closeUp: where the camera moves when it is clicked, so the screen can be read.
const targetsFor = ({ tv, book, toolbox, microphone, phone }) => ({
  tv: { object: tv, hint: [2.05, 1.22, -1.85],
    closeUp: { x: 1.76, y: 1.0, z: -1.95, width: 0.75, height: 0.56, yaw: TV.turn, pitch: 0.05 } },
  book: { object: book.object, hint: [9.63, 0.52, -0.4],
    closeUp: { x: 9.05, y: 0.92, z: -1.4, width: 2, height: 1.55, yaw: 0.1, pitch: 0.12 } },
  tools: { object: toolbox, hint: [15.45, 1.12, -1.8],
    closeUp: { x: 15.35, y: 1.05, z: -1.8, width: 1.9, height: 1.3, yaw: 0.12, pitch: 0.3 } },
  mic: { object: microphone, hint: [21.6, 1.48, -0.42],
    closeUp: { x: 21.35, y: 1.4, z: -0.6, width: 1.6, height: 1.1, yaw: 0.1, pitch: 0.08 } },
  phone: { object: phone.object, hint: [78.29, 1.3, -2.88], hintScale: 0.4,
    closeUp: { x: 78.27, y: 1.3, z: -2.88, width: 0.36, height: 0.26, yaw: 0.2, pitch: 0.4 } },
});

/**
 * getPosition returns the fractional index of the beat the reader is on.
 * onActivate is called with a beat's id when its object is clicked in the scene.
 * Returns perform(id), which plays that beat's action and resolves when it is done, and reset().
 */
export async function mountStage(canvas, beats, getPosition, onActivate) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  scene.background = await new THREE.TextureLoader().loadAsync('./models/sky.webp');
  scene.background.colorSpace = THREE.SRGBColorSpace;
  scene.backgroundIntensity = 1.15;
  scene.background.mapping = THREE.EquirectangularReflectionMapping;
  // Each place seen from its middle lights him and shows up in shiny things.
  const [indoors, outdoors] = await Promise.all(['sitting-room', 'city'].map(async (name) => {
    const around = await new HDRLoader().loadAsync(`./models/${name}-around.hdr`);
    around.mapping = THREE.EquirectangularReflectionMapping;
    return around;
  }));
  scene.environment = indoors;
  scene.fog = new THREE.Fog(HAZE.colour, HAZE.near, HAZE.far);
  const sun = new THREE.DirectionalLight('#ffe6c4', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.02;
  // Only the boy and what he holds cast shadows, so the shadow camera just has to follow him.
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 12 });
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);

  const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO_DECODER));
  const addScene = async ([name, place]) => {
    const object = await loadRoom(loader, name);
    object.position.set(...place);
    // Prepared before it is shown, so scrolling does not stutter when it appears.
    await renderer.compileAsync(object, camera, scene);
    scene.add(object);
  };
  const parts = await buildWorld(scene, addScene, loader);
  let bus = null;
  const loadTheRest = async () => {
    for (const later of LATER_SCENES.slice(0, 2)) await addScene(later);
    bus = await loadBus(loader);
    scene.add(bus.object);
    for (const later of LATER_SCENES.slice(2)) await addScene(later);
  };
  loadTheRest().catch((error) => console.error('Part of the 3D scene did not load', error));
  const poseBoy = createBoy(parts.boy);
  const targets = targetsFor(parts);

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timer = new THREE.Timer();
  let position = getPosition();
  let isGoingBack = false;
  let action = null; // { id, elapsed } once something has been clicked
  const currentBeat = () => beats[Math.round(position)];

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const isOverTarget = (event) => {
    const target = targets[currentBeat().id];
    if (!target) return false;
    pointer.set((event.clientX / canvas.clientWidth) * 2 - 1, 1 - (event.clientY / canvas.clientHeight) * 2);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObject(target.object, true).length > 0;
  };
  canvas.addEventListener('click', (event) => {
    if (isOverTarget(event)) onActivate(currentBeat().id);
  });
  canvas.addEventListener('pointermove', (event) => {
    canvas.style.cursor = isOverTarget(event) ? 'pointer' : '';
  });

  renderer.setAnimationLoop((timestamp) => {
    timer.update(timestamp);
    const seconds = Math.min(timer.getDelta(), 0.1);
    // Reduced motion: cut between beats instead of walking between them.
    const before = position;
    position = reducedMotion.matches
      ? Math.round(getPosition())
      : lerp(position, getPosition(), 1 - Math.exp(-FOLLOW_RATE * seconds));
    if (Math.abs(position - before) > 0.001) isGoingBack = position < before;

    const index = Math.min(Math.floor(position), beats.length - 2);
    const from = beats[index];
    const to = beats[index + 1];
    const between = clamp01(position - index);
    const onFoot = journey(from, to, between);
    const { blend } = onFoot;
    const here = currentBeat();

    if (action && action.id !== here.id) action = null;
    if (action) action.elapsed += seconds;
    const progress = action ? ease(clamp01(action.elapsed / ACTION_SECONDS)) : 0;
    const acting = (id) => (action?.id === id ? progress : 0);

    // The bus waits with its door in front of him, and drives on once he has got off.
    const isRiding = to.by === 'bus';
    const ride = isRiding ? busRide(from, to, between) : { aboard: 0, drive: 0, leaving: 0 };
    const rideIndex = beats.findIndex(({ by }) => by === 'bus');
    const stopX = beats[rideIndex - 1].at[0] - BUS.door.x;
    const cityX = beats[rideIndex + 1].at[0] - BUS.door.x;
    let busX = position < rideIndex ? stopX : cityX + PULLS_AWAY_TO;
    if (isRiding) {
      const leavesFrom = from.by === 'bus' ? from.at[0] : stopX;
      const stopsAt = to.pose === 'sit' ? to.at[0] : cityX;
      busX = lerp(leavesFrom, stopsAt, ride.drive) + PULLS_AWAY_TO * ride.leaving ** 2;
    }
    const isDriving = ride.drive > 0.01 && ride.drive < 0.99;
    bus?.moveTo(busX, isDriving && !reducedMotion.matches ? Math.sin(timestamp / 90) * 0.01 : 0);

    // The boy: on his feet, or somewhere between the pavement and his seat.
    const clock = reducedMotion.matches ? 0 : timestamp / 1000;
    const reading = acting('book');
    const speaking = acting('mic');
    const onBus = isRiding ? boarding(from.by === 'bus' ? to.at : from.at, busX, ride.aboard) : null;
    const { x, z, heading, travelled, walking } = onBus ?? onFoot;
    const y = onBus?.y ?? 0;
    // Getting off and scrolling back are the same walk the other way round.
    const isReversed = isGoingBack !== Boolean(onBus && from.by === 'bus');
    const ashore = isRiding ? (from.by === 'bus' ? to : from) : null;
    const resting = ashore ? lerpAngle(ashore.facing, Math.PI / 2, onBus.sitting) : lerpAngle(from.facing, to.facing, blend);
    const facing = lerpAngle(resting, heading + (isReversed ? Math.PI : 0), walking);
    if (reading) poseBoy({ fromPose: 'sit', toPose: 'read', blend: reading, walking: 0, travelled: 0, seconds: clock });
    else if (speaking) poseBoy({ fromPose: 'stand', toPose: 'speak', blend: speaking, walking: 0, travelled: 0, seconds: clock });
    else if (onBus) poseBoy({ fromPose: ashore.pose, toPose: 'sit', blend: onBus.sitting, walking, travelled, seconds: clock });
    else poseBoy({ fromPose: from.pose, toPose: to.pose, blend, walking, travelled, seconds: clock });
    parts.boy.position.set(x, y, z);
    parts.boy.rotation.y = facing;
    /** A point beside or in front of him, in the page's axes. */
    const beside = (right, up, forward) => [
      x - Math.cos(facing) * right + Math.sin(facing) * forward, y + up, z + Math.sin(facing) * right + Math.cos(facing) * forward,
    ];
    sun.target.position.set(x, y + 0.9, z);
    sun.position.copy(sun.target.position).add(SUN);
    scene.environment = x < HOME_END ? indoors : outdoors;
    // Eyes adjust as he steps out of the door.
    renderer.toneMappingExposure = lerp(EXPOSURE.indoors, EXPOSURE.outdoors, ease(clamp01((x - HOME_END + 1.5) / 4)));

    // The things he uses.
    parts.book.object.position.lerpVectors(BOOK_ON_TABLE, BOOK_IN_HANDS, reading);
    parts.book.object.rotation.set(lerp(-Math.PI / 2, -0.15, reading), 0, lerp(-0.4, 0, reading));
    parts.book.setOpen(clamp01((reading - 0.5) * 2));
    parts.setLidOpen(acting('tools'));

    // He carries the suitcase at his side, and stands it down when he stops.
    parts.suitcase.visible = Boolean(from.luggage || (to.luggage && between > 0.1)) && !(onBus?.sitting > 0.5);
    parts.suitcase.position.set(...beside(0.36, 0.1 * walking, 0.04));
    parts.suitcase.rotation.y = facing + Math.PI / 2;
    const holding = here.pose === 'phone' && walking < 0.5;
    parts.phone.object.visible = holding;
    parts.phone.object.position.set(...beside(0.12, 1.3, 0.47));
    parts.phone.object.rotation.set(-0.45, facing + Math.PI, 0, 'YXZ');
    // He types as the reader scrolls towards the phone beat.
    parts.phone.setTyped(clamp01((position - (beats.findIndex(({ id }) => id === 'phone') - 0.5)) * 2));
    parts.memory.visible = here.id === 'ad';

    const target = targets[here.id];
    parts.hint.visible = Boolean(target) && !action && walking < 0.2;
    if (target) parts.hint.position.set(...target.hint);
    const pulse = reducedMotion.matches ? 1 : 1 + Math.sin(timestamp / 260) * 0.18;
    parts.hint.scale.setScalar(pulse * (target?.hintScale ?? 1));

    // The camera.
    const isNarrow = camera.aspect < NARROW_ASPECT;
    const layout = isNarrow ? NARROW : WIDE;
    const distanceFor = (frame) => fitDistance(
      { height: frame.height, width: (isNarrow && frame.narrowWidth) || frame.width },
      { ...layout, aspect: camera.aspect, fovDegrees: FOV },
    );
    // On the move, the camera stays with him rather than sliding straight to the next frame.
    const away = clamp01(Math.min(between, 1 - between) / 0.2);
    const following = isRiding ? ease(away) : walking;
    const centre = (axis, boyValue) => lerp(lerp(from.frame[axis], to.frame[axis], blend), boyValue, following);
    // Once he is off, the camera lets the bus go.
    const focus = new THREE.Vector3(centre('x', x), centre('y', isRiding ? 1.7 : 1.1), centre('z', isRiding ? -4.4 : z - 0.4));
    const framed = lerp(distanceFor(from.frame), distanceFor(to.frame), blend);
    let distance = lerp(framed, Math.max(framed, isRiding ? 10 : 7), following);
    const [leaving, arriving] = [from.view, to.view];
    let yaw = lerp(leaving.yaw, arriving.yaw, blend);
    let pitch = lerp(leaving.pitch, arriving.pitch, blend);
    const closeUp = action && targets[action.id].closeUp;
    if (closeUp) {
      focus.lerp(new THREE.Vector3(closeUp.x, closeUp.y, closeUp.z), progress);
      distance = lerp(distance, distanceFor(closeUp), progress);
      yaw = lerp(yaw, closeUp.yaw, progress);
      pitch = lerp(pitch, closeUp.pitch, progress);
    }
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(focus);
    camera.lookAt(focus);
    // The camera mostly looks down, so the sky is tipped to keep its horizon out of the picture.
    scene.backgroundRotation.set(-(pitch + SKY_LIFT), 0, 0);
    const { clientWidth: width, clientHeight: height } = canvas;
    camera.setViewOffset(width, height, -layout.shiftX * width, -layout.shiftY * height, width, height);

    renderer.render(scene, camera);
  });

  return {
    perform(id) {
      action = { id, elapsed: 0 };
      const wait = reducedMotion.matches ? 0 : ACTION_SECONDS * 1000 + 300;
      return new Promise((resolve) => setTimeout(resolve, wait));
    },
    reset() {
      action = null;
    },
  };
}
