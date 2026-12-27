// Turns the story's beats into one continuous performance: for any point in the story it says where he is, where his
// feet are, what he holds, and where his suitcase and the bus are. No DOM or three.js here.
import { planTurn, planWalk, standing, walkAt } from './footsteps.js';
import { clamp01, ease, lerp, lerpAngle } from './motion.js';

// Places on the bus, measured from the middle of its underside. Match blender/bus.py.
const ROAD_Z = -5.2;
const FLOOR = 0.85;
const TREAD = { height: 0.46, inner: 0.68, outer: 1.15 };
const ENTER_X = 3.05;
const EXIT_X = 3.25;
// Where he puts his suitcase down, by the door, and where he stands before he sits.
const LUGGAGE = [3.05, 0.15];
const SEAT = [1.88, 0.5];
// The suitcase is on his right, so he keeps to one side of the door going in and to the other coming out.
const doorway = (x) => [[x, 1.5, true], [x, 1.01, true], [x, 0.45, true]];
const STEPS_IN = doorway(ENTER_X);
const STEPS_OUT = doorway(EXIT_X).reverse();
const INTO_BUS = Math.PI;
const ALONG_BUS = Math.PI / 2;
// How the bus leaves the city: how hard it speeds up, how fast it goes, and how long until it is out of sight.
const LEAVING = { acceleration: 1.5, speed: 8.5, seconds: 9 };
/** How far the bus has gone, a while after it set off. */
export const busGone = (seconds) => {
  const { acceleration, speed } = LEAVING;
  const speedingUp = Math.min(seconds, speed / acceleration);
  return (acceleration * speedingUp ** 2) / 2 + speed * (seconds - speedingUp);
};
export const BUS_LEAVES_IN = LEAVING.seconds;

// Ground that stands above 0: [x from, x to, z from, z to, height]. Match the rugs, paths and steps in blender/.
const RAISED = [
  [1.4, 4.5, -1.3, 0.9, 0.018], [7.55, 10.75, -1.1, 1.0, 0.018], [20.4, 23, -1.2, 0.8, 0.018],
  [98.05, 100.45, -13.65, -11.35, 0.168], [88.8, 101.7, -14.6, -9.6, 0.15],
  [88.9, 91.1, -9.6, -9.25, 0.15], [88.9, 91.1, -9.25, -8.95, 0.075],
  [24, 28.6, 0.45, 1.6, 0.015], [27.4, 28.6, -3.1, 0.45, 0.014], [28.6, 34.4, -3.1, -1.3, 0.03],
];
const groundAt = (x, z) => RAISED.find(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)?.[4] ?? 0;
const busFloorAt = (x, z) => {
  const inwards = z - ROAD_Z;
  if (inwards < TREAD.inner) return FLOOR;
  return inwards < TREAD.outer ? TREAD.height : groundAt(x, z);
};

const SEATED = ['sit', 'type'];
const SECONDS = { pose: 0.7, sit: 1.1, lift: 1.3, drive: 3.4 };
// He pauses this long at each end of a leg.
const REST_SECONDS = 0.25;
/** The size the page shows models/suitcase.glb at. */
export const CASE_SCALE = 0.8;
// How high its handle is, how far off its middle, and half its length.
const CASE = { handle: 0.555 * CASE_SCALE, offset: 0.051 * CASE_SCALE, half: 0.35 * CASE_SCALE };
// Where his right fist is when he carries it, from the ground under him.
const CARRY = { side: 0.27, height: 0.8 };
const PUT_DOWN_AHEAD = 0.06;
const RISES_EARLY = 0.055;
// The least room under the suitcase as he carries it over something.
const CLEARANCE = 0.09;

const beside = ({ x, z, facing }, right, ahead) => ({
  x: x - Math.cos(facing) * right + Math.sin(facing) * ahead,
  z: z + Math.sin(facing) * right + Math.cos(facing) * ahead,
});
/** The suitcase standing at his right when he is at `spot`. */
const caseBeside = (spot, y) => ({ ...beside(spot, CARRY.side + CASE.offset, PUT_DOWN_AHEAD), y, facing: spot.facing });

