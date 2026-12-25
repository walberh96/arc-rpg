// How the Core workouts are done.
// A straight arm or leg that swings aims past its reach (the figure pulls it in), or it would fold on the way.
import type { HowTo } from '../howto.ts';
import { CHAIR, CHAIR_FACING } from './agi.ts';

export const cor: Record<string, HowTo> = {
  crunches: {
    steps: ['Lie on your back with your knees bent and your feet flat. Rest your fingertips beside your ears.', 'Curl your head and shoulders off the floor, bringing your ribs toward your hips. Keep your lower back down.', 'Pause for a moment, then lower your shoulders slowly until they touch the floor again.'],
    mistake: 'Pulling on your neck. Keep your elbows wide and lift with your stomach.',
    figure: { poses: [
      { hip: [88, 6], back: -90, head: -80, hands: [49, 9], feet: [120, 3] },
      { hip: [88, 6], back: -68, head: -48, hands: [53, 24], feet: [120, 3] },
    ] },
  },
  birddog: {
    steps: ['Kneel on your hands and knees, with your hands under your shoulders and your knees under your hips.', 'Reach one arm forward and the opposite leg back until both are level with your back.', 'Lower them slowly to the floor, then use the other arm and leg. Each side is one rep.'],
    mistake: 'Letting your lower back sag or turn. Reach long, not high, and keep your hips level.',
    figure: { poses: [
      { hip: [68, 27], back: 77, head: 82, hands: [[128, 38], [96, 1.5]], feet: [[44, 3], [20.5, 30]], toes: 270 },
      { hip: [68, 27], back: 77, head: 82, hands: [96, 1.5], feet: [44, 3], toes: 270 },
      { hip: [68, 27], back: 77, head: 82, hands: [[96, 1.5], [128, 38]], feet: [[20.5, 30], [44, 3]], toes: 270 },
    ] },
  },
  plank: {
    steps: ['Rest on your forearms and your toes, with your elbows under your shoulders.', 'Lift your hips until your body is one straight line from your head to your heels.', 'Keep breathing and hold. Put your knees down to rest, then go on until the time is in.'],
    mistake: 'Letting your hips sag or rise. Keep them in line with your shoulders and your heels.',
    figure: { poses: [{ hip: [69.5, 14.8], back: 82, head: 84, hands: [114.6, 2.5], feet: [22, 8], toes: 170 }] },
  },
  heeltouch: {
    steps: ['Lie on your back with your knees bent and your feet flat. Lift your head and shoulders a little off the floor.', 'Bend to one side and slide your hand along the floor toward the heel on that side.', 'Come back to the middle, your shoulders still up, and reach to the other side. Each side is one rep.'],
    mistake: 'Rushing and moving only your arms. Go slowly and bend from your waist.',
    figure: { pace: 0.7, poses: [
      { hip: [86, 6], back: -68, head: -46, hands: [[91.2, 7.5], [84, 13]], feet: [104, 3] },
      { hip: [86, 6], back: -68, head: -46, hands: [[84, 13], [91.2, 7.5]], feet: [104, 3] },
    ] },
  },
  deadbug: {
    steps: ['Lie on your back with your arms pointing up and your knees over your hips, bent at a right angle.', 'Lower one arm behind your head and straighten the opposite leg until both are just above the floor.', 'Bring them back up slowly, then use the other arm and leg. Each side is one rep.'],
    mistake: 'Letting your lower back lift off the floor. Press it down, and reach less far if it still lifts.',
    figure: { poses: [
      { hip: [82, 6], back: -90, head: -84, hands: [[8.5, 13], [55, 51]], feet: [[105.5, 29.5], [129.5, 12]], toes: [30, 60] },
      { hip: [82, 6], back: -90, head: -84, hands: [55, 51], feet: [105.5, 29.5], toes: 30 },
      { hip: [82, 6], back: -90, head: -84, hands: [[55, 51], [8.5, 13]], feet: [[129.5, 12], [105.5, 29.5]], toes: [60, 30] },
    ] },
  },
  situps: {
    steps: ['Lie on your back with your knees bent and your feet flat on the floor. Cross your arms on your chest.', 'Curl up, first your head, then your shoulders and your back, until your chest is close to your thighs.', 'Lower yourself slowly until your shoulders touch the floor. That is one rep.'],
    mistake: 'Throwing yourself up with your head and arms. Keep them still and curl up slowly.',
    figure: { poses: [
      { hip: [82, 6], back: -90, head: -82, hands: [58, 17], feet: [114, 3] },
      { hip: [82, 6], back: 12, head: 20, hands: [98, 27], feet: [114, 3] },
    ] },
  },
  sideplank: {
    steps: ['Lie on your side with your elbow under your shoulder and your legs straight, one foot on top of the other.', 'Lift your hips until your body is one straight line. Point your top arm up, or rest it on your hip.', 'Keep breathing and hold. Switch sides to rest, and give each side half of the time.'],
    mistake: 'Letting your hips drop. Lift them again, or put your bottom knee on the floor.',
    figure: { facing: true, elbow: -1, poses: [{ hip: [67, 21.7], back: 75, hands: [[92.3, 72], [114.6, 2.6]], feet: [[21.6, 9.4], [22, 4]] }] },
  },
  legraises: {
    steps: ['Lie on your back with your legs straight and your arms by your sides, palms on the floor.', 'Keep your legs straight and lift them together until your feet are over your hips.', 'Lower them slowly and stop just above the floor. Stop higher if your lower back starts to lift.'],
    mistake: 'Letting your lower back arch. Press it into the floor, and bend your knees a little if you need to.',
    figure: { pace: 1.1, poses: [
      { hip: [74, 6], back: -90, head: -84, hands: [78, 3.6], feet: [140, 9], toes: 55 },
      { hip: [74, 6], back: -90, head: -84, hands: [78, 3.6], feet: [79, 72], toes: -30 },
    ] },
  },
  bicycles: {
    steps: ['Lie on your back with your hands beside your head. Lift your shoulders and your knees off the floor.', 'Turn one elbow toward the opposite knee while you straighten the other leg just above the floor.', 'Switch sides slowly, as if you were pedaling a bicycle. Each side is one rep.'],
    mistake: 'Pulling on your neck and going fast. Keep your elbows wide and turn your shoulders.',
    figure: { round: true, pace: 0.4, poses: [
      { hip: [80, 7], back: -64, head: -44, hands: [[43, 25], [50, 29]], feet: [[95, 36], [126.5, 17]], toes: 60 },
      { hip: [80, 7], back: -64, head: -44, hands: [[46.5, 27], [46.5, 27]], feet: [[116, 34], [107, 17]], toes: 60 },
      { hip: [80, 7], back: -64, head: -44, hands: [[50, 29], [43, 25]], feet: [[126.5, 17], [95, 36]], toes: 60 },
      { hip: [80, 7], back: -64, head: -44, hands: [[46.5, 27], [46.5, 27]], feet: [[107, 17], [116, 34]], toes: 60 },
    ] },
  },
  hangraise: {
    steps: ['Hang from the bar with straight arms and your hands as wide as your shoulders. Let your body go still.', 'Pull your knees up toward your chest, and let your hips curl up a little at the top.', 'Lower your knees slowly until they are under your hips again, and stop any swing before the next rep.'],
    mistake: 'Swinging to get your knees up. Start each rep from a still hang.',
    figure: { dots: [[76, 106, 2.5]], poses: [
      { hip: [83, 45], back: -2, head: 22, hands: [76, 105], feet: [63, 12], toes: 225 },
      { hip: [89, 46], back: -20, head: 18, hands: [76, 105], feet: [106, 33.5], toes: 130 },
    ] },
  },
  climbers: {
    steps: ['Start at the top of a push-up, with your arms straight, your hands under your shoulders and your body in one line.', 'Bring one knee toward your chest, then switch legs quickly, as if you were running in place.', 'Keep switching at a steady rhythm, with your shoulders over your hands. Each knee is one rep.'],
    mistake: 'Letting your hips rise. Keep them level with your shoulders, and slow down if you need to.',
    figure: { round: true, pace: 0.2, poses: [
      { hip: [72, 24.5], back: 70, head: 78, hands: [99, 1.5], feet: [[77, 9], [27, 8]], toes: [190, 170] },
      { hip: [71, 29.5], back: 80, head: 80, hands: [99, 1.5], feet: [[50, 16], [50, 13]], toes: 190 },
      { hip: [72, 24.5], back: 70, head: 78, hands: [99, 1.5], feet: [[27, 8], [77, 9]], toes: [170, 190] },
      { hip: [71, 29.5], back: 80, head: 80, hands: [99, 1.5], feet: [[50, 13], [50, 16]], toes: 190 },
    ] },
  },
  reversecrunch: {
    steps: ['Lie on your back with your arms by your sides and your knees over your hips, bent at a right angle.', 'Pull your knees toward your chest and curl your hips a little off the floor, without swinging.', 'Lower your hips slowly to the floor and stop when your knees are over them again.'],
    mistake: 'Swinging your legs to lift your hips. Make a small, slow curl with your stomach.',
    figure: { poses: [
      { hip: [84.5, 6.5], back: -90, head: -84, hands: [88.5, 3.6], feet: [108, 30], toes: 60 },
      { hip: [82.2, 17.6], back: -113, head: -84, hands: [88.5, 3.6], feet: [87, 47.5], toes: 30 },
    ] },
  },
  russian: {
    steps: ['Sit on the floor with your knees bent and your heels down. Lean back a little with a long, straight back.', 'Hold your hands together and turn your shoulders to one side, until your hands are beside your hip.', 'Turn to the other side without stopping in the middle. Each side is one rep.'],
    mistake: 'Rounding your back and moving only your arms. Sit tall and turn your chest.',
    figure: { pace: 0.6, poses: [
      { hip: [68, 6], back: -32, head: -14, hands: [84, 30], feet: [104, 4], toes: 60 },
      { hip: [68, 6], back: -32, head: -14, hands: [63, 8], feet: [104, 4], toes: 60 },
    ] },
  },
  hollow: {
    steps: ['Lie on your back with your arms over your head and your legs straight. Press your lower back into the floor.', 'Lift your arms, your shoulders and your legs a little, so that only your lower back and hips touch the floor.', 'Keep breathing and hold. Bend your knees or bring your arms to your sides to make it easier.'],
    mistake: 'Letting your lower back lift off the floor. Raise your legs higher until it stays down.',
    figure: { poses: [{ hip: [80, 5.5], back: -74, head: -46, hands: [20.4, 20], feet: [126.9, 15.5], toes: 70 }] },
  },
  flutter: {
    steps: ['Lie on your back with your legs straight and your hands beside your hips. Press your lower back down.', 'Lift both feet a little off the floor and kick them up and down in small, quick moves.', 'Keep your legs straight and off the floor until the set ends. Each kick, left or right, is one rep.'],
    mistake: 'Letting your lower back arch. Kick a little higher until you can keep it on the floor.',
    figure: { round: true, pace: 0.3, poses: [
      { hip: [74, 6], back: -90, head: -84, hands: [78, 3.6], feet: [[117.8, 25.5], [121.7, 11]], toes: 65 },
      { hip: [74, 6], back: -90, head: -84, hands: [78, 3.6], feet: [[121.7, 11], [117.8, 25.5]], toes: 65 },
    ] },
  },
  vups: {
    steps: ['Lie on your back with your legs straight and your arms over your head. Hold them all just above the floor.', 'Lift your legs and your chest at the same time and reach for your toes, so your body makes a V.', 'Lower your arms and legs together, slowly, until they are just above the floor again.'],
    mistake: 'Throwing yourself up and dropping down. Go slowly, and bend your knees if you need to.',
    figure: { poses: [
      { hip: [80, 5.5], back: -88, head: -80, hands: [-67, 26], feet: [136, 8.5], toes: 70 },
      { hip: [80, 5.5], back: -20, head: 0, hands: [178, 85], feet: [106.3, 55], toes: 20 },
    ] },
  },
  toesbar: {
    steps: ['Hang from the bar with straight arms and straight legs, your feet a little in front of you.', 'Push down on the bar with straight arms and lift your legs until your toes touch it.', 'Lower your legs slowly, keeping them together. Stop any swing before the next rep.'],
    mistake: 'Kicking up with a swing. Lift only as high as you can with control.',
    figure: { pace: 1.1, dots: [[76, 107, 2.5]], poses: [
      { hip: [83, 45.5], back: -2, head: 22, hands: [76, 106], feet: [207, -92], toes: 120 },
      { hip: [91, 51.5], back: -38, head: 0, hands: [76, 106], feet: [49, 233], toes: -14 },
    ] },
  },
  kneeraise: {
    steps: ['Stand tall with your hands on your waist. Rest one hand on a chair back if you need balance.', 'Breathe out and lift one knee toward your chest, as high as you can without leaning back.', 'Lower your foot slowly to the floor, then lift the other knee. Each knee is one rep.'],
    mistake: 'Leaning back to lift higher. Stand tall and pull the knee up with your stomach.',
    figure: { pace: 0.7, poses: [
      { hip: [78, 50.8], back: 4, hands: [80, 56], feet: [[99, 39], [78, 3]], toes: [110, 90] },
      { hip: [78, 50.8], back: 0, hands: [80, 56], feet: [78, 3] },
      { hip: [78, 50.8], back: 4, hands: [80, 56], feet: [[78, 3], [99, 39]], toes: [90, 110] },
    ] },
  },
  sidecrunch: {
    steps: ['Stand tall with your feet under your hips and your hands beside your head, elbows out to the sides.', 'Lift one knee out to the side and bend toward it, bringing your elbow and your knee close together.', 'Stand tall again before you go to the other side. Each side is one rep.'],
    mistake: 'Leaning forward. Bend straight to the side, as if you stood between two walls.',
    figure: { facing: true, elbow: -1, pace: 0.7, poses: [
      { hip: [83, 49.9], back: -21, head: -26, hands: [[58, 87], [75, 94]], feet: [[57, 37], [85.5, 4]] },
      { hip: [80, 52], back: 0, hands: [[71, 94], [89, 94]], feet: [[74.5, 4], [85.5, 4]] },
      { hip: [77, 49.9], back: 21, head: 26, hands: [[85, 94], [102, 87]], feet: [[74.5, 4], [103, 37]] },
    ] },
  },
  twists: {
    steps: ['Sit tall near the front of a chair, your feet flat on the floor and your hands together in front of you.', 'Turn your chest and your arms to one side as far as feels comfortable. Keep your hips facing forward.', 'Come back through the middle and turn to the other side. Each side is one rep.'],
    mistake: 'Turning only your arms. Turn from your ribs and let your arms follow your chest.',
    figure: { facing: true, pace: 0.8, boxes: CHAIR_FACING, poses: [
      { hip: [80, 29], back: 0, hands: [[56, 46], [60, 46]], feet: [[58, 4], [102, 4]] },
      { hip: [80, 29], back: 0, hands: [[100, 46], [104, 46]], feet: [[58, 4], [102, 4]] },
    ] },
  },
  kneetucks: {
    steps: ['Sit on the front half of a sturdy chair and hold the sides of the seat. Lean back a little with a straight back.', 'Bring both knees toward your chest. Lift one knee at a time if both are too much.', 'Lower your feet slowly until they almost touch the floor, then start the next rep.'],
    mistake: 'Rounding your back. Keep your chest open and move your knees, not your shoulders.',
    figure: { boxes: CHAIR, poses: [
      { hip: [66, 29], back: -14, head: -4, hands: [66, 26], feet: [106.5, 7], toes: 70 },
      { hip: [66, 29], back: -8, head: 0, hands: [66, 26], feet: [84, 24.5], toes: 100 },
    ] },
  },
  sidebends: {
    steps: ['Sit tall in the middle of a chair and let your arms hang by your sides.', 'Slide one hand down toward the floor and bend to that side. Keep your hips on the seat.', 'Come back up slowly and bend to the other side. Each side is one rep.'],
    mistake: 'Leaning forward. Bend straight to the side, as if there were a wall behind your back.',
    figure: { facing: true, pace: 0.8, boxes: CHAIR_FACING, poses: [
      { hip: [80, 29], back: -24, hands: [[45, 25], [87, 34]], feet: [[58, 4], [102, 4]] },
      { hip: [80, 29], back: 24, hands: [[73, 34], [115, 25]], feet: [[58, 4], [102, 4]] },
    ] },
  },
  braces: {
    steps: ['Sit tall with your hands on your belly and your back in its natural curve. Breathe in.', 'Tighten your belly, as if someone were about to poke it. Hold for five seconds and keep breathing.', 'Relax all the way and take a breath. Each hold is one rep.'],
    mistake: 'Holding your breath, or sucking your belly in. It gets firm all around, and you can still talk.',
    figure: { boxes: CHAIR, pace: 1.2, poses: [
      { hip: [64, 29], back: 6, head: 4, hands: [71, 39.5], feet: [86, 3] },
      { hip: [64, 29.6], back: -1, head: -1, hands: [67.5, 41], feet: [86, 3] },
    ] },
  },
};
