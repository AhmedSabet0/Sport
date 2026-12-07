# Sport AI

An AI gym coach for your phone. Photograph the equipment in your gym, get a training plan that only uses what
you actually have, log every set, and see whether you are really progressing.

Built with Expo (React Native + TypeScript). The AI runs through [OpenRouter](https://openrouter.ai) with your own
API key, so you can pick any model.

## What it does

| Feature | How |
| --- | --- |
| **Gym scanner** | Take a photo; a vision model identifies each machine, the muscles it trains and the exercises you can do on it. Review, rename, save. Quick-add chips cover common basics (dumbbells, pull-up bar, …). |
| **AI training plan** | Uses your goal, level, days per week, session length, notes (injuries) and **only your equipment**. Returns sets, rep ranges and rest per exercise. |
| **Workout logger** | Big +/- steppers for kg and reps, last session shown under each exercise, a progression tip (double progression), automatic rest timer with vibration, live PR badges, screen stays awake. |
| **Progress tracking** | Estimated 1RM trend per exercise (Epley), weekly hard sets per muscle vs the 10-20 range, adherence to your plan, body weight with a 7-day average. |
| **AI coach review** | The app computes the numbers on-device; the AI reads them and tells you if you are progressing, on a plateau or regressing, and what to change next week. English or Egyptian Arabic. |
| **Your data stays local** | SQLite on the phone. Export/restore a JSON backup from Settings. |

The progress status is computed by the app (least-squares slope of each exercise's e1RM over the last 8 weeks:
above +0.5 %/week = progressing, below -0.5 %/week = regressing). The AI interprets those numbers; it does not
invent them.

## Run it on your phone (fastest)

1. Install **Expo Go** from the Play Store / App Store.
2. On your computer (Node 22+):

   ```bash
   git clone https://github.com/AhmedSabet0/sport.git
   cd sport
   npm install
   npx expo start
   ```

3. Scan the QR code with Expo Go (phone and computer on the same Wi-Fi; otherwise use `npx expo start --tunnel`).

## Install the APK

Every push to `main` runs `.github/workflows/android.yml`: typecheck, lint, tests, then a release APK
(arm64, signed with the Expo debug key) is published under **Releases** as `build-<number>`.
Open the latest release on your phone and install the `.apk`.

## First-time setup in the app

1. **Settings → Profile**: goal, level, days per week, minutes per session, notes (injuries, preferences).
2. **Settings → AI**: paste your OpenRouter key (`sk-or-...`). It is stored in the Android Keystore / iOS Keychain
   via `expo-secure-store`; it is never written to the database, the backup file or the source code.
   Pick the vision and coach models (the model browser can filter to models that accept images).
3. **My Gym**: scan your equipment.
4. **Train → New AI plan**, then start your first workout.

> Personal use: the key lives only on your phone. If you ever share the app with other people, put a small
> backend in front of OpenRouter that holds the key, and point **Settings → API base URL** at it
> (any OpenAI-compatible `/chat/completions` endpoint works).

## Development

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
npm test            # jest: domain logic, AI parsing, and every SQL query against real SQLite (sql.js)
npx expo start
```

```
src/
  app/        screens (Expo Router): tabs Today / My Gym / Train / Progress / Settings, plus scan, workout, report…
  ai/         OpenRouter client, prompts, zod schemas for AI replies, services (scan, plan, coach)
  db/         SQLite schema + migrations and repositories (expo-sqlite on device, sql.js in tests)
  domain/     pure logic: e1RM, double progression, trend analysis, progress snapshot
  lib/        hooks, secure key storage, image handling, backups
  ui/         theme, components, number stepper, SVG line chart
test/         jest tests
```

Schema changes: append a new entry to `MIGRATIONS` in `src/db/schema.ts`; never edit a shipped one.
