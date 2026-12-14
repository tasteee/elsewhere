# Elsewhere avatars

[Implementation plan](../docs/avatar-wardrobe.md) · [Runtime catalog](v1/catalog.json) · [Blender source](source/Elsewhere-Wardrobe.blend)

![Six Elsewhere looks in order from Track to Rebel](v1/lookbook.jpg)

Each GLB stands alone. The preview shows posed characters. The files open in a T-pose with a shared 17-joint rig and no animation clips. Start with Track for the first playable integration.

| Preset | Clothes | Fringe / back | Triangles |
| --- | --- | --- | ---: |
| [Track](v1/Track.glb) | Athletic set, gloves and sneakers | Sweep / Bun | 19,316 |
| [Sundae](v1/Sundae.glb) | Striped sleeves, bows and ruffled shorts | Bangs / Bob | 30,832 |
| [Nocturne](v1/Nocturne.glb) | Velvet bodice, flared skirt and long gloves | Sweep / Waves | 22,128 |
| [Muse](v1/Muse.glb) | Belted jacket, layered skirt and tall boots | Sweep / Straight | 20,620 |
| [Raven](v1/Raven.glb) | Knit hoodie, lace-up shorts, gloves and fur boots | Sweep / Ponytail | 26,712 |
| [Rebel](v1/Rebel.glb) | Vest, plaid tie and pleated skirt | Bangs / Waves | 23,488 |

## Using the catalog

Resolve each file relative to the catalog URL. IDs are lowercase. Filenames and node names are case-sensitive. Each preset lists exact GLTF node names, sRGB color defaults, byte count, triangle and primitive counts, and SHA-256. Null hands means bare hands. Repeated hair names denote the same style. Canonicalize by slot and node name, and use the first matching catalog entry as the default source. Prefer an already loaded compatible source. Apply the player's colors after assembly.

Keep the avatar catalog separate from the root furniture catalog. None of these assets is a placeable object. The Blender file and lookbook are for authoring and review. The game only needs the catalog and selected GLBs.

## Adding an item

1. Duplicate a similar mesh in the Blender source. Keep the rest pose, origin, vertex groups, armature modifier, material roles and matching shape keys. Fit to the core with no pose or slider applied.
2. Keep the six core nodes. Show one top, bottom, footwear set, fringe and back style, plus optional gloves. Match viewport and render visibility. Check that the base layer remains covered.
3. Export visible objects with skinning, morphs and named materials. Exclude the camera and studio lights. Reopen the GLB and compare the actual joint order, hierarchy and inverse binds with Track. Check the complete mesh groups, including all material primitives.
4. Add or update the catalog entry with measured counts, exact names, colors and file digest. Preserve published IDs. A changed rig requires its own version and compatibility path.
5. Check the item in the movement and fitting matrix in the implementation plan. Review the back of the character at the ordinary follow distance as well as a close-up.
