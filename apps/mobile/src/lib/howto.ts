// How each workout is done: what it works, three steps and the most common mistake (docs/concept.md,
// "Workouts"). The first three come from the mockup; the rest were written on 2026-12-17 and wait for the
// trainer's review that the steps page lists, like every workout.
import type { SwapReason } from '@arc-rpg/rules';

type How = { works: string; steps: [string, string, string]; mistake: string };

export const HOW: Record<string, How> = {
  bicycles: { works: 'obliques and abs', steps: ['Lie on your back with your hands behind your head and your knees up at a right angle.', 'Bring one elbow toward the opposite knee while you straighten the other leg.', 'Switch sides in a slow pedaling motion. Both sides make one rep.'], mistake: 'Pulling on your neck with your hands. Keep your elbows wide and lift from the ribs.' },
  lunges: { works: 'thighs and glutes', steps: ['Stand tall with your feet hip-width apart.', 'Step forward and lower until both knees are near a right angle.', 'Push through the front heel to stand, then switch legs. Each leg is one rep.'], mistake: 'Letting the front knee cave inward. Keep it in line with your foot.' },
  pikepush: { works: 'shoulders and triceps', steps: ['From a push-up position, walk your feet in until your hips are high and your body makes an upside-down V.', 'Bend your elbows and lower the top of your head toward the floor between your hands.', 'Press back up until your arms are straight.'], mistake: 'Letting your hips drop, which turns it into a regular push-up. Keep them high.' },
  pushups: { works: 'chest, shoulders and triceps', steps: ['Put your hands under your shoulders and your body in one straight line from head to heels.', 'Lower your chest until it is a fist above the floor.', 'Press back up until your arms are straight.'], mistake: 'Letting your hips sag. Squeeze your glutes and keep the line straight.' },
  dips: { works: 'triceps and chest', steps: ['Sit on the edge of a sturdy chair, hands beside your hips, and slide your hips off the seat.', 'Bend your elbows straight back until your upper arms are level with the floor.', 'Press up until your arms are straight.'], mistake: 'Flaring your elbows out. Keep them pointing back.' },
  pullups: { works: 'back and biceps', steps: ['Hang from the bar with your hands a little wider than your shoulders.', 'Pull your chest toward the bar until your chin is over it.', 'Lower all the way down to straight arms.'], mistake: 'Swinging to get up. Start each rep from a still hang.' },
  dbpress: { works: 'shoulders and triceps', steps: ['Stand or sit tall with a dumbbell at each shoulder, palms forward.', 'Press both straight up until your arms are straight.', 'Lower them back to your shoulders with control.'], mistake: 'Arching your lower back. Brace your stomach as you press.' },
  dbcurl: { works: 'biceps', steps: ['Stand with a dumbbell in each hand, arms straight, palms forward.', 'Bend your elbows to bring the weights to your shoulders.', 'Lower them slowly to straight arms.'], mistake: 'Swinging your body. Keep your elbows at your sides and your back still.' },
  bench: { works: 'chest, shoulders and triceps', steps: ['Lie on the bench with your eyes under the bar and your feet flat on the floor.', 'Lower the bar to the middle of your chest with your elbows a little tucked.', 'Press it back up over your shoulders. Use a spotter or safety bars.'], mistake: 'Bouncing the bar off your chest. Touch lightly and press.' },
  kbswing: { works: 'hips, glutes and back', steps: ['Stand with your feet wide and the kettlebell in front of you, holding it with both hands.', 'Hinge at the hips and swing it back between your legs.', 'Drive your hips forward to swing it up to chest height.'], mistake: 'Lifting with your arms or squatting. The power comes from the hips.' },
  bandrows: { works: 'back and biceps', steps: ['Anchor the band at chest height and hold an end in each hand, arms straight.', 'Pull your elbows back until your hands reach your ribs.', 'Return slowly to straight arms.'], mistake: 'Shrugging your shoulders. Keep them down and squeeze your shoulder blades.' },
  wallpush: { works: 'chest and triceps', steps: ['Stand an arm\'s length from a wall with your hands on it at shoulder height.', 'Bend your elbows to bring your chest toward the wall.', 'Push back until your arms are straight.'], mistake: 'Bending at the hips. Keep your body in one line.' },
  leglifts: { works: 'thighs', steps: ['Sit tall on a chair with your feet flat.', 'Straighten one knee and lift the leg until it is level with the seat.', 'Lower it slowly, then switch. Each leg is one rep.'], mistake: 'Leaning back to lift. Sit tall the whole time.' },
  situps: { works: 'abs', steps: ['Lie on your back with your knees bent and your feet flat.', 'Curl up until your chest reaches your knees.', 'Lower back down with control.'], mistake: 'Pulling on your neck. Cross your arms on your chest.' },
  legraises: { works: 'lower abs', steps: ['Lie on your back with your legs straight and your hands under your hips.', 'Lift your legs together until they point at the ceiling.', 'Lower them slowly until they hover above the floor.'], mistake: 'Arching your lower back. Press it into the floor.' },
  hangraise: { works: 'abs', steps: ['Hang from the bar with straight arms.', 'Raise your knees toward your chest.', 'Lower them slowly without swinging.'], mistake: 'Swinging to lift. Stop the swing before each rep.' },
  kneeraise: { works: 'abs', steps: ['Stand tall with your hands on your hips or a chair back.', 'Lift one knee toward your chest as high as you can.', 'Lower it and switch. Each knee is one rep.'], mistake: 'Leaning back. Keep your chest up and pull with your stomach.' },
  twists: { works: 'obliques', steps: ['Sit tall on a chair with your hands together in front of your chest.', 'Turn your shoulders to one side as far as is comfortable.', 'Turn to the other side. Both sides make one rep.'], mistake: 'Turning only the arms. Turn from the ribs.' },
  squats: { works: 'thighs and glutes', steps: ['Stand with your feet shoulder-width apart.', 'Sit your hips back and down until your thighs are level with the floor.', 'Stand up by pushing through your heels.'], mistake: 'Letting your heels lift. Keep your weight on the whole foot.' },
  jumpsquat: { works: 'legs', steps: ['Stand with your feet shoulder-width apart.', 'Squat down until your thighs are near level.', 'Jump straight up and land softly back into the squat.'], mistake: 'Landing with straight legs. Land on bent knees.' },
  jumprope: { works: 'calves and heart', steps: ['Hold the handles at your hips with the rope behind you.', 'Turn the rope with your wrists, not your arms.', 'Jump just high enough for it to pass. Each pass is one rep.'], mistake: 'Jumping too high. Small jumps on the balls of your feet.' },
  sidesteps: { works: 'hips', steps: ['Stand with your feet together and your knees a little bent.', 'Step wide to one side and bring the other foot to meet it.', 'Step back the other way. Each step is one rep.'], mistake: 'Standing up straight between steps. Stay low.' },
  punches: { works: 'shoulders', steps: ['Sit tall with your fists up by your chin.', 'Punch one arm straight out, then pull it back.', 'Switch arms quickly. Each punch is one rep.'], mistake: 'Locking your elbows hard. Stop just short of straight.' },
  toetaps: { works: 'calves', steps: ['Sit or stand by a step or a low box.', 'Tap one foot on top of it, then bring it back.', 'Switch feet quickly. Each tap is one rep.'], mistake: 'Looking down the whole time. Keep your chest up.' },
  run: { works: 'heart and lungs', steps: ['Start with a few minutes of easy walking.', 'Run at a pace where you could still say a short sentence.', 'Keep going without stopping until the time is in.'], mistake: 'Starting too fast. An easy pace is what lasts.' },
  stairs: { works: 'heart and legs', steps: ['Find a flight of stairs and hold the rail if you need it.', 'Climb at a steady pace, stepping with the whole foot.', 'Walk down and climb again until the time is in.'], mistake: 'Leaning far forward. Keep your chest over your hips.' },
  walk: { works: 'heart and lungs', steps: ['Stand tall and swing your arms.', 'Walk fast enough that talking takes some effort.', 'Keep the pace until the time is in.'], mistake: 'Slowing down halfway. Hold the pace.' },
  armbike: { works: 'heart and arms', steps: ['Sit at the arm bike, or sit tall and circle your arms in front of you.', 'Turn at a steady pace you can keep.', 'Keep going until the time is in.'], mistake: 'Hunching forward. Sit tall.' },
  march: { works: 'heart and lungs', steps: ['Sit tall near the front of a chair.', 'Lift your knees one after the other as if marching, swinging your arms.', 'Keep a steady rhythm until the time is in.'], mistake: 'Slumping in the chair. Sit up and lift from the hips.' },
};

/** What the person picks in "I can't do this today". */
export const REASON: Record<SwapReason, string> = {
  run: "I shouldn't run today",
  impact: "I shouldn't jump today",
  floor: "I can't get down on the floor",
  knees: 'My knee hurts',
  push: 'My shoulder or arm hurts',
  hands: 'My hand or wrist hurts',
  stand: "I can't be on my feet today",
  gear: "I don't have my gear with me",
  outside: "I can't go outside",
};
