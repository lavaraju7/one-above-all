// The story, one beat per screen of scrolling.
//   at      where the boy is: x along the story, z towards the viewer (matches the scripts in blender/)
//   via     points he walks through on the way here, such as doorways
//   viaBack the same, for scrolling back, where the suitcase needs room on his other side
//   by      'bus' if he travels here on the bus instead of walking
//   luggage he has his suitcase with him here; `fetch` is where he picks it up on the way
//   drop    the other way round: where he puts it down on the way
//   pose    what he does there, see POSES in boy.js
//   facing  where he turns once he arrives, in radians (0 = towards the viewer, positive = to the right)
//   frame   what the camera must show: centre x, y, z, and width and height (narrowWidth on a phone)
//   view    how the camera looks at it, in radians: yaw to the right, pitch down
//   scenes  the models in the picture there, by file name in models/; they are downloaded closest first
//   act     what can be clicked: the button's words and the product it opens
const DOOR_Z = 1.05;
// Walks through the doorway in the wall at x.
const door = (x, z = DOOR_Z) => [[x - 0.7, z], [x + 0.7, z]];
const INDOORS = { yaw: 0.16, pitch: 0.2 };
const OUTDOORS = { yaw: 0.12, pitch: 0.08 };
// The three PG beats happen on the same spot.
const CITY_SPOT = [78, -2.4];
// The doorway of his room in the city.
const NEW_ROOM_X = 93.7;
const intoNewRoom = (doorZ) => [[90.05, -8.7], [90.05, -10.6], [91.3, doorZ], ...door(NEW_ROOM_X, doorZ), [95.2, -11.24]];

