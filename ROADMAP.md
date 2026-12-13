# Lighting and atmosphere roadmap

Goal: rooms and the island look like the cozy diorama references (soft corners, warm lamp pools, glowing string lights, calm color), using the flat-colored models we already have. Full effects on desktop, a lighter version on phones that still looks good, and nothing that crashes.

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
- **Fixed light counts.** three.js recompiles every material when the light count changes. Lights come from a fixed pool and fade in and out.
- **One shared uniforms object.** Time of day, grade and occlusion strength update every material with no recompiles.
- **Never reload by ourselves.** A crash leaves a visible message and a manual Reload button. The next load drops one quality tier.
- **Phones first for risk, desktop first for beauty.** Anything that needs a render target is tier-gated until the device probe says it is safe.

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

### Gate A: renderer

Stay on WebGL2 (three r170) unless the probe and look test show one of these:
- The look needs more than about 16 lights in view.
- Screen-space bounce light (GI) is clearly worth it and only practical on WebGPU.
- WebGPU works on the target phones, including the in-app browser.

Moving means upgrading three and rewriting shaders in TSL. The `lighting/` split keeps that rewrite to the shader parts.

### Phase 1: Foundation in the game

- [ ] Move tier choice and the crash guard into `graphics.js`. Replace the touch-or-narrow phone check.
- [ ] Replace the Lambert conversion in `index.html` with the crafted material pipeline (PBR, matte by default, palette).
- [ ] Patch Toon, Lambert, ground (`soil.js`), grass (`meadow.js`) and tree cards (`scenery.js`) to read the shared uniforms.
- [ ] Bake tree cards under neutral light and tint them in the shader, so they follow time of day.

**Done when:** the island looks the same or better at noon, with no fps loss.

### Phase 2: Soft corners in the game

- [ ] Bake occlusion per placed object when it is placed or moved, only for nearby objects.
- [ ] Cache bakes by record id, so a reload does not rebake.
- [ ] Bake house walls and floors when a house changes.
- [ ] Bake in a worker if main-thread slices cause hitches.

**Done when:** placing furniture shows soft contact shading within a second, on a phone.

### Phase 3: Light sources

- [ ] Record schema: `record.light = {kind, color, intensity, glow, schedule, anchor}`, saved with the island.
- [ ] Kinds: bulb, lamp, ring, strip, screen, fire. Recipes as in `lighting/emitters.js`.
- [ ] Fixed light pool (desktop 16, phone 8), assigned by brightness and distance, with fades.
- [ ] Placement solver: anchor from geometry, then short raycasts push lights off walls (no hot circles).
- [ ] Light section in the object panel: kind, color, strength, glow, schedule.
- [ ] Schedules: always, dusk to dawn, off.

**Done when:** you can select any object, make it a light, and see it light the room in its own color.

### Phase 4: Post chain in the game

- [ ] Desktop: GTAO, edges, bloom, grade, vignette, tuned with light strength.
- [ ] Phones: grade in the tone mapping step, vignette overlay, glow from bright emissive only (unless the probe clears bloom).

### Phase 5: Time of day and atmosphere

- [ ] Atmosphere state: time, cycle speed, mode (cycle, fixed, game).
- [ ] Keyframes by sun height: night, twilight, golden, day.
- [ ] Sky dome: gradient, sun disk and halo, horizon glow, moon, stars.
- [ ] One shadow-casting sky light that hands off from sun to moon.
- [ ] Camera-following shadow map with texel snapping.
- [ ] Height fog with warm tint toward the sun.
- [ ] Ocean and pond read sky colors, sun and moon glints, fog.

**Done when:** scrubbing the time moves everything together, and dawn and dusk look their best.

### Phase 6: Windows and rooms

- [ ] Window glass glows at night when lamps inside are on.
- [ ] Daylight through windows: real shadow on desktop, spot light on phones.
- [ ] Indoor lights only join the pool when the camera is in or near that house (stops light leaking through walls).
- [ ] Cutaway: walls facing the camera fade out.

### Phase 7: Moods and authoring

- [ ] Mood presets saved, loaded and blended (plain data, blended in linear color).
- [ ] Sky panel: time scrubber, cycle speed, mood chips, advanced sliders.
- [ ] Scene save key: `elsewhere-atmosphere-v1`.

### Phase 8: Polish

- [ ] Light shafts when the sun is low (desktop).
- [ ] Depth of field for the diorama feel (desktop).
- [ ] Particles: dust in light, embers, fireflies.
- [ ] Water glitter path toward a low sun.

## Risks

- **Baked occlusion cost.** Big rooms mean many points to bake. Mitigations: per-object bakes, caching, a worker, fewer rays on phones.
- **Light through walls.** Lights without shadows pass through walls. Mitigations: short ranges, per-house pool gating.
- **Screen-space flicker** at screen edges (GTAO, edges). Temporal smoothing if needed.
- **Over-normalized color.** Palette strength needs a slider so models do not all look alike.
- **Shader patches tie us to r170.** Re-check them on any three upgrade.

## Files

| Path | Purpose |
| --- | --- |
| `look-test.html`, `look-test.css`, `look/` | The look test page |
| `lighting/tiers.js` | Tier choice, crash guard |
| `lighting/palette.js` | Color normalization |
| `lighting/materials.js` | Crafted and flat materials, shared uniforms, occlusion shader patch |
| `lighting/occlusion.js` | Per-vertex occlusion bake (CPU, BVH) |
| `lighting/emitters.js` | Lamp, string light and screen rigs, bounce lights |
| `lighting/post.js` | Desktop post chain, phone in-material grade |
| `lighting/environment.js` | Gradient sky reflections |
| `lighting/moods.js` | Mood presets |
| `postprocessing/`, `shaders/`, `math/`, `modifiers/`, `controls/` | three.js r170 addons, unchanged |
| `vendor/three-mesh-bvh/` | Fast raycasts for the bake (MIT) |
