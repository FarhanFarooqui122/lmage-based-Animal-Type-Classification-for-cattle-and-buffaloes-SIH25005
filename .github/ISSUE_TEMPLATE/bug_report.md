---
name: Bug report
about: Report a problem with classification, scoring, export or the interface
title: "[Bug]: "
labels: bug
assignees: ""
---

## What happened

A clear description of the problem.

## Steps to reproduce

1.
2.
3.

Include the breed selected, the image used (or a description of it) and the measurement values if
scoring is involved.

## Expected behaviour

What you expected to happen.

## Actual behaviour

What actually happened. Include the classification confidence, the ATC score and grade if they are
relevant.

## Environment

- Browser and version:
- Device / OS:
- Node version (`node --version`):
- Running: local (`npm run dev`) / production (`npm run build` + `npm start`) / Vercel
- Model files present under `public/models/`: yes / no

## Console and network

Paste any errors from the browser console. If the model fails to load, include the failing request
URL and status code.

## Additional context

Anything else that helps, such as a screenshot, the exported `.xlsx`, or whether the issue happens
with the sample images.

- [ ] I searched existing issues for duplicates
- [ ] I removed personal images and other sensitive data from the report
