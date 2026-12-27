// Moves the skeleton in models/boy.glb. Turns are about the boy's own axes whatever way a bone points:
// x tips a hanging limb backwards (negative swings it forwards), y turns it, z tilts it sideways.
// His legs are worked out from where his feet are, so they never slide; his arm reaches what he holds.
import * as THREE from 'three';
import { lerp } from './motion.js';

// Fingers hang slightly curled, never flat, and close round what he holds.
const FINGER_CURL = 0.28;
const GRIP_CURL = 1.15;
// How far below the wrist the middle of his fist is.
const FIST = 0.085;
// Sitting puts his hips this much lower and further back than standing.
const SEATED = { down: 0.32, back: 0.42 };
const STOOPED = { down: 0.32, back: 0.14, lean: 0.62 };

// What his upper body does. `arms` and `forearms` are [x, y, z] for the left; the right mirrors it.
const POSES = {
  stand: {},
  sit: { torso: -0.06, arms: [-0.3, 0, 0.02], forearms: [0.04, -0.28, 0] },
  read: { torso: 0.05, head: 0.34, arms: [-0.3, 0, 0], forearms: [-0.95, -0.22, 0] },
  sad: { head: 0.36, torso: 0.1 },
  think: { head: -0.12, armRight: [-0.75, 0, 0], forearmRight: [-2.1, 0.55, 0] },
  phone: { head: 0.34, armRight: [-0.5, 0, 0.05], forearmRight: [-0.95, 0.2, 0], curl: 0.6 },
  wave: { armRight: [-0.3, 0, -2.2], forearmRight: [-0.2, 0, -0.6] },
  speak: { head: -0.05, arms: [-0.35, 0, 0], forearms: [-0.8, -0.1, 0] },
};
const SEATED_POSES = ['sit', 'read'];
// Standing, his arms hang straighter than the model's own resting pose.
const HANGING = { arms: [0.03, 0, 0.09], forearms: [0.48, -0.45, 0] };
const mirror = ([x, y, z]) => [x, -y, -z];

function resolve(name) {
  const pose = POSES[name];
  const arms = pose.arms ?? HANGING.arms;
  const forearms = pose.forearms ?? HANGING.forearms;
  return {
    seated: SEATED_POSES.includes(name) ? 1 : 0,
    curl: pose.curl ?? FINGER_CURL,
    torso: pose.torso ?? 0,
    head: pose.head ?? 0,
    upperarm_l: arms,
    upperarm_r: pose.armRight ?? mirror(arms),
    lowerarm_l: forearms,
    lowerarm_r: pose.forearmRight ?? mirror(forearms),
  };
}

const turned = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YZX'));

/** Prepares a bone so it can be turned about the boy's axes, in place of its own. */
function joint(model, name) {
  const bone = model.getObjectByName(name);
  if (!bone) throw new Error(`boy.glb has no bone called ${name}`);
  const facing = (object) => model.getWorldQuaternion(new THREE.Quaternion()).invert()
    .multiply(object.getWorldQuaternion(new THREE.Quaternion()));
  const parent = facing(bone.parent);
  const unparent = parent.clone().invert();
  const settled = parent.multiply(bone.quaternion);
  return { bone, turn: (rotation) => bone.quaternion.copy(unparent).multiply(rotation).multiply(settled) };
}

/**
 * Bends a limb of two bones so that its end reaches `target`, all measured from its first joint. `bends` is 1 for a
 * knee, which folds backwards, and -1 for an elbow. Returns how to turn each bone.
 */
function reach(upper, lower, target, bends) {
  const longest = (upper.length() + lower.length()) * 0.999;
  const distance = Math.min(target.length(), longest);
  const a = upper.y * lower.y + upper.z * lower.z;
  const b = upper.z * lower.y - upper.y * lower.z;
  const wanted = (distance ** 2 - upper.lengthSq() - lower.lengthSq()) / 2 - upper.x * lower.x;
  const angle = Math.atan2(b, a) + bends * Math.acos(THREE.MathUtils.clamp(wanted / Math.hypot(a, b), -1, 1));
  const fold = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
  const folded = lower.clone().applyQuaternion(fold).add(upper).normalize();
  return [new THREE.Quaternion().setFromUnitVectors(folded, target.clone().normalize()), fold];
}

