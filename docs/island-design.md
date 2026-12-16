# Elsewhere · Island design and feature backlog

[Roadmap](../ROADMAP.md) · [UI and controls](../DESIGN.md) · [Save and sign-in tasks](../TODO.md) · [Mobile UX](#mobile-first-information-architecture) · [Furnishing](#furnishing) · [Building](#building) · [Terrain and caves](#terraforming-and-underground-homes) · [Grounds and gardens](#grounds-and-gardens) · [Underwater homes](#swimming-and-underwater-homes) · [Camera and movement](#camera-and-movement) · [Travel](#teleporters-and-arrival) · [Lighting presets](#lighting-groups-and-presets) · [Sky](#sky-editing-and-weather-detail) · [Sound](#sound-sources-and-zones) · [Media](#media-surfaces) · [Roleplay](#everyday-roleplay) · [Shared seating](#sharing-furniture) · [Island life](#wildlife-and-pets) · [Playtests](#playtests) · [Confirmed decisions](#decisions) · [What to explore next](#what-to-explore-next) · [Open questions](#open-questions)

> **The first night.** It's raining on the roof of a little house on stilts. You open the window. Suddenly you can hear the rain hitting the hydrangeas below. You dim the lamp beside the couch until you can just see the stitching, sit down and decide you want it to be 7:42 pm forever. You can do that.

**The promise** is that you can make a place, live in it and eventually invite someone over. A player who spends an evening getting one window just right should have as good a time as the person building a circus.

**How to read this plan.** The brief calls for personal generated islands, control of the sky, construction, furnishing, lighting, landscaping, gardening, interactive objects, music, uploads, visits, chat and a Bazaar. Those are goals. The [confirmed decisions](#decisions) guide the plan. The exact milestone split, tuning values and interaction details beyond [DESIGN.md](../DESIGN.md) remain proposals for playtesting. The [starting point](#starting-point) records what exists. The [queue](#delivery-queue) tracks outcomes still to prove. Keep implementation checkmarks in the existing roadmap.

## Delivery queue

**V1 is a solo builder.** Players should be able to create a beautiful place, walk through it and enjoy spending time there. Build the first night above, save it, then come back on another device. Social features can follow after launch. Start with the existing furnished-room comparison and save migration in parallel. The first playable slice uses one house, one lamp and one weather setting. Grow outward once that small experience feels good.

| Order | Work to queue | Needs | Finish line | Roadmap |
| --- | --- | --- | --- | --- |
| 01 | [Measure the room and editor](#performance-and-feel) | Existing fixtures | Reproduce the slowest edit and compare before and after | 1.1–1.5 |
| 02 | [Protect the first island](#home-and-saves) | Existing local saves | Recover after a crash and import a backup twice without duplication | 2.1 |
| 03 | [Verify Home and cloud recovery](#home-and-saves) | 02, Google backend | Claim a guest build, switch islands, reopen on another device | TODO, 5.1 |
| 04 | [Generate a place](#island-creation) | 02 | Choose a size, explore the 2D map and arrive on the shore you picked | 2.1, 2.4 |
| 05 | [Direct the sky](#time-weather-and-seasons) | 02 | Hold one storm at dusk, cycle seasons and verify both away settings | 1.6 |
| 05a | [Shape the sky](#sky-editing-and-weather-detail) | 01, 05 | Preview an aurora and compare one window during a storm on three tiers | 1.6 |
| 06 | [Build the first two floors](#building) | 01, 02 | Close a diagonal room, paint one face, add a loft and walk upstairs | 2.3, 3.1 |
| 06a | [Build gestures](#from-the-sand-to-the-second-floor) | Existing wall tool | Orbit with Walls selected, hold to draw and interrupt with pinch | 2.3 |
| 07 | [Furnish and mount](#furnishing) | 02, 06 | Move a table with its book stack and lamp, then lift the whole house | 2.3, 3.1 |
| 07a | [Edit on a phone](#mobile-first-information-architecture) | 07, existing dock | Find, rotate, resize, lock and recover an item using one thumb | 3.1 |
| 07-tool | [Automated catalog analysis](catalog-analysis.md) | Pinned catalog and models, independent of UI | Inspect the dresser family, verify controls and generate a coverage report | 3.3 |
| 07b | [Customize individual parts](#customizing-parts-without-reauthoring-every-glb) | 02, 07a, 07-tool | Change only one dresser's drawers, handles and frame. Save and reload. | 1.3, 3.1 |
| 08 | [Light and inhabit the room](#lighting) | 01, 07 | Sit, dim a lamp and open a window without leaving Play | 1.3–1.5, 4.1 |
| 08a | [Shape and paint the land](#shape-the-surface) | 02, 04 | Grade a path into a hillside, restore a patch and undo the stroke | 2.2 |
| 08b | [Edit water and coastlines](#make-water-and-new-land) | 08a | Feed a pond from a waterfall and raise a new islet offshore | 2.2 |
| 08c | [Carve and furnish a lair](#carve-a-mountain-or-dig-a-basement) | 06–08, 08a, water boundary checks | Walk through a cliff door into a dry furnished room beneath a tree | 2.5 |
| 08d | [Swim and dive](#from-shore-to-seabed) | 08b, water depth and collision | Wade in, float, dive through a waterfall and climb out at a dock | 2.6 |
| 08e | [Build underwater](#build-on-either-side-of-the-glass) | 06–08, 08c–08d | Swim into a moon pool and walk through a dry glass tunnel to a furnished room | 2.6 |
| 08f | [Enjoy the water](#a-day-on-the-water) | 08d, docks | Paddle to an islet, take a swim, climb aboard and fish on the way home | 2.6 |
| 08g | [Save lighting presets](#lighting-groups-and-presets) | 07b, 08 | Switch one lounge between Reading and Blacklight without affecting the hall | 1.8 |
| 08h | [Place sound sources and zones](#sound-sources-and-zones) | 05, 06, 07 | Walk from a forest to a musical cabin and hear the wind soften as the window closes | 4.4 |
| 09 | [Lay paths and tend a garden](#grounds-and-gardens) | 04, 05 | Walk a curved garden path and grow a flower at frozen dusk | 2.2, 2.7 |
| 09a | [Brush a grove](#paint-ground-or-brush-in-a-grove) | 04, 08a | Paint a mossy bank, scatter birches, set one to autumn and walk home | 2.3, 2.7 |
| 09b | [Add water features](#ponds-pools-and-fountains) | 08b, 08d for swimming | Drain and refill a pool, climb out and turn on a fountain | 2.2, 2.6, 2.7 |
| 09c | [Place decorative effects](#decorative-effects) | 05, 07 | Set fireflies over the reeds at dusk, then move a petal source with its tree | 2.7 |
| 10 | [Make objects useful](#everyday-actions) | 07, 08 | Use the furniture, kick a ball and run one local switch scene | 3.2, 4.1 |
| 10a | [Approach and use](#approach-and-use) | 07, seat anchors | Sit beside a coffee table and dim a lamp without accidental walking or editing | 4.1 |
| 10b | [Camera and movement](#camera-and-movement) | 06, 10a | Walk, crouch, sit and return from Map in third person | 3.4 |
| 10c | [Teleporters and arrival](#teleporters-and-arrival) | 02, 04, 07 | Link two pads, designate one as arrival, move it and re-enter safely | 4.3 |
| 10d | [Everyday roleplay](#everyday-roleplay) | 10a, avatar animations | Dance, play a piano and end breakfast without stats or inventory | 4.5 |
| 10e | [Personalize the player](wardrobe-design.md#the-bottom-dock) | Avatar, wardrobe entry and profile | Dye a trim, change mid-poly hair and save an outfit with no outer bottom at one dresser for another | 3.2 |

**After the solo release**, keep each step playable on its own. [Scripting](#scripting-discussion-for-v2) is outside the delivery queue. Lighting switches, visitor permissions and music requests use built-in controls.

| Order | Work to queue | Needs | Finish line | Roadmap |
| --- | --- | --- | --- | --- |
| 12 | [Import privately](#uploads-and-arrival) and [play music](#jukebox) | 03, 07, asset storage | Place a custom GLB and hear a personal playlist at home | 4, 6.1 |
| 12a | [Media surfaces](#media-surfaces) | 07-tool, 12 | Frame a picture and loop a tiny video on a TV and panel without embedding files in the save | 3.3, 4.6 |
| 13 | [Visit a snapshot](#visiting) | 03, visitor permissions, asset checks | A friend visits a published build without seeing drafts | 4.2, 5.1 |
| 14 | [Meet live and chat](#live-visits-and-messages) | 12, 13, permission checks | Knock, let one person in, share a track and message a friend elsewhere | 5.2 |
| 14a | [Share furniture](#sharing-furniture) | 10a, 14 | Two players share a swing, sofa or double bed and leave independently | 5.3 |
| 15 | [Open a Bazaar](#bazaar) | 12, 13, reporting and review | Collect a lamp and a sound, credit the creator and reuse both | 6 |
| 15a | [Collect a wearable](wardrobe-design.md#collecting-on-another-island) | 10e, 15 | Try a necklace on a visit, collect it once and find it at home | 6.2 |
| 16a | [Bring habitats to life](#wildlife) | 04, 05, 09 | Plant reeds and see ducks visit the new pond margin | 7.2 |
| 16b | [Adopt a pet](#pets) | Walkable routes, doors and seating | Call a companion upstairs and share the sofa | 7.1 |
| 17 | [Move a whole building](#creative-freedom-and-moving-a-building) | 06, 07, 08a | Relocate a furnished home and undo the move with its attachments intact | 2.3 |

**Wildlife and pets** can be prototyped in solo play independently of multiplayer or the Bazaar. Choose release timing after measuring them on the furnished island.

**Water timing is open.** These are solo features. Test swimming and a single dry glass room before deciding which water activities belong in V1. Boating and fishing can progress independently of underwater construction.

**Terrain timing is open.** The proposed solo queue includes the full terrain tools. Test the [one-room excavation](#prototype-the-terrain-before-scaling-up) alongside 04 before committing to V1 scope. Preserve the ability to add underground rooms even if the surface brushes ship first.

If V1 needs trimming, defer ball physics, advanced road markings and advanced lighting transitions before sacrificing recovery, smooth placement, strong lighting or a usable upstairs. Keep private uploads independent of public redistribution. Snapshot visits can start with built-in assets while upload review is being built.

**Turning a row into issues.** Give each issue one player action, the smallest scene that demonstrates it, the save and undo behavior, and a test on both touch and desktop. Start 06 with these tickets.

1. **Preview a room boundary.** Close a diagonal bay, highlight only the target faces on a shared bedroom wall and show the gap in an unclosed room.
2. **Apply and undo wallpaper.** Save each face independently. Verify the hall is untouched after a reload.
3. **Lay and rotate flooring.** Lower a lounge, leave an open loft above it and preserve tile finishes when a half wall moves.
4. **Paint the exterior.** Include linked gables, exclude other buildings and preserve trim.
5. **Finish the roof.** Switch to glass, add a skylight to an opaque roof and check daylight and rain shelter.
6. **Prove access between floors.** Add a second staircase and remove the first. Check landing clearance and cutaways.
7. **Raise the finished house.** Preserve both floors, entry steps and furniture. Repeat with mounted items when 07 lands.

## Starting point

Source review of [main at 9d1d84d](https://github.com/tasteee/elsewhere/tree/9d1d84d0074dfb46484612cc3e34fbdb1d9c7bc5). These are code observations and existing project notes. Device testing is still open.

| Area | Already present | Gap to close |
| --- | --- | --- |
| Account | [Google sign-in](../worker/worker.js), guest play, [island gallery](../src/lib/ui/IslandPicker.svelte), rename, visibility and [revisioned cloud saves](../src/lib/state/islandSync.ts) are wired. | Run [cross-browser and recovery tests](../TODO.md#first-end-to-end-test). Add the [conflict chooser](../ROADMAP.md#v2-considerations) in a later pass. |
| Land | [Terrain](../src/lib/engine/landscape.js) uses fixed landforms. [Scenery setup](../src/lib/engine/islandData.ts) includes a repeatable random sequence. | Give each island its own generation parameters and durable edits. Preserve today's landscape for existing players. |
| Build | [Studio](../src/lib/engine/studio.js), [plan](../src/lib/engine/plan.js) and [houses](../src/lib/engine/houses.js) implement the `1.0 m` lattice (`Full 2 m`, `Quarter 1 m`, `45°` edge wedges, point-by-point polygon floor slabs), diagonal & straight walls/half-walls/curbs/railings, planar half-edge room detection (`faceA`/`faceB` independent finishes), storefront & standard openings, freeform stairs anywhere, explicit multi-storey management (`1F`–`12F`), pillars/beams, parapet & pitched roofs, `B`/`V` hotkeys, and single-select + `Shift+Click` with lossless `v1 → v2` migration. | Profile high-storey builds on hardware and refine attached furniture warnings. |
| Furnish | [Builder](../src/lib/engine/builder.js) loads [6,096 catalog entries](../public/catalog.json) at this revision, plus starter items. [tasteee/models](https://github.com/tasteee/models) supplies the remote library. Move, rotate, lift, scale and search exist. | Improve discovery and precise mounting. Give supported items reliable behaviors independent of the English model name. |
| Sky and light | [Sky](../src/lib/ui/SkyPanel.svelte), [weather](../src/lib/engine/weather.js) and [Light Studio](../src/lib/ui/LightStudio.svelte) include manual weather, foliage, moods, previews, fixtures, anchors and dimming. | Add calendar rules, long days, separate sky controls, in-world dimming and device sign-off. |
| Play | [Actions](../src/lib/engine/interactions.js) include seats, beds, lights, doors and [wardrobes](avatar-wardrobe.md). [Third-person views](../src/lib/engine/viewpoint.js) and [automatic approach](../src/lib/engine/interact.js) exist. | Test deliberate use, reachable seats, smooth camera transitions and safe arrival. |

## Home and saves

**Home** uses the full-screen island gallery. Keep the island cards, thumbnails, names, last played times and creation dialog. Try **Continue** on the most recent card. Put rename, duplicate, export and delete in the island menu. Confirm delete by name and offer restore from trash. A first-time guest sees **Create an island** and **Sign in with Google**. Explain that local guest progress stays in this browser. Show Friends and Discover when those features are available.

**Leave** through Menu → My islands or browser Back. Save locally before switching, try cloud sync and keep any pending upload attached to the island being left. Return to the same card and scroll position. Reopening uses the [designated arrival pad or safe creation point](#teleporters-and-arrival). Offer **Return to arrival** in the game menu for recovery.

| Situation | Player sees | Data rule |
| --- | --- | --- |
| Guest signs in | “Keep this island in your account?” with a picture and a local-only option | Claim as a new island. Retrying the same claim must never create duplicates. |
| Existing single cloud save | A first island with its own name and thumbnail | Migrate once, verify a complete reload and retain a recoverable original. |
| Session expires or internet drops | “Saved on this device” and a sign-in or retry action | Continue locally. Never upload one player's pending edits to the next account using the device. |
| Two devices edited the same revision | V2 proposal with both covers, times and **Keep both** as the safe default | Reject stale writes. Preserve both copies until the player chooses. |
| Local storage fills | “Couldn't save on this device” with **Export backup** and retry | Retain the last good save. Warn before leaving with changes only in memory. |
| An island is deleted elsewhere | “Recover as a new island” on the offline device | Never resurrect the published original or erase unsynced work silently. |

Follow [the autosave plan](../TODO.md). Coalesce local writes over 0.5–1 second, sync changed data after 30 seconds of quiet or 2 minutes of continuous edits, and flush early on hide, exit or manual save. A closing tab may lose its final network request. Recover unsynced local edits on return. Show **Synced** only for a confirmed revision. The save indicator fades after success.

**What travels together**

- **Island** — seed, generator version, size, layout, land and water settings, edited heights, terrain finishes, excavated spaces, scenery edits, brush placements, seasonal tree overrides, decorative effect sources, pools and fountains, wildlife preferences, pet records, structures, finishes, attachment links, object IDs, authored lights, lighting groups and presets, sound anchors and areas, display face settings and versioned media references, sky controls, time and weather, the away setting and last active time, plants, creation point and heading, teleporter IDs, names and facing, optional arrival pad ID and pinned asset versions. Save asset references and overrides. Keep large models, audio and derived lighting caches outside the save.
- **Player** — wardrobe, saved looks, favorite items, collected assets and reusable palettes or moods. Duplicating an island gives its objects new IDs and remaps internal links. The copy starts private, with no guests, grants or pending requests.
- **Device** — graphics tier, reduced motion, flashes, audio consent, volume, cache and input preferences. A host cannot override these.
- **Session** — current occupants, temporary visitor changes, occupied furniture slots, playback position, timers in flight and knock approvals. Discard these on session end.

**Migration rehearsal.** Copy `elsewhere-v1`, `elsewhere.homes.1`, `elsewhere-atmosphere-v1`, `elsewhere-weather-v1` and existing per-island preferences before conversion. Keep profile and custom mood libraries separate. Compare room counts, stairs, transforms, light settings, weather and preferences after reopening. Validate imported backups before writing. Reimporting the same file offers **Open existing** or **Make a copy**. Verify an oversized save fails visibly and remains exportable.

## Island creation

**Imagine the first choice.** You find a sheltered pebble cove on the map. A grassy bluff above it has just enough room for a house. Across the water, a small wooded island looks like the perfect spot for a lighthouse. You keep the coastline, thin out the trees and choose a misty autumn morning. The first thing you see when you arrive is that little island.

**Confirmed direction.** Choose Small, Medium or Large. Generate relief and water according to the space available. Support vegetation density, seeds, an optional starting atmosphere and a zoomable, pannable 2D preview. Explore both single islands and archipelagos. The coast choices, exact land budgets and order of travel features below are proposals.

### From New island to arrival

1. **Start with a map.** Show a playable first roll immediately. Lead with Size and Layout. Offer **Single island** and **Archipelago** once travel between landmasses works. A player happy with the default can go directly to **Create island**.
2. **Look around.** Drag to pan, pinch or use the wheel to zoom around the point of interest. Include +, − and **Fit map**. Offer arrow keys and a keyboard-accessible list of named places. Zoom out to see the coastline and channels. Zoom in to inspect contours, tree groups, streams and level ground. Keep north up and show a distance scale so a small island never looks as big as a large one by accident.
3. **Pick a view.** Tap a proposed arrival spot to see the terrain, approximate level building area in tiles and walking distance to water. Offer **Start here** on dry, reachable ground. Show the direction the player will face. A suggested plot is a hint, never a restriction on where to build. Let players hide discovery details such as cave entrances.
4. **Tune the landscape.** Open Land, Water or Greenery in turn, keeping the map visible. Preserve the view and arrival marker when valid. If a change puts the marker underwater, show the nearest safe alternative before accepting. A superseded preview must never replace a newer roll.
5. **Choose the first moment.** **Starting atmosphere** is optional. Offer time of day, weather, season and Hold or Cycle using the [same controls as Sky](#time-weather-and-seasons). A small scene preview can show mood while the map stays legible. The clock starts on entry. With Daily mix, a chosen first-day storm can give way to the normal forecast tomorrow. Always keeps it stormy. Every choice remains editable in play.
6. **Keep this one.** Name the island, review the seed and create once. Save the chosen spot and facing as the fallback arrival. Enter facing the promised view. Leave all existing islands untouched if creation fails. Preserve the preview for retry.

### How much landscape fits

Size describes the whole playable map. Dividing it into an archipelago shares that budget across the islands. Show usable building area separately from total span. Test these starting examples before choosing meter limits.

| Size | A good roll might contain | Protect first |
| --- | --- | --- |
| Small | A low hill, one sheltered cove and a little pond or brook. A compact pair of islands could frame a footbridge. | Room for a home, garden and continuous walking route |
| Medium | A wooded ridge, pond or lake, an outlet stream and a rocky headland. A nearby islet could hold a second house. | Several distinct building sites and a route around the water |
| Large | A mountain spine, cliff-backed bays, a lake with a waterfall and several clearings. An archipelago could have multiple neighborhoods. | Room for a village or circus, long views and reachable shores on every playable island |

Reserve a dry arrival, a walkable route to shore and a level starter plot before placing dramatic features. Fit hills, mountains, cliffs and water to the **remaining connected land**. A narrow large island may suit a winding stream better than a lake. Where a requested lake would swallow the only clearing, show **Try a pond** or **Find another layout**. Never silently trade away the player's last building site.

- **Terrain.** Start with natural variation. Offer gentle hills, mountain ridges and rugged cliffs as preferences. Provide a winding walkable route around steep changes and flat lookout spots for benches, cabins or a lighthouse.
- **Water.** Offer Auto, None inland, Ponds, Lakes and Streams as preferences. A pond can be tucked into a garden clearing. A lake needs a basin and a walkable section of bank. Follow the slope from a spring or lake toward the sea. Generate a waterfall only where a stream actually drops to a lower pool.
- **Vegetation.** Sparse leaves open meadows. Balanced alternates groves and clearings. Lush thickens tree cover and undergrowth. Overgrown adds tangled edges, ferns and moss while protecting paths and arrival space. Density changes leave rock formations, waterways and elevation intact. Generated scenery stays movable and removable in play.

### What can replace a sandy beach?

**Recommended default — Mixed coast.** Give the island a recognizable character from a distance. Let a stretch of one shore type run around a headland or across a bay before blending into the next. Use exposed points for rock, protected inlets for soft banks and steep relief for cliffs. Offer **No sand** independently of the preferred shore.

| Shore | How it feels at walking distance | What someone might build there |
| --- | --- | --- |
| Grassy bank | Turf slopes to the water, edged with wildflowers and flat stepping stones. | A cottage with a lawn running down to a jetty |
| Pebble cove | Rounded stones darken at the wet edge. A wave draws back with a soft rattle. | A boathouse, firepit or tiny harbor |
| Rock shelves | Broad weathered ledges step down to shallow pools and channels. | A sea-facing deck, a diving platform or a reading spot |
| Cliff and sea cave | Water echoes under an arch. Ferns grow in the spray at the entrance. | A cliff house above a hidden lantern room |
| Reed inlet | Sheltered shallows, reeds and little mudflats. Boardwalks cross the wet edge. | A marsh garden or stilt café |
| Black volcanic shore | Dark basalt columns and pale foam frame bright blue water. | A lighthouse or secluded hot spring |
| Sandy crescent | Warm sand collects inside a sheltered bay, with dune grass at the back. | A beach house or outdoor gathering space |

**Caves deserve a usable interior.** Start with a shallow walk-in sea cave reached by a dry ledge. Fit a chair and lamp inside, dim the sky light under the overhang, keep rain outside and let the surf sound change as the player walks in. Test camera cutaway, ceiling mounts, exits and building above the cave. A water-only entrance can wait for reliable travel. A pool on a rock shelf can be decorative without committing to a global tide simulation.

### Seeds and second thoughts

- **Another roll** keeps chosen settings, including the starting sky. **Previous** and **Next** restore earlier maps, marker and settings. Let players pin a favorite before experimenting. Restoring it should still work after changing size.
- **Seed** accepts a typed value or random roll. **Copy island recipe** includes the seed, generator version, size, layout, terrain, water, coast and vegetation choices. Explain that the seed alone uses the recipient's current options. Offer the starting sky as an optional extra.
- **Keep this coastline** lets a player reroll greenery independently. Use separate repeatable random sequences for land, water and plants. A change to the weather must never move a tree. Preview and Play read the same generated layout.
- **After creation**, preserve the original terrain and edits across generator updates. A later reroll creates a separate draft. Keep existing houses, removed trees and private assets out of shared generation recipes.

### One home across several islands

Keep **Single island** as the straightforward choice. An **Archipelago** is one saved world with one name, clock, weather system and visitor policy. Islands in an account's Home list remain independent worlds. Crossing the inlet to your greenhouse should feel like walking to another room.

| Proposed order | Playable experience | Failure to prevent |
| --- | --- | --- |
| 1 · Single island | Enjoy varied shores and inland water. Build a short bridge over a stream. | A generated river cuts off half the map. |
| 2 · Close islands | Start with a usable footbridge or a free crossing between paired docks. Let players replace it with a custom route. | A beautiful second island is unreachable until boats ship. |
| 3 · Open water | Pilot a boat, moor at a dock and call it back from another landing. Offer a simple crossing for players who prefer it. | Leaving the only boat across the bay strands the player. |

**Build a crossing.** Tap two banks to preview a span, end heights, approach slopes, supports and clearance for boats. Start with timber footbridges and stone arches. Snap paths to either end. Docks extend from a dry anchor into navigable water. Show a route warning before removing the last crossing. Keep **Return to arrival** available and offer a temporary dock crossing if a route breaks.

**Engineering note.** [The current terrain](../src/lib/engine/landscape.js) calculates one shoreline radius per angle around a central point. Multiple detached islands and deep inlets need a land mask or equivalent representation that allows several coast crossings along one line. Use the same [excavation model](#prototype-the-terrain-before-scaling-up) for natural caves and player cuts so a generated sea cave can be enlarged and furnished.

**First five minutes to test.** Choose a seed, zoom in on a cove, plant an arrival marker, choose sunset and sit beneath a tree. Then return to the same map with denser vegetation. The view across the bay should still be recognizable.

## Time, weather and seasons

Open **World Studio → Sky**. The first view offers a time scrubber, Play or Hold, a weather choice and saved looks. **Calendar**, **Weather odds** and **Light & sky** replace that view in place. Always show the result on the actual island. **Compare** temporarily restores the previous look. **Cancel** rolls back the whole preview. **Apply** makes one undoable change.

### Clock and calendar

| Control | Proposed behavior |
| --- | --- |
| Hold | Pick any minute. Freeze time of day, day number, seasonal progress and daily weather draws. Waves, wind, falling rain, walking, music and ordinary interactions continue. |
| Cycle | Keep 1, 2 and 5 minute presets. Add 30 minutes, 1 hour, 5 hours and custom duration up to 24 real hours per island day. Preserve the current minute when changing speed. Save both speed and running state. |
| Season | Pin Spring, Summer, Autumn or Winter, or cycle in that order. Choose the starting season and a whole number of island days per season, initially 7. Show “Autumn · Day 3 of 7”. |
| Empty island | Pause the clock, weather, season and plants when the last player leaves. Resume on first return. The owner can turn on **Keep time running** per island. |
| Preview | Scrubbing to midnight, previewing night in Light Studio or trying next winter changes only the view. Preview values never trigger growth, timers or saves. Applying a new hour moves the clock within the current day. |

At a natural midnight, advance the day once, update the season if due, then pick that day's weather. A five-minute day and seven-day seasons give 35 real minutes per season. A five-hour day gives 35 hours. Display that conversion beside the control. Foliage transitions gradually. Preserve planted species, painted colors, paths and deliberate out-of-season looks.

**Proposed behavior for Keep time running.** Advance the calendar at the chosen day length and calculate the weather on return. Apply elapsed time once, even if two devices reconnect together. Skip missed sounds. The [garden](#grow-something-for-the-pleasure-of-it) can advance at most one stage while away. **Hold** still freezes the calendar and weather. A held island grows plants only during active play. Visiting a published copy never advances the owner's private draft.

**Return test.** Leave a cycling island at 18:00 in rain with a newly watered sprout and a 30-minute day. Reopen 15 real minutes later. By default it is still 18:00, still raining and the sprout is unchanged. Repeat with **Keep time running** on. It should be 06:00 the next day with that day's forecast. Reload immediately to check that the same absence was counted only once.

**Implementation catch.** [The panel](../src/lib/ui/SkyPanel.svelte) uses Paused, Slow (1 h), Normal (24 min) and Fast (5 min). [The saved clock](../src/lib/engine/timeFlow.ts) currently maps unsupported durations back to Normal. Add support for custom durations before exposing longer days. A five-hour day must round-trip at 18,000 seconds through local save, cloud save and import.

### Weather odds

**Always** holds one choice indefinitely, including a permanent thunderstorm. **Daily mix** picks one prevailing condition per island day. The player can copy global odds to a season, edit only that season, then restore inheritance. Winter can be sunny and summer can snow. Seasonal colors never veto a weather choice.

| Condition | Example | Day feels like |
| --- | ---: | --- |
| Clear | 54% | Warm sun, passing clouds and crisp shadows |
| Overcast | 0% | Softer shadows and a quiet horizon |
| Rain | 34% | Rain on leaves, wet paths and optional puddle ripples |
| Thunderstorm | 0% | Heavier rain and wind, distant thunder, optional flashes |
| Snow | 12% | Flurries, muted footsteps and optional surface tint |

- Set the four non-clear percentages directly. Clear gets the remainder. Raising rain to 90% with 12% snow shows **2% over** and offers **Reduce snow to 10%**. Keep the previous valid mix until fixed. Never silently change another slider. Rain and thunderstorm are separate outcomes. Show their combined wet-day probability.
- Use a reproducible draw from island seed, calendar day and saved forecast settings. Store today's result. Changing odds affects tomorrow unless **Apply today** is chosen. Reloading, entering Build and reconnecting never reroll. Show a seven-day preview with the next season boundary marked. A 34% chance allows streaks.
- **Just for today** overrides the draw without rewriting the mix. With Hold on, show **Until clock resumes and the day ends** and **Clear override**. Switching to Always preserves the last mix for later.
- Blend sky, wind, exposure, wetness and sound together over roughly 10 seconds, shortened on very fast days. Rain stays out of roofed rooms even in cutaway view. Opening a window brings the sound forward. Closing it softens the high notes. Offer separate thunder, lightning flash, motion and rain audio controls.

### Light and sky

| Control | Starting range | Detail worth keeping |
| --- | --- | --- |
| Sunlight and moonlight | Each 0–200%, neutral at 100% | Independent strength and tint with swatches, precise color entry and reset. A green sun casts green light on white siding without repainting it. |
| Cloud cover | Auto or 0–100% | Auto follows weather. A manual override permits sun showers and stars during snow. Show when an override is active. |
| Stars | 0–200% intensity | Fade in at twilight and dim behind clouds. In daylight offer **Preview night** beside the control. |
| Haze, wind and horizon | Strength, direction where relevant, color where relevant | One gust should reach the grass, trees and rain together. Preserve readable silhouettes at a distance. |
| Saved look | Name, thumbnail, blend and reset | Save light and color alone by default. Explicitly include clock, season or weather if desired. Applying a look never changes accessibility settings. |

**Try three looks.** *Porch weather* holds 19:42 in autumn with rain, cool sky and amber windows. *Sea glass* has a pale green sun, thin clouds and bright white walls. *First snow* cycles over five hours with winter pinned, strong moonlight and dim stars. A one-tap neutral preview lets the player check the real upholstery color and return to the exact mood.

**Acceptance walk.** At 23:59 on the last summer day, set autumn to 100% snow. Cross midnight, save, reopen and confirm a single season change and one snow result. Hold the clock, move to noon, try a night preview and cancel. The date, weather, lamp schedule and plant stage survive.

### Sky editing and weather detail

**One sky, a few meaningful controls.** In **World Studio → Sky**, keep the existing looks as the starting point. Open one of **Air**, **Sky colors**, **Sunset** or **Aurora** in the same dock. Show the horizon behind the controls. Preview at dusk or night without advancing the clock, growing plants, triggering switches or rerolling weather. On cancel, restore the original view, time and look.

| Control | First choices | Fine adjustments and limits |
| --- | --- | --- |
| Fog | Density, color | Near distance, low-lying depth and falloff. The bank can vanish in mist while the player still sees the steps underfoot. |
| Haze | Amount, tint | Soften far silhouettes and give the horizon a glow independently of ground fog. |
| Sky gradient | Pick horizon and overhead colors | Add a middle stop, move its height, link or unlink day, twilight and night. Interpolate smoothly through the day boundary. |
| Sunset | Warmth, saturation, duration | Tint and width of the band around the setting sun. Express duration in island minutes. Preview a held sunset even if the live clock is frozen at noon. |
| Aurora | Off, after dark or always | Palette, strength, direction, coverage and drift. A static option keeps the shape visible with reduced motion. Clouds soften the ribbons. |

**Cost depends on what changes.** [Weather](../src/lib/engine/weather.js) already eases a snow-cover value toward the current snowfall and [soil](../src/lib/engine/soil.js) uses it to lighten upward-facing ground. Keep that inexpensive visual approach as the starting point. Deep drifts would also need persistent depth, footprints, melting, collision and stair clearance. Leave physical accumulation out of the plan. Prototype a bounded cosmetic coating and measure it before expanding coverage.

| Effect | Low | Medium | High |
| --- | --- | --- | --- |
| Rain | Sparse rain, basic wet tint and audio | Nearby puddles, limited ripples and a shared droplet pattern on nearby exposed panes | More detailed ripples and slow moving beads on visible, rain-facing glass |
| Snow | Flurries only | Test a thin fading tint on exposed ground | Try the same on eligible roofs and foliage after profiling. No deep piles |
| Fog, sunsets and auroras | Distance tint, simple gradient and a static colored band | Layered mist, blended colors and slow ribbons | Add local detail and movement within the frame budget |
| Storm | One restrained interior and exterior light pulse when enabled | Directional light through glass, then delayed thunder | Stronger spatial definition near windows and a soft falloff into adjoining rooms |

These are proposed targets. Low skips puddles, window droplets and accumulating cover. Keep the basic storm cue available across tiers. Each device chooses its own detail level for the same island. A downgrade never overwrites the owner's choices. Test with a fixed view, shared storm timing and identical fixtures. Record frame time, memory and how quickly effects recover when switching views.

**Lightning indoors.** A closed glass window admits a flash even when it muffles thunder. The nearest wall and furniture catch the light, a windowless hallway gets much less and a sealed basement stays dark. Use one coordinated storm event for sky, indoor response and delayed sound. Start with the [existing flash](../src/lib/engine/atmosphere.js) and limit the interior response by exposure. Avoid a full-screen white overlay. A local flash opt-out wins everywhere, including reflected light, preset effects and shared sessions. Preserve the existing reduced-motion safeguard. Thunder volume stays independent.

**Weather never changes the build.** Fade a thin coating in and out, cap it during permanent snow and clear exposed surfaces gradually when the weather changes. Keep roofed interiors and surfaces below solid cover dry. Removing a roof updates exposure. A visual cutaway never makes rain fall inside. Puddles and snow cannot change collision, door clearance, gardening or saved paint.

## Terraforming and underground homes

**Confirmed direction.** Players can reshape the whole island after creation. Keep the stepped, non-voxel terrain visible at the pond today. Players can cut into a mountain, dig underground and use the regular building and furnishing tools inside. The tool names, water behavior, engineering approach and release order below are proposals.

**The room behind the waterfall.** Stand beside a pond and follow the grassy terraces up to a stream. Part the falling water and there’s an oak door in the cliff. Behind it, a warm reading room has a stone back wall, a wallpapered partition and a little bedroom. A staircase leads up to the greenhouse. From outside, the only giveaway is the light on the wet rocks.

### Shape the surface

Enter **Build → Terrain**. Pick a tool in the bottom dock. Start with one earth segment for precision, drag a rectangle for a building site or use a wider brush for a hillside. Show the affected footprint, a ghost of the new height and a small cross-section when the change is hidden from view. Snap to the builder grid for foundations. Keep freehand editing available for natural banks.

| Tool | Gesture and result | Detail to get right |
| --- | --- | --- |
| Raise / Lower | Tap for one step. Drag across a patch to apply the same change. Hold deliberately to repeat. | Reversing across the same cell in one stroke never digs an accidental shaft. Lower opens the ground to the sky. |
| Flatten | Sample a height from the first tap or the edge of an existing floor. Drag across the site. | Preview the cuts and fills separately. Offer **Only cut** or **Only fill** beside the default of both. Keep the sample until changed. |
| Smooth | Brush across an abrupt change to spread the rise across several terraces. | Retain flat treads, short turf lips and exposed earth on the risers, like the pond edge. Mark a route as walkable only after testing its steps. |
| Cliff / Trail | Drag a line to cut a steep edge or grade a winding path between two heights. | If the trail is too steep, preview a switchback or stairs. Leave room to turn at the bend. |
| Paint | Brush grass, sand, moss, dirt, gravel or stone onto the surface. Choose top, exposed face or both. | A mossy rock wall can keep its grassy top. Sampling a material copies its appearance without changing elevation or flooding a cell. |
| Restore | Preview the generated shape or finish within the brush and choose which to restore. | Use the saved generation version. Restoring ground leaves deliberate scenery removals alone. Show conflicts with excavations, paths or buildings before applying. |

**Feel.** Show the new silhouette immediately, with a short earthy scrape and a few crumbs on commit. Give an uninterrupted stroke one undo entry, including affected water, supports and scenery. On touch, hold to start a brush stroke. A quick drag orbits. A second finger cancels the uncommitted stroke and enables pan and pinch. Escape, Back or Cancel returns to the previous shape.

**Protect nearby work.** Snapped trees and props follow their supporting surface. Keep pinned items in place. When a stroke crosses a house, highlight the threatened footing, steps and attached items. Offer **Work around house**, **Adjust supports** where feasible, or **Cancel**. Never silently bury a room, detach furniture, fill a tunnel or erase the only safe spawn. Allow deliberate dramatic overhangs without simulating structural collapse.

### Make water and new land

1. **Pond or lake.** Dig a dry basin with Lower, then pick **Water → Fill**. Drag a waterline up and down. Preview the blue footprint and first overflow point. Stop at the lowest rim unless the player chooses to create an outlet. **Drain** removes water and retains the basin. Shallows show the stepped bottom and the deep center darkens.
2. **River or waterfall.** Draw from a spring or lake to a lower pool or the ocean. Adjust width, depth and bends. Show flow arrows and mark any uphill stretch. Offer to cut a channel there. A drop creates a waterfall with spray, audible from the path and softer behind rock. Let players leave a walkable ledge behind the curtain of water.
3. **Reshape the coast.** Drag Raise from the beach into the shallows to reclaim land. Start a brush on the sea surface within the editable map to raise a detached island from the seabed. Preview the dry area, water depth and possible bridge or dock approaches. Lower a strip back through sea level to cut an inlet or separate two islands. Update the map, foam, shoreline, collision and crossings together.
4. **Keep a lair dry.** A sealed room below a pond or below sea level stays dry. A water plane must never appear halfway up a basement wall. If digging connects a tunnel to water below its surface, preview the affected rooms before committing. Offer **Leave a rock divider** or **Cancel** first. Deliberately flooding furnished spaces needs a separate decision. Rain remains atmospheric and cannot destroy a build.

### Carve a mountain or dig a basement

**Lower takes the top off. Carve keeps the top on.** Put the two previews side by side the first time a player targets a hillside. Highlight the earth to remove and the thickness left overhead. Offer **Undo** immediately after the first cut.

| Starting point | Player action | Result |
| --- | --- | --- |
| Cliff face | Select **Carve**, tap the front face, set width and headroom, then drag inward. | A horizontal entrance with a level floor. Extend it, turn a corner, branch it or break through as a tunnel. |
| Flat ground or a built floor | Pick **Stairs → Down**. Preview the opening, flight, landing and depth together. | A stairwell and a small starter chamber below. Preserve the rest of the house and garden. Cancel the whole operation if it conflicts with an existing room. |
| Inside rock | Choose **Carve room** and drag a rectangle, or use the brush to shape an irregular chamber. | Expand sideways, raise the ceiling, leave stone pillars or connect two chambers. A height guide shows whether a door, avatar or pendant fits. |
| Existing passage | Use **Fill rock** on empty sections or restore the original cut. | Preview displaced objects and lost routes. Protect occupied areas. One undo reopens the passage and restores affected attachments. |

**Build underground.** Once a floor is selected, use the same wall, floor, door, window, stairs, wallpaper and furniture tools as upstairs. Snap an entrance frame to the mouth of a tunnel. Leave one face as raw earth or line it with a finished wall. Enclosing a bedroom under solid rock should never generate a gable through the garden. A window in a cliff-facing wall needs a real opening to see daylight. Show **Cut through to outside** with a depth preview wherever possible.

**See what you are doing.** Extend the existing floor control with **Below ground** and a section view. Slide the cut plane to reveal the active space. Keep the active ceiling selectable as an outline for placing pendants. Show the surface footprint faintly when lining up basement stairs. A tap inside the lair cannot select the tree above it. In Play, ease the camera below the terrain on entry, reveal only the obstructing earth and restore the hill on exit.

**Live in it.** Consider this one vertical slice through the hill.

```text
                   cherry tree           greenhouse
surface     _________|_____________________[stairs]____
                  intact earth                /
cliff door  →  reading room  |  bedroom     /    rock
            _________________|____________/___________
```

A lamp lights the book without lighting the tree. Daylight reaches the entry and falls away around the bend. The rock ceiling blocks rain and snow even when hidden for editing. Footsteps change from gravel to floorboards, the waterfall softens when the door closes and the room stays usable in a thunderstorm. Offer a temporary work light while editing. It turns off on returning to Play and never appears in a saved lighting scene.

### Prototype the terrain before scaling up

**What exists.** [landscape.js](../src/lib/engine/landscape.js) builds top faces and exposed steps with a turf lip and soil underneath. Its height lookup gives one surface elevation at a horizontal position. [Movement](../src/lib/engine/motion.js) treats anything below that surface as blocked. [Build](../src/lib/engine/studio.js) and [Furnish](../src/lib/engine/builder.js) fall back to surface height. A hollow beneath a tree needs a way to identify both the ground above and the walkable space below.

**Proposed experiment.** Keep the current surface representation across the island. For excavated areas only, record the floor and ceiling of each carved space in the affected terrain cells. Connect neighboring openings where they overlap. Generate visible rock faces at their boundaries and remove the exposed face at a tunnel mouth. Keep distinct vertical spaces addressable so two passages can cross at different depths. Measure this against the current scene before choosing a permanent save format.

- **Movement and placement.** Find the reachable floor beneath the avatar and the nearest ceiling above it. Check headroom during walking, jumping, stair use and recovery. The current movement constants are 2.12 units of body height and 0.8 of step allowance. Use the live controller values for previews. Persist a support or level ID for furnishings, wall lights and stairs. Reloading under a tree must never put the sofa in the branches.
- **Water and shelter.** [The scene](../src/lib/scene/TerrainLayer.svelte) uses an ocean plane and [terrain code](../src/lib/engine/landscape.js) computes foam from the original shore. Derive visible water and foam from edited boundaries. Test for a solid ceiling over the current space when deciding rain, sky exposure, picking and lighting. Camera cutaways change visibility only.
- **Cost and recovery.** Preview touched cells, then rebuild affected terrain patches and their shared edges. Refresh local collision, vegetation, water, lighting and paths. Trace a changed water connection to its actual extent. Keep older results from replacing newer edits. Save changed heights, finishes, excavations and water settings relative to the original island. Rebuild render meshes from that data. Check undo, export, sync size and old saves.
- **First proof.** Carve one room under a tree next to the existing pond. Add one stair flight, one wall, one door, a sofa and a lamp. Walk in and out, jump under the ceiling, edit the hillside overhead, undo and reload. Record frame times, memory, edited save size and patch rebuild time on the [device matrix](visual-baseline/README.md). Expand to connected caves only once this works.

## Swimming and underwater homes

**Confirmed direction.** Let players explore and build underwater, including glass tunnels and furnished rooms with a view of the seabed. Swimming and diving are leisurely. There is no oxygen meter, drowning or need to surface on a timer. Sealed interiors stay dry. The specific controls, entry system and release order below are proposals.

**The view from bed.** At dusk you paddle out to a buoy, slide into the sea and follow a trail of amber lights down to a glass tunnel. Through the window you can see the lamp you left on. You swim up into a little pool inside the entrance, climb out and walk barefoot into the bedroom. From the pillow you can see the underside of your kayak rocking above you.

### From shore to seabed

| Where you are | What you can do | Detail to get right |
| --- | --- | --- |
| Shallows | Walk in, wade and step back onto land. | Ripples follow each step. Use different depths for entering and leaving the swim state so a small wave never toggles the animation repeatedly. |
| Surface | Swim with normal movement. Stop to tread water or choose **Float** to lie back and look at the sky. | Movement ends Float. Offer **Climb out** at a reachable ledge, dock or ladder. |
| Underwater | Choose **Dive** to descend. Steer horizontally and use **Rise** or **Dive** to change depth. Release to hold depth. | Keep the horizon stable and allow a player to hover beside a window while decorating. Offer equivalent keyboard controls and tap-to-toggle depth movement. |
| Beneath a dock or cave | Follow a lit opening, swim back out or use **Return to shore**. | Rising stops at solid surfaces. Never pull someone through a roof. Recovery chooses a safe bank or falls back to the island arrival point. |
| Waterfall | Walk along a ledge behind the falling water or swim through the curtain into a pool. | A burst of spray and louder sound mark the crossing. Keep the exit visible and avoid forcing the player downstream. |

**What changes below the surface.** Let the camera crossing the waterline control the visual transition. Add softer distant colors, moving patches of light on shallow sand, a brief trail of bubbles and muffled rain. Keep controls and captions readable. A dry room viewed through glass retains warm lamp light. From inside, the viewer hears the room clearly and sees the water moving beyond the pane. Reduce Motion quiets caustics, bubbles and camera bob.

### Build on either side of the glass

1. **Set the work surface.** In Build, pick the seabed, a submerged foundation or the active floor of a room. Show height relative to the local waterline. **Hide water** temporarily clears the view for precise placement. It has no effect on swimming, room sealing or saves.
2. **Decorate open water.** Place stone paths, garden ornaments, lights and furniture directly underwater. Keep placed items anchored unless explicitly set to float. A bench on the seabed should offer Sit and a safe return to swimming. A player can build a sunken courtyard without enclosing it.
3. **Create a dry room.** Use regular walls, floors, glass panels and ceilings. Highlight gaps in the shell, including missing floor tiles. When the enclosure is complete, offer **Make dry**. Keep the exterior water in place. A run of glass walls and roof panels can form a walkable tunnel between two islands.
4. **Choose an entrance.** Start with a staircase from a dry building on shore or a **moon pool**, a sheltered pool with an underwater opening and a dry rim to climb onto. Preview the boundary and exit step. A moon pool uses an explicit water level inside its chamber. The adjoining floor remains dry. A compact two-door airlock is another option to test later.
5. **Protect the room.** Preview any edit that would expose a dry interior to water. During a window replacement, retain the previous seal until the new pane is committed. Offer **Replace with glass**, **Keep sealed** or **Cancel** where applicable. Ordinary use of a door, visitor action or accidental deletion cannot flood a furnished room. Leave intentional flooding as an [open decision](#open-questions).
6. **Return to Play.** Restore water visibility. Resolve walking or swimming from the avatar's actual space. Save the room boundary, entrance, water level and item attachments. If an edit invalidates the last position, try the nearest clear spot in the same space before returning to shore.

### A day on the water

- **Boats, kayaks and paddleboards.** Board from a dock or from the water. Give a kayak a gentle glide after each stroke and a paddleboard a quiet standing view. Let players pause to watch the sunset, dismount into the water and climb back aboard. Moor or recall craft from a [dock](#one-home-across-several-islands). Preserve an easy way across for anyone who prefers dry land.
- **Recreational fishing.** Cast from a bank, a pier or a stationary boat. Show a bobber dip with an optional sound or vibration. Offer a relaxed assist for players who prefer no timing challenge. Admire and release the catch. No hunger, bait grind or building unlocks depend on fishing.

**First technical test.** [Movement](../src/lib/engine/motion.js) currently rejects travel off dry land. [Terrain and water](../src/lib/engine/landscape.js) draw the surface and pond. Before expanding ocean detail, test a small pond with one submerged glass room. Ask two separate questions at the same horizontal coordinates. Is the avatar in open water or in a dry space? Is the camera in water or looking through glass? Test both directions at the waterline, during cutaway editing and after reload. Check overlapping panes, frame times and visibility on the [existing device matrix](visual-baseline/README.md).

## Building

For an underground level, start with [Stairs → Down or a cliff entrance](#carve-a-mountain-or-dig-a-basement). The same construction tools work on either side of the ground.

### From the sand to the second floor

**Touch target for Build.** Keep one-finger orbit, two-finger pan and pinch zoom available with any tool selected. On empty canvas, hold still for about 400 ms to begin drawing. Move early to orbit. Once the start pulses, drag to preview and release to commit. A second contact cancels the draft before camera movement. Offer **Two taps** for players who prefer start and end points. Existing handles drag immediately. The [gesture rules](../DESIGN.md) cover interruption, thresholds and input ownership. This changes the current [editor](../src/lib/engine/studio.js) bindings.

1. **Draw walls.** Start on the existing 2 m grid. Snap to straight or diagonal runs. Show length and alignment with the nearest corner. Closing a loop previews the floor, room outline and roof. Keep open runs usable for dividers and outdoor walls.
2. **Lay floors.** Auto-fill enclosed rooms. Also allow a single tile, rectangle or whole-room fill with material and board direction. Support a bare deck without walls. A wall removal merges room boundaries while preserving the tile finishes. Preview any floor loss beneath furniture before removing it.
3. **Add openings.** Hover or drag along a wall to see valid spans and the swing arc. Pick a single or double door, rolling garage door or window style. Flip hinge and swing, adjust window sill height and distinguish fixed panes from operable ones. Show which wall segment or furnishing is blocking a placement. Replacing trim preserves the opening's ID and access settings.
4. **Go up.** For a standard flight, drag across three clear tiles toward the landing. Preview the direction, cutout, headroom and arrival square. On a new level, start with a landing and an editable floor outline. Show the lower walls as guides. Switch to the new level with the landing in view. Leave existing upper layouts intact.
5. **Walk the result.** Switch to Play beside the stair foot. Follow the avatar smoothly through the cutaway. Never hide the landing or clip the camera through a ceiling. Removing the last stair warns about an unreachable floor, offers to keep it for editing and moves stranded occupants to safety. Undo restores the flight and its opening.
6. **Top it off.** Choose an automatic roof, covering and trim. Start with shingles, standing-seam metal, tile and glass. The gable inherits the siding below, including color and pattern. **Unlink** permits an accent. **Match siding** restores the link.
7. **Lift it.** Keep 0–4 m in 0.5 m steps as the quick foundation control. Offer a slab, stilts or columns, plus free elevation for floating builds. Preview the connected structure, indoor objects and entry steps together. Steps attach to raised exterior doors. Let players flip their approach, add a landing or replace them with a deck connection. Flag blocked steps before Apply.

### Walls and corners

**Confirmed direction.** Use straight walls, including diagonals. Skip circular walls. Let players adjust wall heights and add half walls and partitions. Explore shorter straight segments to give a corner a softer outline.

**Try the same corner three ways.** Keep its two end points fixed while the player previews each option.

| Shape | How to draw it | Good for |
| --- | --- | --- |
| Square | Two walls meet at 90°. | A tight kitchen corner |
| Clipped | Replace the tip with one 45° diagonal. | An angled entry or bay window |
| Faceted | Replace the tip with three short straight sections at 22.5°, 45° and 67.5° relative to the first wall. | A reading nook that looks rounded from across the room |

Shortening a straight wall alone leaves its direction unchanged. The intermediate angles make the turn gentler. Prototype a **Soften corner** action that previews the three faces as one edit. Let players adjust the length of wall trimmed on each side. After applying, every section remains a straight wall that can be selected, painted or removed. If a window is in the way, show which section needs more space and keep the original until the player decides.

- **Draw.** Keep the existing 2 m grid for fast layouts. Try 1 m and 0.5 m snap spacing for fine work. Show the actual segment length and angle, including the longer diagonal distance between grid points. Joining the last corner must close the room without a sliver of missing floor or leaking light.
- **Height.** Drag the top edge or enter a value. Preview whether the change applies to one section, a run or the entire storey. A low divider gets a finished cap. Changing a whole storey's height previews upper floors, stairs, roof and ceiling lights moving together. Lowering one partition leaves the upper floor in place.
- **Openings and finishes.** Align windows, trim and light anchors to the diagonal face. Keep wallpaper continuous through each turn. Offer an opening only when the actual span and height can fit it. A half wall divides a space visually while light, conversation and the room paint selection continue over it.

### Floors, lofts and outdoor spaces

| Player action | Proposed behavior | Detail to test |
| --- | --- | --- |
| Lower a living room | Outline a floor patch and drag it down. Preview connecting steps on a chosen edge. | The sofa, rug and coffee table descend together. The adjacent kitchen and its cabinets stay put. |
| Make a loft | Select part of the upper floor and choose **Open below**. Keep the landing, then add a railing along the opening. | Looking down shows the actual room below. A hanging lamp can span both levels. Rain still stops at the roof. |
| Add a balcony, deck or porch | Draw a floor outside the walls. Snap to a doorway or set an independent height. Add stairs, posts and rails as desired. | Running a rail around the perimeter leaves gaps at doors and stairs. An uncovered balcony stays open to the sky. |
| Add another storey | Use the floor selector to add a level, jump directly to a numbered floor or show the floor below as a guide. | Editing the top floor never changes a lower layout or selects objects through the floor. |

**Height limit.** Storeys are finite. Test **24 storeys per building** as the proposed maximum. Start with a two-storey cottage, then compare 6, 12 and 24 furnished floors on the target devices. Measure camera movement, editing, save size and reload time. Show the remaining allowance before the player places stairs to a new level. At the cap, preserve the existing structure and offer a return to an existing floor.

**Proposed counting rule.** Count each independently editable floor once. A sunken patch shares its parent floor. A loft on an existing upper floor uses that floor. A double-height opening adds no floor. Decide whether basements share the cap before finalizing it. Use a two-storey cottage for the first test.

### Roofs and daylight

Keep the existing automatic Gable, Shed and Flat choices, roof materials and linked gable siding. Allow **Glass** across a roof or **Skylight** over selected panes. Preview the opening from inside and outside. A closed pane admits sunlight, shows stars, catches rain and shelters the furniture below. Hiding the roof in Build leaves shelter intact. Changing the roof shape previews displaced skylights before committing.

**Possible much later.** Hand-building a roof from multiple sections with independent pitches, ridges and overhangs is unscheduled. Glass roofs and skylights should work on the automatic roof shapes without waiting for that editor.

### Creative freedom and moving a building

Keep snapping and alignment guides on by default. Offer **Free placement** beside the active tool with a keyboard shortcut and a touch control. Allow unsupported balconies, overlapping furnishings, floating houses and staircases into the sky. Slabs, columns and stilts are choices. Turning snapping back on leaves the finished arrangement alone.

**Warn without taking over.** Show a blocked door swing, an unreachable loft or a stair without a landing in the preview. Let the owner keep an intentional arrangement. Preserve a working **Return to arrival** action and validate a safe visitor spawn before publishing. Reject invalid geometry such as a wall with identical endpoints. The building never collapses under its own weight.

**Move building** relocates the original, including its contents. Room duplication is excluded.

1. Select a wall or floor and choose **Move building**. Highlight the full footprint, all floors, roof, stairs, balconies, mounted lights and furnishings. Show the boundary at a shared walkway or bridge so an adjoining home stays put.
2. Preview the whole building at its destination. Keep relative heights and angles. Offer ground alignment or free elevation. Leave the landscape, gardens, independent paths, caves and world-pinned decorations in place. Flag disconnected paths, basement entrances and external supports.
3. Confirm once or cancel. Preserve object IDs, lighting groups and attachment links. Update collision, shelter, light occlusion and the map. A single Undo returns the original building and all its contents to their former positions. Verify that the old site has no invisible walls or lingering light.

**Engineering status.** [plan.js](../src/lib/engine/plan.js) runs on a `1.0 m` lattice with planar half-edge cycle room detection (`faceA`/`faceB` independent sides), explicit polygon/square/quarter/wedge `floors` slabs, per-storey ceiling heights (`3.2 m` / `4.0 m` / `4.8 m`), and lossless `v1 → v2` save migration. [studio.js](../src/lib/engine/studio.js) decouples freeform stairs from upper-storey creation (managed explicitly from the Top-Center floor popover with a lower-floor blueprint guide), enforces single-select by default (`Shift+Click` for multi-select), and maps `B` to Build and `V` to Furnish.

### Paint exactly what you mean

| Intent | Pointer and keyboard | Touch equivalent | Boundary |
| --- | --- | --- | --- |
| One face | Click the highlighted side | Tap face | Opposite face stays as it was, including on a shared interior partition |
| Whole room | Shift-click inside | **Room** then tap | Follow enclosed inner faces on this storey. Doorways count as boundaries even while open. |
| Whole exterior | Shift-click outside | **Exterior** then tap | All exposed faces of this structure across floors, including linked gables. Exclude roof, trim and separate buildings. |
| Selected run | Drag across faces | **Run** then drag | Stop at corners unless the drag continues around them |
| Reuse a finish | Eyedropper then paint | **Sample** then tap | Copy finish, tint, scale and pattern rotation only |

Preview the full affected area and count before commit. If a room is open, mark the gap and offer **Run**. Never flood the island. Align wallpaper repeats across adjacent segments and around window reveals. Let players shift the seam, rotate boards, tint brick and reset only the chosen material. Recent finishes stay available across mode switches. One undo reverses the entire application.

**Why this needs its own work.** The current Floor choice in [studio.js](../src/lib/engine/studio.js) applies to a storey in a connected group. A named room fill needs genuinely room-scoped storage. [Room detection](../src/lib/engine/plan.js) recalculates membership after edits. Preserve finishes on the actual sides and tiles so splitting a bedroom does not repaint either half.

**Acceptance build.** Paint a striped bedroom beside a plain hall, hang a sconce on the hall side, add a window, lift the house onto columns, then split the bedroom. Check both sides of the wall, linked gable, stair hole, light, collision and rain cover. Undo the split and reload. Repeat with a wide garage opening in a warehouse.

### Wall pattern library

In **Build → Finishes → Wall → Wall patterns**, open the family menu to browse all 100 finishes. Pick a swatch, then tap or drag over the wall face to paint it. Back returns to the existing scope, tint, and eyedropper controls. The other wall face is unchanged unless the selected Room or Exterior scope includes it. Undo and island saves use the existing face finish IDs.

Wallpaper uses a repeating color texture. Raised wood, paneling, masonry and tile add a normal map that reacts to light without changing the wall thickness or collision. The pattern keeps the same scale above and below an opening and across straight seams. Optional displaced source meshes are not placed by this brush.


## Mobile-first information architecture

**Confirmed direction.** Design every feature around a player holding a phone. The player should see their island, know what is selected and reach the next action without hunting. Information architecture determines where a control belongs and what it is called. Interaction design determines how it responds to a tap, drag, interruption or mistake. Both follow [DESIGN.md](../DESIGN.md).

### Give every action a home

| What the player wants | Start here | Keep elsewhere |
| --- | --- | --- |
| Enter, create or manage an island | Home → My islands | Account and backup actions stay outside everyday Play. |
| Use an object | Play → focus → action above Jump | Appearance and construction controls stay in editing modes. |
| Change the whole scene | World Studio → Sky or island settings | A lamp's color belongs to that lamp. Device comfort settings stay with the player. |
| Change a structure or the ground | Build → tool → target | Floor and wall visibility stay beside Undo and Redo at top center. |
| Find and arrange objects | Furnish → Catalog → item | Search and filters give way to item controls once a piece is selected. |
| Change one part | Selected item → Style → part | Show only choices supported by that part. Light controls open in the same space. |
| Make precise adjustments | Selected item → More → Transform → value | Only the value being edited needs a keyboard. Keep ordinary gestures available without opening this view. |

**One thumb, one task.** Preserve the four screen zones. Top left changes mode, top center holds history and structural view, top right holds World Studio, Menu and the primary mode action, and the bottom dock changes with selection. Default to two compact rows at most. Each deeper view replaces its parent in the same dock. Never stack the catalog, keyboard, inspector and color picker. When the player returns, restore selection, scroll position, search and camera framing.

### One dresser on a phone

The following labels and paths are proposed. Test them on a narrow phone before standardizing them.

| State | What is visible | What happens next |
| --- | --- | --- |
| Browse | Thumbnail strip above **Search** | Search for “dresser”. Select one and collapse the keyboard. Keep the results for Back. |
| Selected in Furnish | Back, item name and Done above Style, Duplicate, More and a separated Delete. For a lamp, expose Light directly and keep Style on the swatches. | Drag the object itself to move. Use the familiar ring, height and uniform size controls. Hide manipulation handles during painting. |
| Style | A strip of named parts such as **Drawers**, **Handles**, **Frame**. Below it, swatches for the active part. | Tap a named part or the corresponding surface in the scene. Both highlight the same geometry. A player never has to hit a tiny handle accurately. |
| Drawers | **All drawers** by default. Offer **This drawer** only if it can be selected independently. | Tap pink. Show the affected drawers immediately. Switching to Handles keeps the preview on the drawers. |
| Handles | The part name and finish choices for hardware | Choose Gold. Preview it under neutral light, then return to the exact island lighting. |
| Frame | Choose Glow for this part. Replace swatches with the glow controls. | Choose purple and adjust intensity. Open Light Studio only to tune the light cast onto nearby surfaces. |
| Done | The styled dresser in the same view | Apply the style session as one undoable edit. Cancel restores the entire starting look. Undo never requires reopening the inspector. |

**Keep the route short.** One tap from selection opens Style. Common edits should take at most three taps from selection to a visible result, such as **Style → Drawers → Pink**. Keep the part strip available while switching parts. Let a player reach any peer setting without backing out to the catalog. Put occasional actions such as Lock, Group and Pick another in More. If space runs out, move a secondary action before shrinking a target or truncating the primary action.

### How the editor should feel

- **The object stays visible.** Frame the selected part above the dock, clear of the thumb and safe areas. Let the camera yield immediately to input. If the target moves behind the keyboard, pan only as far as needed and restore the original view afterward.
- **Gestures have boundaries.** A swipe beginning in the catalog scrolls it. An intentional drag out previews placement. A second finger cancels the pending edit before camera control takes over. In Style, tapping another face selects that part without moving the item. Provide a visible route for every long press and shortcut.
- **Back is predictable.** Close a keyboard first, then a detail control, then the current editor. If a style preview has changes, offer Apply or Discard before leaving. Keep earlier committed edits. A lost touch cancels only the active drag. Never let the same Back gesture also leave the island.
- **Feedback is immediate.** Highlight the selected area with a brief outline plus a readable part name. Update color continuously while dragging. Show scale, angles or distance while relevant. Follow the game's 120–160 ms panel transition and reduced-motion preference. A slow texture load leaves the old surface visible and cannot overwrite a newer selection.
- **Small screens set the standard.** Keep at least 90% of Play and 60% of browsing clear. Follow the existing 40 px button minimum, 36 px compact chip and slider hit height, and 8 px spacing. Aim for 44 px on frequent thumb actions. Keep an interactive dock flush with the software keyboard. Never encode selection only by color.

**Mobile review before shipping any new control.** Sketch its resting state, active state, cancel path and keyboard state. Identify which existing control it replaces. Try a cold start at 390 × 844, then a 320 px narrow layout, landscape, large text and a real phone with a keyboard and safe-area insets. Measure time to first successful edit, accidental drags, taps to recover and whether the object stayed visible. Fail the design if a player needs instructions to find the main action, backtracks through unrelated menus or loses the previous selection.

## Furnishing

**Find it.** Browse image tiles with variants grouped. Search names, aliases, color, material, style, description and tags. Filter by verified actions such as Sit, Change outfit or Turn on. Offer Favorites, Recent, custom collections and **On this island**. Tap an island result to frame its placement, even upstairs, then return to the same search and scroll position. Offer an eyedropper to **Pick another** matching piece, separate from **Copy style**. Load thumbnails first and full GLBs on demand. Keep starter and cached pieces usable during a library outage.

**Place it.** Drag to position with a contact shadow, local grid and guides. Snap automatically to floors, walls, ceilings and furniture surfaces. Free placement releases the snap and lets the player lift, lower, float or overlap objects. Warn about blocked access without overriding intentional placements.

**Transform.** Default to turning the item upright around its vertical axis with soft 15° snaps. Offer **Tilt** and **Roll** for the other two axes, including upside down. Turn off snapping for free rotation. Allow numeric position, angles, height and size plus fine nudging and reset per property. Show only the active field and its units. **One Size percentage scales all three dimensions equally.** Preserve the model's proportions. Width, height and depth measurements are read-only. Keep vertical position clearly labeled **Lift** so it cannot be mistaken for stretching.

**Organize.** Duplicate a piece, place several in succession, multi-select, group, ungroup or lock against accidental movement. A locked piece remains selectable for unlocking through its inspector or On this island. Highlight group members before acting. Save a furniture arrangement to a personal collection with its relative positions, attachments and styling. Exclude architectural rooms. Recheck seat, handle and light anchors after any rotation or resize.

| Attachment | Expected behavior | When the support changes |
| --- | --- | --- |
| Ground or floor | Use the selected storey and preserve manual height offset | Follow a house lift or terrain edit unless pinned in world space |
| Table or shelf | Place a book or lamp on the highlighted top | Move and rotate with the table. Keep the lamp's own size when the table resizes. Warn if the footprint no longer fits. |
| Wall | Preview the sconce on the chosen face, oriented away from it | Follow that face through edits. Detach in place or move to storage if the wall is removed. |
| Ceiling | Snap the pendant canopy overhead. Adjust drop separately. | Follow ceiling height. A hidden roof in cutaway view still supports the pendant. |
| Free | Release attachment and show exact world position | Stay put, even when a support moves away |

**Test the stack.** Put books on a table and a candle on the books. The table carries both. Moving the books carries the candle. Moving the candle alone leaves everything else still. Show the current support in More and offer **Detach** without a position jump. Never allow an object to support itself through a chain.

Highlight affected children before a destructive change. Offer **Keep in place**, **Store with parent** or **Cancel**. Undo restores the whole relationship. Group duplication includes internal attachments and light settings. Replacing one sofa with another previews retained position, rotation and compatible finishes. A saved group can become a reusable reading corner.

**Materials.** Expose meaningful parts such as upholstery, frame, drawers, handles or trim. Offer recent colors, saved palettes, a custom picker and reset per part. Choose matte, glossy, metallic or glass where compatible. Apply custom textures and adjust repeat size or orientation where the asset supports them. Texture tiling never stretches the model. Copy a style onto compatible parts with a preview of unmatched choices. Check under neutral light and return to the original sky. Give a whole item or an individual supported part its own glow color and intensity, independent of light cast into the room.

**Acceptance room.** Start with the catalog's *Sofa · Chesterfield*, *Shaker Six-Drawer Dresser*, *Low-Poly Swing-Arm Wall Sconce* and *Schoolhouse Pendant*. Move the wall, lift the house and resize the sofa. Test Sit, Lie down and Change outfit afterward. Reopen on a second device and compare the positions.

### Customizing parts without reauthoring every GLB

**The Shaker dresser works.** This render uses two placements from the same unchanged [Shaker Six-Drawer Dresser](https://github.com/tasteee/models/blob/main/dressers/dresser-shaker-six-drawer.glb). The original is on the left. The right uses pink drawers, gold pulls and a purple emissive frame.

![Original oak dresser and the same dresser with pink drawers, gold hardware and a glowing purple frame](dresser-material-study.png)

**What was tested.** A standalone Chromium WebGL2 test used the project's Three.js loader and [catalog material preparation](../src/lib/engine/lighting/materials.js). The GLB contains one carcass and six named drawer nodes. The frame and drawers share wood materials. Selecting by node **and** material lets the renderer change each independently. The test isolated eight material variants, checked that the source and untouched copy retained their colors and emission, and verified the original GLB blob hash `25fd290de0a0be050d6c4fea9caa70a250529868`. Three illustrative point lights provided purple spill. The player-facing controls and mobile performance still need implementation and testing.

**What can be automated.** A spot check of [nine furniture models](catalog-dressers.txt) with “dresser” in their catalog names found different levels of detail. Five have separate drawer nodes. The [low-poly nine-drawer dresser](https://github.com/tasteee/models/blob/main/low-poly-home-storage/low-poly-dresser-nine-drawer.glb) groups its fronts together. The sample demonstrates useful variation. Catalog-wide coverage is still unknown.

| What the asset gives us | What to offer | How to handle it |
| --- | --- | --- |
| Named parts, such as a drawer with a separate pull material | All drawers, one drawer, hardware or frame | Combine the object hierarchy with its material assignments. Preview the exact selection. |
| A shared material used by distinct meshes | Style the selected part independently | Isolate the material on the affected placement and mesh before the first edit. Leave shared geometry intact. |
| One mesh with distinct material regions | Style each existing region | Use the primitive or material index. One mesh can still contain several editable surfaces. |
| Ambiguous names or several parts merged into one group | Show the actual group with an outline | Add a small external mapping for labels and group membership. Metadata can identify existing boundaries. It cannot create missing boundaries. |
| All detail painted into one texture or fused material | Whole-item tint, finish or glow where supported | Use a verified mask, separable geometry or a targeted asset fix for finer control. Avoid promising a drawer button that recolors the entire object. |

**Catalog rollout** · [Automated catalog analysis tool, inputs, outputs and verification](catalog-analysis.md)

1. **Inspect once during catalog preparation.** Read GLB scene nodes, mesh primitives, material names, vertex colors, texture coordinates and texture use. Generate a compact index of likely editable parts and supported actions. Keep the 6,000+ model library out of the phone's startup work. Load the detailed part map only for a selected asset.
2. **Give people understandable names.** Map names like Carcass to Frame and Aged bronze pulls to Handles. Match known collection conventions first. Preserve source node and primitive identities through loading. Review low-confidence cases and popular assets first. An external metadata file keyed by asset ID and version can correct a whole collection without resaving its models.
3. **Save only the differences.** Store the asset version, stable part key and changed properties per placement. [The current loader](../src/lib/engine/islandData.ts) clones objects and the material factory caches shared materials. Reuse the originals until an edit, then isolate only the affected materials. Release unused variants on undo or deletion. A missing part after an upgrade should retain its saved override for repair.
4. **Keep light affordable.** Support visible emission across any supported part or whole object. Share the existing [fixture](../src/lib/engine/lighting/fixtures.js) and [light pool](../src/lib/engine/lighting/tiers.js) mechanisms for illumination. Group nearby emitting surfaces into a few sources. Six glowing drawers should not demand six shadow maps.
5. **Measure real coverage.** Report the number of assets supporting individual parts, grouped surfaces, whole-item edits and manual review. Verify representative single-material, shared-material, textured and vertex-colored objects. Check transparency, color fidelity, save size, memory and draw calls on a furnished phone scene.

## Lighting

**Make the simple action immediate.** In Play, focus the lamp and tap **Turn on** or **Turn off**. Choose **Dim** for a thumb slider with a live percentage. Turning a lamp back on recalls its last nonzero brightness. In Furnish, open Light Studio for schedule, light color, intensity, surface glow, fixture shape, direction, range and anchor. Night Preview ends automatically on exit.

**Separate three things.** Brightness is the light reaching nearby objects. Glow is how bright the emitting surface looks. Bloom is an optional camera effect. A lamp with bloom disabled still lights the book. A TV can look bright without washing out someone's face.

| Fixture | What glows | What receives light | Telltale failure |
| --- | --- | --- | --- |
| Shaded table lamp | Bulb and translucent shade | Local pool on table and soft wall bounce | Base shines through the table |
| Wall lamp or pendant | Bulb at its actual mount | Wash in the facing direction or cone below | Rotating the wall leaves the light behind |
| TV or monitor | Visible screen only | Broad forward wash, optional slow color following | Bright wall behind a dark display |
| LED strip or neon | Continuous colored line | Soft band along its length | One bright dot in the center |
| Christmas lights | Each bulb, even when distant | Several soft pools sampled along the string | Entire wire glows or bulbs wink out as the camera turns |
| Ring light | Annulus with a dark center | Wide, soft face light in front | Solid white disc or a single hotspot |
| Candle or fire | Wick or flame | Warm, subtle irregular flicker | Synchronized pulsing across identical candles |

**Predictable controls.** Keep Off, Night and On. Night follows dusk and dawn. A manual Play adjustment to a Night lamp lasts until the next schedule change, with **Resume schedule** available immediately. On a held night, the override lasts until cleared or the clock crosses dawn. Show the current source of control in the inspector. Owner edits set saved defaults. A guest switch affects the live session only.

**Shadow quality.** Give nearby faces, chair legs and wall edges grounding shadows. A closed partition blocks spill and an open doorway admits a stripe. A lamp upstairs should never illuminate the ceiling from below. Keep the fixture visible as its contribution to distant surfaces fades. Use the current [tier limits](../src/lib/engine/lighting/tiers.js) of 16, 8 and 4 light slots on High, Medium and Low as the starting budget. A string can have 40 glowing bulbs without 40 shadow maps. Preserve the authored look when changing devices.

**Acceptance shot.** Put the catalog's *Low-Poly Ring Light on Stand*, *Low-Poly C9 Warm White String Lights* and *Low-Poly 24-Inch Monitor* beside a white chair and a wall. Rotate, lift and scale each. Dim them one at a time. Walk outside, return and switch the neighboring room on and off. Check glow, direction, wall leaks, fade transitions and the darkest corner without bloom.

### Glow on ordinary furniture

**Try the blacklight lounge.** In Furnish, pick the sofa → **Style → Upholstery → Glow**. Choose a vivid yellow-green, leave the feet dark and turn down the purple room lights. The weave should still be readable. With the lamps off, the cushion looks luminous. The rug stays dark until the player explicitly adds light spill. In Play, the sofa still offers **Sit**.

- Offer a color, strength and reset on any supported surface, including non-fixtures. Start with glow off. Preserve the base fabric, pattern, transparency and original finish underneath. A fused model gets the verified whole-item control. Follow the [catalog capability checks](catalog-analysis.md). Editing a copy cannot change its neighbor.
- A purple lamp by itself never changes every fabric. Recreate fluorescence artistically with a paired preset that raises the chosen glow as the violet lamps come up. This works even with bloom disabled. No UV simulation or special material import is required for this look.
- To cast light, offer **Light Studio → Add spill** on a glowing item. Start with one soft, bounded source for the cushion group. Use the [existing light budget](../src/lib/engine/lighting/tiers.js). Decorative glow alone consumes no local light slot. Fade secondary spill before losing the visible green surface on a lower tier.
- Keep the color authored on the object. A scene can temporarily override a chosen glow channel without repainting it. Reset returns to the item's authored appearance.

### Lighting groups and presets

**A group answers “which lights?” A preset answers “how should they look?”** The owner may want the sofa lamp and a strip under a shelf, the entire upstairs, or a porch and a tree across the pond. Use an explicit list of selected lights and glow channels. A player can make a preset outdoors, in an open loft or before finishing any walls.

1. **Select.** In Furnish, choose a light or glowing part → **Light Studio → Group → New group**. Tap eligible targets in the world. Show a check on included items, a count, **Review** and **Done** in the dock. Review by name and floor for tiny or hidden fixtures. Selecting a string adds the fixture once. Never require selecting every bulb.
2. **Speed up selection.** Offer **Add this room** and **Add this building** where [the building data](../src/lib/engine/houses.js) can identify candidates. Preview the selection, allow exceptions and require Done. Hide an unavailable shortcut. Store the resulting placement IDs and optional part keys. A rebuilt wall cannot silently add a lamp or evict one. A new lamp joins only by choice.
3. **Save a look.** Name the group *Lounge*. Adjust each member in a live draft, then choose **Save preset** and name it. Capture the included power, dim value, color, glow and optional spill level plus one transition duration. Leave geometry, materials, schedules, sky and unrelated lights alone. Cancel restores the previous live state. Saving the draft is one undoable edit.
4. **Use it.** In Play, operate a linked switch or open **World Studio → Lighting → Lounge** and tap a saved look. A two-state switch can alternate two favorites without opening a picker. Only the owner can edit the definitions in Furnish. Later, a visitor may operate a permitted switch. In Furnish, assign the lighting group and presets directly on the switch.
5. **Refine it.** Dimming a lamp during a preset changes the live mix. Show **Modified** only in the relevant picker and offer **Reapply**. Saving over a named preset requires an explicit update in Furnish. Keep authored defaults and any selected start-up preset separate from temporary playback.

| Lounge preset | Ceiling | Reading lamp | Strip | Sofa upholstery |
| --- | --- | --- | --- | --- |
| Reading | 30% warm white | 85% amber | Off | Glow off |
| Movie | Off | 8% amber | 12% blue | Glow off |
| Blacklight | Off | 15% violet | 75% purple | 65% fluorescent green, no spill |
| Sleep | Off | Off | 3% warm amber | Glow off |

**Overlapping groups.** A lamp can belong to *Lounge* and *Whole house*. Apply the latest deliberate command only to the properties it targets. Fade from the values visible now, even mid-transition. **Whole house → Sleep** can extinguish the reading lamp. **Lounge → Reading** can then relight just the lounge. A subsequent scheduled change takes back its assigned property. **Resume schedule** does that immediately. Do not repeatedly reapply a preset every frame.

**Renovations.** Moving a lamp preserves membership. Duplicating it leaves the new copy unassigned. Removing a member stops old presets from controlling it. Newly added members stay unchanged by older presets until included in an update. A missing fixture leaves a repairable reference in Furnish. Undo restores the binding. Never transfer settings to a same-named replacement. Remap group, member and switch IDs together when duplicating an island.

## Grounds and gardens

### Keep the tree, move the tree, lose the tree

Select generated trees, bushes, flowers and rocks like placed items. **Move** retains species, size and rotation. **Remove** records the original as removed. **Restore original** previews its former spot and warns if occupied. Give each generated instance a stable identity so deleted rocks never return on reload and moved birches never appear twice. Show the full trunk and footprint when a canopy obscures a small target.

### Paint ground or brush in a grove

**Imagine the walk home.** A path curves past a bare pond. Paint a little moss on the bank, sweep a band of birches along the bend and dab flowers near the front step. Undo the last dab. In Play, walk between the trunks, hear the breeze and see dappled light on the path. The brush disappears. In Furnish, move one birch to recover the view from the kitchen. Everything else stays put.

| Intent | Where to start | What the stroke leaves behind |
| --- | --- | --- |
| Change the ground | Build → Terrain → Paint | Grass, moss, sand, dirt, gravel or stone on tops, exposed sides or both. Keep the stepped silhouette. Sample a finish, soften an edge or restore the generated material without changing height. |
| Add a patch of life | Build → Terrain → Greenery | A grove, undergrowth or wildflower mix. Each tree can be selected later. Batch small flower clumps for rendering. Nothing grows larger with time. |
| Place a centerpiece | Furnish → Plants | One full-size tree, bush or plant with precise placement and style. A later brush stroke protects it. |
| Grow a plant | Use **Plant seed** on soil, a bed or a pot | A saved individual with a growth stage. Only this explicit gardening action starts growth. |

**Touch flow.** Pick a mix such as Birch grove, Pine edge or Wildflowers. Show a footprint, Size and **Erase**. Put density, species mix, uniform scale variation and rotation in **Adjust**. In Build, a quick swipe still orbits. Hold for about 400 ms to begin, then sweep. A stationary press stamps one patch. Offer **Tap to stamp** for anyone who finds a hold difficult. Show the boundary above the thumb with a few preview trees at their final sizes. Release to commit one stroke. A second finger cancels the draft before pan or pinch. Undo removes the whole stroke.

**Make the placement predictable.** Sample in world space at regular travel intervals with a stable stroke seed. Repeated samples over the same patch cannot pile up trees. Size changes the area. Density changes spacing. Show gaps around paths, water, buildings, doors, arrival pads, steep drops, planted beds and protected objects. A wider brush must still leave a clear walk home. If nothing fits, briefly identify the obstacle and offer a smaller mix. Erase targets brushed greenery by default. Removing generated scenery is a separate explicit choice.

**Keep what the player saw.** Store the accepted placements with stable IDs, transforms, species and style, or an equivalent versioned representation that reproduces them exactly. Never reroll on reload or after a graphics change. Batch repeated shapes and reduce distant detail on phones. Preserve trunk collision and selected objects. A later path edit previews conflicting trunks and offers relocation or removal with Undo.

### A snowy tree in July

In **Furnish → tree → Style**, start with **Follow island**. Choosing a supported season or snowy model pins that tree's appearance through weather changes. A snowy pine can stand on dry summer grass. A copper maple can keep its autumn leaves beside spring blossom. This affects the selected tree alone, including when it came from generation or a brush.

Offer foliage tint and, where separable, flowers or bark. Keep the chosen seasonal form and tint independent. Preserve snow highlights and trunk color when editing leaves. **Follow island** returns seasonal control without losing the custom tint. **Reset color** restores the source palette. A live preview shows exactly what changes on that instance. Never recolor every tree sharing a material.

Match seasonal siblings through [verified catalog metadata](catalog-analysis.md#seasonal-plant-families). Keep the same base anchor, footprint and placement ID when switching. Hide unsupported variants. If a saved variant goes missing, retain the selection for repair and use a safe fallback. An authored snowy model stays recognizable on Low even when weather-driven ground cover is off.

### Ponds, pools and fountains

- **Pond.** Use the [basin and waterline tools](#make-water-and-new-land). Keep the stepped shore visible. Place reeds and stones, preview shallow and deep areas, then adjust the waterline without moving nearby furniture. A waterfall can feed the pond.
- **Swimming pool.** Start with a rectangle in Build → Water. Drag the outline and preview excavation, depth, lining, rim and steps. Add ladders and underwater lights. Show where swimmers can climb out and prevent a trapped swimmer. Check rooms and foundations below before digging. A lined basin keeps a fixed waterline independent of nearby seas and ponds. Drain and refill without losing finishes.
- **Fountain.** Start with a self-contained basin in Furnish. Adjust jet height, spray, sound and optional accent lighting. A nearby switch can stop the flow. The basin remains in place. Spray never floods a room, waters a distant garden or raises the island water level. Later, let a standalone jet snap to an existing water surface.

**Recovery.** Highlight a blocked exit or a proposed cut into a basement before Apply. Cancel leaves the land and water untouched. Undo restores terrain, liner, fixtures and attached steps as one change. Recheck access after deleting a ladder or moving a nearby wall.

### Decorative effects

Place **Furnish → Effects** like [sound sources](#sound-sources-and-zones). Start with fireflies above the reeds, petals drifting from a tree, low mist in a hollow, bubbles in a pool and gentle sparkles around a doorway. Use a point, attached source or bounded area with a height range. A guide is visible only during editing. Find hidden sources again through **On this island → Effects**.

1. Choose the effect and tap to preview. Give the player Size and Amount first. Reveal color, drift, speed, height and an optional schedule only when useful. A **Dusk to dawn** preset can turn a garden into a firefly meadow.
2. Keep particles inside their intended space. Stop bubbles at the waterline and avoid petals falling through a ceiling. A moving parent takes its effect along. Deleting the parent offers to detach or remove the effect. Undo restores the link.
3. Save the source, bounds, attachment, seed and settings. Recreate particles locally. Decorative fireflies stay independent of wildlife behavior. Sparkles use cheap glow without a light per particle. Local mist leaves island weather and visibility rules untouched.
4. Share a device budget with rain, snow and existing ambient effects. Cull distant sources, cap overlapping density, avoid rapid flashes and honor reduced motion or a local effects toggle. Preserve the owner's placement and settings at every tier. Stopping an effect releases its resources.

### Draw a route

Start at the porch, tap bends and finish at the shore. Drag control points after placement. Switch between straight and smooth sections. Adjust width, edge softness, material and tint without redrawing. Snap endpoints to steps, gates and other paths. Preview slope trouble and allow a landing or reroute. A crossing merges surfaces without flicker. Removing one branch restores the other.

| Surface | Close-up detail | Editing detail |
| --- | --- | --- |
| Packed dirt | Grass thins toward the worn center. Rain darkens the track. | Feather edges and vary width along a curve. |
| Concrete sidewalk | Slab joints turn with the route. | Set slab spacing and orientation. |
| Brick or stone | Pavers keep their size through bends. | Choose pattern, grout and tint. Bright yellow brick is a swatch away. |
| Timber | Plank seams and quieter footfalls on wet boards | Flip board direction. |
| Asphalt | Slight sheen in the rain, worn edges | Choose none, dashed, solid or double center line and optional edge stripes. Stop lines cleanly at junctions. |

**Acceptance walk.** Join a curving yellow brick path to a striped road on a hill. Walk from the door to the far verge during rain. Check feet, step height, sound, markings, grass bleed and puddles. Narrow the path, erase a junction, undo twice and reopen.

### Grow something for the pleasure of it

- **Only deliberate planting starts growth.** Use **Plant seed** in soil, a prepared bed or a pot. Preview the mature footprint and bloom color. **Place grown**, generated plants, brushed greenery and ordinary catalog plants stay at their chosen size. Seasonal appearance is independent from growth. No plant dies through neglect, weather, season changes or time away.
- Try three stages for a first flower. Water a seed for an immediate sprout and a little darkening of the soil. After ten active minutes, the next watering opens the first bloom. Outdoor rain counts as watering once per eligible stage. A roof, including a cutaway roof, shelters a pot.
- Growth uses active play time so a permanently moonlit garden still works. An empty island pauses garden progress by default. With **Keep time running** on and the clock cycling, allow at most one unattended stage if watering requirements are met. An unwatered plant can wait indefinitely at its current stage. No wilting, feeding or penalties. Offer **Keep this stage** for deliberate compositions.
- Water one plant in Play or a bed with a held sweep. A moist plant gives a soft droplet response without consuming anything. Transplanting keeps its stage. Picking a flower provides a vase cutting and leaves the root to bloom again. A cut flower can simply stay beautiful.

**Acceptance garden.** Hold dusk, place matching pots on opposite sides of a roof edge and start a thunderstorm. Only the exposed one sprouts automatically. Water the other, move both inside and come back another day. Neither has suffered.

## Camera and movement

**The evening walk.** Come down the loft stairs, look through the rain on the window, sit on the open end of the sofa and dim the reading lamp. Pull out to see where the garden is, return to the same seat and look around at eye height. Neither a camera change nor an ordinary touch on the furniture should put the player into an editor.

### One place seen from different distances

Start in third person. Build on [the current camera](../src/lib/engine/viewpoint.js) and its transition to Map. Keep continuous pinch, wheel and +/− zoom. Close and Wide below describe distances on that range. Only Map and Back need a top-left toggle. Defer [first person to V2 or V3](#first-person-in-v2-or-v3).

| Transition | What should feel continuous | How to recover |
| --- | --- | --- |
| Close ↔ Wide | Keep the player's feet or current seat as the visual anchor. Ease distance, pitch and framing together. Give the end of a swipe a short, soft coast. | A new drag catches the view immediately. Stop inertia at obstacles. Stop at a comfortable near limit even in a corner. |
| Follow ↔ Map | Pull up from the player, preserve heading through the transition and leave a visible return point after a pan. Keep the avatar standing or seated. | Back returns to the prior perspective, heading and zoom. A map tap cannot use furniture or move the avatar. |
| Play ↔ Build or Furnish | Remember the Play view. Open on the work area with free orbit. Interpolate around a stable pivot so the player can follow the change in scale. | Cancel a draft before leaving or explicitly apply it. Restore Play at the avatar with collision checked again after edits. Never move the player to the editor camera. |

**Indoors.** Test a swept camera volume between the focus and the desired position. Shorten the boom before a wall and ease it back only once the path stays clear. If that would hide the action, cut away only the intervening wall, roof or upper floor. Retain the stair landing and enough room edges to read the layout. Delay restoration just enough to avoid popping at a doorway. Keep collision, reach, privacy and lighting independent of the visual cutaway.

### Moving and expressing yourself

- **Walk and run.** Steer with the left thumb while looking around with the right. Start with stick distance for pace and a clear threshold for running. A small release margin prevents flicker. Keep keyboard equivalents. Releasing control stops locomotion even during a camera change.
- **Jump up to three times.** Preserve [Jump → Flip → Boost](../src/lib/engine/motion.js) on one button. Each stage needs a fresh press. A held finger cannot spend the next jump. Reset on a safe landing. Check headroom and suppress jumping while seated, crawling or in a modal editor. Test a low ceiling, a stair edge and a missed landing.
- **Crouch and crawl.** Try one posture control with Stand, Crouch and Crawl. Change collision height, gaze, speed and animation together. Test the taller shape before standing. Under the stairs, keep the current pose and show “Move into more space to stand.” Always let the player back out.
- **Emotes and gestures.** Offer one temporary picker with recent expressions. Start with a wave, a nod and a stretch. Preview the chosen gesture on the avatar. Allow seated variations where supported. Movement or an action interrupts immediately. Idle shifts and glances stay quiet, never move the avatar, spend a resource or change the camera.

### Approach and use

**Confirmed for V1.** Remove automatic walking on object taps. Let the player walk up. A Play tap can focus an object or perform its obvious available verb. Ask for an explicit action before changing pose, traveling or leaving Play. A dresser offers **Change outfit** and waits for that choice. A decorative object stays quiet. No tap, hold or repeat opens item customization. Enter **Furnish → select → Style** to paint it. Operating a lamp changes its live state. Editing its materials, fixture or defaults requires Furnish.

**Why change the current approach?** One-tap walking can reduce stick work, especially one-handed or for players who find fine steering difficult. Today [distant taps](../src/lib/engine/interact.js) steer toward the object and may stall against a coffee table. The [seating code](../src/lib/engine/seating.ts) separately chooses a free cushion before testing the approach. Removing distant steering alone still leaves a reachable cushion beside a blocked one.

1. **Out of reach.** Keep the player still. A deliberate tap on a distant usable object can briefly hint “Move closer.” Never queue an action for when they arrive. Provide a generous, stable focus and a large action target above Jump when nearby.
2. **Beside the couch.** For each free seat, transform its approach, sitting and exit anchors with the sofa. Reject candidates with an obstruction, excessive distance, insufficient headroom or no safe exit. Test the avatar's width along the short alignment path. A ray to the seat alone cannot detect the table at knee height.
3. **Offer Sit.** Prefer the indicated cushion when reachable, then the closest reachable one. Indicate the proposed end before committing. If a specifically tapped cushion is blocked, offer the reachable alternative for confirmation. If none works, show a local hint such as “Try the other side” on an attempt. Never walk around the room or pass through the table.
4. **Commit once.** On Sit, recheck and reserve the spot. Allow at most a small step and turn into the pose. Stick input cancels pending alignment and releases the reservation. Recheck the exit on standing and place the avatar on a free adjacent floor if the original exit changed.

Keep one-handed use comfortable through generous focus, stable targets and a reachable action button. Track inadvertent movement, failed seat attempts and time to sit during testing.

### Teleporters and arrival

Place several teleporters through Furnish. A pad can connect the cottage, a cliff garden, a basement and another islet in the same saved world. Give each a stable placement ID, editable name, arrival facing and a preview of the clear space needed to step off. Show a simple label and floor or islet to distinguish two “Garden” pads.

| Intent | Player flow | Safety and state |
| --- | --- | --- |
| Travel | Approach a pad in Play → **Travel** → pick a named destination. Exclude the origin. With one pad, explain that a second is needed. Back leaves the player in place. | Check access and a clear landing before moving. Load the target floor and collision, then recheck. If it fails, stay at the origin. Arrival never triggers another trip. |
| Choose where people arrive | Furnish → select pad → **Set as arrival**. Preview facing and a clear exit. Show which pad it will replace. | Store one optional island-level reference. Changing it is one undoable action. Duplicating a pad creates a new ID without copying the designation. |
| Enter the island | Use the designated pad for the owner after exiting and reloading, for new visitors and for **Return to arrival**. | Without a designated pad, use the saved creation point. Resuming a suspended session keeps the current position. Reopening a world is a fresh arrival. |
| Move or delete | Moving a pad with its building keeps its ID. Warn before deleting the arrival pad and show the fallback. | On deletion clear the reference atomically. Undo restores it with the pad. A temporarily obstructed pad keeps its designation and offers a repair hint in Furnish. |

Validate floor support, standing clearance, water, safe egress and access rights for the arriving player. Never bypass a locked room. For an invalid arrival try nearby safe ground in the same permitted area, then the creation point and its nearest safe ground. If there is no legal landing, offer recovery from Home and let the owner repair the island in Build. Never strand a visitor in geometry. Validate again on publication and entry. Keep an existing published revision independent of edits to the draft.

## Everyday actions

V1 focuses on the first six rows. Prototype the [roleplay actions](#everyday-roleplay) separately before committing the full set to launch. The jukebox follows in 12 and custom [media surfaces](#media-surfaces) in 12a. The cleaning robot remains an idea for the [V2 scripting discussion](#scripting-discussion-for-v2).

The avatar glances at one reachable object. A soft rim and a verb above Jump identify it. Tapping the object and using the action button follow the same distance, line-of-sight and permission checks. Never reach through a wall. Keep **Stand up** available in place of Jump while seated. Moving the stick past 60% also gets up. Restore control immediately on exit.

| Object | First action | Little detail | Recovery |
| --- | --- | --- | --- |
| Sofa or bed | Sit near the tapped cushion or lie down with head toward the pillow | Shift from sitting to lying without standing. Scale seat anchors with the prop. | Reserve the chosen space. If a seat is moved or deleted, stand on a clear adjacent tile. |
| Door or window | Open or close | Handle turns before swing. Rain, sound, airflow and light follow the opening. | If occupied, stop gently and leave an exit. Fixed windows offer no Open action. |
| Dresser | Change outfit | Open the [personal wardrobe](wardrobe-design.md) on a private draft. Compare island and neutral light. | Cancel restores the previous appearance. Saved outfits follow the player to any dresser. |
| Lamp or switch | Toggle, dim or choose scene | The switch clicks as the light starts fading. | Show the schedule override and a way to resume. |
| Plant | Water | Wet soil, leaf movement and a short watering sound | Give feedback even if already watered. |
| Ball | Kick toward facing direction, hold for power | A light tap rolls along a rug, a stronger kick bounces off a wall. | **Return ball** restores its placement after it rolls out to sea or gets stuck. |
| Jukebox | Play, pause or choose track | Cover art and a small animated needle show what is playing. | Missing audio can be skipped. Local mute is always available. |

Start with curated anchors for common seats and beds. The current [name matching](../src/lib/engine/interactions.js) is a useful fallback. A model named “chair cushion” should not invite someone to sit in midair. Give creators a visual check for seat height, facing, approach and exit. If a tiny or tilted prop cannot fit an avatar, keep it placeable as decoration.

### Everyday roleplay

**The action is the reward.** Dance in the kitchen, play a tune and make breakfast at midnight. No hunger, hygiene, energy, timers to maintain, ingredient purchases or daily obligations. Use the same close-range action and cancellation rules as sitting. Let the player stop immediately. No activity advances the island clock.

| Activity | Start and feel | Finish or interrupt |
| --- | --- | --- |
| Dance | Pick Dance from the existing gesture picker. Loop in place, with or without music. | Movement ends the loop. Never automatically dance because a nearby track starts. |
| Play an instrument | Offer Play at a verified instrument such as the *Low-Poly Upright Piano*. Align hands with the keys and synchronize a short phrase. | Stop releases the playing position and fades the phrase. Keep it usable with sound muted. |
| Shower | Use a shower with a clear entry and exit. Let water, steam and sound follow the fixture. | Stop shuts off the water and restores control. A canceled action cannot leave running audio. |
| Cook | At a suitable stove, stir a pan and hear it sizzle. Start with one short animation and a local visual result. | Finish or Stop clears temporary effects. No recipe tree, resource cost or food inventory. |
| Eat or drink | Take a bite or sip at a prepared place setting. A cup can briefly meet the avatar's hand during the action. | Return the prop to its place. Never duplicate, consume or move the owner's decoration. |

**Scope.** General pickup, carrying and inventory are deferred until there is a reason to take objects somewhere. Keep temporary animation props bound to their action. Release them on Stop, movement, edit, disconnect and reload. Test with ordinary and resized furniture. Offer a verb only where body, hands, approach and exit fit. Start with one polished example per activity.

## Sound sources and zones

**A forest with a secret.** Wind rustles across a grove. A single chime hangs from the porch. As the player crosses the cabin threshold, low strings fade in. The chime is still audible through an open window. Close it and the bright notes soften while the strings stay clear. Walking upstairs ends the music even though the player is directly above the same rug.

### Placing sound

Use **Furnish → Sounds**. Audition one clip at a comfortable volume, then choose **Point** or **Area**. Start with included clips. [Personal uploads](#uploads-and-arrival) can use the same controls later. Store the clip reference and version, anchor, settings and any shape with the island. Keep decoding and playback local.

| Form | Setup | During Play |
| --- | --- | --- |
| Point | Place an invisible source or attach it to a tree, fountain, radio or moving prop. Preview a near ring for full volume and an outer ring for silence. | Pan with the listener's orientation and fade smoothly with distance. A bell belongs to the tower. Passing it changes direction and level. |
| Area | Drag a circle or rectangle, resize with handles and set its floor and ceiling. Offer a later outline tool for irregular woods. **Use room outline** can copy a recognized footprint into the draft. | Use the avatar's location to blend into ambience or start music. Moving the camera through a wall or over a forest never fires a cue. |
| Threshold | In an area, choose **On entry** instead of a continuous loop. Pick a clip and a replay delay. | A short creak or musical sting fires once on genuine entry. Stepping along the line cannot retrigger it every frame. |

**Authoring.** While the sound tool is active, show the chosen source, range or translucent footprint on the active floor. Hide guides in Play. **On this island → Sounds** can find an invisible point later. Offer clip, volume, loop or play once and fade first. Put random intervals, priority, direction and scheduling one step deeper. Keep a visible Stop control during audition. Preview never marks a one-shot cue as heard. A single Undo restores a changed area. An attached sound moves with its parent. A copied outline stays editable even if the walls change.

**Transitions.** Start with a short fade at each edge and a slightly wider exit boundary to prevent rapid restarts. Seamlessly loop a forest bed while inside. Crossfade between competing background music zones using explicit priority, then the smaller matching volume, then a stable ID. Resume the underlying track when the higher-priority one ends. Blend compatible ambience at capped levels. Give an intentionally started jukebox priority over automatic music. Teleporting stops the previous area's loops and resolves only the destination. Loading inside a zone starts its continuous ambience when audio is enabled. Do not replay missed entry stings.

**Respect the listener.** Keep independent Music, Ambience and Effects levels. Provide a local mute for user-supplied audio. Honor browser consent, mute, reduced effects and safe peak levels before starting any source. Never stack a burst of missed sounds after enabling playback. A missing clip leaves the space usable. On mobile, shortlist nearby sources by location and floor, reuse decoded clips and fade out quiet, distant voices before starting new ones. Stop playback and release unused buffers on island exit.

### Hearing the outdoors from inside

**Proposed listening rule.** Closed rooms soften outdoor sound and take the edge off its high frequencies. Each relevant open exterior door or window restores some clarity. A wide open patio door should matter more than a cracked bathroom window. Use the sound's path to the avatar. The number of open windows elsewhere on the island is irrelevant.

1. **Start with shelter.** [Current rain audio](../src/lib/engine/weather.js) uses a single sheltered gain of 0.22. Keep a simple sheltered fallback when topology is missing. An open porch can be dry while sounding outdoors. Keep roof cover and acoustic enclosure separate.
2. **Use nearby openings.** Reuse [room adjacency and opening state](../src/lib/engine/houses.js). For each exterior opening serving the listener's room, estimate the open area from size and open fraction. Give nearby openings more weight. For a point source, favor a path toward the source. For broad weather, consider all nearby exterior paths.
3. **Blend with a ceiling.** As a tuning example, assign each path a contribution from zero to one. Combine contributions as `1 − product(1 − contribution)`. Two openings each contributing 0.4 yield 0.64 openness. Blend volume and high-frequency filtering toward the outdoor mix with that value. Smooth over the door's motion. Additional openings help less as the room approaches outdoor clarity. Cap at the natural outdoor level.
4. **Through another room.** Begin with direct openings, then allow a weaker path through an adjoining room. Opening the bedroom door to a sealed hall cannot make it sound outdoors. Opening the hall's exterior door should help. A closed interior door dampens that path again. Keep paths short, avoid cycles and refresh on openings, wall edits and listener movement. Do not trace a ray per raindrop.
5. **Filter only what crosses a boundary.** Outside wind, birds, waves and chimes soften together. Rain on the roof can remain a distinct soft patter. Keep a nearby indoor radio, footsteps, area music and interface audio clear. A closed pane can pass light while blocking bright sound. Camera cutaways and editor orbit never count as openings.

**Listening check.** Hold the storm and listener still. Compare all shut, one cracked window, two open windows, patio door open and all shut again. Clarity should rise progressively and return smoothly. Repeat on the porch, upstairs and in a basement. A remote window and a camera-only move should make no difference.

## Jukebox

**At home.** Place the *Low-Poly Jukebox*. Add one song or a batch, reorder tracks by drag or move buttons, name playlists, audition a section and adjust volume and audible distance. Offer shuffle without immediate repeats, loop track, loop list and stop after this song. Save the playlist and preferred settings. Start personal audio only after an intentional play action.

**At a party.** A host can choose **Host only**, **Requests from playlist** or **Allow guest uploads**. Default to host only. Guest uploads require rights confirmation, validation and explicit host approval before others receive the track. Reject a failed track with a specific explanation. Never make a guest upload collectible automatically.

1. A visitor selects a song, sees its duration and submits it. Show **Pending**, **Up next** or **Playing**. Allow cancellation before playback. Start with one outstanding request per guest and skip exact duplicates already queued.
2. The host can listen privately, accept, decline, reorder, skip, close requests or clear the queue. Closing requests keeps approved tracks unless the host clears them.
3. The live session owns the current track, start time, pause position and queue. A late visitor who enables sound joins at the current position. A reconnect must never restart the song for everyone. If a track ends while loading, join the next one.
4. Fade volume with distance, soften it behind closed walls and let it spill through an open window. Offer a local **Mute this jukebox**, separate music and effects levels, and **Mute all visitor audio**. Keep a readable now-playing cue when muted.
5. If playback is blocked by the browser, offer **Join with music** when the visitor is ready. If rights are withdrawn or a file fails, skip gracefully. A host can end playback for everyone. A listener's mute never pauses the party.

**Listening test.** Two friends stand in the same room. A third joins halfway through the chorus. Aim for less than 250 ms difference after buffering on a stable connection. Open the window, walk into the garden, mute one device and skip a track. Everyone else stays together. Measure synchronization on real devices before promising it.

## Media surfaces

**One feature for every display.** Hang a square panel over the bar, put a moving aquarium inside a picture frame and loop the same clip on a tiny TV. Each placement can show a different crop. Replacing the TV program leaves the framed aquarium alone. The island stores references and presentation settings. The asset service stores each approved compressed version once.

### Where an image or video can go

| Surface | Target | Proposed empty state and behavior |
| --- | --- | --- |
| TV or monitor | Display glass only, excluding bezel, buttons and stand | New TVs and monitors start powered off, black and silent. In Furnish choose **Solid → Green** or add media. Power on to show it. Power off restores black with no light spill or playback and keeps the assignment. |
| Poster, painting or framed canvas | Printable face inside the frame | Keep the existing artwork until replaced. Use ordinary room lighting by default. Restore original artwork in one step. |
| Projector screen | Front sheet within its border | Start with a plain screen. Accept direct media without requiring a separate projector or line-of-sight simulation. |
| Standalone **Media panel** | Front of a thin, one-sided square | Default to solid green. Blank black, images and clips are available. Place on a wall, freestand, lift or rotate anywhere permitted by Furnish. Offer square, portrait and landscape formats, then uniform resizing. Keep the back neutral. |

Only dedicated media panels start green. A TV can display the same green when switched on. An empty TV stays black until content or a solid color is chosen. Solid colors require no media file and have no automatic transparency. Never key out green pixels in uploaded art. The owner's empty-state choice is independent from power, playback and the appearance of blocked content. Preserve the original appearance of existing islands on migration.

**Verify the face.** The [fixture definitions](../src/lib/engine/lighting/fixtures.js) already identify candidate TV screen slots. Light emission alone cannot prove a texture will fit. Use the [catalog analysis](catalog-analysis.md#display-face-verification) to verify a front-facing region, orientation and usable texture coordinates or an approved flat projection. Never replace an entire shared material just because it is named Screen. On an incompatible model, suggest placing a panel against the face. Snap slightly forward to avoid flicker. Moving an attached display moves the panel with it.

### From a phone to the wall

1. **Furnish → select → Media.** Show this action only for a verified display. On multiple eligible faces let the player pick by name or tap the highlighted surface. Replace the current dock with **Image**, **Video** and **Solid**. Put Original, Green and Blank black with the empty-state choices where supported.
2. **Preview the actual result.** Choose from personal uploads or add a file. Show the selected image or compressed clip on the object. **Fit** keeps every pixel with borders. **Fill** crops around a draggable focal point. Offer quarter-turn rotation and Reset. Keep proportions. Enable crop dragging only inside the explicit framing tool and retain camera gestures elsewhere.
3. **Keep video simple.** Start with one looping clip. **Add clip** expands the ordered queue to five at most. Show five small numbered thumbnails at most, with accessible names, durations, reorder buttons and drag handles. Let each clip retain its own framing. Offer **Repeat one** for the selected clip or **Loop queue** for the entire list. Removing the final item returns to the chosen empty state.
4. **Apply once.** Preview edits are private. Save a complete ready draft as one undoable change. While processing, the previous display stays intact. Cancel, failure, losing connection or changing selection cannot swap in a late result. Never start playback for visitors during a preview.
5. **In Play**, a nearby screen may offer Power, Play or Pause, with Next on a queue. Hide unavailable actions. Static artwork and passive loops can be decorative. No Play tap opens the uploader, queue editor or cropper. Default video sound off. Allow the owner to enable positional audio on a chosen display. Each listener retains local mute and volume control.

### Prepare video on the player's device

**Choose a video, see the compressed result, then upload.** A 1080p or 4K clip is a valid source when the device can decode it safely. Width, frame rate, bitrate and final bytes are conversion targets. Do not ask people to pre-encode to them. The initial proposal allows a three-minute selection from a longer recording. Keep one to five clips per display. Tune the targets below on real phones.

1. **Check locally.** Inspect the selected file's container, codec, duration, rotation and dimensions. Probe actual decode and encode support for the intended output. Reject unreadable or unsupported input with a specific remedy. Bound source processing for device safety. A large resolution alone is no reason to refuse a playable file.
2. **Choose the segment.** If the clip exceeds 180 seconds, show a trim range with the selected duration and an explicit start frame. Let the player move the range or cancel. Do not silently cut off the end or send the full recording to a server.
3. **Convert locally.** Use a worker where supported. Read bounded chunks, select frames by timestamp, normalize orientation, resize with the original aspect ratio and drop surplus frames. Close decoded frames promptly. Encode video and optional audio with synchronized timestamps and package them into the delivery container. WebCodecs needs separate container reading and writing support. Test the whole pipeline before offering it. Process one clip at a time on mobile.
4. **Check the result.** Decode a preview from the final file. Measure actual duration, dimensions, frame rate and complete byte count. If too large, automatically retry once at a lower bitrate or smaller size. Offer a shorter segment or silent version if needed. Never silently discard sound or substitute the source. Show the actual compressed result, duration and size for approval.
5. **Upload only the approved result.** The original remains on the device. Send the compact file to asset storage separately from the island save. Verify format, dimensions, timestamps, size, duration and permissions again on the service before making the asset usable. A client can bypass local checks. Avoid routine server transcoding. Validation, storage and delivery still have costs.
6. **Protect the draft.** Show Preparing, Checking and Uploading with Cancel. Cancel stops workers, releases object URLs and buffers, and cleans up incomplete uploads. A failed upload can reuse the prepared file while still available. If the OS discards it, ask to reselect the source. Keep the old display and queue until the replacement succeeds.

| Situation | Suggested player message | Action |
| --- | --- | --- |
| Selection too long | “Choose up to 3 minutes from this video.” | Trim |
| Unsupported input | “This browser couldn't read the video. Try another file or a different browser.” | Choose another |
| Encoder unavailable | “This device can play the clip but can't prepare it for the island.” | Try another device or use a still |
| Still too large after retry | “This clip is still over 3 MB. A shorter section or removing sound may help.” | Trim or try without sound |
| Interrupted preparation | “Preparation stopped. Your current screen is unchanged.” | Retry |
| Lost connection | “Your clip is ready. Upload paused while you're offline.” | Retry upload |

Use the measured cause when known. Never guess at a codec or memory problem. Keep the message next to the affected clip. No error should require rebuilding the rest of a queue.

**Feasibility check.** In a local headless Chromium test, a two-second 1920 × 1080 H.264 source at 30 fps was decoded and sampled into 24 H.264 frames at 320 × 180 using canvas and WebCodecs. This confirms one browser path for resizing and encoding. Audio, complete MP4 packaging, peak memory, full-length throughput and mobile compatibility still require testing.

### Tiny files and bounded playback

**Proposed output targets.** Apply these to the prepared file. The player picks their source at its existing quality. The browser performs [local conversion](#prepare-video-on-the-players-device).

| Resource | Starting budget | What to enforce |
| --- | --- | --- |
| Image | Up to 1,024 px on the long edge and 256 KB encoded | Normalize rotation and color, strip metadata, downsize without upscaling and re-encode as a static image. Route animated input through the clip limits. |
| Video | 320 px on the long edge, up to 12 fps, H.264 in MP4, about 96 kb/s video | Preserve aspect ratio, bound decoded dimensions and sample timestamps. Put playback metadata first. Prefer frequent seek points for fast joining. |
| Optional audio | Mono AAC around 24 kb/s | Omit the track on silent exports. Respect listening consent and mute. No surprise audio from a wall of TVs. |
| Delivery | Maximum 3,000,000 bytes per encoded clip including sound and container | Probe actual output size and duration. Retry at a lower bitrate or smaller dimensions if needed. If still over, offer trimming. No oversized fallback to the original. |

**Size check.** At 120 kb/s combined, 180 seconds uses roughly 2.70 MB before container overhead. A local FFmpeg test using a synthetic 320 × 180 moving pattern at 12 fps and a mono tone yielded 2,780,834 bytes for 180 seconds. That checks the arithmetic for one sample. Motion-heavy footage, readability and battery cost need separate tests. Five distinct clips at the proposed cap total at most 15 MB of encoded clips, excluding thumbnails. This is a per-display ceiling. A whole island still needs quotas and download limits.

- **Prepare privately.** Validate compressed files in isolation through the [upload pipeline](#a-private-workshop). Reject remote streams and untrusted embeds. Persist only the verified compact derivative, approved thumbnail and metadata. Count unique versions against storage quotas and check rights per reference. Never fall back to uploading an original when local conversion fails.
- **Save by reference.** Keep a placement ID, stable face key, display mode, empty appearance, ordered asset IDs and versions, per-entry crop and rotation, loop choice, starting state and sound preference. Keep decoded frames, original files, upload paths, per-listener settings and live timestamps out of the island save. Reuse approved files across placements. Retain versions needed by undo and published snapshots subject to removal rights.
- **Arrive quickly.** No clip blocks entry. Start with a permitted thumbnail or a neutral blank. Fetch only a needed, visible clip after access and data preferences allow it. Buffer the next item near the end only if budget permits. Skip prefetch on metered connections. A distant monitor should cost a small still. Never request original media on a viewer's device.
- **Limit decoders.** Start with one active video on Low. Measure before increasing concurrency. Favor the screen the player is using, then visible area and distance. Keep a slight preference for the current screen to prevent rapid swaps. Share decoding for matching assets at the same playback time. Freeze less important displays on a still. Release unused textures, decoders and audio on deletion, backgrounding or travel. Do not allocate one light or decoder per visible panel.
- **Keep time.** The queue wraps from last to first. Next restarts the next clip and wraps in order. Pausing retains the current frame. Power off silences the display. In live visits, share queue revision, index, playback state, offset and session start time. A late viewer joins the current moment. Resuming a hidden display seeks forward without replaying missed audio. A viewer choosing stills or muting never pauses other players.
- **Fail quietly.** A blocked, removed or unapproved item gets a neutral fallback without revealing a private thumbnail. Skip unavailable clips at most once around the queue, then stop. Show repair details only in Furnish. Honor local still-image mode, reduced flashing and mute. In still-image mode suppress dynamic light spill as well. Display permission never grants collection or redistribution.

**First playable test.** Use the *Low-Poly 43-Inch TV*, *Low-Poly 24-Inch Monitor*, *Low-Poly Framed Painting on Easel*, *Low-Poly Projector Screen*, a poster and a standalone panel. Check the face of each before promising support. Place two copies, test portrait art, verify the frame and back, crop one, undo and reload. Import a portrait phone recording, a 1080p file and a supported 4K clip. Accept exactly 180 seconds, offer trim at 181, reject a sixth entry and test the automatic size retry. Inspect network traffic for source bytes before approval and after an unsupported encode. There should be none. Test queue wrap, all clips missing, late join, stills only and a slow connection. Measure island-save bytes, arrival traffic, peak active decoders, frame time and memory after leaving.

## Uploads and arrival

### A private workshop

**Model flow.** Import a self-contained GLB → check it → inspect beside the avatar → adjust scale, up axis, pivot and floor contact → choose collision and optional material, seat or light anchors → name and tag → **Save privately**. Generate a thumbnail. Preview performance cost on phone. A failure explains the fix, such as “This model links to a texture outside the GLB. Embed it and try again.”

**Sound flow.** Import a song or sample → validate and decode → preview waveform, volume, duration, trim and loop points → confirm rights → **Save privately**. Use safe playback levels and provide a warning before previewing unusually loud material. Distinguish short sound effects from full tracks so a doorbell never starts a six-minute song by accident.

**Images and clips.** Use the [media workflow](#from-a-phone-to-the-wall) and [compressed delivery limits](#tiny-files-and-bounded-playback). Check the thumbnail and each clip in a queue separately at publication. A private clip can be excluded from the visitor version without deleting it from the draft.

**Validation before sharing.** Check the actual file type, supported features, compressed and decoded sizes, geometry, texture dimensions, material count, animation cost and audio duration. Reject external references and active content. Validate on the service as well as the client. Process media in isolation and serve approved derivatives. Set per-file, account and whole-island limits using measurements on the target phone. Show size and budget before an upload begins.

| Scope | Who can use it | What changes |
| --- | --- | --- |
| Private | Owner | Can place or audition it at home. Publishing flags any private dependency. |
| Visit playback or display | Authorized visitors to that published version | Their browser can fetch the required media to render or play it. No right to collect or republish follows. |
| Bazaar | Visitors permitted by the listing | A separate explicit grant allows in-game reuse with creator credit. |

A browser must receive data to render a model, display an image or play audio or video. Explain this before publication. A hidden download button cannot guarantee that media stays on someone else's device only temporarily. Offer to replace or exclude private items from the published copy without touching the draft.

### The trip over

1. Check access, capacity and block lists before requesting private assets. Show the destination cover, host, approximate uncached megabytes, audio choice and **Cancel**. Warn before large transfers on metered connections.
2. Fetch a versioned list of required assets. Reuse verified cached content by hash. Load terrain, collision, safe arrival area and nearby models first. Show real progress such as “Dock ready · 8 of 12 nearby objects”. Never trap someone behind a stalled progress bar.
3. Let the visitor walk as soon as the arrival area is safe. Stream distant decoration and only buffer approved audio or video when needed. Offer reduced detail or **Visit muted**. Keep Return Home available while loading.
4. A missing prop gets a neutral placeholder with its footprint. A missing stair or doorway needs a safe alternate spawn or a retry before entry. Missing music stays silent. Returning home cancels outstanding transfers and stops island audio.
5. On repeat visits download only changed versions. Let the player clear the visitor cache. Recheck access and removals even when a file is cached. Keep personal saves separate from disposable downloads.

**Arrival test.** Visit a customized island on a slow connection with one bad model and a blocked audio request. Cancel, retry muted, then return with a warm cache. Verify the arrival route, bytes downloaded, time to first movement and absence of surprise audio.

## Visiting

**Two forms of visit.** A published snapshot lets someone explore while the owner is away. Live visits add shared presence. Label the difference before travel so a guest knows whether anyone can answer a knock.

**Publish.** Start private. Generate a thumbnail and verify the [arrival point](#teleporters-and-arrival) as a visitor. Choose a public-facing island name, a short description, tags and visibility of Private, Friends or Public. Preview as visitor, including locked doors, muted audio and unavailable assets. Check model permissions and flag a blocked spawn. Publishing pins a revision. Future edits stay in the owner's draft until republished. Revert to a prior publication without losing the draft.

**Find somewhere to go**

- **Friends** shows requests, accepted friends and destinations they have chosen to share. **Join** respects both the island access policy and the friend's presence preference. Invisible players do not leak their location through this menu.
- **Surprise me** samples eligible public islands. Avoid immediate repeats, full sessions, blocked accounts and recent skips. If no island qualifies, return to Discover with a clear explanation.
- **Popular** uses distinct visits and saves over a recent period, filters repeat traffic and rotates fresh picks into view. Include **New**, **Quiet**, **Live now**, theme filters, favorites and recently visited. Let players hide a destination.
- **Back home** returns to the previous safe location on the player's own island. Preserve any unsynced edits before travel. A revoked link, failed load or full island offers a safe return.

### Who can change what

| Action | Owner | Snapshot visitor | Live guest |
| --- | --- | --- | --- |
| Build, change the sky or publish | Yes | No | No |
| Sit, explore, use permitted switches | Yes | Private temporary state | Shared where enabled |
| Open a restricted door | Yes | Only if explicitly permitted | Permission or active one-time grant |
| Water a garden | Persistent | Local visual response | Temporary by default, permanent only if the owner opts in |
| Operate a display | Edit media in Furnish and operate in Play | Local playback of permitted assets | Playback controls only if allowed. Mute and stills always local |
| Request music | Controls queue | Local playback if permitted | Host policy |
| Collect a listing | Manage own listings | If signed in and eligible | Same |
| Moderate the session | Remove, block or close | Leave, mute, block or report | Leave, mute, block or report |

**A locked door is a gameplay boundary.** A visitor might still see a room through glass or receive geometry to draw it. For truly private spaces, exclude them from the published snapshot and its asset list. Check access to the restricted area even if a door is open, someone tries another entrance or the avatar reconnects inside it. Always allow leaving.

## Live visits and messages

**A knock from the porch.** A visitor sees **Knock** on a locked door. The host hears a soft chime and sees “@fern is at the greenhouse” with **Let in once**, **Decline** and **Quiet**. The visitor sees a waiting state. Ignore repeat knocks while pending. Expire after 30 seconds and wait another minute before a repeat. If the owner is away, say so immediately and offer a way back. No backlog of knocks on return.

**Let in once** opens the door and grants that visitor one crossing for the next 30 seconds. Consume the grant on entry, clear it on block, disconnect or expiry, and close when the doorway is clear. A second player cannot slip through. **Always allow** is a separate owner action on an account, never inferred from a display name. Give the owner a view to revoke standing access.

**Shared state.** Start with a small measured room capacity. The service validates permissions, assigns seats and owns shared doors, lights, music, screen playback, kicks and weather. A late join gets the current state. Smooth remote movement between updates. Reserve a seat for one user when two tap together. Release it on timeout. If the host leaves, warn guests and offer a published solo visit or Home. Never copy guest changes into the draft by accident.

### Sharing furniture

**Two people, independent choices.** In a live visit, let each player approach and choose a free spot on the same piece of furniture. No invitation, synchronized pose or social progression is needed for simple co-use. Nobody can seat another player, change their action or make them stand. Each can leave at any time.

| Object | Shared behavior | Important edge |
| --- | --- | --- |
| Couch | Sit on separate cushions. Highlight the reachable free spot for the second player. | Lying across cushions requires all affected spaces. Never displace someone already there. |
| Porch swing | Sit side by side. Both riders follow the same gentle swing motion. | Reserve seats relative to the moving bench. Ease toward a safe boarding position when someone joins or leaves. Keep the remaining rider seated. |
| Double bed | Each person can independently sit on their side or lie down to sleep. | A single bed stays single. Sleep is roleplay only. No time skip, forced wake-up or change to the other occupant. |

**How it works.** The current [interaction definitions](../src/lib/engine/interactions.js) estimate sofa seats from names and usually give a bed one spot. For shared pieces, verify local anchors, occupied space and approach and exit clearance for each action. Test the *Low-Poly A-Frame Porch Swing* and a double bed before marking either shareable. Resizing a piece may reduce available spots. Keep the basic actions even while additional pose variants remain deferred.

**One claim per spot.** The session service checks the object ID, slot, access, occupancy, player proximity and clear path together. Reserve all needed space before starting an action. If two people choose the same spot, offer the other player a free alternative and wait for confirmation. A failed switch from Sit to Lie down keeps the original seat. Release on exit, disconnect timeout or object removal. Late joiners see the occupied spots. Never write occupants into an island save. Recheck safe exits after edits and restore each avatar independently.


**Conversation**

- **Island chat** reaches the people here now. Label the audience in the composer. New arrivals get a welcome line without earlier chat history.
- **Private messages** go to accepted friends across islands. Label the recipient above the text field. Switching channels preserves separate drafts. A direct message never falls back into island chat after a disconnect. Show pending, failed and retry states. Let players hide message previews.
- **Personal controls** include quiet mode, mute, block, report and leave. Allow reporting a message, island, model or sound with relevant context. Apply moderation, rate limits, privacy defaults and age-appropriate messaging rules before opening communication to the public. Explain retention and reporting to players.
- **Host controls** include close arrivals, remove visitor, block re-entry and pause guest audio. A block also suppresses invitations, knocks, requests, direct messages and discovery between the accounts. Recheck access on reconnect.

**Two-account rehearsal.** Publish revision A. Build a secret room in draft B. Invite a friend, approve a knock, play a song and exchange messages. Disconnect during a door swing. Rejoin, then block the visitor. Verify the private room never shipped, no old approval works and no message appears in the wrong channel.

## Bazaar

For clothing, hair and accessories, use the [wearable try-on and collection flow](wardrobe-design.md#collecting-on-another-island). Public listing is a separate choice from wearing a piece. The [Blender creator workflow](wearable-creation.md) is a V2 candidate.

**Open a little shop.** Place a stall anywhere on the island. Offer the same listings from the destination menu for visitors who cannot reach it. Begin with free in-game collection. A creator picks eligible models or sounds individually, adds a cover, title, tags, credits and reuse terms, previews the stall as a visitor and submits listings for review. The entire personal library stays private by default.

**Collect something.** Inspect a lamp in daylight and darkness, orbit it beside an avatar, preview a sound at a safe volume or favorite either for later. Show creator, version, cost in download size, available actions and permissions before **Collect**. Show **In collection** on repeat. Back home, the lamp appears in Furnish → Collected and the audio in the jukebox or sound picker. Creator credit travels with each placement.

**Version and removal rules to approve before launch**

| Event | Proposed result |
| --- | --- |
| Creator publishes v2 | Existing islands keep v1. Compare dimensions, anchors and changed materials before upgrading. Keep undo available. |
| Creator unlists an item | Stop new collection. Preserve existing grants if the published terms allow it. |
| Rights or safety removal | Stop serving the affected version, including on repeat visits. Keep a replaceable footprint or silent cue, transform and attachment links. |
| Collector republishes an island | Check that display or playback is allowed. Credit the creator. Collection alone grants no right to relist the original file as one's own. |

**Acceptance trip.** Collect a creator's wall lamp and door chime. Mount the lamp at home and attach the sound to a knock. Upgrade the lamp, undo, then simulate a removed sound. The door still works and the host can replace the chime in the door settings.

## Wildlife and pets

**Confirmed direction.** Include wildlife and pets. Species, controls and release timing remain open.

**A quiet afternoon.** Ducks paddle past the garden. Your dog lifts an ear at a splash, then settles back into the shade.

### Wildlife

Open **World Studio → Island life → Wildlife**. Choose Off, Quiet, Balanced or Abundant. Expand a habitat to enable particular species, adjust their frequency and hear a brief sound preview. Show what would attract an absent species, such as “Needs a pond with a shallow bank.” Keep nature sounds on a separate volume control. Turning wildlife off leaves pets alone.

| Place | A moment to look for | What the player can change |
| --- | --- | --- |
| Flower garden | Butterflies land on open blooms. Fireflies gather near the hedge at dusk. | Plant a flower bed or move the hedge and watch where they gather. |
| Woodland | A squirrel scrambles up a trunk. A deer steps out into a clearing, then backs away if approached. | Keep a patch of trees with open ground beside it. |
| Rooftops and docks | Small birds perch on a fence. Gulls turn into the wind at the pier. | Add a feeder or mark a seating area as free of birds. |
| Pond and stream | Ducks paddle toward reeds. Frogs call after rain and crickets take over at night. | Shape a shallow shelf or add reeds along a bank. |
| Open water | Fish glide past an underwater bedroom. A whale occasionally surfaces beyond the headland. | Add a reef near the window. Keep large marine visitors in deep open water. |

**Make sightings feel earned.** Use cover, light, weather, season and nearby activity to choose believable locations. A feeder increases the chance of a visit. It never spawns a bird in front of the player. Let an animal leave the frame naturally when density drops. If a pond is drained, relocate its occupants to suitable water before resuming play. Fish must respect glass and sealed rooms.

### Pets

**Meet a companion.** Choose a pet, preview its movement beside the avatar, give it a name and pick a home spot. Try a dog and a cat first. Let players choose coat, markings, collar and a temperament. An energetic dog might bring a ball back unprompted. A shy cat might wait for the player to sit before curling up beside them.

- **Spend time together.** Offer Pet, Play, Follow, Wait here, Find me and Go home where applicable. Let the player toss a toy, scratch behind an ear or invite a pet onto a spare cushion. Animate the approach, contact and settling down. Let both characters leave the interaction at any time.
- **Make the house theirs.** Mark favorite beds, rugs or perches and set furniture or rooms off limits. A pet finds the next allowed spot if its bed moves. A sleeping cat can occupy one sofa cushion while the player sits on another.
- **Travel safely.** Follow across a bridge or board a compatible boat. Wait on a safe bank when the owner dives. Never follow through a locked door or into a sealed underwater home without a dry route. If a crossing disappears, offer **Return pet home** with a safe fallback if home was removed.
- **Keep the bond.** Save identity, appearance, temperament, home and favorite spots. Offer treats and grooming for enjoyment. No hunger penalties, illness, abandonment messages or lost affection while away. Let players house a companion elsewhere without losing it.

### When the island changes

- **Time.** Pets keep playing on a held evening. Honor the [away setting](#clock-and-calendar) for the island clock and weather.
- **Building.** Reserve real seats, beds and doorways. Release reservations when their target moves. After a terrain or house edit, recheck affected paths, including stairs, underground levels and permissions. If an animal is standing where a wall will go, move it to safe nearby ground when the edit commits.
- **Owner control.** Let owners decide whether guests may pet a companion.
- **Performance.** Reuse nearby habitat information for wildlife. Keep individual records for named pets. Animate visible characters in detail and update distant activity less often. During live visits, synchronize shared actions such as fetching a ball or occupying a seat. Tiny background insects can remain local.

## Expansion

Extend the [outdoor spaces](#floors-lofts-and-outdoor-spaces) with garden fences and landscaped paths. Test the connections again after [moving the whole house](#creative-freedom-and-moving-a-building).

**Two ideas to try after the core feels good**

- **Bottle this evening.** Save a sky, light scene and optional playlist together. Revisit that exact evening without rolling back construction or garden progress.
- **Pack up this corner.** Save a rug, chair, table, book and working lamp as a group. Preview it in a different house. Show any missing asset rights before sharing.

## Performance and feel

Start with [the repeatable baseline](visual-baseline/README.md) and [fixture guide](phase-one.md). Measure on Pixel 10 Chrome and the in-app browser at Medium and Low, plus a hardware desktop at High. Compare WebGPU and WebGL2 where supported. Record the actual backend, tier, viewport and cache state. Software rendering can catch regressions. It cannot sign off device performance.

| Test | Proposed release target | What to record if it misses |
| --- | --- | --- |
| Walk the room, street and shoreline | Existing goals of 30 fps Medium and 60 fps High. Aim for 95% of frames within 33.3 ms and 16.7 ms respectively. | Worst views, frame-time distribution, active lights and shadows |
| Drag a furnished wall or move a couch for 10 seconds | Preview moves with the pointer. No pause above 100 ms in warmed-up editing. | Separate input, room analysis, mesh rebuild, collision, light updates, save and shading work |
| Carve a tunnel under a planted hill and undo it ten times | Keep the same walking targets above and below ground. No stale rock faces or rising memory after settling. | Changed patches, rebuilt geometry, collision time, water updates and save size |
| Place, rotate and undo 20 lamps | Immediate visual feedback. No obsolete shadow remains after settling. | Frames to first feedback, pending work, discarded jobs and memory after repeating |
| Search the full library | First relevant cached results within 100 ms of typing, with typing always responsive | Catalog query time, thumbnail requests and dropped input |
| Repeat the same pond-to-café walk with wildlife and a pet enabled in turn | Preserve the walking targets while a storm starts and a route changes. | Visible animals, active routes, time spent finding paths and missed frame targets |
| Visit and return home five times | No stale audio, cross-island objects or steadily increasing retained memory | Cold and warm bytes, time to safe movement, cache hits and resources still held |
| Recover after graphics loss or failed storage | Manual retry at a safer tier or recoverable backup, with no silent data loss | Last good revision, local dirty state and exact failed stage |

**First performance ticket.** Save a furnished two-floor house and record a reproducible test camera pose. In the same view, drag an exterior wall, recolor a face, move a lamp, undo and walk upstairs. Compare with an empty plot. Separate the time spent while dragging from work triggered on release. Investigate the most expensive measured step first. Try a cheap placement preview, rebuilding only affected rooms and postponing shading until release. Repeat from both cold and warm caches. Reject any speedup that leaves stale collision, shadows or a broken Undo.

**Interaction details that apply everywhere**

- Follow [DESIGN.md](../DESIGN.md). Keep Play at least 90% clear and editing at least 60% clear. Use the existing Zest surfaces. Undo, Redo, floor and wall view stay at top center. Deeper tools replace the current dock view.
- Live change under the pointer, one undo step on release. An interrupted drag returns to the last committed state. Escape or Back dismisses the deepest preview first. A second finger starting a camera gesture must never lay a wall.
- Offer every shortcut through touch and keyboard controls. Check portrait at 390 × 844 with the keyboard open, accessible item names, visible focus, clear targeting and non-color warnings. Retire hints once learned.
- Let sound confirm small actions. A muted player still gets a visible outcome. Allow reduced motion, no lightning flashes, restrained camera movement and safe local audio levels. A party scene must respect reduced flashing.
- Use a brief, cancellable camera glide between Build and Play. Keep framing on the object being edited. Restore the prior view without committing a preview.

## Playtests

Use these as release checklists. Record device, build, result and a screenshot or short capture for each failure. A test passes only when a player can finish it without the developer explaining a hidden control.

- [ ] **Find that cove again · 04, 05.** Roll a medium archipelago with no sand. Pan and zoom, pick a grassy bank, change the trees and sky, reroll and go back. Recreate the recipe on another device. Check the cove, lake, arrival view and every crossing. Repeat on Small and Large with limited building space. Run the single-island case first while crossings are in development.
- [ ] **First night · 01–08.** A new guest chooses a shore, builds a raised two-storey house, paints one room, hangs a lamp, holds rainy dusk and sits by the window. Ask them to show the one detail they would miss if it vanished. Reopen on a second device after claiming the island.
- [ ] **Camera or wall · 06a.** With Walls active, swipe to orbit. Start a pinch at 350 ms, then during a second attempt after the ghost appears. Lift one finger first. Verify no edits. Draw a real wall, undo once and repeat via Two taps.
- [ ] **Blacklight lounge · 08g.** Select the whole room, exclude a lamp, include the sofa glow and switch from Reading to Blacklight mid-fade. Check the rug with spill off, then on. Apply Whole house → Sleep. Move a wall, delete and undo a fixture, reload and confirm the membership and untouched fabric.
- [ ] **Storm at the window · 05a.** Preview sunset and an aurora at noon. Cancel without advancing the clock. Compare the same storm on Low, Medium and High with the pane closed, open and behind a cutaway. Disable flashes and check sky, glass, walls and reflections. Run steady snow long enough to reach the cover limit. Check stairs and dry interiors.
- [ ] **Forest to cabin · 08h.** Run the [listening check](#hearing-the-outdoors-from-inside). Stand on an area edge, open Map, walk upstairs and teleport away. Verify one music transition per crossing, no stacked loops and silence after leaving. Repeat with audio blocked until entry, then muted.
- [ ] **Two dressers · 10e, 15a.** Run the [wardrobe trials](wardrobe-design.md#playtests). In the two-row dock, recolor trim, adjust one proportion and inspect mid-poly hair. Change a dress to a tee. Confirm the customized base remains and no skirt or shorts return. Save, load at another dresser and repeat with a collected item when visits ship.
- [ ] **Breakfast without chores · 10d.** Dance, play the piano, shower, cook, eat and take a sip. Interrupt each action. Check for stuck sound, stray cups, missing furnishings, movement locks, inventory and stat changes.
- [ ] **One sweep beside the pond · 09a.** Change grass to moss. Brush across the path, pond and a planted bed. Verify exclusions, pinch cancellation, one Undo and the tap alternative. Move one tree, pin a snowy pine in summer and tint a maple. Change season and reload on Low. Water the planted bed. Only the planted seeds advance.
- [ ] **Water garden · 09b–09c.** Build a pool above a basement and check dry walls. Drain, refill, climb out and toggle a fountain. Move a tree with falling petals. Check a scheduled firefly area at dusk with reduced motion, on Low and after undo and reload.
- [ ] **Gallery night · 12a.** Run the [display test](#tiny-files-and-bounded-playback) on a phone. Check a new black TV and green panel. Show green on the TV, power it off and back on, reuse one clip on two displays, frame a portrait, loop five clips and visit on a slow connection. Verify no video request blocks arrival.
- [ ] **Room for two · 14a.** Try the same cushion simultaneously, then sit together. Share a swing and a bed. Let one player stand or disconnect. Check the other stays seated, that a new visitor sees the correct free slot and that the clock stays unchanged by sleep.
- [ ] **Approach the sofa · 10a–10b.** Block one cushion with a table. Tap from across the room, walk to the open end, sit, dim a lamp and look at a dresser. Confirm there is no involuntary approach or editor. Repeat in Close and Wide, behind a wall and with both seats blocked. Stand safely, change floors, crawl under the stairs, try to stand and back out. Check reduced motion and Map return.
- [ ] **Two pads · 10c.** Name both, designate the garden and move it. Exit and reopen. Travel, obstruct the destination mid-load and try again. Duplicate, delete and undo the arrival pad. Check a locked visitor entrance, a flooded fallback and a safe return without a travel loop.
- [ ] **One wall, two stories · 06–08.** Put wallpaper and a reading light on one side, cedar siding and a porch lamp on the other. Move the wall, change the roof, raise the house, undo twice and walk upstairs. Compare the same camera view at noon, sunset and night.
- [ ] **A dresser in one hand · 07a–07b.** At 390 × 844, find and place two Shaker dressers. Using only touch, give one pink drawers, gold handles and a purple glowing frame. Cancel, repeat, undo and redo. Rotate around all three axes, resize to 125% and check proportions. Reopen the island and compare the untouched piece. Repeat with a grouped-front dresser and a single-material prop. Verify that the labels match the regions actually modified.
- [ ] **The pond house · 06, 07, 17.** Close a three-sided bay, lower the seating area, add a half wall, loft, glass roof and balcony. Move the furnished house across the pond. Check the original site, walk both floors, undo and reload. Verify the landscape stayed put and no building or objects were duplicated.
- [ ] **The tower · 06.** On the same device test 2, 6, 12 and 24 floors. Jump to the highest floor, adjust a wall, add a skylight, save and reopen. Record frame times and memory. Test the proposed cap by trying to add one more level.
- [ ] **The terraced pond · 08a–08b.** Lower the bank in steps, smooth a walking route and paint moss onto one exposed face. Carve a channel with a waterfall, raise an island offshore, then reconnect it to the mainland. Check the waterline, map, movement and undo after every crossing of sea level.
- [ ] **The room behind the waterfall · 08c.** Tunnel under a tree and up to a greenhouse. Furnish a bedroom, wallpaper one face and place a ceiling light. Start a storm and close the door. Check for rain, light and water leaks. Preview filling the exit, cancel, save inside and reload. Verify both the tree and the room from their own levels.
- [ ] **The light beneath the lake · 08d–08e.** Dive beside a lit window, swim into a moon pool and walk through a glass tunnel. Sit on the bed, swap a window, cancel a wall removal and reload inside. Verify dry footsteps, clear room audio, correct camera tint and no water across the floor. Swim back out and hover under the dock without a time limit.
- [ ] **A slow afternoon · 08f.** Paddle past the waterfall, stop to fish, enter the water and climb back aboard. Return the craft to a different dock and verify it can be recalled.
- [ ] **The garden at midnight · 04, 05, 09.** Move a generated tree, erase a rock, connect a brick path to the porch and water a seed under a frozen moon. Advance a season, export and reimport. Verify every intentional edit.
- [ ] **The circus · 07–10.** Place the catalog's *Low-Poly Circus Big Top Tent*, ring curb and star pedestals. Set a green sun, arrange colored bulbs and assign a Party lighting preset to a switch. Kick a ball through the entrance. Check that the tools still make sense outside a house.
- [ ] **The bad connection · 02, 03, 12, 13.** Interrupt a save, edit the same island elsewhere, recover both, then visit with limited bandwidth. A broken GLB and muted jukebox cannot prevent leaving.
- [ ] **The listening party · 12–14.** Approve one visitor at a locked door, decline another, accept a request, join mid-song and reconnect. Exchange private messages from separate islands. Check that the audience, door grants and music stay correct.
- [ ] **By the garden · 16a–16b.** Plant reeds by a pond and watch ducks gather. Call a dog across a bridge, move its bed and reload. Turn off wildlife and confirm the dog still finds its bed.
- [ ] **The souvenir · 12–15.** Collect a lamp and sound, return home, use both, then test a version change and a takedown. Verify attribution, graceful replacement and continued access to the island.

**Watch for delight.** After a short unguided session, ask “What did you make yours?”, “What were you afraid to change?” and “What would you show a friend?” Watch whether they voluntarily revisit a view, undo an experiment or keep decorating after the task ends. A technically correct control that people avoid still needs work.

## Decisions

These choices are confirmed for the design. Implementation status is tracked separately in the [roadmap](../ROADMAP.md).

| Choice | Confirmed direction | What to verify |
| --- | --- | --- |
| [V1](#delivery-queue) | A beautiful solo builder where you can live in what you make. | A solo player can build, furnish, inhabit and revisit a home without relying on another player. |
| [Island creation](#island-creation) | Small, Medium or Large, seed controls, a pannable and zoomable 2D preview and optional starting atmosphere. | The selected map and sky match the first playable view. |
| [Landscape](#how-much-landscape-fits) | Vary relief and water with available space. Offer Sparse, Balanced, Lush and Overgrown vegetation. | A small roll retains buildable land. Changing trees preserves water and terrain. |
| [Mobile-first interaction](#mobile-first-information-architecture) | Protect the view and group controls by the selected subject. Make expert tools discoverable through touch. | Complete a style edit one-handed and return to exactly the same search results. |
| [Play and editing](#approach-and-use) | World taps in Play focus or use. Item customization requires explicit editing mode. | The same dresser offers Change outfit in Play and Drawers in Furnish → Style. |
| [Touch building](#from-the-sand-to-the-second-floor) | Drag to orbit, two fingers to pan, pinch to zoom, hold to start a wall. | Tune around 400 ms. No wall appears after a camera gesture. |
| [Camera and movement](#camera-and-movement) | Third person for V1 with smooth transitions and indoor cutaways. First person moves to V2 or V3. Walk, run, jump up to three times, crouch, crawl, sit, gesture and idle. | Test the furnished route in Close, Wide and Map. |
| [Landscape editing](#paint-ground-or-brush-in-a-grove) | Paint ground finishes, scatter vegetation and override individual tree colors and seasonal models. | Keep a snowy pine and autumn maple in summer. |
| [Gardens](#grow-something-for-the-pleasure-of-it) | Only deliberately planted seeds grow. Ordinary foliage remains decorative. Plants never die. | Leave a pot unwatered beside brushed flowers and return to both intact. |
| [Outdoor features](#ponds-pools-and-fountains) | Create ponds, pools, fountains and decorative effects. | Test a safe swim exit, a fountain switch and a bounded firefly meadow. |
| [Media surfaces](#media-surfaces) | Use custom images and highly compressed videos on TVs, monitors, artwork, projector screens and standalone panels. Loop one clip or a short queue. | Start TVs and monitors off and black, dedicated panels green. Convert supported high-resolution sources locally before upload. Test the proposed three-minute and five-clip limits. |
| [Roleplay](#everyday-roleplay) | Dance, play instruments, shower, cook, eat and drink for fun. Defer general carrying. | End an action without a stat change or a lasting prop in hand. |
| [Shared seating](#sharing-furniture) | Two players can share suitable couches, porch swings and beds. | Test independent use and exit. Defer additional poses to V2 or later. |
| [Manual approach](#approach-and-use) | No automatic walking on object taps. A deliberate Sit can align the avatar with a reachable cushion. | Tap from across the room, then sit beside a coffee table. |
| [Lighting presets](#lighting-groups-and-presets) | Owners can switch saved looks for rooms and buildings. Ordinary furniture can glow. | Test hand-picked groups, optional room selection and one glowing couch. |
| [Sky and storms](#sky-editing-and-weather-detail) | Control fog, haze, sky gradients, sunsets and auroras. Let lightning reach interiors. Keep costly surface effects off Low. | Check device overrides and compare the optional thin snow coating with flurries alone. |
| [Sound](#sound-sources-and-zones) | Place configurable point sounds and areas for ambience or music. | Compare entry, exit, overlap and the proposed opening-based muffling. |
| [Travel](#teleporters-and-arrival) | Place multiple pads. Designate one for visitor entry and owner reload. | Check the landing after moving the house or removing the pad. |
| [Furnishing](#furnishing) | Automatic attachments, free placement, three-axis rotation, uniform resize only, groups, locks, eyedropper and precise controls. | Move a stack, detach one object and preserve its proportions. |
| [Personal wardrobe](wardrobe-design.md) | Panties stay equipped with editable cut, color and pattern. A shirt replacing a dress never selects bottoms automatically. Require mid-poly hair. | Save and reload with outer Bottoms empty. Test explicitly worn jeans separately. Check the [wardrobe dock](wardrobe-design.md#the-bottom-dock) and camera at phone width. |
| [Appearance](#customizing-parts-without-reauthoring-every-glb) | Customize supported parts independently, including colors, textures, finishes and glow. | One pink dresser with gold handles and a purple frame leaves another copy untouched. |
| [Architecture](#building) | Diagonal straight walls, adjustable heights, half walls, partitions, split levels, lofts, balconies, decks, porches, railings, skylights and glass roofs. No circular walls or room duplication. | Build a sunken lounge under a loft with a glazed roof. Test shorter straight segments for softer corners. |
| [Building freedom](#creative-freedom-and-moving-a-building) | Allow imaginative unsupported construction and whole-building movement. Storeys have a finite cap. | Move a floating furnished house intact. Test 24 as a candidate limit. |
| [Terraforming](#terraforming-and-underground-homes) | Let players reshape all generated land, paint and restore it, change waterways and coastlines, and create new islands. Keep the stepped non-voxel look. | Recreate a terraced pond edge and an offshore islet, then undo and reload. |
| [Underground homes](#carve-a-mountain-or-dig-a-basement) | Players can hollow out mountains and dig underground spaces, build walls and decorate inside them. | A furnished lair and the ground above it coexist and stay usable. |
| [Underwater living](#swimming-and-underwater-homes) | Swim, float, dive and build above or below the waterline. Explore without drowning or oxygen management. Keep sealed rooms dry. | Swim outside a glass bedroom, then walk inside it at the same depth. |
| [Island layouts](#one-home-across-several-islands) | Support a single island and pursue archipelagos with bridges, docks and boats. | Keep the release timing open. Every playable island needs a working route. |
| [Island life](#wildlife-and-pets) | Include wildlife and pets. | Observe ducks by a pond and a pet returning home. |
| [Empty islands](#clock-and-calendar) | Time, weather and plant growth pause until someone returns. Owners can opt into continued time. | Return to the same evening by default. Test the opt-in separately on a second island. |
| [Scripting](#scripting-discussion-for-v2) | Defer the decision to V2. No commitment to build or ship it. | Everyday interactions, lighting presets and visitor access work independently. |

## What to explore next

Start with one playable evening. Build a small house overlooking the pond, furnish it, turn on the lights, sit down and return the next day. Use that same scene to make the following design decisions in order.

| Topic | Try this in the pond house | Decision to make |
| --- | --- | --- |
| 1. [Building freedom](#building) | Add a bay window, a narrow hallway, a loft and a porch that projects over the bank. | Compare a single diagonal with three short faces. Check which alignment guides make the corner easiest to edit. |
| 2. [Furnishing](#furnishing) | Stack books, set a lamp on top, then move the whole table. | Can a player tell which surface caught the lamp and detach it one-handed? |
| 3. [Living in the build](#approach-and-use) | Approach a sofa behind a low table, choose a cushion and reach for a nearby lamp. | Can people predict which seat is usable and reach it comfortably with one thumb in Close and Wide? |
| 4. [Light and atmosphere](#lighting) | Open a window during a storm and switch the lounge to Blacklight. | Is the glow convincing on Low? Is it obvious what belongs to the group and which sounds change? |
| 5. [Save and recovery](#home-and-saves) | Try a radical renovation, quit midway and reopen on another device. | What should Undo, a named restore point and Duplicate island each preserve? |

**Proposed V1 check.** Repeat this evening on the target phone and desktop. Use [performance measurements](#performance-and-feel) and player feedback to decide how much terrain editing, water travel and wildlife to include. Continue save protection and profiling alongside these design discussions.

## Open questions

The recommendations below are starting points. Record future decisions above and update the affected feature and queue entry.

| Decide when | Question | Suggested starting point | Why it matters |
| --- | --- | --- | --- |
| Before shipping lighting presets | What should happen to a newly placed lamp? | Start with explicit membership and offer room and building selection as shortcuts. | Renovations should never surprise the owner by changing saved looks. |
| Before shipping snow | Does a fading coating add enough on Medium and High? | Time a storm with and without the coating. Leave deep accumulation out. | Protect frame time, battery and readable steps. |
| Before finalizing indoor sound | How much should each opening restore? | Compare the same storm with a cracked window, an open patio door and an open hall to the outside. | Keep enclosed rooms cozy without silencing indoor cues. |
| After testing vertical travel | Would free flight add something beyond pads, jumps and the Build camera? | Keep flight exploratory and unscheduled. | It would affect collision, access rules and touch controls. |
| Before choosing species | Should the island feel natural, fantastical or a mix chosen by the owner? | Begin with familiar species and explore a separate opt-in selection of whimsical creatures. | Sets art direction and determines which species share a habitat. |
| Before choosing V1 layouts | Should close islands arrive with footbridges in V1 or follow the single-island release? | Prototype two islands and one short bridge early. Ship when both ends are reachable after edits and reload. | Determines whether crossings belong on the release checklist. |
| Before setting terrain scope | Which terrain tools must be in V1? | Test a furnished chamber under a garden early. Use phone performance and save size to set the release order. | A short tunnel exercises movement, water, shelter and building together. |
| Before connecting water and caves | Can players deliberately flood furnished rooms? | Keep sealed rooms dry. Preview breaches and protect the room by default. | Flooding affects furniture, traversal and safe exits. |
| Before generation | Should a seed recreate the whole build or just the starting land? | Starting land only. Use a separate private duplicate for a furnished island. | Avoid sharing personal creations or assets accidentally. |
| Before finalizing the height cap | Does 24 work on target devices, and should below-ground floors count toward it? | Measure progressively taller builds. Count independently editable levels and leave split floor patches on their parent level. | Affects floor navigation, save size, camera precision and rendering. |
| Before weather | Does a rain chance describe a rainy day or a shower at any hour? | One prevailing daily draw. Add timed fronts later if players want changing afternoons. | An hourly roll would make 34% rain occur on nearly every day. |
| Before publication | Can friends change a world permanently? | Visits are temporary. Allow narrow opt-ins like watering. Treat co-building as a later permission. | Prevents losing hours of work during a party. |
| Before live visits | Can a visitor stay when the owner leaves? | Offer the last published solo snapshot. Close the hosted session. | Defines session costs, host powers and whether offline knocks make sense. |
| Before setting final media limits | How small can a clip be before it becomes hard to enjoy at normal camera distance? | Compare text, fast motion and a still scene on a phone. Start at 320 px, 12 fps and 3 MB. | Decoder and transfer costs both matter on a wall of screens. |
| Before uploads | Whose models, music, images and video may be displayed, played or collected? | Require rights for each use. Separate private storage, visitor playback and in-game reuse. | Determines media review, storage costs, takedowns and creator trust. |
| Before public chat | Who is the intended audience, and who handles reports? | Resolve age policy, moderation coverage, retention and escalation before enabling public chat or DMs. | These choices affect onboarding, default contact permissions and operational staffing. |
| Before Bazaar | Does collection imply ownership, resale or a right to export? | Begin with free, credited in-game reuse under explicit terms. | Keeps the first release of the shop understandable for both creators and collectors. |

## First work session

1. Capture the current furnished room and time a wall edit, a furniture drag and an undo on the target phone. Keep the slowest reproducible case.
2. Build a migration fixture from an existing island with two floors, a moved lamp, a weather choice and an arrival point. Prove it survives a round trip before adding new save fields.
3. Prototype **Room** and **Exterior** paint previews on that same house. Ask someone to wallpaper just the bedroom on a phone. Fix the first place where their expectation differs from the highlighted area.
4. Run the [first underground proof](#prototype-the-terrain-before-scaling-up) beneath a planted hillside. Verify that the avatar can occupy both heights at the same map coordinates.
5. Review the remaining [open questions](#open-questions) with that evidence. Pick the next queue item by what most interrupts the first night.

## Scripting discussion for V2

**Decision deferred.** In V2, revisit whether player-authored behavior would add enough beyond built-in controls to justify a scripting feature. Its scope, interface and release are undecided. The former queue item 11 is parked here. No editor, execution system, save fields or release tests are required.

<details>
<summary>Earlier brainstorming for reference only</summary>

One idea was a When / If / Do builder with optional code considered later. The examples below are possibilities only.

**First rule to try.** When I flip the porch switch, if it is after sunset, turn on the string lights and dim the wall lamp to 35%. Remove the condition to make it work all day.

**Proposed editing flow.** Enter Furnish → select an item → **Rules** → choose a recipe or start blank. Highlight possible targets in the world, let the player tap one, then return to the sentence. Offer **Test as owner**, **Test as visitor**, **Undo test** and **Save**. Only show actions the target supports. A simple switch needs no code.

| Recipe | When | If | Do |
| --- | --- | --- | --- |
| My room | Someone tries the bedroom door | Owner or listed account such as `@foobar` | Open for the allowed person. Otherwise offer Knock. |
| Please knock | A visitor knocks | No pending request from this person | Chime once and show the host their name, door and **Let in once** or **Decline**. |
| Party switch | Switch turns on | Caller may use this switch | Capture the current group, fade to Party over 1 second and start the selected playlist. Off restores the captured group. |
| Take requests | A guest picks a song | Requests are open and the guest has space in the queue | Add to host review or append an approved library track. Show its position. |
| Chatty vacuum | A random 3–8 active minutes pass | Robot is cleaning, someone is nearby and quiet mode is off | Play one approved sample, avoid the last sample, then schedule the next interval. |
| Tiny conversation | Someone taps the robot | First meeting this visit | Say “Mind lifting your feet?” and offer **Sure** or **Take a break**. Remember the answer for this visit. |
| Rain porch | Rain starts | The porch is occupied | Switch to Reading and close the operable skylight unless obstructed. |

**Build up gradually.** Begin with Use, enter area, time, timer and weather events. Add waits, counters, chance, grouped targets, per-person conditions and dialogue choices. Distinguish real elapsed seconds from island clock events. A 10-second timer runs at frozen dusk. A midnight rule waits for a real calendar crossing. Moving a preview slider never rings every doorbell.

**What can go wrong**

- **Renames and copies.** Bind objects and people by stable IDs. Display current names. Copying a group remaps internal references. External targets require an explicit choice to keep or disconnect. Deleting a target shows affected rules and offers undo or repair. Never redirect by matching a name.
- **Conflicting actions.** Validate access first. For a light, a new manual change wins until the next authorized scene or scheduled change. Show the last cause and time. A door lock always outranks a switch, timer or dialogue.
- **Loops.** Start with a maximum of 16 chained actions per event and a per-island timer budget. Limit repeated sounds and notifications separately. Stop a recursive chain with a trace such as “Porch switch → Hall lamp → Porch switch”. Include **Disable rule** and an owner-only **Pause all rules**.
- **Privacy.** Rules use approved game actions. No arbitrary network calls, device files, private messages or account details. A test uses temporary state with no real notifications or asset uploads. Consider a sandboxed text editor later if recipes cannot express the things people actually try to build.

**Example to discuss.** Build a lever controlling a door and two lamps. Rename a lamp, relocate the building, delete a target and undo. The lever still controls its original targets at the new location. Test a guest with no door access. The lights can change, the door stays locked and the player can see why.

</details>


## Question for much later

**Would optional path accessories save enough work?** Revisit automatic curbs, borders, repeated markings and evenly spaced streetlights after people have used the basic path tools. Ask how corners, junctions, driveways and manual exceptions should behave. Simple road stripe styles remain available in the path design. No automatic accessory work is scheduled.


## Backlog for V2 or later

**Additional sitting and lying poses.** Revisit whether to design pose choices after the basic actions feel good. Leave their scope and controls undefined for now.


## First person in V2 or V3

This optional view has no V1 controls, prototype or acceptance criteria. When scheduled, start with one furnished room. Let the player switch deliberately in the existing camera control. Keep the sightline on the same point and ease to standing, seated, crouching or crawling eye height. Remember the last comfortable third-person distance for the return.

**What first person costs.** Change how the player points. Use the view direction for default focus and a screen ray for deliberate touches. Both perspectives resolve the same world target and verb, then check avatar reach, clearance, permissions and state through one interaction path. The camera cannot lend the player extra reach. Test the near plane by a wall, looking down at a handle, lying on a bed, passing through a low opening and using the lamp while seated. Hide obstructing local head and hair geometry in the eye view. Preserve shadows and the avatar seen by others. Keep the horizon stable during Flip and Boost. Avoid forced head bob, camera roll and abrupt field-of-view changes. Give reduced motion a short direct transition without momentum. A separate pair of animated hands for each item is outside this prototype.

## Possible distant-future idea

**NPC residents are speculative and unscheduled.** Keep the idea here only. An occasional character could water a few random plants near a garden or browse bookshelves. Revisit only if the feature becomes a priority. It has no current design, engineering, save or testing requirements.
