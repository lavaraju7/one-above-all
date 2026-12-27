// Moves the skeleton in models/boy.glb. Angles are in radians, about the boy's own axes whatever way a
// bone points: x tips a hanging limb backwards (negative swings it forwards), y turns it, z tilts it sideways.
import * as THREE from 'three';
import { lerp } from './motion.js';

// How high his hip joints are when he stands, and how far one full step cycle carries him.
const HIP_HEIGHT = 0.93;
const STRIDES_PER_UNIT = 0.68;
// Fingers hang slightly curled, never flat.
const FINGER_CURL = 0.28;

// Only what differs from standing. `arms` and `forearms` are [x, y, z] for the left; the right mirrors it.
const POSES = {
  stand: {},
  sit: { hipHeight: 0.6, thighs: -1.45, knees: 1.4, torso: -0.06, arms: [-0.4, 0, 0], forearms: [-0.12, -0.12, 0] },
  read: { hipHeight: 0.6, thighs: -1.45, knees: 1.4, torso: 0.05, head: 0.34, arms: [-0.3, 0, 0], forearms: [-0.95, -0.22, 0] },
  sad: { head: 0.36, torso: 0.1 },
  think: { head: -0.12, armRight: [-0.75, 0, 0], forearmRight: [-2.1, 0.55, 0] },
  phone: { head: 0.34, armRight: [-0.5, 0, 0.05], forearmRight: [-0.95, 0.2, 0] },
  wave: { armRight: [-0.3, 0, -2.2], forearmRight: [-0.2, 0, -0.6] },
  speak: { head: -0.05, arms: [-0.35, 0, 0], forearms: [-0.8, -0.1, 0] },
};
const NONE = [0, 0, 0];
const mirror = ([x, y, z]) => [x, -y, -z];

function resolve(name) {
  const pose = POSES[name];
  const arms = pose.arms ?? NONE;
  const forearms = pose.forearms ?? NONE;
  return {
    drop: HIP_HEIGHT - (pose.hipHeight ?? HIP_HEIGHT),
    torso: [pose.torso ?? 0, 0, 0],
    head: [pose.head ?? 0, 0, 0],
    upperarm_l: arms,
    upperarm_r: pose.armRight ?? mirror(arms),
    lowerarm_l: forearms,
    lowerarm_r: pose.forearmRight ?? mirror(forearms),
    thigh_l: [pose.thighs ?? 0, 0, 0],
    thigh_r: [pose.thighs ?? 0, 0, 0],
    calf_l: [pose.knees ?? 0, 0, 0],
    calf_r: [pose.knees ?? 0, 0, 0],
  };
}

/** How each joint sits part of the way through a stride. */
function walkPose(travelled) {
  const step = travelled * STRIDES_PER_UNIT * Math.PI * 2;
  const swing = Math.sin(step);
  const lift = Math.cos(step);
  const leg = (side) => ({
    thigh: [-0.06 - side * swing * 0.45, 0, 0],
    calf: [0.12 + Math.max(0, side * lift) * 0.95, 0, 0],
  });
  const left = leg(1);
  const right = leg(-1);
  return {
    drop: 0.035 * swing * swing,
    torso: [0.05, swing * 0.07, 0],
    head: [0, -swing * 0.05, 0],
    upperarm_l: [swing * 0.42, 0, 0.04],
    upperarm_r: [-swing * 0.42, 0, -0.04],
    lowerarm_l: [-0.05 - Math.max(0, -swing) * 0.25, 0, 0],
    lowerarm_r: [-0.05 - Math.max(0, swing) * 0.25, 0, 0],
    thigh_l: left.thigh,
    thigh_r: right.thigh,
    calf_l: left.calf,
    calf_r: right.calf,
  };
}

/** Prepares a bone so it can be turned about the boy's axes, in place of its own. */
function joint(model, name) {
  const bone = model.getObjectByName(name);
  if (!bone) throw new Error(`boy.glb has no bone called ${name}`);
  const facing = (object) => model.getWorldQuaternion(new THREE.Quaternion()).invert()
    .multiply(object.getWorldQuaternion(new THREE.Quaternion()));
  const parent = facing(bone.parent);
  const unparent = parent.clone().invert();
  const settled = parent.multiply(bone.quaternion);
  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler();
  return (x, y, z) => {
    turn.setFromEuler(angles.set(x, y, z, 'YZX'));
    bone.quaternion.copy(unparent).multiply(turn).multiply(settled);
  };
}

/** Returns a function that poses the boy: a blend of two named poses, mixed with the walk cycle. */
export function createBoy(model) {
  model.updateMatrixWorld(true);
  const body = model.children[0];
  const ground = body.position.y;
  const limbs = ['upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'];
  const joints = Object.fromEntries(limbs.map((name) => [name, joint(model, name)]));
  const spine = ['spine_01', 'spine_02'].map((name) => joint(model, name));
  const neck = ['neck_01', 'head'].map((name) => joint(model, name));
  for (const [side, sign] of [['l', -1], ['r', 1]]) {
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      for (const part of ['01', '02', '03']) joint(model, `${finger}_${part}_${side}`)(0, 0, sign * FINGER_CURL);
    }
  }

  return ({ fromPose, toPose, blend, walking, travelled, seconds = 0 }) => {
    const from = resolve(fromPose);
    const to = resolve(toPose);
    const walk = walkPose(travelled);
    const mix = (a, b, c) => lerp(lerp(a, b, blend), c, walking);
    const turn = (name) => from[name].map((value, axis) => mix(value, to[name][axis], walk[name][axis]));
    for (const name of limbs) joints[name](...turn(name));
    // A bend of the back or neck is shared between two bones. He breathes a little, too.
    const breath = Math.sin(seconds * 1.7) * 0.008;
    const [lean, twist, tilt] = turn('torso');
    for (const bend of spine) bend(lean / 2 + breath, twist / 2, tilt / 2);
    const [nod, look, cock] = turn('head');
    for (const bend of neck) bend(nod / 2 - breath, look / 2 + Math.sin(seconds * 0.4) * 0.02, cock / 2);
    body.position.y = ground - mix(from.drop, to.drop, walk.drop);
  };
}
