// The full-screen 3D world: places the models, moves the boy and the camera as the reader scrolls,
// and plays what happens when something is clicked. The words and links live in the page.
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createBoy, PHONE } from './boy.js';
import { BUS_LEAVES_IN, busGone, CASE_SCALE, createJourney } from './journey.js';
import { createSceneQueue } from './loading.js';
import { clamp01, ease, fitDistance, lerp } from './motion.js';
import * as props from './props.js';
import { loadRoom } from './rooms.js';

// Unpacks the compressed models. Comes with three.js, at the version index.html asks for.
const DRACO_DECODER = new URL('../examples/jsm/libs/draco/gltf/', import.meta.resolve('three')).href;
const NARROW_ASPECT = 0.9;
const FOV = 32;
const ROAD_Z = -5.2;
// Matches blender/bus.py.
const WHEEL_RADIUS = 0.47;
// Where the sun is. Matches daylight() in blender/kit.py.
const SUN = new THREE.Vector3(-2.2, 4.2, 2.6);
const SKY_LIFT = 0.12;
const EXPOSURE = { indoors: 1.6, outdoors: 2.05 };
const HAZE = { colour: '#b9c3cf', near: 30, far: 170 };
const FOLLOW_RATE = 5;
// He walks a little brisker than his natural pace, and brisker still when he falls a beat behind. Any faster looks silly.
const PACE = { usual: 1.25, brisk: 1.6 };
const PACE_CHANGE_RATE = 7;
// When the reader is this many beats away and has stopped scrolling, the picture fades and picks him up closer by.
const CUT = { behind: 1.6, lands: 0.4, close: 0.03, settled: 0.6, fadeSeconds: 0.28 };
// The ring that says "click me" shows this close to a beat.
const HINT_SECONDS = 0.35;
// Scrolling back brings the bus back faster than it left.
const BUS_RETURNS = 5;
const TURN_BACK_SECONDS = 0.45;
const ACTION_SECONDS = { book: 2.6, usual: 1.6 };
// If he is still on his way when something is clicked, wait for him no longer than this.
const PATIENCE_SECONDS = 4;
// How much of the screen the words leave free, and how far the picture moves away from them.
const WIDE = { usableWidth: 0.55, usableHeight: 0.8, shiftX: 0.2, shiftY: 0 };
const NARROW = { usableWidth: 0.92, usableHeight: 0.46, shiftX: 0, shiftY: -0.2 };

// Where the rooms stand. The other scenes are already in place in their files.
const ROOM_PLACES = {
  'tv-room': [3, 0, -0.1], 'sitting-room': [9, 0, -0.1], 'work-room': [15, 0, -0.1], bedroom: [21, 0, -0.1],
  // Matches NEW_ROOM in blender/outside.py.
  'new-room': [97.7, 0.15, -12.1],
};
const HOME_END = 24;
// Where his room in the city begins, coming down the street, and its open front.
const NEW_ROOM_START = 93.7;
const NEW_ROOM_FRONT = -9.6;

const TV = { x: 1.8, y: 0.68, z: -2.2, turn: 0.14, scale: 1.3 };
const TOOLBOX = { x: 15.45, y: 0.7425, z: -1.95, scale: 1.15 };
// In his new room, measured from its middle. These match new_room() in blender/home.py.
const MONITOR = { x: -0.42, y: 1.0825, z: -2.049, width: 0.7, height: 0.4 };
const DESK_LAPTOP = { x: -1.1, y: 0.7425, z: -1.93, turn: 0 };
const TABLE_LAPTOP = { x: 2.33, y: 0.567, z: -1.4, turn: -0.75 };
const TRIP_BOARD = { x: 3.22, y: 1.46, z: -2.468, width: 1.12, height: 0.84 };
const LID_LEAN = THREE.MathUtils.degToRad(20);
const BOOK_ON_TABLE = new THREE.Vector3(8.98, 0.445, -0.6);
const BOOK_IN_HANDS = new THREE.Vector3(9.0, 0.98, -1.17);

