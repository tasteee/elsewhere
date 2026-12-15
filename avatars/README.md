# Elsewhere avatars

[Implementation plan](../docs/avatar-wardrobe.md) · [Runtime catalog](../public/avatars/v1/catalog.json) · [Blender source](source/Elsewhere-Wardrobe.blend)

![Fifteen Elsewhere looks in order from Track to Ribbon](../public/avatars/v1/lookbook.jpg)

Each GLB stands alone. The preview shows posed characters. The files open in a T-pose with a shared 17-joint rig and no animation clips. Start with Track for the first playable integration.

| Preset | Clothes | Fringe / back | Triangles |
| --- | --- | --- | ---: |
| [Track](../public/avatars/v1/Track.glb) | Athletic set, gloves and sneakers | Sweep / Bun | 21,904 |
| [Sundae](../public/avatars/v1/Sundae.glb) | Striped sleeves, bows and ruffled shorts | Bangs / Bob | 33,420 |
| [Nocturne](../public/avatars/v1/Nocturne.glb) | Velvet bodice, flared skirt and long gloves | Sweep / Waves | 24,716 |
| [Muse](../public/avatars/v1/Muse.glb) | Belted jacket, layered skirt and tall boots | Sweep / Straight | 23,208 |
| [Raven](../public/avatars/v1/Raven.glb) | Knit hoodie, lace-up shorts, gloves and fur boots | Sweep / Ponytail | 29,300 |
| [Rebel](../public/avatars/v1/Rebel.glb) | Vest, plaid tie and pleated skirt | Bangs / Waves | 26,076 |
| [Hexheart](../public/avatars/v1/Hexheart.glb) | Heart top, sheer sleeves, plaid skirt, sheer tights and platform boots | Bangs / Waves | 25,768 |
| [Frosting](../public/avatars/v1/Frosting.glb) | Heart tee, fur jacket, striped pleats and lace-up knee boots | Sweep / Waves | 26,328 |
| [Prism](../public/avatars/v1/Prism.glb) | Plaid blazer, holo bustier, holo skirt and thigh-high boots | Bangs / Straight | 28,808 |
| [Kitty](../public/avatars/v1/Kitty.glb) | Cat crop tee, ruffle mini, fishnets, combat boots and arm warmers | Sweep / Straight | 37,778 |
| [Petal](../public/avatars/v1/Petal.glb) | Puff-sleeve top, pleated skirt, heart belt and frill socks | Bangs / Bob | 23,696 |
| [Pixie](../public/avatars/v1/Pixie.glb) | Butterfly bodice, tulle fairy skirt and ribbon sandals | Sweep / Waves | 29,272 |
| [Candy](../public/avatars/v1/Candy.glb) | Striped sweater, lace mini, heart belt and bow thigh-highs | Sweep / Ponytail | 21,844 |
| [Lilac](../public/avatars/v1/Lilac.glb) | Cropped hoodie, lace cami, harness, plaid and tulle skirt, and a big bow | Bangs / Waves | 28,186 |
| [Ribbon](../public/avatars/v1/Ribbon.glb) | Cable knit with ribbon lacing, tiered ruffle mini and lace thigh-highs | Sweep / Straight | 24,712 |

## Five new looks

![Orbit, Ballet, Rosette, Heartbreak and Encore on the Track rig](../public/avatars/v1/collection.jpg)

Approach a wardrobe or dresser and choose **Change outfit**. Scroll to the end of **Looks** for these presets. Use the individual tabs to mix pieces. Belts travel with skirts and stockings travel with boots. The cap fits the low bun. Other hairstyles may intersect it.

| Preset | Clothes | Extra | Triangles |
| --- | --- | --- | ---: |
| [Orbit](../public/avatars/v1/Orbit.glb) | Star crop top, charcoal pleats and star boots | Star drops | 24,244 |
| [Ballet](../public/avatars/v1/Ballet.glb) | Ribbed knit, lace-up tiers, ribbon cuffs and bow boots | Pearl band | 28,024 |
| [Rosette](../public/avatars/v1/Rosette.glb) | Floral bell sleeves, ribbon flares and pink boots | Nova drops | 32,032 |
| [Heartbreak](../public/avatars/v1/Heartbreak.glb) | Striped crop, heart belt pleats and bow thigh-highs | Heart drops | 25,576 |
| [Encore](../public/avatars/v1/Encore.glb) | Argyle sweater, studded tiers and pink-laced boots | Star cap | 28,880 |

