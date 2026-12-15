# Wearables for Elsewhere · Creator workflow proposal

[Wardrobe design](wardrobe-design.md) · [Bazaar](island-design.md#bazaar) · [Roadmap](../ROADMAP.md#v2-or-later)

**V2 candidate.** This is a proposal for the kit, importer and tests to build. The example names below describe a future interface. They are not downloadable tools or a promise that an arbitrary Blender export will fit. Private import should work before public publishing opens.

**Success case.** A creator makes a cropped jacket with two dyeable panels, tries it over a tee on their own avatar and shares it at a bazaar. A visitor with different shoulders and proportions can try the same version, change the lining and sit without the jacket cutting through their back. Neither player needs to change their body to wear it.

## What we give a creator

- A versioned Blender starter file containing the canonical rest pose, scale reference, skeleton, skin weights, body and head controls, named attachment points and separate reference copies for fitting. Include the supported Blender and exporter versions, coordinate conventions and explicit redistribution terms. Provide a garment shell with stable vertex order and separate fitting guides for close and loose layers.
- Three annotated examples with editable source and known-good exports. Start with a rigid earring, fitted tee and hairstyle with a hat-compatible version. Include a test animation set, a private in-game preview room and expected turnarounds under neutral light. Highlight seams that usually fail, such as underarms and waistbands.
- A machine-readable contract and a short human-readable copy suitable for a creator or their AI assistant. Include rig version, bone hierarchy and rest transforms, required deformation channels, supported attachment points, layer identifiers, dye regions, units, asset budgets and error codes. Generate both views from the same definitions. Publish the example metadata beside the art.
- A Blender validation and export panel. **Fit**, **Check motion**, **Validate** and **Export wearable** should produce the same warnings as the upload service. Export the selected piece and its data, excluding the reference avatar, lights, example outfits and private notes. Do not ask creators to hand-edit JSON.

## Choose a starting template

| What you are making | How it follows the avatar | Special checks |
| --- | --- | --- |
| Studs, hard frames, rigid hat | Parent to a versioned attachment transform with an authored offset and permitted scale response | Test wide and narrow heads, left and right sides, ears, nose bridge and head turns |
| Shirt, dress, pants, gloves or fitted boots | Bind to the supplied skeleton and fit the garment to the supported body shapes | Bending, combined body controls, neighboring garments, hands, soles and seated clearance |
| Tights, fishnets or close socks | Use the provided leg or foot template and masks, combining thin layers in the supported material path when possible | Pattern order, transparency, seams, footwear and distance shimmer |
| Short hair or fringe | Fit the head guide and export as a hair item. Include crown, fringe and ear compatibility | Scalp gaps, ears, glasses, head size and hats |
| Long hair, scarf or necklace | Use the template's permitted head, neck, shoulder and chest weights where appropriate | Head turns, broad shoulders, raised arms and neckline. No custom physics system required |
| Costume | Submit individual pieces as a collection or one fitted garment declaring every required region | Show which items are separable, which regions are occupied and how the outfit recovers on removal |

**Hair quality.** Apply the [mid-poly hair standard](wardrobe-design.md#mid-poly-hair-art-standard) to creator submissions and hat variants. Include a curved fringe, a coil and a braid in the example library. Inspect silhouette, normals, highlights and scalp coverage in motion at wardrobe zoom. Do not substitute a distant mesh in preview portraits.

**Permanent base.** Clothing may cover the fitted base. A creator item cannot delete or disable it. Only allow a coverage mask where approved opaque geometry actually covers the relevant area. Remove the mask atomically with its garment. Replacing a dress with a tee cannot assign a different lower garment.

## Blender walkthrough for a fitted jacket

1. **Start with the right kit.** Open the version matching the game's import target. Duplicate the outerwear example, keep the reference avatar in its rest pose and model in the supplied units. Keep rig names, bind transforms and attachment origins intact.
2. **Model the fit.** Use the outerwear guide to leave room for a tee. Keep elbows, armpits and shoulders deformable. Show any intentionally exposed neckline or open front. Finish topology and apply topology-changing modifiers before generating shape keys. Prepare UVs, normals, seams and a cheaper distant representation.
3. **Transfer motion.** Bind to the kit armature. Transfer nearby surface weights, normalize and inspect the result. Manually fix weights that jump between a sleeve and the torso or across legs. Body weights make a garment follow a moving joint. They do not by themselves make a garment fit changing bust or hip volume.
4. **Fit shape changes.** Use the supplied fitting cage or surface correspondence to transfer each supported body change into the garment's own vertex space. Keep vertex count and order stable across a garment's shape keys. Inspect each fit, sculpt corrections for combinations that pinch and export the approved channels. Body and garment meshes can have different topology. Copying the body's raw vertex deltas to a different mesh is unsafe.
5. **Avoid double scaling.** The game drives stature and bone-based changes through the shared rig where specified. The garment follows once. Drive volume changes through its own mapped shape keys. A rigid accessory uses the kit's fitting transform instead. The contract specifies the owner of each change. Test head size, height and posture together.
6. **Describe the piece.** Choose Clothes → Outerwear. Mark occupied regions, visible openings, permitted underlayers and the shapes it has been tested with. Name the dye regions Shell, Lining and Hardware. Keep stitching and original fabric detail where dyed. A jacket that covers a tee can hide covered polygons. A cropped jacket must never hide skin visible below its hem.
7. **Check movement.** Run the fit suite and inspect failures from front, back, side and underneath. Try no underlayer, the standard tee and the bulkiest allowed shirt. Include a seated avatar, raised arms and a twist. For a failure, change the mesh, supply a corrective shape or narrow the declared pairing. Never silently narrow the wearer's body range.
8. **Export and reimport.** Produce a self-contained GLB plus a validated manifest. Reload the actual export in the previewer. Compare directions, transforms, material slots, fit and skinning after compression. Export a thumbnail and a validation report. Upload the wearable privately, then try the same motions on the player's actual body in game.

### Example instruction for a modeling assistant

> Using the official Elsewhere outerwear template for the project rig version, build a cropped jacket over the provided fitted tee. Preserve the reference skeleton, pose, units and supported body controls. Keep the jacket mesh separate. Give the shell and lining independent dye regions. Test seated, arms overhead and the wide-shoulder plus full-chest combination. Report missing channels or failed fit tests before export. Export only the wearable with the kit exporter.

## What the importer must know

The following fragment illustrates intent. The eventual kit supplies valid identifiers and generates actual indices, hashes, budgets and test evidence. The service assigns asset identity, ownership and publication status independently.

```json
{
  "schemaVersion": 1,
  "rig": "example-rig-v1",
  "kind": "outerwear",
  "binding": "skinned",
  "occupies": ["outer.torso", "outer.arms"],
  "fitsOver": ["top.fitted"],
  "shapeMap": {"chest": "JacketChest", "shoulderWidth": "JacketShoulders"},
  "dyes": [
    {"key": "shell", "label": "Shell", "material": 0},
    {"key": "lining", "label": "Lining", "material": 1}
  ]
}
```

**Runtime order.** Resolve ownership, version and fit before equipping. Resolve visible regions and variants for the complete outfit. Build the next appearance out of view using one animation skeleton, synchronized garment weights and attachment transforms. Swap only when complete. Share immutable mesh and material resources where possible. Keep dyes local to the outfit. An unavailable remote item uses the same covered fallback on each device. Never require visitors to run Blender or download a source file.

## Validation and release gates

| Check | Example result | Recovery |
| --- | --- | --- |
| File integrity | Unsupported extension, linked texture, external URL, excessive decoded size or invalid geometry | Reject in isolated processing. Show the offending asset and a compatible export setting. Accept no embedded code, add-ons or executable drivers. |
| Rig identity | “Right cuff uses an unknown bone.” | Select the offending vertices in Blender. Remap to the supplied armature or use the correct kit. |
| Shape coverage | “Missing shoulder-width fit on the jacket.” | Generate the missing fit or declare a verified unaffected region. No neutral-only fit for a shape-sensitive item. |
| Pairing | “Long curls intersect the hood when looking left.” | Supply a tucked version, correct the fit or mark the pairing as incompatible. |
| Dye and coverage | “Lining dye also changes skin.” | Fix the material assignment. Verify masks in the exported model on all supported skin tones. |
| Device cost | Too many drawing operations, texture bytes, transparent layers, skinned vertices or morph targets | Report the measured cost and limit. Simplify, atlas or supply lighter variants. Set budgets from a complete crowded outfit on a target phone. |
| Upgrade | A new rig, missing dye key or changed fit would alter existing saved outfits | Keep compatible published versions pinned. Preview migration, remap stable IDs and allow rollback. Never silently overwrite a saved look. |

Automate neutral, each control's extremes and high-risk combinations such as wide hips plus deep sitting, full chest plus broad shoulders, and a large head with glasses, curls and a hat. Include idle, walk, run, jump, crouch, crawl, sit, lie down, dance and head turns. A finite sample cannot prove every combination fits. Combine geometric checks with a human review of representative poses, transparency and seams. Require a second account to wear the approved result before broad rollout.

## From a private library to a public stall

Upload privately → validate → try in motion → save to personal wardrobe → choose **List in Bazaar** → confirm authorship, rights and allowed uses → submit for review → publish an approved version. Display the creator, verified item type, preview on the visitor's own avatar and any conflicts before collection. Separate the right to wear, display to guests, recolor, redistribute or obtain source files. Never grant redistribution because an item appeared in a preset.

A private wearable can be tried alone. Before entering a shared space, offer an approved appearance for viewers if the wearable cannot be distributed. Explain which item others will see. Never send an unapproved private model to a visitor. Support reporting, version withdrawal, removal and a recoverable preset reference through the [Bazaar policy](island-design.md#bazaar).