/** Returns a function that puts the boy where a moment of the journey says, and poses him. */
export function createBoy(model) {
  model.updateMatrixWorld(true);
  const body = model.children[0];
  const ground = body.position.y;
  const names = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'];
  for (const side of ['l', 'r']) names.push(...['upperarm', 'lowerarm', 'thigh', 'calf', 'foot', 'ball'].map((part) => `${part}_${side}`));
  const joints = Object.fromEntries(names.map((name) => [name, joint(model, name)]));
  const place = (name) => model.worldToLocal(model.getObjectByName(name).getWorldPosition(new THREE.Vector3()));
  const between = (from, to) => place(to).sub(place(from));
  const legs = ['l', 'r'].map((side) => ({
    side, thigh: between(`thigh_${side}`, `calf_${side}`), calf: between(`calf_${side}`, `foot_${side}`),
  }));
  const arm = { upper: between('upperarm_r', 'lowerarm_r'), lower: between('lowerarm_r', 'hand_r') };
  const ankle = place('foot_l').y;
  const toes = place('ball_l').z - place('foot_l').z;
  const heel = 0.05;
  const fingers = Object.fromEntries([['l', -1], ['r', 1]].map(([side, sign]) => [side, {
    sign, parts: ['index', 'middle', 'ring', 'pinky'].flatMap((finger) => ['01', '02', '03'].map((part) => joint(model, `${finger}_${part}_${side}`))),
  }]));
  const curl = (side, amount) => {
    const { sign, parts } = fingers[side];
    for (const part of parts) part.turn(turned(0, 0, sign * amount));
  };
  curl('l', FINGER_CURL);
  curl('r', FINGER_CURL);

  /** Where the ankle is above a foot that is flat, up on its toes (pitch above 0) or back on its heel. */
  const ankleOver = ({ x, y, z, facing, pitch }) => {
    const [sin, cos] = [Math.sin(pitch), Math.cos(pitch)];
    const pivot = pitch > 0 ? toes : -heel;
    const forward = pivot - pivot * cos + ankle * sin;
    return new THREE.Vector3(x + Math.sin(facing) * forward, y + ankle * cos + pivot * sin, z + Math.cos(facing) * forward);
  };

  const placeLeg = ({ side, thigh, calf }, foot, hips, facing) => {
    const hip = joints[`thigh_${side}`].bone.getWorldPosition(new THREE.Vector3());
    const unhips = hips.clone().invert();
    const target = model.worldToLocal(ankleOver(foot)).sub(model.worldToLocal(hip)).applyQuaternion(unhips);
    const [swing, bend] = reach(thigh, calf, target, 1);
    joints[`thigh_${side}`].turn(swing);
    joints[`calf_${side}`].turn(bend);
    const flat = turned(foot.pitch, foot.facing - facing, 0);
    joints[`foot_${side}`].turn(swing.clone().multiply(bend).invert().multiply(unhips).multiply(flat));
    // Up on his toes, they stay flat on the ground.
    joints[`ball_${side}`].turn(turned(foot.isDown ? -Math.max(0, foot.pitch) : 0, 0, 0));
  };

  /**
   * `moment` comes from journey.js. `hold` is what his right hand reaches for: a point in the page, how far
   * he has got (0 to 1), and whether his fist closes on it.
   * `stretch` leans him forward from his seat, from 0 to 1.
   */
  return (moment, { hold = null, stretch = 0, seconds = 0 } = {}) => {
    const { x, y, z, facing, feet, sway, stride, stoop } = moment;
    const from = resolve(moment.pose.from);
    const to = resolve(moment.pose.to);
    const { amount } = moment.pose;
    const mix = (key) => lerp(from[key], to[key], amount);
    const seated = mix('seated');
    // Getting up or sitting down, he leans forward to keep his balance.
    const balance = from.seated === to.seated ? 0 : Math.sin(Math.PI * amount) * 0.6;

    model.position.set(x, y, z);
    model.rotation.y = facing;
    body.position.set(
      sway * 0.022,
      ground - 0.012 - seated * SEATED.down - stoop * STOOPED.down,
      -seated * SEATED.back - stoop * STOOPED.back + stretch * 0.1,
    );
    const lean = mix('torso') + Math.abs(stride) * 0.05 + stoop * STOOPED.lean + balance + stretch * 0.85;
    const pelvis = turned(stoop * 0.15, -stride * 0.09, -sway * 0.03);
    joints.pelvis.turn(pelvis);
    // The shoulders turn against the hips. The bend is shared along the back. He breathes a little, too.
    const breath = Math.sin(seconds * 1.7) * 0.008;
    const back = turned(lean / 3 + breath, stride * 0.065, sway * 0.018);
    for (const name of ['spine_01', 'spine_02', 'spine_03']) joints[name].turn(back);
    const nod = mix('head') - lean * 0.45 + stoop * 0.35 + stretch * 0.3;
    for (const name of ['neck_01', 'head']) joints[name].turn(turned(nod / 2 - breath, -stride * 0.05 + Math.sin(seconds * 0.4) * 0.02, 0));

    // Each arm swings with the opposite leg, and the elbow folds as it comes forward.
    const armTurn = (name, swing, fold) => {
      const [ax, ay, az] = from[name].map((value, axis) => lerp(value, to[name][axis], amount));
      return turned(ax + swing + fold, ay, az);
    };
    const swings = { l: stride * 0.32, r: -stride * 0.32 };
    for (const side of ['l', 'r']) {
      joints[`upperarm_${side}`].turn(armTurn(`upperarm_${side}`, swings[side], 0));
      joints[`lowerarm_${side}`].turn(armTurn(`lowerarm_${side}`, 0, -Math.max(0, -swings[side]) * 0.7 - Math.abs(stride) * 0.1));
    }
    model.updateMatrixWorld(true);
    feet.forEach((foot, i) => placeLeg(legs[i], foot, pelvis, facing));

    if (hold?.amount) {
      const chest = pelvis.clone().multiply(back).multiply(back).multiply(back);
      const shoulder = model.worldToLocal(joints.upperarm_r.bone.getWorldPosition(new THREE.Vector3()));
      const target = model.worldToLocal(hold.point.clone()).sub(shoulder);
      // His fist is past his wrist, so the wrist stops short of the thing itself.
      target.setLength(Math.max(0.1, target.length() - FIST)).applyQuaternion(chest.invert());
      const turns = reach(arm.upper, arm.lower, target, -1);
      const usual = ['upperarm_r', 'lowerarm_r'].map((name) => armTurn(name, 0, 0));
      ['upperarm_r', 'lowerarm_r'].forEach((name, i) => joints[name].turn(usual[i].slerp(turns[i], hold.amount)));
    }
    curl('r', Math.max(lerp(FINGER_CURL, GRIP_CURL, hold?.isClosed ? hold.amount : 0), mix('curl')));
    model.updateMatrixWorld(true);
  };
}
