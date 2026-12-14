# Phase 3.2 · Avatar and wardrobe implementation

[Roadmap](../ROADMAP.md#32-personalize-the-player) · [Lookbook and model files](../avatars/README.md) · [Catalog](../avatars/v1/catalog.json)

**First playable goal** — walk the island in Track, turn, jump three times and enter a doorway with the same controls and clearance as today. Then equip Sundae sleeves, a Rebel skirt and Muse boots without restarting the game.

The game loads Track on the island and opens the fitting room from a placed wardrobe or dresser. The [avatar guide](../avatars/README.md#personalize-your-avatar) describes the controls. The stages below retain the design and acceptance checks. Device and movement checks are tracked in F. Networked visits follow in Phase 5.

## A · Put one rig on the island

**Files** — keep orchestration in [index.html](../index.html). Add `avatars/player.js` for loading and `avatars/pose.js` for animation. Use the existing Three.js import map and GLTFLoader.

1. Keep the existing `avatar` group, its position object, spawn transform and yaw. Motion, studio, atmosphere, shadows and the map marker already follow this identity. Group the procedural pieces under a fallback visual. Retain the `waist` pivot and mount both visuals under it.
2. Load the catalog and Track asynchronously using module-relative URLs. Skip the furniture loader. Its local branch bakes plants and its catalog branch applies furniture scale, materials and palette adjustments. Preserve the GLB skin, morphs and material names.
3. Place an unscaled mount at local Y −1.05 under the waist, which starts at Y 1.05. Scale the imported child uniformly. Measure Track once with feet at the origin and eyes facing +Z. Start near 1.42× for the roughly 1.69 m export and the existing roughly 2.4-unit player. Confirm eye line, ground contact and door clearance. Freeze that calibration across outfits. Ignore hair, shoes and raised arms when setting scale.
4. Leave [motion.js](../motion.js) in charge of movement. Preserve radius 0.34, body height 2.12, step 0.8 and the follow target at smoothed ground level + 0.65. Keep walk speed, orbit, map zoom and jump timing intact. Apply visual offsets once.
5. Capture bone rest quaternions before posing. Convert desired arm-down rotations to bone-local space. Drive opposite arm and thigh swings with speed, bend the shins during tuck and ease back to rest on landing. Start each frame from the rest pose to prevent drift. No preset includes animation clips.
6. In `animateJump`, keep the waist flip, squash, step offset and Jump / Flip / Boost labels. Send grounded state, stride, tuck and time to the active visual before the existing label early return. Only the fallback animates the two procedural legs. Keep the baseline path deterministic.
7. Show Track only after validation and the initial pose. On load, parse or rig failure keep the fallback playable and offer retry. Introduce a temporary `?avatar=track` opt-in for review. Preserve the existing baseline visual unless explicitly testing a fixed avatar fixture.

**Accept** — cold start under throttling, offline fallback and retry all preserve player position. Walk, turn, stop on a stair, jump, flip, delay Boost and land. Compare the marker, camera and foot contact with the fallback. No T-pose flash, double rotation or duplicate player.

## B · Assemble a mixed outfit on one skeleton

**Files** — add `avatars/catalog.js` for lookup and loading and `avatars/assemble.js` for binding, ownership and swaps.

| Slot | Contract |
| --- | --- |
| Core | Keep Body, Base, Face, Expression, Eyes and Hair_Base once per player. Base supplies fitted coverage: a bandeau and a low-rise brief whose pattern and colors the player picks. |
| Clothing | Exactly one Top, Bottom and Feet. Feet includes legwear. Hands and Accessory can be empty. Nocturne and Muse split at the waist. |
| Hair | One fringe from Sweep or Bangs and one back from Bun, Bob, Waves, Straight or Ponytail. |
| Accessories | One optional accessory, such as a hair bow, skinned to the rig like clothing. Future rigid accessories: define local anchor offsets for Head, Chest, Hips and Hand.L / Hand.R. Rigid accessories follow bones. Deforming items use skin weights. |

- Load one dressed preset for a complete look. For a mix, reuse the current core and fetch only missing donor presets. Each file duplicates the core. Extract the requested node with all child primitives, then release the unused donor instance. Never attach an entire second character.
- Cache immutable source assets by URL. Use the vendored [SkeletonUtils](../vendor/three-r187/addons/utils/SkeletonUtils.js) clone for an independent preview or visitor. Resolve original GLTF node names through loader associations where necessary. Runtime bone names may have punctuation removed. Validate the catalog joint order, parent structure and inverse bind matrices before sharing the live skeleton.
- For each donated skinned primitive, preserve its original local-to-rig transform and bind matrix. Bind to the live skeleton in matching joint order. Reject mismatches with a visible fallback. Do not reparent donor bones or compute fresh inverse binds from an animated pose.
- Stage an entire change offscreen. Apply current shapes, materials and pose before revealing it. Use a selection revision so slow responses cannot overwrite newer choices. Commit all changed slots together. On failure keep the last working look. Evict failed promises so retries work.
- Dispose instance-owned materials and temporary skeletons on removal. Reference-count shared geometry and textures. Bound the inactive source cache and release it on memory pressure.

**Accept** — equip the mixed example above with Raven gloves and a bob. Rotate 360°, trigger all jumps, remove the gloves and reverse the last change. One body and one rig remain. Rapidly select three presets on a slow connection. The last choice wins.

## C · Colors, eyes and material isolation

**Files** — add `avatars/appearance.js`. Build per-instance indexes of material roles and morph dictionaries at assembly time.

| Editor control | Target and behavior |
| --- | --- |
| Skin | Skin, Ear and Blush. Preserve warm accent differences. Keep Lip independently addressable. |
| Hair | Hair and HairLight. Keep HairDark as a separate brow role. |
| Eyes | Iris and IrisLight. Preserve Ink and White. Start with round, almond and upturned presets using Almond and Upturn. |
| Clothing | Key overrides by slot, item and material role. Clone shared colors such as Ocean per slot so dyeing a top cannot recolor Base or bottoms. |

Store colors as sRGB hex. Convert once through the renderer's color management. Derive highlight and accent values in linear space, using the exported palette as the reference. Clone mutable materials once per avatar and editable role. Reuse the clones while dragging a picker.

Use normalized morph weights. During a blink multiply the saved Almond and Upturn weights by one minus Blink, then restore them when the eyes reopen. Keep Blink transient. Additional eye meshes should share head binding, FaceWidth and Chin, plus compatible eyelid shapes. Check eyelashes, brows, catchlights and lid closure in close-up.

**Accept** — preview two copies of the same preset with different palettes. Change one avatar's skin, iris, fringe and top. The other character, furniture and original cached asset remain unchanged. Switching clothes alone retains the face and colors.

## D · Mobile fitting room and saves

**Files** — add `avatars/editor.js`, `avatars/editor.css` and `avatars/profile.js`. Wire the play HUD in index.html and expose pad cancellation in [controls.js](../controls.js).

1. Open **Style** from ordinary play while grounded. Make editing mutually exclusive with build, photo and baseline modes. Close the sky panel, clear held keys, cancel camera drag and zoom, release pad capture and reset the thumb. Block jump, movement, map changes and world taps until exit. Guard keyboard shortcuts as well as touch controls.
2. Copy the committed profile into a draft. Render a separate posed clone against neutral light with the existing renderer, saving and restoring render state. Suspend normal world drawing while the editor fills the screen. Keep the world camera, time settings and real avatar untouched. Pause unnecessary effects on low tiers.
3. Use a full-body preview above a scrollable sheet on phones and beside the controls on desktop. Support drag to turn, front/back, face zoom, readable swatch names, keyboard focus and visible Apply and Cancel. Keep the selected item visible when scrolling. Provide tabs for Looks, Clothes, Hair, Eyes, Skin and later Shape.
4. Offer **Wear clothes** for a clothing-only swap and **Use full look** for the complete preset. Preserve the player's skin unless explicitly edited. Group slider gestures into single undo steps. Support reset per field, reset outfit and named looks. Cancel, Escape and back discard the draft. Warn before abandoning unsaved changes.
5. Validate and persist on Apply. Commit visually only when the selected assets are ready. On quota or storage denial keep the draft open with retry and an explicit session-only option. On exit release preview resources, restore HUD focus and camera state, and discard stale loads.

### Profile contract

Use a separate local key `elsewhere-avatar-v1`. The existing `elsewhere-v1` array belongs to island placements. Keep the active appearance and named snapshots in a versioned envelope. Each saved look copies the appearance fields and has its own stable ID and display name. The example starts with one mixed look.

```json
{
  "version": 1,
  "rig": "elsewhere-17-v1",
  "active": {
    "slots": {
      "top": "Top_Sundae",
      "bottom": "Bottom_Rebel",
      "feet": "Feet_Muse",
      "hands": null,
      "fringe": "Hair_Bangs",
      "hair": "Hair_Bob"
    },
    "colors": { "skin": "#ffbe98", "hair": "#efacce", "iris": "#3288bd" },
    "dyes": { "top": { "Top_Sundae": { "Sky": "#6eaeef" } } },
    "shapes": { "Almond": 0.35, "Upturn": 0.2 }
  },
  "looks": []
}
```

Treat these published node names as stable item IDs in v1. Map renamed items with aliases on migration. Resolve each ID against the correct catalog slot. Validate six-digit hex, finite weights in 0–1 and bounded text. Missing weights default to zero. Separate requested and resolved IDs so a missing item can return later. Fall back to Track per required slot, bare hands for missing gloves and no accessory for a missing one. Avoid silently replacing unknown future versions. Save only choices, never GLB bytes, scene nodes, arbitrary URLs or animation state.

**Accept** — save a named look, change islands locally or regenerate terrain, reload and restore it. Compare the island save before and after editing alone. Exercise Cancel, denied storage, malformed JSON, a missing donor, repeated open/close and an interrupted touch. No stuck movement, lost choices or accidental placements.

## E · Body and head shapes

All styles remain available to every body. Use continuous controls and optional named combinations. There is no sex or gender field.

- Apply Waist, Hips, Shoulders, StraightChest and Build to Body, Base and all equipped garment primitives with matching keys. Apply FaceWidth and Chin to Face, Expression, Eyes and compatible hair. Resolve weights by key name on every primitive, including items loaded after editing.
- Keep one neutral reset and separate original and draft values. Start with conservative tested ranges. The current keys are a starting point for proportions. Add new silhouettes in Blender with corresponding garment, hair and face corrections before exposing them in the UI.
- Test each endpoint, the midpoint and combined extremes in front, profile and rear views. Inspect waistband coverage, shoulder seams, elbows, skirt folds, knees, boots, side locks, earrings and eye alignment. Repair weights or add corrective shapes where clipping appears.
- For future height and limb-length changes, design a coordinated skeleton, stride and foot placement pass. Review head clearance and camera framing separately before changing any gameplay collider.

**Accept** — a saved shape survives a full clothing swap, photo close-up and reload. Changing the chin keeps eyes and hair aligned. No exposed gaps in the supported slider ranges during the movement route.

## F · Release checks and future visits

| Check | Procedure and pass condition |
| --- | --- |
| Asset contract | Inspect GLB headers, file hashes, skin, joint order, inverse binds, group names, required material roles and shape keys. Reject broken entries before publishing. |
| Motion | Run every preset and the mixed example through idle, turning, a doorway, slopes, stairs, all three jumps and landing. Film the rear follow view. No detached sleeves or duplicate feet. |
| Lighting | Use [baseline scenes](visual-baseline/README.md) at noon, sunset and night. Compare skin, dark fabrics, white trims, hair highlights and ground contact. Confirm camera-facing walls still cut away. |
| Modes | Move between follow, map, build, photo and dressing. Check touch rotation, focus, held keys and restoration. Baseline runs must ignore personal saves and avoid writing profiles. |
| Performance | Compare the same route with the procedural player, Track and Sundae on phone and desktop. Record transfer bytes, frame-time median and p95, render calls, triangles and memory after 20 swaps. Require stable memory after warm-up and preserve the device tier's frame target. |
| Visits | In Phase 5 send versioned appearance choices only. Resolve against trusted local items, isolate each visitor's materials and rig, and remove them on disconnect. A host island cannot overwrite the visitor's profile. |

The current presets contain 19,256–35,190 triangles and 27–38 GLTF primitives each. Kitty is the largest because of its fishnet legwear. Measure actual render calls, including shadows. Start with one preset download and load donors on demand. If mixed looks cause repeated full downloads, export a shared core and per-slot assets from the Blender source while preserving item IDs. Profile before merging materials that need separate dyes. Use the map locator at long distance and limit distant visitor animation work.

**Rollout** — enable the new visual by default after the local gates pass. Retain the procedural fallback for failed loads. Keep profile reads backward compatible so disabling the new renderer never erases a saved look.
