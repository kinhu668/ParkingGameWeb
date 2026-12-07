# C2.1 — collision forgiveness + hit warning

BASE = 979243a. Follow-up to C2 (World 3). Spec files are read-only; deviations are in §7.

## 1. Files to touch

- `src/core/gameConfig.ts` — `PLAYER_HITBOX_FT`, `COLLISION_RULES` (contact rule replaces `cooldownSeconds`), hit warning timing.
- `src/level/collision.ts` — rounded-rectangle test for the player car (`vehicleWithin`, `obbDistanceM`).
- `src/level/session.ts`, `src/level/hitEvents.ts` — contact episodes (`contactUntil` replaces `hitCooldownUntil`).
- `src/ui/hud.ts`, `src/main.ts`, `src/ui/style.css`, `src/locale/*.json` — the "HIT +1 / 撞到 +1" warning.
- Tests: `tests/collision.test.ts`, `tests/playerHitbox.test.ts`, `tests/session.test.ts`, `tests/hitEvents.test.ts`, HUD tests, e2e `collision.spec.ts` / `feedback.spec.ts`.
- Level JSON only if a route or a "cannot do it in one move" proof breaks (§6).

## 2. Hitbox: measured numbers (step 1, done)

Measured from the player sedan mesh (`createCarMesh`, both `low` and `high` detail give the same numbers; `tests/playerHitbox.test.ts` re-measures on every run). Units: feet, car at the origin, nose toward −Z.

| | width | length | corners |
|---|---|---|---|
| mesh incl. door mirrors | 6.000 | 15.000 | — |
| old hitbox (`vehicleObb` = `VEHICLE_CONFIG_US`) | 6.00 | 15.00 | sharp |
| mesh body without mirrors | 5.524 (widest: door trim at z ≈ +1 ft; paint 5.500) | 15.000 | rounded: half-width is 2.65 ft at 0.5 ft from either end, 2.51 at 0.2 ft, 2.34–2.43 at 0.1 ft |
| **new hitbox `PLAYER_HITBOX_FT`** | **5.53** | **15** | **radius 0.6** |

- Mirrors: each sticks out 0.238 ft (2.9 in) beyond the body, is 0.27 ft long and sits 2.75–3.14 ft above the ground — above curbs (0.5 ft), wheel stops, cones and bollards. They are excluded: they were the whole reason the box was 6 ft wide, and a mirror passing over a curb or beside a cone reads as a miss.
- Width 5.53 = body width 5.524 rounded up to 0.01 (the hitbox still contains every body vertex).
- Corner radius: the largest radius for which the rounded rectangle still contains every body vertex is 0.630 ft at the rear corners and 0.701 ft at the front; one radius for all four corners, the smaller one rounded down to 0.05 → 0.6 ft. At a corner the old box reached 0.6·(√2−1) ≈ 0.25 ft further diagonally (plus the 0.235 ft of mirror width).
- How the corners are rounded: the hitbox is a rounded rectangle = an inner rectangle (width and length each reduced by 2 × radius) grown by the radius. The car hits an obstacle box when the distance between the inner rectangle and the obstacle is less than the radius (`vehicleWithin(vehicle, obstacle, 0)`); the distance between two non-overlapping rectangles is the smallest of the eight corner-to-rectangle distances.
- Follows the collision shape (intended): `vehicleObb` is the outer box of the collision shape, so its other users moved with it — the "still in the start stall" test in `stepSession` (the exit ends when the 5.53 ft body no longer overlaps the stall, up to 0.235 ft per side earlier than with the mirrors) and the level-data tests that the start pose overlaps no obstacle. Both ask "can the body touch something here", which is the collision shape's question.
- Not changed: the parking judge (`vehicleCorners`, 6 × 15 ft incl. mirrors — "inside the lines" still includes the mirrors), obstacle boxes in level data (parked cars keep their 6 ft-wide boxes), the reverse guides and the rear sensor.

## 3. Same object counts once (step 2, done)

Rule (one rule for every obstacle and the four bounds walls): a counted hit on an obstacle starts a contact episode. The episode lasts until the car body has been **more than 1 ft away from that obstacle for 1 s continuously** (`COLLISION_RULES.contactClearSeconds = 1`, `contactClearFt = 1`). Overlaps with the same obstacle during the episode still block and bounce the car but do not count, do not fire the alarm / sway / sound, and keep the episode alive.

