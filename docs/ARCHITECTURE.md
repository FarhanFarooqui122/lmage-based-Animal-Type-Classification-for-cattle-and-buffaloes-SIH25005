# Architecture

The app turns one photo and four measurements into a standardized ATC report. Everything runs in
the browser: there is no server-side ML, no database and no API key.

## Design constraints

- **Client-side inference.** Target field devices lack WebGL, so TensorFlow.js uses the CPU
  backend.
- **Offline after first load.** The model (~10 MB) is fetched once and cached by the browser.
- **Low-confidence honesty.** A prediction below 40% confidence is marked unreliable rather than
  silently scored.
- **Static deployment.** The app is a standard Next.js build served by Vercel; model files are
  ordinary static assets under `public/models/`.

## Runtime stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 App Router, React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS v4, shadcn/ui, `@base-ui/react` |
| ML | TensorFlow.js 4.22, MobileNetV2-derived `LayersModel` |
| Export | SheetJS (`xlsx`) |

## Component hierarchy

```text
layout.tsx
  └── page.tsx
       ├── SiteHeader
       └── WizardClient (next/dynamic, ssr: false)
            └── AtcWizard (owns the 4-step state)
                 ├── StepIndicator
                 ├── UploadStep      (step 0)
                 ├── ClassifyStep    (step 1)
                 ├── MeasureStep     (step 2)
                 └── ResultsStep     (step 3)
```

`AtcWizard` is the single state controller. The individual steps receive data and callbacks; they
do not fetch the model themselves.

## Data flow

```text
UploadStep
  → handleImageSelected()
  → atc-data.classifyImage()
      → tfjs-loader.ensureModelLoaded()   (cached promise)
      → tfjs-loader.classifyImage()       (top-3 predictions)
      → getBreedCategory()
      → isReliable = topConfidence >= 40
  → setState({ result, step: 1 })

ClassifyStep  → shows top-3 and a warning when !isReliable
MeasureStep   → four sliders seeded from the breed's ideal ranges
ResultsStep   → atc-scoring.calculateATCScore()
              → excel-export.generateATCExcel() / downloadExcel()
```

## Module responsibilities

| File | Responsibility |
| --- | --- |
| `src/lib/tfjs-loader.ts` | Load `model.json` + weight shards, run preprocessing and inference, return top-3 predictions. |
| `src/lib/atc-data.ts` | Bridge between UI and ML/scoring/export; defines `CONFIDENCE_THRESHOLD` and the trait slider definitions. |
| `src/lib/atc-scoring.ts` | Per-trait deviation scoring, weighted overall score and letter grade. |
| `src/lib/breed-standards.ts` | Ideal measurements and tolerances for 18 breeds (10 cattle, 8 buffalo). |
| `src/lib/excel-export.ts` | Build the `.xlsx` workbook and trigger the download. |
| `src/types/` | Shared interfaces for predictions, measurements and results. |

## Model loading

- Loading is **lazy**: nothing is fetched until the first classification.
- A module-level promise caches the model so later classifications reuse it.
- The loader sets the CPU backend explicitly and normalises pixels to `[-1, 1]`, matching
  `mobilenet_v2.preprocess_input`.
- `metadata.json` decides the output labels and is read alongside the model.
- The model is a TF.js **LayersModel**, not a GraphModel. Keras 3 exports must be converted by
  `fix_tfjs_model.py` before tfjs 4.x can load them.

## Scoring

Each of the four traits is scored against the breed's ideal value:

```text
maxDeviation = ideal × (tolerance / 100)
score        = max(0, 100 - deviation / maxDeviation × 100)
```

The overall score is a weighted sum:

| Trait | Weight |
| --- | --- |
| Body length | 0.30 |
| Height at withers | 0.25 |
| Chest width | 0.25 |
| Rump angle | 0.20 |

Grades: A+ ≥ 90, A ≥ 80, B+ ≥ 70, B ≥ 60, C ≥ 50, otherwise D. Trait status uses excellent ≥ 85,
good ≥ 70, average ≥ 50, poor below 50.

The classification confidence is carried into the result, so the report can show that a score is
based on an uncertain breed identification.

## Training and export

| Script | Purpose |
| --- | --- |
| `colab_train.py` | Cell-by-cell Colab notebook script: download, two-phase training, TF.js export. |
| `colab_run_all.py` | Single-cell version of the same pipeline. |
| `train_local.py` | Standalone local GPU training and export. |
| `fix_tfjs_model.py` | Rewrites a Keras 3 `model.json` into the Keras 2 schema tfjs 4.x expects. |

The app and the training code meet only at `public/models/`: `model.json`, the
`group1-shard*of3.bin` weights and `metadata.json`.

## Extension points

| Want to... | Change |
| --- | --- |
| Support a new breed | Add its standard to `breed-standards.ts` and retrain if the model should detect it. |
| Adjust scoring | Change the weights or tolerance handling in `atc-scoring.ts`. |
| Change sliders | Edit `TRAITS` in `atc-data.ts`. |
| Add a report field | `excel-export.ts` and the results UI. |
| Change preprocessing | `tfjs-loader.ts` **and** the training export; they must stay in sync. |

## Known limits

- Only 8 of the 18 standards are detectable by the current model.
- Per-breed recall is weakest for Surti and Bhadawari (small training classes).
- The CPU backend is slower than WebGL but works on the target devices.
- Asset paths are case-sensitive on Linux/Vercel even though Windows development is not.
