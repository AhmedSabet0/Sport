import type { Muscle } from './types';

/** Movement patterns. Two exercises with the same pattern can replace each other in a workout. */
export const MOVEMENTS = [
  'press_flat',
  'press_incline',
  'press_decline',
  'press_overhead',
  'fly',
  'dip',
  'row',
  'pulldown',
  'pullover',
  'shrug',
  'lateral_raise',
  'rear_fly',
  'upright_row',
  'curl',
  'reverse_curl',
  'pushdown',
  'triceps_overhead',
  'squat',
  'lunge',
  'leg_press',
  'leg_extension',
  'leg_curl',
  'hinge',
  'hip_thrust',
  'kickback',
  'abduction',
  'adduction',
  'calf',
  'back_extension',
  'crunch',
  'leg_raise',
  'rotation',
  'plank',
  'carry',
  'power',
  'cardio',
  'release',
] as const;
export type Movement = (typeof MOVEMENTS)[number];

/** Patterns close enough to stand in for each other when the exact one is not available. */
const FAMILIES: Movement[][] = [
  ['press_flat', 'press_incline', 'press_decline', 'dip'],
  ['press_overhead', 'press_incline'],
  ['row', 'pulldown', 'pullover'],
  ['row', 'rear_fly'],
  ['lateral_raise', 'upright_row', 'rear_fly'],
  ['curl', 'reverse_curl'],
  ['pushdown', 'triceps_overhead', 'dip'],
  ['squat', 'leg_press', 'lunge'],
  ['hinge', 'back_extension', 'hip_thrust'],
  ['hip_thrust', 'kickback', 'abduction'],
  ['crunch', 'leg_raise', 'plank'],
  ['crunch', 'rotation'],
  ['power', 'cardio'],
];

export function movementsRelated(a: Movement, b: Movement): boolean {
  return a !== b && FAMILIES.some((f) => f.includes(a) && f.includes(b));
}

type Entry = [movement: Movement, setup: string, move: string, tip: string];

/**
 * How to do every exercise of the catalog: get ready, move, and the one thing people get wrong.
 * Keys are the exact exercise names of the catalog.
 */
