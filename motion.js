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

/** An angle part of the way from one to another, turning the short way round. */
export const lerpAngle = (from, to, t) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;

/** Camera distance that fits a frame into the usable part of the screen. */
export function fitDistance(frame, { aspect, usableWidth, usableHeight, fovDegrees }) {
  const perUnit = 2 * Math.tan((fovDegrees * Math.PI) / 360);
  return Math.max(frame.height / (perUnit * usableHeight), frame.width / (perUnit * aspect * usableWidth));
}
