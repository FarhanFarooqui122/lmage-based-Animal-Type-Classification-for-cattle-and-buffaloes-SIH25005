# Deployment

The app is a static Next.js build with client-side TensorFlow.js inference. Vercel is the intended
host; any platform that serves a Next.js build and static files works.

## What gets deployed

- The Next.js production build (`npm run build`).
- The model assets in `public/models/`: `model.json`, three weight shards and `metadata.json`
  (about 10 MB total).
- No database, server API, secrets or environment variables.

## Vercel setup

1. Push the repository to GitHub.
2. In Vercel, **Add New → Project** and import the repository.
3. Keep the detected framework preset **Next.js**.
4. Set the install command to `npm ci` and the build command to `npm run build`.
5. Set the Node.js version to **22** (matching `.nvmrc`), if the project setting is not automatic.
6. Deploy. No environment variables are required.

Every push to `master` produces a production deployment; pull requests get preview deployments.

## Model assets on Linux

Vercel builds on case-sensitive Linux, while Windows development is case-insensitive. A path that
works locally can 404 in production if the filename case differs.

Before deploying a new model export, confirm the exact names:

```text
public/models/model.json
public/models/group1-shard1of3.bin
public/models/group1-shard2of3.bin
public/models/group1-shard3of3.bin
public/models/metadata.json
```

Check that `src/lib/tfjs-loader.ts` requests the same paths, then test a production build locally:

```bash
npm run build
npm start
```

## Shipping a new model

1. Train or export the model (`colab_train.py`, `colab_run_all.py` or `train_local.py`).
2. Run the schema fix; tfjs 4.x cannot load a raw Keras 3 export:

   ```bash
   python fix_tfjs_model.py
   ```

3. Copy `model.json`, the weight shards and `metadata.json` into `public/models/`.
4. Update the SHA-256 table in `README.md` with the new checksums.
5. Run the app, upload a test image and confirm the top-3 predictions and confidence look sane.
6. Commit the model files and the README together.

## Caching

`public/` files are served as static assets. After replacing a model at the same path, browsers and
the CDN may keep the previous file. If a fresh deployment still shows old predictions:

- Hard-reload the page (disable cache in DevTools) and retry.
- Confirm the network request returns the new file size/checksum.
- As a last resort, version the model directory (for example `public/models/v2/`) and update the
  loader path, so the URL changes.

## Monitoring and rollback

- Inference happens in the browser, so server logs show only asset requests.
- Use the browser console and the Network tab to diagnose a failed model or metadata request.
- Vercel keeps previous deployments; use **Instant Rollback** to return to a known-good build.

## Deployment checklist

- [ ] `npm ci` installs cleanly.
- [ ] `npm run lint` has no errors.
- [ ] `npm run typecheck` passes.
- [ ] `npm run build` passes.
- [ ] The four model files and `metadata.json` are present in `public/models/`.
- [ ] A test image classifies correctly in a production build.
- [ ] The Excel export downloads and opens.
- [ ] No `.env` file or secret is committed.
