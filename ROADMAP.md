# Elsewhere roadmap

Build a beautiful island that feels personal, invites exploration and gives players a reason to visit each other.

**Next up — one furnished room.** Put a wooden table, fabric chair, metal lamp, glass window and screen together. Capture the current game at noon, sunset and night. Improve the materials first, then the light sources. Use the same room and camera to judge each change on a phone and desktop.

The seven game phases below are proposed work in recommended order. Unchecked items are open. The [lighting implementation notes](#lighting-implementation-notes) retain the original engineering phases and test results. Their numbering is local to lighting.

| Phase | First playable milestone | Depends on |
| --- | --- | --- |
| [1. Visual polish](#1-visual-polish) | A furnished room that looks convincing across the day | Current renderer and editor |
| [2. World building](#2-world-building) | Shape a hill, lay a path and build a house | Versioned island saves |
| [3. Customization](#3-customization) | Restyle a room and dress an avatar | Material slots and per-instance saves |
| [4. Interactive objects](#4-interactive-objects) | Wire a switch to a door and lights | Stable object IDs and undo |
| [5. Social play](#5-social-play) | Visit a friend's published island and knock | Accounts, permissions and island snapshots |
| [6. Bazaar](#6-bazaar) | Collect a creator's model and place it at home | Identity, publication and asset storage |
| [7. Living worlds](#7-living-worlds) | A pet follows you home and an NPC follows a routine | Traversal, events and persistent state |

**Work that can overlap.** Start the save migration while the room is being tuned. Weather can ship independently of building tools. Test pet movement locally once terrain and doors work. Bazaar integration can wait until the social features are ready.

## 1. Visual polish

The [Phase 1 guide](docs/phase-one.md) has the fixture controls, comparison scenes and device sign-off steps.

### 1.1 Establish a visual and performance baseline

The [baseline guide](docs/visual-baseline/README.md) has the scene links, graphics probe, captures and device checklist.

- [x] Save three repeatable scenes with fixed camera poses and times. Use a cozy lamp-lit room, a neon storefront and a tree-lined shoreline. Include a second room behind a closed wall to expose light leaks.
- [x] Compare the game with `look-test.html` in a repeatable software run. Keep captures, frame times, startup, bake timings and recovery results together.
- [ ] Check Pixel 10 Chrome and the in-app browser on Medium and Low, plus desktop High. Compare WebGPU with WebGL2 where supported. Isolate shadow maps and full-screen effects in the device probe before enabling more phone effects.
- [ ] Check sun shaft alignment, shadow stability while walking, fog, pond glitter, window beams, glowing panes, embers, dust and sky controls. Verify manual recovery and a lower tier after graphics loss.

**Ready when** each scene has comparable captures and a recorded performance baseline. Proposed targets are 30 fps on Medium and 60 fps on High during a repeatable walk. Record misses separately from visual defects.

### 1.2 Bring material definition into the game

- [x] Replace the blanket Lambert conversion in `index.html` for catalog models with a shared material factory in `lighting/materials.js`. Preserve maps, vertex colors, alpha, sidedness, emissive channels and baked occlusion.
- [x] Define named finishes for fabric, wood, painted surfaces, polished tile, metal, glass and displays. Prefer explicit asset metadata, then known material names, with a matte fallback for unknown parts.
- [x] Enable environment reflections on High and tune cheaper fill lighting on lower tiers. Keep palette correction adjustable. Cache shared finishes and isolate edits to individual placements.
- [ ] Compare the same chair and lamp in the look test and game. Check transparent panes, foliage cutouts, dark fabrics, pale walls and gold hardware under all five moods.

Desktop pass (Medium, WebGPU): the furnished room was checked under all five moods. Golden and Dreamy washed furniture into one color, so their light tint and the phone screen tint were lowered. A potted plant and brass mirror stayed distinct under all five (`?baseline=room&extras=on`). In the look test, the paper floor lamp lit the room well. In the game its own frame shadowed it, which is now fixed. Tree cards under tinted moods, dark fabrics and phones are still open.

**Ready when** the materials are distinguishable under the same lamp, the original colors survive and loading an old island requires no asset edits.

### 1.3 Make each source match its fixture

- [x] Extend `record.light` with optional local anchors, direction, emitter shape, emitting material slots and independent glow intensity. Preserve existing schedules and values. Keep the current height estimate as a fallback for untagged assets.
- [x] Read bulb, shade and screen positions from named mesh bounds or asset metadata. Add a draggable anchor preview and reset action in Furnish.
- [ ] Compare rotated, lifted and scaled fixtures across the device matrix. Duplicate, undo and anchor reload have a software smoke check.
- [x] Add bulb and ring options alongside lamp, fire, glow, strip and screen. Distribute samples along strips and rings within the tier budget. Give screens a forward wash. Separate surface brightness from the amount of light reaching furniture.
- [x] Keep glow optional, especially around TVs and rings. Add custom colors, a continuous dimmer and a live night preview. Test a candle, TV, pendant, mirror and string lights together.
- [x] Use room membership and openings to limit spill through closed walls.
- [ ] Compare the adjoining rooms, open door, upstairs lamp and exterior window on the device matrix.

Desktop pass (Medium, WebGPU): the adjoining rooms, open door and upstairs window looked right. The outside test view now has an upstairs window, because the ground hid the lower floor.

**Ready when** a rotated screen lights the chair in front of it, switching glow off preserves that light, and the adjacent closed room stays dark.

### 1.4 Add indirect light and finish the image

- [x] Sample nearby floor and wall colors for a restrained bounce contribution. Start with one warm lamp. Limit its reach to the room, fade changes and cap energy so white surfaces retain detail.
- [x] Compare floor contact shading with wall corners and furniture seams. Try a soft wall treatment without reintroducing bake streaks. Connect shared plant bakes to instanced scenery and check distant portraits.
- [x] Tune the existing High stack in order — exposure, ambient occlusion, color grade, bloom, vignette, shafts and tilt-shift. Try the disabled edge highlights at low strength. Check thin rails and moving foliage for shimmer.
- [x] Prototype selective bloom on capable phones behind a quality option. Keep the direct rendering path available. Reject halos around large displays, blown-out bulbs and effects that exceed the measured budget.
- [x] Add editable mood copies, named save/load, blending strength and reset. Include cozy and neon night examples. Keep time, weather and mood independently adjustable.

**Ready when** the reference room keeps shadow detail, warm pools of light and readable edges in motion. Keep each optional effect only if side-by-side captures show a benefit.

### 1.5 Keep editing responsive

- [x] Move geometry splitting and ray work into a worker, discard superseded results and retain the sliced fallback.
- [ ] Profile placement, dragging and house rebuilds on the device matrix.
- [x] Add a crowded street fixture with a fixed walk, visible-room priority, faded slot handoffs and light-pool measurements.
- [ ] Compare visible light loss on hardware and prototype clustered lighting if the pool drops important sources.
- [ ] Repeat the route with a cold cache, a warm cache and repeated edits. Track frame spikes, memory growth and stale shadows. Retain the fixed pool as a fallback.

Desktop pass (Medium, WebGPU, 640 px wide): the crowded street walk averaged 29 fps with a 59 ms worst frame. 27 light samples shared 8 pool lights, so clustered lighting waits for a hardware judgment. A first room load stalled for about 10 seconds before shading could finish, probably on shader compiling. Editing was timed as main-thread blocking, on the same desktop: a wall draw, undo or redo blocked for 125–191 ms, selecting a lantern for up to 77 ms, dropping it after a drag for 58 ms, and duplicating it for under 50 ms. Frame rates while dragging were not measured.

**Ready when** furniture can move continuously, cached islands reopen correctly and a crowded street has no abrupt light changes during the test walk.

### 1.6 Bring the outdoors to life

- [x] Drive foliage, grass and clouds from shared wind direction and strength. Keep trunks rooted, vary branch motion and fade movement with distance. Match tree portraits to nearby geometry.
- [x] Add small groups of butterflies by day and drifting leaves near trees. Reuse particle budgets with fireflies, dust and embers. Offer reduced motion.
- [x] Start weather with clear skies, overcast and rain. Blend cloud cover, fog, shadows, surface wetness, puddles and sound. Use room and roof data to keep rain outside.
- [x] Follow with thunderstorms, optional lightning flashes, snow and seasonal foliage palettes. Save weather overrides separately from permanent terrain and player colors.
- [x] Let lanterns and streetlights cast warm pools onto nearby water at night. The ocean, pond and stream materials are unlit (`landscape.js`), so `lights.js` feeds them up to six lit outdoor lamps near water as shared uniforms. The count is fixed, so shaders never recompile. Device and frame-time checks are still to do.

**Ready when** a clear afternoon can turn into rain and back without a lighting jump, indoor particles or persistent changes to painted objects.

### 1.7 Finish action effects (before v1)

The [VFX guide](docs/vfx-system.md) covers the pooled engine and its hooks.

- [ ] Make jump takeoff and footstep dust visible at the normal Play camera. On 2026-12-14 only landing dust could be seen.
- [ ] Check wall, furniture and delete dust in motion. It is still close to its first size and may also be too faint.
- [ ] Settle final sizes, opacity and lifetimes. Footstep and jump values already exceed the first targets (0.18–0.25 footstep opacity, 150–260 ms).
- [ ] Check the effects under Dreamy and Moonlit fog, on Medium and High, on WebGL2 and on a phone.
- [ ] Trace the bright dot left for a few seconds after deleting a lamp.
- [ ] On Low, reduce wall puffs to about half of High, and put dust for wall-mounted items somewhere sensible.

**Ready when** every action effect can be seen in motion on a phone and desktop without looking like a flash.

## 2. World building

### 2.1 Protect existing islands

- [ ] Define a versioned island snapshot containing seed, terrain edits, structures, placed objects, atmosphere and stable IDs. Migrate `elsewhere-v1`, `elsewhere.homes.1` and `elsewhere-atmosphere-v1` from copies. Keep the originals until the new save reloads successfully.
- [ ] Add local export, validated import and recovery from a previous save. Give walls, doors and future interactive targets stable IDs. Group each drag or brush stroke into one undoable action.

**Ready when** a furnished multi-storey home survives migration, export, import and a failed write with its lights and placements intact.

### 2.2 Sculpt land and lay paths

- [ ] Add raise, lower, flatten, smooth and restore brushes with radius, strength, height preview and touch controls. Store changes relative to the generated terrain.
- [ ] Update affected terrain, shoreline, pond edges, collision, camera clearance and object heights together. Preview conflicts under buildings and allow cancel before committing.
- [ ] Draw paths with endpoints, width, curves and surface choices such as dirt, stone and planks. Fit slopes, join intersections and keep thresholds walkable.

**Ready when** a player can flatten a hill, connect the beach to the front door, walk the route and undo the changes without floating props or buried stairs.

### 2.3 Landscape and expand construction

- [ ] Add plant scatter, selective erase, density and scale variation. Respect paths, houses and protected player placements. Preview the same distribution that will be saved.
- [ ] Extend the existing wall, roof, window and stair tools with snapping guides, room dimensions, copy, multi-select and group movement. Add porches, railings, decks and fences.
- [ ] Rebuild only affected rooms and refresh cutaways, window lighting, collision and occlusion after edits. Preserve attached furniture or warn before detaching it.

**Ready when** a player can build a two-storey cottage with a porch and garden on a phone, furnish it, reload and walk both floors.

## 3. Customization

### 3.1 Restyle furniture and buildings

- [ ] Expose named material slots such as upholstery, frame, hardware and trim. Add swatches, custom colors, recent colors, finish selectors and reset per slot.
- [ ] Add repeatable patterns with scale and rotation controls where UVs allow. Support optional model parts and safe variants from asset metadata. Store only overrides on each placement.
- [ ] Add copy/paste style and saved palettes. Show a live preview with cancel, undo and a neutral lighting preview for matching colors.

**Ready when** two copies of one chair can use different fabrics and frames after reload, while the catalog original stays unchanged.

### 3.2 Personalize the player

Follow the [avatar and wardrobe implementation plan](docs/avatar-wardrobe.md) in order. The first playable milestone is walking around the island in Track. Its profile can ship independently of furniture styling and island save migration.

- [x] Stage [six rigged presets, their catalog and the editable wardrobe](avatars/README.md). These assets are available for integration.
- [x] **Wardrobe preview.** Walk up to a placed dresser or wardrobe and tap it to open a full-screen fitting room. Drag to turn the model and use the back button to return to play.
- [x] **A · Player replacement.** Mount Track under the waist pivot. Preserve the current controller, fallback player, map marker and camera. Animate idle, walking, Jump, Flip and Boost.
- [x] **B · Wardrobe (mixing).** Mix tops, bottoms, footwear, optional gloves, fringes and hairstyles on one skeleton. The fitted base stays. Accessory anchors remain open.
- [x] **C · Appearance.** Customize skin, hair and iris colors, choose an eye shape and adjust tilt. The player and preview blink. Dye individual garment materials.
- [x] **D · Fitting room.** Turn and zoom the preview, undo edits, apply or discard changes and save named looks independently of island data. Recover from missing pieces with the Track outfit.
- [x] **E · Proportions.** Use the existing fitted morphs for body and face sliders across equipped pieces. All styles remain available to every body. Endpoint checks during movement are tracked in the release pass.
- [ ] **F · Release and visits.** Measure phone performance and check motion, lighting and reloads. Carry the same profile into Phase 5 visits.

**Ready when** a player can save a mixed look, restart and complete the same movement route without a change in collision or camera height. Verify cross-island continuity when visits ship.

## 4. Interactive objects

### 4.1 Connect actions without code

- [ ] Give objects a list of supported events and actions. Start with tap, enter area, time of day and timer events, plus open, close, toggle light and play sound actions.
- [ ] Build a touch-friendly event → condition → action editor with a target picker, highlighted connections and a test button. Start with a lever controlling a remote door and two lamps.
- [ ] Persist links by ID. Define behavior for renamed, copied and deleted targets. Show broken connections and allow repair or undo. Separate initial settings from live state.

**Ready when** a player can wire, test, save and reopen a working switch without writing code.

### 4.2 Add rules and visitor interactions

- [ ] Add owner-only locks, knock events, cooldowns, delays, counters and simple conditions. Preview owner and guest behavior locally before connecting notifications.
- [ ] Limit event chains and timer counts. Stop loops with a readable error and show the last actions in a debug view. Keep shared creations limited to supported actions.

**Ready when** a visitor can knock but cannot bypass a lock, and an accidental loop stops without freezing the island.

## 5. Social play

### 5.1 Publish and visit

- [ ] Add identity, island ownership, private drafts, cloud backup and revision history. Keep offline building available and handle conflicting edits without silently replacing a save.
- [ ] Publish a read-only snapshot with a cover photo, spawn point and visibility setting. Start with private, friends and public. Validate permissions on the server.
- [ ] Load a friend's island from a link with asset progress, missing-item placeholders, safe spawn and a return-home action. Keep guest changes temporary unless the owner allows an action.

**Ready when** two accounts can publish, visit and return home while unpublished edits and private islands remain inaccessible to guests.

### 5.2 Friends, discovery and live visits

- [ ] Add friend requests, favorites, public island browsing and random visits. Exclude blocked, private and unavailable islands. Include mute, report and block controls.
- [ ] Deliver opt-in knock notifications with cooldowns. Let the owner grant or revoke entry. Check permissions again when an invitation is used.
- [ ] After snapshot visits work, add live presence, movement interpolation, shared door and light state, reconnect and visitor limits. Keep building owner-only initially.

**Ready when** friends can meet, knock, enter with permission and reconnect with matching door state. A blocked visitor cannot rejoin.

## 6. Bazaar

### 6.1 Creator publishing

- [ ] Start with a curated set of existing models. Define creator, asset ID, version, dimensions, pivot, tags, thumbnail, material slots, light anchors and reuse permissions.
- [ ] Add GLB upload to a private preview. Validate file size, geometry, textures, external references and supported features before publishing. Show scale beside the avatar and estimated phone cost.
- [ ] Add creator attribution, rights confirmation, reporting, review and removal. Keep published versions identifiable so updates cannot silently change existing builds.

**Ready when** a creator can preview and publish a lamp with working light anchors, while an unsupported upload gets an actionable error.

### 6.2 Collect and reuse

- [ ] Give creators an island storefront. Add search, filters, favorites, creator pages and a collection tab in Furnish. Start with free collection.
- [ ] Store versioned references, cache downloads and preserve attribution on placement. Offer explicit upgrades and a recoverable placeholder for missing or withdrawn assets.

**Ready when** a visitor can collect a lamp, place and recolor it at home, then reopen the island with creator credit and lighting intact.

## 7. Living worlds

### 7.1 Movement and companions

- [ ] Build walkable routes from terrain, floors, stairs, doors and obstacles. Refresh affected routes after building edits. Respect locked doors and provide recovery for stranded characters.
- [ ] Start with one pet that follows, waits, rests and returns home. Add naming, appearance, favorite spots and simple interactions. Save its home and current behavior.

**Ready when** the pet can follow from beach to bedroom, recover after furniture moves and stay out of locked rooms.

### 7.2 NPCs and daily life

- [ ] Add one resident with a home, destination and daily schedule. Let time, weather and accessible furniture influence walking, sitting, reading and sheltering.
- [ ] Expose arrival, greeting and activity events to the interaction editor. Add ambient activities gradually and let owners disable them.
- [ ] Simulate nearby characters in detail and update distant routines less often. Synchronize important state during live visits and check performance on the same phone route as Phase 1.

**Ready when** a resident completes a day, adapts to rain and a blocked path, and resumes after reload without duplicating characters or events.

## v2 considerations

- [ ] **Save conflict chooser UI:** Ask the player which copy to keep (or keep both as separate islands) on a 409 stale-revision rejection or local/cloud mismatch instead of letting the cloud copy win and tucking the local copy under `elsewhere.island.<id>.conflict`.

---

## Lighting implementation notes

The original engineering checklist below records earlier decisions and experiments. The game plan above tracks follow-up work. A checked implementation can still need device verification.

Goal: rooms and the island look like the cozy diorama references (soft corners, warm lamp pools, glowing string lights, calm color), using the flat-colored models we already have. Full effects on desktop, a lighter version on phones that still looks good, and nothing that crashes.

## Where we are

The main atmosphere features have merged. Device checks, visual tuning and feature gaps are tracked in game Phase 1 above.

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

These are the original visual targets. In the live game, imported furniture still uses Lambert shading. High enables the post chain with edges disabled. Medium uses one 256 px lamp shadow and no sun map. Low has no shadow maps. Both lower tiers render directly with a screen tint and vignette. The game currently caps pixel ratio at 1.5.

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

## Lighting engineering phases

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
- [x] Crafted material pipeline (PBR, matte, palette) for models. Tracked in game step 1.2.
- [x] Tree cards and grass follow time of day through the shared `skyLight` tint (`atmosphere.js`). Cards are still daylight portraits, tinted, not rebaked.

Lessons so far:
- WebGPURenderer tone maps the whole frame at the end, and ignores per-material `toneMapped:false`. Surfaces drawn as exact screen colors (water, ponds) go through `lighting/display.js`, which pre-compensates for ACES so they come out unchanged.
- `scene.fog` and the standard materials (Lambert, Toon, Basic) map to node materials automatically. Only `onBeforeCompile` patches and `ShaderMaterial`s needed porting.
- Derivatives (`dFdx`) must not sit inside a branch in WGSL. The soil fleck samples with explicit gradients every pixel and blends by a mask.

**Done when:** the island looks the same or better at noon, with no fps loss.

### Phase 2: Soft corners in the game

- [x] Bake occlusion per placed object when it is placed or moved, against nearby objects, houses and a ground patch (`softcorners.js`).
- [x] Cache bakes by signature in IndexedDB (`bakecache.js`), so a reload does not rebake.
- [x] Bake house floors with walls as blockers after a house settles (1.5 s), cancelling stale bakes.
- [x] Bake in a worker, with the sliced main-thread bake as a fallback (`bake-worker.js`, done in 1.5). Phone timing is still to check.
- [x] Shared plant bake, hooked to `scenery.js` (done in 1.4). Toon items (rocks, starters) are skipped.
- [ ] Check on a phone: bake time, hitches, and the House edge (.5 m) and vertex limit (40k).

**Done when:** placing furniture shows soft contact shading within a second, on a phone.

### Phase 3: Light sources

- [x] Record schema (first cut): `record.light = {kind, color, intensity, schedule}`, saved with the island. `glow` and `anchor` come later.
- [x] Kinds: lamp, fire (flicker), glow (wide, soft), strip (low, soft) and screen (cool, shimmer).
- [x] Fixed light pool (high 16, medium 8, low 4), assigned by brightness and distance, with fades (`lights.js`).
- [x] Placement: anchor from the object's own height, pushed out of wall boxes (no hot circles).
- [x] Light controls in the object panel: schedule, kind, color and strength. Independent glow is still open.
- [x] Schedules: always, night, off. The Sky panel now controls time.

**Done when:** you can select any object, make it a light, and see it light the room in its own color.

### Phase 4: Post chain in the game

- [x] Desktop (High tier): screen AO, bloom, grade, vignette, light shafts and tilt-shift run through the post chain (`gamepost.js`), and strengthen at night. Edges are left off to keep the look.
- [x] Phones: soft vignette, a flat multiply tint (warm at low sun, cool at night) and a night exposure lift (`vignette.js`). Emissive-only glow is not done.

### Phase 5: Time of day and atmosphere

- [x] Atmosphere state: time, cycle on/off and day length (Slow 1 h, Normal 24 min, Fast 5 min). No game mode yet.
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
- [~] Indoor lights are 30% as strong when you stand outside that house. High tier: one lamp casts real shadows, so walls block it. Medium also has one shadowed lamp. Low has none. Indoor range limits reduce leaks. Not checked on a phone.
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
| `gamepost.js`, `vignette.js` | In-game High effects and lightweight screen treatment |
| `vendor/three-mesh-bvh/` | Fast raycasts for the bake (MIT) |
