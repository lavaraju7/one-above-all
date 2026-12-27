// Decides which scene to download next: always the one closest to where the reader is.
// Each beat's `scenes` in beats.js says what must be there for it to look right.

// This close to a beat, only that beat's scenes are in the picture.
const AT_BEAT = 0.05;

/** The scenes in the picture at a position: those of the beat he is at, or of both beats he is between. */
export function scenesAt(beats, position) {
  const from = Math.max(Math.floor(position + AT_BEAT), 0);
  const to = Math.min(Math.ceil(position - AT_BEAT), beats.length - 1);
  return [...new Set(beats.slice(Math.min(from, to), Math.max(from, to) + 1).flatMap(({ scenes }) => scenes))];
}

/** All scenes, closest to the position first. Of two equally close, the one ahead comes first. */
export function byCloseness(beats, position) {
  const distances = new Map();
  beats.forEach(({ scenes }, index) => {
    const distance = Math.abs(index - position) + (index < position ? 0.01 : 0);
    for (const name of scenes) distances.set(name, Math.min(distances.get(name) ?? Infinity, distance));
  });
  return [...distances.keys()].sort((a, b) => distances.get(a) - distances.get(b));
}

/**
 * Downloads every scene once. `load(name)` adds one to the world.
 * A scene that fails counts as arrived, so the story goes on without it; `onError` hears about it.
 */
export function createSceneQueue(beats, load, onError) {
  const started = new Map();
  const arrived = new Set();
  const start = (name) => {
    if (!started.has(name)) started.set(name, load(name).catch(onError).then(() => { arrived.add(name); }));
    return started.get(name);
  };
  const isReady = (position) => scenesAt(beats, position).every((name) => arrived.has(name));
  /** Starts what a position needs straight away, without waiting for other downloads. */
  const fetchFor = (position) => Promise.all(scenesAt(beats, position).map(start));
  /** Downloads the rest one by one, looking again before each at where the reader is. */
  const fetchAll = async (getPosition) => {
    for (;;) {
      const next = byCloseness(beats, getPosition()).find((name) => !started.has(name));
      if (!next) return;
      await start(next);
    }
  };
  return { isReady, fetchFor, fetchAll };
}
