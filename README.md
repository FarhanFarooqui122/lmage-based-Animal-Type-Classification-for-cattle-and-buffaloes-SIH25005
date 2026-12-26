# Image-based Animal Type Classification for Cattle & Buffaloes

**SIH 2025 — Problem Statement ID: SIH25005**

[![Vercel](https://img.shields.io/badge/deploy%20on-Vercel-black)](https://vercel.com)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-FF6F00)](https://www.tensorflow.org/js)

## Problem

Manual ATC scoring by field workers under the Rashtriya Gokul Mission is:

- **Subjective and inconsistent** — manual scoring achieves only 65–70% accuracy, with results varying from worker to worker
- **Prone to human error** — fatigue and bias degrade data quality in breeding programs
- **Time-consuming** — the manual process consumes **40–60%** of field workers' time
- **Hard to standardize** — no unified digital record, difficult to integrate with the Bharat Pashudhan App (BPA)

## Features

- **AI breed identification** — Upload a photo of a cow or buffalo and a TensorFlow.js model identifies the breed from **8 Indian breeds** (Gir, Sahiwal, Kankrej, Ongole, Murrah, Surti, Jaffarabadi, Bhadawari) with confidence scores and top-3 predictions.
- **Fully client-side ML** — All inference runs in the browser via TensorFlow.js on the CPU backend. No server-side ML compute or API costs; the model files are cached by the browser after the first load.
- **4-step guided wizard** — Upload → Classify → Measure → Score with a visual progress indicator.
- **Low-confidence guard** — Predictions below a 40% confidence threshold are flagged as unreliable, with warning banners shown in the classify and measure steps.
- **Body measurement sliders** — Adjust body length, height at withers, chest width, and rump angle with breed-specific ideal markers and ±10% scoring tolerance, in bilingual (English/Hindi) labels.
- **Standardized ATC scoring** — A weighted 0–100 score with per-trait breakdown and A+/A/B+/B/C/D grades based on proximity to breed-specific RGM standards.
- **Excel export** — Generate a formatted `.xlsx` ATC report (SheetJS) ready for BPA (Bharat Pashudhan App) integration.
- **18 breed standards** - Scoring references the ideal body measurements for 10 cattle + 8 buffalo breeds defined per Rashtriya Gokul Mission guidelines.
- **RGM branding** — Header/footer with Rashtriya Gokul Mission identity.

## How it works

The app is a 4-step wizard that turns a single photo into a standardized ATC report:

```
Upload Image → AI Classify Breed → Enter Measurements → ATC Score + Export
```

1. **Upload** — Drag-drop or pick a single JPG, PNG or WEBP image (any `image/*` MIME is accepted); mobile browsers get a camera-capture hint and invalid files show an alert. The image is previewed locally, and a one-click sample at `public/images/sample-gir-cow.png` is available.
2. **Classify** — The image is resized to 224×224, normalized to [-1, 1], and passed through the MobileNetV2-derived TF.js model. The top-3 breed predictions with confidence percentages are shown, plus a warning banner if confidence falls below the 40% reliability threshold.
3. **Measure** — Guided sliders let the field worker record body length, height at withers, chest width, and rump angle. Slider bounds are the global ranges in `TRAITS`; the ideal marker and reset value come from the selected breed's standard.
4. **Score** — The ATC scoring engine computes a weighted composite score (0–100) with a per-trait breakdown and letter grade, then exports a `.xlsx` report.

### Architecture and data flow

`page.tsx` renders `SiteHeader`, `WizardClient` and `SiteFooter`. `WizardClient` loads the wizard with
`next/dynamic` and `ssr: false`, so TensorFlow.js is only pulled into the browser. `AtcWizard` owns the
four-step state and passes it to the step components.

```
UploadStep
  → AtcWizard.handleImageSelected()
    → atc-data.classifyImage()
      → ensureModelLoaded() → tfjs-loader.loadModel()   # lazy, cached
      → tfjs-loader.classifyImage()                     # preprocess + predict
      → isReliable = topConfidence >= 40
  → ClassifyStep
  → MeasureStep → computeAtcScore() → atc-scoring.calculateATCScore()
  → ResultsStep → exportToExcel() → generateATCExcel() + downloadExcel()
```

The UI never calls TensorFlow.js or SheetJS directly: `src/lib/atc-data.ts` is the integration bridge
between the components and the model, scoring and export modules.

### Wizard state and reset

`AtcWizard` keeps the image URL, classification, selected breed, measurements and result in React state.
Starting over increments a request counter, so an in-flight classification cannot write into the reset
wizard; it also revokes the `blob:` preview URL and clears the result and measurements. Changing the breed
re-applies that breed's ideal measurements, while **Reset to breed standard** restores the ideals without
changing the selected breed.

### Upload and classification feedback

- **Upload:** the drop zone takes the first dropped file and only checks that `file.type` starts with
  `image/`; a rejected file shows the exact `role="alert"` message "Please choose a JPG, PNG, or WEBP image."
  The hidden file input has `accept="image/*"`, `capture="environment"`, `className="sr-only"` and
  `aria-hidden`; its value is cleared after each pick so choosing the same file again still triggers
  `onChange`. Dragging over the zone adds the accent background and lifts it 1px. The sample button passes
  `/images/sample-gir-cow.png` directly instead of creating a `blob:` URL.
- **Classify loading:** while the promise is pending, the step shows the preview plus a skeleton card with
  `aria-busy="true"`, `aria-live="polite"` and the screen-reader text "Classifying image, please wait";
  **Proceed to measurements** is disabled while `loading` is true or `result` is null. **Start over** stays
  enabled during loading.
- **Confidence visuals:** the ring clamps non-finite values to 0 and uses success ≥ 80, warning ≥ 60 and
  destructive below 60; the top-3 bars use the same colour bands. These display bands are separate from the
  40% reliability threshold. The ring is `role="img"` with `aria-label="Confidence N percent"`, and each
  prediction bar is a `role="progressbar"` with `aria-valuenow`/`min`/`max`.
- **Banners:** an `isFallback` result shows the `role="status"` "Demo prediction — model unavailable" notice
  and hides the low-confidence alert; a non-fallback result below 40% shows the `role="alert"` "Low
  confidence — verify manually" notice. While loading, the heading reads "Reading the photo…" and the helper
  text says the on-device classifier usually takes a few seconds.
- **Top-three rows:** each row prints the breed's category next to its name using `getBreedCategory()`, with
  confidence text and bar colouring from the display bands above.

### Measurement and results controls

- **Breed selector:** `MeasureStep` lists all 18 keys from `BREED_STANDARDS` in a native `<select>`, grouped
  into **Cattle** (10) and **Buffalo** (8) `<optgroup>`s. Choosing a breed calls `onBreedChange()`, which
  updates the selected breed and resets all four measurements to that breed's ideals. The control is
  labelled "Breed standard" and hints "Override the AI prediction if the breed was misidentified".
- **Sliders and protocol:** each range input (`step=1`) uses the global `TRAITS` min/max and shows its
  current value and unit, the Hindi label and an `Ideal <value><unit>` marker derived from the selected
  breed (or the global `TRAITS` ideal if no standard exists). The min/ideal/max row is linked with
  `aria-describedby`. A **Field protocol** note asks for the animal to stand squarely on level ground, a tape
  for lengths and a protractor/inclinometer for rump angle, with a Hindi sentence. The preview image is
  hidden below the `lg` breakpoint. **Back** returns to classification without clearing state; **Reset to
  breed standard** restores the current breed's ideals; **Calculate ATC score** requires a classification
  and selected breed, stores the result and scrolls to the top.
- **Results:** shows the overall score as `/100`, `grade — gradeLabel`, `breed · category`, and four trait
  cards with measured/ideal values, score, progress bar and status badge. Badge and bar colours map
  Excellent → success, Good → chart-3 blue, Average → warning and Poor → destructive. Classification
  confidence is not displayed on this screen; it is only passed to the Excel export.
- **Export and restart:** the export button reads "Export to Excel (BPA format)" and switches to
  "Preparing report…" while `exporting`; failures show an inline `role="alert"` paragraph. **New
  classification** invokes the same full restart path as **Start over** (revokes the blob preview, clears
  state and returns to Upload).

## ML model details

- **Architecture:** MobileNetV2-derived (Keras Sequential → TF.js **LayersModel**), 224×224 RGB input, 8 output classes.
- **Preprocessing:** Resize to 224×224 → `toFloat()` → divide by 127.5 → subtract 1.0 (matches `mobilenet_v2.preprocess_input`, normalizes pixels to [-1, 1]).
- **Training:** Two-phase transfer learning — Phase 1 freezes the base (≈83% val accuracy), Phase 2 fine-tunes the top third (89.4% val accuracy, trained 2026-08-18).
- **Datasets:** ~7,400 images across 3 Kaggle datasets (CC0 / Apache 2.0), auto-downloaded via the Kaggle API.
- **Class labels:** `["Gir","Sahiwal","Kankrej","Ongole","Murrah","Surti","Jaffarabadi","Bhadawari"]`
- **Category mapping:** Cattle = Gir, Sahiwal, Kankrej, Ongole; Buffalo = Murrah, Surti, Jaffarabadi, Bhadawari.
- **Runtime:** CPU backend only (target field devices lack WebGL). Model is loaded lazily on first classification and cached for subsequent runs.
- **Reliability:** Predictions below 40% confidence are flagged `isReliable=false` and show warnings in the classify and measure steps. The predicted breed stays selected as the starting point and can be overridden in the Measure step.
- **Known limitations:** Per-breed recall is weakest on Surti (63%) and Bhadawari (52%) — small training classes.
- **Accuracy caveat:** The ≈83% and 89.4% figures are validation accuracies reported by the training runs, not results from an independent benchmark; the repository does not include a separate evaluation dataset or per-class confusion matrix.

**Model files** (`public/models/`): `model.json` (Keras 2 schema), `group1-shard1of3.bin` / `shard2of3` / `shard3of3` (weights), `metadata.json` (labels).

Git tracks these files as binary: `.gitattributes` marks `public/models/*` and `*.bin` as `binary`, preventing line-ending conversion from corrupting the weights.

| File | Size |
| --- | --- |
| `model.json` | 102 KB |
| `group1-shard1of3.bin` | 4.0 MB |
| `group1-shard2of3.bin` | 4.0 MB |
| `group1-shard3of3.bin` | 1.9 MB |
| `metadata.json` | 388 B |
| **Total** | **≈ 10 MB** (downloaded once, then cached by the browser) |

Since these are binary weights, the SHA-256 of a known-good export is worth keeping. Re-check after any
re-export (PowerShell `Get-FileHash <file> -Algorithm SHA256`, or `sha256sum <file>`):

| File | SHA-256 |
| --- | --- |
| `model.json` | `35C384B90B51F73784E9D839A492A1DBE74E10DE49B957B90E4D586471D50A6F` |
| `group1-shard1of3.bin` | `D1548347CCEC0C85AA4ECC28DAECBA2B4CC917A662415CB8A30927F3C0FE1B24` |
| `group1-shard2of3.bin` | `A703EC40742489F64B6EDC4BA23F1DA221CD3C35C135D00C452F3413166034E6` |
| `group1-shard3of3.bin` | `F2F6F9CE6A4F5F81DFC0899B28C0BC5C78290BF495843B5FAD73FC1FC92B6046` |
| `metadata.json` | `93841F1DB267789E5D76CE47975EBB1C1C1C244FB9039F88786B7E9270164B84` |

### Model loading and validation

- `loadModel()` runs lazily on the first classification, switches TF.js to the CPU backend, fetches
  `metadata.json` first and then loads `model.json` as a LayersModel (falling back to GraphModel). It
  resolves `true` on success or `false` on failure, and concurrent calls share the in-flight promise.
- `atc-data.ts` caches that promise for the page lifetime and only clears it if it rejects; because
  `loadModel()` normally resolves `false` instead, a failed load is not retried by the UI until the page is
  reloaded.
- A non-OK `metadata.json` response or invalid JSON aborts the whole load before the weights are requested:
  the catch block resets the labels, sets `model = null`, resolves `false` and classification falls back to
  the loader's demo predictions. Missing or empty `labels` in a readable metadata file does not stop the
  model loading, but inference then sees `breedLabels.length === 0` and returns demo predictions.
- If the model returns a different number of scores than labels, `classifyImage()` also returns the demo
  predictions instead of mislabelling outputs (the same path used when `model.predict()` throws).

### Inference and demo predictions

- `tfjs-loader.classifyImage()` reads pixels with `tf.browser.fromPixels()`, resizes bilinearly to
  224×224, adds the batch dimension and normalizes inside `tf.tidy()`; the input and output tensors are
  disposed in `finally`.
- Raw outputs become integer percentages (`round(value × 100)`), with non-finite values treated as 0,
  then are clamped to 0–100, sorted descending and limited to five candidates; `atc-data.ts` keeps the
  top three for the result and display.
- `getMockPredictions()` returns Gir 88, Sahiwal 5, Kankrej 3, Murrah 2 and Ongole 2 when no model is loaded,
  labels are empty, the output count differs from the label count, `model.predict()` throws, or the
  prediction list is empty. These values are returned as ordinary predictions: `atc-data.ts` applies the
  normal 40% check, so a failed load shows Gir 88% with `isReliable: true`, `isFallback: false`, no warning
  banner and `topPredictions` Gir 88 / Sahiwal 5 / Kankrej 3.

### `metadata.json`

The app fetches `public/models/metadata.json` before the weights (`src/lib/tfjs-loader.ts`), so this file
decides what each output neuron means:

| Field | Value |
| --- | --- |
| `labels` | `Gir, Sahiwal, Kankrej, Ongole, Murrah, Surti, Jaffarabadi, Bhadawari` — position *i* names output neuron *i* |
| `imageSize` | 224 |
| `modelName` | `atc-breed-model` |
| `tfjsVersion` | 1.7.4 |
| `tmVersion` | 2.4.14 — the Teachable Machine export format |
| `packageVersion` | `0.8.4-alpha2` (`@teachablemachine/image`) |
| `timeStamp` | `2026-08-18T16:56:26.000Z` — when this export was produced |

If the fetch fails, the page falls back to the demo prediction path as described above; `tfjs-loader.ts`
restores these eight labels as its hard-coded fallback constant. When you retrain, keep the `labels` array
in the exact order of the model's output layer — predictions are mapped by index, not by name.

### Training data

Pulled automatically with the Kaggle API (`kaggle datasets download …`) — only the breed folders
that are needed are kept, not the full archives:

| Kaggle dataset | Contents | License |
| --- | --- | --- |
| `atharvadarpude/indian-cattle-image-dataset` | 50 Indian cattle breeds | CC0 |
| `atharvadarpude/indian-buffalo-dataset` | 17 Indian buffalo breeds | CC0 |
| `birendranathnandi/indian-cattle-and-buffalo-breeds-dataset` | Extra cattle & buffalo images | Apache 2.0 |

Only the 8 detectable breeds are extracted from these and split into train/val folders.

### Training scripts

| Script | Purpose |
|---|---|
| `colab_train.py` | Google Colab notebook: 13 numbered cells plus the Cell 8b recovery cell — install → download → train → export TF.js |
| `colab_run_all.py` | Single-cell all-in-one Colab runner (7 steps) |
| `train_local.py` | Standalone local GPU training (e.g. RTX 2000 Ada 24 GB), `--skip-download`/`--skip-phase1` resume flags |
| `fix_tfjs_model.py` | Converts Keras 3-format model.json to the Keras 2 schema tfjs 4.x can load (run after every export) |

### Colab training pipeline

`colab_train.py` is organized as numbered cells; the key defaults and stages are:

- **Data:** download the three Kaggle datasets, keep only the 8 target breed folders, and split each breed
  80/20 with seed 42.
- **Inputs:** 224×224 RGB, batch size 32, 100 epochs, `categorical_crossentropy`.
- **Augmentation:** rotation 30°, width/height shift 0.2, shear 0.15, zoom 0.2, horizontal flip,
  brightness 0.8–1.2 and nearest fill; validation uses only MobileNetV2 preprocessing.
- **Model:** frozen MobileNetV2 base → GlobalAveragePooling2D → Dropout 0.3 → Dense 256 ReLU →
  Dropout 0.2 → softmax over 8 classes.
- **Phase 1:** Adam at `1e-3`, early stopping (patience 10), `ReduceLROnPlateau` (factor 0.5, patience 5,
  min LR `1e-7`) and best `val_accuracy` checkpoint `best_model_frozen.h5`.
- **Phase 2:** unfreeze the top third of the base, Adam at `1e-5`, early stopping (patience 8),
  `ReduceLROnPlateau` (patience 4, min LR `1e-8`) and `best_model_finetuned.h5`.
- **Evaluate/export:** confusion matrix and classification report on the validation split; the best
  fine-tuned weights are saved as `model_final.h5`, converted with `tensorflowjs_converter`, given a
  `metadata.json`, and zipped for download.

If Phase 1 stops while the Colab runtime is still alive, **Cell 8b** reloads
`/content/best_model_frozen.h5` so you can continue with Cell 9. A full runtime disconnect wipes
`/content`, so checkpoints cannot be recovered and the run must restart from the data cells.

### Single-cell Colab runner

`colab_run_all.py` packs the pipeline into seven steps inside one pasted cell: (1) upload `kaggle.json`
through `files.upload()` and download the datasets, (2) extract the eight breed folders, (3) split 80/20
with seed 42, (4) build `ImageDataGenerator` generators and the MobileNetV2 model, (5) train Phase 1 then
Phase 2, (6) evaluate, and (7) convert to TF.js, write `metadata.json` and download the zip. Checkpoints are
written to `/content/best_model_frozen.h5` and `/content/best_model_finetuned.h5`; Phase 2 reloads the frozen
checkpoint inline, so there is no separate Cell 8b recovery step. A full Colab runtime disconnect still
wipes `/content` and loses both checkpoints.

Two metadata timestamps differ between the scripts: `colab_train.py` hard-codes
`"timeStamp": "2026-07-23T00:00:00.000Z"`, while `colab_run_all.py` writes the current runtime time with a
trailing `Z`. The deployed `public/models/metadata.json` carries its actual export time,
`2026-08-18T16:56:26.000Z`; update or regenerate the template timestamp when producing a new export.

## ATC scoring formula

The overall ATC score is a **weighted composite** of four body traits:

| Trait | Weight |
|---|---|
| Body Length | 30% |
| Height at Withers | 25% |
| Chest Width | 25% |
| Rump Angle | 20% |

Each trait is scored 0–100 from its deviation against the breed's ideal value within a tolerance window:

```
maxDeviation = ideal × (tolerance / 100)          // tolerance = 10% per RGM standards
deviation    = |measured − ideal|
traitScore   = max(0, 100 − (deviation / maxDeviation) × 100)   // clamped to [0, 100]

overallScore = Σ (traitScoreᵢ × weightᵢ)          // rounded to nearest integer
```

`computeTraitScore()` rounds each clamped `traitScore` to the nearest integer before the weighted sum, so
the overall score uses those rounded values (for example, 84.6 becomes 85 and is classified **Excellent**)
and is then rounded again. Trait status thresholds: **Excellent** ≥ 85, **Good** ≥ 70, **Average** ≥ 50,
else **Poor**.

Overall letter grade (`getGradeParts`, used by `computeAtcScore`):

| Score | Grade | Label |
| --- | --- | --- |
| ≥ 90 | A+ | Excellent |
| ≥ 80 | A | Very Good |
| ≥ 70 | B+ | Good |
| ≥ 60 | B | Fair |
| ≥ 50 | C | Average |
| < 50 | D | Poor |

### Scoring edge cases

- `computeTraitScore()` uses `maxDeviation = |ideal| × (tolerance / 100)`. If measured, ideal or tolerance
  is non-finite, or `maxDeviation` is non-finite/non-positive, it returns score `0` with status `poor`;
  non-finite measured or ideal values are reported as `0`.
- `calculateATCScore()` and `getMeasurementRanges()` both return `null` for an unknown breed.
- If `calculateATCScore()` returns `null` (in practice, an unknown breed), `computeAtcScore()` in
  `atc-data.ts` falls back to the global `TRAITS` defaults: ideals 150/132/55/25 and raw deviation windows
  of 40/30/25/18 (body length, height, chest width, rump angle). It computes
  `max(0, round(100 × (1 − deviation / tolerance)))` for each trait and averages the four scores unweighted
  instead of using the 30/25/25/20 weights. Every known breed has a standard, so `calculateATCScore()` never
  returns `null` for it and this fallback is not used.
- `calculateATCScore()` copies the supplied classification confidence into `ATCScoreResult`, but
  confidence does not change the score.

### Confidence vs grade

Breed confidence and the ATC grade are separate numbers:

- A prediction is reliable only when its top confidence is **≥ 40** (`CONFIDENCE_THRESHOLD` in
  `src/lib/atc-data.ts`). Below that, the classify and measure steps both show an "unknown breed" warning;
  the breed is still applied as a starting point and can be overridden in the Measure step.
- Image decoding and classification are bounded by a **20-second timeout** (`CLASSIFICATION_TIMEOUT_MS`),
  which starts only after `ensureModelLoaded()` resolves. A timeout or image load error returns
  `fallbackPrediction()` from `atc-data.ts` — Gir 88% / Sahiwal 6% / Kankrej 3% with `isReliable: false` and
  `isFallback: true` — so the classify step shows the "Demo prediction — model unavailable" banner and the
  measure step repeats the warning. Errors escaping `tfClassify()` also land there.
- Model-load failures and `model.predict()` errors caught inside `tfjs-loader.ts` use its five-item mock list
  instead and do not set `isFallback`; those values pass the normal reliability check as noted under
  [Inference and demo predictions](#inference-and-demo-predictions).

Ideal measurements are defined per breed in `src/lib/breed-standards.ts` (10 cattle + 8 buffalo breeds, 18 in total).

### Slider ranges

`MeasureStep` uses the global bounds from `TRAITS` in `src/lib/atc-data.ts` — body length 100–190 cm,
height at withers 100–160 cm, chest width 30–80 cm, and rump angle 10–45°. The ideal marker and the
**Reset to breed standard** value come from the selected breed. `getMeasurementRanges()` in
`src/lib/atc-scoring.ts` derives ideal ± tolerance ranges for body length, height at withers and chest
width, but uses a fixed 15–40° range for rump angle; the current UI does not call the helper.

## Excel report contents

`exportToExcel()` writes a single **ATC Report** sheet:

| Block | Fields |
| --- | --- |
| Header | Title, Generated (local `en-IN` timestamp), Animal ID (or `N/A`), Breed, Category, Classification Confidence |
| Traits | Body Length (cm), Height at Withers (cm), Chest Width (cm), Rump Angle (deg) — each with its measured value, ideal value, 0–100 score and status |
| Footer | Overall ATC Score, Grade |

The file is named `ATC_Report_<Breed>_<timestamp>.xlsx` (spaces in the breed become underscores; the
timestamp is `Date.now()`), and the download is triggered with a temporary object URL that is revoked after
one second. `exportToExcel()` is synchronous: `ResultsStep` uses an `exporting` flag to disable the button
and switch its label to "Preparing report…", resets it in `finally`, and catches failures into a
`role="alert"` message (`"The Excel report could not be generated. Please try again."`). Because the
synchronous call completes before a typical repaint, the preparing label is rarely visible. Since
`exportToExcel()` calls `generateATCExcel()` without an `animalId`, files produced from the UI always show
`Animal ID: N/A`; direct callers can pass an ID. The UI also formats Grade as `"<code> - <label>"` (for
example `A+ - Excellent`), while calling `generateATCExcel()` directly with `calculateATCScore()`'s result
writes its grade string unchanged (`A+ (Excellent)`).

### Workbook layout and values

- Cell A1 is `Bharat Pashudhan App - ATC Report`, followed by `Generated` (localized with
  `toLocaleString('en-IN')`), a blank row, then Animal ID (`N/A` if omitted), Breed, Category and
  Classification Confidence (clamped to 0–100, non-finite values treated as 0, and written as `<n>%`).
- Trait rows are matched to the result by trait name; a missing trait falls back to the measured value as
  its ideal, score `0` and status `poor`. Column widths are 25, 18, 15, 18 and 15 characters.
- `generateATCExcel()` returns a `Blob`; `downloadExcel()` defaults to `atc-report-<timestamp>.xlsx`
  when no filename is passed and clicks a temporary anchor appended to the document.

## Privacy and data handling

- Photos are read locally with `URL.createObjectURL()` and passed to TensorFlow.js as pixel data; they are
  **never uploaded** to a server. No photo data is sent anywhere — the only inference-related network
  requests are the static model files under `public/models/`.
- The Excel report is generated in the browser with SheetJS and downloaded as a local `.xlsx` file.
- The app does not persist photos, measurements or scores: refreshing the page clears them, and
  **Start over** revokes the preview URL and resets the wizard state.

## Getting started + deployment

### Prerequisites

- Node.js 20.9+ and npm (Next.js 16.2 declares `node >=20.9.0`; `.nvmrc` pins Node 22 LTS, so contributors can run `nvm use`)
- Python 3.10+ (only for model training, not required to run the app)

### Run locally

```bash
# Clone the repo
git clone https://github.com/FarhanFarooqui122/lmage-based-Animal-Type-Classification-for-cattle-and-buffaloes-SIH25005.git
cd lmage-based-Animal-Type-Classification-for-cattle-and-buffaloes-SIH25005

# Use the pinned Node version (optional if you already have Node 22)
nvm use

# Install dependencies from the lockfile
npm ci

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build (fails on TypeScript errors) |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript check (`tsc --noEmit`) |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Re-run Vitest on file changes |

### Tests

`npm test` runs the Vitest suite once (`npm run test:watch` re-runs on changes). `vitest.config.mts`
uses the `node` environment, maps `@` to `src/`, and includes `src/**/*.test.ts`:

| Suite | Cases | What is covered |
| --- | --- | --- |
| `src/lib/atc-scoring.test.ts` | 28 | Trait scoring and status bands, tolerance and invalid-input handling, 30/25/25/20 weights, grade bands, and slider measurement ranges |
| `src/lib/breed-standards.test.ts` | 6 | The 18-breed catalogue (10 cattle / 8 buffalo), every model label, positive ideals/tolerances, and lookup helpers |
| `src/lib/excel-export.test.ts` | 6 | Workbook shape, header/footer values, missing-trait handling, confidence clamping and trait matching by name |
| `src/lib/utils.test.ts` | 3 | `cn()` class merging, falsy-value removal and Tailwind conflict resolution |

The suite is unit-only and runs in Node: it covers pure library logic in `src/lib/` and does not include
React component tests or end-to-end browser tests.

`npm run lint`, `npm run typecheck`, `npm test` and `npm run build` must pass before pushing.

### Continuous integration

`.github/workflows/ci.yml` runs on pushes to `master` and on pull requests. On `ubuntu-latest` it checks
out the repo, installs Node from `.nvmrc` with npm caching, runs `npm ci`, then `npm run lint`,
`npm run typecheck`, `npm test` and `npm run build` (with `NEXT_TELEMETRY_DISABLED=1`). The workflow has
read-only `contents` permission.

### GitHub templates and dependency updates

- `.github/dependabot.yml` checks npm and GitHub Actions weekly (up to 5 open PRs each) and labels the
  updates.
- `.github/pull_request_template.md` asks for a summary, change type, verification commands, model-file
  status and a focused-change checklist.
- `.github/ISSUE_TEMPLATE/bug_report.md` collects reproduction steps, breed/confidence/score details,
  environment, console/network errors and a reminder not to attach personal images.

### Deploy to Vercel

```bash
npm run build
npx vercel deploy --prod
```

`npx vercel deploy` without `--prod` creates a preview deployment; `--prod` publishes to production.
The CLI builds the project remotely, so the local build is a pre-flight check rather than a required
upload artifact. The Git integration below handles production and preview deployments automatically.

All ML inference happens client-side (TensorFlow.js CPU backend), so no server-side ML compute or environment variables are needed. The app builds as a standard Next.js app (`output: "standalone"` in `next.config.ts`).

For a Vercel dashboard deployment, import the repo with the Next.js preset, set install `npm ci`, build
`npm run build`, and Node 22 (matching `.nvmrc`) if it is not detected automatically. Pushes to `master`
deploy production and pull requests get preview deployments. File paths are case-sensitive on
Vercel/Linux, so confirm the exact model filenames before deploying. `public/models/` is served as static
assets: after replacing a model at the same paths, hard-reload and check the Network panel for the new
sizes/checksums because browsers and the CDN may keep the old files. Vercel keeps previous deployments, so
Instant Rollback can return to a known-good build.

### (Optional) Retrain the model

1. Open `colab_train.py` and paste each cell into a Google Colab notebook (or paste the whole `colab_run_all.py` block).
2. Upload your Kaggle API key when prompted.
3. Run all cells — trains on 3 Kaggle datasets (~7,400 images, 8 breeds).
4. Final cells convert Keras `.h5` → TF.js LayersModel + `metadata.json`.
5. Run `python fix_tfjs_model.py` on the exported `model.json` (required for tfjs 4.x compatibility).
6. Copy the output into `public/models/`.

### What `fix_tfjs_model.py` changes

tensorflowjs_converter 4.x + Keras 3 emit a schema tfjs 4.22 cannot parse, so the script rewrites
`model.json` to the Keras 2 shape (idempotent, safe to re-run):

1. `InputLayer`: `batch_shape` → `batch_input_shape`
2. layer `dtype`: `DTypePolicy` object → plain `"float32"`
3. strips Keras 3 extras (`module`, `registered_name`)
4. `inbound_nodes`: `{args: …, kwargs: …}` → flat Keras 2 node arrays (flattens nesting for `Add`)
5. `model_config.class_name`: `Functional` → `Model`, wrapping flat `input_layers` / `output_layers`
   tuples into lists
6. `weightsManifest`: renames DepthwiseConv2D `kernel` → `depthwise_kernel`

For local GPU training instead: `pip install -r requirements-train.txt` then `python train_local.py --epochs 100`.

Local training keeps everything under `training/`:

| Path | Contents |
| --- | --- |
| `training/downloads/` | Raw Kaggle zips |
| `training/raw/` | Extracted breed folders |
| `training/data/train`, `training/data/val` | The split the model actually trains on (`--split`, default 0.8) |
| `training/output/` | Checkpoints and the exported TF.js model |

Flags: `--epochs` (default 100), `--batch-size` (64), `--split` (0.8), `--seed` (42), plus
`--skip-download` and `--skip-phase1` to resume an interrupted run. Copy `training/output/tfjs_model/*`
into `public/models/` when it finishes.

Local training uses the `tf.data` pipeline (`image_dataset_from_directory`) rather than
`ImageDataGenerator`: pixels are normalized to `[-1, 1]` with `(pixels / 127.5) - 1`, and training batches
get RandomFlip, RandomRotation(0.3), RandomZoom(0.2), RandomBrightness(0.15) and RandomContrast(0.1)
augmentation. It uses sparse categorical cross-entropy, Adam `1e-3` for Phase 1 and `1e-5` for Phase 2,
and fine-tunes from layer `len(base.layers) * 2 // 3` onward. `requirements-train.txt` lists tensorflow,
tensorflowjs, kaggle, scikit-learn, matplotlib, seaborn, numpy and h5py.

- **Startup checks:** `train_local.py` exits if the `kaggle` CLI is missing or `~/.kaggle/kaggle.json`
  does not exist, and passes `KAGGLE_CONFIG_DIR` pointing at `~/.kaggle`. Existing zips in
  `training/downloads/` are reused rather than re-downloaded.
- **Breed naming and extraction:** the buffalo list uses the dataset spelling `Bhadwari` and maps it to
  `Bhadawari` while extracting images; accepted file extensions are `.jpg`, `.jpeg` and `.png`. Duplicate
  filenames get an 8-character MD5 suffix.
- **Data split:** `--split` (default `0.8`) copies images from `training/raw/` into
  `training/data/train` and `training/data/val`. A non-empty existing `training/data/train` skips
  downloading, extracting and splitting entirely.
- **Checkpoints and evaluation:** Phase 1 writes `training/output/best_model_frozen.h5` when
  `val_accuracy` improves; before Phase 2 the script loads that checkpoint if it exists (also when
  `--skip-phase1` is passed). Phase 2 must produce `best_model_finetuned.h5` or the script exits. Evaluation
  prints validation loss/accuracy and, when `scikit-learn` imports successfully, a classification report;
  unlike the Colab pipeline it does not plot a confusion matrix.
- **Export:** `export_tfjs()` saves `training/output/model_final.h5` and writes
  `training/output/tfjs_model/` with `model.json`, weight shards and a `metadata.json` containing
  `tfjsVersion`, `timeStamp` (UTC ISO), `userMetadata`, `modelName`, `labels` and `imageSize`.

## Screenshots

| Step | Preview |
|---|---|
| Upload | ![Upload](/public/images/screenshot-upload.png) |
| Results | ![Results](/public/images/screenshot-results.png) |

A sample Gir cow photo is available at `public/images/sample-gir-cow.png` for quick testing of the upload step.

## Accessibility

- The upload drop zone is keyboard-operable (`role="button"`, `tabIndex=0`; Enter/Space opens the picker)
  and has an explicit `aria-label`.
- The step indicator is a `<nav aria-label="Progress">` with `aria-current="step"` and screen-reader labels.
- Async states use `aria-busy`/`aria-live`; low-confidence and export errors use `role="alert"`, and the
  fallback notice uses `role="status"`.
- Trait scores and prediction bars expose `role="progressbar"` with `aria-valuenow`/`min`/`max` and labels.
- Measurement sliders are labelled and linked to their range hints with `aria-describedby`; focus-visible
  styles are defined in `globals.css`. Every preview image has descriptive `alt` text.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Model never loads, hangs or throws on first classification | A freshly exported `model.json` is in **Keras 3 schema**, which tfjs 4.x cannot load — run `python fix_tfjs_model.py` on it (idempotent) and redeploy |
| First classification feels slow | The ≈10 MB model is fetched lazily on first use and cached afterwards; later runs are fast |
| Predictions show "unknown breed" warnings | Top confidence is below the 40 % threshold (`CONFIDENCE_THRESHOLD` in `src/lib/atc-data.ts`), so the result is flagged unreliable and scoring shows a caution note |
| Demo-looking values (Gir 88%, Sahiwal 5%, Kankrej 3%) appear with **no** warning banner | The loader returned its mock list because the model or metadata failed to load, or `predict()` threw. Check the console/Network tab for `/models/metadata.json`, `/models/model.json` and the shards, and run `python fix_tfjs_model.py` on the export. |
| Reopening the app with no network | Inference is client-side only (TF.js CPU backend) and the model files are cached by the browser after the first load, but full offline-first app caching is still on the Roadmap |

## Roadmap

- [x] Capture and add screenshots of the wizard (see [Screenshots](#screenshots))
- [ ] Integrate the generated ATC report directly into the **Bharat Pashudhan App (BPA)** API
- [ ] Add the remaining 10 detectable breeds (Tharparkar, Red Sindhi, Hariana, Rathi, Khillari, Deoni, Banni, Mehsana, Nagpuri, Pandharpuri) — breed standards already defined
- [ ] Improve per-breed recall on small classes (Surti, Bhadawari) with data augmentation & class weighting
- [ ] Add full Hindi UI localization beyond measurement labels
- [ ] Offline-first mode (service worker caching of model weights for field use)
- [ ] Mobile camera capture with on-device image cropping/auto-centering
- [ ] Photogrammetry-assisted measurement entry to reduce manual slider input

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| ML Runtime | TensorFlow.js (client-side inference) |
| Model Training | MobileNetV2 (Keras) → TF.js LayersModel |
| UI | TailwindCSS + shadcn/ui |
| Excel Export | SheetJS (xlsx) |
| Deployment | Vercel (Next.js standalone build) |

### Package versions

From `package.json` (`private: true`, version `0.1.0`; `package-lock.json` is committed):

| Group | Packages |
| --- | --- |
| Runtime | `next` 16.2.10, `react` / `react-dom` 19.2.4, `@tensorflow/tfjs` ^4.22.0, `xlsx` ^0.18.5, `@base-ui/react` ^1.6.0, `class-variance-authority` ^0.7.1, `clsx` ^2.1.1, `lucide-react` ^1.25.0, `tailwind-merge` ^3.6.0, `tw-animate-css` ^1.4.0 |
| Dev | `typescript` ^5, `eslint` ^9, `eslint-config-next` 16.2.10, `tailwindcss` ^4, `@tailwindcss/postcss` ^4, `vitest` ^4.1.12, `shadcn` ^4.13.1, `@types/node` ^20, `@types/react` ^19, `@types/react-dom` ^19 |

## Design system

The UI uses a light, neo-brutalist theme defined in `src/app/globals.css`:

- **Typography:** Inter for body text, Archivo Black for display/headlines, and Noto Sans Devanagari for
  Hindi labels (`src/app/layout.tsx`).
- **Palette:** warm off-white background (`oklch(0.961 0.014 92)`), near-black foreground
  (`oklch(0.19 0.012 95)`) and a lime accent (`oklch(0.9 0.19 112)`). Success, warning and destructive
  tokens are also defined.
- **Shape:** 2 px borders, hard offset shadows (3–6 px), a 0.125 rem base radius, and a 22 px dot-grid
  background.
- **Theme:** the app is light-only in practice (`colorScheme: 'light'`, theme color `#14140f`); dark tokens
  exist in CSS but there is no theme toggle.

### App shell, fonts and metadata

- `src/app/layout.tsx` loads three Google fonts through `next/font/google`: Inter (`subsets: ['latin',
  'latin-ext']`, variable `--font-inter`), Archivo Black (`latin`, weight `400`, variable `--font-archivo`,
  `display: 'swap'`) and Noto Sans Devanagari (`devanagari`, weights `400` and `600`, variable
  `--font-devanagari`). It sets `<html lang="en">` with `bg-background` and the three font-variable classes
  on `<html>`, and `antialiased` on `<body>`.
- Metadata title is `ATC — Animal Type Classification | Rashtriya Gokul Mission`. The description covers the
  upload → identify → measure → score workflow and names the Ministry of Fisheries, Animal Husbandry &
  Dairying, Government of India; `generator` is `v0.app`.
- Icons are `/icon-light-32x32.png` for light color schemes, `/icon-dark-32x32.png` for dark color schemes,
  the vector `/icon.svg`, and `/apple-icon.png` for Apple touch icons. The `src/app/` directory also contains
  `favicon.ico` as an App Router file convention.
- Viewport settings are `colorScheme: 'light'` and `themeColor: '#14140f'`.
- `WizardClient` shows a centered spinner with the text "Loading ATC Wizard…" while the dynamically imported
  wizard chunk loads.

### Public assets

- App icons live at the root of `public/`: `icon-light-32x32.png`, `icon-dark-32x32.png`, `icon.svg` and
  `apple-icon.png`.
- `/placeholder.svg` is the fallback preview image in the classify, measure and results steps when no image
  URL is present.
- `public/images/` holds `sample-gir-cow.png`, the README screenshots `screenshot-upload.png` and
  `screenshot-results.png`, and two raw screenshots with spaces in their names (`Screenshot 2026-08-19
  222801.png`, `Screenshot 2026-08-19 222837.png`).
- `file.svg`, `globe.svg`, `next.svg`, `vercel.svg` and `window.svg` are tracked Next.js starter assets that
  neither `src/` nor `README.md` references.

### Custom CSS utilities and animations

`src/app/globals.css` imports `tailwindcss`, `tw-animate-css` and `shadcn/tailwind.css`, defines a `dark`
custom variant targeting `.dark *`, and adds:

- Utility classes: `.kicker` (0.6875 rem, weight 700, 0.22em tracking, uppercase), `.headline` (display
  font, weight 400, line-height 0.92, -0.035em tracking, uppercase), `.brutal-card` (2 px border, card
  background, 4 px hard shadow), `.brutal-shadow-sm` (3 px), `.brutal-shadow-lg` (6 px) and `.brutal-rule`
  (2 px top border).
- `.atc-slider`: a 12 px range track with a 2 px border and secondary background, a 24 px square lime thumb
  with a 2 px border and 3 px hard shadow, a `translate(-1px, -1px)` WebKit hover lift and a 3 px accent
  `focus-visible` ring; styled for both `::-webkit-slider-thumb` and `::-moz-range-thumb`.
- `animate-grow-bar` (`grow-bar`, 0.9 s `cubic-bezier(0.22, 1, 0.36, 1)`, width from 0; used on confidence
  and trait bars) and `animate-fade-up` (`fade-up`, 0.45 s ease, opacity 0 / 12 px offset; used on step
  wrappers).
- `::selection` uses accent lime, and the body dot grid draws a 1 px `oklch(0.19 0.012 95 / 7%)` dot on a
  22 px tile.

## Supported Breeds

**Model detects (8):** Gir, Sahiwal, Kankrej, Ongole, Murrah, Surti, Jaffarabadi, Bhadawari

**Breed standards available (18):** the 8 detectables plus Tharparkar, Red Sindhi, Hariana, Rathi, Khillari
and Deoni (cattle) and Banni, Mehsana, Nagpuri and Pandharpuri (buffalo) — 10 cattle + 8 buffalo.

Ideal measurements for the 8 the model can actually detect (`src/lib/breed-standards.ts`, all with a
10 % tolerance window):

| Breed | Category | Body length | Height at withers | Chest width | Rump angle |
| --- | --- | --- | --- | --- | --- |
| Gir | Cattle | 155 cm | 135 cm | 48 cm | 25° |
| Sahiwal | Cattle | 140 cm | 125 cm | 45 cm | 24° |
| Kankrej | Cattle | 150 cm | 140 cm | 47 cm | 25° |
| Ongole | Cattle | 160 cm | 145 cm | 50 cm | 26° |
| Murrah | Buffalo | 150 cm | 135 cm | 52 cm | 28° |
| Surti | Buffalo | 140 cm | 128 cm | 48 cm | 27° |
| Jaffarabadi | Buffalo | 155 cm | 140 cm | 55 cm | 29° |
| Bhadawari | Buffalo | 130 cm | 120 cm | 44 cm | 26° |

The other 10 breeds have standards too, but the model never predicts them — they exist so a breed pulled
from somewhere else can still be scored:

| Breed | Category | Body length | Height at withers | Chest width | Rump angle |
| --- | --- | --- | --- | --- | --- |
| Tharparkar | Cattle | 135 cm | 120 cm | 43 cm | 23° |
| Red Sindhi | Cattle | 130 cm | 118 cm | 42 cm | 24° |
| Hariana | Cattle | 145 cm | 130 cm | 44 cm | 24° |
| Rathi | Cattle | 125 cm | 115 cm | 40 cm | 23° |
| Khillari | Cattle | 140 cm | 132 cm | 42 cm | 25° |
| Deoni | Cattle | 135 cm | 125 cm | 43 cm | 24° |
| Banni | Buffalo | 145 cm | 132 cm | 50 cm | 28° |
| Mehsana | Buffalo | 142 cm | 130 cm | 49 cm | 27° |
| Nagpuri | Buffalo | 138 cm | 125 cm | 46 cm | 26° |
| Pandharpuri | Buffalo | 148 cm | 134 cm | 51 cm | 28° |

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── page.tsx           # Home page
│   ├── layout.tsx         # Root layout
│   ├── globals.css        # Tailwind v4 + shadcn theme
│   └── favicon.ico        # App Router favicon
├── components/
│   ├── atc-wizard.tsx     # 4-step wizard state controller
│   ├── wizard-client.tsx  # Dynamic import wrapper (ssr:false)
│   ├── site-header.tsx    # Header & footer with RGM branding
│   ├── step-indicator.tsx # 4-step progress bar
│   ├── upload-step.tsx    # Step 0: drag-drop image upload
│   ├── classify-step.tsx  # Step 1: AI breed predictions
│   ├── measure-step.tsx   # Step 2: body measurement sliders
│   ├── results-step.tsx   # Step 3: ATC score + export
│   └── ui/                # shadcn/ui primitives
│       └── button.tsx     # @base-ui/react button
├── lib/
│   ├── atc-data.ts        # Integration bridge (TF.js + scoring + export)
│   ├── atc-scoring.ts     # Weighted ATC scoring algorithm
│   ├── atc-scoring.test.ts
│   ├── breed-standards.ts # 18 breed standards data
│   ├── breed-standards.test.ts
│   ├── excel-export.ts    # XLSX generation (SheetJS)
│   ├── excel-export.test.ts
│   ├── tfjs-loader.ts     # TF.js model loader + classify
│   ├── utils.ts           # cn() helper
│   └── utils.test.ts
├── types/
│   └── index.ts           # Shared TypeScript interfaces
public/
├── models/                # TF.js model (model.json, group1-shard*.bin, metadata.json)
└── images/                # Sample images
```

### Root files

| Path | Purpose |
| --- | --- |
| `package.json`, `package-lock.json` | npm scripts and the locked dependency tree |
| `next.config.ts` | Next.js config (`output: "standalone"`) |
| `tsconfig.json`, `next-env.d.ts` | TypeScript config and generated Next.js types |
| `eslint.config.mjs` | ESLint flat config |
| `vitest.config.mts` | Vitest config (Node environment, `@` alias) |
| `postcss.config.mjs`, `components.json` | Tailwind/PostCSS and shadcn/ui config |
| `.nvmrc` | Node 22 LTS |
| `.editorconfig` | UTF-8, LF line endings, 2-space indent (4 for Python), final newline and whitespace rules |
| `.gitignore` | Excludes dependencies, build output, env files, training data and local-only notes |
| `.github/` | CI workflow, Dependabot config, PR and bug-report templates |
| `CONTRIBUTING.md` | Contributor workflow, rules and pull-request expectations |
| `docs/` | Architecture, deployment and manual testing documentation |
| `colab_train.py`, `colab_run_all.py`, `train_local.py` | Model training scripts |
| `fix_tfjs_model.py`, `requirements-train.txt` | TF.js export repair and Python training dependencies |

`AGENTS.md` and `CLAUDE.md` are local-only working notes: `.gitignore` excludes them, so they are not
tracked in the repository.

The Vitest suites live next to the modules they cover; `vitest.config.mts` at the repo root configures the
Node environment and the `@` alias.

### Tooling configuration

- `tsconfig.json`: `strict: true`, `noEmit`, `target: ES2017`, `module: esnext`,
  `moduleResolution: bundler`, `jsx: react-jsx`, incremental builds, the `@/*` → `src/*` path alias, and
  includes `next-env.d.ts`, `.ts`/`.tsx`/`.mts` sources plus generated `.next/types` and `.next/dev/types`.
- `eslint.config.mjs`: flat config extending `eslint-config-next/core-web-vitals` and
  `eslint-config-next/typescript`; ignores `.next/**`, `out/**`, `build/**` and `next-env.d.ts`.
- `postcss.config.mjs` registers `@tailwindcss/postcss`; `components.json` uses the shadcn `base-nova`
  style with CSS variables, Lucide icons and the `@/components` / `@/lib/utils` aliases.
- `next.config.ts`: `output: "standalone"`, with `images.remotePatterns` left empty (no remote images).
- `.editorconfig`: UTF-8, LF line endings, final newline, trimmed trailing whitespace (except Markdown),
  2-space indentation (4 for `*.py`, tabs for `Makefile`).

## Library API

The main exports in `src/lib/` (types are in `src/types/index.ts`):

| Module | Exports | Notes |
| --- | --- | --- |
| `atc-data.ts` | `classifyImage(imageUrl)`, `computeAtcScore(measurements, breed)`, `exportToExcel(result, breed, category, confidence)` | UI-facing bridge; `classifyImage` applies the 20 s timeout and reliability flags |
| `tfjs-loader.ts` | `loadModel()`, `isModelLoaded()`, `classifyImage(element)`, `getBreedCategory(breed)` | Lazy CPU model loading, low-level inference and category lookup |
| `atc-scoring.ts` | `computeTraitScore()`, `calculateATCScore()`, `getGrade()`, `getGradeParts()`, `getMeasurementRanges()` | Trait scoring, weighted total, grade mapping and range helper (ideal ± tolerance for three traits; fixed 15–40° rump angle) |
| `excel-export.ts` | `generateATCExcel(result, measurements, animalId?)`, `downloadExcel(blob, filename?)` | Workbook generation (returns a `Blob`) and browser download helper |
| `breed-standards.ts` | `breedStandards`, `getBreed(name)`, `getBreedsByCategory(category)` | 18-breed catalogue and lookup helpers |
| `utils.ts` | `cn(...inputs)` | Tailwind-aware class-name merge |

### Shared TypeScript types

`src/types/index.ts` defines the core data contracts:

| Type | Fields |
| --- | --- |
| `BreedStandard` | `breed`, `category` (`Cattle` / `Buffalo`), `idealBodyLength`, `idealHeightAtWithers`, `idealChestWidth`, `idealRumpAngle`, `tolerancePercent`, `description` |
| `ClassificationResult` | `breed`, `category`, `confidence`, `topPredictions` (`{ breed, confidence }[]`), `isReliable`, optional `isFallback` |
| `Measurements` | `bodyLength`, `heightAtWithers`, `chestWidth`, `rumpAngle` |
| `TraitScore` | `trait`, `value`, `score`, `ideal`, `status` (`excellent` / `good` / `average` / `poor`) |
| `ATCScoreResult` | `overallScore`, `grade`, `traits`, `breed`, `category`, `classificationConfidence` |

`atc-data.ts` also exports UI-facing types (`AnimalCategory`, `BreedPrediction`, `TraitDef`, `TraitKey`,
`TraitScore`, `AtcResult`) that add bilingual labels, units and trait keys around these contracts.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, project layout, commit rules and the pull-request
workflow. Before pushing, run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.

## Further documentation

| Document | Contents |
| --- | --- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Design constraints, component hierarchy, module responsibilities, model loading, scoring and extension points |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Vercel setup, model asset checks, caching, rollback and deployment checklist |
| [`docs/TESTING.md`](docs/TESTING.md) | Automated checks and the manual wizard release checklist |

## License

MIT. No `LICENSE` file is currently tracked in the repository; add one before distributing the project.
