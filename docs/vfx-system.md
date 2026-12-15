# Pooled Instanced VFX System

`src/lib/engine/vfxSystem.ts` implements Elsewhere's lightweight, zero-allocation pooled instanced VFX engine on Three.js `0.187.0` (`three/webgpu` + `three/tsl`, compatible with WebGPU and automatic WebGL2 fallback).

## Architecture (3 Pre-Allocated Pools, 3 Draw Calls)

All particles live in flat pre-allocated typed arrays backed by 3 `THREE.InstancedMesh` ring buffers with `depthWrite: false` and `frustumCulled: false`. Inactive slots are hidden at scale `0`, and pools with `0` active particles skip matrix/attribute uploads and stay hidden.

| Pool | Geometry & Blending | Procedural TSL SDF | Primary Uses |
| :--- | :--- | :--- | :--- |
| **Pool A — Soft Billboards** | Camera-facing unit quad, `NormalBlending`, `fog: true` | Soft radial puff SDF | Furniture/wall dust, delete clusters, footsteps, jump puffs (future: petals/leaves) |
| **Pool B — Emissive Motes** | Camera-facing unit quad, `AdditiveBlending`, `fog: false` (explicit TSL fog attenuation) | Glowing core + soft halo radial SDF | Lamp toggle halos & sparks (future: fireflies/lantern motes) |
| **Pool C — Surface Rings** | Flat XZ-plane unit quad, `NormalBlending`, `fog: true` | Expanding thin-ring SDF tapering cleanly to `0` thickness | Subtle placement/lamp floor rings, Reduce Motion replacements (future: rain ripples) |

## Atmospheric Cohesion (Shared Uniform Block)

All three materials bind to one shared TSL uniform block updated in place by `syncAtmosphere(state)` whenever `atmosphere.js` updates (zero shader recompiles):

- **Non-emissive parity (Pool A & C):** Base colors multiply by resolved scene ambient + `lightTint` + `skyTint`, attenuated smoothly by `dayFactor` and exposure, plus exact `scene.fogNode` and renderer ACES Filmic tone mapping. Nighttime and dim indoor dust reads as soft shadowy air without chalk-white glow.
- **Mood-harmonized emissives (Pool B):** Retains a readable warm core while blending `25%–35%` toward active mood `lightTint` with restrained intensity so sparks never blow out under tone mapping or bloom. Distance fog, ground mist, and island edge haze attenuate additive output cleanly using the same math as `atmosphere.js`.

Dust and non-emissive rings spawned inside an enclosed room are dimmed (`INDOOR_SHADE`), through the `isIndoors` option of `createVfxSystem`.

## Imperative API

- `emitSoftPuff(params: SoftPuffParamsT)`
- `emitEmissiveMote(params: EmissiveMoteParamsT)`
- `emitSurfaceRing(params: SurfaceRingParamsT)`
- `syncAtmosphere(state: VfxAtmosphereStateT)`
- `setQualityTier(tier: GraphicsQualityT)`
- `setReduceMotion(isEnabled: boolean)`
- `setMode(mode: AppModeT)`
- `update(deltaSeconds: number)`
- `dispose()`

High-level tactile helpers built on the core emitters:
- `emitFurniturePlace(object, baseScale)` — radial ground-hugging dust ring (`220ms`) around the item's XZ bounding footprint + damped `140ms` micro-squash (`scaleY: 1.0 -> 0.96 -> 1.01 -> 1.0`, always restored cleanly via `cancelMicroSquash`).
- `emitWallPlace(segments, corners)` — tight base plaster puffs (`180ms`) along placed walls + fuller corner puffs at joined perpendicular corners.
- `emitDeleteBurst(centerX, centerY, centerZ, baseY, radius)` — compact upward-curling cluster (`240ms`) at the removed item/wall center mass.
- `emitLightToggleOn(anchorX, anchorY, anchorZ, color, floorY)` — quiet emissive halo + `3–5` drifting sparks (`180ms`) at the fixture's anchor position, paired with a smooth `110ms` light + fixture glow intensity ramp in `lights.js`.
- `emitJumpTakeoff`, `emitJumpLanding`, `emitFootstep` — Play-mode-only locomotion grounding driven by `motion.js` takeoff/landing telemetry and full-speed stride distance (one puff per leg swing). Takeoff puffs spawn at the height the jump started from.

## Quality Tiers, Reduce Motion & Mode Guardrails

| Setting | Capacities (`A / B / C`) | Burst Scale | Micro-Squash |
| :--- | :--- | :--- | :--- |
| **Low** | `128 / 64 / 32` | `~50%` | Enabled |
| **Medium** | `256 / 128 / 64` | `~75%` | Enabled |
| **High** | `512 / 256 / 128` | `100%` | Enabled |
| **Reduce motion ON** | Unchanged | Single calm `180ms` `SurfaceRing` fade; footsteps disabled | Disabled |

- **Wardrobe mode:** Pauses simulation and hides all world VFX pools cleanly while open.
- **Photo mode:** Suppresses build/furnish/light/locomotion emitters while keeping `update(deltaSeconds)` active for ambient effects.
- **Build / Furnish modes:** Suppresses locomotion emitters unconditionally.

## Ambient world life

`src/lib/engine/ambientLife.ts` adds seasonal drifters, fireflies, lantern moths and rain ripples. It adds no draw calls: each pool keeps a second range after the burst slots, so action effects never overwrite ambient particles. The scene passes it one reused frame object (camera target, day factor, season, weather, wind) every tick.

| Tier | Drifters | Fireflies and moths | Ripples |
| --- | --- | --- | --- |
| Low | 24 | 16 | 12 |
| Medium | 56 | 36 | 28 |
| High | 100 | 64 | 48 |

- **Drifters** wrap inside a 24 x 10 x 24 m volume around the camera target. Season picks the shape and colour. Summer motes show only in daylight. A thunderstorm thins spring and summer.
- **Fireflies and moths** appear from dusk and fade in rain. Moths circle the nearest lit outdoor lamps in view, in the lamp's colour. Lanterns take up to 60% of the mote budget.
- **Ripples** spawn only in rain or storm, on ponds, the stream and the sea (`getWaterLevel` in `landscape.js`).
- **Reduce motion** turns drifters off, holds moths still and halves the ripple rate.

It replaces the earlier firefly, butterfly and falling-leaf points. Dust motes and embers are unchanged.
