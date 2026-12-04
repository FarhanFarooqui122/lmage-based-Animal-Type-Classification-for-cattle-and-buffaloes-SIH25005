# Contributing

This is the SIH 2025 Animal Type Classification tool: a Next.js app that identifies cattle and
buffalo breeds in the browser with TensorFlow.js, scores body measurements against RGM standards
and exports an ATC report.

## Prerequisites

- Node.js 22 LTS from `.nvmrc` (`nvm use`)
- npm with the committed `package-lock.json`

## Setup

```bash
nvm use
npm ci
npm run dev
```

Open <http://localhost:3000>.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm test` | Run the Vitest unit suite once |
| `npm run test:watch` | Re-run Vitest on file changes |
| `npm run build` | Production build; also runs the TypeScript check |
| `npm start` | Serve the production build |

`npm run lint`, `npm run typecheck`, `npm test` and `npm run build` must pass before pushing. CI
runs all four on every push and pull request.

## Project layout

| Path | Contents |
| --- | --- |
| `src/app/` | App Router layout and page |
| `src/components/` | Wizard steps, header and step indicator |
| `src/components/ui/` | shadcn/ui primitives |
| `src/lib/` | TF.js loader, data bridge, scoring, breed standards, Excel export |
| `src/types/` | Shared TypeScript interfaces |
| `public/models/` | TF.js model, weight shards and metadata (binary, not text) |
| `colab_train.py`, `train_local.py` | Model training scripts |
| `fix_tfjs_model.py` | Converts a Keras 3 export to the Keras 2 schema that tfjs 4.x can load |

## Rules

- **Keep inference client-side.** Do not add a server API for ML; the target field devices rely on
  local inference after the first load.
- **Images stay in the browser.** Do not upload, log or persist user photos.
- **Preserve the confidence guard.** `CONFIDENCE_THRESHOLD` (40%) and `isReliable` drive the
  warning banners; do not remove them to make a prediction look better.
- **Model changes are deliberate.** After exporting, run `python fix_tfjs_model.py`, copy the files
  into `public/models/`, and update the SHA-256 table in `README.md`.
- **No training data or secrets.** Do not commit datasets, `.env` files or generated checkpoints.
- **Keep the UI consistent.** Match the existing layout and wording; avoid restyling unrelated
  screens in the same change.
- **Cover logic changes with tests.** Add or update Vitest cases in `src/lib/*.test.ts` for scoring,
  breed-standard or export changes.
- **Commit in focused steps.** Use `feat:`, `fix:`, `docs:` or `chore:` prefixes.

## Working on the model

The training scripts are optional for app work:

```bash
pip install -r requirements-train.txt
python train_local.py --epochs 100
```

The export writes `training/output/tfjs_model/`. Copy those files into `public/models/`, then run:

```bash
python fix_tfjs_model.py
```

Verify the new files load in the app and update the checksums in the README.

## Pull requests

Use the pull-request template. Include the commands you ran, the browser/device you tested and
screenshots for visible changes. For model changes, state that `fix_tfjs_model.py` was run and the
checksums were updated.
