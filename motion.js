// The maths that ties scrolling to the scene. No DOM or three.js here.

/** Fractional scene index for a scroll point, given each scene's centre in ascending order. */
export function positionAt(centres, point) {
  const next = centres.findIndex((centre) => centre > point);
  if (next === 0) return 0;
  if (next === -1) return centres.length - 1;
  return next - 1 + (point - centres[next - 1]) / (centres[next] - centres[next - 1]);
}

export const lerp = (from, to, t) => from + (to - from) * t;

/** Eases in and out, so the scene rests while a chapter is being read. */
export const ease = (t) => t * t * (3 - 2 * t);
