// Small things with words on them: the TV picture, the book, the phone and the ad he remembers.
import * as THREE from 'three';
import { lerp } from './motion.js';

const FONT = '800 {size}px Archivo, Arial Narrow, Arial, sans-serif';

/** A texture painted with the 2D canvas. Call `paint` again to change it. */
function painted(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const repaint = (...args) => {
    paint(context, width, height, ...args);
    texture.needsUpdate = true;
  };
  repaint();
  return { texture, repaint };
}

function words(context, text, x, y, size, colour) {
  context.fillStyle = colour;
  context.font = FONT.replace('{size}', size);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, x, y);
}

const panel = (width, height, map, options = {}) =>
  new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, toneMapped: false, ...options }));

const solid = (width, height, depth, colour) =>
  new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6 }));

/** The picture on the TV, placed over the glass in that model's own coordinates. */
export function tvPicture(url) {
  const picture = panel(0.395, 0.3, pictureFrom(url));
  picture.position.set(-0.07, 0.245, 0.205);
  return picture;
}

/** Something to click where the thing itself is part of a room's model. */
export function clickBox(width, height, depth, x, y, z) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshBasicMaterial());
  box.position.set(x, y, z);
  // Clicks still find it, but it is never drawn.
  box.material.visible = false;
  return box;
}

/** The dark patch under the bus. */
export function groundShadow(width, depth) {
  const patch = painted(256, 128, (context, w, h) => {
    context.filter = 'blur(12px)';
    context.fillStyle = 'rgba(0, 0, 0, 0.75)';
    context.fillRect(22, 26, w - 44, h - 52);
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: patch.texture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  return shadow;
}

/** A book that lies closed until it is opened. The spine is at the group's origin. */
export function book() {
  const cover = painted(256, 320, (context, width, height) => {
    context.fillStyle = '#0b1f45';
    context.fillRect(0, 0, width, height);
    words(context, 'IPL', width / 2, 110, 110, '#fccb06');
    words(context, 'SEASONS', width / 2, 210, 48, '#ffffff');
    words(context, 'SINCE 2008', width / 2, 265, 30, '#d3d5dc');
  });
  const group = new THREE.Group();
  const halves = [1, -1].map((side) => {
    const half = new THREE.Group();
    const board = solid(0.26, 0.34, 0.03, '#0b1f45');
    const pages = solid(0.24, 0.32, 0.025, '#f4e9d0');
    board.position.set(side * 0.13, 0, 0);
    pages.position.set(side * 0.125, 0, -0.026);
    half.add(board, pages);
    group.add(half);
    return half;
  });
  const title = panel(0.25, 0.33, cover.texture);
  title.position.set(0.13, 0, 0.017);
  halves[0].add(title);
  /** 0 is closed, 1 is open for reading. */
  const setOpen = (amount) => {
    // Closed, the second half is folded away behind the cover.
    halves[1].rotation.y = lerp(-Math.PI, -0.45, amount);
    halves[1].position.z = lerp(-0.052, 0, amount);
    halves[0].rotation.y = lerp(0, 0.45, amount);
  };
  setOpen(0);
  return { object: group, setOpen };
}

/** A flat slab with round corners, facing +z. */
function rounded(width, height, radius) {
  const [x, y] = [width / 2, height / 2];
  return new THREE.Shape()
    .moveTo(-x + radius, -y).lineTo(x - radius, -y).absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0)
    .lineTo(x, y - radius).absarc(x - radius, y - radius, radius, 0, Math.PI / 2)
    .lineTo(-x + radius, y).absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI)
    .lineTo(-x, -y + radius).absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5);
}

