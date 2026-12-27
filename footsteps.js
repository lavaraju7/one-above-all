// Plans where each foot lands on a walk, so feet stay planted instead of sliding. No DOM or three.js here.
// Facing angles: 0 is towards the viewer (+z), positive turns to his left (+x). Feet are always [left, right].
import { clamp01, ease, lerp, lerpAngle } from './motion.js';

const STEP_LENGTH = 0.7;
const STEP_SECONDS = 0.5;
const TURN_SECONDS = 0.42;
const CLIMB_SECONDS = 0.62;
// The most he turns with one foot, and how wide he cuts a corner.
const TURN_PER_STEP = 0.8;
const CORNER = 0.55;
// How far each foot is from the middle line, and how far its toes turn out.
const STANCE = { width: 0.11, toesOut: 0.12 };
const STRIDE = { width: 0.07, toesOut: 0.05 };
const LIFT = 0.05;
// How much lower his hips are with his legs apart than with one passing the other.
const DIP = 0.045;

const angleBetween = (from, to) => lerpAngle(from, to, 1) - from;

function footprint(foot, { x, z, facing }, { width, toesOut }, heightAt) {
  const side = foot === 0 ? 1 : -1;
  const spot = { x: x + side * Math.cos(facing) * width, z: z - side * Math.sin(facing) * width };
  return { ...spot, y: heightAt(spot.x, spot.z), facing: facing + side * toesOut };
}

/** Both feet side by side. */
export const standing = (spot, heightAt) => [0, 1].map((foot) => footprint(foot, spot, STANCE, heightAt));

/** The route as short straight pieces, with its corners rounded off. */
function rounded(points) {
  const line = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [before, corner, after] = [points[i - 1], points[i], points[i + 1]];
    const towards = (to) => {
      const length = Math.hypot(to[0] - corner[0], to[1] - corner[1]);
      const cut = Math.min(CORNER, length / 2) / length;
      return [lerp(corner[0], to[0], cut), lerp(corner[1], to[1], cut)];
    };
    const [enter, leave] = [towards(before), towards(after)];
    for (let step = 0; step <= 8; step += 1) {
      const t = step / 8;
      line.push([0, 1].map((axis) => lerp(lerp(enter[axis], corner[axis], t), lerp(corner[axis], leave[axis], t), t)));
    }
  }
  line.push(points.at(-1));
  return line.filter((point, i) => i === 0 || Math.hypot(point[0] - line[i - 1][0], point[1] - line[i - 1][1]) > 1e-6);
}

/** Evenly spaced places to step along a stretch of the route, each facing the way it runs there. */
function stretchSpots(points) {
  const line = rounded(points);
  const pieces = line.slice(1).map((to, i) => ({ from: line[i], to, length: Math.hypot(to[0] - line[i][0], to[1] - line[i][1]) }));
  const total = pieces.reduce((sum, { length }) => sum + length, 0);
  const count = Math.max(1, Math.round(total / STEP_LENGTH));
  const at = (distance) => {
    let left = distance;
    const piece = pieces.find(({ length }, i) => left <= length || i === pieces.length - 1 || ((left -= length), false));
    const part = clamp01(left / piece.length);
    return {
      x: lerp(piece.from[0], piece.to[0], part), z: lerp(piece.from[1], piece.to[1], part),
      facing: Math.atan2(piece.to[0] - piece.from[0], piece.to[1] - piece.from[1]),
    };
  };
  return Array.from({ length: count + 1 }, (_, i) => at((total * i) / count));
}

function turnSpots(spot, facing) {
  const angle = angleBetween(spot.facing, facing);
  const count = Math.floor(Math.abs(angle) / TURN_PER_STEP);
  return Array.from({ length: count }, (_, i) => ({ ...spot, facing: spot.facing + (angle * (i + 1)) / (count + 1) }));
}

/** The middle of him while both feet are down. */
function centreOf([left, right]) {
  const apart = Math.hypot(left.x - right.x, left.z - right.z);
  const [low, high] = [Math.min(left.y, right.y), Math.max(left.y, right.y)];
  return {
    x: (left.x + right.x) / 2,
    z: (left.z + right.z) / 2,
    // Hips dip when his legs are apart, and on a step the lower leg limits how high they can be.
    y: Math.min((low + high) / 2, low + 0.06) - DIP * Math.min(1, apart / STEP_LENGTH) ** 2,
    facing: lerpAngle(left.facing, right.facing, 0.5),
  };
}

/**
 * Plans a walk through [x, z] points. A point marked [x, z, true] is one he must step on, such as a stair.
 * He starts and ends standing, turning on the spot first or last if he has to.
 */
