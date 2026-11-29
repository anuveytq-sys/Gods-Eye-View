# F1R — Browser Racing Simulator

F1R is a browser-first 3D racing simulator foundation built with **Three.js**, **Rapier 3D**, **TypeScript**, and **Vite**.

## Current foundation

- Three-dimensional procedural circuit environment and vehicle prototypes.
- Rapier rigid-body chassis simulation with four-corner tire forces, a combined longitudinal/lateral grip limit, force-at-wheel contact points, spring-damper suspension response, steering, braking and aerodynamic drag.
- Physical road-surface triangle mesh and collision-enabled trackside barriers, rebuilt and cleaned up when switching circuits.
- Solo time-trial and early Duo-vs-AI session scaffolding.
- Three selectable procedural circuits and four selectable vehicle configurations.
- Live HUD, lap/session timer, pause/restart, local records and settings.
- Keyboard and touch controls.
- WebGL2 renderer with quality presets.
- GitHub Pages deployment workflow with queued, non-cancelling deployments.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## Controls

| Action | Keyboard |
|---|---|
| Accelerate | W / Up |
| Brake | S / Down |
| Steer | A / D or Left / Right |
| Handbrake | Space |
| Pause | Escape |
| Manual shift | Q / E |

## Deployment

The workflow at `.github/workflows/f1r-pages.yml` builds the Vite app and publishes the `dist` directory to GitHub Pages. Deployments share one concurrency group and use `cancel-in-progress: false`, so overlapping runs queue rather than cancelling an in-progress deployment.

## Important development status

This is an evolving browser racing simulator, not a finished photorealistic commercial simulator. The vehicle meshes and tracks are procedural placeholders. The current four-wheel model is a force-based approximation, not a manufacturer-calibrated tire model; spring response and grip still need validation against real vehicle data. Advanced AI racing lines, audio, licensed vehicle assets, detailed environment art, weather, damage, replay, and extensive browser/device testing remain future milestones.

Brand names are used as vehicle-selection labels only. Production vehicle models, logos, liveries, and manufacturer-specific specifications should use appropriately licensed assets and data.