const GUIDE: Record<string, Entry> = {
  // Chest
  'Barbell Bench Press': ['press_flat', 'Lie with your eyes under the bar, feet flat, hands a bit wider than your shoulders.', 'Lower the bar to the middle of your chest, then press it straight up.', 'Squeeze your shoulder blades together and keep your wrists straight.'],
  'Dumbbell Bench Press': ['press_flat', 'Lie on the bench with a dumbbell beside each side of your chest.', 'Press up until your arms are straight, then lower slowly to chest level.', 'Keep your elbows about 45° from your body, not straight out.'],
  'Machine Chest Press': ['press_flat', 'Set the seat so the handles are level with the middle of your chest.', 'Push the handles forward until your arms are almost straight, then return slowly.', 'Keep your back on the pad the whole time.'],
  'Plate-Loaded Chest Press': ['press_flat', 'Load both sides equally and sit with the handles at mid-chest height.', 'Press forward, pause, then bring the handles back under control.', 'Do not let the plates drop at the end.'],
  'Standing Cable Chest Press': ['press_flat', 'Set the pulleys at chest height, hold a handle in each hand and step forward.', 'Press both hands forward until they meet, then return slowly.', 'Stand in a split stance and do not lean on the cables.'],
  'Push-up': ['press_flat', 'Hands under your shoulders, body in one straight line from head to heels.', 'Lower your chest close to the floor, then push back up.', 'Do not let your hips sag. Too hard? Put your knees down.'],
  'Suspension Push-up': ['press_flat', 'Hold the handles, straps in front of you, and lean forward in a straight line.', 'Lower your chest between the handles and push back up.', 'The more upright you stand, the easier it is.'],
  'Incline Barbell Bench Press': ['press_incline', 'Set the bench to about 30°. Grip the bar a bit wider than your shoulders.', 'Lower the bar to your upper chest and press it up.', 'A steeper bench turns it into a shoulder exercise.'],
  'Incline Dumbbell Press': ['press_incline', 'Set the bench to about 30° and hold the dumbbells beside your upper chest.', 'Press up until your arms are straight, then lower slowly.', 'Keep the dumbbells over your chest, not over your face.'],
  'Machine Incline Chest Press': ['press_incline', 'Set the seat so the handles start at your upper chest.', 'Push up and forward until your arms are almost straight.', 'Keep your shoulders down, away from your ears.'],
  'Plate-Loaded Incline Press': ['press_incline', 'Load both sides equally. The handles should start at your upper chest.', 'Press up and forward, pause, and lower slowly.', 'Keep your back flat on the pad.'],
  'Smith Machine Incline Press': ['press_incline', 'Put a 30° bench under the bar so it comes down on your upper chest.', 'Unhook the bar, lower it to your upper chest and press up.', 'Turn your wrists to hook the bar back when you finish.'],
  'Low-to-High Cable Fly': ['fly', 'Set the pulleys at the bottom and take one step forward.', 'Bring your hands up and together in front of your face.', 'Keep a small, fixed bend in your elbows.'],
  'Decline Barbell Bench Press': ['press_decline', 'Hook your feet, lie back and grip the bar a bit wider than your shoulders.', 'Lower the bar to your lower chest and press up.', 'Ask someone to help you unrack a heavy bar.'],
  'Machine Decline Chest Press': ['press_decline', 'Set the seat high so the handles are at your lower chest.', 'Push forward and slightly down, then return slowly.', 'Do not roll your shoulders forward at the end.'],
  'Plate-Loaded Decline Press': ['press_decline', 'Load both sides equally and sit with the handles at your lower chest.', 'Press forward and down, pause, and return slowly.', 'Keep your back on the pad.'],
  'Flat Dumbbell Fly': ['fly', 'Lie on the bench with the dumbbells above your chest, palms facing each other.', 'Open your arms wide until you feel a stretch, then close them like a hug.', 'Go lighter than on a press and keep your elbows slightly bent.'],
  'Pec Deck Fly': ['fly', 'Set the seat so your hands are at chest height, back flat on the pad.', 'Bring the handles together in front of you, squeeze, and open slowly.', 'Do not let the weight pull your shoulders far back.'],
  'Cable Fly': ['fly', 'Set the pulleys at shoulder height and take a step forward.', 'Bring your hands together in front of your chest in a wide arc.', 'Move from your shoulders, not your elbows.'],
  'Cable Crossover Fly': ['fly', 'Set the pulleys high, hold both handles and lean forward a little.', 'Bring your hands down and together in front of your hips.', 'Squeeze your chest for one second at the bottom.'],
  'Dumbbell Pullover': ['pullover', 'Lie with your upper back on the bench and hold one dumbbell above your chest.', 'Lower it behind your head in an arc, then pull it back above your chest.', 'Stop when you feel the stretch. Do not arch your lower back.'],

  // Back
  'Pull-up': ['pulldown', 'Hang from the bar, palms away from you, hands wider than your shoulders.', 'Pull until your chin passes the bar, then lower all the way down.', 'Pull your elbows down to your ribs. No swinging.'],
  'Chin-up': ['pulldown', 'Hang from the bar with your palms facing you, hands at shoulder width.', 'Pull until your chin passes the bar, then lower slowly.', 'Go all the way down on every rep.'],
  'Assisted Pull-up': ['pulldown', 'Pick the help weight, then kneel on the pad and hold the handles.', 'Pull your chest up to the handles and lower slowly.', 'More weight on the stack means more help.'],
  'Lat Pulldown': ['pulldown', 'Set the thigh pad snug on your legs and grip the bar wider than your shoulders.', 'Pull the bar to your upper chest, then let it up slowly.', 'Lean back only a little and never pull behind your neck.'],
  'Close-Grip Lat Pulldown': ['pulldown', 'Attach the close handle and set the thigh pad snug on your legs.', 'Pull the handle to your upper chest, elbows close to your body.', 'Stretch your arms fully at the top.'],
  'Plate-Loaded Lat Pulldown': ['pulldown', 'Load both sides equally, sit and lock your thighs under the pad.', 'Pull the handles down beside your shoulders, then let them up slowly.', 'Drive with your elbows, not your hands.'],
  'Machine High Row': ['row', 'Sit with your chest on the pad and reach up to the handles.', 'Pull down and back until your hands are beside your chest.', 'Keep your chest on the pad.'],
  'Plate-Loaded High Row': ['row', 'Load both sides equally, chest on the pad, reach up to the handles.', 'Pull down and back until your elbows pass your body.', 'Let your shoulders stretch forward at the top.'],
  'Straight-Arm Pulldown': ['pullover', 'Face the high pulley, hold the bar with straight arms and lean forward a little.', 'Sweep the bar down to your thighs without bending your elbows.', 'Feel it in the sides of your back, not in your arms.'],
  'Machine Pullover': ['pullover', 'Set the seat so your shoulders line up with the machine’s hinge.', 'Pull the arms down in front of you, then let them rise slowly.', 'Push with your elbows and keep your back on the pad.'],
  'Barbell Bent-Over Row': ['row', 'Bend forward from your hips with a flat back, bar hanging at arm’s length.', 'Pull the bar to your belly, then lower it slowly.', 'Do not stand up to help the bar. If your back rounds, go lighter.'],
  'One-Arm Dumbbell Row': ['row', 'Put one knee and one hand on the bench, dumbbell in the other hand.', 'Pull the dumbbell to your hip, then lower it until your arm is straight.', 'Keep your back flat and do not twist.'],
  'Chest-Supported Dumbbell Row': ['row', 'Lie face down on a 30–45° bench with a dumbbell in each hand.', 'Pull both dumbbells to your ribs and squeeze your shoulder blades.', 'Your chest stays on the bench the whole set.'],
  'Seated Cable Row': ['row', 'Feet on the plate, knees slightly bent, back straight.', 'Pull the handle to your belly, squeeze, and let it go forward slowly.', 'Do not rock your body back and forth.'],
  'Wide-Grip Cable Row': ['row', 'Attach a wide bar and sit tall with your feet on the plate.', 'Pull the bar to your lower chest with your elbows out.', 'Think about squeezing your shoulder blades together.'],
  'Single-Arm Cable Row': ['row', 'Hold one handle and sit or stand tall facing the pulley.', 'Pull the handle to your side, pause, and return slowly.', 'Do not turn your body to help.'],
  'Machine Row': ['row', 'Set the chest pad so you can just reach the handles with straight arms.', 'Pull the handles back until your elbows pass your body.', 'Keep your chest on the pad.'],
  'Plate-Loaded Low Row': ['row', 'Load both sides equally and put your chest on the pad.', 'Pull the handles back to your waist, then return slowly.', 'Start by pulling your shoulders back, then bend your arms.'],
  'T-Bar Row': ['row', 'Stand over the bar, bend forward with a flat back and hold the handles.', 'Pull the weight to your chest and lower it slowly.', 'Keep your knees soft and your back angle fixed.'],
  'Chest-Supported T-Bar Row': ['row', 'Lie on the pad with your feet on the platform and hold the handles.', 'Pull the bar up to the pad, squeeze, and lower slowly.', 'Your chest stays on the pad.'],
  'Landmine Row': ['row', 'Stand over the bar, bend forward with a flat back and hold it near the plates.', 'Pull the bar to your chest and lower it slowly.', 'Use small plates so they do not hit you.'],
  'Suspension Row': ['row', 'Hold the handles and lean back with your body straight.', 'Pull your chest up to your hands, then lower slowly.', 'Walk your feet forward to make it harder.'],
  'Dumbbell Shrug': ['shrug', 'Stand tall with a dumbbell in each hand at your sides.', 'Lift your shoulders straight up to your ears, pause, and lower slowly.', 'Do not roll your shoulders.'],
  'Trap Bar Shrug': ['shrug', 'Stand inside the bar and lift it to standing.', 'Lift your shoulders straight up, pause, and lower slowly.', 'Keep your arms straight.'],
  'Machine Shrug': ['shrug', 'Load both sides equally and stand tall with straight arms.', 'Lift your shoulders to your ears, pause, and lower.', 'No bouncing. Hold the top for a second.'],
  'Back Extension': ['back_extension', 'Set the pads just below your hips and hook your heels.', 'Bend down with a flat back, then rise until your body is straight.', 'Stop in a straight line. Do not lean back past it.'],
  'GHD Back Extension': ['back_extension', 'Lock your feet, hips just in front of the pad, body face down.', 'Lower your upper body, then lift it until you are level with the floor.', 'Move slowly. No swinging.'],
  'Machine Back Extension': ['back_extension', 'Sit with the roller across your upper back and your feet on the plate.', 'Push back against the roller until you sit straight, then return slowly.', 'Use a light weight and keep it smooth.'],

  // Shoulders
  'Barbell Overhead Press': ['press_overhead', 'Hold the bar at your collarbones, feet at hip width, belly tight.', 'Press the bar straight over your head, then lower it to your collarbones.', 'Do not lean back. Squeeze your glutes.'],
  'Dumbbell Shoulder Press': ['press_overhead', 'Stand tall with the dumbbells at ear height, palms forward.', 'Press up until your arms are straight, then lower to your ears.', 'Keep your ribs down so your lower back does not arch.'],
  'Seated Dumbbell Shoulder Press': ['press_overhead', 'Set the bench almost upright and hold the dumbbells at ear height.', 'Press up until your arms are straight, then lower to your ears.', 'Keep your back on the bench.'],
  'Machine Shoulder Press': ['press_overhead', 'Set the seat so the handles are level with your shoulders.', 'Press up until your arms are almost straight, then lower slowly.', 'Keep your back on the pad.'],
  'Plate-Loaded Shoulder Press': ['press_overhead', 'Load both sides equally, handles level with your shoulders.', 'Press up, pause, and lower slowly.', 'Stop before the weight rests at the bottom.'],
  'Smith Machine Shoulder Press': ['press_overhead', 'Put an upright bench under the bar so it passes just in front of your face.', 'Unhook the bar, lower it to your chin and press up.', 'Do not press behind your neck.'],
  'Landmine Press': ['press_overhead', 'Hold the end of the bar at your shoulder, one foot in front.', 'Press the bar up and forward until your arm is straight.', 'Easy on sore shoulders. Keep your belly tight.'],
  'Dumbbell Lateral Raise': ['lateral_raise', 'Stand with a light dumbbell in each hand at your sides.', 'Raise your arms out to shoulder height, then lower slowly.', 'Lead with your elbows and do not swing.'],
  'Cable Lateral Raise': ['lateral_raise', 'Set the pulley low and hold the handle with the far hand.', 'Raise your arm out to shoulder height and lower slowly.', 'Stand tall. Your body stays still.'],
  'Machine Lateral Raise': ['lateral_raise', 'Sit with your elbows against the pads.', 'Push your elbows out and up to shoulder height, then lower slowly.', 'Keep your shoulders away from your ears.'],
  'Fixed Barbell Upright Row': ['upright_row', 'Stand with the bar at your thighs, hands at shoulder width.', 'Pull the bar up along your body to chest height, elbows high.', 'Stop at your chest. Higher can hurt your shoulders.'],
  'Reverse Pec Deck': ['rear_fly', 'Sit facing the pad with the handles at shoulder height.', 'Open your arms out and back, then return slowly.', 'Go light. You should feel the back of your shoulders.'],
  'Cable Reverse Fly': ['rear_fly', 'Set the pulleys at shoulder height and hold the opposite cables.', 'Open your arms out to the sides and return slowly.', 'Keep your arms almost straight.'],
  'Cable Face Pull': ['rear_fly', 'Set the rope at face height and step back.', 'Pull the rope to your face with your elbows high and wide.', 'Finish with your hands beside your ears.'],
  'Band Pull-Apart': ['rear_fly', 'Hold the band in front of your chest with straight arms.', 'Pull it apart until it touches your chest, then return slowly.', 'Squeeze your shoulder blades together.'],
  'Battle Rope Waves': ['power', 'Hold one rope end in each hand, knees bent, back straight.', 'Move your arms up and down fast to make waves.', 'Keep breathing. Work 20–30 seconds, then rest.'],

  // Biceps and forearms
  'Barbell Curl': ['curl', 'Stand tall, bar at your thighs, palms up.', 'Curl the bar to your chest and lower it slowly.', 'Elbows stay at your sides. No swinging.'],
  'Dumbbell Curl': ['curl', 'Stand with a dumbbell in each hand, palms forward.', 'Curl up to your shoulders and lower slowly.', 'Elbows stay at your sides.'],
  'Hammer Curl': ['curl', 'Stand with a dumbbell in each hand, palms facing each other.', 'Curl up without turning your hands, then lower slowly.', 'Works the outer arm and forearm too.'],
  'Incline Dumbbell Curl': ['curl', 'Sit back on a 60° bench and let your arms hang down.', 'Curl the dumbbells up without moving your elbows forward.', 'Go lighter than standing curls.'],
  'EZ-Bar Curl': ['curl', 'Hold the angled part of the bar, elbows at your sides.', 'Curl to your chest and lower slowly.', 'Kinder to your wrists than a straight bar.'],
  'Fixed Barbell Curl': ['curl', 'Take a short bar with palms up, elbows at your sides.', 'Curl to your chest and lower slowly.', 'Stand still and let only your forearms move.'],
  'Cable Curl': ['curl', 'Attach a bar to the low pulley and stand close to it.', 'Curl the bar to your chest and lower slowly.', 'The cable pulls all the way, so do not rest at the bottom.'],
  'EZ-Bar Preacher Curl': ['curl', 'Sit with your upper arms flat on the pad.', 'Curl the bar up, then lower until your arms are almost straight.', 'Do not drop the bar at the bottom.'],
  'Dumbbell Preacher Curl': ['curl', 'Put one upper arm flat on the pad.', 'Curl the dumbbell up and lower it slowly.', 'Stop just before your elbow locks.'],
  'Machine Biceps Curl': ['curl', 'Sit with your upper arms on the pad, elbows at the machine’s hinge.', 'Curl the handles up and lower slowly.', 'Do not lift your elbows off the pad.'],
  'Machine Preacher Curl': ['curl', 'Set the seat so your armpits touch the top of the pad.', 'Curl the handles up, squeeze, and lower slowly.', 'Keep your upper arms on the pad.'],
  'EZ-Bar Reverse Curl': ['reverse_curl', 'Hold the bar with your palms down, elbows at your sides.', 'Curl it to your chest and lower slowly.', 'Go light and keep your wrists straight.'],
  'Kettlebell Farmer Carry': ['carry', 'Pick up a heavy kettlebell in each hand and stand tall.', 'Walk with short, steady steps.', 'Shoulders back, belly tight, do not lean.'],
  'Trap Bar Farmer Carry': ['carry', 'Stand inside the bar and lift it like a deadlift.', 'Walk with short, steady steps.', 'Put it down with a straight back.'],

  // Triceps
  'Close-Grip Bench Press': ['press_flat', 'Lie down and grip the bar at shoulder width.', 'Lower it to your lower chest with your elbows close, then press up.', 'Not narrower than your shoulders. It hurts the wrists.'],
  'Parallel Bar Dip': ['dip', 'Hold yourself up on the bars with straight arms.', 'Lower until your elbows are at 90°, then push back up.', 'Stay upright for triceps, lean forward for chest.'],
  'Assisted Dip': ['dip', 'Pick the help weight, kneel on the pad and hold the bars.', 'Lower until your elbows are at 90°, then push up.', 'More weight on the stack means more help.'],
  'Bench Dip': ['dip', 'Hands on the edge of the bench behind you, legs in front.', 'Bend your elbows to lower your hips, then push up.', 'Do not go lower than 90° at the elbows.'],
  'Seated Dip Machine': ['dip', 'Sit with your back on the pad and hold the handles.', 'Push the handles down until your arms are straight, then return slowly.', 'Keep your shoulders down.'],
  'Cable Triceps Pushdown': ['pushdown', 'Face the high pulley, elbows tucked at your sides.', 'Push the bar down until your arms are straight, then return to 90°.', 'Only your forearms move.'],
  'Cable Rope Pushdown': ['pushdown', 'Hold the rope ends, elbows tucked at your sides.', 'Push down and spread the rope at the bottom.', 'Do not lean your body on the rope.'],
  'Machine Triceps Extension': ['pushdown', 'Sit with your upper arms on the pad, elbows at the hinge.', 'Push the handles down until your arms are straight, then return slowly.', 'Keep your upper arms on the pad.'],
  'Overhead Dumbbell Triceps Extension': ['triceps_overhead', 'Hold one dumbbell with both hands above your head.', 'Lower it behind your head, then straighten your arms.', 'Elbows point up and stay close to your head.'],
  'Cable Overhead Triceps Extension': ['triceps_overhead', 'Turn your back to the pulley and hold the rope behind your head.', 'Straighten your arms forward and up, then return slowly.', 'Do not arch your back.'],
  'Machine Overhead Triceps Extension': ['triceps_overhead', 'Sit with your back on the pad and hold the handles behind your head.', 'Straighten your arms up, then lower slowly.', 'Keep your elbows pointing forward.'],
  'EZ-Bar Skull Crusher': ['triceps_overhead', 'Lie on the bench with the bar above your chest.', 'Bend only your elbows to lower the bar to your forehead, then straighten.', 'Go slow. The bar is above your face.'],
  'Fixed Barbell Skull Crusher': ['triceps_overhead', 'Lie on the bench with a short bar above your chest.', 'Bend only your elbows to lower it to your forehead, then straighten.', 'Your upper arms do not move.'],

  // Quads
  'Barbell Back Squat': ['squat', 'Bar on your upper back, feet at shoulder width, toes slightly out.', 'Sit down until your thighs are level with the floor, then stand up.', 'Knees follow your toes, heels stay down. Set the safety bars.'],
  'Barbell Front Squat': ['squat', 'Bar on the front of your shoulders, elbows high.', 'Squat straight down and stand up.', 'If your elbows drop, the bar rolls. Keep them up.'],
  'Smith Machine Squat': ['squat', 'Bar on your upper back, feet a little in front of you.', 'Turn the bar to unhook it, squat down and stand up.', 'Set the safety stops just below your lowest point.'],
  'Goblet Squat': ['squat', 'Hold one dumbbell against your chest, feet at shoulder width.', 'Squat between your knees and stand up.', 'The best squat to learn with. Chest up.'],
  'Kettlebell Goblet Squat': ['squat', 'Hold a kettlebell against your chest by the sides of the handle.', 'Squat between your knees and stand up.', 'Heels stay on the floor.'],
  'Landmine Squat': ['squat', 'Hold the end of the bar at your chest with both hands.', 'Squat down and stand up, leaning a little into the bar.', 'Keep your chest tall.'],
  'Hack Squat': ['squat', 'Shoulders under the pads, back flat, feet at shoulder width.', 'Release the handles, lower until your knees are at 90°, and push up.', 'Do not lock your knees hard at the top.'],
  'Pendulum Squat': ['squat', 'Shoulders under the pads, back flat, feet low on the plate.', 'Lower deep and slowly, then push through your whole foot.', 'Start light. It feels heavier at the bottom.'],
  'Machine V-Squat': ['squat', 'Shoulders under the pads, back on the pad, feet at shoulder width.', 'Sit down until your thighs are level, then stand up.', 'Keep your whole foot on the platform.'],
  'Belt Squat': ['squat', 'Put the belt on your hips and stand on the blocks.', 'Release the lever, squat down and stand up.', 'No load on your back. Good when your back is tired.'],
  'Trap Bar Deadlift': ['hinge', 'Stand in the middle of the bar, bend your knees and hold the handles.', 'Stand up by pushing the floor away, then lower with control.', 'Back flat, chest up before you lift.'],
  'Leg Press': ['leg_press', 'Back and hips flat on the pad, feet at shoulder width on the plate.', 'Unlock, bring your knees towards your chest, then push the plate away.', 'Never lock your knees, and keep your hips on the seat.'],
  'Seated Leg Press': ['leg_press', 'Set the seat so your knees start at about 90°.', 'Push until your legs are almost straight, then return slowly.', 'Push with your heels and do not lock your knees.'],
  'Leg Extension': ['leg_extension', 'Knees at the machine’s hinge, roller just above your feet.', 'Straighten your legs, squeeze for a second, and lower slowly.', 'No kicking. Smooth both ways.'],
  'Bodyweight Walking Lunge': ['lunge', 'Stand tall with space in front of you.', 'Take a long step, lower your back knee near the floor, then step through.', 'Your front heel stays down.'],
  'Barbell Split Squat': ['lunge', 'Bar on your upper back, one foot in front, one behind.', 'Lower your back knee near the floor and push up.', 'Do all reps on one side, then switch.'],
  'Bulgarian Split Squat': ['lunge', 'Put your back foot on a bench or box, front foot well forward.', 'Lower straight down and push up through your front heel.', 'Start without weight. Balance comes first.'],
  'Box Step-up': ['lunge', 'Put one whole foot on the box.', 'Push through that heel to stand on the box, then step down slowly.', 'Do not jump off the back foot.'],
  'Box Jump': ['power', 'Stand a short step from the box, knees bent.', 'Swing your arms, jump, land softly with bent knees, then step down.', 'Step down, never jump down.'],
  'Wall Ball Shot': ['power', 'Hold the ball at your chest, one step from the wall.', 'Squat, stand up fast and throw the ball at the target. Catch and repeat.', 'Use your legs to throw, not only your arms.'],
  'Sled Push': ['power', 'Hold the poles, lean forward with a flat back.', 'Drive the sled with strong, short steps.', 'Keep your hips low and your belly tight.'],
  'Foam Roll Quads': ['release', 'Lie face down with the roller under your thighs.', 'Roll slowly from above the knee to the hip.', 'Stop 20 seconds on tight spots. Do not roll the knee.'],
  'Hip Adduction Machine': ['adduction', 'Sit with the pads on the inside of your knees.', 'Squeeze your legs together, pause, and open slowly.', 'Start with a small opening and a light weight.'],

  // Hamstrings and glutes
  'Barbell Deadlift': ['hinge', 'Bar over the middle of your feet, hands just outside your legs.', 'Push the floor away and stand up tall, then lower the bar along your legs.', 'Flat back always. If it rounds, go lighter.'],
  'Barbell Romanian Deadlift': ['hinge', 'Stand with the bar at your thighs, knees slightly bent.', 'Push your hips back and slide the bar down to mid-shin, then stand up.', 'Feel the stretch behind your legs. Flat back.'],
  'Dumbbell Romanian Deadlift': ['hinge', 'Stand with the dumbbells in front of your thighs, knees slightly bent.', 'Push your hips back and lower along your legs, then stand up.', 'It is a hip movement, not a squat.'],
  'Kettlebell Swing': ['hinge', 'Kettlebell in front of you, flat back, hinge at your hips.', 'Swing it between your legs, then snap your hips forward to chest height.', 'Your hips do the work. Your arms only hold on.'],
  'Lying Leg Curl': ['leg_curl', 'Lie face down, knees just off the pad, roller above your heels.', 'Curl your heels to your glutes and lower slowly.', 'Keep your hips pressed on the pad.'],
  'Seated Leg Curl': ['leg_curl', 'Knees at the hinge, thigh pad tight, roller behind your ankles.', 'Curl your heels down and back, then return slowly.', 'Do not let the weight pull you up fast.'],
  'Standing Single-Leg Curl': ['leg_curl', 'Stand with one thigh against the pad, roller behind your ankle.', 'Curl your heel up and lower slowly.', 'Do both legs with the same weight.'],
  'Glute-Ham Raise': ['leg_curl', 'Lock your feet, knees on the pad, body upright.', 'Lower your straight body forward slowly, then pull back up.', 'Very hard. Push with your hands to help at first.'],
  'Stability Ball Leg Curl': ['leg_curl', 'Lie on your back, heels on the ball, hips up.', 'Pull the ball to you with your heels, then roll it out.', 'Hips stay up the whole set.'],
  'Sled Pull': ['power', 'Hold the straps, face the sled, knees bent.', 'Walk backwards with short, strong steps.', 'Lean back and keep your arms long.'],
  'Barbell Hip Thrust': ['hip_thrust', 'Upper back on the bench, padded bar on your hips, feet flat.', 'Push your hips up until your body is level, squeeze, and lower.', 'Chin down, ribs down. Do not arch your back.'],
  'Smith Machine Hip Thrust': ['hip_thrust', 'Upper back on a bench, padded bar on your hips.', 'Unhook, push your hips up, squeeze, and lower.', 'Shins straight up and down at the top.'],
  'Machine Hip Thrust': ['hip_thrust', 'Back on the pad, belt or roller on your hips, feet flat.', 'Push your hips up, squeeze for a second, and lower slowly.', 'Push through your heels.'],
  'Single-Leg Hip Thrust': ['hip_thrust', 'Upper back on the bench, one foot on the floor, the other in the air.', 'Push your hips up with one leg and lower slowly.', 'Keep your hips level.'],
  'Glute Bridge': ['hip_thrust', 'Lie on your back, knees bent, feet close to your glutes.', 'Lift your hips, squeeze for a second, and lower.', 'Push through your heels.'],
  'Machine Glute Kickback': ['kickback', 'Lean on the pad and put one foot on the plate.', 'Push your leg back until it is straight, then return slowly.', 'Do not arch your lower back.'],
  '45-Degree Glute Extension': ['back_extension', 'Pads below your hips, toes slightly out, upper back a little round.', 'Bend down, then squeeze your glutes to come up.', 'Think about pushing your hips into the pad.'],
  'Hip Abduction Machine': ['abduction', 'Sit with the pads on the outside of your knees.', 'Push your knees apart, pause, and return slowly.', 'Lean forward a little to feel your glutes more.'],
  'Band Lateral Walk': ['abduction', 'Band above your ankles, knees bent, feet at hip width.', 'Take small steps to the side and keep the band tight.', 'Do not let your knees fall in.'],

  // Calves
  'Standing Calf Raise': ['calf', 'Shoulders under the pads, front of your feet on the step.', 'Drop your heels low, then rise as high as you can.', 'Pause at the top and at the bottom.'],
  'Seated Calf Raise': ['calf', 'Pad on your thighs, front of your feet on the step.', 'Drop your heels, then push up high.', 'Slow reps. No bouncing.'],
  'Leg Press Calf Raise': ['calf', 'Legs almost straight, only the front of your feet on the plate.', 'Push with your toes, then let your heels come back.', 'Keep the safety on and your knees soft.'],

  // Abs
  Crunch: ['crunch', 'Lie on your back, knees bent, hands beside your head.', 'Lift your shoulders off the floor and lower slowly.', 'Do not pull your neck.'],
  'Decline Crunch': ['crunch', 'Hook your feet and lie back on the bench.', 'Curl your shoulders up towards your knees, then lower slowly.', 'Short movement. Your lower back stays on the bench.'],
  'Decline Sit-up': ['crunch', 'Hook your feet and lie back on the bench.', 'Sit all the way up, then lower slowly.', 'Round your back on the way up.'],
  'Cable Crunch': ['crunch', 'Kneel facing the high pulley, rope beside your head.', 'Bring your elbows to your knees by curling your belly.', 'Your hips stay still.'],
  'Machine Crunch': ['crunch', 'Sit, hook your feet and hold the handles.', 'Curl your chest towards your knees, then return slowly.', 'Pull with your belly, not your arms.'],
  'GHD Sit-up': ['crunch', 'Lock your feet, hips just past the pad, face up.', 'Lean back slowly, then sit up fast.', 'Go only to level at first. It is a strong stretch.'],
  'Stability Ball Crunch': ['crunch', 'Lower back on the ball, feet flat on the floor.', 'Curl your shoulders up, squeeze, and lower.', 'Keep the ball still.'],
  'Lying Leg Raise': ['leg_raise', 'Lie on your back, hands beside your hips.', 'Lift straight legs to 90°, then lower without touching the floor.', 'Lower back stays on the floor. Bend your knees if it lifts.'],
  'Hanging Knee Raise': ['leg_raise', 'Hang from the bar with straight arms.', 'Pull your knees to your chest and lower slowly.', 'No swinging.'],
  'Captain Chair Leg Raise': ['leg_raise', 'Forearms on the pads, back flat on the back pad.', 'Lift your knees or straight legs to hip height, then lower slowly.', 'Curl your hips up at the top.'],
  'Suspension Knee Tuck': ['leg_raise', 'Feet in the straps, hands on the floor in a push-up position.', 'Pull your knees to your chest and straighten.', 'Keep your hips level with your shoulders.'],
  'Medicine Ball Russian Twist': ['rotation', 'Sit with bent knees, lean back a little, ball in your hands.', 'Turn from side to side with the ball.', 'Turn your chest, not only your arms.'],
  'Cable Woodchop': ['rotation', 'Set the pulley high, stand sideways and hold it with both hands.', 'Pull across your body down to the opposite knee.', 'Turn from your trunk with straight arms.'],
  'Machine Torso Rotation': ['rotation', 'Sit or kneel with your chest on the pad and choose the start angle.', 'Turn slowly to the other side and back.', 'Light weight, slow movement.'],
  Plank: ['plank', 'Forearms on the floor, elbows under your shoulders.', 'Hold your body in one straight line.', 'Squeeze your glutes and breathe. Stop when your hips drop.'],
  'Ab Wheel Rollout': ['plank', 'Kneel and hold the wheel under your shoulders.', 'Roll forward as far as you can control, then pull back.', 'Belly tight. If your back sags, go shorter.'],

  // Cardio and full body
  'Medicine Ball Slam': ['power', 'Stand tall with the ball above your head.', 'Throw it down hard in front of you, squat and pick it up.', 'Use a ball that does not bounce.'],
  'Treadmill Incline Walk': ['cardio', 'Set the incline to 6–12% and a brisk walking speed.', 'Walk tall with your arms moving.', 'Do not hang on the handrails.'],
  'Stationary Bike Intervals': ['cardio', 'Set the saddle at hip height.', 'Ride hard for 30–60 seconds, then easy for the same time.', 'Your knee stays slightly bent at the bottom.'],
  'Spin Bike Intervals': ['cardio', 'Set the saddle at hip height and the bars a little higher.', 'Add resistance, ride hard for 30–60 seconds, then easy.', 'Push the brake knob down to stop.'],
  'Recumbent Bike Session': ['cardio', 'Set the seat so your knee stays slightly bent when the pedal is far.', 'Ride at a pace where you can still talk.', 'Easiest bike on your back.'],
  'Air Bike Sprints': ['cardio', 'Set the saddle at hip height and hold the moving handles.', 'Push and pull with arms and legs for 15–30 seconds, then rest.', 'The harder you push, the harder it gets.'],
  'Elliptical Session': ['cardio', 'Step on and hold the moving handles.', 'Glide with a steady rhythm, whole foot on the pedal.', 'Stand tall. Do not lean on the handles.'],
  'Rowing Machine Intervals': ['cardio', 'Strap your feet in and hold the handle with straight arms.', 'Push with your legs, lean back, then pull to your ribs. Return in reverse.', 'Legs first, arms last.'],
  'Stair Climber Session': ['cardio', 'Step on, start slow and hold the rails lightly.', 'Take full steps at a steady pace.', 'Stand tall and do not lean on the rails.'],
  'Ski Erg Intervals': ['cardio', 'Hold the handles above your head, feet at hip width.', 'Pull down hard while bending your hips, then stand tall again.', 'Use your belly and back, not only your arms.'],
  'Heavy Bag Rounds': ['cardio', 'Wrap your hands, put gloves on and stand one arm away.', 'Punch for 2 minutes, then rest for 1.', 'Hands return to your face after every punch.'],
  'Jump Rope Intervals': ['cardio', 'Hold the handles at hip height with your elbows in.', 'Jump low on the front of your feet and turn the rope with your wrists.', 'Jump 30 seconds, rest 30 seconds.'],
};

