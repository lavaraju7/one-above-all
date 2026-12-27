// Moves the skeleton in models/boy.glb. Turns are about the boy's own axes whatever way a bone points:
// x tips a hanging limb backwards (negative swings it forwards), y turns it, z tilts it sideways.
// His legs are worked out from where his feet are, so they never slide; his arm reaches what he holds.
import * as THREE from 'three';
import { lerp } from './motion.js';

// How far each finger folds at its three joints. They hang slightly curled, never flat, and close round what he holds.
const RELAXED = [0.34, 0.62, 0.4];
const FIST_CURL = [1.05, 1.2, 1.0];
// How far his thumb comes in beside his fingers, and over his palm.
const THUMB_RELAXED = [0.7, 0.15];
// How far the backs of his hands turn forwards as his arms hang.
const HAND_TURN = 0.4;
// Standing on a leg, its knee keeps this little bend.
const SOFT_KNEE = 0.15;
// How gently his hips give way as a leg runs out of reach, in metres.
const GIVE = 0.008;
// How far below the wrist the middle of his fist is.
const FIST = 0.085;
// Sitting puts his hips this much lower and further back than standing.
const SEATED = { down: 0.32, back: 0.42 };
const STOOPED = { down: 0.32, back: 0.14, lean: 0.62 };
// Something heavy in his right hand makes him lean the other way.
const COUNTERWEIGHT = 0.03;

/** Where the phone is while he reads it, in his own coordinates: its middle, its top, and the way its screen looks. */
export const PHONE = (() => {
  const facing = new THREE.Vector3(0.1, 0.62, -0.78).normalize();
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(facing, -facing.y).normalize();
  return { middle: new THREE.Vector3(-0.07, 1.27, 0.35), up, facing, right: up.clone().cross(facing) };
})();

// Where his right hand goes when a pose needs it somewhere exact: the wrist, the way his fingers point and the way
// his palm looks. `index` is for when that finger does not fold like the others. `seconds` keeps going, for things that move.
const RIGHT_HAND = {
  // The phone lies across his fingers, which come round its far edge. His thumb taps the screen.
  phone(seconds) {
    const { middle, up, facing, right } = PHONE;
    const fingers = up.clone().multiplyScalar(0.45).addScaledVector(right, -0.89);
    const tap = Math.max(0, Math.sin(seconds * 9)) * Math.max(0, Math.sin(seconds * 1.1));
    return {
      wrist: middle.clone().addScaledVector(fingers, -0.1).addScaledVector(facing, -0.036).addScaledVector(up, -0.02),
      fingers, palm: facing, curl: [-0.1, 0.75, 0.8], index: [-0.12, 0.05, 0.1], thumb: [0.25, 0.95 + tap * 0.12],
    };
  },
  think: () => ({
    wrist: new THREE.Vector3(-0.09, 1.37, 0.2), fingers: new THREE.Vector3(0.35, 0.9, -0.1), palm: new THREE.Vector3(0.5, -0.1, -0.85),
    curl: [0.7, 1.2, 0.8], thumb: [0.2, 0.1],
  }),
  wave(seconds) {
    const side = Math.sin(seconds * 6) * 0.35;
    return {
      wrist: new THREE.Vector3(-0.42 + side * 0.12, 1.55, 0.17), fingers: new THREE.Vector3(side - 0.1, 1, 0), palm: new THREE.Vector3(0.1, 0, 1),
      curl: [0.05, 0.12, 0.1], thumb: [0, 0],
    };
  },
};