export const beats = [
  {
    id: 'start',
    scenes: ['tv-room', 'sitting-room'],
    title: 'Things we\'ve built',
    text: 'Scroll, and walk through a few days with him.',
    at: [3.4, 0.6], pose: 'stand', facing: 0.2,
    frame: { x: 2.9, y: 1.1, z: -0.8, width: 5, height: 3, narrowWidth: 3.2 }, view: INDOORS,
  },
  {
    id: 'tv',
    scenes: ['tv-room', 'sitting-room'],
    title: 'The TV is on',
    text: 'The cartoons and shows he grew up with are all still there.',
    at: [2.75, -1.15], via: [[3.2, -0.3]], pose: 'stand', facing: -2.2,
    frame: { x: 2.3, y: 1.05, z: -1.7, width: 3.4, height: 2.3, narrowWidth: 2.3 }, view: INDOORS,
    act: { slug: 'kids-tv-rewind', label: 'Saved shows' },
  },
  {
    id: 'book',
    scenes: ['sitting-room'],
    title: 'A book on the table',
    text: 'In the next room he sits down and finds it: every cricket season since 2008.',
    at: [9.0, -1.17], via: [[3.4, 0.35], ...door(6), [8.0, 0.75], [8.35, -1.05]], pose: 'sit', facing: 0,
    frame: { x: 9.3, y: 0.95, z: -1.2, width: 3.7, height: 2.5, narrowWidth: 2.6 },
    view: INDOORS,
    act: { slug: 'ipl-timecapsule', label: 'Pick up the book' },
  },
  {
    id: 'tools',
    scenes: ['work-room'],
    title: 'Something to sort out',
    text: 'A file to convert, a password to make. There is a toolbox on the bench.',
    at: [14.65, -1.0], via: [[8.35, -1.05], [8.45, 0.6], ...door(12)], pose: 'stand', facing: 2.4,
    frame: { x: 15.3, y: 1.1, z: -1.6, width: 3.8, height: 2.5, narrowWidth: 2.6 }, view: INDOORS,
    act: { slug: 'utility-belt', label: 'Open the toolbox' },
  },
  {
    id: 'mic',
    scenes: ['bedroom'],
    title: 'An interview is coming',
    text: 'He wants to speak clearly, so he practises out loud in his room.',
    at: [21.2, -0.72], via: door(18), pose: 'stand', facing: 0.97,
    frame: { x: 21.3, y: 1.1, z: -1.1, width: 3.8, height: 2.5, narrowWidth: 2.6 }, view: INDOORS,
    act: { slug: 'vaagmi', label: 'Practise speaking' },
  },
  {
    id: 'leave',
    scenes: ['country', 'bus'],
    title: 'Time to leave home',
    text: 'The job is in another city. He takes his bag out to the bus stop.',
    at: [32.7, -2.3], fetch: { via: [[21.0, 0.45], [22.1, 0.86]], facing: Math.PI / 2 },
    // Further from the near door post, to leave room for the suitcase.
    via: [...door(24, 0.86), [27.9, 1], [28.1, -0.75], [32.3, -0.8]],
    viaBack: [...door(24, 1.12), [27.9, 1], [28.1, -0.75], [32.3, -0.8]],
    pose: 'stand', facing: 0.3, luggage: true,
    frame: { x: 31.4, y: 1.5, z: -3, width: 6.4, height: 3.6, narrowWidth: 3.8 }, view: OUTDOORS,
  },
  {
    id: 'ride',
    scenes: ['country', 'bus'],
    title: 'The long ride',
    text: 'Fields, hills and farms go by. Home gets smaller behind him.',
    at: [45.9, -5.2], by: 'bus', pose: 'sit', facing: Math.PI / 2,
    frame: { x: 44.2, y: 1.9, z: -4.5, width: 8.4, height: 3.8, narrowWidth: 4.6 }, view: OUTDOORS,
  },
  {
    id: 'city',
    scenes: ['city', 'bus'],
    title: 'A new city',
    text: 'He gets down with his bag. Every PG he tries is full.',
    at: CITY_SPOT, by: 'bus', pose: 'sad', facing: 0.3, luggage: true,
    frame: { x: 77.3, y: 1.7, z: -4, width: 5.6, height: 3.6, narrowWidth: 3.4 }, view: OUTDOORS,
  },
  {
    id: 'ad',
    scenes: ['city'],
    title: 'Wait, that ad…',
    text: 'He remembers an ad he saw: PGs and hostels without a broker.',
    at: CITY_SPOT, pose: 'think', facing: 0.25, luggage: true,
    frame: { x: 78.2, y: 1.65, z: -2.4, width: 2.9, height: 2.1, narrowWidth: 2.3 }, view: OUTDOORS,
  },
  {
    id: 'phone',
    scenes: ['city'],
    title: 'He searches for it',
    text: 'Out comes the phone, and he types the name.',
    at: CITY_SPOT, pose: 'phone', facing: 2.75, luggage: true,
    frame: { x: 78.14, y: 1.36, z: -2.6, width: 0.95, height: 0.68, narrowWidth: 0.72 }, view: { yaw: 0.4, pitch: 0.34 },
    act: { slug: 'nestspace', label: 'Open NestSpace' },
  },
  {
    id: 'home',
    scenes: ['city', 'new-room'],
    title: 'Found a room',
    text: 'No broker, and the door is open. He takes his bag inside.',
    at: [90.9, -8.4], via: [[86.2, -2.4], [86.2, -7.6]], pose: 'stand', facing: 0.2, luggage: true,
    frame: { x: 90, y: 2, z: -9, width: 6, height: 4, narrowWidth: 4 }, view: OUTDOORS,
  },
  {
    id: 'code',
    scenes: ['new-room', 'city'],
    title: 'The new job',
    text: 'He writes code now, and wants it to stay easy to change.',
    at: [96.6, -13.42],
    // The suitcase is on his right, so it needs the room on the other side of the doorway on the way back.
    drop: { via: intoNewRoom(-11.24), viaBack: intoNewRoom(-10.98), facing: Math.PI / 2 },
    via: [[95.8, -11.8], [96.02, -13.3]], pose: 'type', facing: Math.PI,
    frame: { x: 96.95, y: 1.2, z: -13.3, width: 3.5, height: 2.4, narrowWidth: 2.4 }, view: INDOORS,
    act: { slug: 'pragma', label: 'Check the code' },
  },
  {
    id: 'read',
    scenes: ['new-room', 'city'],
    title: 'An evening with a book',
    text: 'The book is on his laptop, and he can ask it questions.',
    at: [99.14, -13.05], via: [[95.98, -13.3], [95.98, -12.2], [97.7, -11.3], [99.6, -11.7], [99.62, -12.65]], pose: 'sit', facing: 1.8,
    frame: { x: 99.35, y: 1.1, z: -13.2, width: 3.3, height: 2.3, narrowWidth: 2.3 }, view: { yaw: -0.25, pitch: 0.2 },
    act: { slug: 'personal-read-assistant', label: 'Open the reader' },
  },
  {
    id: 'trip',
    scenes: ['new-room', 'city'],
    title: 'Where to next?',
    text: 'His first holiday from work. He plans the stops on the wall.',
    at: [100.45, -12.85], via: [[99.62, -12.65], [99.9, -12.1]], pose: 'think', facing: 2.6,
    frame: { x: 100.6, y: 1.35, z: -13.6, width: 3.2, height: 2.2, narrowWidth: 2.1 }, view: { yaw: 0.08, pitch: 0.2 },
    act: { slug: 'travel-itinerary', label: 'Plan the trip' },
  },
  {
    id: 'end',
    scenes: ['new-room', 'city'],
    title: 'That is the walk',
    text: 'Visit anything you passed.',
    at: [100.45, -12.85], pose: 'wave', facing: 0.1,
    frame: { x: 99.3, y: 1.1, z: -12.9, width: 5.2, height: 3.2, narrowWidth: 3.7 }, view: INDOORS,
    showsAll: true,
  },
];
