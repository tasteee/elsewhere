# Phase 1 visual polish

Start with the original [visual baseline](visual-baseline/README.md). The scene fixtures are available at the root of the running game. Compare the same view before and after this phase.

| Scene | What to look for |
| --- | --- |
| `?baseline=room&time=night` | Floor and wall contact shading, fabric and wood finishes, TV surface brightness, warm bounce and the dark chair behind the wall |
| `?baseline=room&time=night&lamp=paper&mood=golden` | The same paper floor lamp and reading chair as the look test. Change `mood` between natural, golden, dreamy, misty and moonlit. |
| `?baseline=room&extras=on&mood=golden` | Leaf shapes and brass under each mood |
| `?baseline=fixtures&time=night` | Candle, pendant, mirror, string lights and an upstairs source |
| `?baseline=fixtures&time=night&view=outside` | Outside window glow, upstairs lamp, and wall spill. |
| `?baseline=fixtures&time=night&door=open` | Light at the open divider compared with the closed door |
| `?baseline=storefront&time=night` | A readable neon sign with a colored pool on the wall |
| `?baseline=shoreline&time=sunset` | Tree motion, pond glitter, fog, sun shafts on High and the campfire |
| `?baseline=street&time=night` | More fixtures than the light pool can hold, camera prioritization and fade during the six-second walk |

## In the game

- In **Furnish**, pick a light and cycle its schedule and fixture type. Custom color, dimmer and glow have separate controls. Turn on **Anchor** to drag the source in the screen plane. **Reset anchor** returns to the fixture's model position. **Preview night** leaves the island clock saved at its previous time. Undo and Duplicate include fixture settings.
- In **Sky**, use the palette slider to compare original colors with the corrected palette. **Saved moods** includes Cozy night and Neon night and lets you copy a mood, edit its sky and light tints, and save it by name. The sliders can still blend or reset it. Weather and foliage season save separately. Lightning flashes and rain audio are optional. Reduce Motion lowers the moving scenery and particles.
- Medium can opt into selective bloom in the Sky panel or with `?tier=medium&bloom=on`. Low and default Medium keep their direct render path. The graphics probe still isolates the real shadow maps and post effects. Fixture wall masks remain active across tiers.

## Rendering and edits

Material presets use explicit asset metadata or a material name, with a matte finish for unknown parts. High uses sky reflections. Lower tiers use cheaper sky fill. Existing placed objects retain their asset references and light schedules.

Fixture position and glow use recognized mesh or material bounds, with a height-based fallback. Openings and the nearest boundary spans clip pooled lights in the shader. The scene allocates real mapped shadows to the first pool slot on High and Medium. Matching floor and wall colors drive a restrained bounce light in the current room.

Occlusion geometry splitting and ray work run in a worker when available. Superseded jobs discard results, and the main thread can fall back to the existing sliced bake. The cache is versioned because the receiver setup and wall blockers changed. Shared plant shading is used by detailed instances and their distant portraits. The crowd scene and JSON report expose light assignments, waiting samples, handoffs and refresh time.

## Hardware sign-off

Use the existing [device matrix](visual-baseline/README.md) on Pixel 10 Chrome, the in-app browser and a desktop GPU. Compare cold and cached loads, inspect the same fixtures through all five original moods, and verify frame-time targets during the walk. Check real WebGPU shaft alignment and shadow stability, then compare Medium with selective bloom disabled and enabled.

In Furnish, rotate, lift, scale, duplicate, undo and reload a light while its anchor is visible. Preview clear, rain, thunderstorm and snow from inside and outside a house. The fixed light pool is the default. Use the street walk to determine whether visible light loss warrants a clustered renderer.

## Software checks

The Medium night room shows the illuminated TV and the darker adjoining room. [Room capture](visual-baseline/phase-one-room-night.webp)

Chromium 145 with SwiftShader drew the room on High and on Medium with selective bloom enabled. Both runs assigned the room's two fixtures, and WebGL2 reported no shader errors. The Low crowded street presented 26 candidate samples to the four-slot pool. The hardware walk is still needed to judge whether its handoffs are visible in play.

The Low-tier controls saved a mood and camera bookmark, exported a 390 × 620 PNG, and restored the island's rain setting after a snow preview. These are smoke checks. They do not establish the phone or desktop frame-time targets.

The Low storefront completed 12 cold bake jobs. A warm reload reused all 12 with zero fresh ray jobs.

The Furnish smoke check dragged a starter lantern's anchor, duplicated it, undid the duplicate and verified its local anchor after reload.

## Water colors

The ocean, ponds and stream take their colors from `src/lib/engine/waterPalette.ts`, which `atmosphere.js` updates with the time of day, weather and mood. Clear Natural daylight is the base blue. There is no separate water control.

Lit outdoor lamps within reach of water also pool their color on it at night. `lights.js` passes the six closest to the player to the water shaders through `waterLamps` in `lighting/display.js`. Indoor lamps are left out, and pools follow the light pool's fades. With more than six lamps by the water, the farthest pools switch without a fade. Try `?baseline=shoreline&time=night`, where the campfire lights the pond.
