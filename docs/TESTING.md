# Testing

Vitest covers the pure logic in `src/lib/` (scoring, breed standards, Excel export and the
`cn()` helper); the wizard is still verified manually with the plan below. Treat this page as the
release checklist.

## Automated checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

CI runs all four on every push and pull request. The suite has 37 tests across four files. The
production build also runs the TypeScript check, so a broken type fails the build.

## Manual wizard pass

Run `npm run dev` and open <http://localhost:3000>.

### 1. Upload

- [ ] Drag-and-drop and the file picker both accept an image.
- [ ] A non-image file is rejected with a readable message.
- [ ] The preview appears before classification.
- [ ] No model request is made until an image is submitted.

### 2. Classify

- [ ] A clear photo of one of the eight supported breeds returns sensible top-3 predictions.
- [ ] The three confidence values are percentages and sum as expected for a softmax output.
- [ ] The breed category (Cattle or Buffalo) matches the predicted breed.
- [ ] The model is requested only once per page load; a second image reuses it.
- [ ] DevTools → Network shows the model files loading from `public/models/`.

### 3. Low-confidence guard

- [ ] An unclear or non-animal image produces confidence below 40%.
- [ ] The UI marks the result unreliable and shows the warning banner.
- [ ] The measure step keeps the caution note for an unreliable result.
- [ ] A mock/fallback prediction is always marked unreliable.

### 4. Measure

- [ ] All four sliders use the breed's expected ranges and the bilingual labels render.
- [ ] Values can be adjusted across the whole range and are reflected in the summary.
- [ ] Switching breeds resets or reseeds the ranges sensibly.

### 5. Score

- [ ] The overall score is between 0 and 100.
- [ ] Each trait shows its measured value, ideal value, score and status.
- [ ] The grade follows the thresholds: A+ ≥ 90, A ≥ 80, B+ ≥ 70, B ≥ 60, C ≥ 50, D below 50.
- [ ] Moving one slider changes the expected trait score and the weighted overall score.

### 6. Export

- [ ] **Export** downloads a `.xlsx` file.
- [ ] The file opens in Excel/LibreOffice without a repair prompt.
- [ ] Breed, category, confidence, measurements, per-trait scores, overall score and grade match
      the screen.
- [ ] Exporting twice produces two independent files.

### 7. Navigation and layout

- [ ] Back/forward between steps preserves the image, predictions and measurements.
- [ ] The step indicator reflects the current step.
- [ ] The layout works at a phone width; controls remain tappable.
- [ ] The header and RGM branding render on desktop and mobile.

## Model regression checks

- [ ] `public/models/metadata.json` labels match the eight expected breeds.
- [ ] The loader sets the CPU backend (no WebGL requirement).
- [ ] A Keras 3 export was converted with `python fix_tfjs_model.py` before testing.
- [ ] The SHA-256 values in `README.md` match the files in `public/models/`.
- [ ] Weak classes (Surti, Bhadawari) still return a prediction rather than crashing.

## Production smoke test

```bash
npm run build
npm start
```

Repeat the upload → classify → measure → score → export flow once. This catches case-sensitive path
problems that do not appear under Windows development.

## Reporting a failure

Open an issue with the bug-report template and include:

- Browser, device and whether you ran dev, production or Vercel.
- The image or a description of it.
- The confidence values and, if relevant, the measurements and score.
- Console errors and the failing request from the Network tab.

## Known gaps

- No component or end-to-end coverage of the wizard yet. Use Playwright for the upload → classify →
  measure → score → export flow.
- Model accuracy is validated by the training run (89.4% validation accuracy), not by this app's
  test plan.
