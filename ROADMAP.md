# Lighting and atmosphere roadmap

Goal: rooms and the island look like the cozy diorama references (soft corners, warm lamp pools, glowing string lights, calm color), using the flat-colored models we already have. Full effects on desktop, a lighter version on phones that still looks good, and nothing that crashes.

## Where we are

Every lighting and atmosphere feature in the phases below is built and merged. What is left is checking and tuning on real devices, not new features:

- **Phone check (Pixel 10, WebGPU, Medium):** the sky panel, moods, fog tint, glitter path, dust, the multiply tint, the window spot light, and speed. The window beam and the embers were not clearly seen in headless.
- **Desktop WebGPU check:** light shafts (the sun's screen position may need a vertical flip), tilt-shift, the following sun shadow.
- **Light leaks on phones:** Medium has one lamp shadow and a 5 m indoor range cap. Low has no lamp shadow, so some light can still pass through walls there.
- **Open performance items:** worker bakes, shared plant bakes, clustered lighting, the crafted material pipeline (see the phases).
- **Not lighting, also merged:** the furnish panel (long press to move, dedicated selection panel with a back arrow).

## What makes the look

The references look good because of light, not textures. In order of impact:

1. **Soft corners** (ambient occlusion). Darkening in creases, under and around objects. It acts like texture on flat color.
2. **Cohesive color.** One calm palette, and a color grade on top.
3. **Real lights at emitters.** Lamps, string lights and screens light their surroundings in their own color.
4. **Soft shadows**, including the window pattern on the floor.
5. **Bounce light.** Floors and walls tint what is near them.
6. **Glow** on bright things, and the diorama presentation (cutaway walls, near-isometric camera).

## Principles

- **Light comes from where the glow is.** Light positions are measured from each model's geometry (bulb, shade, screen). No glow decals, no guessed positions.
- **Matte by default.** Shine is for floors, glass, screens and metal.
- **Fixed light counts.** three.js recompiles every material when the light count changes. Lights come from a fixed pool and fade in and out (until clustered lighting lands, see Gate A).
- **One shared uniforms object.** Time of day, grade and occlusion strength update every material with no recompiles.
- **Never reload by ourselves.** A crash leaves a visible message and a manual Reload button. The next load drops one quality tier.
- **Phones first for risk, desktop first for beauty.** Heavy screen effects are tier-gated until the device probe says they are safe.
- **One shader language.** Shaders are written in TSL, so the same code runs on WebGPU and on the WebGL2 fallback.

## Quality tiers

| | High (desktop) | Medium (phone) | Low (fallback) |
| --- | --- | --- | --- |
| Materials | PBR, sky reflections | PBR, no reflections | PBR, no reflections |
| Soft corners | Baked + screen-space (GTAO) | Baked | Baked, fewer rays |
| Edges (soft bevel) | Screen-space | Off | Off |
| Shadows | Sun/moon map + nearby lamp maps | Window spot light, baked contact shading | Baked contact shading |
| Glow | Bloom | Bright emissive only | Bright emissive only |
| Bounce | Virtual bounce lights | Virtual bounce lights | Off |
| Grade | Full-screen pass | Inside each material, no extra pass | Inside each material |
| Pixel density | Up to 2× | Up to 1.5× | 1× |

The tier is picked automatically, can be overridden (`#tier-medium` in the URL, or the Quality buttons), and steps down after a crash.

## Phases

### Phase 0: Look test and device probe

- [x] Look test page (`look-test.html`): one room from catalog models, mood presets, a toggle per layer, tiers and crash guard.
- [x] Shared lighting modules in `lighting/` (tiers, palette, materials, occlusion bake, emitters, post, environment, moods).
- [ ] Run the look test on desktop and the Pixel 10 (Claude app browser and Chrome). Record fps, bake time, anything that breaks.
- [ ] Device probe page: one feature per step (depth texture, shadow map, half-float target, MSAA target, bloom, PMREM, WebGPU availability). Each step leaves a breadcrumb, so a crash names its cause.
- [ ] Tune the moods against the references.

**Done when:** the look test reads close to the references on desktop, runs on the Pixel 10, and the probe names what crashed it before.

**First results (headless software renderer, so slower than real devices):**

| Tier | Points baked | Bake time | Notes |
| --- | --- | --- | --- |
| High | 270k | 106 s | Real GPUs should be several times faster. Still worth moving to per-object bakes and a worker. |
| Medium | 272k | 14–17 s | Fewer rays, coarser splitting. |

Lessons so far:
- three's face splitter halves one edge per pass. Big flat surfaces (walls, floors) are built pre-split instead, or they shade in large triangles.
- A lamp's own frame posts cast hard wedges from its own light. Lamps with posts around the bulb do not cast shadows; open lamps do.
- String lights placed a few centimeters from a wall make hot circles. Lights sit about 0.5 m off the wall at low power.
- Skipping faces the camera can never see (undersides, outer wall faces) cut the bake by about a third.
- Without sky reflections (phones), PBR materials look dull. Ambient is raised to compensate.

### Gate A: renderer (decided: WebGPU)

The look test runs on three r187's `WebGPURenderer`, vendored in `vendor/three-r187/`. It uses WebGPU when the browser has it and drops to WebGL2 by itself when not. Shaders are TSL, so both paths share one codebase. The game moved to it in Phase 1.

- [x] Port the look test: node materials, baked occlusion through `colorNode` and `aoNode`, gradient sky reflections, one `RenderPipeline` for all tiers (screen AO, edges, bloom and grade on High; grade only on Medium and Low).
- [x] Engine buttons (WebGPU / WebGL2) to compare both on one device.
- [ ] Confirm on the Pixel 10: Chrome and the Claude app browser, both engines, all tiers.
- [ ] Clustered lighting (`ClusteredLighting` addon) to lift the light cap, once the port is confirmed.

Lessons so far:
- WebGPU accepts `powerPreference` of `low-power` or `high-performance` only. `default` makes the adapter request throw, and three silently drops to WebGL2.
- The WebGL background color was never tone mapped. Through a render pipeline it is, which crushes dark backgrounds. The scene now clears to transparent and the mood color is laid behind it after tone mapping.
- One TSL node shared between `colorNode` and `aoNode` left stray bright pixels. Each now gets its own graph, passed down as a varying.
- Headless Chromium's software WebGPU drops its device a few seconds in, even for a plain three.js scene. WebGPU checks need a real device; headless checks run on the WebGL2 path.

### Phase 1: Foundation in the game

- [x] Game on three r187 `WebGPURenderer` (WebGPU, with the automatic WebGL2 fallback). The old r170 copy and its addons are removed.
- [x] Tier choice and the crash guard in `graphics.js` (shared with the look test, `#tier-medium` works in the game too). Device loss on either engine is recorded, so the next load drops a tier.
- [x] Ground (`soil.js`), tree portraits (`scenery.js`), ocean and pond (`landscape.js`) ported to TSL. Colors match the old game pixel for pixel in headless checks (ocean 28,122,176).
- [x] Shadows: one sun map on High, none on Medium and Low (as before on phones). The Map view hides them by lowering shadow intensity, so nothing recompiles.
- [ ] Verify on the Pixel 10 (WebGPU, both browsers) and a desktop with a real GPU: fps against the old game, shadows, tree cards, ponds.
- [ ] Crafted material pipeline (PBR, matte, palette) for models. Held back so the island looks the same; lands with Phase 2.
- [x] Tree cards and grass follow time of day through the shared `skyLight` tint (`atmosphere.js`). Cards are still daylight portraits, tinted, not rebaked.

Lessons so far:
- WebGPURenderer tone maps the whole frame at the end, and ignores per-material `toneMapped:false`. Surfaces drawn as exact screen colors (water, ponds) go through `lighting/display.js`, which pre-compensates for ACES so they come out unchanged.
- `scene.fog` and the standard materials (Lambert, Toon, Basic) map to node materials automatically. Only `onBeforeCompile` patches and `ShaderMaterial`s needed porting.
- Derivatives (`dFdx`) must not sit inside a branch in WGSL. The soil fleck samples with explicit gradients every pixel and blends by a mask.

**Done when:** the island looks the same or better at noon, with no fps loss.

### Phase 2: Soft corners in the game

- [x] Bake occlusion per placed object when it is placed or moved, against nearby objects, houses and a ground patch (`softcorners.js`).
- [x] Cache bakes by signature in IndexedDB (`bakecache.js`), so a reload does not rebake.
- [x] Bake house walls and floors after a house settles (1.5 s), cancelling stale bakes.
- [ ] Bake in a worker if main-thread slices cause hitches. Not needed yet; check on a phone.
- [ ] Shared plant bake (`bakeShared` is written, not yet hooked to `scenery.js`). Toon items (rocks, starters) are skipped.
- [ ] Check on a phone: bake time, hitches, and the House edge (.5 m) and vertex limit (40k).

**Done when:** placing furniture shows soft contact shading within a second, on a phone.

### Phase 3: Light sources

- [x] Record schema (first cut): `record.light = {kind, color, intensity, schedule}`, saved with the island. `glow` and `anchor` come later.
- [x] Kinds: lamp, fire (flicker), glow (wide, soft), strip (low, soft) and screen (cool, shimmer).
- [x] Fixed light pool (high 16, medium 8, low 4), assigned by brightness and distance, with fades (`lights.js`).
- [x] Placement: anchor from the object's own height, pushed out of wall boxes (no hot circles).
- [x] Light controls in the object panel: schedule, color, strength. Kind and glow are not there yet.
- [x] Schedules: always, night, off. A temporary Day/Dusk/Night button (`daylight.js`) stands in for Phase 5.

**Done when:** you can select any object, make it a light, and see it light the room in its own color.

### Phase 4: Post chain in the game

- [x] Desktop (High tier): screen AO, bloom, grade, vignette, light shafts and tilt-shift run through the post chain (`gamepost.js`), and strengthen at night. Edges are left off to keep the look.
- [x] Phones: soft vignette, a flat multiply tint (warm at low sun, cool at night) and a night exposure lift (`vignette.js`). Emissive-only glow is not done.

### Phase 5: Time of day and atmosphere

- [x] Atmosphere state: time, cycle on/off and day length (10 s to 1 h in code; 5, 2 or 1 min in the panel). No game mode yet.
- [x] Keyframes by sun height: night, twilight, golden, day.
- [x] Sky dome: gradient, sun disk and halo, horizon glow, moon, stars.
- [x] One shadow-casting sky light that hands off from sun to moon.
- [x] Camera-following sun shadow map (2048, 140 m wide) with texel snapping. Not checked while walking on a real GPU.
- [x] Fog: distance fog plus a low ground mist, warmed toward a low sun (`fogNode` in `atmosphere.js`). Checked on WebGL2 only.
- [x] Ocean and pond tint toward the low sun and sparkle more at dusk and dawn, with a glitter path under the sun or moon. The sun and moon cross the sky on an arc.

**Done when:** scrubbing the time moves everything together, and dawn and dusk look their best.

### Phase 6: Windows and rooms

- [x] Window glass glows at night when lamps inside are on (not checked up close yet).
- [~] Daylight through windows: High uses the sun shadow. Phones get one spot light outside the nearest sunny window (`lights.js`). Runs without errors; the beam was not clearly seen in headless.
- [~] Indoor lights are 30% as strong when you stand outside that house. High tier: one lamp casts real shadows, so walls block it. Medium and low: range capped at 5 m, so some light can still leak. Not checked on a phone.
- [x] Cutaway: walls facing the camera lower smoothly when you are inside.

### Phase 7: Moods and authoring

- [x] Mood presets (Natural, Golden, Dreamy, Misty, Moonlit): plain data, saved, blended over 2.5 s (`atmosphere-moods.js`).
- [x] Sky panel: time scrubber, day length, mood chips, mood and light strength sliders (`skypanel.js`).
- [x] Scene save key: `elsewhere-atmosphere-v1`.

### Phase 8: Polish

- [x] Light shafts toward a low sun (desktop, High). Sun position on screen is checked on WebGL2 only; WebGPU may need a flip.
- [x] Tilt-shift softening at the top and bottom of the screen (desktop, High).
- [x] Fireflies at night, dust motes in low sun (`fireflies.js`), embers rising from lit fires (`embers.js`, not seen clearly in headless).
- [x] Water glitter path under the sun or moon (ocean and ponds).

## Risks

- **Baked occlusion cost.** Big rooms mean many points to bake. Mitigations: per-object bakes, caching, a worker, fewer rays on phones.
- **Light through walls.** Lights without shadows pass through walls. Mitigations: short ranges, per-house pool gating.
- **Screen-space flicker** at screen edges (GTAO, edges). Temporal smoothing if needed.
- **Over-normalized color.** Palette strength needs a slider so models do not all look alike.
- **TSL is still moving.** three renames TSL helpers between releases. Pin the vendored version and re-check on any upgrade.
- **WebGPU on phones is young.** Drivers vary. The WebGL2 fallback and the crash guard stay in place.

## Files

| Path | Purpose |
| --- | --- |
| `look-test.html`, `look-test.css`, `look/` | The look test page |
| `lighting/tiers.js` | Tier choice, crash guard |
| `lighting/palette.js` | Color normalization |
| `lighting/materials.js` | Crafted and flat materials, shared uniforms, occlusion shader patch |
| `lighting/occlusion.js` | Per-vertex occlusion bake (CPU, BVH) |
| `lighting/emitters.js` | Lamp, string light and screen rigs, bounce lights |
| `lighting/post.js` | Render pipeline: screen AO, edges, bloom on High; grade on all tiers |
| `lighting/environment.js` | Gradient sky reflections |
| `lighting/moods.js` | Mood presets |
| `lighting/engine.js` | WebGPU or WebGL2 choice |
| `vendor/three-r187/` | three.js r187 (WebGPU build) and the addons the look test uses |
| `postprocessing/`, `shaders/`, `math/`, `modifiers/`, `controls/` | three.js r170 addons for the game, unchanged |
| `vendor/three-mesh-bvh/` | Fast raycasts for the bake (MIT) |
