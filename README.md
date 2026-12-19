# Topset

A progressive overload tracker for a Push / Pull / Legs rotation. You log one top set per
exercise; Topset remembers it, tells you what to aim for next time and shows whether you are
getting stronger. Dark, one-handed, offline, installable.

No account, no server, no analytics. Everything stays on the device.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command             | What it does                                             |
| ------------------- | -------------------------------------------------------- |
| `npm run dev`       | Development server with hot reload                       |
| `npm run build`     | Type-check, then build the installable app into `dist/`  |
| `npm run preview`   | Serve the production build locally (with service worker) |
| `npm test`          | Unit tests for the training logic                        |
| `npm run typecheck` | TypeScript only                                          |
| `npm run lint`      | oxlint                                                   |
| `npm run icons`     | Regenerate the app icons from `scripts/generate-icons.cjs` |

## Put it on your phone

`dist/` is a plain static site with relative paths, so it works on any HTTPS static host, at
the root or under a sub-path. HTTPS is required for the service worker; `localhost` also works.

**GitHub Pages** (free, serves the files untouched): this repository deploys itself. In the
repository, set Settings → Pages → Source to "GitHub Actions" once. After that every push to
`main` runs the tests, builds and publishes (`.github/workflows/deploy.yml`). The app is then at
`https://<user>.github.io/<repository>/`.

Other static hosts work too (upload the `dist` folder), but check what they add to the page:
Netlify's free plan, for one, overlays a "Powered by Netlify" badge that covers part of the
interface.

Then on the iPhone:

1. Open the URL in **Safari**.
2. Share → **Add to Home Screen**.
3. Launch it from the Home Screen. It now runs full screen and works without a connection.

Install it rather than using it in a Safari tab. Safari may clear the storage of sites that
have not been opened for a while; an app on the Home Screen keeps its data. Either way, use
**Exercises → Settings → Save a backup** now and then: the data lives only on that device, and
on that URL. If you ever move the app to a different address, export first and import there.

## How it works

**Train** — the next workout in the rotation is selected for you (the rotation follows what you
last trained, not the weekday). Tap an exercise, adjust weight and reps, press **Log top set**.
Weight and reps start from your previous session. Reps in reserve and the number of working sets
are optional. Logging the same exercise again on the same day updates that day's entry.

**Progress** — per exercise: estimated 1RM over time, heaviest weight, best reps at each weight,
change since the first session, records and full history. Tap any history row to edit or delete it.

**Exercises** — add, edit, reorder (drag the handle, or focus it and use the arrow keys), move
between workouts, archive. Archived exercises keep their history. Settings live here too.

### The rules behind the suggestions

- **Double progression.** Below the top of the rep range: aim for one more rep at the same
  weight. At the top of the range: step up one increment and start again from the bottom of the
  range. If you hit the top with nothing in reserve (RIR 0), it suggests repeating it cleanly
  first. Suggestions never change what you recorded; tap the suggestion to apply it.
- **Records.** The first session is a baseline, never a record. After that: heaviest weight,
  most reps at a weight (a set only counts if you have never done as many reps at that weight
  or heavier), and best estimated 1RM. Matching or dropping below a previous session is shown
  plainly and never flagged as a failure.
- **Estimated 1RM** uses Epley: `weight × (1 + reps / 30)`. Per-side exercises stay per side
  everywhere. For machines it is labelled as an estimate for that machine, not a barbell
  equivalent. For bodyweight exercises it includes your bodyweight if you have entered one.

## Project layout

```
src/
  lib/          Domain logic, no React: stats, progression, rotation, backup, db, formatting
    __tests__/  Unit tests for the above
  store/        Zustand store, written through to IndexedDB
  components/
    ui/         Design-system primitives: Button, Sheet, Segmented, Switch, ConfirmDialog, list rows
    tracker/    Stepper, range meter, log sheet, log confirmation
    progress/   Line chart, sparkline
    exercises/  Exercise editor, settings
  screens/      Train, Progress, Exercise detail, Exercises
  styles/       globals.css: every design token
```

Built with React, TypeScript, Tailwind CSS v4, Radix primitives in the shadcn/ui style
(`components.json` is set up, so `npx shadcn add …` drops components into `src/components/ui`),
Motion, Vaul for the sheets, and IndexedDB through `idb`.

## Design tokens

All colour, type, radius and easing tokens are declared once in
[`src/styles/globals.css`](src/styles/globals.css) under `@theme`; Tailwind turns each into
utilities (`bg-surface`, `text-fg-muted`, `text-display-lg`, `rounded-sheet` …). Spring presets
are in [`src/lib/motion.ts`](src/lib/motion.ts).

To change the accent, edit `--color-accent` (plus its `-soft` and `-line` tints, and
`--color-on-accent` if the new colour needs light text). Nothing else references a hue. The icon
colours are at the top of `scripts/generate-icons.cjs`; run `npm run icons` afterwards.

## Data

IndexedDB database `topset`, three stores: `exercises`, `entries` (one top set per exercise per
day) and `meta` (settings). Sessions and the rotation are derived from the entries, so there is
no "finish workout" step and nothing to get out of sync.

Backups are a single JSON file (`topset-backup-YYYY-MM-DD.json`) containing exercises, entries
and settings. Importing replaces what is on the device, after a confirmation. Files from a newer
version of the format are refused rather than half-read; damaged rows are skipped.

## Notes

- Units are kilograms.
- `npm audit` reports moderate advisories in `workbox-build`'s dependency tree. That code runs
  only at build time on your machine and none of it ships in `dist/`.
