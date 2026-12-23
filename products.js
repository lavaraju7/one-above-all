// The site's content. To add a product, add an entry here and its demo in demo-content.js.
// url is the live app, where there is one that works.
//
// Each chapter is one screen of scrolling, with the pose the 3D scene takes there:
//   open      0 closed to 1 open (plays the model's animations)
//   turn      rotation in radians
//   distance  camera distance
//   lookY     height the camera looks at
//   shiftX/Y  where the model sits on a wide screen, as a fraction of the screen (+ is right/down)
//   colour    background
const TURN = Math.PI * 2;

export const intro = {
  title: "Things we've built",
  text: 'Scroll to open them up.',
  pose: { open: 0, turn: 0, distance: 10, lookY: 0.2, shiftX: 0.22, shiftY: 0, colour: '#0d0f14' },
};

export const products = [
  {
    name: 'IPL Timecapsule',
    slug: 'ipl-timecapsule',
    url: 'https://lavaraju7.github.io/ipl-timecapsule/',
    // Built by blender/time_capsule.py.
    model: './models/time-capsule.glb',
    chapters: [
      {
        title: 'IPL Timecapsule',
        text: 'Every Indian Premier League champion, squad and signing since 2008.',
        pose: { open: 0, turn: TURN * 0.4, distance: 7, lookY: -0.2, shiftX: -0.22, shiftY: 0, colour: '#0b1f45' },
      },
      {
        title: 'Seasons, teams, players',
        text: 'Pick a season to see who won it, follow a franchise across the years, or look up any player.',
        pose: { open: 0.5, turn: TURN * 0.75, distance: 8.5, lookY: 0.4, shiftX: 0.22, shiftY: 0, colour: '#21133a' },
      },
      {
        title: 'What each team paid',
        text: 'Auction prices, trades and replacements, season by season.',
        pose: { open: 1, turn: TURN, distance: 9.5, lookY: 0.55, shiftX: -0.22, shiftY: 0, colour: '#3a0b14' },
      },
      {
        title: 'Orange and Purple Caps',
        text: 'The leading run scorer and wicket taker of each season.',
        pose: { open: 1, turn: TURN * 1.3, distance: 5, lookY: 0.45, shiftX: 0.22, shiftY: 0, colour: '#2e2205' },
      },
      {
        title: 'Open the capsule',
        text: 'Go and explore it.',
        pose: { open: 0, turn: TURN * 2, distance: 13, lookY: 0, shiftX: 0, shiftY: -0.23, colour: '#0d0f14' },
      },
    ],
  },
  {
    name: 'Kids\' TV rewind',
    slug: 'kids-tv-rewind',
    url: 'https://lavaraju7.github.io/kids-tv-rewind/',
    // Built by blender/retro_tv.py.
    model: './models/retro-tv.glb',
    chapters: [
      {
        title: 'Kids\' TV rewind',
        text: 'The cartoons and shows you grew up with, from Indian kids\' channels, 2000 to 2014.',
        pose: { open: 0, turn: TURN * 0.05, distance: 9.5, lookY: 0.1, shiftX: -0.22, shiftY: 0, colour: '#10324a' },
      },
      {
        title: 'Switch it back on',
        text: 'Search about 660 titles, see where to stream them now and mark the ones you miss.',
        pose: { open: 1, turn: -TURN * 0.06, distance: 10, lookY: 0.3, shiftX: 0.22, shiftY: 0, colour: '#3d1450' },
      },
    ],
  },
  {
    name: 'Utility Belt',
    slug: 'utility-belt',
    url: 'https://utility-belt-2c1r.vercel.app/',
    // Built by blender/toolbox.py.
    model: './models/toolbox.glb',
    chapters: [
      {
        title: 'Utility Belt',
        text: 'File conversions and everyday utilities in one place.',
        pose: { open: 0, turn: TURN * 0.05, distance: 9.5, lookY: 0.1, shiftX: -0.22, shiftY: 0, colour: '#123b36' },
      },
      {
        title: 'Pick your tool',
        text: 'Convert documents and images, format JSON, switch units and generate passwords.',
        pose: { open: 1, turn: -TURN * 0.06, distance: 10, lookY: 0.3, shiftX: 0.22, shiftY: 0, colour: '#1b2438' },
      },
    ],
  },
  {
    name: 'NestSpace',
    slug: 'nestspace',
    // No live link: the hosted site's listings API is failing.
    // Built by blender/house.py.
    model: './models/house.glb',
    chapters: [
      {
        title: 'NestSpace',
        text: 'Find a PG, hostel or co-living space without a broker.',
        pose: { open: 0, turn: TURN * 0.05, distance: 9.5, lookY: 0.1, shiftX: -0.22, shiftY: 0, colour: '#4a2316' },
      },
      {
        title: 'Look inside',
        text: 'Search by city and budget and send a request to the owner. Owners manage tenants, rent and complaints.',
        pose: { open: 1, turn: -TURN * 0.06, distance: 10, lookY: 0.3, shiftX: 0.22, shiftY: 0, colour: '#0f3a3a' },
      },
    ],
  },
  {
    name: 'Vaagmi',
    slug: 'vaagmi',
    // Built by blender/microphone.py.
    model: './models/microphone.glb',
    chapters: [
      {
        title: 'Vaagmi',
        text: 'An offline communication coach for Android: speak clearly and tell stories well.',
        pose: { open: 0, turn: TURN * 0.05, distance: 9.5, lookY: 0.1, shiftX: -0.22, shiftY: 0, colour: '#251a55' },
      },
      {
        title: 'Hear yourself improve',
        text: 'It measures your pace, pauses and filler words, then suggests what to practise.',
        pose: { open: 1, turn: -TURN * 0.06, distance: 10, lookY: 0.3, shiftX: 0.22, shiftY: 0, colour: '#4a2038' },
      },
    ],
  },
];
