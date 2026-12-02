## Summary

Describe the change and the problem it solves. Link the related issue.

## Type of change

- [ ] Wizard / UI
- [ ] Model loading or preprocessing
- [ ] Scoring or breed standards
- [ ] Excel export
- [ ] Tooling, CI or documentation

## How it was verified

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm run build`
- [ ] Manual wizard run (`npm run dev`): upload → classify → measure → score → export

Describe the exact steps and the observed result:

## Model changes

- [ ] No model files changed
- [ ] Model files changed, `python fix_tfjs_model.py` was run, and the SHA-256 values in `README.md` were updated

## Checklist

- [ ] The change is focused; no unrelated formatting or refactors
- [ ] No secrets, `.env` files or training data are included
- [ ] Screenshots are attached for visible UI changes
- [ ] The mobile layout still works (the app is used on field devices)
