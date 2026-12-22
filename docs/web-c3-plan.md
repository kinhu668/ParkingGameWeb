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

## 6. Results

**Roll from rest**, pedals released, nose downhill (`tests/slopeDriving.test.ts` pins these; the car runs the real `stepSession`). Nose uphill the car rolls backwards by the same numbers, except 25% at 5 s: 40.50 ft at 9.00 mph, because it reaches the reverse speed limit.

| Grade | 2 s | 5 s | speed at 5 s | rate | plan |
| --- | --- | --- | --- | --- | --- |
| 0%, 8%, 12%, 13% | 0 ft | 0 ft | 0 mph | 0 | no roll |
| 14% | 0.12 ft | 0.76 ft | 0.21 mph | 0.04 mph/s | no roll (≤ ~14%) |
| 15% | 0.75 ft | 4.67 ft | 1.27 mph | 0.25 mph/s | — |
| 18% | 2.62 ft | 16.29 ft | 4.43 mph | 0.89 mph/s | — |
| 20% | 3.85 ft | 23.94 ft | 6.51 mph | 1.30 mph/s | about 1.3 mph/s |
| 25% | 6.86 ft | 42.67 ft | 11.60 mph | 2.32 mph/s | about 2.3 mph/s |

- Brake held for 5 s: 0 ft on every grade, nose up or down.
- Full throttle uphill from rest: 20% → 1.70 mph/s (8.5 mph and 31 ft after 5 s; plan 1.7); 25% → 0.68 mph/s (3.4 mph, 12.5 ft).
- The exact threshold with a holding resistance of 3 mph/s is 13.8%, so 14% creeps (under an inch and a half in 2 s).
- The plan says the throttle fails above 31%; with these numbers it is about 28%. The 25% cap covers both.

**Look.** `?level=c3_slope&grade=N` (0–25; default 12). Wheels, parked cars, markings, the spot glow, headlight pool and skid marks lie on the slope in all five cameras and the reverse assist. Eight shots of flat levels (medium and high, `?cam` and in-game) are byte-identical to b3d11c9.

**What looks wrong or weak**

