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
  const texture = new THREE.TextureLoader().load(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  const picture = panel(0.395, 0.3, texture);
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