// What his upper body does. `arms` and `forearms` are [x, y, z] for the left; the right mirrors it.
const POSES = {
  stand: {},
  sit: { torso: -0.06, arms: [-0.3, 0, 0.02], forearms: [0.04, -0.28, 0] },
  type: { torso: 0.1, head: 0.14, arms: [-0.42, 0, 0.02], forearms: [-0.8, -0.2, 0] },
  read: { torso: 0.05, head: 0.34, arms: [-0.3, 0, 0], forearms: [-0.95, -0.22, 0] },
  sad: { head: 0.36, torso: 0.1 },
  think: { head: -0.06 },
  phone: { head: 0.36, torso: 0.04 },
  wave: {},
  speak: { head: -0.05, arms: [-0.35, 0, 0], forearms: [-0.8, -0.1, 0] },
};
const SEATED_POSES = ['sit', 'read', 'type'];
// Standing, his arms hang straighter than the model's own resting pose.
const HANGING = { arms: [0.05, 0, 0.07], forearms: [0.4, -0.2, 0] };
const mirror = ([x, y, z]) => [x, -y, -z];

function resolve(name) {
  const pose = POSES[name];
  const arms = pose.arms ?? HANGING.arms;
  const forearms = pose.forearms ?? HANGING.forearms;
  return {
    seated: SEATED_POSES.includes(name) ? 1 : 0,
    torso: pose.torso ?? 0,
    head: pose.head ?? 0,
    upperarm_l: arms,
    upperarm_r: mirror(arms),
    lowerarm_l: forearms,
    lowerarm_r: mirror(forearms),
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

/** The rotation that turns one pair of directions (a hand's fingers and palm) into another. */
function turnBetween(from, to) {
  const frame = ({ fingers, palm }) => {
    const y = fingers.clone().normalize();
    const x = y.clone().cross(palm).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  };
  return frame(to).multiply(frame(from).invert());
}

/** The part of a rotation that spins about `axis`, times `share`. */
function twistOf(rotation, axis, share) {
  const along = rotation.x * axis.x + rotation.y * axis.y + rotation.z * axis.z;
  const angle = 2 * Math.atan2(along, rotation.w);
  return new THREE.Quaternion().setFromAxisAngle(axis, Math.atan2(Math.sin(angle), Math.cos(angle)) * share);
}

/** The least of some lengths, rounded off so that it never changes suddenly. */
const softLeast = (lengths) => {
  const least = Math.min(...lengths);
  return least - GIVE * Math.log(lengths.reduce((sum, length) => sum + Math.exp((least - length) / GIVE), 0));
};

/** Returns a function that puts the boy where a moment of the journey says, and poses him. */
export function createBoy(model) {
  model.updateMatrixWorld(true);
  const body = model.children[0];
  const ground = body.position.y;
  const names = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'];
  for (const side of ['l', 'r']) names.push(...['upperarm', 'lowerarm', 'thigh', 'calf', 'foot', 'ball', 'hand', 'thumb_01'].map((part) => `${part}_${side}`));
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
  // A leg this long still has a soft knee.
  const reachOf = ({ thigh, calf }) => Math.sqrt(thigh.lengthSq() + calf.lengthSq() + 2 * thigh.length() * calf.length() * Math.cos(SOFT_KNEE));
  const legReach = reachOf(legs[0]);
  const hands = Object.fromEntries([['l', -1], ['r', 1]].map(([side, sign]) => {
    const fingers = between(`hand_${side}`, `middle_01_${side}`).normalize();
    const palm = fingers.clone().cross(between(`index_01_${side}`, `pinky_01_${side}`)).multiplyScalar(sign).normalize();
    const thumb = between(`thumb_01_${side}`, `thumb_02_${side}`).normalize();
    return [side, {
      sign, fingers, palm,
      thumbIn: thumb.clone().cross(fingers).normalize(), thumbOver: thumb.clone().cross(palm).normalize(),
      parts: ['index', 'middle', 'ring', 'pinky'].flatMap((finger) => ['01', '02', '03'].map((part, i) => ({ i, finger, joint: joint(model, `${finger}_${part}_${side}`) }))),
    }];
  }));
  const shapeHand = (side, curl, [inwards, over], index = curl) => {
    const { sign, parts, thumbIn, thumbOver } = hands[side];
    for (const { i, finger, joint: part } of parts) part.turn(turned(0, 0, sign * (finger === 'index' ? index : curl)[i]));
    joints[`thumb_01_${side}`].turn(new THREE.Quaternion().setFromAxisAngle(thumbIn, inwards)
      .multiply(new THREE.Quaternion().setFromAxisAngle(thumbOver, over)));
  };
  shapeHand('l', RELAXED, THUMB_RELAXED);
  joints.hand_l.turn(turned(0, -HAND_TURN, 0));
  const mixed = (a, b, t) => a.map((value, i) => lerp(value, b[i], t));

  /** Where the ankle is above a foot that is flat, up on its toes (pitch above 0) or back on its heel. */
  const ankleOver = ({ x, y, z, facing, pitch }) => {
    const [sin, cos] = [Math.sin(pitch), Math.cos(pitch)];
    const pivot = pitch > 0 ? toes : -heel;
    const forward = pivot - pivot * cos + ankle * sin;
    return new THREE.Vector3(x + Math.sin(facing) * forward, y + ankle * cos + pivot * sin, z + Math.cos(facing) * forward);
  };

  const hipOf = ({ side }) => model.worldToLocal(joints[`thigh_${side}`].bone.getWorldPosition(new THREE.Vector3()));

  /** How far his hips can rise before a leg is as straight as it goes. */
  const roomAbove = (leg, foot) => {
    const hip = hipOf(leg);
    const to = model.worldToLocal(ankleOver(foot));
    const across = (to.x - hip.x) ** 2 + (to.z - hip.z) ** 2;
    return to.y + Math.sqrt(Math.max(0, legReach ** 2 - across)) - hip.y;
  };

  const placeLeg = (leg, foot, hips, facing) => {
    const { side, thigh, calf } = leg;
    const unhips = hips.clone().invert();
    const target = model.worldToLocal(ankleOver(foot)).sub(hipOf(leg)).applyQuaternion(unhips);
    const [swing, bend] = reach(thigh, calf, target, 1);
    joints[`thigh_${side}`].turn(swing);
    joints[`calf_${side}`].turn(bend);
    const flat = turned(foot.pitch, foot.facing - facing, 0);
    joints[`foot_${side}`].turn(swing.clone().multiply(bend).invert().multiply(unhips).multiply(flat));
    // Up on his toes, they stay flat on the ground.
    joints[`ball_${side}`].turn(turned(foot.isDown ? -Math.max(0, foot.pitch) : 0, 0, 0));
  };

  /** Turns his right arm so its wrist gets to `wrist`, `amount` of the way from how it hangs. */
  const reachWith = (wrist, chest, usual, amount, hand) => {
    const shoulder = model.worldToLocal(joints.upperarm_r.bone.getWorldPosition(new THREE.Vector3()));
    const [swing, fold] = reach(arm.upper, arm.lower, wrist.clone().sub(shoulder).applyQuaternion(chest.clone().invert()), -1);
    let wristTurn = new THREE.Quaternion();
    if (hand) {
      wristTurn = chest.clone().multiply(swing).multiply(fold).invert().multiply(turnBetween(hands.r, hand));
      // Turning a palm over is mostly done by the forearm.
      const twist = twistOf(wristTurn, arm.lower.clone().normalize(), 0.65);
      fold.multiply(twist);
      wristTurn.premultiply(twist.invert());
    }
    joints.upperarm_r.turn(usual[0].slerp(swing, amount));
    joints.lowerarm_r.turn(usual[1].slerp(fold, amount));
    joints.hand_r.turn(turned(0, HAND_TURN, 0).slerp(wristTurn, amount));
  };

  /**
   * `moment` comes from journey.js. `hold` is what his right hand reaches for: a point in the page, how far
   * he has got (0 to 1), and whether his fist closes on it.
   * `stretch` leans him forward from his seat, from 0 to 1.
   */
  return (moment, { hold = null, stretch = 0, seconds = 0 } = {}) => {
    const { x, y, z, facing, feet, sway, stride, effort = 0, stoop, load = 0 } = moment;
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
    const lean = mix('torso') + effort * 0.045 + stoop * STOOPED.lean + balance + stretch * 0.85;
    const pelvis = turned(stoop * 0.15, -stride * 0.09, -sway * 0.03);
    joints.pelvis.turn(pelvis);
    // The shoulders turn against the hips. The bend is shared along the back. He breathes a little, too.
    const breath = Math.sin(seconds * 1.7) * 0.008;
    const back = turned(lean / 3 + breath, stride * 0.065, sway * 0.018 - load * COUNTERWEIGHT);
    for (const name of ['spine_01', 'spine_02', 'spine_03']) joints[name].turn(back);
    const nod = mix('head') - lean * 0.45 + stoop * 0.35 + stretch * 0.3;
    for (const name of ['neck_01', 'head']) joints[name].turn(turned(nod / 2 - breath, -stride * 0.05 + Math.sin(seconds * 0.4) * 0.02, load * COUNTERWEIGHT));

    // Each arm swings with the opposite leg, and the elbow folds as it comes forward.
    const armTurn = (name, swing, fold) => {
      const [ax, ay, az] = from[name].map((value, axis) => lerp(value, to[name][axis], amount));
      return turned(ax + swing + fold, ay, az);
    };
    const swings = { l: stride * 0.3, r: -stride * 0.3 };
    for (const side of ['l', 'r']) {
      joints[`upperarm_${side}`].turn(armTurn(`upperarm_${side}`, swings[side], 0));
      joints[`lowerarm_${side}`].turn(armTurn(`lowerarm_${side}`, 0, -(0.5 - swings[side]) * 0.3 * effort));
    }
    model.updateMatrixWorld(true);
    // His hips ride as high as the leg he stands on lets them, unless he bends down or sits.
    const upright = (1 - seated) * (1 - stoop);
    const tallest = legReach + ankle - hipOf(legs[0]).y;
    body.position.y += upright * softLeast([tallest, ...legs.map((leg, i) => roomAbove(leg, feet[i]))]);
    model.updateMatrixWorld(true);
    feet.forEach((foot, i) => placeLeg(legs[i], foot, pelvis, facing));

    joints.hand_r.turn(turned(0, HAND_TURN, 0));
    let curl = RELAXED;
    let index = RELAXED;
    let thumb = THUMB_RELAXED;
    const chest = pelvis.clone().multiply(back).multiply(back).multiply(back);
    const usual = () => ['upperarm_r', 'lowerarm_r'].map((name) => armTurn(name, 0, 0));
    const isTo = moment.pose.to in RIGHT_HAND;
    const gesture = RIGHT_HAND[isTo ? moment.pose.to : moment.pose.from];
    if (gesture) {
      const share = from === to || moment.pose.from === moment.pose.to ? 1 : isTo ? amount : 1 - amount;
      const hand = gesture(seconds);
      reachWith(hand.wrist, chest, usual(), share, hand);
      curl = mixed(curl, hand.curl, share);
      index = mixed(index, hand.index ?? hand.curl, share);
      thumb = mixed(thumb, hand.thumb, share);
    }
    if (hold?.amount) {
      const shoulder = model.worldToLocal(joints.upperarm_r.bone.getWorldPosition(new THREE.Vector3()));
      const target = model.worldToLocal(hold.point.clone()).sub(shoulder);
      // His fist is past his wrist, so the wrist stops short of the thing itself.
      reachWith(target.setLength(Math.max(0.1, target.length() - FIST)).add(shoulder), chest, usual(), hold.amount);
      if (hold.isClosed) [curl, index] = [curl, index].map((now) => mixed(now, FIST_CURL, hold.amount));
    }
    shapeHand('r', curl, thumb, index);
    model.updateMatrixWorld(true);
  };
}