1. From the chase camera, looking straight down or up the street, the slope is hard to see: the camera follows the ground and the whole ground is one plane, so only the verticals and the shop windows give it away. From the side and at the spot it is obvious. `hill_street` needs level cues (stepped houses, a flat cross street at the top and bottom), or the chase camera should follow only part of the pitch.
2. The shop fronts are sheared: walls are vertical, but windows, signs and awnings run parallel to the street. Stepped houses in `hill_street` replace this.
3. Looking downhill, a grey band shows between the edge of the ground and the sky (the ground plane ends below the sky's horizon).
4. The hydrant and the trash bin lean with the ground like the cars; they should stand upright.
5. The ground is still shaded as if it were level (its shader sets its own normal), so both directions get the same sunlight.
6. Not adapted yet, none of it used by the test street: the ambulance's light pools on the ground, headlight patches on curbs and planar puddle reflections (both switched off on slopes), background parked cars (sheared), pillar beams and clearance bars, the garage shell (the format does not reject `grade` there yet), `?bench` (draws and times the level flat, so its slope numbers mean nothing).
7. From the review, by reading the shaders (not seen in the shots): wall dirt, the building-shadow cap and the height fog take world y as height above ground, so they drift far up or down the street; lamp light cones at night use a matrix shortcut that is not valid under the shear; the analytic curb shadow assumes level ground (worst at dusk); bounding spheres of large objects come out up to about 1 m short on a 20 m box, so something could vanish early at the edge of the screen.
8. **Creeping counts as parked at 14–16%.** The judge accepts anything under 0.5 mph for 1 s, and gravity needs longer than that to exceed it, so a car standing in the spot with no pedal pressed is "parked" while it is starting to roll (0.04 / 0.25 / 0.46 mph). From 17% it rolls out. Not changed here because it is a rule (§7).

## 7. Spec proposals and questions

- Level format: add the optional top-level `grade: { "downhill": <heading>, "percent": 0–25 }`; `pos` y stays 0.
- Vehicle section: gravity along the heading is added on slopes; the coast drag holds the car up to about 13.8%; "6 mph/s" is the net acceleration on flat ground.
- Holding threshold: keep 13.8%, or raise `SLOPE_RULES.holdingMphPerS` a little (3.1 holds 14%)?
- The car rolls before the first input while the clock is still at 0. Suggestion for the real hill levels: hold the car (parked brake) until the first input, so the player neither rolls away while reading the screen nor gets free time.
- Parking on a slope: require the car to be really held (speed exactly 0, which the brake gives) for the 1 s on levels with a grade?
- Rest-contact rule: C2.1's contact episodes already keep a car resting on an obstacle from being counted again; check whether the extra rule in the plan is still needed.
- Next, if the look and the roll are approved: `hill_street`, camera pitch, `curb` + `curb_wheels`, HUD grade, the scripted driver on slopes, w2_l01–l04.

## 8. Verification (code at c54f5ee)

typecheck and build pass; vitest 6001 / 6001 in 109 files; e2e `collision` 3/3, `levels` 12/12, `levelFlow` 7/7. The other e2e specs were not run. Independent review: no blocker, no flat-level regression; its open findings are §6 items 6–8. Not pushed, not deployed.

## 9. Step 1b: SF Victorian street

BASE = cb3e3c8. The user looked at the 12% / 20% shots and asked for San Francisco: Painted-Ladies-style Victorian houses, built level, so that the slope of the street can be read. Only `?level=c3_slope` changes; physics, roll rules and every flat level stay as they are.

### 9.1 Files

- `src/props/victorianRow.ts` (new): where the houses stand. Pure numbers, fixed seed, no Three.js.
- `src/props/victorianHouse.ts` (new): the geometry of one lot (retaining wall, stoop, house).
- `src/props/hillStreet.ts` (new): merges the lots into a few meshes; the level ground at the foot of the hill.
- `src/props/environmentLayout.ts`: a sloped `city_street` leaves out the shop fronts and the park. `src/props/obstacleMeshes.ts`: hydrant and bin upright. `src/render/terrainView.ts`: standing upright on the slope. `src/render/scene.ts`, `src/render/weatherPresets.ts` (sun direction of this one level).
- Tests: `tests/victorianRow.test.ts` (new), `tests/terrainView.test.ts`.

### 9.2 Design

- Everything static hangs under the sheared group. What must stay upright gets the inverse shear in its own matrix, so its world matrix is a plain translation: the houses as a whole, each tree and lamp, the notice sign.
- A lot is about 25 ft wide. Its terrace is level, half a foot above the highest ground along its front; its foundation reaches below the lowest ground under the lot. Neighbours therefore step by grade × width (3 ft at 12%, 5 ft at 20%), and every lot shows a wedge of retaining wall with a level top along the sloping sidewalk.
- House: raised main floor, stoop with stairs and porch, two-storey angled bay on the downhill side, clapboards, belt courses, window surrounds, and a steep gable, a corner turret or a bracketed cornice on top. Eight pastel palettes, neighbours always differ.
- Both sides of the street, except a terraced garden on the south side opposite the start: the fixed `?cam=follow` camera stands there.
- At the bottom the slope runs into level ground with a cross street, houses facing uphill, the bay and far hills. It is the level reference when looking down the street, and it covers the grey band under the horizon (§6 item 3).

### 9.3 Steps and acceptance

1. Placement + tests. 2. House geometry. 3. Wire into the scene. 4. Hydrant, bin, trees, lamps upright. 5. Foot of the hill. 6. Shots at 12% / 20%, iterate. 7. Verification and review.

- Houses level and upright (world matrix has no tilt or shear), bases stepped, no gap to the sidewalk, same seed = same street.
- The slope is readable in the chase shot, not only from the side.
- 10 World 1 routes and the roll table unchanged; the 8 flat shots byte-identical to b3d11c9; typecheck, vitest, build, e2e pass; no console errors on `c3_slope` at 12% and 20%.

### 9.4 Results

**Look** (`/workspace/parking-web-c3-sf-{12,20}.jpg`; facades: `/workspace/parking-web-c3-sf-20-facades.jpg`, taken from a camera position that does not exist in the game).

- The houses are level and upright and step down the hill, 3 ft per lot at 12% and 5 ft at 20%. The wedge of wall between the level terrace and the sloping sidewalk is the clearest cue.
- From the chase camera the slope is now readable: cornices, porches and terraces are level lines that the street cuts across, and the level cross street and the bay lie below. Clear at 20%, milder at 12%.
- They read as Painted Ladies: angled two-storey bays, steep gables with a sunburst, brackets, pediments over porch columns, stoops, pastel bodies with light trim. Simpler than the real ones: no carved ornament, no fish-scale shingles, no arched windows; roofs and lawns are plain; the shrubs are balls.
- The fixed `?cam=follow` camera looks down steeply, so it shows only the stoops and the first floor. The gables are visible in the chase shot and the facade shot.

**Status of §6**: item 1 (chase view), 2 (sheared shop fronts), 3 (grey band; level ground, water and hills are there now) and 4 (hydrant and bin) are fixed on the test street. Trees, lamps and the notice sign no longer lean either. Items 5–8 are unchanged.

**Cost**: 13 draw calls, 113k triangles on low and medium, 139k on high, 33k of them in the shadow pass. Frame time was not measured on a real device.

**Known issues**

- `?grade=0` takes the flat path and still shows the old shop street, but with this level's sun direction.
- At `?weather=dusk` the shadows of the houses are not capped like those of other buildings (the cap uses world height), so most of the street is in shadow.
- The two rows throw no shadow from window surrounds, clapboards, brackets and shrubs (left out for cost).
- Looking uphill there is no level cross street at the top; the asphalt just runs on to the horizon.
- Houses have no collision. The level bounds stop the car at the curb, as before.

**Proposals** (specs not edited)

- Use this street as the look of `hill_street`, with the same `victorianLots` placement, and add the level cross street at the top as well.
- Before it becomes a real environment: measure a phone, and drop balusters and brackets on low if needed.
- Spec section on environments: `hill_street` = San Francisco Victorian rows on level lots, stoops, a view of the bay downhill.

### 9.5 Verification

Code at f47e286 (later commits are docs only).

- typecheck and build pass; vitest 6023 / 6023 in 110 files, with the 10-route baseline and the roll table untouched.
- e2e: `levels` 12/12, `levelFlow` 7/7, `quality` 6/6, `camera` 5/5, `weather` 5/5, `modes` 3/3. The other specs were not run.
- The 8 flat shots (medium and high, `?cam` and in-game) are byte-identical to b3d11c9. No console errors on the built `c3_slope` at 12% and 20%.
- Independent review of cb3e3c8..60df8cd: no blocker, 3 medium and 6 low findings. Fixed in f47e286: far chase camera could end inside a bay, wrong normals on trees and lamps, shadow cost, porch z-fighting, lots measured from bare ground instead of the sidewalk top, weak tests, a duplicate helper. The `?grade=0` sun and the uncapped dusk shadows stay as known issues. The fix commit itself was not reviewed a second time.
- Not pushed, not deployed.