These additions are in the GLBs only. Import them directly to edit in Blender. They share Track’s skeleton and use interpolated garment morphs. The fitting room and player apply the same saved shape weights to equipped pieces.

## Personalize your avatar

Open **Change outfit** at a wardrobe or dresser. **Looks**, **Face**, **Hair**, **Body** and **Clothes** sit along the bottom. Above them, the picker on the left names the collection shown in the strip. **See all** opens a searchable library.

Tap a portrait to try it on. Tap it again, or tap the garment on the character, to edit its colors. **Clothes → Wearing** lists everything on. Proportions open one slider with step buttons, an exact value and Reset. Undo and Redo cover every change.

Drag the preview to turn or pan, and pinch or scroll to zoom. Double-tap resets the view. Drag the grip on the panel, or tap the current tab, to shrink it and look at the outfit.

**Looks → Saved → Save look** names an **Outfit** (clothes and underwear, with optional hair) or a **Full look** (also face, skin and body). Favorite a saved look to wear it from the game menu without opening the studio. **Apply** equips and saves independently of the island. The back button offers to discard unsaved changes.

## Stance and walk

She stands with her feet under her hips and her knees straight. In the walk, her hips roll toward the leg that carries her weight and twist a little with each step, her chest turns back against the hips, and each swinging leg reaches in toward the middle so her steps land close together. Skirts follow the hips and blend smoothly into both thighs, so the hem swings without tearing at the front or back. The pose lives in `wardrobe.js`, and the constants at the top of the walk code set how strong each part is.

## Extras

Hair clips, earrings and necklaces are separate slots, so one of each can be worn together. Each can be left empty. Pixie has no extra. Her old wings mesh, Accessory_Pixie, stays in the Blender file but no preset uses it.

## Underwear

Base is a strapless bandeau and a low-rise cheeky brief, each with a thin trim at the edges. It stays under every look. The player picks a pattern (Solid, Stripes, Dots or Gingham) and two colors in the fitting room under **Clothes → Underwear**, where the outer clothes step aside while styling: Fabric is the fabric and Trim is the edging and the pattern's second color. The default is pink with white trim. The choice is saved in the profile as `underwear` and carries over when she changes looks.

In the GLB, Base has two materials: `Undies` for the fabric and `UndiesTrim` for the edging. Patterns are drawn in the shader from the rest-pose position, so they stay put on the fabric as she moves. `setUnderwear` in `wardrobe.js` applies a choice at runtime.

## Using the catalog

Resolve each file relative to the catalog URL. IDs are lowercase. Filenames and node names are case-sensitive. Each preset lists exact GLTF node names, sRGB color defaults, byte count, triangle and primitive counts, and SHA-256. Null hands means bare hands. Null accessory means no extra piece. Repeated hair names denote the same style. Canonicalize by slot and node name, and use the first matching catalog entry as the default source. Prefer an already loaded compatible source. Apply the player's colors after assembly.

Keep the avatar catalog separate from the root furniture catalog. None of these assets is a placeable object. The Blender file and lookbook are for authoring and review. The game only needs the catalog and selected GLBs.

## Adding an item

1. Duplicate a similar mesh in the Blender source. Keep the rest pose, origin, vertex groups, armature modifier, material roles and matching shape keys. Fit to the core with no pose or slider applied.
2. Keep the six core nodes. Show one top, bottom, footwear set, fringe and back style, plus optional gloves and an optional accessory such as a hair bow. Match viewport and render visibility. Check that the base layer remains covered.
3. Export visible objects with skinning, morphs and named materials. Exclude the camera and studio lights. Reopen the GLB and compare the actual joint order, hierarchy and inverse binds with Track. Check the complete mesh groups, including all material primitives.
4. Add or update the catalog entry with measured counts, exact names, colors and file digest. Preserve published IDs. A changed rig requires its own version and compatibility path.
5. Check the item in the movement and fitting matrix in the implementation plan. Review the back of the character at the ordinary follow distance as well as a close-up.
