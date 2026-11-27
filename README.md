# PROTOCOL: GHOSTNET

Kamal Nath Mallick’s five-act WebGL portfolio. Scroll through the film or select an act on the timeline. The Vault monoliths and their matching keyboard-accessible buttons open mission briefs.

## Run locally

```powershell
npm ci
npm run dev
```

Run `npm run build` to create the static production site in `dist/`.

## Customize

- **Vehicle**. Drop a licensed GLB at `public/models/car.glb`. Use a model with positive Y up and its nose toward negative Z. Reload the page. The loader centers it, normalizes its length, and aligns it to the road. Use `VITE_CAR_MODEL_URL` for a separate URL.
- **Profiles**. Update the GitHub and LinkedIn links in src/portfolio.ts.
- **Environment**. The default night lighting uses local procedural light sources. Set `VITE_NIGHT_HDR=true` to use Drei’s network-loaded night HDRI preset.
- **Lens**. Three.js EffectComposer sets bloom, speed-linked chromatic aberration, vignette, and grain in `src/cinema/Cinema.tsx`. Compact mode reduces DPR, reflection resolution, and particle counts.
