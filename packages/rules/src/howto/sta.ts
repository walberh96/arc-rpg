// How the Stamina workouts are done: the steps say how to pace the time.
import type { Point, Pose } from '../figure.ts';
import type { HowTo } from '../howto.ts';
import { CHAIR, CHAIR_FACING } from './agi.ts';

// One stride of each, in place: the near foot lands, passes under the body, and the same with the far one.
const RUN: Pose[] = [
  { hip: [78, 54], back: 8, hands: [[63, 63], [98, 73]], feet: [[94, 22], [48, 21]], toes: [100, 215] },
  { hip: [78, 49.5], back: 8, hands: [[74, 57], [90, 63]], feet: [[80, 3], [55, 22]], toes: [90, 200] },
  { hip: [78, 54], back: 8, hands: [[98, 73], [63, 63]], feet: [[48, 21], [94, 22]], toes: [215, 100] },
  { hip: [78, 49.5], back: 8, hands: [[90, 63], [74, 57]], feet: [[55, 22], [80, 3]], toes: [200, 90] },
];
const WALK: Pose[] = [
  { hip: [78, 49.3], back: 4, hands: [[65, 57], [95, 65]], feet: [[95, 4.5], [60, 8]], toes: [65, 135] },
  { hip: [78, 50.8], back: 4, hands: [[79, 55], [85, 58]], feet: [[78, 3], [71, 10]], toes: [90, 115] },
  { hip: [78, 49.3], back: 4, hands: [[95, 65], [65, 57]], feet: [[60, 8], [95, 4.5]], toes: [135, 65] },
  { hip: [78, 50.8], back: 4, hands: [[85, 58], [79, 55]], feet: [[71, 10], [78, 3]], toes: [115, 90] },
];

/** One full turn of a crank, in eight poses: where its two ends are, for the pedals or the handles. */
const turn = ([x, y]: Point, r: number, pose: (ends: [Point, Point]) => Pose): Pose[] => Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4, dx = Math.sin(a) * r, dy = Math.cos(a) * r;
  return pose([[x + dx, y + dy], [x - dx, y - dy]]);
});