/** Loads the boy and the things that react to clicks, and places them. */
async function buildWorld(scene, loader) {
  const model = async (name) => (await loader.loadAsync(`./models/${name}.glb`)).scene;
  const [boy, toolbox, suitcase] = await Promise.all(['boy', 'toolbox', 'suitcase'].map(model));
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

  suitcase.scale.setScalar(CASE_SCALE);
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
  phone.object.traverse((part) => { part.castShadow = true; });
  const memory = props.memory();
  memory.position.set(78.85, 2.25, -2.5);
  const hint = props.hint();

  const newRoom = new THREE.Group();
  newRoom.position.set(...ROOM_PLACES['new-room']);
  const placed = (object, { x, y, z, turn = 0 }) => {
    object.position.set(x, y, z);
    object.rotation.y = turn;
    newRoom.add(object);
    return object;
  };
  const code = props.codeScreen(MONITOR.width, MONITOR.height);
  placed(code.object, MONITOR);
  placed(props.laptopScreen(code.object.material.map, LID_LEAN), DESK_LAPTOP);
  const reader = placed(props.laptopScreen(props.pictureFrom('./demos/personal-read-assistant/reader.webp'), LID_LEAN), TABLE_LAPTOP);
  // Easier to hit than the screen itself.
  reader.add(props.clickBox(0.42, 0.32, 0.3, 0, 0.12, 0.05));
  const trip = props.tripBoard(TRIP_BOARD.width, TRIP_BOARD.height);
  placed(trip.object, TRIP_BOARD);

  scene.add(tv, microphone, book.object, phone.object, memory, hint, newRoom);
  return { boy, tv, toolbox, setLidOpen, microphone, book, phone, memory, suitcase, hint, newRoom, code, reader, trip };
}

/** The bus, with wheels that roll. */
function rollingBus(object) {
  const wheels = [];
  object.traverse((part) => { if (part.name.startsWith('wheel')) wheels.push({ part, rest: part.quaternion.clone() }); });
  object.add(props.groundShadow(9.6, 3.6));
  const axle = new THREE.Vector3(0, 0, 1);
  const roll = new THREE.Quaternion();
  const moveTo = (x, y) => {
    object.position.set(x, y, ROAD_Z);
    for (const { part, rest } of wheels) part.quaternion.copy(roll.setFromAxisAngle(axle, -x / WHEEL_RADIUS)).multiply(rest);
  };
  return { object, moveTo };
}

/** Fixes the phone in his hand, where it is when he reads it. */
function putInHand({ boy, phone }, poseBoy, journey) {
  const start = journey.stateAt(0);
  poseBoy({ ...start, x: 0, y: 0, z: 0, facing: 0, feet: start.feet.map((foot, i) => ({ ...foot, x: i ? -0.11 : 0.11, z: 0, facing: 0 })),
    pose: { from: 'phone', to: 'phone', amount: 1 } });
  phone.object.position.copy(PHONE.middle);
  phone.object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(PHONE.right, PHONE.up, PHONE.facing));
  phone.object.updateMatrixWorld(true);
  boy.getObjectByName('hand_r').attach(phone.object);
}

/** He leans over, takes the book off the table, sits back and opens it. */
function readBook(t) {
  const part = (from, to) => ease(clamp01((t - from) / (to - from)));
  return {
    stretch: part(0, 0.32) * (1 - part(0.4, 0.72)), reaching: part(0.02, 0.32) * (1 - part(0.55, 0.75)),
    lifted: part(0.36, 0.74), reading: part(0.45, 0.8), open: part(0.72, 1),
  };
}