export function planWalk(points, fromFacing, toFacing, heightAt = () => 0) {
  const start = { x: points[0][0], z: points[0][1], facing: fromFacing };
  const end = { x: points.at(-1)[0], z: points.at(-1)[1], facing: toFacing };
  const spots = [];
  let stretch = [points[0]];
  for (const point of points.slice(1)) {
    stretch.push(point);
    if (!point[2] && point !== points.at(-1)) continue;
    spots.push(...stretchSpots(stretch).slice(spots.length ? 1 : 0));
    stretch = [point];
  }
  const setOff = spots[0].facing;
  const landings = [
    ...turnSpots(start, setOff).map((spot) => ({ spot, stance: STANCE })),
    ...spots.slice(1).map((spot) => ({ spot, stance: STRIDE })),
    ...turnSpots({ ...end, facing: spots.at(-1).facing }, toFacing).map((spot) => ({ spot, stance: STANCE })),
    { spot: end, stance: STANCE }, { spot: end, stance: STANCE },
  ];
  // The foot on the side he turns to goes first.
  return planLandings(standing(start, heightAt), landings, angleBetween(fromFacing, setOff) >= 0 ? 0 : 1, heightAt);
}

/** Turns on the spot. */
export function planTurn(spot, toFacing, heightAt = () => 0) {
  const end = { ...spot, facing: toFacing };
  const landings = [...turnSpots(spot, toFacing), end, end].map((at) => ({ spot: at, stance: STANCE }));
  return planLandings(standing(spot, heightAt), landings, angleBetween(spot.facing, toFacing) >= 0 ? 0 : 1, heightAt);
}

function planLandings(start, landings, firstFoot, heightAt) {
  let feet = start;
  let foot = firstFoot;
  let began = 0;
  const steps = landings.map(({ spot, stance }) => {
    const before = feet;
    const to = footprint(foot, spot, stance, heightAt);
    const from = before[foot];
    feet = before.map((print, i) => (i === foot ? to : print));
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const isClimb = Math.abs(to.y - from.y) > 0.1;
    const seconds = isClimb ? CLIMB_SECONDS : lerp(TURN_SECONDS, STEP_SECONDS, clamp01(length / STEP_LENGTH));
    const step = { foot, before, after: feet, size: clamp01(length / (2 * STEP_LENGTH)), began, seconds };
    foot = 1 - foot;
    began += seconds;
    return step;
  });
  const centres = [centreOf(start), ...steps.map(({ after }) => centreOf(after))];
  // Unwound, so that facings can be blended across several steps.
  centres.forEach((centre, i) => { if (i) centre.facing = centres[i - 1].facing + angleBetween(centres[i - 1].facing, centre.facing); });
  return { steps, centres, seconds: began };
}

/** A smooth curve through b and c. */
const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);

function swingFoot(from, to, size, p) {
  const w = ease(clamp01((p - 0.06) / 0.88));
  const rise = to.y - from.y;
  // Up a stair the foot rises before it goes forward; down one it goes forward first.
  const climb = rise > 0 ? ease(clamp01(w * 1.7)) : ease(clamp01((w - 0.4) * 1.7));
  return {
    x: lerp(from.x, to.x, w), z: lerp(from.z, to.z, w), facing: lerpAngle(from.facing, to.facing, w),
    y: from.y + rise * climb + Math.sin(Math.PI * w) * LIFT * (0.5 + size),
    // Toes trail as the foot leaves the ground and lift before the heel lands.
    pitch: size * lerp(0.6, -0.3, ease(clamp01((p - 0.12) / 0.68))) * (Math.abs(rise) > 0.1 ? 0.5 : 1),
    isDown: false,
  };
}

/** Where his feet and his middle are, a fraction of the way through a plan. */
export function walkAt({ steps, centres, seconds }, fraction) {
  const now = clamp01(fraction) * seconds;
  const index = steps.findIndex(({ began, seconds: length }, i) => now <= began + length || i === steps.length - 1);
  const { foot, before, after, size, began, seconds: length } = steps[index];
  const p = clamp01((now - began) / length);
  const planted = 1 - foot;
  const landed = index > 0 ? steps[index - 1].size : 0;
  const leaves = index < steps.length - 1 ? steps[index + 1].size : 0;
  const feet = [];
  feet[foot] = swingFoot(before[foot], after[foot], size, p);
  feet[planted] = {
    ...before[planted],
    pitch: -0.3 * landed * (1 - ease(clamp01(p / 0.25))) + 0.6 * leaves * ease(clamp01((p - 0.55) / 0.45)),
    isDown: true,
  };
  const around = [-1, 0, 1, 2].map((offset) => centres[Math.min(Math.max(index + offset, 0), centres.length - 1)]);
  const smooth = (axis) => curve(...around.map((centre) => centre[axis]), p);
  const facing = smooth('facing');
  const ahead = ({ x, z }) => x * Math.sin(facing) + z * Math.cos(facing);
  return {
    x: smooth('x'), z: smooth('z'), facing, feet,
    // His hips are highest as one leg passes the other.
    y: lerp(around[1].y, around[2].y, ease(p)) + Math.sin(Math.PI * p) ** 2 * DIP * size,
    // His weight leans over the foot he stands on: positive is to his left.
    sway: Math.sin(Math.PI * p) * (planted === 0 ? 1 : -1) * (0.4 + 0.6 * size),
    // 0 standing, 1 in full stride.
    effort: lerp((landed + size) / 2, (size + leaves) / 2, ease(p)),
    // How far his left foot is ahead of the right, in steps. Arms and shoulders answer to it.
    stride: Math.min(Math.max((ahead(feet[0]) - ahead(feet[1])) / STEP_LENGTH, -1.2), 1.2),
  };
}