/** How high the suitcase has to be to clear steps in front of and behind him. */
function clearHeight(spot, heightAt) {
  let least = 0;
  for (let ahead = -0.7; ahead <= 0.8; ahead += 0.05) {
    const { x, z } = beside(spot, CARRY.side + CASE.offset, ahead);
    least = Math.max(least, heightAt(x, z) + CLEARANCE - Math.max(0, Math.abs(ahead) - CASE.half) * 1.6);
  }
  return least;
}

/** Adds where the suitcase is and what his right hand is doing. `grasp` is there while he bends to the suitcase. */
function withSuitcase({ grasp, ...state }, heightAt) {
  const { stoop = 0 } = grasp ?? {};
  if (state.suitcase !== 'held') {
    if (!grasp) return state;
    const { x, z } = beside(grasp.spot, CARRY.side, PUT_DOWN_AHEAD);
    return { ...state, stoop, hold: { x, y: state.suitcase.y + CASE.handle, z, amount: stoop, isClosed: true } };
  }
  // It swings a little with his arm.
  const ahead = lerp(0.02 + state.stride * 0.06, PUT_DOWN_AHEAD, stoop);
  const carried = Math.max(state.y + CARRY.height - CASE.handle, clearHeight(state, heightAt));
  // His back straightens before his knees do, so half way up it is a little higher than half way.
  const y = grasp ? lerp(carried, grasp.floor, stoop) + RISES_EARLY * 4 * stoop * (1 - stoop) : carried;
  return {
    ...state, stoop, load: 1 - stoop,
    suitcase: { ...beside(state, CARRY.side + CASE.offset, ahead), y, facing: state.facing },
    hold: { ...beside(state, CARRY.side, ahead), y: y + CASE.handle, amount: 1, isClosed: true },
  };
}

/** A leg of the story while it is being written: a list of actions and where each leaves him. */
class Leg {
  constructor(spot, heightAt, suitcase) {
    Object.assign(this, { spot, heightAt, suitcase, actions: [], busX: null, hasBusLeft: false });
  }

  add(seconds, at) {
    this.actions.push({ seconds, at, busX: this.busX, hasBusLeft: this.hasBusLeft, heightAt: this.heightAt });
  }

  still(spot = this.spot) {
    const feet = standing(spot, this.heightAt).map((foot) => ({ ...foot, pitch: 0, isDown: true }));
    return { ...spot, y: Math.min(feet[0].y, feet[1].y), feet, sway: 0, stride: 0, effort: 0 };
  }

  /** `returning` is the way he takes when the reader scrolls back, if it is not the same: [x, z] points in the same order. */
  walk(points, facing, returning = points) {
    const begins = [this.spot.x, this.spot.z];
    const route = [begins, ...points];
    const there = planWalk(route, this.spot.facing, facing, this.heightAt);
    // Scrolling back, he turns round and walks there.
    const back = planWalk([begins, ...returning].reverse(), facing, this.spot.facing, this.heightAt);
    const { suitcase } = this;
    this.add(there.seconds, (p) => ({ ...walkAt(there, p), back: walkAt(back, 1 - p), suitcase }));
    this.spot = { x: points.at(-1)[0], z: points.at(-1)[1], facing };
  }

  turn(facing) {
    const plan = planTurn(this.spot, facing, this.heightAt);
    const { suitcase } = this;
    this.add(plan.seconds, (p) => ({ ...walkAt(plan, p), suitcase }));
    this.spot = { ...this.spot, facing };
  }

  /** Goes from one pose to another without moving his feet. */
  pose(from, to) {
    if (from === to) return;
    const still = this.still();
    const isSitting = SEATED.includes(from) !== SEATED.includes(to);
    const { suitcase } = this;
    this.add(isSitting ? SECONDS.sit : SECONDS.pose, (p) => ({ ...still, suitcase, pose: { from, to, amount: ease(p) } }));
  }

