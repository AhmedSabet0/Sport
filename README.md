# Sport AI

An AI gym coach for your phone. Tell it what equipment your gym has, pick what you want to train today
(Push, Pull, Legs, Chest, Shoulders, Full arm…) and get a workout built only from what you actually have,
log every set, and see whether you are really progressing.

Built with Expo (React Native + TypeScript). The AI runs through [OpenRouter](https://openrouter.ai) with your own
API key, so you can pick any model.

## What it does

| Feature | How |
| --- | --- |
| **Gym checklist** | No photos needed: 90 common machines shown one by one with a picture bundled in the app (a line drawing of someone using it, or a real, openly licensed photo from the web with its credit; machines without one show the first web photos live), a short “how to recognize it” and a *More pictures (web)* button that opens Google Images inside the app. Answer “I have it” / “Don’t have”; answers can be changed any time. |
| **Label scan** | A machine that is not in the checklist? Photograph its sticker, brand plate or instruction placard; a vision model reads it and adds the machine with its exercises. Matches to checklist items are merged, not duplicated. You can also photograph the whole machine. |
| **Workout of the day** | Press Start, pick a focus (Push, Pull, Legs, Chest/bench day, Back, Shoulders, Full arm, Upper, Lower, Full body, Core, or describe it), your time and energy. The AI builds today's session from your equipment and what you trained in the last days; *Quick build* does it offline without AI. Preview, remove anything, then start. |
| **Weekly AI plan (optional)** | A fixed weekly split from your goal, level, days per week, session length, notes (injuries) and **only your equipment**. |
| **Workout logger** | Every exercise has a 🖼 button (pictures of the exercise, inside the app) and a ▶ button (technique videos). Big +/- steppers for kg and reps, last session shown under each exercise, a progression tip (double progression), automatic rest timer with vibration, live PR badges, screen stays awake. |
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
3. **My Gym → Gym checklist**: answer yes/no for the common machines; photograph the label of anything missing.
4. **Start workout**: pick today's focus and go.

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

## Machine pictures

Pictures live in `assets/machines` and are bundled into the app, so they work offline (nothing is generated
on the phone). One picture per machine, by priority:

1. `<key>.ai.jpg` — optional AI pictures (below).
2. `<key>.photo.jpg` — real photos from the web. Only openly licensed photos (CC0, public domain, CC BY, CC BY-SA)
   from Wikimedia Commons and Openverse, so they can ship in the app with a credit. The photo chosen for each
   machine is listed in `assets/machines/photos.json`; the **Machine photos** workflow (`scripts/fetch-photos.ts`)
   downloads it, crops it to 4:3 and records its author, license and source in `assets/machines/photo-credits.json`.
   The credit is shown on the picture and in Settings → Picture credits. To change a photo, edit its entry in
   `photos.json` on `main`; the workflow commits the new photo and starts an APK build.
3. `<key>.line.png` — line drawings from [Everkinetic](https://github.com/everkinetic/data) (see Credits), imported
   with `scripts/import-everkinetic.py`.

A machine without any of these never gets a look-alike: its card shows the first photos the web has for it
(Google Images, live inside the card, scroll for more; needs internet). Equipment you add yourself (for example
from a label scan) works the same way, by its name. Every machine and every exercise also has a *More pictures*
button that opens Google Images full screen inside the app.

Optional AI pictures: add the `OPENROUTER_API_KEY` repository secret (Settings → Secrets and variables → Actions),
then run **Actions → Machine pictures → Run workflow** (scope `missing`, `replace-drawings`, `all`, or `keys` with a
comma-separated list), or push a change to `assets/machines/request.json`. The workflow commits the pictures,
rebuilds `src/ui/machineImages.ts` and starts a new APK build.

## Credits

- Machine line drawings: **Everkinetic** (everkinetic.com) by Greg Priday, from [everkinetic/data](https://github.com/everkinetic/data), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes: cropped, padded to 4:3, resized and converted to greyscale. The adapted drawings in `assets/machines/*.line.png` are shared under the same license.
- Machine photos: openly licensed photos from [Wikimedia Commons](https://commons.wikimedia.org) and [Openverse](https://openverse.org). Each photo's title, author, license and source page are listed in `assets/machines/photo-credits.json` and in the app (Settings → Picture credits). Changes: cropped or padded to 4:3 and resized. Photos under CC BY-SA are shared under the same license.
- AI pictures, if any (`*.ai.jpg`), were generated for this project with an AI image model.