export const sta: Record<string, HowTo> = {
  runwalk: {
    steps: ['Walk for two minutes to warm up. Then run slowly for one minute and walk for a minute and a half.', 'Repeat it until the time is in. You should still be able to talk while you run.', 'When that feels easy, run for two minutes at a time. Walk the last two minutes to cool down.'],
    mistake: 'Running the first minutes too fast. Go so slowly that it feels almost too easy.',
    figure: { round: true, pace: 0.2, poses: [...RUN, ...RUN, ...WALK, ...WALK] },
  },
  dance: {
    steps: ['Put on music you like and make some space. Start with small steps from side to side.', 'After the first song, make your moves bigger: bend your knees, swing your hips and raise your arms.', 'Keep moving until the time is in. Go back to small steps when you need to catch your breath.'],
    mistake: 'Standing still between songs. Keep stepping until the next one starts.',
    figure: { facing: true, pace: 0.45, poses: [
      { hip: [74, 48.5], back: 6, hands: [[46, 103], [96, 58]], feet: [[68, 4], [101, 6]] },
      { hip: [80, 47], back: 0, hands: [[50, 70], [110, 70]], feet: [[68, 4], [92, 4]] },
      { hip: [86, 48.5], back: -6, hands: [[64, 58], [114, 103]], feet: [[59, 6], [92, 4]] },
    ] },
  },
  walk: {
    steps: ['Walk easily for the first two minutes. Stand tall and keep your shoulders loose.', 'Then speed up until you can talk but not sing. Bend your elbows and swing your arms.', 'Keep that pace until the last two minutes, then slow down little by little to finish.'],
    mistake: 'Taking longer steps to go faster. Take quicker steps instead.',
    figure: { round: true, pace: 0.25, poses: WALK },
  },
  stairs: {
    steps: ['Use stairs with a rail and good light. Climb slowly for the first two minutes to warm up.', 'Then climb at a steady pace, with your whole foot on each step, and walk down to recover.', 'Go up and down until the time is in. Rest at the bottom when you are too breathless to talk.'],
    mistake: 'Rushing on the way down. Go down slowly, with one hand near the rail.',
    figure: { pace: 0.6, boxes: [[60, 0, 96, 11], [84, 0, 72, 22], [108, 0, 48, 33]], poses: [
      { hip: [57, 49], back: 9, hands: [[70, 62], [54, 50]], feet: [[70, 14], [47, 3]] },
      { hip: [66, 56], back: 11, hands: [[68, 56], [72, 58]], feet: [[70, 14], [62, 30]], toes: [90, 105] },
      { hip: [77, 60], back: 9, hands: [[70, 64], [94, 74]], feet: [[70, 14], [94, 25]] },
    ] },
  },
  run: {
    steps: ['Walk fast for two minutes, then start to run, slowly enough to talk in full sentences.', 'Take short, quick steps, and land with each foot under your body, not in front of it.', 'Keep an even pace until the time is in, then walk for a few minutes to cool down.'],
    mistake: 'Starting too fast. The first minutes should feel easy.',
    figure: { round: true, pace: 0.16, poses: RUN },
  },
  cycling: {
    steps: ['Wear a helmet, and set the saddle so your knee stays a little bent when the pedal is at the bottom.', 'Ride easily for five minutes, then at a pace where you can talk but not sing.', 'Keep your legs turning quickly in an easy gear, and slow down for the last few minutes.'],
    mistake: 'Pushing a heavy gear slowly. Change to an easier one and turn your legs faster.',
    figure: {
      round: true, pace: 0.11,
      boxes: [[43, 17, 28, 2], [65, 18, 2, 36], [65, 44, 38, 2], [102, 18, 2, 46], [57, 53, 15, 2.5], [100, 63, 8, 2]],
      dots: [[43, 18, 17], [103, 18, 17], [70, 18, 4]],
      poses: turn([68, 23], 8, feet => ({ hip: [63, 60], back: 38, head: 26, hands: [104, 64], feet, toes: 100 })),
    },
  },
  shadowbox: {
    steps: ['Stand with one foot a step in front of the other, your knees a little bent and your fists beside your chin.', 'Throw light punches for two minutes, one arm after the other, and keep your feet moving.', 'Step in place for one minute to catch your breath, then start again. Repeat it until the time is in.'],
    mistake: 'Dropping your hands after a punch. Bring each fist straight back to your chin.',
    figure: { pace: 0.25, poses: [
      { hip: [76, 46], back: 5, hands: [[89, 82], [111, 78]], feet: [[62, 7], [94, 3]], toes: [120, 90] },
      { hip: [75, 47], back: 4, hands: [[88, 81], [92, 83]], feet: [[62, 5], [94, 3]], toes: [105, 90] },
      { hip: [80, 45.5], back: 8, hands: [[116, 78], [92, 82]], feet: [[63, 9], [94, 3]], toes: [135, 90] },
    ] },
  },
  packwalk: {
    steps: ['Start with a tenth of your body weight in a backpack, high and close to your back. Tighten the straps.', 'Walk easily for two minutes, then at a pace where you can talk but not sing.', 'Keep that pace until the time is in. Take some weight out if your back or your shoulders hurt.'],
    mistake: 'Leaning forward under the load. Stand tall, and carry less if you cannot.',
    figure: {
      round: true, pace: 0.28, boxes: [[59, 57, 17, 27], [55, 60, 5, 12], [62, 84, 11, 5]],
      poses: WALK.map(p => ({ ...p, back: 6, hands: [89, 71] as Point })),
    },
  },
  hillrun: {
    steps: ['Run easily on flat ground for five minutes. Then find a gentle hill that takes a minute to climb.', 'Run up with short, quick steps. Lean into the hill from your ankles, not from your waist.', 'Walk back down to catch your breath, then run up again. Repeat it until the time is in.'],
    mistake: 'Sprinting up the first time. Pick a pace you could keep for every climb.',
    figure: {
      round: true, pace: 0.17, boxes: Array.from({ length: 31 }, (_, i) => [30 + i * 4, i, 4, 0.4] as [number, number, number, number]),
      poses: [
        { hip: [64, 61], back: 13, hands: [[51, 70], [86, 80]], feet: [[80, 34], [34.8, 23]], toes: [85, 215] },
        { hip: [64, 57], back: 13, hands: [[62, 64], [78, 70]], feet: [[66, 12], [41, 26]], toes: [76, 200] },
        { hip: [64, 61], back: 13, hands: [[86, 80], [51, 70]], feet: [[34.8, 23], [80, 34]], toes: [215, 85] },
        { hip: [64, 57], back: 13, hands: [[78, 70], [62, 64]], feet: [[41, 26], [66, 12]], toes: [200, 76] },
      ],
    },
  },
  armbike: {
    steps: ['Sit tall at an arm bike, or on a chair, and circle your fists in front of you as if you turned two pedals.', 'Go easy for two minutes, then turn faster until you can talk but not sing.', 'Keep that pace until the time is in. Slow down for a minute when your shoulders get tired.'],
    mistake: 'Lifting your shoulders to your ears. Keep them low and your back tall.',
    figure: {
      round: true, pace: 0.13, boxes: [...CHAIR, [108, 0, 5, 60], [89, 55, 20, 3]], dots: [[89, 56.5, 8]],
      poses: turn([89, 56.5], 8, hands => ({ hip: [64, 29], back: 3, hands, feet: [86, 3] })),
    },
  },
  march: {
    steps: ['Sit tall near the front of a chair with your feet flat. March slowly for the first two minutes.', 'Then lift your knees higher and swing your arms, until you can talk but not sing.', 'Keep a steady rhythm until the time is in. Go back to small steps when you need a break.'],
    mistake: 'Slumping in the chair. Sit tall, and lift your knees without leaning back.',
    figure: { pace: 0.35, boxes: CHAIR, poses: [
      { hip: [64, 29], back: 0, hands: [[61, 37], [86, 52]], feet: [[86, 17], [86, 3]], toes: [105, 90] },
      { hip: [64, 29], back: 0, hands: [68, 38], feet: [86, 3] },
      { hip: [64, 29], back: 0, hands: [[86, 52], [61, 37]], feet: [[86, 3], [86, 17]], toes: [90, 105] },
    ] },
  },
  chairbox: {
    steps: ['Sit tall with your fists beside your chin and your elbows close to your ribs.', 'Throw light punches, straight and upward, one arm after the other, until you can talk but not sing.', 'Every two minutes, lower your hands and breathe for a while. Then start again, until the time is in.'],
    mistake: 'Punching only with your arms. Turn your chest a little with each punch.',
    figure: { round: true, pace: 0.24, boxes: CHAIR, poses: [
      { hip: [64, 29], back: 8, hands: [[100, 60], [79, 66]], feet: [86, 3] },
      { hip: [64, 29], back: 2, hands: [[76, 66], [79, 67]], feet: [86, 3] },
      { hip: [64, 29], back: 6, hands: [[77, 64], [90, 80]], feet: [86, 3] },
      { hip: [64, 29], back: 2, hands: [[76, 66], [79, 67]], feet: [86, 3] },
    ] },
  },
  chairdance: {
    steps: ['Put on music you like and sit tall, with some space around you.', 'Sway from side to side and move your arms with the music: up, out and across. Move your feet too if you can.', 'Make your moves bigger with each song, and go back to small ones when you need to catch your breath.'],
    mistake: 'Moving only your hands. Let your shoulders and your ribs dance too.',
    figure: { facing: true, pace: 0.45, boxes: CHAIR_FACING, poses: [
      { hip: [80, 29], back: 12, hands: [[60, 86], [112, 44]], feet: [[58, 4], [102, 4]] },
      { hip: [80, 29], back: 0, hands: [[48, 58], [112, 58]], feet: [[58, 4], [102, 4]] },
      { hip: [80, 29], back: -12, hands: [[48, 44], [100, 86]], feet: [[58, 4], [102, 4]] },
    ] },
  },
};