  /** Bends down to take hold of the suitcase, or to let go of it. */
  handle(isTaking) {
    const still = this.still();
    const { spot } = this;
    const floor = this.heightAt(spot.x, spot.z);
    const standsAt = caseBeside(spot, floor);
    this.add(SECONDS.lift, (p) => {
      const stoop = ease(1 - Math.abs(2 * p - 1));
      const isHeld = isTaking === p > 0.5;
      return { ...still, suitcase: isHeld ? 'held' : standsAt, grasp: { spot, floor, stoop } };
    });
    this.suitcase = isTaking ? 'held' : standsAt;
  }
}

function playing(leg) {
  const total = leg.actions.reduce((sum, { seconds }) => sum + seconds, 0);
  const whole = total + 2 * REST_SECONDS;
  return {
    seconds: whole,
    at(t) {
      let now = Math.min(Math.max(t * whole - REST_SECONDS, 0), total);
      const last = leg.actions.length - 1;
      const action = leg.actions.find(({ seconds }, i) => now <= seconds || i === last || ((now -= seconds), false));
      const p = clamp01(now / action.seconds);
      return { busX: action.busX?.(p), hasBusLeft: action.hasBusLeft, heightAt: action.heightAt, ...action.at(p) };
    },
  };
}

function legBetween(from, to, suitcase, stops) {
  const spot = { x: from.at[0], z: from.at[1], facing: from.facing };
  const leg = new Leg(spot, groundAt, suitcase);
  if (to.by === 'bus') return to.pose === 'sit' ? boarding(leg, from, stops) : alighting(leg, to, stops);
  const isStaying = from.at[0] === to.at[0] && from.at[1] === to.at[1];
  const carries = from.luggage && !isStaying;
  // What was put down facing one way is picked up facing that way again.
  if (carries) {
    leg.pose(from.pose, 'stand');
    if (Math.abs(from.facing - suitcase.facing) > 0.2) leg.turn(suitcase.facing);
    else leg.spot.facing = suitcase.facing;
    leg.handle(true);
  } else if (isStaying) {
    leg.pose(from.pose, 'stand');
    if (Math.abs(from.facing - to.facing) > 0.2) leg.turn(to.facing);
    leg.pose('stand', to.pose);
    return leg;
  } else leg.pose(from.pose, 'stand');
  if (to.fetch) {
    leg.walk(to.fetch.via, to.fetch.facing);
    leg.handle(true);
  }
  if (to.drop) {
    leg.walk(to.drop.via, to.drop.facing, to.drop.viaBack);
    leg.handle(false);
  }
  leg.walk([...(to.via ?? []), to.at], to.facing, [...(to.viaBack ?? to.via ?? []), to.at]);
  if (to.luggage) leg.handle(false);
  leg.pose('stand', to.pose);
  return leg;
}

/** Points on the bus as places in the page. */
const onBus = (busX, points) => points.map(([x, z, isExact]) => [busX + x, ROAD_Z + z, isExact]);

function boarding(leg, from, { stopX, rideX }) {
  leg.busX = () => stopX;
  leg.heightAt = busFloorAt;
  leg.pose(from.pose, 'stand');
  leg.handle(true);
  leg.walk(onBus(stopX, [...STEPS_IN, LUGGAGE]), INTO_BUS, onBus(stopX, [...doorway(EXIT_X), LUGGAGE]));
  leg.handle(false);
  leg.walk(onBus(stopX, [[SEAT[0], 0], SEAT]), ALONG_BUS);
  leg.pose('stand', 'sit');
  drive(leg, stopX, stopX, rideX);
  return leg;
}

/** Rides in his seat. Everything on board was placed with the bus at `placedAt`, and moves with it. */
function drive(leg, placedAt, startX, endX) {
  const still = leg.still();
  const { suitcase } = leg;
  leg.busX = (p) => lerp(startX, endX, ease(p));
  leg.add(SECONDS.drive, (p) => {
    const shift = lerp(startX, endX, ease(p)) - placedAt;
    const moved = (thing) => ({ ...thing, x: thing.x + shift });
    return {
      ...moved(still), feet: still.feet.map(moved), suitcase: moved(suitcase),
      pose: { from: 'sit', to: 'sit', amount: 0 }, driving: Math.sin(Math.PI * p),
    };
  });
}

