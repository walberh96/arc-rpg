// How the Strength workouts are done.
// A straight arm or leg that swings aims past its reach (the figure pulls it in), or it would fold on the way.
import type { Figure, Pose } from '../figure.ts';
import type { HowTo } from '../howto.ts';
import { CHAIR, CHAIR_FACING } from './agi.ts';

/** A mat, for the workouts that read best from above. */
const MAT: [number, number, number, number][] = [[4, 4, 152, 97]];
/** There and back through three poses or more, without the rest a figure takes at each one. */
const smooth = (...poses: Pose[]): Pick<Figure, 'round' | 'poses'> => ({ round: true, poses: [...poses, ...poses.slice(1, -1).reverse()] });

export const str: Record<string, HowTo> = {
  kneepush: {
    steps: ['Kneel with your hands on the floor under your shoulders. Move your knees back until your body is straight from knees to head.', 'Bend your elbows and lower your chest until it is a hand above the floor. Your hips go down with it.', 'Push the floor away until your arms are straight. Put a folded towel under your knees if they hurt.'],
    mistake: 'Bending at the hips, so only your head goes down. Squeeze your glutes and move as one piece.',
    figure: { poses: [
      { hip: [77.7, 17.7], back: 55.2, head: 70, hands: [100, 1], feet: [36, 14], toes: -110 },
      { hip: [81.6, 8.6], back: 79, head: 82, hands: [100, 1], feet: [36, 14], toes: -110 },
    ] },
  },
  supermans: {
    steps: ['Lie face down with your legs straight and your arms stretched out past your head, eyes on the floor.', 'Squeeze your glutes and lift your arms, chest and legs just off the floor. Hold for two seconds.', 'Lower everything slowly, and rest on the floor for a moment before the next one.'],
    mistake: 'Lifting as high as you can and throwing your head back. Stay low, and stop if your lower back hurts.',
    figure: { pace: 1.1, poses: [
      { hip: [77, 6.5], back: 88, head: 80, hands: [139, 4], feet: [28.5, 4], toes: -95 },
      { hip: [77, 6.5], back: 79, head: 75, hands: [137, 19], feet: [29.3, 13], toes: -84 },
    ] },
  },
  inclinepush: {
    steps: ['Put your hands on the edge of a table or counter that cannot slide, and step back until your body is one straight line.', 'Bend your elbows and lower your chest until it is a hand away from the edge.', 'Push back until your arms are straight. A higher edge makes it easier, a lower one makes it harder.'],
    mistake: 'Letting your hips sag or stick up. Squeeze your glutes and keep your heels, hips and head in line.',
    figure: { boxes: [[102, 43, 48, 5], [106, 0, 5, 43], [141, 0, 5, 43]], poses: [
      { hip: [63.2, 47.7], back: 37, head: 42, hands: [106.5, 50], feet: [34, 9], toes: 160 },
      { hip: [71.2, 40.2], back: 50, head: 52, hands: [106.5, 50], feet: [34, 9], toes: 160 },
    ] },
  },
  bridges: {
    steps: ['Lie on your back with your knees bent, your feet flat a hand or two from your hips, and your arms at your sides.', 'Push through your heels and lift your hips until your knees, hips and shoulders make a straight line.', 'Squeeze your glutes for a second, then lower your hips slowly to the floor.'],
    mistake: 'Pushing too high and arching your lower back. Stop at the straight line and let your glutes do the work.',
    figure: { pace: 1, poses: [
      { hip: [84.5, 6], back: -90, head: -78, hands: [89, 2], feet: [106, 3] },
      { hip: [82.1, 17.4], back: -113.6, head: -78, hands: [89, 2], feet: [106, 3] },
    ] },
  },
  pushups: {
    steps: ['Put your hands on the floor, a little wider than your shoulders, and your body in one straight line.', 'Lower your chest until it is a hand above the floor.', 'Push the floor away until your arms are straight.'],
    mistake: 'Letting the hips sag. Squeeze your glutes so your back stays flat.',
    figure: { poses: [
      { hip: [77.9, 24.7], back: 71.1, head: 80, hands: [103, 1], feet: [32, 9], toes: 170 },
      { hip: [80.4, 11.8], back: 86.6, head: 86, hands: [103, 1], feet: [32, 9], toes: 170 },
    ] },
  },
  deadhang: {
    steps: ['Stand on a sturdy box and hold the bar with both hands, shoulder width apart, thumbs around it.', 'Take your feet off and hang with straight arms. Pull your shoulders a little away from your ears, and breathe.', 'Step back onto the box before your grip gives out. Rest, and hang again until the time is in.'],
    mistake: 'Hanging until your hands slip, or jumping down. Stop while you still hold well, and step down.',
    figure: { dots: [[80, 104, 2.5]], poses: [{ hip: [78, 42.5], back: 1, hands: [80, 104], feet: [59, 13], toes: -120 }] },
  },
  dbrow: {
    steps: ['Stand with soft knees, or sit on the edge of a chair. Lean forward from your hips, back flat, dumbbells hanging down.', 'Pull the dumbbells up to the sides of your waist, with your elbows close to your ribs.', 'Squeeze your shoulder blades for a second, then lower slowly until your arms are straight.'],
    mistake: 'Rounding your back, or standing up to help the weight. Keep your chest still and use lighter dumbbells.',
    figure: { holds: 'dumbbells', pace: 1, poses: [
      { hip: [60, 45], back: 62, head: 58, hands: [85, 25.5], feet: [70, 3] },
      { hip: [60, 45], back: 62, head: 58, hands: [74, 43], feet: [70, 3] },
    ] },
  },
  dips: {
    steps: ['Sit on the edge of a sturdy chair against a wall, hands beside your hips. Put your feet forward and slide off the seat.', 'Bend your elbows straight back and lower your hips until your upper arms are level with the floor, no lower.', 'Push down on the seat until your arms are straight, with your back close to the chair.'],
    mistake: 'Going too deep or moving away from the chair, which strains the front of your shoulders. Stay close and stop at level.',
    figure: { pace: 1, boxes: CHAIR, poses: [
      { hip: [82, 31], back: -8, head: 0, hands: [74, 26], feet: [114, 3] },
      { hip: [85, 15], back: -8, head: 0, hands: [74, 26], feet: [114, 3] },
    ] },
  },
  snowangels: {
    steps: ['Lie face down with your arms along your sides and your palms down. Lift your chest and hands just off the floor.', 'Sweep your straight arms out wide and around until your hands are past your head.', 'Sweep them back to your hips just as slowly. Your hands never touch the floor.'],
    mistake: 'Lifting your chest high, which pinches your lower back. Stay low, and keep your eyes on the floor.',
    figure: { facing: true, pace: 0.45, boxes: MAT, ...smooth(...[[69, 71], [78.5, 88.5], [104, 99], [129.5, 88.5], [139, 70.5]].map(([x, y]): Pose => (
      { hip: [75, 52.5], back: 90, hands: [[x, y], [x, 105 - y]], feet: [[26.5, 59], [26.5, 46]], toes: -90 }
    ))) },
  },
  pikepush: {
    steps: ['From a push-up position, walk your feet in until your hips are high and your body makes an upside-down V.', 'Bend your elbows and lower the top of your head toward the floor, just in front of your hands.', 'Push back up until your arms are straight and your head is between them again.'],
    mistake: 'Letting your hips drop, which turns it into a normal push-up. Keep them high, and never drop onto your head.',
    figure: { pace: 1, poses: [
      { hip: [65.5, 49.2], back: 141.2, head: 148, hands: [104, 1], feet: [40, 8], toes: 160 },
      { hip: [78.6, 37], back: 133.8, head: 130, hands: [104, 1], feet: [40, 8], toes: 160 },
    ] },
  },
  pullups: {
    steps: ['Hang from the bar with straight arms, your hands wider than your shoulders and your palms facing away.', 'Pull your elbows down toward your ribs until your chin is over the bar.', 'Lower yourself slowly until your arms are straight, and start the next one from a still hang.'],
    mistake: 'Kicking or swinging to get over the bar. If you can\'t do one without it, step up on a box and lower yourself slowly.',
    // The knees are bent back: from the front, the shins are behind the thighs.
    figure: { facing: true, elbow: -1, pace: 1.1, boxes: [[20, 91, 120, 3], [20, 0, 3, 91], [137, 0, 3, 91]], poses: [
      { hip: [80, 33], back: 0, hands: [[56, 92.5], [104, 92.5]], feet: [[78.5, 32.3], [81.5, 32.3]] },
      { hip: [80, 60], back: 0, hands: [[56, 92.5], [104, 92.5]], feet: [[78.5, 59.3], [81.5, 59.3]] },
    ] },
  },
  dbpress: {
    steps: ['Sit or stand tall with a dumbbell at each shoulder, palms facing forward, elbows under your hands.', 'Press both dumbbells up until your arms are straight and next to your ears.', 'Lower them slowly to your shoulders. Keep your stomach tight the whole time.'],
    mistake: 'Leaning back to push the weight up, which loads your lower back. Stay tall and use lighter dumbbells.',
    figure: { facing: true, elbow: -1, holds: 'dumbbells', pace: 1, poses: [
      { hip: [80, 48.5], back: 0, hands: [[60, 82], [100, 82]], feet: [[61, 3.5], [99, 3.5]] },
      { hip: [80, 48.5], back: 0, hands: [[67, 110], [93, 110]], feet: [[61, 3.5], [99, 3.5]] },
    ] },
  },
  bandrows: {
    steps: ['Loop the band around something solid at chest height. Sit or stand facing it, an end in each hand, arms straight.', 'Pull your elbows back along your sides until your hands reach your ribs.', 'Squeeze your shoulder blades for a second, then let your arms go back slowly until they are straight.'],
    mistake: 'Shrugging your shoulders up to your ears. Keep them low, and start the pull with your elbows.',
    figure: { band: [150, 53], pace: 1, boxes: [...CHAIR, [150, 0, 6, 104]], poses: [
      { hip: [64, 29], back: 4, hands: [99, 53], feet: [86, 3] },
      { hip: [64, 29], back: -2, hands: [72, 43], feet: [86, 3] },
    ] },
  },
  bench: {
    steps: ['Lie with your eyes under the bar, feet flat, hands a little wider than your shoulders. Lift the bar over your shoulders.', 'Lower the bar slowly to the middle of your chest, your elbows angled toward your hips, not straight out.', 'Press it up until your arms are straight and the bar is over your shoulders again.'],
    mistake: 'Lifting alone with nothing to catch the bar. Use safety bars or a helper, and wrap your thumbs around the bar.',
    figure: { holds: 'barbell', pace: 1.1, boxes: [[40, 16, 62, 4], [48, 0, 4, 16], [90, 0, 4, 16], [44, 20, 3, 42]], poses: [
      { hip: [94, 26], back: -90, head: -85, hands: [66, 59], feet: [114, 3] },
      { hip: [94, 26], back: -90, head: -85, hands: [73, 35], feet: [114, 3] },
    ] },
  },
  singlebridge: {
    steps: ['Lie on your back with one foot flat on the floor. Lift the other leg straight, with your thighs side by side.', 'Push through the heel on the floor and lift your hips until you make a straight line from shoulders to raised foot.', 'Lower your hips slowly. Do half of the reps on one leg, then switch to the other.'],
    mistake: 'Letting one hip drop lower than the other. Keep them level, even if you lift less high.',
    figure: { pace: 1, poses: [
      { hip: [84.5, 6], back: -90, head: -78, hands: [89, 2], feet: [[123, 36], [106, 3]], toes: [20, 90] },
      { hip: [82.1, 17.4], back: -113.6, head: -78, hands: [89, 2], feet: [[126, 37], [106, 3]], toes: [20, 90] },
    ] },
  },
  widepush: {
    steps: ['Get into a push-up position with each hand about one hand\'s length outside your shoulder.', 'Lower your chest until it is a hand above the floor. Your forearms should point straight up from your hands.', 'Push the floor away until your arms are straight, with your body still in one line.'],
    mistake: 'Pointing your elbows straight out, which strains your shoulders. Turn them a little toward your feet.',
    // Turned a little toward the reader, so the two hands show how far apart they are.
    figure: { poses: [
      { hip: [78.5, 22.9], back: 73.4, head: 82, hands: [[91.5, 1], [112, 1]], feet: [32, 9], toes: 170 },
      { hip: [80.3, 13.8], back: 84.4, head: 86, hands: [[91.5, 1], [112, 1]], feet: [32, 9], toes: 170 },
    ] },
  },
  barrow: {
    steps: ['Stand holding the bar, hands just outside your legs. Push your hips back and lean forward, back flat, knees soft.', 'Pull the bar to your belly, with your elbows going back close to your ribs.', 'Lower it slowly until your arms are straight. Your back stays flat and at the same angle.'],
    mistake: 'Jerking the bar up by straightening your body. Keep your chest still, and take weight off if your back rounds.',
    figure: { holds: 'barbell', pace: 1, poses: [
      { hip: [60, 45], back: 62, head: 58, hands: [85, 25.5], feet: [70, 3] },
      { hip: [60, 45], back: 62, head: 58, hands: [77, 43.5], feet: [70, 3] },
    ] },
  },
  diamondpush: {
    steps: ['Put your hands together under your chest, thumbs and first fingers touching in a diamond, your body in a straight line.', 'Lower your chest until it almost touches your hands. Keep your elbows close to your sides.', 'Push the floor away until your arms are straight. Put your knees down if your hips start to sag.'],
    mistake: 'Letting your elbows fly out to the sides, which strains them. Point them back toward your feet.',
    figure: { poses: [
      { hip: [78.4, 23], back: 73.2, head: 82, hands: [93.5, 1], feet: [32, 9], toes: 170 },
      { hip: [80.4, 11.8], back: 86.6, head: 86, hands: [93.5, 1], feet: [32, 9], toes: 170 },
    ] },
  },
  dbcurl: {
    steps: ['Stand or sit tall with a dumbbell in each hand, arms straight, palms facing forward.', 'Bend your elbows and bring the dumbbells up to your shoulders. Your elbows stay at your sides.', 'Lower them slowly until your arms are straight again, for a count of two or three.'],
    mistake: 'Swinging your body to get the weight up. Keep your back still, and use lighter dumbbells.',
    figure: { holds: 'dumbbells', pace: 0.6, ...smooth(
      { hip: [76, 51], back: 0, hands: [78, 46], feet: [76, 3] },
      { hip: [76, 51], back: 0, hands: [92.5, 62], feet: [76, 3] },
      { hip: [76, 51], back: 0, hands: [85, 78], feet: [76, 3] },
    ) },
  },
  declinepush: {
    steps: ['Put your hands on the floor and your toes on a sturdy chair against a wall, your body in one straight line.', 'Bend your elbows and lower your chest until your face is a hand above the floor.', 'Push the floor away until your arms are straight. Step down one foot at a time when you finish.'],
    mistake: 'Letting your hips sag, which loads your lower back. Squeeze your glutes, or use a lower step.',
    figure: { boxes: CHAIR.map(([x, y, w, h]) => [x - 22, y, w, h]), poses: [
      { hip: [92.5, 33.4], back: 89.5, head: 92, hands: [114.5, 1], feet: [44, 33], toes: 170 },
      { hip: [91, 20.7], back: 104.7, head: 98, hands: [114.5, 1], feet: [44, 33], toes: 170 },
    ] },
  },
  kbdeadlift: {
    steps: ['Stand with the kettlebell between your feet. Push your hips back, bend your knees and hold the handle, back flat.', 'Push the floor away and stand up tall, with straight arms and the kettlebell close to your body.', 'Push your hips back again and lower it to the same spot, with your back still flat.'],
    mistake: 'Rounding your back to reach down, which can hurt it. If you can\'t keep it flat, put the kettlebell on a step.',
    figure: { holds: 'kettlebell', pace: 1, poses: [
      { hip: [55.2, 33.3], back: 70, head: 58, hands: [81, 10], feet: [76, 3] },
      { hip: [75, 51], back: 0, hands: [80, 46.8], feet: [76, 3] },
    ] },
  },
  bandpress: {
    steps: ['Loop the band around something solid behind you at chest height. Sit or stand tall, an end in each hand at your chest.', 'Press both hands forward until your arms are straight, without leaning into it.', 'Bring your hands back to your chest slowly, and stop while the band is still tight.'],
    mistake: 'Arching your back as the band pulls. Keep your stomach tight, and sit or stand closer if it is too strong.',
    figure: { band: [28, 53], pace: 1, boxes: [[22, 0, 6, 104], [66, 20, 30, 4], [67, 0, 3, 20], [92, 0, 3, 20]], poses: [
      { hip: [84, 29], back: 0, hands: [95, 53], feet: [106, 3] },
      { hip: [84, 29], back: 3, hands: [118, 54], feet: [106, 3] },
    ] },
  },
  dbdeadlift: {
    steps: ['Stand tall with your feet hip width apart, your knees soft and the dumbbells in front of your thighs.', 'Push your hips back and slide the dumbbells down close to your legs until you feel a stretch behind your thighs.', 'Push your hips forward and stand up tall. Squeeze your glutes at the top.'],
    mistake: 'Rounding your back to go lower, which can hurt it. Stop while your back is flat, even if that is at your knees.',
    figure: { holds: 'dumbbells', pace: 1.1, poses: [
      { hip: [76, 51], back: 0, hands: [80, 46.6], feet: [76, 3] },
      { hip: [60, 46], back: 75, head: 68, hands: [83, 20.5], feet: [76, 3] },
    ] },
  },
  hindupush: {
    steps: ['Put your hands and feet on the floor with your hips high, so your body makes an upside-down V.', 'Bend your elbows, sweep your chest down between your hands, then forward and up until your arms are straight.', 'Keep your arms straight and push your hips back up to the start. That is one rep.'],
    mistake: 'Letting your hips hang at the end, which pinches your lower back. Squeeze your glutes and push your chest up.',
    figure: { round: true, poses: [
      { hip: [63.4, 47.5], back: 138.8, head: 142, hands: [104, 1], feet: [34, 9], toes: 165 },
      { hip: [77.8, 29.7], back: 128, head: 110, hands: [104, 1], feet: [34, 9], toes: 165 },
      { hip: [82.5, 8.8], back: 30, head: 12, hands: [104, 1], feet: [34, 9], toes: 165 },
      { hip: [78, 29.5], back: 80.6, head: 88, hands: [104, 1], feet: [34, 9], toes: 165 },
    ] },
  },
  chinups: {
    steps: ['Hang from the bar with straight arms, your hands shoulder width apart and your palms facing you.', 'Pull your elbows down to your sides until your chin is over the bar, without kicking.', 'Lower yourself slowly, for two or three seconds, until your arms are straight again.'],
    mistake: 'Stopping halfway down. Straighten your arms every time, and do fewer at a time if you need to.',
    figure: { dots: [[92, 92, 2.5]], pace: 1.1, poses: [
      { hip: [84, 30.5], back: 3, hands: [92, 92], feet: [62, 10], toes: -115 },
      { hip: [82, 60.5], back: -8, head: 2, hands: [92, 92], feet: [60, 40], toes: -115 },
    ] },
  },
  ohp: {
    steps: ['Stand with your feet hip width apart and the bar on the front of your shoulders, your hands just outside them.', 'Squeeze your glutes and press the bar straight up. Move your head back a little to let it pass.', 'Finish with your arms straight and the bar over the middle of your feet, then lower it slowly to your shoulders.'],
    mistake: 'Leaning back to push the bar up, which can hurt your lower back. Keep your stomach tight, or take weight off.',
    figure: { facing: true, elbow: -1, holds: 'barbell', pace: 1.1, poses: [
      { hip: [80, 47.3], back: 0, hands: [[60, 80], [100, 80]], feet: [[57, 3.5], [103, 3.5]] },
      { hip: [80, 47.3], back: 0, hands: [[55, 105.5], [105, 105.5]], feet: [[57, 3.5], [103, 3.5]] },
    ] },
  },
  deadlift: {
    steps: ['Stand with the bar over the middle of your feet. Push your hips back, bend your knees and hold it just outside your legs.', 'Flatten your back, tighten your stomach and push the floor away. Stand up with the bar close to your legs.', 'Push your hips back and lower the bar the same way. Let it rest on the floor before the next one.'],
    mistake: 'Rounding your lower back as the bar leaves the floor, which can hurt it. Keep your chest up, or take weight off.',
    figure: { holds: 'barbell', pace: 1.1, poses: [
      { hip: [55.2, 33.3], back: 70, head: 58, hands: [81, 10], feet: [76, 3] },
      { hip: [75, 51], back: 0, hands: [80, 46.8], feet: [76, 3] },
    ] },
  },
  dbfloorpress: {
    steps: ['Lie on your back with your knees bent, your upper arms on the floor and a dumbbell straight above each elbow.', 'Press both dumbbells up until your arms are straight and your hands are over your shoulders.', 'Lower them slowly until your upper arms rest on the floor, then pause before you press again.'],
    mistake: 'Dropping your elbows on the floor. Lower them softly, angled toward your hips, not straight out to the sides.',
    figure: { holds: 'dumbbells', pace: 1, poses: [
      { hip: [90, 6], back: -90, head: -78, hands: [76, 20], feet: [114, 3] },
      { hip: [90, 6], back: -90, head: -78, hands: [64, 39], feet: [114, 3] },
    ] },
  },
  bandpull: {
    steps: ['Sit or stand tall and hold the band in front of you at shoulder height, arms straight, hands shoulder width apart.', 'Pull your hands apart and out to the sides until the band touches your chest. Keep your elbows almost straight.', 'Squeeze your shoulder blades for a second, then let your hands come back slowly.'],
    mistake: 'Arching your back to finish the pull. Stay tall, and hold the band wider if it is too hard.',
    figure: { facing: true, elbow: -1, band: 'hands', pace: 1, poses: [
      { hip: [80, 51], back: 0, hands: [[62, 80], [98, 80]], feet: [[69, 3.5], [91, 3.5]] },
      { hip: [80, 51], back: 0, hands: [[36.5, 80], [123.5, 80]], feet: [[69, 3.5], [91, 3.5]] },
    ] },
  },
  plyopush: {
    steps: ['Get into a push-up position with your hands under your shoulders and your body in one straight line.', 'Lower your chest slowly, then push the floor away so fast that your hands leave it.', 'Land with soft elbows and go down into the next one. Rest when your hands stop leaving the floor.'],
    mistake: 'Landing on straight arms, which jars your wrists and elbows. Bend your elbows as soon as your hands touch.',
    figure: { pace: 0.3, ...smooth(
      { hip: [75.8, 29.8], back: 64.6, head: 74, hands: [103, 9], feet: [32, 9], toes: 170 },
      { hip: [77.9, 24.7], back: 71.1, head: 80, hands: [103, 1], feet: [32, 9], toes: 170 },
      { hip: [80.4, 11.8], back: 86.6, head: 86, hands: [103, 1], feet: [32, 9], toes: 170 },
    ) },
  },
  kbswing: {
    steps: ['Stand with your feet wider than your hips, the kettlebell in both hands. Push your hips back and keep your back flat.', 'Swing it back between your legs, then snap your hips forward so it floats up to chest height.', 'Let it fall, and push your hips back as it passes between your legs. Put it down when your back gets tired.'],
    mistake: 'Squatting and lifting with your arms, which strains your lower back. Your hips throw it, and your back stays flat.',
    figure: { holds: 'kettlebell', pace: 0.27, ...smooth(
      { hip: [58, 40], back: 66, head: 50, hands: [58, 27], feet: [74, 3] },
      { hip: [64, 45], back: 45, head: 38, hands: [80, 29.5], feet: [74, 3] },
      { hip: [71, 50], back: 14, head: 10, hands: [104, 52.5], feet: [74, 3] },
      { hip: [74, 51], back: -2, head: 0, hands: [109, 77.5], feet: [74, 3] },
    ) },
  },
  archerpush: {
    steps: ['Get into a push-up position with your hands very wide, more than twice the width of your shoulders.', 'Lower your chest toward one hand. That elbow bends while the other arm stays straight.', 'Push back to the middle, then go to the other side. Each side is one rep.'],
    mistake: 'Twisting your hips as you go to the side. Keep them level, and bend the straight arm a little if it is too hard.',
    figure: { facing: true, elbow: -1, pace: 1, boxes: MAT, poses: [
      { hip: [82.4, 59.9], back: 81, hands: [[118, 83.5], [118, 21.5]], feet: [[34, 58.5], [34, 46.5]], toes: -90 },
      { hip: [83, 52.5], back: 90, hands: [[118, 83.5], [118, 21.5]], feet: [[34, 58.5], [34, 46.5]], toes: -90 },
      { hip: [82.4, 45.1], back: 99, hands: [[118, 83.5], [118, 21.5]], feet: [[34, 58.5], [34, 46.5]], toes: -90 },
    ] },
  },
  negpull: {
    steps: ['Stand on a sturdy box with your chin over the bar, and hold the bar wider than your shoulders, palms facing away.', 'Take your feet off and lower yourself as slowly as you can, three to five seconds, until your arms are straight.', 'Step back up on the box for the next one. Your legs do the way up, not your arms.'],
    mistake: 'Dropping the last part, which jerks your shoulders and elbows. Stay slow to the end, and stop when you can\'t.',
    // Down with the arms in two poses, so it is slow; then the feet on the box, and up with the legs.
    figure: { round: true, pace: 1.1, dots: [[88, 92, 2.5]], boxes: [[94, 0, 34, 11]], poses: [
      { hip: [83, 60.5], back: -11, head: 0, hands: [88, 92], feet: [98, 14] },
      { hip: [82, 45.5], back: -5, head: 0, hands: [88, 92], feet: [66, 28], toes: -110 },
      { hip: [82, 30.5], back: 3, hands: [88, 92], feet: [60, 16], toes: -110 },
      { hip: [79, 31], back: 8, hands: [88, 92], feet: [98, 14] },
    ] },
  },
  wallpush: {
    steps: ['Stand an arm\'s length from a wall and put your hands on it at chest height, as wide as your shoulders.', 'Bend your elbows and bring your chest toward the wall, your body straight from heels to head.', 'Push back until your arms are straight. Stand farther from the wall to make it harder.'],
    mistake: 'Bending at the hips, so only your head moves. Squeeze your glutes and move as one piece.',
    figure: { boxes: [[104, 0, 8, 108]], poses: [
      { hip: [63.7, 50.1], back: 13.9, hands: [102, 68], feet: [52, 3] },
      { hip: [76.2, 45], back: 30, head: 20, hands: [102, 68], feet: [52, 3] },
    ] },
  },
  goodmorning: {
    steps: ['Stand with your feet hip width apart, your knees soft and your arms crossed on your chest.', 'Push your hips back and lean forward with a flat back until you feel a stretch behind your thighs.', 'Push your hips forward and stand up tall. Squeeze your glutes at the top.'],
    mistake: 'Rounding your back, or bending your knees as in a squat. Fold only at your hips, as low as your back stays flat.',
    figure: { pace: 0.7, ...smooth(
      { hip: [76, 51], back: 0, hands: [80, 82.5], feet: [76, 3] },
      { hip: [68.5, 49.5], back: 36, head: 33, hands: [90.3, 72.6], feet: [76, 3] },
      { hip: [60, 46], back: 72, head: 66, hands: [91.2, 51.9], feet: [76, 3] },
    ) },
  },
  chairpush: {
    steps: ['Sit tall in a sturdy chair, its wheels locked if it has them. Put your hands on the armrests, or on the seat by your hips.', 'Push down until your arms are straight and your hips lift off the seat. Hold for a second, with your chest up.', 'Lower yourself slowly until you are sitting again. If you can\'t lift off yet, push down and hold for two seconds.'],
    mistake: 'Letting your shoulders rise to your ears, which strains them. Press them down as you lift, and stop if they hurt.',
    figure: { pace: 1, boxes: [...CHAIR, [48, 30, 24, 3], [68, 24, 3, 6]], poses: [
      { hip: [62, 29], back: 6, head: 3, hands: [66, 34.5], feet: [84, 3] },
      { hip: [63, 38.8], back: 4, head: 2, hands: [66, 34.5], feet: [84, 3] },
    ] },
  },
  leglifts: {
    steps: ['Sit tall on a sturdy chair with your back straight and both feet flat on the floor.', 'Straighten one knee and lift your foot until the leg is level with the seat. Hold it for a second.', 'Lower your foot slowly to the floor, then lift the other leg. Each lift is one rep.'],
    mistake: 'Leaning back to swing the leg up. Sit tall, go slower, and lift only as high as you can.',
    figure: { boxes: CHAIR, pace: 0.6, ...smooth(
      { hip: [64, 29], back: 0, hands: [68, 26], feet: [86, 3] },
      { hip: [64, 29], back: 0, hands: [68, 26], feet: [[105.5, 11.5], [86, 3]], toes: [55, 90] },
      { hip: [64, 29], back: 0, hands: [68, 26], feet: [[112.5, 29], [86, 3]], toes: [12, 90] },
    ) },
  },
  towelpull: {
    steps: ['Sit or stand tall and hold a rolled towel in front of your chest, a hand at each side and your elbows a little bent.', 'Pull the two ends apart as hard as feels good for three seconds, as if to tear it. Your shoulder blades come together.', 'Let go slowly, keep the towel up and breathe before the next one.'],
    mistake: 'Holding your breath as you pull. Count to three out loud, and keep your shoulders away from your ears.',
    figure: { facing: true, band: 'hands', pace: 1, boxes: CHAIR_FACING, poses: [
      { hip: [80, 29], back: 0, hands: [[73, 42], [87, 42]], feet: [[58, 4], [102, 4]] },
      { hip: [80, 29], back: 0, hands: [[56, 43], [104, 43]], feet: [[58, 4], [102, 4]] },
    ] },
  },
  squeezes: {
    steps: ['Sit tall on a chair with your feet flat, your elbows bent at your sides and your shoulders low.', 'Pull your elbows back and squeeze your shoulder blades together for two seconds, as if holding a pencil between them.', 'Let your shoulders come forward slowly, and relax before the next one.'],
    mistake: 'Shrugging your shoulders up to your ears. Pull them back and down, and keep your neck loose.',
    figure: { boxes: CHAIR, pace: 1, poses: [
      { hip: [64, 29], back: 6, hands: [83, 43], feet: [86, 3] },
      { hip: [64, 29], back: -4, hands: [68, 43], feet: [86, 3] },
    ] },
  },
};