export interface ExerciseGuide {
  movement: Movement;
  steps: [setup: string, move: string, tip: string];
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

const BY_NAME = new Map<string, ExerciseGuide>(
  Object.entries(GUIDE).map(([name, [movement, setup, move, tip]]) => [normalizeName(name), { movement, steps: [setup, move, tip] }]),
);

export function guideFor(name: string): ExerciseGuide | null {
  return BY_NAME.get(normalizeName(name)) ?? null;
}

/** For exercises the user or the AI added: a best guess from the words in the name, first match wins. */
const NAME_RULES: [RegExp, Movement][] = [
  [/foam roll|stretch|mobility/, 'release'],
  [/treadmill|bike|cycling|elliptical|rower|rowing machine|stair|ski erg|jump rope|running|walk on|cardio/, 'cardio'],
  [/calf|calves/, 'calf'],
  [/leg curl|hamstring curl|nordic|glute-?ham/, 'leg_curl'],
  [/leg extension|knee extension/, 'leg_extension'],
  [/leg press/, 'leg_press'],
  [/adduct/, 'adduction'],
  [/abduct|lateral walk|clamshell/, 'abduction'],
  [/kickback/, 'kickback'],
  [/hip thrust|glute bridge/, 'hip_thrust'],
  [/lunge|split squat|step-?up/, 'lunge'],
  [/squat/, 'squat'],
  [/back extension|hyperextension|good morning/, 'back_extension'],
  [/deadlift|swing|rack pull/, 'hinge'],
  [/shrug/, 'shrug'],
  [/face pull|rear delt|reverse (fly|pec)|pull-?apart/, 'rear_fly'],
  [/lateral raise|side raise|front raise/, 'lateral_raise'],
  [/upright row/, 'upright_row'],
  [/pushdown|press-?down/, 'pushdown'],
  [/skull|triceps extension|french press/, 'triceps_overhead'],
  [/\bdips?\b/, 'dip'],
  [/pull-?over|straight-arm/, 'pullover'],
  [/pull-?down|pull-?up|chin-?up/, 'pulldown'],
  [/\brow\b/, 'row'],
  [/reverse curl|wrist curl/, 'reverse_curl'],
  [/curl/, 'curl'],
  [/\bfl(y|ye|ies|yes)\b|pec deck|crossover/, 'fly'],
  [/incline.*press|press.*incline/, 'press_incline'],
  [/decline.*press|press.*decline/, 'press_decline'],
  [/shoulder press|overhead press|military|arnold/, 'press_overhead'],
  [/push-?up|bench press|chest press|floor press/, 'press_flat'],
  [/twist|rotation|woodchop|pallof/, 'rotation'],
  [/leg raise|knee raise|knee tuck|toes to bar/, 'leg_raise'],
  [/plank|rollout|hollow|dead bug/, 'plank'],
  [/crunch|sit-?up/, 'crunch'],
  [/carry|farmer/, 'carry'],
  [/slam|jump|sled|burpee|snatch|clean|thruster/, 'power'],
];

export function movementOf(name: string, primaryMuscle?: Muscle): Movement | null {
  const known = guideFor(name);
  if (known) return known.movement;
  const text = normalizeName(name);
  for (const [rule, movement] of NAME_RULES) if (rule.test(text)) return movement;
  if (primaryMuscle === 'cardio') return 'cardio';
  return null;
}