function alighting(leg, to, { rideX, cityX }) {
  const [seat, luggage] = onBus(cityX, [SEAT, LUGGAGE]);
  leg.heightAt = busFloorAt;
  leg.spot = { x: seat[0], z: seat[1], facing: ALONG_BUS };
  leg.suitcase = caseBeside({ x: luggage[0], z: luggage[1], facing: INTO_BUS }, FLOOR);
  drive(leg, cityX, rideX, cityX);
  leg.busX = () => cityX;
  leg.pose('sit', 'stand');
  leg.walk(onBus(cityX, [[SEAT[0], 0], LUGGAGE]), INTO_BUS);
  leg.handle(true);
  leg.walk([...onBus(cityX, STEPS_OUT), to.at], to.facing, [...onBus(cityX, [...STEPS_IN].reverse()), to.at]);
  // Once he is clear, the bus drives off.
  leg.hasBusLeft = true;
  leg.handle(false);
  leg.pose('stand', to.pose);
  return leg;
}

const POSE_NONE = { from: 'stand', to: 'stand', amount: 0 };

/** Blends the walk one way with the walk the other way while he turns round. */
function facingBack(state, amount) {
  if (!state.back || !amount) return state;
  const { back } = state;
  const mix = (key) => lerp(state[key], back[key], amount);
  const blend = (a, b) => ({
    ...a, x: lerp(a.x, b.x, amount), y: lerp(a.y, b.y, amount), z: lerp(a.z, b.z, amount),
    pitch: lerp(a.pitch, b.pitch, amount), facing: lerpAngle(a.facing, b.facing, amount),
  });
  return {
    ...state, x: mix('x'), y: mix('y'), z: mix('z'), sway: mix('sway'), stride: mix('stride'), effort: mix('effort'),
    facing: lerpAngle(state.facing, back.facing, amount), feet: state.feet.map((foot, i) => blend(foot, back.feet[i])),
  };
}

/**
 * The whole story. `stateAt(position)` describes the moment at a fractional beat index. After `hasBusLeft` the bus
 * drives off in its own time: `busX` is where it set off from, see busGone.
 */
export function createJourney(beats) {
  const ride = beats.findIndex(({ by }) => by === 'bus');
  const stops = { stopX: beats[ride - 1].at[0] - ENTER_X, rideX: beats[ride].at[0] - SEAT[0], cityX: beats[ride + 1].at[0] - EXIT_X };
  const fetchAt = beats.findIndex(({ fetch }) => fetch);
  const { via, facing } = beats[fetchAt].fetch;
  const waiting = { x: via.at(-1)[0], z: via.at(-1)[1], facing };
  let suitcase = caseBeside(waiting, groundAt(waiting.x, waiting.z));
  const legs = beats.slice(1).map((to, i) => {
    const leg = legBetween(beats[i], to, suitcase, stops);
    suitcase = leg.suitcase;
    return playing(leg);
  });
  return {
    /** How long he would take from one beat to the next at his own pace. */
    secondsAt: (position) => legs[Math.min(Math.floor(position), legs.length - 1)].seconds,
    /** `backwards` goes from 0 to 1 when the reader scrolls back. */
    stateAt(position, backwards = 0) {
      const index = Math.min(Math.floor(position), legs.length - 1);
      const { heightAt, ...state } = legs[index].at(position - index);
      const parked = index < ride ? stops.stopX : stops.cityX;
      return {
        pose: POSE_NONE, stoop: 0, driving: 0, hold: null, ...withSuitcase(facingBack(state, backwards), heightAt),
        busX: state.busX ?? parked, hasBusLeft: state.hasBusLeft || index > ride, isOnBus: index === ride - 1 || index === ride,
      };
    },
  };
}