/** A phone of the usual size, whose screen shows the name being typed into a search box. Its screen faces +z. */
export function phone(query) {
  const [WIDTH, HEIGHT, DEPTH, BEVEL] = [0.078, 0.162, 0.006, 0.0012];
  const screen = painted(480, 1000, (context, width, height, letters = 0) => {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    words(context, '9:41', 80, 46, 30, '#111111');
    words(context, 'Search', width / 2, 160, 84, '#111111');
    context.strokeStyle = '#4a2316';
    context.lineWidth = 10;
    context.beginPath();
    context.roundRect(34, 240, width - 68, 130, 34);
    context.stroke();
    words(context, `${query.slice(0, letters)}|`, width / 2, 308, 66, '#111111');
    if (letters < query.length) return;
    context.fillStyle = '#4a2316';
    context.beginPath();
    context.roundRect(34, 430, width - 68, 330, 34);
    context.fill();
    words(context, query, width / 2, 545, 66, '#ffffff');
    words(context, 'PGs · hostels', width / 2, 655, 48, '#f4e9d0');
  });
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rounded(WIDTH, HEIGHT, 0.011), { depth: DEPTH, bevelSize: BEVEL, bevelThickness: BEVEL, bevelSegments: 3, curveSegments: 8 }),
    new THREE.MeshStandardMaterial({ color: '#15151a', roughness: 0.35, metalness: 0.5 }),
  );
  body.position.z = -DEPTH / 2;
  const [w, h] = [WIDTH - 0.005, HEIGHT - 0.005];
  const glass = new THREE.ShapeGeometry(rounded(w, h, 0.009), 8);
  // Spread the picture over the glass.
  const { position, uv } = glass.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  const display = new THREE.Mesh(glass, new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }));
  display.position.z = DEPTH / 2 + BEVEL + 0.0004;
  // Easier to hit than the phone itself.
  group.add(body, display, clickBox(0.16, 0.22, 0.06, 0, 0, 0));
  let shown = 0;
  /** 0 is an empty box, 1 is the whole name typed. */
  const setTyped = (amount) => {
    const letters = Math.round(amount * query.length);
    if (letters !== shown) screen.repaint((shown = letters));
  };
  return { object: group, setTyped };
}

/** The ad as he remembers it, in a thought bubble. */
export function memory() {
  const bubble = painted(512, 384, (context) => {
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.roundRect(16, 16, 480, 290, 60);
    context.arc(90, 335, 24, 0, Math.PI * 2);
    context.arc(50, 370, 12, 0, Math.PI * 2);
    context.fill();
    words(context, 'NestSpace', 256, 110, 78, '#4a2316');
    words(context, 'Find a PG or hostel', 256, 195, 38, '#111111');
    words(context, 'No broker', 256, 250, 38, '#c4623f');
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubble.texture, toneMapped: false }));
  sprite.scale.set(1.25, 0.94, 1);
  return sprite;
}

/** A soft ring that pulses over something to say "click me". */
export function hint() {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.014, 12, 48),
    new THREE.MeshBasicMaterial({ color: '#fccb06', toneMapped: false, transparent: true, depthTest: false }),
  );
  ring.renderOrder = 1;
  return ring;
}

const CODE_FONT = '600 {size}px Consolas, Menlo, monospace';

function line(context, text, x, y, size, colour, font = CODE_FONT) {
  context.fillStyle = colour;
  context.font = font.replace('{size}', size);
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.fillText(text, x, y);
}

/** Calls `show` with a whole number of steps, and only when that number changes. */
function stepped(steps, show) {
  let shown = 0;
  return (amount) => {
    const step = Math.round(amount * steps);
    if (step !== shown) show((shown = step));
  };
}

// The code on his screen, and what Pragma really says about it.
const CODE = [
  "import Redis from 'ioredis';", '',
  "const REDIS_URL = 'redis://prod-cache-1.internal:6379';", '',
  'export async function findOrder(db, id) {',
  '  return db.query(`SELECT * FROM orders WHERE id = ${id}`);', '}',
];
const FINDINGS = [
  ['P13 Stay Safe', 'Use a parameterised query', 5],
  ['P6 Configuration', 'Move the address to the config module', 2],
  ['P5 Decoupling', 'Depend on an interface, not on ioredis', 0],
];

