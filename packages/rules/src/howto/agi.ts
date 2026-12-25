// How the Agility workouts are done.
// A straight arm or leg that swings aims past its reach (the figure pulls it in), or it would fold on the way.
import type { Pose } from '../figure.ts';
import type { HowTo } from '../howto.ts';

/** The chair of every seated workout, for a hip at [64, 29]: side-on, and facing for one at [80, 29]. */
export const CHAIR: [number, number, number, number][] = [[46, 20, 30, 4], [47, 0, 3, 20], [72, 0, 3, 20], [45, 20, 3, 40]];
export const CHAIR_FACING: [number, number, number, number][] = [[62, 20, 36, 4], [63, 0, 3, 20], [94, 0, 3, 20], [64, 24, 32, 38]];

export const agi: Record<string, HowTo> = {
  chairsquat: {
    steps: ['Stand in front of a sturdy chair with your feet as wide as your shoulders. Reach your arms forward.', 'Push your hips back and sit down slowly until you just touch the seat.', 'Lean forward a little, push through your whole foot and stand up until your legs are straight.'],
    mistake: 'Dropping onto the chair. Count to three on the way down.',
    figure: { boxes: CHAIR, poses: [
      { hip: [86, 50.9], back: 2, hands: [118, 74], feet: [86, 3] },
      { hip: [64, 29], back: 32, head: 16, hands: [111, 58], feet: [86, 3] },
    ] },
  },
  calfraises: {
    steps: ['Stand tall with your feet under your hips. Put your fingertips on a wall for balance.', 'Push through the balls of your feet and lift your heels as high as you can.', 'Pause at the top, then lower your heels slowly until they touch the floor.'],
    mistake: 'Bouncing up and down. Take two counts to come down.',
    figure: { boxes: [[112, 0, 10, 106]], poses: [
      { hip: [85, 50.9], back: 1, hands: [110, 74], feet: [84, 3] },
      { hip: [88, 56.4], back: 1, hands: [110, 74], feet: [87.4, 8.6], toes: 145 },
    ] },
  },
  stepups: {
    steps: ['Stand in front of a sturdy step or the first stair, and put one whole foot on it.', 'Push through that foot and step up until you stand tall with both feet on the step.', 'Step back down slowly and start with the other leg. Each step up is one rep.'],
    mistake: 'Pushing off the floor with the back foot. Let the leg on the step do the work.',
    figure: { pace: 0.7, boxes: [[82, 0, 46, 11]], poses: [
      { hip: [69, 50], back: 6, hands: [[82, 62], [66, 50]], feet: [[92, 14], [66, 3]] },
      { hip: [83, 57], back: 10, hands: [82, 54], feet: [[92, 14], [78, 21]], toes: [90, 110] },
      { hip: [95, 61.8], back: 1, hands: [[92, 60], [100, 60]], feet: [[92, 14], [97, 14]] },
    ] },
  },
  jacks: {
    steps: ['Stand tall with your feet together, your arms by your sides and your knees a little bent.', 'Jump your feet wider than your shoulders while your arms go out and up over your head.', 'Jump back to the start and land softly on the front of your feet. That is one rep.'],
    mistake: 'Landing on straight legs. Bend your knees a little each time you land.',
    figure: { facing: true, round: true, pace: 0.24, poses: [
      { hip: [80, 51.5], back: 0, hands: [[35, -10], [125, -10]], feet: [[75.5, 4], [84.5, 4]] },
      { hip: [80, 55], back: 0, hands: [[35, 84], [125, 84]], feet: [[67, 9], [93, 9]] },
      { hip: [80, 48], back: 0, hands: [[35, 175], [125, 175]], feet: [[58, 4], [102, 4]] },
      { hip: [80, 55], back: 0, hands: [[35, 84], [125, 84]], feet: [[67, 9], [93, 9]] },
    ] },
  },
  squats: {
    steps: ['Stand with your feet as wide as your shoulders and your toes turned out a little.', 'Sit back and down until your thighs are level with the floor. Keep your chest up.', 'Push the floor away with your whole foot and stand up until your legs are straight.'],
    mistake: 'Lifting the heels. Put your weight on the middle of your feet.',
    figure: { poses: [
      { hip: [76, 50.9], back: 2, hands: [84, 50], feet: [76, 3] },
      { hip: [58, 25], back: 36, head: 20, hands: [106, 48], feet: [76, 3] },
    ] },
  },
  bandwalk: {
    steps: ['Stand on the band with both feet and hold its ends beside your hips, or loop a short one around your thighs.', 'Bend your knees a little and take a wide step to one side against the band, toes pointing forward.', 'Let the other foot follow slowly. Each step is one rep: do half of them to each side.'],
    mistake: 'Letting your knees fall inward. Keep them over your toes and keep the band tight.',
    figure: { facing: true, pace: 0.6, band: 'feet', poses: [
      { hip: [62, 49], back: 0, hands: [[37, 54], [87, 54]], feet: [[53, 4], [71, 4]] },
      { hip: [80, 44], back: 0, hands: [[46, 51], [114, 51]], feet: [[53, 4], [107, 4]] },
      { hip: [98, 49], back: 0, hands: [[73, 54], [123, 54]], feet: [[89, 4], [107, 4]] },
    ] },
  },
  wallsit: {
    steps: ['Lean your back flat against a wall and put your feet a long step in front of it, as wide as your hips.', 'Slide down until your thighs are level with the floor and your knees are over your ankles.', 'Keep breathing and hold until the time is in. Slide up a little to make it easier, or stand up to rest.'],
    mistake: 'Pushing on your thighs with your hands. Let your arms hang by your sides.',
    figure: { boxes: [[43, 0, 10, 106]], poses: [{ hip: [60, 27], back: 0, hands: [62, 24], feet: [84, 3] }] },
  },
  revlunges: {
    steps: ['Stand tall with your feet as wide as your hips and your hands on your waist.', 'Step one foot back and lower your back knee until it is just above the floor.', 'Push through your front foot to stand up, then switch legs. Each leg is one rep.'],
    mistake: 'Putting your weight on the back foot. Keep it on your whole front foot.',
    figure: { poses: [
      { hip: [96, 50.9], back: 1, hands: [98, 56], feet: [[94, 3], [96, 3]] },
      { hip: [72.5, 29], back: 3, hands: [75, 34], feet: [[44, 9], [96, 3]], toes: [150, 90] },
    ] },
  },
  highknees: {
    steps: ['Stand tall with your feet under your hips and your elbows bent, ready to run in place.', 'Run in place and lift each knee as high as your hips. Swing your arms with your legs.', 'Land softly on the front of your feet and keep the rhythm. Each knee is one rep.'],
    mistake: 'Leaning back as your knees come up. Stay tall, and lift them less if you have to.',
    figure: { round: true, pace: 0.16, poses: [
      { hip: [78, 55], back: 3, hands: [[64, 60], [97, 74]], feet: [[99, 34], [77, 8]], toes: [120, 135] },
      { hip: [78, 51], back: 3, hands: [[78, 60], [86, 66]], feet: [[84, 13], [76, 12]], toes: [120, 130] },
      { hip: [78, 55], back: 3, hands: [[97, 74], [64, 60]], feet: [[77, 8], [99, 34]], toes: [135, 120] },
      { hip: [78, 51], back: 3, hands: [[86, 66], [78, 60]], feet: [[76, 12], [84, 13]], toes: [130, 120] },
    ] },
  },
  goblet: {
    steps: ['Hold one dumbbell upright against your chest, both hands under its top end. Set your feet as wide as your shoulders.', 'Sit back and down until your thighs are level with the floor, with your elbows close to your ribs.', 'Push through your whole foot and stand up tall. Keep the dumbbell against your chest all the way.'],
    mistake: 'Letting the weight pull you forward. Keep your chest up and your back straight.',
    figure: { holds: 'dumbbells', poses: [
      { hip: [76, 50.9], back: 1, hands: [87, 71], feet: [76, 3] },
      { hip: [59, 25], back: 28, head: 14, hands: [84.5, 44], feet: [76, 3] },
    ] },
  },
  sidelunges: {
    steps: ['Stand tall with your feet together, your toes forward and your hands on your waist.', 'Take a big step to one side and sit back over that foot. Keep the other leg straight.', 'Push off the bent leg to come back, then go to the other side. Each side is one rep.'],
    mistake: 'Letting the bent knee fall inward. Keep it over your toes and both feet flat on the floor.',
    figure: { facing: true, poses: [
      { hip: [44, 36], back: 0, hands: [[33, 41], [55, 41]], feet: [[24, 4], [85, 4]] },
      { hip: [80, 52], back: 0, hands: [[69, 57], [91, 57]], feet: [[75, 4], [85, 4]] },
      { hip: [116, 36], back: 0, hands: [[105, 41], [127, 41]], feet: [[75, 4], [136, 4]] },
    ] },
  },
  jumprope: {
    steps: ['Hold the handles beside your hips, with the rope behind your heels and your elbows close to your ribs.', 'Turn the rope with your wrists and jump just high enough for it to pass under your feet.', 'Land softly on the front of your feet, with your knees a little bent. Each jump is one rep.'],
    mistake: 'Jumping too high. A small hop is enough for the rope to pass.',
    figure: { facing: true, pace: 0.25, elbow: -1, band: [80, 0], poses: [
      { hip: [80, 50.5], back: 0, hands: [[50, 57], [110, 57]], feet: [[76, 4], [84, 4]] },
      { hip: [80, 60], back: 0, hands: [[50, 65], [110, 65]], feet: [[76, 12.5], [84, 12.5]] },
    ] },
  },
  jumpsquat: {
    steps: ['Stand with your feet as wide as your shoulders and your hands in front of your chest.', 'Squat until your thighs are almost level with the floor, then jump straight up as your arms swing down.', 'Land softly, the front of your feet first, and sink straight into the next squat.'],
    mistake: 'Landing on stiff legs. Bend your knees as you land, and keep them over your toes.',
    figure: { pace: 0.45, poses: [
      { hip: [60, 28], back: 34, head: 18, hands: [92, 48], feet: [76, 3] },
      { hip: [77, 61], back: 2, hands: [68, 60], feet: [75, 14], toes: 150 },
    ] },
  },
  lunges: {
    steps: ['Stand tall with your feet under your hips and your hands on your waist.', 'Take a long step forward and lower your body until both knees are bent at a right angle.', 'Push through your front foot to step back, then switch legs. Each leg is one rep.'],
    mistake: 'Letting your front knee fall inward. Keep it in line with your toes.',
    figure: { poses: [
      { hip: [51, 50.9], back: 1, hands: [53, 56], feet: [[52, 3], [48, 3]] },
      { hip: [80, 29], back: 3, hands: [82.5, 34], feet: [[104, 3], [51.5, 9]], toes: [90, 150] },
    ] },
  },
  kbgoblet: {
    steps: ['Hold the kettlebell by the sides of its handle, close to your chest. Set your feet as wide as your shoulders.', 'Sit down slowly until your thighs are level with the floor and your elbows are near your knees.', 'Push the floor away with your whole foot and stand up, with the kettlebell close to your chest.'],
    mistake: 'Rounding your back at the bottom. Go only as low as you can with your chest up.',
    figure: { holds: 'kettlebell', poses: [
      { hip: [76, 50.9], back: 1, hands: [90, 74], feet: [76, 3] },
      { hip: [60, 23], back: 24, head: 12, hands: [87, 47], feet: [76, 3] },
    ] },
  },
  skaters: {
    steps: ['Stand on one leg with that knee a little bent and the other foot lifted behind you.', 'Leap to the side and land on the other foot, as if you were skating. Swing your arms with you.', 'Land softly on a bent knee and get your balance, then leap back. Each landing is one rep.'],
    mistake: 'Landing on a stiff leg. Sink into the landing and keep your knee over your toes.',
    figure: { facing: true, round: true, pace: 0.32, poses: [
      { hip: [54, 41], back: -8, hands: [[14, 84], [70, 45]], feet: [[46, 4], [20.6, 13.9]] },
      { hip: [80, 53], back: 0, hands: [[46, 66], [114, 66]], feet: [[52, 14], [108, 14]] },
      { hip: [106, 41], back: 8, hands: [[90, 45], [146, 84]], feet: [[139.4, 13.9], [114, 4]] },
      { hip: [80, 53], back: 0, hands: [[46, 66], [114, 66]], feet: [[52, 14], [108, 14]] },
    ] },
  },
  burpees: {
    steps: ['Stand tall, then squat down and put your hands flat on the floor in front of your feet.', 'Jump or step your feet back until your body is one straight line, as at the top of a push-up.', 'Jump your feet back to your hands, then stand up and jump with your arms over your head.'],
    mistake: 'Letting your hips sag when your feet go back. Squeeze your stomach before they land.',
    figure: { round: true, pace: 0.3, poses: [
      { hip: [70, 50.9], back: 2, hands: [78, 48], feet: [70, 3] },
      { hip: [66, 20], back: 66, head: 74, hands: [102, 1.5], feet: [72, 9], toes: 140 },
      { hip: [71, 34], back: 91, head: 88, hands: [102, 1.5], feet: [50, 15], toes: 190 },
      { hip: [73.5, 24.3], back: 70, head: 76, hands: [102, 1.5], feet: [28.4, 8], toes: 170 },
      { hip: [71, 34], back: 91, head: 88, hands: [102, 1.5], feet: [50, 15], toes: 190 },
      { hip: [66, 20], back: 66, head: 74, hands: [102, 1.5], feet: [72, 9], toes: 140 },
      { hip: [71, 56], back: 2, hands: [79, 109], feet: [70, 10], toes: 150 },
    ] },
  },
  dblunges: {
    steps: ['Stand tall with a dumbbell in each hand, your arms straight by your sides and your feet under your hips.', 'Take a long step forward and lower your body until your back knee is just above the floor.', 'Push through your front foot to step back, then use the other leg. Each leg is one rep.'],
    mistake: 'Leaning forward with the weights. Keep your chest up and let your arms hang.',
    figure: { holds: 'dumbbells', poses: [
      { hip: [51, 50.9], back: 1, hands: [52, 46.5], feet: [[52, 3], [48, 3]] },
      { hip: [80, 29], back: 3, hands: [82, 24.6], feet: [[104, 3], [51.5, 9]], toes: [90, 150] },
    ] },
  },
  splitjump: {
    steps: ['Take a long step forward and lower into a lunge, with both knees bent at a right angle.', 'Jump straight up and switch your legs in the air, so the other foot lands in front.', 'Land softly and sink straight into the next lunge. Each jump is one rep.'],
    mistake: 'Landing with one foot right behind the other. Keep them as wide as your hips, for balance.',
    figure: { round: true, pace: 0.32, poses: [
      { hip: [76, 30], back: 3, hands: [[62, 40], [98, 50]], feet: [[100, 3], [47.5, 9]], toes: [90, 150] },
      { hip: [76, 54], back: 2, hands: [[76, 58], [84, 62]], feet: [[80, 14], [70, 14]], toes: 135 },
      { hip: [76, 30], back: 3, hands: [[98, 50], [62, 40]], feet: [[47.5, 9], [100, 3]], toes: [150, 90] },
      { hip: [76, 54], back: 2, hands: [[84, 62], [76, 58]], feet: [[70, 14], [80, 14]], toes: 135 },
    ] },
  },
  pistolbox: {
    steps: ['Stand on one leg in front of a sturdy chair, with the other leg and your arms out in front of you.', 'Sit back slowly on that one leg until you touch the seat. Count to three on the way down.', 'Stand up on the same leg, without pushing with the other. Do half of the reps on each leg.'],
    mistake: 'Dropping onto the chair with the knee falling inward. Go slower, or use a higher seat.',
    figure: { pace: 1.1, boxes: CHAIR, poses: [
      { hip: [86, 50.9], back: 2, hands: [118, 74], feet: [[86, 3], [113, 13]], toes: [90, 70] },
      { hip: [64, 29], back: 34, head: 18, hands: [112, 56], feet: [[86, 3], [111.5, 22]], toes: [90, 40] },
    ] },
  },
  sidesteps: {
    steps: ['Stand with your feet together, your knees a little bent and your arms bent at your sides.', 'Take a wide step to one side and open your arms, then bring the other foot in to meet it.', 'Step back the other way, and keep going from side to side. Each wide step is one rep.'],
    mistake: 'Dragging your feet with stiff legs. Stay a little low and lift each foot.',
    figure: { facing: true, pace: 0.45, poses: [
      { hip: [62, 50.5], back: 0, hands: [[46, 60], [78, 60]], feet: [[57.5, 4], [66.5, 4]] },
      { hip: [80, 46], back: 0, hands: [[40, 72], [120, 72]], feet: [[57.5, 4], [102.5, 4]] },
      { hip: [98, 50.5], back: 0, hands: [[82, 60], [114, 60]], feet: [[93.5, 4], [102.5, 4]] },
    ] },
  },
  punches: {
    steps: ['Sit tall near the front of a chair, with your feet flat and your fists beside your chin.', 'Punch one arm straight forward at the height of your shoulders, then pull it back to your chin.', 'Punch with the other arm and keep a quick, steady rhythm. Each punch is one rep.'],
    mistake: 'Snapping your elbows straight. Stop each punch just before your arm locks.',
    figure: { round: true, pace: 0.3, boxes: CHAIR, poses: [
      { hip: [64, 29], back: 3, hands: [[97.5, 60], [75, 65]], feet: [86, 3] },
      { hip: [64, 29], back: 3, hands: [[75, 65], [97.5, 60]], feet: [86, 3] },
    ] },
  },
  standmarch: {
    steps: ['Stand tall with your feet under your hips and your elbows bent. Stay near a wall if you need balance.', 'Lift one knee toward the height of your hips and swing the opposite arm forward, as if you were marching.', 'Put your foot down softly and lift the other knee. Each knee is one rep.'],
    mistake: 'Leaning back as you lift. Stand tall, and lift your knees only as high as feels good.',
    figure: { pace: 0.35, poses: [
      { hip: [78, 50.9], back: 1, hands: [[64, 60], [97, 70]], feet: [[100, 28], [78, 3]], toes: [105, 90] },
      { hip: [78, 50.9], back: 1, hands: [82, 60], feet: [78, 3] },
      { hip: [78, 50.9], back: 1, hands: [[97, 70], [64, 60]], feet: [[78, 3], [100, 28]], toes: [90, 105] },
    ] },
  },
  toetaps: {
    steps: ['Sit tall near the front of a chair with both feet flat on the floor under your knees.', 'Reach one foot forward, tap the floor with your toes and bring it back.', 'Do the same with the other foot, as fast as you can with control. Each tap is one rep.'],
    mistake: 'Slumping as you get tired. Sit tall, and slow down before you lean back.',
    figure: { pace: 0.3, boxes: CHAIR, poses: [
      { hip: [64, 29], back: 0, hands: [82, 34], feet: [[106.5, 9], [86, 3]], toes: [125, 90] },
      { hip: [64, 29], back: 0, hands: [82, 34], feet: [86, 3] },
      { hip: [64, 29], back: 0, hands: [82, 34], feet: [[86, 3], [106.5, 9]], toes: [90, 125] },
    ] },
  },
  seatedjacks: {
    steps: ['Sit tall near the front of a chair with your feet flat on the floor and your arms by your sides.', 'Open your legs wide to the sides as you raise your arms over your head, as high as feels good.', 'Bring your legs and your arms back at the same time. Out and back is one rep.'],
    mistake: 'Leaning back in the chair. Sit tall, and make smaller moves if you lose the rhythm.',
    figure: { facing: true, pace: 0.55, boxes: CHAIR_FACING, poses: [
      { hip: [80, 29], back: 0, hands: [[35, -30], [125, -30]], feet: [[62, 4], [98, 4]] },
      { hip: [80, 29], back: 0, hands: [[35, 150], [125, 150]], feet: [[34, 6], [126, 6]] },
    ] },
  },
  armcircles: {
    steps: ['Sit or stand tall, with your arms out to your sides at the height of your shoulders, or a little lower.', 'Draw small circles in the air with both hands. Move from your shoulders, with your arms long.', 'Halfway through, turn the circles the other way. Each circle is one rep.'],
    mistake: 'Lifting your shoulders to your ears. Lower your arms a little and keep your neck long.',
    figure: { facing: true, round: true, pace: 0.14, boxes: CHAIR_FACING, poses: Array.from({ length: 8 }, (_, i) => {
      const y = 57 + 13 * Math.sin((i * Math.PI) / 4);
      return { hip: [80, 29], back: 0, hands: [[9, y], [151, y]], feet: [[58, 4], [102, 4]] } satisfies Pose;
    }) },
  },
  armdrives: {
    steps: ['Sit or stand tall with your elbows bent at a right angle and your hands loose.', 'Drive one elbow straight back while the other hand comes up to your chin, as if you were sprinting.', 'Switch, and keep a quick rhythm. Each time an elbow goes back is one rep.'],
    mistake: 'Crossing your hands in front of your chest. Move them straight forward and back, past your hips.',
    figure: { round: true, pace: 0.24, boxes: CHAIR, poses: [
      { hip: [64, 29], back: 4, hands: [[83, 66], [61, 38]], feet: [86, 3] },
      { hip: [64, 29], back: 4, hands: [[61, 38], [83, 66]], feet: [86, 3] },
    ] },
  },
};
