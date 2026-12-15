# Automated catalog analysis tool

[Roadmap 3.3](../ROADMAP.md#33-automated-catalog-analysis-tool) · [Furnishing design and dresser proof](island-design.md#customizing-parts-without-reauthoring-every-glb) · [Interaction standards](../DESIGN.md)

**Planned development tool.** Run it during asset preparation against a pinned collection. The proposed commands, paths and JSON below specify the contract for implementation. The CLI is still to be built. The current publishing process stays unchanged.

**Player outcome.** The player selects a dresser in Furnish, sees Drawers, Frame and Handles, and can pick out the tiny pulls by name. A dresser with grouped fronts offers one Drawers choice. A fused piece offers whole-item styling. The phone should learn these capabilities without downloading the entire model library.

## Inputs

| Input | Required information | Missing or invalid input |
| --- | --- | --- |
| Game [catalog.json](../public/catalog.json) | Read the `assets` array. Require stable `id` and `model`. Preserve name, collection, category, tags, search text, thumbnail and local flag. | Fail the catalog check for repeated IDs or malformed records. Report unresolved sources per asset. Never key saves by display name. |
| Asset roots | Resolve `local: true` against the game checkout’s `public/` directory and other paths against a pinned [tasteee/models](https://github.com/tasteee/models) checkout. Record both revisions. Allow shared files for different IDs. | Reject paths escaping a root, absolute URLs, unresolved LFS pointers and unexpected side loads. Report missing files with the owning ID. |
| Original GLB bytes | SHA-256, file size, glTF 2 scene, nodes, transforms, meshes, primitives, materials, texture metadata, buffers, accessors, animations, extensions and extras. | Mark incomplete or unsupported geometry for review. Do not pretend to have decoded compressed data. |
| Optional metadata and rules | Versioned aliases, collection conventions, known material finishes, fixture definitions, seat anchors, model-specific sidecars and reviewed overrides. Each rule has an ID and version. | Fall back to structural evidence. A reviewed selector that no longer resolves becomes stale and needs review. |
| Run configuration | Output directory outside source assets, selected IDs or collections, resource limits, worker count, prior cache and previous accepted report. | Validate before reading assets. A partial scan cannot replace a full release index. |

At the reviewed game revision the catalog contains 6,096 records, including 10 local entries. Derive totals on every run. The [game loader](../src/lib/engine/islandData.ts) bakes local vegetation separately, so test which parts survive each loading path. Starter props generated in code follow their own definitions.

### Proposed developer workflow

```sh
node scripts/analyze-catalog.mjs --catalog ./public/catalog.json --game-root ./public --models-root ../models --out ./artifacts/catalog-audit --ids-file ./docs/catalog-dressers.txt
node scripts/analyze-catalog.mjs --catalog ./public/catalog.json --game-root ./public --models-root ../models --out ./artifacts/catalog-audit --all
```

Use the [nine-model dresser sample](catalog-dressers.txt) for the first command. The file contains one catalog ID per line. Fail the sample check for a repeated or missing ID. Only five entries belong to the dressers collection. The other four include the grouped front, an important check against promising controls a model cannot support. A name search also finds a small decoration whose title mentions a dresser. Use that as a negative control for the Change outfit action.

Support a single asset ID for debugging, changed files for iteration, a full rebuild and a verification-only run. Print scanned, reused, downgraded, stale and failed counts plus the report path. Keep the tool independent of normal game startup. No writes to GLBs, input metadata or the game catalog. No publishing, network retrieval or service credentials needed for analysis.

## Processing one asset

1. **Validate and fingerprint.** Verify header, version, lengths, buffer ranges, scene references and supported extensions. Bound file size, decoded memory, traversal depth and texture dimensions. Reject cycles. Parse metadata first and decode vertex or image data only where it answers a specific question. Isolate each failure so the batch finishes.
2. **Inventory the default scene.** Traverse reachable nodes with accumulated transforms. Record original node, mesh, primitive and material indices, node paths, names and instance counts. Include repeated nodes using the same mesh, multiple primitives using the same material and the default material when omitted. Keep source bindings separate from labels that the loader sanitizes.
3. **Measure geometry and cost.** Compute world bounds in source units and record the pivot. Count unique geometry separately from instances. Derive triangles from index or position counts and primitive mode. Estimate texture memory from decoded dimensions, format and mip levels. Record UV sets, vertex colors, alpha, normal maps, base color maps, emission, metalness, roughness, skins and animation targets. Label unknowns and estimates. Profile actual frame cost in game.
4. **Find editable boundaries.** The smallest safe selection starts with a node instance and a primitive. A material index alone can select unrelated wood on a frame and drawer. Multiple materials on one mesh can still yield different controls. Repeated identical mesh instances can each have separate overrides when the loader preserves their identities. If one primitive contains several inseparable regions, keep it grouped. Do not infer a mask from color alone.
5. **Name and group parts.** Prefer a compatible reviewed override, then authored metadata, then a verified collection rule, then unambiguous names backed by actual geometry. Normalize separators and suffixes for matching only. Keep original names for evidence. For example, map Carcass to Frame and bronze pulls to Handles. Group numbered drawers under Drawers with optional subparts. Exclude hardware from each drawer's wood selection. A conflicting or guessed mapping goes to review.
6. **Derive controls per part.** Offer tint when the rendering path supports it. Flag textured and vertex-colored surfaces where tint multiplies an existing color. Offer replacement patterns only with appropriate UVs and a tested mapping. Preserve cutouts and transparency. Separate visible glow from an actual light source. Suggest emitter positions and shapes from known fixture rules and local bounds. Verify manually before enabling room illumination automatically.
7. **Separate evidence from gameplay permissions.** A name or shape can suggest a seat, hinge, light or surface. It cannot certify a usable pose, exit, mounting direction or collision shape. Publish gameplay action filters only for verified capabilities. Keep artist suggestions, confidence and reasons in the audit. No generated rule may grant access, run code or change object behavior.
8. **Validate in the game's loading path.** Resolve every proposed selector after the same import, material conversion and geometry processing used by the game. Compare selected drawables with the expected counts. Reject empty selections, accidental overlap between sibling parts and targets lost during mesh merging. Preserve bindings before any destructive optimization or downgrade the control.
9. **Write deterministic results.** Sort by stable asset ID, then stable semantic part key and source binding. Cache by source hash, relevant metadata, rule versions, loader compatibility version and analyzer version. Reuse unchanged inventories across duplicate file references. Re-evaluate per-asset labels and capabilities. Keep run times and machine details outside the reproducible outputs.

### Display face verification

For [media surfaces](island-design.md#media-surfaces), treat texture placement and emitted light as independent capabilities. An unlit canvas can accept an image. A glowing mesh may have no usable mapping. Treat names only as hints. A four-poster bed is a useful negative test for a poster search.

1. Inspect TV glass, monitor displays, artwork, poster faces and projector sheets. Identify a specific surface by node and primitive, its visible side, local orientation, size and aspect ratio. Flag shared materials, repeated UVs, mirrored text, atlas regions, frames and separate transparent cover glass.
2. Check the selected UV set against the face boundaries. Where unsuitable, allow a reviewed planar projection restricted to a verified flat region. If neither is safe, retain the original surface and recommend the standalone panel. Never project across the whole mesh by default.
3. Render an asymmetric test card with labeled corners and a circle through the game loader. Check the card is upright, the circle stays round, Fit and Fill crop correctly and the frame, back, glass and second placement remain untouched. Verify the screen can switch off without destroying the media assignment.
4. Publish a display capability only for verified faces. Record a stable face key, label, exact bindings, aspect ratio, UV set or projection basis, orientation correction, permitted media types, lighting behavior and restore behavior. Include rejected candidates and reasons in the review report. Retest a changed GLB before reusing its face keys.


### Seasonal plant families

Support [per-tree styling](island-design.md#a-snowy-tree-in-july). The [catalog](../public/catalog.json) lists green, autumn and winter variants of Maple Young A in the maples collection. Its green file is local. The other two use the external library. It also lists a separate low-poly maple family and a snowy Low-Poly Pine Young A. Treat these as candidates. A winter label alone does not prove there is visible snow.

1. Propose groups within a collection by species, maturity, silhouette and variant letter. Preserve the original versioned IDs and local or remote resolution per member. Require a reviewed match for cross-collection substitutions. Do not invent a summer sibling for a snow-only entry.
2. Compare trunk base, scale, silhouette and clearance at a shared ground anchor. Verify which regions support leaf, blossom, bark or snow tint after the [scenery loader](../src/lib/engine/scenery.js) bakes vertex colors. Record unsupported regions. A partial family still offers its verified looks.
3. Publish a stable family ID, approved variant keys, corresponding asset references, supported tint regions and any reviewed alignment adjustments. Record missing variants and unresolved matches in the review queue. Keep the selected appearance on the placement.
4. Test two adjacent maples sharing geometry. Pin one to autumn, leave the other on Follow island, then cycle seasons and weather. The global seasonal tint must not tint the pinned model a second time. Reload, change graphics tier, view distant tree representations and undo. Verify roots, collision, bark color and the neighboring tree.

## Outputs and consumers

All names are proposed paths below the output root. Only validated runtime data belongs in the game distribution.

| File | Audience | Required contents |
| --- | --- | --- |
| `runtime/index.json` | Catalog and filters | Schema version, compatible catalog revision, then asset ID → manifest key and compact confirmed capability flags. Keep geometry inventories and debug evidence out. |
| `runtime/parts/<manifest-key>.json` | Selected object, placement and reload | Content-addressed manifest with source hash, part keys, labels, groups, source bindings, supported controls, approved anchors, verified display faces, plant family metadata and bounds where known. Fetch only for the needed asset and reuse across placements. |
| `audit/inventory.jsonl` | Asset team | One row per input ID with identity, source hashes, hierarchy, metrics, proposed selectors, provenance, uncertainty, warnings and terminal status. |
| `audit/review.csv` | Human review | Asset ID, preview reference, reason code, affected part, conflicting evidence, suggested correction, severity and prior decision. Escape spreadsheet formulas in untrusted text. |
| `audit/summary.json` | Planning and CI | Total and per-collection counts, errors, cost ranges, control coverage, cache hits and regressions against the previous accepted run. |
| `audit/report.md` | Designers | Readable coverage, high-impact fixes, thumbnail links, unsupported features and a short sample of each reason. |
| `audit/diff.json` | Release review | Added and removed IDs, changed content, renamed or dropped part keys, stale overrides, capability losses and newly expensive assets. |

Assign exactly one primary result per catalog ID in this order of precedence. **Failed** means unreadable input. **Review** means ambiguous or incompatible evidence, with a safe fallback recorded separately. **Individual** means independently selectable repeated elements. **Grouped** means distinct regions with no safe individual split. **Whole** means only a whole-object edit. These five counts must add up to the catalog size. Additional per-control counts can overlap. On a partial run reconcile against the requested unique IDs, state the number left unscanned and suppress catalog-wide percentages. Count input validation errors separately before classifying assets. Report cache statistics and timings separately from reproducible coverage data.

**How Furnish consumes the results.** A catalog filter reads the compact index. When the player selects a dresser, resolve its versioned manifest from cache or fetch it. Keep Move, Rotate and Size usable while waiting. Show named parts only after checking the loaded model against its bindings. If the player switches dressers while waiting, cache the first response without changing the current dock. Opening an island with saved overrides resolves only the affected assets. A missing mapping preserves the saved choice for later repair. Never serialize a renderer object into an island save.

### Worked example using real source indices

[Shaker Six-Drawer Dresser](https://github.com/tasteee/models/blob/main/dressers/dresser-shaker-six-drawer.glb) has seven named nodes. Nodes 1 through 6 represent drawers. On each, primitive 3 uses material 4, Aged bronze pulls. The example below is a **partial runtime manifest** for the Handles group. A binding tuple is zero-based `[node, mesh, primitive, material]` in this exact source revision.

```json
{
  "schemaVersion": 1,
  "assetId": "1e41816a-f082-5127-bae1-8f3d2bda361e",
  "sourceSha256": "97c862d835a1b63cbae0558d4d8a9e45fa9ed61f27dddd979a93cbb0b026b283",
  "parts": [
    {
      "key": "handles",
      "label": "Handles",
      "bindings": [[1,1,3,4], [2,2,3,4], [3,3,3,4], [4,4,3,4], [5,5,3,4], [6,6,3,4]],
      "controls": ["color", "finish", "glow"]
    }
  ]
}
```

For this asset the full manifest also needs a frame selection for node 0 and six drawer selections, each using primitives 0–2. A group can reference those drawer keys. The [nine-drawer example](https://github.com/tasteee/models/blob/main/low-poly-home-storage/low-poly-dresser-nine-drawer.glb) instead exposes the existing grouped front. Do not manufacture nine buttons from the word “Nine”.

**Placement data is a separate consumer.** A proposed saved override fragment for this dresser looks like the following. The enclosing placement pins the asset ID and version.

```json
{
  "styleOverrides": {
    "drawers": {"color": "#ff99c1"},
    "handles": {"color": "#ffbc35", "finish": "metal"},
    "frame": {"glowColor": "#9630ff", "glowStrength": 0.66}
  }
}
```

Resolve defaults, then group overrides, then individual overrides. Resetting an individual reveals its group style. A group change must say if it will replace individual exceptions. Clone only edited shared material instances. Reuse compatible material variants, dispose unused variants and never alter another placement or the catalog preview. A separate light record controls spill.

## Review, compatibility and failure handling

- Store hand-authored corrections separately from generated output. Each correction names the asset ID, expected source hash, semantic part, exact selector, expected count and reason. Preview the highlighted result. Rerun the analyzer to apply it. Never hand-edit generated manifests.
- When an asset changes, reuse stable keys only after confirming their meaning. Treat index bindings as valid only for the matching hash. Preserve old manifests for pinned islands. A reviewed migration may map old keys to new ones. If unavailable, keep the original override recoverable and show the authored appearance. Never guess by array position.
- Verify the version against a pinned source or trusted content hash before applying overrides. The current remote library uses a moving branch. A catalog ID alone cannot ensure the delivered bytes match an earlier analysis. A missing manifest, timeout or mismatch must leave browsing and the original object usable. Discard late responses for a previous selection.
- Always emit diagnostics. Fail release verification for duplicate IDs, invalid source bindings, missing required assets, stale reviewed mappings or unapproved loss of previously supported controls. Allow explicitly reviewed safe fallbacks. Stage a complete validated output before switching the index. Retain the previous known-good set on failure.
- Future uploaded assets need independent validation, isolation, resource limits, rights checks and review before admission. Catalog analysis does not substitute for upload safety or publishing permissions.

## Acceptance sequence

1. Start with the nine dresser entries and compare the highlighted geometry for Frame, Drawers and Handles. Verify six independent Shaker drawers and the grouped low-poly front. Check original colors, one-part edits, duplicate isolation, reset, undo and reload.
2. Include a single-material textured prop, shared mesh instances, alpha foliage, vertex-colored geometry, a screen, a missing UV set, an unsupported extension, a truncated file, duplicate IDs and a stale override. Verify fallback, review reason and counts for each.
3. Run twice on identical inputs. Compare runtime bytes. Change one source or rule, then compare the incremental result with a clean rebuild. Verify that partial runs cannot publish an incomplete index.
4. Run the full pinned catalog, reconcile totals and sample each collection. Measure compressed index bytes, per-selection downloads, parsing time, memory and frame cost on the target phone. No GLB downloads simply to populate filters. The first playable milestone is a correct dresser family and an honest coverage report.
