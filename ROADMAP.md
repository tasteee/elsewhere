# Elsewhere roadmap

**V1 is a solo builder where you can live in what you make.** Choose a shore, build a home, sit by a window in the rain and come back to find everything where you left it. Visiting friends and sharing creations come later.

**Start with one furnished room.** Put a wooden table, fabric chair, metal lamp, glass window and screen together. Capture noon, sunset and night from the same camera. Compare the materials first, then the lights, on a phone and desktop. In parallel, test [save migration](#21-protect-existing-islands) on copies of existing homes.

**Already in the game.** [Google sign-in, the island gallery, renaming, visibility and local-first cloud sync](TODO.md) are implemented. Verify recovery in a second browser and after closing a tab mid-edit. Public visibility alone does not provide playable visits. See [V2 save choices](#v2-considerations) for conflicting edits.

## Find the work

| Phase | First playable result | When | Needs first |
| --- | --- | --- | --- |
| [1. Visual polish](#1-visual-polish) | The same room looks good all day and edits feel smooth. | V1 | Current renderer and editor |
| [2. World building](#2-world-building) | Shape a hill, lay a path and build a house. | V1 core | Versioned island saves |
| [3. Customization](#3-customization) | Restyle a room and dress your character. | V1 | Verified parts and separate saves for each copy |
| [4. Interactive objects](#4-interactive-objects) | Sit down and change the lighting with a switch. | V1 core | Stable object IDs and undo |
| [5. Social play](#5-social-play) | Visit a friend’s published island and knock. | After V1 | Accounts, permissions and saved island copies |
| [6. Bazaar](#6-bazaar) | Collect a creator’s model and place it at home. | After V1 | Identity, publishing and asset storage |
| [7. Living worlds](#7-living-worlds) | Watch wildlife at a pond and take a pet home. | Open | Habitats, movement and saved pet behavior |

**Jump to** [Wardrobe](#32-personalize-the-player) · [Catalog tool](#33-automated-catalog-analysis-tool) · [Scripting](#v2-discussion) · [First person](#v2-or-v3) · [Wearables and poses](#v2-or-later) · [Unscheduled ideas](#unscheduled-ideas) · [Lighting history](#lighting-implementation-notes)

- **Timing.** Phases group related work. Follow the [delivery queue](docs/island-design.md#delivery-queue) for build order across phases. V1 is the proposed solo target. “After V1” has no fixed version. “Open” leaves the release undecided. A prototype answers a question before anyone promises the full feature.
- **Impact.** High affects a core activity, safety or many systems. Medium improves a particular activity. Small adds a finishing touch. These estimates describe player benefit. They say nothing about engineering effort.
- **Progress.** A check records the work described directly below it. An empty box is open. The two `[~]` markers mean partially verified. A working prototype may still need real-device checks. The [lighting record](#lighting-implementation-notes) preserves earlier results and can overlap current tasks. Count each result once.

## How to work on one task

1. **Pick one player action.** Read the section’s outcome and finish test, then the linked design. Check [confirmed decisions](docs/island-design.md#decisions), [open questions](docs/island-design.md#open-questions) and [what to explore next](docs/island-design.md#what-to-explore-next). Inspect the current implementation first. An open hardware check can mean the code already exists.
2. **Make the smallest playable change.** Start with one room, item or route. Follow [AGENTS.md](AGENTS.md) and [DESIGN.md](DESIGN.md). Keep Play for using objects. Enter Build, Furnish or Wardrobe explicitly to edit. On a phone, name the gesture, which control it replaces, how to cancel and where focus returns.
3. **Test the return trip.** Complete the action, interrupt it and retry. For edits, compare Cancel, one Undo, Redo and reload against the starting state. Check an old save and an untouched second item when relevant. Follow repository approval rules before changing save formats, public APIs, dependencies or deployment.
4. **Record proof.** Note the scene or seed, device and browser, exact steps, expected result, actual result and any gap. For graphics, add the engine, tier, matching captures and frame times. Label simulation separately from hardware. Leave a task open if its required check is missing.

Use the [island design and feature backlog](docs/island-design.md) for controls, edge cases and playtests. Weather can progress independently of construction. Test pet movement locally once terrain and doors work. Integrate the Bazaar after visits are ready.

## 1. Visual polish

**V1 target** · **High impact** — Walk from a sunlit garden into a warm room and see the weave of a chair beside a lamp. This is the first impression of every island. Start with one room and prove it stays smooth while editing.

[Baseline](#11-establish-a-visual-and-performance-baseline) · [Materials](#12-bring-material-definition-into-the-game) · [Lamps](#13-make-each-source-match-its-fixture) · [Finishing light](#14-add-indirect-light-and-finish-the-image) · [Speed](#15-keep-editing-responsive) · [Weather](#16-bring-the-outdoors-to-life) · [Action effects](#17-finish-action-effects-before-v1) · [Presets](#18-lighting-groups-and-presets)

The [Phase 1 guide](docs/phase-one.md) has the fixture controls, comparison scenes and device sign-off steps.

### 1.1 Establish a visual and performance baseline

**V1 foundation** · **High impact** — Players should see the same scene without sudden pauses on a phone. Repeating a fixed walk makes it possible to tell which change improved the picture and which slowed it down.

The [baseline guide](docs/visual-baseline/README.md) has the scene links, graphics probe, captures and device checklist.

- [x] **Save three places we can always come back to**

  Save three repeatable scenes with fixed camera poses and times. Use a cozy lamp-lit room, a neon storefront and a tree-lined shoreline. Include a second room behind a closed wall to expose light leaks.

- [x] **Measure how the game runs before changing it**

  Compare the game with `look-test.html` in a repeatable software run. Keep captures, frame times, startup, bake timings and recovery results together.

- [ ] **Check speed on a real phone and computer**

  Check Pixel 10 Chrome and the in-app browser on Medium and Low, plus desktop High. Compare WebGPU with WebGL2 where supported. Isolate shadow maps and full-screen effects in the device probe before enabling more phone effects. Record the browser, chosen engine, actual engine, tier and route with every result. Mark unsupported combinations separately from failures.

- [ ] **Walk around and look for missing or shaky effects**

  Check sun shaft alignment, shadow stability while walking, fog, pond glitter, window beams, glowing panes, embers, dust and sky controls. Verify manual recovery and a lower tier after graphics loss. Capture the first bad frame and the same view standing still so movement problems are easy to reproduce.

> **Ready when** each scene has comparable captures and a recorded performance baseline. Proposed targets are 30 fps on Medium and 60 fps on High during a repeatable walk. Record misses separately from visual defects.

### 1.2 Bring material definition into the game

**V1 target** · **High impact** — The wooden table, brass lamp and fabric chair should look different even when they share a color. One fix here improves furniture across the catalog.

- [x] **Keep each model’s original details**

  Replace the blanket Lambert conversion for [catalog models](src/lib/engine/islandData.ts) with a shared material factory in `lighting/materials.js`. Preserve maps, vertex colors, alpha, sidedness, emissive channels and baked occlusion.

- [x] **Make wood, fabric, glass and metal look different**

  Define named finishes for fabric, wood, painted surfaces, polished tile, metal, glass and displays. Prefer explicit asset metadata, then known material names, with a matte fallback for unknown parts.

- [x] **Keep shiny surfaces looking good on slower phones**

  Enable environment reflections on High and tune cheaper fill lighting on lower tiers. Keep palette correction adjustable. Cache shared finishes and isolate edits to individual placements.

- [ ] **Check how the same furniture looks in five kinds of light**

  Compare the same chair and lamp in the look test and game. Check transparent panes, foliage cutouts, dark fabrics, pale walls and gold hardware under all five moods. Match the camera, exposure and time first. If a finish looks wrong, compare its source color before changing the whole scene.

**Desktop pass (Medium, WebGPU).** The furnished room was checked under all five moods. Golden and Dreamy washed furniture into one color, so their light tint and the phone screen tint were lowered. A potted plant and brass mirror stayed distinct under all five (`?baseline=room&extras=on`). In the look test, the paper floor lamp lit the room well. In the game its own frame shadowed it, which is now fixed. Tree cards under tinted moods, dark fabrics and phones are still open.

> **Ready when** the materials are distinguishable under the same lamp, the original colors survive and loading an old island requires no asset edits.

### 1.3 Make each source match its fixture

**V1 target** · **High impact** — Turn a TV toward a chair and the chair catches the light. Correct placement lets players trust what they see as they decorate, even when a lamp hangs sideways.

- [x] **Remember where each lamp shines from**

  Extend `record.light` with optional local anchors, direction, emitter shape, emitting material slots and independent glow intensity. Preserve existing schedules and values. Keep the current height estimate as a fallback for untagged assets.

- [x] **Let players move the light back onto the bulb**

  Read bulb, shade and screen positions from named mesh bounds or asset metadata. Add a draggable anchor preview and reset action in Furnish.

- [ ] **Keep light in the right place when furniture moves**

  Compare rotated, lifted and scaled fixtures across the device matrix. Duplicate, undo and anchor reload have a software smoke check. Rotate the copy a quarter turn, lift it and resize it uniformly. Check the saved anchor against the visible bulb after each change.

- [x] **Make rings, screens and strips light their own shapes**

  Add bulb and ring options alongside lamp, fire, glow, strip and screen. Distribute samples along strips and rings within the tier budget. Give screens a forward wash. Separate surface brightness from the amount of light reaching furniture.

- [x] **Let players change color, brightness and glow separately**

  Keep glow optional, especially around TVs and rings. Add custom colors, a continuous dimmer and a live night preview. Test a candle, TV, pendant, mirror and string lights together.

- [x] **Keep lamp light inside closed rooms**

  Use room membership and openings to limit spill through closed walls.

- [ ] **Check where light goes when a door opens**

  Compare the adjoining rooms, open door, upstairs lamp and exterior window on the device matrix. Lock the camera and change one opening at a time. Look for spill above and below the lamp as well as next door.

**Desktop pass (Medium, WebGPU).** The adjoining rooms, open door and upstairs window looked right. The outside test view now has an upstairs window, because the ground hid the lower floor.

> **Ready when** a rotated screen lights the chair in front of it, switching glow off preserves that light, and the adjacent closed room stays dark.

### 1.4 Add indirect light and finish the image

**V1 target** · **Medium impact** — A warm floor softly colors the wall beside it, furniture feels grounded and a night scene keeps its detail. Compare one effect at a time so the base room still works with extras off.

- [x] **Let a little warm light bounce off walls and floors**

  Sample nearby floor and wall colors for a restrained bounce contribution. Start with one warm lamp. Limit its reach to the room, fade changes and cap energy so white surfaces retain detail.

- [x] **Make objects look like they touch the ground**

  Compare floor contact shading with wall corners and furniture seams. Try a soft wall treatment without reintroducing bake streaks. Connect shared plant bakes to instanced scenery and check distant portraits.

- [x] **Keep edges clear while the camera moves**

  Tune the existing High stack in order — exposure, ambient occlusion, color grade, bloom, vignette, shafts and tilt-shift. Try the disabled edge highlights at low strength. Check thin rails and moving foliage for shimmer.

- [x] **Try a soft glow around bright lights on phones**

  Prototype selective bloom on capable phones behind a quality option. Keep the direct rendering path available. Reject halos around large displays, blown-out bulbs and effects that exceed the measured budget.

- [x] **Let players save and blend their favorite lighting**

  Add editable mood copies, named save/load, blending strength and reset. Include cozy and neon night examples. Keep time, weather and mood independently adjustable.

> **Ready when** the reference room keeps shadow detail, warm pools of light and readable edges in motion. Keep each optional effect only if side-by-side captures show a benefit.

### 1.5 Keep editing responsive

**V1 foundation** · **High impact** — Drag a chair through a crowded house without freezing the camera or losing the light above it. A pause on every adjustment would make even a beautiful editor tiring to use.

- [x] **Keep the game moving while shadows update**

  Move geometry splitting and ray work into a worker, discard superseded results and retain the sliced fallback.

- [ ] **Find the edits that make the game pause**

  Profile placement, dragging and house rebuilds on the device matrix. Time the first visible response separately from the final shadow update. Keep a repeatable recording of the slowest gesture.

- [x] **Make a busy street we can test again and again**

  Add a crowded street fixture with a fixed walk, visible-room priority, faded slot handoffs and light-pool measurements.

- [ ] **Keep important lights on as players walk past**

  Compare visible light loss on hardware and prototype clustered lighting if the pool drops important sources. Record which fixture disappears, where the player stood and which light replaced it. Compare against the same route before changing how lights are chosen.

- [ ] **Check that editing stays smooth over time**

  Repeat the route with a cold cache, a warm cache and repeated edits. Track frame spikes, memory growth and stale shadows. Retain the fixed pool as a fallback. Reopen the island after the final edit and compare the shadows with the last saved state.

**Desktop pass (Medium, WebGPU, 640 px wide).** The crowded street walk averaged 29 fps with a 59 ms worst frame. 27 light samples shared 8 pool lights, so clustered lighting waits for a hardware judgment. A first room load stalled for about 10 seconds before shading could finish, probably on shader compiling. Editing was timed as main-thread blocking, on the same desktop: a wall draw, undo or redo blocked for 125–191 ms, selecting a lantern for up to 77 ms, dropping it after a drag for 58 ms, and duplicating it for under 50 ms. Frame rates while dragging were not measured.

> **Ready when** furniture can move continuously, cached islands reopen correctly and a crowded street has no abrupt light changes during the test walk.

### 1.6 Bring the outdoors to life

**V1 target** · **High impact** — Choose a storm that lasts forever, a changing season or a sunset that waits while you’re away. These choices shape every return visit. Use the [clock and weather rules](docs/island-design.md#time-weather-and-seasons) for Hold, daily odds and seasonal changes.

- [ ] **Let owners choose what happens while they’re away**

  Pause island time, weather, seasons and plant growth when the last player leaves. Add a per-island **Keep time running** option and verify both behaviors with the [return test](docs/island-design.md#clock-and-calendar). Try default pause, opt-in catch-up and a frozen clock. Reopening twice must never apply the same elapsed time twice.

- [x] **Make trees, grass and clouds share the same breeze**

  Drive foliage, grass and clouds from shared wind direction and strength. Keep trunks rooted, vary branch motion and fade movement with distance. Match tree portraits to nearby geometry.

- [x] **Add butterflies and drifting leaves**

  Add small groups of butterflies by day and drifting leaves near trees. Reuse particle budgets with fireflies, dust and embers. Offer reduced motion.

- [x] **Let clear skies turn slowly into rain**

  Start weather with clear skies, overcast and rain. Blend cloud cover, fog, shadows, surface wetness, puddles and sound. Use room and roof data to keep rain outside.

- [x] **Add storms, snow and seasonal colors**

  Follow with thunderstorms, optional lightning flashes, snow and seasonal foliage palettes. Save weather overrides separately from permanent terrain and player colors.

- [x] **Let lanterns light up nearby water at night**

  Let lanterns and streetlights cast warm pools onto nearby water at night. The ocean, pond and stream materials are unlit (`landscape.js`), so `lights.js` feeds them up to six lit outdoor lamps near water as shared uniforms. The count is fixed, so shaders never recompile. Device and frame-time checks are still to do. Compare a dark pond with the lamp on and off. Check a shoreline and a stream on a phone.

- [ ] **Let players paint a sunset or create northern lights**

  Extend [sky editing](docs/island-design.md#sky-editing-and-weather-detail) with separate fog and haze controls, editable gradients, sunset color and duration, and aurora palettes and motion. Preview dusk and night without advancing simulation. Cancel the preview and confirm the island returns to its original time, weather and colors.

- [ ] **Keep rain and snow smooth on slower phones**

  Split weather detail by device. Keep Low free of puddles, pane droplets and snow coating. Compare bounded cosmetic cover on Medium and High with flurries alone. No physical accumulation. Measure rain-facing glass, shelter and frame cost. Compare a sheltered doorway with exposed ground on the same frame. Cosmetic cover must leave walking and saved heights unchanged.

- [ ] **Let lightning flash through windows safely**

  Carry optional lightning through windows into interiors on all tiers. Test a closed pane, a windowless room and a basement. Honor reduced motion and flash opt-out for sky and indirect light. Keep thunder independent. Turn flashes off mid-storm and check reflections and nearby walls for any remaining flash.

> **Ready when** a clear afternoon can turn into rain and back without a lighting jump, indoor particles or persistent changes to painted objects.

### 1.7 Finish action effects (before v1)

**V1 target** · **Medium impact** — A small puff of dust helps players see when their feet land or a wall goes up. Test one action at a time at normal camera distance. Keep the result gentle with reduced motion enabled.

The [VFX guide](docs/vfx-system.md) covers the pooled engine and its hooks.

- [ ] **Show a little dust when walking and jumping**

  Make jump takeoff and footstep dust visible at the normal Play camera. On 2026-12-14 only landing dust could be seen.
- [ ] **Check the dust from building and removing things**

  Check wall, furniture and delete dust in motion. It is still close to its first size and may also be too faint.
- [ ] **Make each puff gentle and short**

  Settle final sizes, opacity and lifetimes. Footstep and jump values already exceed the first targets (0.18–0.25 footstep opacity, 150–260 ms).
- [ ] **Check that dust stays visible in fog**

  Check the effects under Dreamy and Moonlit fog, on Medium and High, on WebGL2 and on a phone.
- [ ] **Find the bright dot left by a removed lamp**

  Trace the bright dot left for a few seconds after deleting a lamp.
- [ ] **Use less dust on slower phones**

  On Low, reduce wall puffs to about half of High, and put dust for wall-mounted items somewhere sensible.

> **Ready when** every action effect can be seen in motion on a phone and desktop without looking like a flash.

### 1.8 Lighting groups and presets

**V1 target** · **Medium impact** — Make a fluorescent lounge, then turn it back into a reading nook with one tap. Explicit groups work outdoors and survive remodeling. Start with two lamps and a switch before adding room shortcuts.

- [ ] **Let ordinary furniture glow**

  Add [surface glow on ordinary furniture](docs/island-design.md#glow-on-ordinary-furniture) using verified part bindings from 3.3. Preserve patterns and use no local light slot until spill is enabled. Test the fluorescent sofa with bloom off. Compare two identical sofas side by side. Only the selected fabric should change.

- [ ] **Let players choose which lights work together**

  Build [named groups and presets](docs/island-design.md#lighting-groups-and-presets) in Furnish. Start with explicit membership by placement and part. Preview room and building shortcuts where available. Include outdoor and open-plan groups. Start with two lamps in an open room and one outside. Show exactly which lights the next tap will include or remove.

- [ ] **Change the whole mood with one switch**

  Save power, brightness, color, glow, spill and transition duration. Recall from a switch or the proposed World Studio → Lighting panel without a script. Keep live adjustments separate from saved looks. Test overlaps, interrupted fades, scheduled changes, renovations, undo and reload. Recall Reading halfway through the fade to Sleep. The latest choice should finish cleanly without overwriting either preset.

> **Ready when** one owner can switch just the lounge from Reading to Blacklight and the whole house to Sleep. Removing a wall leaves both groups intact. The sofa remains usable in Play.

---

## 2. World building

**V1 core, selected extensions later** · **High impact** — Pick a shoreline, shape the hill and build a house you can walk through. Protect existing saves first. Try caves, islands connected by water and taller buildings separately before setting limits.

[Saves](#21-protect-existing-islands) · [Terrain](#22-sculpt-land-and-lay-paths) · [Construction](#23-landscape-and-expand-construction) · [New islands](#24-create-and-preview-an-island) · [Caves](#25-carve-caves-and-build-underground) · [Swimming](#26-swim-dive-and-build-underwater) · [Gardens](#27-gardens-water-features-and-decorative-effects)

### 2.1 Protect existing islands

**V1 foundation** · **High impact** — Players can keep years of building work through an update, a failed save or a move to another device. Use copies of real save formats before changing terrain or object identity.

- [ ] **Bring old islands forward without losing anything**

  Define a versioned island snapshot containing seed, terrain edits, structures, placed objects, atmosphere and stable IDs. Migrate `elsewhere-v1`, `elsewhere.homes.1` and `elsewhere-atmosphere-v1` from copies. Keep the originals until the new save reloads successfully. Try an incomplete save as well as a valid one. Compare object counts, identifiers and transforms before replacing any copy.

- [ ] **Let players back up, restore and undo safely**

  Add local export, validated import and recovery from a previous save. Give walls, doors and future interactive targets stable IDs. Group each drag or brush stroke into one undoable action. Import the same backup twice. Check for duplicate houses and broken references. Interrupt a write and reopen the last working version.

> **Ready when** a furnished multi-storey home survives migration, export, import and a failed write with its lights and placements intact.

### 2.2 Sculpt land and lay paths

**V1 candidate, terrain and water timing open** · **High impact** — Level a site, paint the bank and walk a winding path home. Ground changes affect every object above or below them. Start with one dry hillside before editing connected water.

Follow the [terrain and water design](docs/island-design.md#terraforming-and-underground-homes). Retain the stepped grass and soil edges around the existing pond. Prototype underground clearance alongside surface editing.

- [ ] **Let players shape the ground with a brush**

  Add raise, lower, flatten, smooth and restore brushes with radius, strength, height preview and touch controls. Store changes relative to the generated terrain. Sample a target height once at the start of Flatten so dragging uphill keeps a level terrace. Restore against the original seed.

- [ ] **Carve cliffs and paint the sides of hills**

  Cut cliffs and grade mountain trails. Paint grass, sand, moss, dirt, gravel and stone on tops or exposed faces. Keep a whole stroke undoable. Drag across the top edge of a cliff. Preview the affected faces before painting so the hidden side stays unchanged.

- [ ] **Make ponds, rivers and waterfalls**

  Dig and fill ponds and lakes, draw rivers and create waterfalls. Preview spill points and protect underground rooms. Show the first place water would escape. Cancel a fill near a basement and check both the waterline and the basement floor.

- [ ] **Let players redraw the coast**

  Extend the coast, cut an inlet or raise a new island offshore. Refresh the map, foam, water boundaries and crossing routes together. Raise a small island and compare the shore in Map and Play. Undo, redo and reload. Check that both views still agree.

- [ ] **Warn before the ground moves under a house**

  Update affected terrain, shoreline, pond edges, collision, camera clearance and object heights together. Preview conflicts under buildings and allow cancel before committing. Try raising land under one stair. Cancel must restore the old route and all attached pieces together.

- [x] **Draw a path from the shore to the front door**

  Draw paths with endpoints, width, curves and surface choices such as dirt, stone and planks. Fit slopes, join intersections and keep thresholds walkable. Walk across a bend, a junction and a sloped step. Drag both endpoints on a phone and undo the last bend.

> **Ready when** a player can flatten a hill, connect the beach to the front door, walk the route and undo the changes without floating props or buried stairs.

### 2.3 Landscape and expand construction

**V1 cottage, relocation later** · **High impact** — Build a home with a bay window, loft and porch using one phone. Get the first two floors right before testing the height limit. Moving a whole building follows the solo release in the delivery queue.

- [~] **Make it easy to look around without drawing a wall**

  Adopt the [Build touch rules](DESIGN.md). One finger orbits, two pan, pinch zooms. With Walls active, hold about 380–400 ms to draw or use Two taps. Implemented in [studio.js](src/lib/engine/studio.js); real-phone hardware check still open.

- [x] **Paint a grove and still move one tree**

  Build a [vegetation brush](docs/island-design.md#paint-ground-or-brush-in-a-grove) with stable preview, selective erase, density, uniform size variation and single-stroke undo. Protect paths, water, houses, planted beds and manual placements. Keep individual trees editable in Furnish. Keep the preview seed fixed through release. Erase only brushed plants and confirm a hand-placed tree survives.

- [~] **Build slanted corners and walls of different heights**

  Add [straight diagonal walls](docs/island-design.md#walls-and-corners), `1.0 m` quarter-tile & point-by-point polygon floor slabs with diagonal edge wedges, half walls, low parapet curbs, per-storey ceiling heights (`3.2 m` / `4.0 m` / `4.8 m`), planar room detection (`faceA`/`faceB` independent finishes), freeform stairs without forced upper-floor duplication, and explicit storey controls. Software verified; real-phone hardware check still open.

- [x] **Build lofts, sunken rooms and porches**

  Add [split levels and lofts](docs/island-design.md#floors-lofts-and-outdoor-spaces), balconies, porches, decks, railings and fences. Keep existing levels intact when adding stairs. Walk from the lower floor up to the loft. Check stair openings, clearance below the loft and guardrails at exposed edges.

- [ ] **Find out how tall a house can safely be**

  Test a finite storey cap with 2, 6, 12 and 24 furnished levels. Treat 24 as a proposal until device checks and basement counting are settled. Record load time, memory, floor changes and the slowest edit for each height. Stop before risking a player save.

- [x] **Bring daylight in through the roof**

  Support [glass roofs and skylights](docs/island-design.md#roofs-and-daylight) on automatic roof shapes. Check light and rain shelter in cutaway view. Stand below a skylight during rain. Moving the camera to hide the roof must leave its shelter intact.

- [x] **Move a whole house with everything inside**

  Offer [free placement and whole-building movement](docs/island-design.md#creative-freedom-and-moving-a-building). Preserve furniture, IDs, attachments and lighting groups in a single undoable move. Preview the footprint at the new site. Cancel on a bad slope, then try level ground and verify the stairs, bulbs and wall mounts.

- [ ] **Keep nearby rooms working after a wall changes**

  Rebuild only affected rooms and refresh cutaways, window lighting, collision and occlusion after edits. Preserve attached furniture or warn before detaching it. Remove the wall supporting a lamp. Undo once and verify the lamp, its light and its switch act as they did before.

> **First milestone** — build a two-storey cottage with a diagonal bay, covered porch and loft on a phone. Furnish it, reload and walk both floors. Test taller buildings and relocation separately.

### 2.4 Create and preview an island

**V1 single island, multiple islands undecided** · **High impact** — Try different sizes, zoom in on a promising cove and arrive exactly there. This first choice sets the site for the entire build. Generate the preview and world from the same recipe.

Follow the [island creation plan](docs/island-design.md#island-creation). Start alongside save migration and preserve existing terrain.

- [ ] **Give each island a size and a repeatable map**

  Generate Small, Medium and Large maps from a seed and versioned settings. Fit hills, mountains, cliffs, ponds, lakes, streams and waterfalls around a dry start, clear building space and walkable routes. Generate the same recipe twice. Compare the coast, buildable patch and first walk from spawn, including on the smallest size.

- [ ] **Let players explore the map before they choose**

  Add a 2D preview with pan, zoom, arrival selection, reroll history and a shareable recipe. Verify the preview against the playable terrain. Pick a cove, reroll, go back and spawn there. Check the marker against visible landmarks and dry ground.

- [ ] **Pick the greenery and the weather for arrival**

  Offer Sparse, Balanced, Lush and Overgrown greenery plus optional starting season, time and weather. Changing the atmosphere preserves the map. Compare the same seed in two seasons. Check that the route to the building site remains open with Overgrown selected.

- [ ] **Try rocky shores, grassy banks and a sea cave**

  Prototype [mixed coastlines](docs/island-design.md#what-can-replace-a-sandy-beach) with rocky stretches, grassy banks and a walk-in sea cave. Test lighting, shelter, camera and collision above and below it. Walk the roof of the cave and its floor in the same test. Neither route should pull the camera to the other.

- [ ] **Try connecting two islands with a bridge or docks**

  Compare a single island with a [two-island layout](docs/island-design.md#one-home-across-several-islands). Test a bridge and paired docks before adding pilotable boats. Decide release timing after testing access and recovery. Remove the only crossing while on the far shore in a test copy. Prove a safe way back before offering this layout.

> **Ready when** a player can return to a previous roll, recognize the same cove on arrival and reach every playable landmass after a save and reload.

### 2.5 Carve caves and build underground

**Release open, prototype first** · **High impact** — Carve a home beneath a garden while keeping both usable. Stacked spaces change how the ground, camera and rooms work together. Test one chamber before expanding to tunnels.

[Underground homes](docs/island-design.md#carve-a-mountain-or-dig-a-basement) are part of the game design. Decide the release milestone after the [one-room performance experiment](docs/island-design.md#prototype-the-terrain-before-scaling-up).

- [ ] **Dig a room without removing the hill above it**

  Distinguish lowering an open pit from carving beneath intact ground. Test a local floor and ceiling representation without converting the island to a dense voxel volume. Use one footprint with a tree on top, a ceiling in the middle and a walkable floor below. Compare edit and reload cost with untouched ground.

- [ ] **Cut tunnels and add a way back up**

  Add cliff entrances, branching tunnels, chamber excavation, fill and stairs down from an existing floor. Preview rock thickness, headroom, exits and water conflicts. Try filling the last exit while standing inside. Warn before the edit traps a player or buries a staircase.

- [ ] **Use the same building tools below ground**

  Use the regular Build and Furnish tools underground. Add a section view, level-aware picking, safe camera transitions and attachment points on rock surfaces. Tap above and below the same spot in section view. Confirm that only objects on the active level can be selected.

- [ ] **Keep the cave dry and the world above it intact**

  Keep collision, shelter, sound and light aware of solid rock even in cutaway view. Preserve both levels through terrain edits, undo, export and reload. Hide the ceiling for editing during a storm. Check that rain, daylight and sound still respect the rock.

> **Ready when** a player can walk through a cliff door into a furnished bedroom under a tree, climb into a greenhouse above and return to the same dry room after reloading during a storm.

### 2.6 Swim, dive and build underwater

**Release open, prototype first** · **High impact** — Dive from a dock and walk into a dry room under the pond. Every shoreline needs a safe exit. Prove the water boundary before spending time on boats or large submerged homes.

Follow the [water design](docs/island-design.md#swimming-and-underwater-homes). Start with one pond and a dry room behind glass. Set release timing after the movement and rendering tests.

- [ ] **Let players swim, dive and climb out safely**

  Add wading, swimming, treading water, floating, diving and climbing out. Support swimming through waterfalls and safe recovery under a ledge. No drowning or oxygen timer. Approach the same bank from shallow and deep water. Try a blocked exit and an unobstructed one.

- [ ] **Make it look and sound different underwater**

  Blend underwater lighting, bubbles and muffled sound across the waterline. Test the camera and avatar on opposite sides of glass. Move only the camera through the surface and then only the swimmer. Listen for abrupt audio loops or repeated splash sounds.

- [ ] **Build a dry room beneath the water**

  Place objects on the seabed and build sealed rooms and glass tunnels. Preview gaps and protect furnished spaces during edits. Test an entrance from shore and a moon pool. Remove a glass panel in preview and cancel. Confirm the bed, room boundary and waterline are unchanged.

- [ ] **Let players paddle, dock and fish**

  Add boats, kayaks and paddleboards with boarding, mooring and recall. Offer optional catch-and-release fishing from shore or a stationary craft. Test boarding from both shore and water. Recall an empty craft from the opposite bank and check that the landing is clear.

> **Ready when** a player can swim down to a lit bedroom, enter from the water, walk through a dry tunnel and reload inside with the room and water intact.

### 2.7 Gardens, water features and decorative effects

**V1 garden target, pools depend on water tests** · **Medium impact** — Plant a flower, keep a tree in autumn and bring fireflies out at dusk. A small garden gives players a reason to return without daily chores. Test swimming separately from decorative water.

- [ ] **Give one tree its own season and color**

  Add [tree styling](docs/island-design.md#a-snowy-tree-in-july) to generated, brushed and placed trees. Offer verified seasonal models, independent foliage colors and Follow island. Test snow in summer and autumn foliage in spring. Change the season and switch that tree back to Follow island. Nearby trees should stay untouched.

- [ ] **Grow flowers without worrying about neglect**

  Support [deliberately planted seeds](docs/island-design.md#grow-something-for-the-pleasure-of-it) in beds, soil and pots. Only planted seeds progress. Leave ordinary greenery at its selected size. No plant death or neglect penalties. Compare a planted flower and a decorative copy over a day and a long absence. Verify both island clock options in 1.6.

- [ ] **Build a pool or switch on a fountain**

  Add [pond, pool and fountain controls](docs/island-design.md#ponds-pools-and-fountains). Reuse pond basins. Add lined pools with accessible exits, independent waterlines and drainage. Start fountains with a self-contained basin and switchable jets. Drain the pool beside a pond, then refill it. The pond level and nearby fountain switch must stay independent.

- [ ] **Add fireflies, mist and other little touches**

  Place [decorative effects](docs/island-design.md#decorative-effects) on points, objects or bounded areas. Start with fireflies, petals, mist, bubbles and sparkles. Respect local budgets, comfort controls, schedules and undo. Move a tree with attached petals, then undo. Check that the particles follow once and disappear when the source is removed.

> **Ready when** the player can brush a grove around a pond, recolor one tree, grow a flower and see fireflies at dusk. Reopening the island preserves the grove and does no harm to unattended plants.

---

## 3. Customization

**V1 target, creator items later** · **High impact** — Give two copies of a dresser different personalities and wear an outfit that travels with you. Keep room edits on the island and appearance on the player’s profile.

[Furniture](#31-restyle-furniture-and-buildings) · [Character](#32-personalize-the-player) · [Wardrobe dock](#wardrobe-ui-and-art-direction) · [Catalog tool](#33-automated-catalog-analysis-tool) · [Camera](#34-camera-and-movement)

### 3.1 Restyle furniture and buildings

**V1 target** · **High impact** — Find, position and recolor one item without losing sight of it. Players repeat these actions hundreds of times. Start with one dresser, two copies and a phone screen.

- [ ] **Keep the item in view while editing on a phone**

  Apply the [mobile-first information architecture](docs/island-design.md#mobile-first-information-architecture) across modes. Test the selected bar, named parts, accurate touches, keyboard dismissal and return to search on a real phone. Find a dresser, close the keyboard, edit one part and return. The same query, scroll position and selection should be waiting.

- [ ] **Move, turn and resize furniture without stretching it**

  Extend [placement](docs/island-design.md#furnishing) with surface attachments, free movement, three-axis rotation, numeric inputs, uniform size only, multi-select, groups, locks, repeat placement and the eyedropper. Save reusable furniture arrangements. Move a table with a book on top. Rotate the table, undo, lock it and try selecting through it. Confirm the book stays attached.

- [ ] **Find favorite pieces and things already placed**

  Add action filters, style and material search, personal collections, favorites, recents and an On this island view that can locate any placed piece. Try a search with no matches, clear one filter and locate a chair upstairs. Returning should restore the results.

- [ ] **Change just one copy of an item**

  Consume the [3.3 catalog manifests](#33-automated-catalog-analysis-tool) for [editable parts](docs/island-design.md#customizing-parts-without-reauthoring-every-glb). Support per-placement overrides and shared-material isolation. Test custom textures and separate per-part glow from room illumination. Measure actual coverage before prioritizing asset fixes. Load two copies sharing a material. Change one, undo and reload. Compare both with an untouched catalog preview.

- [x] **Give each part its own color and finish**

  Expose named material slots such as upholstery, frame, hardware and trim. Add swatches, custom colors, recent colors, finish selectors and reset per slot. Reset just the handle and confirm the drawer color stays put. Hide controls that the model cannot support.

- [x] **Turn patterns and swap optional pieces**

  Add repeatable patterns with scale and rotation controls where UVs allow. Support optional model parts and safe variants from asset metadata. Store only overrides on each placement. Try a repeating stripe across a seam and on a model with no texture coordinates. Only offer a pattern where it can wrap cleanly.

- [x] **Copy colors between pieces and save favorite combinations**

  Add copy/paste style and saved palettes. Show a live preview with cancel, undo and a neutral lighting preview for matching colors. Preview on an item with fewer parts. Show unmatched parts and keep the original colors on Cancel.

> **Ready when** two copies of one chair can use different fabrics and frames after reload. On a phone, style one dresser with pink drawers, gold handles and a purple glowing frame while the second dresser and catalog original stay unchanged.

### 3.2 Personalize the player

**V1 wardrobe, visits later** · **High impact** — Try a new look, walk around in it and find it again at another dresser. Protect the player’s identity across islands. The checked preview below records the old entry flow. The open Change outfit task defines the intended one.

Use the [wardrobe design](docs/wardrobe-design.md) and [mobile standards](DESIGN.md#wardrobe-character-studio) for new work. Start with the [bottom dock and camera](#wardrobe-ui-and-art-direction). The [engineering record](docs/avatar-wardrobe.md) and checkmarks below describe earlier milestones. The [Svelte wardrobe](src/lib/ui/WardrobeSheet.svelte) and [initial studio cuts](public/avatars/v1/hair/manifest.json) are in the game. Verify the existing work against the remaining design and art checks.

- [x] **Prepare six starter looks**

  Stage [six rigged presets, their catalog and the editable wardrobe](avatars/README.md). These assets are available for integration.

- [x] **Open the first fitting room at a dresser**

  *Original preview.* Walk up to a placed dresser or wardrobe and tap it to open a full-screen fitting room. Drag to turn the model and use the back button to return to play.

- [ ] **Let players choose when to change clothes**

  Update the preview entry. A Play tap on the dresser offers **Change outfit**. Only that explicit action enters Wardrobe. The dresser itself is editable exclusively in Furnish. Tap the dresser, walk away and come back. Only choosing the action should change the camera or open the studio.

  *Built, not yet checked in play.* A tap from a distance no longer opens the studio; only **Change outfit** does.

- [x] **Bring the dressed character into the game**

  *Milestone A.* Mount Track under the waist pivot. Preserve the current controller, fallback player, map marker and camera. Animate idle, walking, Jump, Flip and Boost.

- [x] **Mix clothing and hair from different looks**

  *Milestone B.* Mix tops, bottoms, footwear, optional gloves, fringes and hairstyles on one skeleton. The fitted base stays. Accessory anchors remain open.

- [x] **Change eyes, hair, skin and clothing colors**

  *Milestone C.* Customize skin, hair and iris colors, choose an eye shape and adjust tilt. The player and preview blink. Dye individual garment materials.

- [x] **Try changes and save a favorite look**

  *Milestone D.* Turn and zoom the preview, undo edits, apply or discard changes and save named looks independently of island data. Recover from missing pieces with the Track outfit.

- [x] **Keep clothes fitted as body shape changes**

  *Milestone E.* Use the existing fitted morphs for body and face sliders across equipped pieces. All styles remain available to every body. Endpoint checks during movement are tracked in the release pass.

- [ ] **Check the same character at home and on visits**

  *Milestone F.* Measure phone performance and check motion, lighting and reloads. Carry the same profile into Phase 5 visits. Start with the smallest and largest supported shapes walking, jumping and sitting in the solo build. Repeat with two accounts when visits exist.

> **Ready when** a player can save a mixed look, restart and complete the same movement route without a change in collision or camera height. Verify cross-island continuity when visits ship.

#### Wardrobe UI and art direction

**V1 redesign** · **High impact** — See the shoes while changing them and the entire hairstyle when turning around. The camera and bottom dock share the available space. Fix them together before polishing any individual tab.

**First playable task.** At a dresser, switch between two pairs of shorts, dye one trim mint, inspect the shoes, undo the dye and return to the same selection. The player should see the garment change under their thumb without moving a panel out of the way. Use this route to decide whether a control earns its space.

1. **Stage and dock.** Fix the camera and sheet together before polishing individual controls. Reserve Back, Undo/Redo and Apply (Done when unchanged). Keep at least 60% of ordinary browsing clear. Fit the avatar between the actual HUD and sheet edges on every resize. No face behind history, toes behind the sheet or hair cut off at maximum fitted zoom.
2. **Navigation.** Use the [two-row layout](docs/wardrobe-design.md#two-rows-at-rest). Anchor Looks, Face, Hair, Body and Clothes at the bottom. Above them place a named collection picker and a single horizontal strip. Remove the separate handle band, permanent subcategory row and always-visible dyes. Use Peek for inspection and Library for deliberate search.
3. **Editing.** Try a thumbnail in place. Edit swaps the dock to controls for that piece. Color replaces the rail with a named region and swatches. A proportion opens one responsive slider, readable value, fine adjustment and Reset. Back restores the exact browse position. One finished gesture or outfit swap adds one undo.
4. **Visual polish.** Give each tile a consistent crop, light and background. Use a check and an inset selection ring without resizing the tile. Show full-color hair portraits, head-to-toe looks and garment-specific crops. Keep names readable. Put hair inclusion and full-look scope inside saving. Preserve the current face and body for outfit-only changes.

*Status, 2026-12-14.* All four are built in the [Svelte wardrobe](src/lib/ui/WardrobeSheet.svelte) and checked in a desktop browser with emulated phone sizes. A real-phone playtest is still open.

**Work to verify**

- [ ] **Keep the whole outfit visible on small screens**

  Compare Looks, Hair, Body and Clothes against the four supplied reference states. Record the same views at 320 × 568, 390 × 844, a near-square viewport and short landscape. Test safe areas, large text, keyboard open, reduced motion and one-handed use. No clipped labels, nested card frames, unexpected camera moves or horizontal page overflow. Use the same outfit and camera goal across captures. Mark the first clipped control or hidden body part. Fix the available space before shrinking targets.

  *So far:* emulated 320 × 568, 375 × 812, 780 × 360 and 1280 × 800. Near-square, large text, on-screen keyboard, reduced motion, safe areas and real hands are untested.

- [ ] **Keep the chosen underwear when a dress becomes a shirt**

  Implement the [permanent customizable base](docs/wardrobe-design.md#permanent-base-and-optional-bottoms). Panties always stay on. Edit cut, color and pattern. Replacing a dress with a shirt leaves outer Bottoms empty unless a compatible bottom is actively worn underneath. Never add a remembered skirt, jeans or default shorts. Test empty versus unavailable items, Undo, Redo and reloading a saved outfit on another island. Save an intentionally empty Bottoms slot separately from a missing asset. Check both paths when loading older outfits.

  *So far:* the empty and missing Bottoms rules, older-save migration, dress-to-shirt and underwear colors and patterns are built. Underwear has only one cut, so a cut choice needs new art. A second island is untested.

- [ ] **Wear several accessories together**

  Prove [accessory stacking](docs/wardrobe-design.md#accessory-limits) with layered hosiery, asymmetric earrings, overlapping chains and a visor covering shades. Test separate eye colors, body changes and garment dyes. Verify height against movement and seating. Remove the visor and check that the underlying shades reappear. Undo once to restore the covered state.

  *So far:* necklaces, earrings and hair clips stack, and each eye takes its own color. Layered hosiery, per-ear earrings and a visor over shades need new art.

- [ ] **Give hair smooth, detailed shapes up close**

  Build on Petal Pixie, Halo Afro, Box Braids and Bell Bob. Verify those four and complete the set of twelve representative [mid-poly hairstyles](docs/wardrobe-design.md#mid-poly-hair-art-standard) for the first art and performance review. Target 36 distinct mid-poly styles plus a bare-head option. Check curvature, partings, tips, normals and scalp coverage at thumbnail size, studio zoom and gameplay distance. No low-poly proxy for the local character. Carry this standard into creator hair. Review the first twelve in a full turn with side lighting and a hat. Record phone cost before scaling up the collection.

- [ ] **Use a saved outfit at any dresser**

  Test [saved outfits](docs/wardrobe-design.md#saved-outfits) from two dressers and the favorites shortcut. Test full-look opt-in, failed asset loads, cancellation and offline fallback. Complete the [playtests](docs/wardrobe-design.md#playtests) on a real phone before signing off. Change only clothing at the second dresser and verify the original face, hair and body remain. Test saving a full look separately.

  *So far:* save, rename, copy, delete, favorite and the game-menu **Favorite outfits** shortcut with Undo are built. Two dressers, failed loads, offline use and phone playtests are untested.

> **Ready when** a first-time player completes the shorts-and-trim task without coaching, edits a proportion and changes hairstyle without losing their place. Verify a dress-to-shirt swap at a second dresser and a full turn of the hair under three lighting conditions.

### 3.3 Automated catalog analysis tool

**V1 foundation** · **High impact** — Players get working controls for exactly the parts they can change. Checking the catalog offline prevents broken color choices and saves a phone from opening thousands of models to populate a menu.

Build an offline developer tool to discover what each model can safely customize. Start alongside 3.1. See the [input contract, workflow, output schemas, worked example and release checks](docs/catalog-analysis.md). Keep the original GLBs unchanged.

- [ ] **List the exact models and rules to check**

  Read the game catalog, pinned game and models checkouts, local and shared GLBs, versioned collection rules, reviewed overrides and previous accepted results. Validate IDs and paths. Record revisions and source hashes. Use a repeatable input list. Reject duplicate IDs and missing sources with the asset ID and a fix the reviewer can act on.

- [ ] **Find out how each model is put together**

  Enumerate scene instances, nodes, meshes, primitives, materials, textures, UVs and vertex colors. Measure geometry and image cost. Identify shared resources, unsupported encodings and which boundaries survive the game's loader. Compare the source structure with the loaded model. Flag merged surfaces before promising a separate drawer or handle.

- [ ] **Find parts players can safely change**

  Propose named groups and individual parts with evidence for each selector. Validate tint, finish, pattern and glow separately. Preserve alpha. Report uncertain names and fused geometry. Require verified anchors for actions like Sit. Change one proposed part to a test color. If another part changes too, report the shared group or send it to review.

- [ ] **Check which trees can change with the seasons**

  Check [seasonal plant families](docs/catalog-analysis.md#seasonal-plant-families) across local and remote assets. Confirm anchor, silhouette and independent tint controls after loading. Test a pinned autumn maple alongside a tree following the island. Swap through every supported season on a slope. Look for jumping trunks, misplaced roots or color leaking into bark.

- [ ] **Check where a picture fits on a screen**

  Verify [display faces](docs/catalog-analysis.md#display-face-verification) independently of lighting. Check texture coordinates, orientation, aspect ratio, frame exclusion and material isolation. Report unusable surfaces and offer a standalone panel. Use a numbered grid with labeled corners to reveal stretching, flipping, frame bleed or a second screen changing by mistake.

- [ ] **Tell phones which controls each item supports**

  Generate a compact capability index and lazy, versioned manifests mapping stable part keys to validated source bindings. Save only per-placement differences. Degrade gracefully to original appearance on a missing or stale manifest. Read the small index first and fetch details only for the selected model. Reject a binding if its source hash differs.

- [ ] **Show which models need a human to check them**

  Generate a machine-readable inventory, review queue, coverage summary, readable report and change report. Reconcile the counts for individual, grouped, whole, review and failed assets. Use the report to prioritize targeted fixes. Give every input one final category. Include the reason, evidence and proposed correction for each review item.

- [ ] **Prove the tool works on dressers first**

  Start with the dresser family. Confirm selected surfaces in the actual loader. Verify a correction without modifying a model, test malformed input and compare incremental and clean runs. Block stale mappings, partial releases and unapproved regressions. Measure download and runtime cost on a phone. Compare output hashes for unchanged inputs. Repeat after one reviewed correction and check the change report contains only expected differences.

> **Ready when** the same input produces identical runtime files, the six-drawer Shaker has six selectable drawers and independent hardware, and a grouped front exposes only its supported choices. Two placements must stay independent across edits, undo and reload. The full report accounts for every input ID without requiring a phone to fetch every GLB.

### 3.4 Camera and movement

**V1 third person** · **High impact** — Walk into a tight loft, look at the map and return facing the same way. Every other interaction depends on keeping the character in view and the controls predictable.

- [ ] **Keep players facing the same way when the view changes**

  Refine [third-person movement and camera transitions](docs/island-design.md#camera-and-movement). Preserve heading and focus through continuous zoom, Map and editor returns. Test interruptions, reduced motion and indoor cutaways. Switch to Map halfway up the stairs. Interrupt the return animation, then check that the camera still follows the same player on the right floor.

- [ ] **Let players jump, crawl and wave**

  Keep walk, run and the three-press Jump → Flip → Boost sequence. Add crouch and crawl with clearance tests. Add interruptible gestures, emotes and quiet standing and seated idles. Try standing up under a low shelf and again in the clear. Moving should cancel a wave without swallowing the first step.

> **Ready when** the player can descend the stairs, sit, use the lamp and return from Map in the same pose. Near and far views respect the same obstacles and permissions.

---

## 4. Interactive objects

**V1 everyday actions, guests and uploads later** · **High impact** — Come home, sit by the window, dim the lights and hear the rain soften. This is what makes a finished build worth spending time in. Prove it with one seat and one light.

[Object taps](#41-use-nearby-objects) · [Doors](#42-visitor-access-and-knocking) · [Travel](#43-teleporters-and-arrival) · [Sound](#44-sound-sources-and-zones) · [Activities](#45-everyday-roleplay) · [Media](#46-media-surfaces)

### 4.1 Use nearby objects

**V1 target** · **High impact** — Walk up and use a sofa or a lamp on purpose. A stray tap should never send the character across the room or into an editor. Resolve the current mode before picking an action.

V1 uses built-in interactions. Keep lighting presets, schedules and ambient sound zones in their own controls. Scripting is deferred to a [V2 discussion](#v2-discussion).

- [ ] **Use furniture without accidentally editing it**

  Reserve Play taps for focus and use. Keep Style and transforms in explicit editing modes. Test a lamp, dresser, sofa and decorative prop with taps, holds and repeated presses. From Play, toggle a lamp and sit down. Only entering Furnish should expose color, movement or size controls.

- [ ] **Let players walk up and choose a reachable seat**

  Remove automatic walking on object taps. Require [manual approach and short seat alignment](docs/island-design.md#approach-and-use). No queued actions from a distance. Test each free cushion for reachable entry and exit before choosing one. A coffee table beside an open seat must not invalidate the sofa. Tap from across the room, then approach from the open end. Check that the first tap causes no movement and never fires later.

- [ ] **Give a wall switch control of several lights**

  In Furnish, assign a wall switch to a lighting group and its saved presets. Preserve the assignment across renames, moves, undo and reload. Let the owner repair a missing group. Delete the group and check the repair action in Furnish. A different group with the same name must never take over.

> **Ready when** a player can sit, use a nearby switch to change the lighting and reopen the island with the assignment intact.

### 4.2 Visitor access and knocking

**After V1, with visits** · **High impact** — Invite someone inside for one visit and keep the rest of the house private. An access mistake affects the owner’s trust, so test denial and expiration as carefully as entry.

- [ ] **Choose who can open each door**

  Support owner-only and approved guest access. Check permissions before opening a restricted door. Preview the visitor experience before publication. Try the same door as the owner, an approved guest and an uninvited guest. Recheck the decision on the service when the action runs.

- [ ] **Let guests knock and owners answer**

  Let a visitor knock. Give the owner a choice to admit once or decline. Expire unanswered knocks and limit repeats. Test a declined knock, two taps on Admit and an answer after expiry. Only the first valid approval can open the door.

> **Ready when** a visitor can knock and enter with approval, and a one-time grant cannot be reused.

### 4.3 Teleporters and arrival

**V1 solo target, guest checks later** · **Medium impact** — Jump from a cottage to a distant garden and decide where to wake up next time. This saves long walks on big maps and gives every island a reliable way in.

- [ ] **Travel between named spots on the island**

  Let owners [place and name multiple pads](docs/island-design.md#teleporters-and-arrival) in Furnish. Offer Travel at a nearby pad in Play. Load and check a destination before leaving the source. Keep the player at the source until the destination is ready. Cancel during loading and check a late result cannot move them.

- [ ] **Pick a spot to arrive at when coming back**

  Designate one pad by stable ID for owner reload and visitor arrival. Preserve the creation point as fallback. Handle moving, duplicating, deleting and undoing a pad. Distinguish re-entry from resuming a suspended session. Rename and duplicate the arrival pad. Verify that only the original receives arrivals and that resuming a suspended game leaves the player in place.

- [ ] **Give players a safe way out after arrival**

  Check headroom, floor, water, exits and access at entry. Test a failed destination load, a locked room and a moved house. Repeat with visitor permissions when publishing ships. Block the chosen pad with furniture and test the fallback. Recheck access after loading in case a door was locked during travel.

> **Ready when** a player can travel between a cottage and garden, exit, reopen at the designated pad and recover safely if the pad becomes invalid.

### 4.4 Sound sources and zones

**V1 included sounds, uploads later** · **Medium impact** — Hear forest sounds outside, music in the cabin and a quieter breeze through a shut window. Start with included sounds so the experience works before uploads exist.

- [ ] **Place sounds on objects or across a whole area**

  Place [point sources and bounded areas](docs/island-design.md#sound-sources-and-zones) in Furnish. Give them clip, volume, range or footprint, height, fade, loop and entry controls. Start with included audio. Save stable references and support undo. Move a chime with its window and undo. Draw a forest area beside it and check the two sounds can be adjusted independently.

- [ ] **Change the music as the player enters a space**

  Use avatar position for area entry. Crossfade background music, blend ambience, cap concurrent voices and honor local volume and consent. Test stacked floors, overlapping zones, edge jitter, missing clips, muted entry and teleporting. Walk along the boundary, stop, cross back and teleport away. Count active tracks so a short step never stacks repeated copies.

- [ ] **Soften outside sounds as windows close**

  Prototype [progressive indoor muffling](docs/island-design.md#hearing-the-outdoors-from-inside) using nearby openings. Begin with direct exterior paths. Test a connected hallway, covered porch and isolated room. Keep indoor sources clear. Use the same outdoor sound with two windows open, then one, then neither. Compare from the same chair with an indoor radio still playing.

> **Ready when** a player hears wind in the forest, music on entering the cabin and a chime at the window. The chime softens as the window shuts. Moving the camera alone never triggers a track.

### 4.5 Everyday roleplay

**V1 target** · **Medium impact** — Spend a morning cooking or playing piano just for fun. Each activity should add character to a home and let the player leave as easily as they started.

- [ ] **Dance, play music or cook just for fun**

  Start with [interruptible activities](docs/island-design.md#everyday-roleplay) for dancing, playing instruments, showering, cooking, eating and drinking. No needs, stat bonuses, mandatory resources or chores. Start at a single piano with a clear approach and exit. Confirm the player can leave immediately and restart without a timer.

- [ ] **Let players stop an activity at any moment**

  Verify the action fits the prop, keep hand-held animation props temporary and restore control on movement, Stop, edit or disconnect. Defer general pickup and carrying. Interrupt a sip during the hand animation. The glass should disappear and the next movement should work immediately.

> **Ready when** a player can spend a morning playing piano and making breakfast, leave halfway through a sip and return to an intact kitchen.

### 4.6 Media surfaces

**After V1, following private uploads** · **Medium impact** — Use the same picture or short clip on a TV and a framed canvas. A small download keeps the island easy to enter. Start with still images and measure playback on phones before expanding.

- [ ] **Put pictures and videos on screens and wall art**

  Share [one Media editor](docs/island-design.md#media-surfaces) across TVs, monitors, posters, framed paintings, projector screens and freestanding or mounted panels. Start with the square panel and one verified screen. TVs and monitors start black and powered off. Dedicated panels start green. Support optional solid green on powered screens and restoration of original artwork. Inspect a new TV, a new panel and a painting before any upload. After a preview, cancel and check the original state of each.

- [ ] **Fit one picture to different frames**

  Support image and clip preview, aspect-safe Fit and Fill, crop, rotation, undo and independent settings per placement. Separate presentation from power, glow and spill. Use one landscape photo on a portrait poster and a wide TV. Crop just the poster, then undo and check the TV stays unchanged.

- [ ] **Shrink big videos on the player’s device**

  Prepare clips [in the browser](docs/island-design.md#prepare-video-on-the-players-device). Accept supported 1080p and higher sources. Handle resizing, frame sampling, compression, audio and packaging locally. Test a three-minute selected segment and up to five clips per queue. Start with one silent clip. Add sound and check sync at the start, end and loop before testing a full queue.

- [ ] **Help players fix a video that is still too big**

  Verify the [proposed 3 MB output cap](docs/island-design.md#tiny-files-and-bounded-playback). Retry compression locally before offering trim or a silent export. Handle unsupported devices, interruption and upload retry with specific guidance. Upload only approved compact results. Verify them on the service. Keep source files on the player's device. Show the measured size, why it failed and which action can help. Cancel during compression and confirm no original file has left the device.

- [ ] **Save media without filling the island save with files**

  Save approved asset references and process private uploads through the same validation and rights checks as other assets. Start with stills, then single clips, then queues. Make visitors' media optional and load only what is needed. Compare save contents before and after assigning a clip. A visitor who declines playback must still be able to enter.

- [ ] **Keep the game smooth with several screens playing**

  Test active decoder limits, local mute and stills, missing clips, low bandwidth, offscreen playback and cleanup. Add synchronized playback with live visits in 5.2. Walk past more screens than the phone can play at once. Track active decoders and memory before entry, on exit and after returning.

> **Ready when** the same clip plays on a TV and a framed canvas with different crops. A queue wraps without reloading the island. Visitors can walk before the first video loads.

---

## 5. Social play

**After V1, account groundwork earlier** · **High impact** — Share a finished version of a home, visit a friend and eventually meet there. Keep private drafts separate. Prove a visit to a saved copy before adding live guests.

### 5.1 Publish and visit

**V1 private saves, visits after V1** · **High impact** — Build offline, reopen at home and later share only a chosen revision. First protect the owner’s work. Once private saves work, test a separate guest account against a published copy.

- [ ] **Protect private builds and keep backup copies**

  Build on existing sign-in, island ownership and cloud saves. Add private drafts and revision history. Keep offline building available and handle conflicting edits without silently replacing a save. Use [Home and saves](docs/island-design.md#home-and-saves) and the [remaining recovery tests](TODO.md#first-end-to-end-test). Edit offline on two devices. Recover each revision before testing publication.

- [ ] **Let owners share just the version they choose**

  Publish a read-only snapshot with a generated thumbnail, validated arrival and visibility setting. Start with private, friends and public. Validate permissions on the server. Publish a red door, then paint the draft blue. Guests should still see the red door until the owner publishes again.

- [ ] **Visit a friend and get back home safely**

  Load a friend's island from a link with asset progress, missing-item placeholders, safe spawn and a return-home action. Keep guest changes temporary unless the owner allows an action. Test a slow connection and one missing model. A placeholder must not block the exit or prevent returning home.

> **Ready when** two accounts can publish, visit and return home while unpublished edits and private islands remain inaccessible to guests.

### 5.2 Friends, discovery and live visits

**After V1, after saved visits** · **High impact** — Find a friend, knock and see the same lights change together. A live visit needs reliable reconnects and a way to end unwanted contact. Use the [live visits and messages plan](docs/island-design.md#live-visits-and-messages) for chat scope.

- [ ] **Find friends and explore public islands**

  Add friend requests, favorites, public island browsing and random visits. Exclude blocked, private and unavailable islands. Include mute, report and block controls. Try the same blocked island through search, favorites, a direct link and random travel. Check both accounts after blocking.

- [ ] **Let owners answer or withdraw an invitation**

  Deliver opt-in knock notifications with cooldowns. Let the owner grant or revoke entry. Check permissions again when an invitation is used. Revoke access while the guest has the invitation open. The old invitation must fail without exposing private details.

- [ ] **Keep everyone in the same room seeing the same things**

  After snapshot visits work, add live presence, movement interpolation, shared door and light state, synchronized media playback, reconnect and visitor limits. Keep building owner-only initially. Start with two people, one door and one light. Disconnect one guest, change both objects and check the returning guest receives the latest state.

> **Ready when** friends can meet, knock, enter with permission and reconnect with matching door state. A blocked visitor cannot rejoin.

### 5.3 Sharing furniture

**After V1, needs live visits** · **Medium impact** — Sit beside another player and stand up without moving them. Shared furniture makes a visit feel social even when nobody is typing.

- [ ] **Sit, swing or rest together**

  Let [two players share a couch, porch swing or double bed](docs/island-design.md#sharing-furniture). Support sitting or sleeping on separate sides of a suitable bed. Keep sleep independent of the island clock. Seat two people on opposite sides. Change one action and verify the other player keeps their pose and control.

- [ ] **Keep two players from taking the same seat**

  Validate and reserve each occupied space on the service. Synchronize swing motion, recheck exits and handle simultaneous claims, changes of action, late joins and disconnects. Claim the last seat from two devices at once. One succeeds. The other sees the remaining choices. Disconnect the winner and check the seat is released.

> **Ready when** either person can stand or leave without disrupting the other. Both devices agree which spaces are free.

---

## 6. Bazaar

**After V1, private imports first** · **High impact** — Bring a creator’s lamp home and keep its maker credited. Validate one private item before allowing listings. Public collection needs ownership, review and the ability to visit a shop.

### 6.1 Creator publishing

**After V1, wearables V2 or later** · **High impact** — Try a model at home and see how large and costly it is before sharing it. Screening files protects every visitor. Use the [upload and arrival rules](docs/island-design.md#uploads-and-arrival) and test the [jukebox](docs/island-design.md#jukebox) separately for audio.

- [ ] **Give each creation a name, owner and clear rules**

  Start with a curated set of existing models. Define creator, asset ID, version, dimensions, pivot, tags, thumbnail, material slots, light anchors and reuse permissions. Use a working lamp as the reference. Check that its dimensions, bulb position and creator credit survive the entire preview.

- [ ] **Try a custom model privately before sharing**

  Add GLB upload to a private preview. Validate file size, geometry, textures, external references and supported features before publishing. Show scale beside the avatar and estimated phone cost. Start with an oversized texture and a missing resource. Explain which part failed and how to retry without publishing anything.

- [ ] **Credit creators and protect existing builds**

  Add creator attribution, rights confirmation, reporting, review and removal. Keep published versions identifiable so updates cannot silently change existing builds. Publish a revised model. Confirm an existing placement keeps the prior version unless the owner upgrades or that version is withdrawn.

> **Ready when** a creator can preview and publish a lamp with working light anchors, while an unsupported upload gets an actionable error.

Follow the [wearable creator proposal](docs/wearable-creation.md) separately from ordinary prop uploads. Start with approved examples. Player-made clothing and hair are candidates for V2 or later.

### 6.2 Collect and reuse

**After V1, after publishing** · **High impact** — Try something in a shop, collect it once and use it at home. A collection only has lasting value if updates respect earlier builds and the creator’s permissions.

- [ ] **Take a new outfit piece home from a visit**

  Support [wearable collection](docs/wardrobe-design.md#collecting-on-another-island). Preview a listing on the visitor, show conflicts, collect once, then find the piece at another dresser. Preserve creator credit and enforce distinct wearing, display and redistribution rights. Preview a necklace under a scarf, cancel, then collect it twice. Confirm there is one credited entry at home and the scarf is unchanged.

- [ ] **Browse a creator’s shop and collect favorites**

  Give creators an island storefront. Add search, filters, favorites, creator pages and a collection tab in Furnish. Start with free collection. Find a lamp by creator, collect it and find it again in Furnish. Check a sound through the same collection flow once audio is available.

- [ ] **Keep collected items working when a listing changes**

  Store versioned references, cache downloads and preserve attribution on placement. Offer explicit upgrades and a recoverable placeholder for missing or withdrawn assets. Withdraw a test asset. Preserve its saved transform and overrides so a permitted replacement can be previewed without rebuilding the room.

> **Ready when** a visitor can collect a lamp, place and recolor it at home, then reopen the island with creator credit and lighting intact.

---

## 7. Living worlds

**Release open, solo experiments** · **Medium impact** — See ducks gather at a pond or have a pet follow you upstairs. Animals add life to a finished build. Try one companion and one habitat independently of multiplayer.

[Wildlife and pets](docs/island-design.md#wildlife-and-pets) are confirmed. Prototype each in solo play. Species, art direction and release timing remain open.

### 7.1 Movement and companions

**Release open, needs walkable rooms** · **Medium impact** — Call a pet from the shore and have it find the new stairs after a remodel. Reliable routes matter more to companionship than a long list of species.

- [ ] **Help pets find a safe way around**

  Build walkable routes from terrain, floors, stairs, doors and obstacles. Refresh affected routes after building edits. Respect locked doors and provide recovery for stranded characters. Move a chair across a route as the pet approaches. Recalculate the blocked stretch and keep closed doors off the route.

- [ ] **Give one pet a name, a home and simple choices**

  Start with one pet that follows, waits, rests and returns home. Add naming, appearance, favorite spots and simple interactions. Save its home and current behavior. Try Wait upstairs, leave the island and return. Verify the pet’s name, chosen spot and current instruction before calling it.

- [ ] **Keep pets safe when their favorite spot moves**

  Test [pet interactions](docs/island-design.md#pets) on a shared couch, at a moved bed and beside a missing crossing. Keep identity and favorite spots through reload and long absences. Remove the bed while the pet rests. Try calling it back with the bridge missing. Check it never appears inside furniture or behind a locked door.

> **Ready when** the pet can follow from beach to bedroom, recover after furniture moves and stay out of locked rooms.

### 7.2 Wildlife and habitats

**Release open, needs landscape and weather** · **Medium impact** — Plant reeds and see the pond attract wildlife. The pleasure comes from noticing the landscape change. Start with a single habitat that can also be removed.

- [ ] **Let players choose which animals visit**

  Start with a planted pond and [habitat preferences](docs/island-design.md#wildlife). Add species controls, density and separate sound levels. Keep pets independent of wildlife settings. Try wildlife muted, then hidden. The pet should still respond and keep its own sound setting.

- [ ] **Let animals find places that suit them**

  Connect sightings to water, shelter, vegetation, time and weather. Refresh affected areas after landscaping. Test a drained pond and a sealed glass tunnel. Drain half a pond. Compare sightings at the old bank, new bank and neighboring garden without changing the time of day.

- [ ] **Check that animals do not slow down the game**

  Measure the same walk with wildlife off and on, then add a pet. Track animation and route costs on the existing device matrix. Use the same camera, seed and weather for all three runs. Separate route updates from drawing and animation before reducing density.

> **Ready when** adding reeds changes where ducks gather, fish stay outside dry rooms and disabling wildlife leaves pets unaffected.

---

## V2 considerations

**V2 candidate** · **High impact** — If two devices edited the same island, players should be able to recover both builds. Keep the existing local backup until the choice is saved and verified.

- [ ] **Let players choose which island save to keep**

  Show both copies after an HTTP 409 stale revision or a local/cloud mismatch. Today the cloud copy wins and the local copy is kept under `elsewhere.island.<id>.conflict`. Offer the local copy, the cloud copy or **Keep both** as separate islands. Test with two devices editing offline. Cancel and retry without dropping either copy.

> **Ready when** both revisions can be opened after Keep both and a retry creates no duplicates.

## V2 discussion

**V2 discussion only** · **Potentially high impact** — Players might want custom rules for a party or a talking prop. First watch where built-in switches and schedules fall short. The outcome of this discussion is a decision about whether to proceed.

**Player scripting is undecided.** Revisit whether players need custom behavior beyond built-in controls. Keep the [earlier ideas](docs/island-design.md#scripting-discussion-for-v2) for that conversation. No editor, runtime or implementation milestone is scheduled for V1 or V2.

## V2 or V3

**V2 or V3 candidate** · **Medium impact** — Explore a room at eye level, then pull back to third person. This could help with intimate spaces. It must preserve familiar reach and camera comfort.

- [ ] **Try seeing the island through the character’s eyes**

  Prototype [optional first person](docs/island-design.md#first-person-in-v2-or-v3) in one furnished room after V1. Keep the shared interaction checks. Test eye height, clipping, hair, shadows, seated reach, a stable horizon and the return to third person. Exclude this work from V1 acceptance. Repeat the same sit, switch and stand sequence in both views. Check that changing perspective never extends reach.

## V2 or later

**V2 or later candidates** · **High impact for creators, small for poses** — Making a new garment could expand everyone’s closet. Extra poses would offer a smaller way to express personality. Evaluate these independently when the base wardrobe and seating work.

- [ ] **Explore tools for making clothes and hair**

  Consider a [Blender wearable kit](docs/wearable-creation.md) and private uploads for clothing, hair and accessories. Validate motion, combined shapes, dye regions and device costs on a second body before opening reviewed Bazaar listings. Begin with a working sample and a deliberate fit failure. The creator should know which pose, shape or region needs fixing.

- [ ] **Decide later whether to add more ways to sit or lie down**

  Revisit [additional sitting and lying poses](docs/island-design.md#backlog-for-v2-or-later). Leave the design and controls for that discussion. Basic seating and shared furniture do not depend on it. When revisiting, identify what a player cannot express with ordinary sitting or sleeping before choosing controls.

## Unscheduled ideas

**Unscheduled** · **Small impact** — Decorating a long road or shaping a custom roof could save experienced builders time. Keep these questions available for later without expanding current milestones.

[Much later path question](docs/island-design.md#question-for-much-later) — Would optional automatic curbs, borders, repeated markings or streetlights improve long paths? Revisit after basic path editing ships.

Custom multi-section roof construction with independent pitch, ridge and overhang controls is a possible later extension. Glass roofs and skylights remain in Phase 2.3.

[NPC residents](docs/island-design.md#possible-distant-future-idea) are a possible distant-future feature. They are outside all planned phases and require no preparation.

---

## Lighting implementation notes

**V1 engineering history** · **High impact** — The goal is a cozy miniature world with soft corners, warm pools of light and glowing strings of bulbs using the existing flat-colored models. Keep the room readable on phones even when desktop effects are off.

[Current game plan](#1-visual-polish) · [Art direction](#what-makes-the-look) · [Rules](#principles) · [Quality tiers](#quality-tiers) · [Engineering phases](#lighting-engineering-phases) · [Risks](#risks) · [Files](#files)

**Read this as a historical record.** The original checkmarks describe each experiment at the time. The material, worker and plant tasks are complete. Find their implementation and remaining hardware checks in [1.2](#12-bring-material-definition-into-the-game), [1.5](#15-keep-editing-responsive) and [1.4](#14-add-indirect-light-and-finish-the-image). Use those sections for current follow-up. Verify the result on hardware before claiming device support.

### Where we are

**V1 verification** · **High impact** — Players need a stable walk through the room on real hardware. Use the following observations to choose tests. Check [current implementation and device work](docs/phase-one.md) before treating an old gap as missing code.

The main atmosphere features have merged. The original handoff called out the following checks.

- **Pixel 10, WebGPU, Medium.** Check the Sky panel, moods, fog tint, glitter path, dust, multiply tint, window spotlight and speed. The window beam and embers were hard to see in the software run.
- **Desktop WebGPU.** Check tilt-shift, the moving sun shadow and whether the shafts line up with the sun. Compare with WebGL2 before flipping the vertical coordinate.
- **Phone light leaks.** The original Medium setup used one lamp shadow and a 5 m indoor range cap. Low had no lamp shadow. Recheck wall spill with the current masks.
- **Earlier performance questions.** Compare worker bakes, shared plant bakes and crafted materials against the current room. Only try clustered lighting if the crowded street shows visible losses.
- **Related editor work.** The Furnish panel also gained long press to move and a dedicated selection panel with a back arrow.

### What makes the look

**V1 art direction** · **High impact** — Furniture should feel grounded in the same room. Compare these visual cues in order of impact before adding texture detail.

1. **Soft corners** (ambient occlusion). Darkening in creases, under and around objects. It acts like texture on flat color.
2. **Cohesive color.** One calm palette, and a color grade on top.
3. **Real lights at emitters.** Lamps, string lights and screens light their surroundings in their own color.
4. **Soft shadows**, including the window pattern on the floor.
5. **Bounce light.** Floors and walls tint what is near them.
6. **Glow** on bright things, and the diorama presentation (cutaway walls, near-isometric camera).

### Principles

**V1 engineering rules** · **High impact** — A player can move lights, change the time and recover from a graphics error without losing control. Preserve these properties when changing the renderer.

- **Match the visible bulb.** Measure the bulb, shade or screen geometry. Reserve height estimates for untagged fixtures as described in 1.3. Avoid glow decals.
- **Matte by default.** Shine is for floors, glass, screens and metal.
- **Keep light counts fixed.** Changing counts can recompile every three.js material. Fade lights in and out of the pool. Gate A records the alternative to test if necessary.
- **One shared uniforms object.** Time of day, grade and occlusion strength update every material with no recompiles.
- **Never reload by ourselves.** A crash leaves a visible message and a manual Reload button. The next load drops one quality tier.
- **Phones first for risk, desktop first for beauty.** Heavy screen effects are tier-gated until the device probe says they are safe.
- **One shader language.** Shaders are written in TSL, so the same code runs on WebGPU and on the WebGL2 fallback.

### Quality tiers

**V1 quality targets** · **High impact** — The same room should remain recognizable on a desktop and a slower phone. Reduce expensive effects first. Keep the light source, color and usable controls clear on every tier.

**Original targets.** At the time of this table, imported furniture used Lambert shading. High ran the post chain with edges disabled. Medium used one 256 px lamp shadow and no sun map. Low used no shadow maps. Both lower tiers rendered directly with a screen tint and vignette. The game capped pixel ratio at 1.5. Compare the [current game settings](docs/phase-one.md#rendering-and-edits) before tuning.

| Feature | High (desktop) | Medium (phone) | Low (fallback) |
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

### Lighting engineering phases

**V1 implementation history** · **High impact** — These experiments explain how the island gets its light and where performance can fail. Their phase numbers are local to lighting. Use [game Phase 1](#1-visual-polish) to pick the next task.

#### Phase 0: Look test and device probe

**V1 history** · **High impact** — A reference room lets the team spot effects that look good on desktop but slow down or crash a phone. Use it to isolate one effect before changing the game.

- [x] **Build one room for comparing lighting**

  The test page (`look-test.html`) includes one room made from catalog models, mood presets, a switch for each layer, quality tiers and a crash guard.

- [x] **Share the same lighting tools across tests**

  Shared lighting modules in `lighting/` (tiers, palette, materials, occlusion bake, emitters, post, environment, moods).

- [ ] **Measure the room on a real phone and computer**

  Run the look test on desktop and the Pixel 10 (Claude app browser and Chrome). Record fps, bake time, anything that breaks. Use the same view and tier for each comparison. Report first load and repeat load separately.

- [ ] **Find which effect causes a crash**

  Test one feature per step on the device probe page (depth texture, shadow map, half-float target, MSAA target, bloom, PMREM and WebGPU availability). Save progress at each step so a crash identifies the failing feature. Inspect the existing probe before adding a step. Record the last completed step, the failing step and whether a manual reload succeeds.

- [ ] **Match each mood to the reference pictures**

  Tune the moods against the references. Compare the same crop with one adjustment at a time. Check that the darkest corner and brightest lamp both keep detail.

> **Ready when** the look test reads close to the references on desktop, runs on the Pixel 10, and the probe names what crashed it before.

**First results from a headless software renderer.** These measurements cannot establish real-device performance.

| Tier | Points baked | Bake time | Notes |
| --- | --- | --- | --- |
| High | 270k | 106 s | Test on a real GPU. Compare per-object bakes and a worker. |
| Medium | 272k | 14–17 s | Fewer rays, coarser splitting. |

**What the test taught us**

- three's face splitter halves one edge per pass. Big flat surfaces (walls, floors) are built pre-split instead, or they shade in large triangles.
- A lamp's own frame posts cast hard wedges from its own light. Lamps with posts around the bulb do not cast shadows. Open lamps do.
- String lights placed a few centimeters from a wall make hot circles. Lights sit about 0.5 m off the wall at low power.
- Skipping faces the camera can never see (undersides, outer wall faces) cut the bake by about a third.
- Without sky reflections (phones), PBR materials look dull. Ambient is raised to compensate.

#### Gate A: renderer (decided: WebGPU)

**V1 decision** · **High impact** — Players can open the same island on browsers with different graphics support. Confirm the engine that actually ran before comparing captures.

The look test moved to three r187’s `WebGPURenderer`. The Svelte project now pins Three.js in [package.json](package.json). It uses WebGPU when the browser has it and drops to WebGL2 by itself when not. Shaders are TSL, so both paths share one codebase. The game moved to it in Phase 1.

- [x] **Make the test room work with the new graphics system**

  Port the look test to node materials. Use `colorNode` and `aoNode` for baked occlusion, gradient sky reflections and one `RenderPipeline` for all tiers. High includes screen AO, edges, bloom and grade. Medium and Low use grade only in this test.

- [x] **Let testers switch graphics systems on one device**

  Engine buttons (WebGPU / WebGL2) to compare both on one device.

- [ ] **Check both graphics choices on the same phone**

  Check Chrome and the Claude app browser on the Pixel 10 with both engines and all tiers. Record what actually ran. A silent fallback only counts as a run of the engine that rendered the frame.

- [ ] **Try showing more lights on a busy street**

  Clustered lighting (`ClusteredLighting` addon) to lift the light cap, once the port is confirmed. Use the measurements in 1.5 to decide whether the experiment is justified. Keep the fixed pool available for comparison.

**What the test taught us**

- WebGPU accepts `powerPreference` of `low-power` or `high-performance` only. `default` makes the adapter request throw, and three silently drops to WebGL2.
- The WebGL background color was never tone mapped. Through a render pipeline it is, which crushes dark backgrounds. The scene now clears to transparent and the mood color is laid behind it after tone mapping.
- One TSL node shared between `colorNode` and `aoNode` left stray bright pixels. Each now gets its own graph, passed down as a varying.
- Headless Chromium's software WebGPU drops its device a few seconds in, even for a plain three.js scene. WebGPU checks need a real device. Headless checks run on the WebGL2 path.

#### Phase 1: Foundation in the game

**V1 history** · **High impact** — Players should recognize their existing island after the graphics upgrade. Keep the noon view and movement speed as the first comparison.

- [x] **Keep the island playable on older browsers**

  Game on three r187 `WebGPURenderer` (WebGPU, with the automatic WebGL2 fallback). The old r170 copy and its addons are removed.

- [x] **Offer a safer quality setting after a crash**

  Tier choice and the crash guard in `graphics.js` (shared with the look test, `#tier-medium` works in the game too). Device loss on either engine is recorded, so the next load drops a tier.

- [x] **Keep the colors of land, trees and water familiar**

  Ground (`soil.js`), tree portraits (`scenery.js`), ocean and pond (`landscape.js`) ported to TSL. Colors match the old game pixel for pixel in headless checks (ocean 28,122,176).

- [x] **Keep sun shadows smooth when opening the map**

  Use one sun map on High and none on Medium and Low, retaining the original phone behavior. Map view lowers shadow intensity to hide shadows without recompiling.

- [ ] **Check that the island still looks good and runs well**

  Test WebGPU in both Pixel 10 browsers and on a desktop with a real GPU. Compare fps with the old game and inspect shadows, tree cards and ponds. Match the original noon view before comparing speed. Repeat while moving toward the pond.

- [x] **Make each material look right in the game**

  Crafted material pipeline (PBR, matte, palette) for models. See [1.2](#12-bring-material-definition-into-the-game) for the remaining comparisons.

- [x] **Let distant trees and grass darken at night**

  Tree cards and grass follow time of day through the shared `skyLight` tint (`atmosphere.js`). Cards are still daylight portraits, tinted, not rebaked.

**What the test taught us**

- WebGPURenderer tone maps the whole frame at the end, and ignores per-material `toneMapped:false`. Surfaces drawn as exact screen colors (water, ponds) go through `lighting/display.js`, which pre-compensates for ACES so they come out unchanged.
- `scene.fog` and the standard materials (Lambert, Toon, Basic) map to node materials automatically. Only `onBeforeCompile` patches and `ShaderMaterial`s needed porting.
- Derivatives (`dFdx`) must not sit inside a branch in WGSL. The soil fleck samples with explicit gradients every pixel and blends by a mask.

> **Ready when** the island looks the same or better at noon, with no fps loss.

#### Phase 2: Soft corners in the game

**V1 history** · **Medium impact** — A newly placed chair should settle visually onto the floor without interrupting the next edit. Measure the time until both the controls and shading are ready.

- [x] **Add soft shadows under furniture when it moves**

  Bake occlusion per placed object when it is placed or moved, against nearby objects, houses and a ground patch (`softcorners.js`).

- [x] **Reuse saved shadows when an island reopens**

  Cache bakes by signature in IndexedDB (`bakecache.js`), so a reload does not rebake.

- [x] **Update floor shadows after walls move**

  Bake house floors with walls as blockers after a house settles (1.5 s), cancelling stale bakes.

- [x] **Keep slow shadow work from interrupting play**

  Bake in a worker, with the sliced main-thread bake as a fallback (`bake-worker.js`, done in 1.5). Phone timing is still to check. Compare the fallback using the same drag.

- [x] **Share the shadow work for matching plants**

  Shared plant bake, hooked to `scenery.js` (done in 1.4). Toon items (rocks, starters) are skipped. Compare two copies in the same grove and watch the transition to distant trees.

- [ ] **Time how long shadows take on a phone**

  Check bake time, hitches, the 0.5 m House edge and the 40k vertex limit on a phone. Measure from releasing furniture until its shadow settles. Record the longest frame separately.

> **Ready when** placing furniture shows soft contact shading within a second, on a phone.

#### Phase 3: Light sources

**V1 history** · **High impact** — Turn an object into a light and watch nearby surfaces pick up its color. These are the original settings. See [1.3](#13-make-each-source-match-its-fixture) for later fixture controls.

- [x] **Save each light with the island**

  The first island save stored `record.light = {kind, color, intensity, schedule}`. Later work added `glow` and `anchor`.

- [x] **Give fires, lamps and screens different kinds of light**

  Start with lamp, fire (flicker), glow (wide and soft), strip (low and soft) and screen (cool shimmer).

- [x] **Fade between nearby lights while walking**

  Fixed light pool (high 16, medium 8, low 4), assigned by brightness and distance, with fades (`lights.js`).

- [x] **Keep bright spots away from walls**

  Estimate the anchor from the object’s height and push it out of wall boxes to avoid hot circles.

- [x] **Choose the color and strength of a light**

  The object panel controlled schedule, kind, color and strength. Independent glow came later in 1.3.

- [x] **Let lights come on at night**

  Offer always, night and off. The Sky panel controls time.

> **Ready when** you can select any object, make it a light, and see it light the room in its own color.

#### Phase 4: Post chain in the game

**V1 history** · **Medium impact** — The whole scene gets a softer finish at night. Compare the desktop effects with the lighter phone treatment at the same time of day.

- [x] **Give desktop rooms a warm glow at night**

  On High, `gamepost.js` applies screen AO, bloom, grade, vignette, light shafts and tilt-shift. These effects strengthen at night. Edge highlighting stays off to preserve the look.

- [x] **Keep the night easy to see on phones**

  On phones, `vignette.js` adds a soft vignette, a flat multiply tint (warm at low sun, cool at night) and a night exposure lift. Emissive-only glow was still open in this pass.

#### Phase 5: Time of day and atmosphere

**V1 history** · **High impact** — Move the sun and watch the sky, shadows and water follow. The early clock limits here describe that build. Use [1.6](#16-bring-the-outdoors-to-life) for the player-facing plan.

- [x] **Choose the time and length of a day**

  The atmosphere settings include time and cycle on/off. [Time flow](src/lib/engine/timeFlow.ts) offers Paused, Slow (1 h), Normal (24 min) and Fast (5 min). This pass had no game mode yet.

- [x] **Let daylight change smoothly from dawn to night**

  Set keyframes by sun height for night, twilight, golden light and day.

- [x] **Add a sun, moon and stars to the sky**

  Draw the gradient, sun disk and halo, horizon glow, moon and stars on the sky dome.

- [x] **Let the moon take over from the sun**

  One shadow-casting sky light that hands off from sun to moon.

- [x] **Keep shadows near the player while walking**

  Camera-following sun shadow map (2048, 140 m wide) with texel snapping. Not checked while walking on a real GPU.

- [x] **Add mist that warms up near sunset**

  Combine distance fog with low ground mist, warming toward a low sun (`fogNode` in `atmosphere.js`). Checked on WebGL2 only.

- [x] **Let sunlight and moonlight sparkle on water**

  Ocean and pond tint toward the low sun and sparkle more at dusk and dawn, with a glitter path under the sun or moon. The sun and moon cross the sky on an arc.

> **Ready when** scrubbing the time moves everything together, and dawn and dusk look their best.

#### Phase 6: Windows and rooms

**V1 history, partial** · **High impact** — Walk inside without a wall blocking the view and see light come through the correct window. Both partial items still need visible evidence under the stated conditions.

- [x] **Show lit windows from outside at night**

  Window glass glows at night when lamps inside are on (not checked up close yet).

- [~] **Bring daylight through the nearest sunny window**

  High uses the sun shadow for window daylight. Phones get one spot light outside the nearest sunny window (`lights.js`). The software run completed without errors but did not clearly show the beam. Compare the same interior with the window facing toward and away from the sun. Save a hardware capture before signing off.

- [~] **Keep indoor lights from shining through solid walls**

  Indoor lights drop to 30% strength when the player stands outside that house. One lamp casts real shadows on High and Medium so walls block it. Low has none. Indoor range limits reduce leaks. Phone verification remains open. Try each tier from the same spot outside. Compare the wall with a closed door, then with the door open.

- [x] **Lower walls that hide the player indoors**

  Lower the walls facing the camera smoothly when the player is inside.

#### Phase 7: Moods and authoring

**V1 history** · **Medium impact** — Pick a mood, tune its strength and return to it later. Compare a fresh island with a reloaded one before changing how presets are stored.

- [x] **Blend smoothly between five different moods**

  Save the Natural, Golden, Dreamy, Misty and Moonlit presets as plain data. Blend between them over 2.5 s (`atmosphere-moods.js`).

- [x] **Put time and lighting controls in one place**

  The Sky panel in `skypanel.js` includes a time scrubber, day length, mood chips and separate mood and light strength sliders.

- [x] **Remember the island’s sky settings**

  Store the scene under `elsewhere-atmosphere-v1`.

#### Phase 8: Polish

**V1 history** · **Small impact** — Notice fireflies, glints and sunbeams on an evening walk. Keep each accent only when it stays stable in motion and within the device budget.

- [x] **Add rays that point back to the sun**

  Light shafts toward a low sun (desktop, High). Sun position on screen is checked on WebGL2 only. WebGPU may need a flip.

- [x] **Make the island look like a miniature scene**

  Tilt-shift softening at the top and bottom of the screen (desktop, High).

- [x] **Add fireflies, floating dust and sparks**

  Fireflies at night, dust motes in low sun (`fireflies.js`), embers rising from lit fires (`embers.js`, not seen clearly in headless).

- [x] **Show a trail of light across the water**

  Water glitter path under the sun or moon (ocean and ponds).

### Risks

**V1 review** · **High impact** — Look for the failures a player will notice first on a walk or an edit. Record the view, tier and trigger before choosing a fix.

- **Slow shading in big rooms.** Count bake points and compare per-object work, caching, a worker and fewer rays on phones.
- **Light through walls.** Try shorter ranges and limit active lights to the relevant house when shadows are unavailable.
- **Screen-space flicker** at screen edges (GTAO, edges). Temporal smoothing if needed.
- **Over-normalized color.** Palette strength needs a slider so models do not all look alike.
- **TSL is still moving.** three renames TSL helpers between releases. Keep the package version pinned and re-check on any upgrade.
- **WebGPU on phones is young.** Drivers vary. The WebGL2 fallback and the crash guard stay in place.

### Files

**V1 reference** · **High impact** — Trace a visible problem to the smallest relevant file. Compare the test room with the live game before changing shared code that affects every island.

Engine paths below are relative to [src/lib/engine](src/lib/engine). The look test and package files are relative to the repository root.

| Path | Purpose |
| --- | --- |
| `look-test.html`, `src/styles/look-test.css`, `src/pages/look/` | The look test page |
| `lighting/tiers.js` | Tier choice, crash guard |
| `lighting/palette.js` | Color normalization |
| `lighting/materials.js` | Crafted and flat materials, shared uniforms, occlusion shader patch |
| `lighting/occlusion.js` | Per-vertex occlusion bake (CPU, BVH) |
| `lighting/emitters.js` | Lamp, string light and screen rigs, bounce lights |
| `lighting/post.js` | Screen AO, edges and bloom on High, with grading on all tiers |
| `lighting/environment.js` | Gradient sky reflections |
| `lighting/moods.js` | Mood presets |
| `lighting/engine.js` | WebGPU or WebGL2 choice |
| `package.json` → `three` | three.js r187 (WebGPU build) and the addons the look test uses |
| `gamepost.js`, `vignette.js` | In-game High effects and lightweight screen treatment |
| `package.json` → `three-mesh-bvh` | Fast raycasts for the bake (MIT) |
