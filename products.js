// The site's content. To add a product, add an entry; nothing else needs to change.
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
];
