# Sport AI

An AI gym coach for your phone. Tell it what equipment your gym has, pick what you want to train today
(Push, Pull, Legs, Chest, Shoulders, Arms…) and get a workout built only from what you actually have,
log every set, and see whether you are really progressing.

Built with Expo (React Native + TypeScript). The AI runs through [OpenRouter](https://openrouter.ai) with your own
API key, so you can pick any model.

## What it does

| Feature | How |
| --- | --- |
| **Pictures** | Every one of the 165 exercises and every machine has its own 3D picture, made for this app in one style: a person on the machine, start and end position fading into each other, the working muscle in red and the part you hold in green. Three short steps explain each exercise. All of it works offline. |
| **Muscles** | Every exercise shows which part of which muscle it works and how hard: a close-up of the muscle with each head or part in red (high), orange (medium) or yellow (low), its name beside it, and a list with all parts. For example the upper, middle and lower lats, the three heads of the triceps, or the two of the biceps. |
| **Your gym** | Tick the machines you have, one by one or on a picture wall. Workouts are built only from those. A machine that is not in the list is added from a photo of it or of its label. |
| **Workout of the day** | The home screen suggests the muscles that rested longest. Pick a focus, your time and how you feel; the AI (or an offline builder) makes the session. |
| **Swap** | Don't like an exercise, or the machine is taken? *Swap* shows replacements from your own equipment, same movement and same part of the muscle first. Sets you already logged stay. "Never suggest it again" is remembered. |
| **Workout logger** | Big steppers for kg and reps, last time's sets, a progression tip, sets as plates that fill up, rest timer, records. |
| **Forgotten workouts** | The clock pauses after 20 minutes without a set and asks if you are still training. After an hour the workout ends by itself, at your last set. |
| **Watch and pulse** | Live heart rate from the watch. The app learns how high your pulse goes on a set and how fast it falls, then adds rest or lowers the next weight when a set is far from your normal. Works with watches of the JR Smart family (Joyroom) and every sensor with the standard Bluetooth heart-rate service. Without a watch the coach goes by your reps. |
| **Notifications** | Rest is over, pulse and fatigue, forgotten workout, training days, comeback after 3 and 7 days, weekly summary. Each one can be switched off. |
| **Weekly AI plan (optional)** | A fixed weekly split from your goal, level, days per week, session length, notes and **only your equipment**. |
| **Progress** | Estimated one-rep max per exercise (Epley), weekly sets per muscle against the 10-20 range, body weight with a 7-day average, pulse and training load per workout. |
| **AI coach review** | The app computes the numbers; the AI reads them and tells you what to change. English or Egyptian Arabic. |
| **Your data stays local** | SQLite on the phone. Save and restore a JSON backup from Settings. |

The progress status is computed by the app (least-squares slope of each exercise's e1RM over the last 8 weeks:
above +0.5 %/week = progressing, below -0.5 %/week = regressing). The AI interprets those numbers; it does not
invent them.

## Install the APK

Every push to `main` runs `.github/workflows/android.yml`: typecheck, lint, tests, then a release APK
(arm64, signed with the Expo debug key) is published under **Releases** as `build-<number>`.
Open the latest release on your phone and install the `.apk`.

## First-time setup in the app

1. **My gym**: tick the machines you have.
2. **Settings, Your profile**: goal, level, days, minutes, age (used for the pulse limits), notes.
3. **Settings, AI coach**: paste your OpenRouter key (`sk-or-...`). It is stored in the Android Keystore
   via `expo-secure-store`; it is never written to the database, the backup file or the source code.
4. **Settings, Watch and pulse**: connect the watch once. After that it connects by itself when a workout starts.
5. **Start workout**.

> Personal use: the key lives only on your phone. If you ever share the app with other people, put a small
> backend in front of OpenRouter that holds the key, and point the server address in **Settings, AI coach** at it
> (any OpenAI-compatible `/chat/completions` endpoint works).

## Development

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
npm test            # jest: domain logic, AI parsing, and every SQL query against real SQLite (sql.js)
npx expo run:android   # needs the Android SDK; Expo Go does not contain the Bluetooth and workout modules
```

```
src/
  app/        screens (Expo Router): tabs Today / My Gym / Train / Progress / Settings, plus scan, workout, report…
  ai/         OpenRouter client, prompts, zod schemas for AI replies, services (scan, plan, coach)
  db/         SQLite schema + migrations and repositories (expo-sqlite on device, sql.js in tests)
  domain/     pure logic: e1RM, double progression, trend analysis, progress snapshot
  live/       the running workout: rest timer, pulse, coach advice, notifications
  watch/      Bluetooth: connection manager, JR Smart protocol, standard heart-rate service
  lib/        hooks, notifications, secure key storage, image handling, backups
  ui/         theme, components, pictures, charts
modules/      workout-live: small Android service that keeps a workout alive while the screen is off
art/          Blender scenes of all pictures (Python)
test/         jest tests, and emulator.py for the Emulator check workflow
```

Schema changes: append a new entry to `MIGRATIONS` in `src/db/schema.ts`; never edit a shipped one.

## Pictures

`art/` holds the scenes: a posable body, gym furniture and one function per exercise with a start and an end
position. `python art/render.py preview out.jpg "Leg Press"` makes a quick contact sheet, `final` the real files.
The **Exercise pictures** workflow renders everything on the branch `art-render` and commits it to `assets/exercises`;
then run `node scripts/build-picture-index.mjs`. A new catalog exercise needs a scene with the same name and an entry in
`src/domain/guide.ts` (the tests check both).

The close-ups of the muscles in `assets/muscles` come from `art/anatomy.py` (outline, relief and fibres of every head)
and `art/muscle_maps.py` (camera, one layer per head and level). Which parts an exercise works is the table in
`src/domain/anatomy.ts`.

An exercise that is not in the catalog shows the picture of the same movement for the same muscle if there is one,
otherwise the body with that muscle in red. A machine added from a photo shows your photo.

## Watch

`src/watch/apricot.ts` speaks the Bluetooth protocol of the JR Smart (ZH) watch family as documented by
[monperrus/zeblaze_ble](https://github.com/monperrus/zeblaze_ble). It only reads: it never pairs, unpairs or changes a
setting of the watch. If a watch connects but shows no pulse, *Share connection report* on the watch screen gives the
services and raw messages needed to add support for it.

The advice is training guidance from a wrist sensor, not medical advice.

## Credits

- The body in the pictures is based on the [MakeHuman](http://www.makehumancommunity.org) base mesh (CC0).
- Typeface: [Barlow](https://github.com/jpt/barlow) by Jeremy Tribby (SIL Open Font License).
