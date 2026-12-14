# Visual baseline

Open a reference scene in the game and expand the title at the top left. Pick noon, sunset or night, run the six-second walk and download the measurements. Use **Open clean frame** for a still of the starting view. Each scene has one fixed starting position and camera per viewport shape.

| Scene | What to compare |
| --- | --- |
| [Furnished room](../../?baseline=room) | Wood table, fabric chair, brass lamp, glass and TV. Compare the chair and floor across the closed partition for light spill. |
| [Neon storefront](../../?baseline=storefront) | Colored pools of light, the brightness of the sign itself and the light visible through the closed window. |
| [Tree-lined pond shore](../../?baseline=shoreline) | Pond glitter, fog, dust, foliage and campfire embers against a longer view. |

Open these URLs on the running site. GitHub's source browser displays the files, so use a static server at the repository root for a branch preview.

## Compare engines and effects

1. Capture the same scene, time, viewport and framing once on each device and browser. Use the menu to request WebGPU or WebGL2. The JSON records the actual backend, including when WebGPU falls back.
2. Capture [the look test](../../look-test.html?engine=webgl&tier=medium) at Daylight, Golden hour and Night with the same viewport and tier. Compare the shared armchair, table, rug and TV. The look test has its own room, camera and light rig.
3. In the [graphics probe](../../device-probe.html), compare Direct render, Shadow maps, Full-screen effects and Shadows and effects together in one session. Return to the probe to see the last step reached.
4. On WebGL2, use **Simulate WebGL2 loss** from a probe step. The error should stay visible until you choose **Retry 3D**. Check that the retry uses a lower tier and the regular island still opens.

Use a fresh browser profile for a cold bake. Reload the same scene in the same profile for a cached bake. First frame measures the first successful draw. Interaction time measures the first draw with the scene models loaded. Settled time includes model loading and initial bake work. Cold bake time counts ray sampling and its frame yields. Cached bake time includes preparing receiving geometry and loading the saved shading. Walk timings count intervals between rendered frames and include time spent waiting for the renderer.

## Device sign-off

| Device | Tiers | Checks |
| --- | --- | --- |
| Pixel 10 Chrome | Medium and Low | WebGPU and WebGL2 where available, steady walking, model loading, cold and warm bakes, retry after context loss |
| Pixel 10 in-app browser | Medium and Low | Same capture matrix, especially startup and recovery |
| Desktop with a hardware GPU | High | WebGPU and WebGL2, low-sun shaft alignment, shadow stability during the walk, and toggling shadows independently of post |

On each device compare fog and pond glitter at sunset, dust in low sun, window beams in daylight, pane glow at night, and campfire embers. Use the regular island's Sky panel to check scrubbing time, toggling a cycle and switching moods. Track the 30 fps Medium and 60 fps High walk targets separately from visual defects.