- Why a clear distance as well as a clear time: a full-speed hit bounces the car back at up to 3 mph and the round trip back to the wall takes about 1 s, so a pure 1 s timer could count the second bump of one continuous push. With the 1 ft band the time spent "clear" during a bounce is well under 1 s.
- Implementation: `Session.contactUntil[i]` (step count). Counted when `stepCount >= contactUntil[i]`; set to `stepCount + 60` on a counted hit and on every step the episode is alive and the car is within 1 ft of the obstacle. The old 0.5 s cooldown (`cooldownSeconds`, `hitCooldownUntil`) is removed, not kept alongside.
- Known consequence (review 1, accepted): the unit is the whole obstacle and an episode never ends while the car stays within 1 ft, so along a long obstacle (curb, bounds wall, garage wall) one hit covers every further bump anywhere along it until the car has been 1 ft clear for 1 s. That is the forgiveness the batch asks for; levels with a hit limit are that much easier.
- `countedHits` (alarm, sway, sound, the HIT warning) reports exactly the counted hits.
- Tests: holding full throttle against a wall for 10 s = 1 hit (from 1 ft, from 60 ft at top speed, and starting at 18 mph); resting within 1 ft forever then nudging = no new hit; backing off and returning within 1 s = no new hit; backing off, waiting 1 s, returning = second hit; two different obstacles count separately. On a real level (w1_l01) the car drives at full throttle into the lot-edge curb (a bounds wall, which the session treats as one more obstacle box) and keeps the pedal down for over 10 s = 1 hit (`tests/hitEvents.test.ts`).

## 4. Hit warning (step 3, done)

Centred "撞到 +1" / "HIT +1" (`hud.hitWarning` = "撞到 +{count}" / "HIT +{count}"), red, 0.8 s (`HIT_WARNING` in gameConfig): it appears fully opaque at 1.5× and settles to 1× in 0.12 s, then fades over the last 0.25 s.

- State lives in `src/level/hitWarning.ts` (pure, unit-tested) and runs on simulation time like the alarm and sway, so it freezes while paused and is not skipped when the first hit's frame stalls. `hud.showHitWarning` only writes the text, `hidden`, opacity and scale.
- Two obstacles counted in the same step show "+2". A hit counted while the warning is still showing adds to the number and restarts the hold without popping again.
- Flash safety (WCAG 2.3.1, ≤ 3 flashes/s): one warning is one appear → fade; back-to-back hits can only bring a fading warning back to full once per (0.8 − 0.25) s, i.e. under 2 per second. `tests/hitWarning.test.ts` counts dark→bright changes for hits arriving every 1–60 frames.
- While paused the warning is hidden (simulation time stands still, so it would otherwise sit on screen for the whole pause); after resuming it plays out the rest of its 0.8 s.
- `pointer-events: none`; it never takes input (e2e shifts gear and restarts while it is showing).
- `prefers-reduced-motion: reduce` (the game's existing reduced-motion switch, also used by the alarm lamps and sway): the warning still shows for 0.8 s but at constant size and opacity, then disappears.

## 5. Acceptance criteria

- `PLAYER_HITBOX_FT` pinned by tests against the mesh; rounded corners tested.
- Holding gas against a curb for 10 s = 1 hit.
- Warning shows on a counted hit and not on a same-episode overlap (unit + e2e), zh-TW and en strings with parity.
- Every official route passes at 60/30/20 Hz; target times / N and every one-move sweep proof rerun; retunes recorded in §6.
- typecheck, full vitest, build, e2e one spec at a time; package.json dependencies unchanged; SAVE_VERSION unchanged.

## 6. Level retunes

(none yet)

## 7. Spec proposals / deviations

- The spec's collision rule is "same object not re-counted for 0.5 s"; C2.1 replaces it with the contact-episode rule in §3 (user-approved batch brief).
- The spec's vehicle is 6 × 15 ft; the collision shape is now 5.53 × 15 ft with 0.6 ft corner radius (the visible body). The 6 × 15 ft figure still describes the model including mirrors and is still what the parking judge uses.

## 8. Implementation notes

- Step 4 (reruns): the first full vitest run after the hitbox + contact changes passed every level test unchanged (official routes at 60/30/20 Hz in `tests/levelRoutes.test.ts` / `tests/e2eRoutes.test.ts`, target times / N, and the one-move sweep proofs in `tests/world3Levels.test.ts`, `tests/world4Levels.test.ts` and `tests/levelCatalog.test.ts` for w1_l08). The only failure was `tests/hud.test.ts`, which pushed one wall twice to reach the collision limit. No level was retuned.
- Tests that relied on "hold the pedal to collect hits" now hit different obstacles, or back off for 1 s and return (`tests/session.test.ts`, `tests/hitEvents.test.ts`, `tests/hud.test.ts`, `e2e/collision.spec.ts`).
- `boundingCirclesTouch` was only used by `vehicleHits`; the rounded test has its own reach check, so it was removed with its test.
- The warning element is created after `#hud-target-pointer` (30e4273). It was first inserted right after `#hud-spot-hint`, which broke the `#hud-spot-hint:not(.hidden) + #hud-target-pointer` rule that moves the pointer down a line, so the two overlapped on w1_l03 (`e2e/spotGlow.spec.ts` caught it). spotGlow, weather, collision and feedback were rerun at that commit.
