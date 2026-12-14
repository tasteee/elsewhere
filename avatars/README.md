# Elsewhere avatars

[Implementation plan](../docs/avatar-wardrobe.md) · [Runtime catalog](v1/catalog.json) · [Blender source](source/Elsewhere-Wardrobe.blend)

![Fifteen Elsewhere looks in order from Track to Ribbon](v1/lookbook.jpg)

Each GLB stands alone. The preview shows posed characters. The files open in a T-pose with a shared 17-joint rig and no animation clips. Start with Track for the first playable integration.

| Preset | Clothes | Fringe / back | Triangles |
| --- | --- | --- | ---: |
| [Track](v1/Track.glb) | Athletic set, gloves and sneakers | Sweep / Bun | 19,316 |
| [Sundae](v1/Sundae.glb) | Striped sleeves, bows and ruffled shorts | Bangs / Bob | 30,832 |
| [Nocturne](v1/Nocturne.glb) | Velvet bodice, flared skirt and long gloves | Sweep / Waves | 22,128 |
| [Muse](v1/Muse.glb) | Belted jacket, layered skirt and tall boots | Sweep / Straight | 20,620 |
| [Raven](v1/Raven.glb) | Knit hoodie, lace-up shorts, gloves and fur boots | Sweep / Ponytail | 26,712 |
| [Rebel](v1/Rebel.glb) | Vest, plaid tie and pleated skirt | Bangs / Waves | 23,488 |
| [Hexheart](v1/Hexheart.glb) | Heart top, sheer sleeves, plaid skirt, sheer tights and platform boots | Bangs / Waves | 23,180 |
| [Frosting](v1/Frosting.glb) | Heart tee, fur jacket, striped pleats and lace-up knee boots | Sweep / Waves | 23,740 |
| [Prism](v1/Prism.glb) | Plaid blazer, holo bustier, holo skirt and thigh-high boots | Bangs / Straight | 26,220 |
| [Kitty](v1/Kitty.glb) | Cat crop tee, ruffle mini, fishnets, combat boots and arm warmers | Sweep / Straight | 35,190 |
| [Petal](v1/Petal.glb) | Puff-sleeve top, pleated skirt, heart belt and frill socks | Bangs / Bob | 21,108 |
| [Pixie](v1/Pixie.glb) | Butterfly bodice, tulle fairy skirt, ribbon sandals and wings | Sweep / Waves | 27,436 |
| [Candy](v1/Candy.glb) | Striped sweater, lace mini, heart belt and bow thigh-highs | Sweep / Ponytail | 19,256 |
| [Lilac](v1/Lilac.glb) | Cropped hoodie, lace cami, harness, plaid and tulle skirt, and a big bow | Bangs / Waves | 25,598 |
| [Ribbon](v1/Ribbon.glb) | Cable knit with ribbon lacing, tiered ruffle mini and lace thigh-highs | Sweep / Straight | 22,124 |

## Five new looks

![Orbit, Ballet, Rosette, Heartbreak and Encore on the Track rig](v1/collection.jpg)

Approach a wardrobe or dresser and choose **Change outfit**. Scroll to the end of **Looks** for these presets. Use the individual tabs to mix pieces. Belts travel with skirts and stockings travel with boots. The cap fits the low bun. Other hairstyles may intersect it.

| Preset | Clothes | Extra | Triangles |
| --- | --- | --- | ---: |
| [Orbit](v1/Orbit.glb) | Star crop top, charcoal pleats and star boots | Star drops | 24,244 |
| [Ballet](v1/Ballet.glb) | Ribbed knit, lace-up tiers, ribbon cuffs and bow boots | Pearl band | 28,024 |
| [Rosette](v1/Rosette.glb) | Floral bell sleeves, ribbon flares and pink boots | Nova drops | 32,032 |
| [Heartbreak](v1/Heartbreak.glb) | Striped crop, heart belt pleats and bow thigh-highs | Heart drops | 25,576 |
| [Encore](v1/Encore.glb) | Argyle sweater, studded tiers and pink-laced boots | Star cap | 28,880 |

These additions are in the GLBs only. Import them directly to edit in Blender. They share Track’s skeleton and use interpolated garment morphs. The fitting room and player apply the same saved shape weights to equipped pieces.

## Personalize your avatar

Open **Change outfit** at a wardrobe or dresser. **Eyes** has three shapes, an eye-tilt slider, custom iris color and a blink preview. **Colors** has skin and hair palettes and individual dye controls for each equipped garment. **Shape** adjusts build, shoulders, chest, waist, hips, face width and chin.

Choosing a preset in **Looks** swaps its clothes. **Use preset hair and colors** applies the rest of its styling. Save a named look to reuse the complete appearance. **Apply** saves the changes and equips the look. Back or Escape lets you discard a draft. Looks are stored independently of your island.

## Stance and walk

She stands with her feet under her hips and her knees straight. In the walk, her hips roll toward the leg that carries her weight and twist a little with each step, her chest turns back against the hips, and each swinging leg reaches in toward the middle so her steps land close together. Skirts follow the hips and blend smoothly into both thighs, so the hem swings without tearing at the front or back. The pose lives in `wardrobe.js`, and the constants at the top of the walk code set how strong each part is.

## Extras

The accessory slot holds pieces that sit on top of an outfit: Hexheart's hair bows, Frosting's butterfly clip, Pixie's wings, Lilac's big black bow, and Ribbon's pink hair bow. Like gloves, it can be left empty, and it shows in the fitting room under Extras.

## Using the catalog

Resolve each file relative to the catalog URL. IDs are lowercase. Filenames and node names are case-sensitive. Each preset lists exact GLTF node names, sRGB color defaults, byte count, triangle and primitive counts, and SHA-256. Null hands means bare hands. Null accessory means no extra piece. Repeated hair names denote the same style. Canonicalize by slot and node name, and use the first matching catalog entry as the default source. Prefer an already loaded compatible source. Apply the player's colors after assembly.

Keep the avatar catalog separate from the root furniture catalog. None of these assets is a placeable object. The Blender file and lookbook are for authoring and review. The game only needs the catalog and selected GLBs.

## Adding an item

1. Duplicate a similar mesh in the Blender source. Keep the rest pose, origin, vertex groups, armature modifier, material roles and matching shape keys. Fit to the core with no pose or slider applied.
2. Keep the six core nodes. Show one top, bottom, footwear set, fringe and back style, plus optional gloves and an optional accessory such as wings or a hair bow. Match viewport and render visibility. Check that the base layer remains covered.
3. Export visible objects with skinning, morphs and named materials. Exclude the camera and studio lights. Reopen the GLB and compare the actual joint order, hierarchy and inverse binds with Track. Check the complete mesh groups, including all material primitives.
4. Add or update the catalog entry with measured counts, exact names, colors and file digest. Preserve published IDs. A changed rig requires its own version and compatibility path.
5. Check the item in the movement and fitting matrix in the implementation plan. Review the back of the character at the ordinary follow distance as well as a close-up.