// Where a click counts for each beat, and where the pulsing ring sits.
// closeUp: where the camera moves when it is clicked, so the screen can be read.
const targetsFor = ({ tv, book, toolbox, microphone, phone, code, reader, trip }) => ({
  tv: { object: tv, hint: [2.05, 1.22, -1.85],
    closeUp: { x: 1.76, y: 1.0, z: -1.95, width: 0.75, height: 0.56, yaw: TV.turn, pitch: 0.05 } },
  book: { object: book.object, hint: [9.08, 0.52, -0.6],
    closeUp: { x: 9.05, y: 0.92, z: -1.4, width: 2, height: 1.55, yaw: 0.1, pitch: 0.12 } },
  tools: { object: toolbox, hint: [15.45, 1.12, -1.8],
    closeUp: { x: 15.35, y: 1.05, z: -1.8, width: 1.9, height: 1.3, yaw: 0.12, pitch: 0.3 } },
  mic: { object: microphone, hint: [21.6, 1.48, -0.42],
    closeUp: { x: 21.35, y: 1.4, z: -0.6, width: 1.6, height: 1.1, yaw: 0.1, pitch: 0.08 } },
  phone: { object: phone.object, hint: [78.27, 1.37, -2.72], hintScale: 0.24,
    closeUp: { x: 78.2, y: 1.28, z: -2.7, width: 0.28, height: 0.2, yaw: 0.25, pitch: 0.5 } },
  code: { object: code.object, hint: [97.62, 1.5, -14.05],
    closeUp: { x: 97.28, y: 1.23, z: -14.1, width: 0.8, height: 0.5, yaw: 0.12, pitch: 0.06 } },
  read: { object: reader, hint: [100.0, 1.16, -13.4], hintScale: 0.7,
    closeUp: { x: 100.01, y: 0.85, z: -13.5, width: 0.42, height: 0.27, yaw: -0.68, pitch: 0.3 } },
  trip: { object: trip.object, hint: [101.4, 2.0, -14.5],
    closeUp: { x: 100.92, y: 1.61, z: -14.55, width: 1.3, height: 0.95, yaw: 0.08, pitch: 0.04 } },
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
  let bus = null;
  const addScene = async (name) => {
    const object = await loadRoom(loader, name);
    object.position.set(...(ROOM_PLACES[name] ?? [0, 0, 0]));
    if (name === 'bus') bus = rollingBus(object);
    // Prepared before it is shown, so scrolling does not stutter when it appears.
    await renderer.compileAsync(object, camera, scene);
    scene.add(object);
  };
  const sceneQueue = createSceneQueue(beats, addScene, (error) => console.error('Part of the 3D scene did not load', error));
  const start = getPosition();
  const [parts] = await Promise.all([buildWorld(scene, loader), sceneQueue.fetchFor(start)]);
  sceneQueue.fetchAll(getPosition);
  const poseBoy = createBoy(parts.boy);
  const journey = createJourney(beats);
  putInHand(parts, poseBoy, journey);
  const targets = targetsFor(parts);

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timer = new THREE.Timer();
  let position = start;
  let speed = 0; // in beats a second
  let isGoingBack = false;
  let backwards = 0;
  let lastWanted = position;
  let isCutting = false;
  let faded = 0; // 1 is a black screen
  let busAway = journey.stateAt(position).hasBusLeft ? BUS_LEAVES_IN : 0; // seconds since it set off
  let action = null; // { id, elapsed, onDone } once something has been clicked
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
    const wanted = getPosition();
    const isSettled = Math.abs(wanted - lastWanted) < CUT.settled * seconds;
    // Where the reader stops is downloaded ahead of everything else.
    if (isSettled && !sceneQueue.isReady(wanted)) sceneQueue.fetchFor(wanted);
    if (reducedMotion.matches) {
      if (sceneQueue.isReady(Math.round(wanted))) position = Math.round(wanted);
    } else {
      const behind = wanted - position;
      const isFar = Math.abs(behind) > CUT.behind || (action && Math.abs(behind) > CUT.lands);
      if (isSettled && isFar) isCutting = true;
      faded = clamp01(faded + ((isCutting ? 1 : -1) * seconds) / CUT.fadeSeconds);
      // The picture stays dark until there is something to show; a little closer to the reader may be ready sooner.
      const landing = [action ? CUT.close : CUT.lands, CUT.close]
        .map((gap) => wanted - Math.sign(behind) * Math.min(Math.abs(behind), gap))
        .find(sceneQueue.isReady);
      if (isCutting && faded === 1 && landing !== undefined) {
        position = landing;
        speed = 0;
        isCutting = false;
        busAway = journey.stateAt(position).hasBusLeft ? BUS_LEAVES_IN : 0;
      }
      canvas.style.opacity = 1 - faded;
      const pace = lerp(PACE.usual, PACE.brisk, clamp01(Math.abs(behind) - 0.8));
      const fastest = pace / journey.secondsAt(position);
      const chosen = THREE.MathUtils.clamp(behind * FOLLOW_RATE, -fastest, fastest);
      speed = lerp(speed, chosen, 1 - Math.exp(-PACE_CHANGE_RATE * seconds));
      const stride = speed * seconds;
      if (faded < 1) position = Math.abs(stride) > Math.abs(wanted - position) ? wanted : position + stride;
      // He does not walk into a scene that is not there yet.
      if (!sceneQueue.isReady(position)) {
        sceneQueue.fetchFor(position);
        position = before;
        speed = 0;
      }
      // Scrolling back, he cannot get on until the bus is back.
      if (busAway > 0 && !journey.stateAt(position).hasBusLeft) position = before;
    }
    lastWanted = wanted;
    if (Math.abs(position - before) > 0.0002) isGoingBack = position < before;
    backwards = clamp01(backwards + ((isGoingBack ? 1 : -1) * seconds) / TURN_BACK_SECONDS);

    const index = Math.min(Math.floor(position), beats.length - 2);
    const from = beats[index];
    const to = beats[index + 1];
    const between = clamp01(position - index);
    const blend = ease(between);
    const here = currentBeat();

    // Scrolling on cancels a click. Otherwise it plays once he has got there.
    if (action && action.id !== beats[Math.round(wanted)].id) action = null;
    if (action && Math.abs(position - beats.indexOf(here)) < 0.06 && action.id === here.id) action.elapsed += seconds;
    const done = action ? clamp01(action.elapsed / (ACTION_SECONDS[action.id] ?? ACTION_SECONDS.usual)) : 0;
    if (done === 1) action.onDone();
    const progress = ease(done);
    const acting = (id) => (action?.id === id ? progress : 0);

    const moment = journey.stateAt(position, reducedMotion.matches ? 0 : backwards);
    const { x, y, z, driving, hasBusLeft } = moment;
    const isReturning = hasBusLeft && isGoingBack && index < beats.findIndex(({ by, luggage }) => by === 'bus' && luggage);
    busAway = Math.min(Math.max(busAway + (hasBusLeft && !isReturning ? seconds : -seconds * BUS_RETURNS), 0), BUS_LEAVES_IN);
    if (reducedMotion.matches) busAway = hasBusLeft ? BUS_LEAVES_IN : 0;
    const busX = moment.busX + busGone(busAway);
    const isMoving = Math.max(driving, Number(busAway > 0 && busAway < BUS_LEAVES_IN));
    const isRiding = to.by === 'bus';
    bus?.moveTo(busX, reducedMotion.matches ? 0 : Math.sin(timestamp / 90) * 0.01 * isMoving);

    // The boy, and the book when he takes it.
    const clock = reducedMotion.matches ? 0 : timestamp / 1000;
    const taking = readBook(action?.id === 'book' ? done : 0);
    parts.book.object.position.lerpVectors(BOOK_ON_TABLE, BOOK_IN_HANDS, taking.lifted);
    parts.book.object.position.y += Math.sin(Math.PI * taking.lifted) * 0.06;
    parts.book.object.rotation.set(lerp(-Math.PI / 2, -0.15, taking.lifted), 0, lerp(-0.4, 0, taking.lifted));
    parts.book.setOpen(taking.open);
    let hold = moment.hold && { ...moment.hold, point: new THREE.Vector3(moment.hold.x, moment.hold.y, moment.hold.z) };
    if (taking.reaching) hold = { point: parts.book.object.localToWorld(new THREE.Vector3(0.06, 0.12, 0)), amount: taking.reaching };
    const speaking = acting('mic');
    if (taking.reading) moment.pose = { from: 'sit', to: 'read', amount: taking.reading };
    else if (speaking) moment.pose = { from: 'stand', to: 'speak', amount: speaking };
    poseBoy(moment, { hold, stretch: taking.stretch, seconds: clock });
    sun.target.position.set(x, y + 0.9, z);
    sun.position.copy(sun.target.position).add(SUN);
    // How far inside his new room he is. He goes in from the hall, which is behind the front of the house.
    const inNewRoom = z < NEW_ROOM_FRONT ? ease(clamp01((x - NEW_ROOM_START + 1.5) / 3)) : 0;
    scene.environment = x < HOME_END || inNewRoom > 0.5 ? indoors : outdoors;
    // Eyes adjust as he steps out of the door.
    renderer.toneMappingExposure = lerp(EXPOSURE.indoors, EXPOSURE.outdoors, ease(clamp01((x - HOME_END + 1.5) / 4)) * (1 - inNewRoom));

    // The things he uses.
    parts.setLidOpen(acting('tools'));
    parts.code.setFound(acting('code'));
    parts.trip.setJoined(acting('trip'));
    parts.suitcase.position.set(moment.suitcase.x, moment.suitcase.y, moment.suitcase.z);
    parts.suitcase.rotation.y = moment.suitcase.facing - Math.PI / 2;
    // The phone comes out of his pocket as his hand comes up.
    const { pose } = moment;
    parts.phone.object.visible = lerp(Number(pose.from === 'phone'), Number(pose.to === 'phone'), pose.amount) > 0.12;
    // He types as the reader scrolls towards the phone beat.
    parts.phone.setTyped(clamp01((position - (beats.findIndex(({ id }) => id === 'phone') - 0.5)) * 2));
    // The ad grows out of his thoughts, and is gone before he turns away.
    const remembering = ease(clamp01(1 - Math.abs(position - beats.findIndex(({ id }) => id === 'ad')) / 0.3));
    parts.memory.visible = remembering > 0.01;
    parts.memory.scale.set(1.25 * remembering, 0.94 * remembering, 1);

    const target = targets[here.id];
    // It goes as soon as he sets off.
    const secondsAway = Math.abs(position - beats.indexOf(here)) * journey.secondsAt(position);
    parts.hint.visible = Boolean(target) && !action && secondsAway < HINT_SECONDS;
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
    const away = ease(clamp01(Math.min(between, 1 - between) / 0.2));
    const following = isRiding || from.at !== to.at ? away : 0;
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
      if (reducedMotion.matches) return Promise.resolve();
      return new Promise((resolve) => {
        const seconds = ACTION_SECONDS[id] ?? ACTION_SECONDS.usual;
        // Resolving twice does no harm: whichever comes first counts.
        action = { id, elapsed: 0, onDone: () => setTimeout(resolve, 300) };
        setTimeout(resolve, (seconds + PATIENCE_SECONDS) * 1000);
      });
    },
    reset() {
      action = null;
    },
  };
}
