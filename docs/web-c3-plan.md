# C3 step 1 — slope technical prototype

BASE = b3d11c9. Background: `docs/web-b1-plan.md` §3.5. This round only builds one sloped test street so the look and the roll can be judged; then it stops. Spec files are read-only; proposals are in §7.

## 1. Files to touch

- Logic: `src/level/terrain.ts` (new), `src/core/gameConfig.ts` (`SLOPE_RULES`), `src/level/levelSchema.ts` (`grade`), `src/vehicle/bicycleModel.ts` (`slopeAccelMps2`), `src/level/session.ts` (`layout.terrain`).
- Test level: `src/levels/dev/c3_slope.json` (outside the folder the catalog collects), `src/level/slopeTestLevel.ts`, `resolveLevelRequest`, `?grade=` in `src/core/urlParams.ts`, `src/level/challenges.ts` (its "within N seconds" number), both locale files.
- Visuals: `src/render/terrainView.ts` (new), `src/render/scene.ts`, `src/render/shadowArea.ts`, `src/render/gameCamera.ts`, `src/render/reverseAssistViews.ts`, `src/ui/reverseAssist.ts`, `src/props/obstacleMeshes.ts`, `src/props/parkedCars.ts`, `src/effects/swayMeshes.ts`, `src/main.ts`.
- Tests: `tests/routeBaseline.test.ts`, `tests/terrain.test.ts`, `tests/slopeDriving.test.ts`, `tests/terrainView.test.ts`, additions to `levelSchema` / `urlParams` / `levelCatalog`.

## 2. Steps

1. Pin the World 1 route results of BASE (before any physics change).
2. `terrain.ts`, `SLOPE_RULES`, the `grade` field.
3. `stepVehicle(…, slopeAccelMps2 = 0)` and the session passing it in.
4. The test street, `?level=c3_slope&grade=N`.
5. Visuals: ground, car, parked cars, cameras.
6. Measure the roll; screenshots at 12% and 20%; full verification.

## 3. Design

- **Terrain** is a small object `{ heightAt(x, z), gradientAt(x, z) }` in `SessionLayout.terrain`; absent = flat. A `grade` of 0% is also "absent", so it takes the flat path everywhere. Height is 0 at the level origin.
- **Physics stays 2D.** x and z are map coordinates; collisions, the parking judge and the steering do not know about the slope. The slope only adds an acceleration along the heading.
- **Speed on a slope** (one formula for resting and moving, i.e. Coulomb friction): push = engine + gravity; `v' = moveToward(v + push·dt, 0, resistance·dt)`. Resistance is the brake while braking (or throttle against the motion), the holding resistance when standing still, the coast drag otherwise. The 6 mph/s in the vehicle config is the *net* acceleration on flat ground, so the engine push is 6 + 3 (coast drag) — then full throttle uphill at 20% nets 6 − 4.3 = 1.7 mph/s, the number in the plan's table, and a hill start works.
- **Drawing: work out everything flat, lean it at the end.** The static world hangs under one group whose matrix is the shear `y += heightAt(x, z)`: verticals stay vertical, every point keeps its x and z, and the ground becomes exactly the tilted plane. The player car, the obstacles and the cameras mounted on the car are turned rigidly instead (`seatMatrix`), because a sheared car looks bent. The chase and top cameras are computed in the flat world (with the flat camera blockers) and then sheared, so their clearance above the ground is the same as on flat levels.
- Flat levels do not create the group and skip every step above.

## 4. Acceptance

- The 10 World 1 routes: identical steps, collisions and final pose (bit for bit).
- 0% = flat. ≤ ~14% no roll; 20% about 1.3 mph/s; 25% about 2.3 mph/s; the brake holds every grade.
- On the test street at 12% and 20% nothing clips or floats in the shots; flat levels render as before.
- The test street is reachable only by URL; no catalog, unlock or world-grid test changes.
- typecheck, full vitest, build, e2e `collision` / `levels` / `levelFlow`.

## 5. Out of scope (next steps after the user has looked)

`hill_street` environment, World 2 levels, `curb` + `curb_wheels`, HUD grade display, the rest-contact collision rule, the scripted driver holding speed on a slope, handbrake.
