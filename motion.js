// The maths that ties scrolling to the story. No DOM or three.js here.

/** Fractional beat index for a scroll point, given each beat's centre in ascending order. */
export function positionAt(centres, point) {
  const next = centres.findIndex((centre) => centre > point);
  if (next === 0) return 0;
  if (next === -1) return centres.length - 1;
  return next - 1 + (point - centres[next - 1]) / (centres[next] - centres[next - 1]);
}

export const lerp = (from, to, t) => from + (to - from) * t;

export const clamp01 = (value) => Math.min(Math.max(value, 0), 1);

/** Eases in and out, so the story rests while a beat is being read. */
export const ease = (t) => t * t * (3 - 2 * t);

// How far into (and out of) a journey he gets up, turns and sits down.
const SETTLE = 0.14;
// How much of a bus journey is spent getting on or off, and watching the bus pull away afterwards.
const BOARDING = 0.3;
const PULLING_AWAY = 0.14;

/** The point a fraction of the way along a line through several [x, z] points, and the way it runs there. */
export function along(points, fraction) {
  const legs = points.slice(1).map((to, index) => {
    const from = points[index];
    return { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]) };
  });
  const total = legs.reduce((sum, { length }) => sum + length, 0);
  let left = clamp01(fraction) * total;
  const last = legs.length - 1;
  const index = legs.findIndex((leg, i) => i === last || left <= leg.length);
  const { from, to, length } = legs[index];
  const part = length ? clamp01(left / length) : 0;
  return {
    x: lerp(from[0], to[0], part),
    z: lerp(from[1], to[1], part),
    heading: Math.atan2(to[0] - from[0], to[1] - from[1]),
    travelled: clamp01(fraction) * total,
  };
}

/**
 * Where the boy is between two beats. When they are in different places he walks there through any
 * `via` points: `walking` rises from 0 to 1 as he sets off and falls back as he arrives.
 * `blend` goes from the first beat to the second.
 */
export function journey(from, to, t) {
  const points = [from.at, ...(to.via ?? []), to.at];
  const isStaying = from.at[0] === to.at[0] && from.at[1] === to.at[1];
  const walking = isStaying ? 0 : ease(clamp01(Math.min(t, 1 - t) / SETTLE));
  const progress = ease(clamp01((t - SETTLE / 2) / (1 - SETTLE)));
  return { ...along(points, progress), walking, blend: ease(t) };
}

/** An angle part of the way from one to another, turning the short way round. */
export const lerpAngle = (from, to, t) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;

/**
 * The bus between two beats. `aboard` is how far onto it the boy is (0 on his feet, 1 in his seat), `drive` how
 * far the bus has gone, and `leaving` how far it has driven off without him. It waits while he gets on and off.
 */
export function busRide(from, to, t) {
  const boards = from.by !== 'bus';
  const alights = to.by === 'bus' && to.pose !== 'sit';
  const start = boards ? BOARDING : 0;
  const end = alights ? 1 - BOARDING - PULLING_AWAY : 1;
  const drive = ease(clamp01((t - start) / (end - start)));
  if (boards) return { aboard: ease(clamp01(t / BOARDING)), drive, leaving: 0 };
  if (!alights) return { aboard: 1, drive, leaving: 0 };
  return { aboard: 1 - ease(clamp01((t - end) / BOARDING)), drive, leaving: clamp01((t - end - BOARDING) / PULLING_AWAY) };
}

/** Camera distance that fits a frame into the usable part of the screen. */
export function fitDistance(frame, { aspect, usableWidth, usableHeight, fovDegrees }) {
  const perUnit = 2 * Math.tan((fovDegrees * Math.PI) / 360);
  return Math.max(frame.height / (perUnit * usableHeight), frame.width / (perUnit * aspect * usableWidth));
}