/** What is on his screen at work: code, and the findings as they come in. `width` and `height` are in metres. */
export function codeScreen(width, height) {
  const screen = painted(1280, 736, (context, w, h, found = 0) => {
    context.fillStyle = '#14161c';
    context.fillRect(0, 0, w, h);
    line(context, 'src/services/order.js', 40, 40, 28, '#8b93a7');
    const marked = FINDINGS.slice(0, found).map(([, , at]) => at);
    CODE.forEach((text, i) => {
      const y = 100 + i * 46;
      if (marked.includes(i)) {
        context.fillStyle = '#4a1f26';
        context.fillRect(0, y - 23, w, 46);
      }
      line(context, String(i + 1), 40, y, 30, '#565d70');
      line(context, text, 96, y, 30, '#dfe3ee');
    });
    context.fillStyle = '#1d212b';
    context.fillRect(0, 430, w, h - 430);
    line(context, found ? `pragma: ${found} finding${found > 1 ? 's' : ''}` : 'pragma: watching', 40, 480, 36, '#fccb06');
    FINDINGS.slice(0, found).forEach(([principle, advice], i) => {
      line(context, principle, 40, 548 + i * 60, 32, '#ff8c82');
      line(context, advice, 440, 548 + i * 60, 32, '#dfe3ee');
    });
  });
  return { object: panel(width, height, screen.texture), setFound: stepped(FINDINGS.length, screen.repaint) };
}

/** An open laptop's screen. The group's origin is the hinge; `lean` is how far back the lid leans. */
export function laptopScreen(map, lean) {
  const lid = new THREE.Group();
  const picture = panel(0.318, 0.199, map);
  picture.position.set(0, 0.114, 0.0015);
  lid.add(picture);
  lid.position.y = 0.014;
  lid.rotation.x = -lean;
  const group = new THREE.Group();
  group.add(lid);
  return group;
}

export function pictureFrom(url) {
  const texture = new THREE.TextureLoader().load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The stops of his trip, on a board 1200 by 920.
const STOPS = [['Fri', 'Train', 170, 640], ['Sat', 'Old fort', 420, 330], ['Sun', 'Lake', 720, 560], ['Mon', 'Home', 1010, 280]];

/** The board where he plans a trip: notes with pins, and a string that joins them one by one. */
export function tripBoard(width, height) {
  const STEPS = 60;
  const board = painted(1200, 920, (context, w, h, step = 0) => {
    context.fillStyle = '#b98a58';
    context.fillRect(0, 0, w, h);
    // Cork is speckled. The same specks every time, so it does not flicker.
    for (let i = 0; i < 1600; i += 1) {
      context.fillStyle = i % 2 ? 'rgba(80, 45, 20, 0.22)' : 'rgba(235, 200, 150, 0.22)';
      context.fillRect((i * 733) % w, (i * 397 + i * i * 7) % h, 7, 5);
    }
    words(context, 'WEEKEND TRIP', w / 2, 100, 84, '#3a1f10');
    for (const [day, place, x, y] of STOPS) {
      context.fillStyle = '#fbf4df';
      context.fillRect(x - 125, y, 250, 200);
      words(context, day, x, y + 75, 58, '#c0392b');
      words(context, place, x, y + 145, 52, '#222222');
    }
    // The string follows the stops as far as it has got.
    const along = (step / STEPS) * (STOPS.length - 1);
    context.strokeStyle = '#c0392b';
    context.lineWidth = 9;
    context.beginPath();
    STOPS.forEach(([, , x, y], i) => {
      if (i === 0) context.moveTo(x, y + 14);
      else if (i - 1 < along) {
        const [, , fromX, fromY] = STOPS[i - 1];
        const t = Math.min(along - i + 1, 1);
        context.lineTo(lerp(fromX, x, t), lerp(fromY, y, t) + 14);
      }
    });
    context.stroke();
    for (const [, , x, y] of STOPS) {
      context.fillStyle = '#fccb06';
      context.beginPath();
      context.arc(x, y + 14, 17, 0, Math.PI * 2);
      context.fill();
    }
  });
  return { object: panel(width, height, board.texture), setJoined: stepped(STEPS, board.repaint) };
}
