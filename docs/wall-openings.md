# Walls and Openings

How doors and windows cut through walls, without a building system. Everything is an item: walls, doors, windows and frames are all placed, moved and styled like any other catalog item, anywhere in the world.

## Principles

- **One wall item.** A single procedural wall panel that the game generates. No model file. Its size and finish are set after placing it.
- **Openings are tagged, not guessed.** A door, window or frame cuts a wall only if its catalog entry says `opening`. Names are never parsed.
- **Cutting is a relationship between two items.** An opening snapped to a wall is attached to that wall, and the wall rebuilds with a hole. Nothing depends on the ground, storeys, rooms or a floor plan.
- **Free placement always works.** An opening that is not attached to a wall is an ordinary prop. A wall with nothing attached is an ordinary solid panel.

## Catalog data

### Opening tag

Doors, windows and their frames carry one field in [catalog.json](../public/catalog.json):

```json
{ "id": "…", "name": "Classic Door Frame", "opening": "door" }
```

| Value | Meaning |
| :--- | :--- |
| `"door"` | Cuts a hole that may reach the bottom edge of the wall. The player can walk through it. |
| `"window"` | Cuts a hole. Same cutting rules. Kept separate so doors and windows can behave differently later (sill snapping, default height on the wall). |

The hole is the item's local bounding box, measured across the wall face (width × height). An optional override covers models whose bounds are larger than their opening, such as trim with wide casing:

```json
{ "opening": "window", "cut": [0.9, 1.2] }
```

`cut` is `[width, height]` in metres at scale 1, centred on the item's bounding box. Leave it out unless the bounding-box hole looks wrong.

34 items are tagged so far (12 doors, 22 windows).

### Wall item

One entry in the starter items (not a model file):

```json
{ "id": "wall-panel", "name": "Wall", "category": "architecture", "procedural": "wall" }
```

It is the first of the starter items ([islandData.ts](../src/lib/engine/islandData.ts)), so it shows first in the catalog. The builder sees `procedural: "wall"` and generates the panel instead of loading a model. The code lives in [wallPanels.js](../src/lib/engine/wallPanels.js).

## The wall panel

### Settings, stored on the placed record

```js
{ uid, asset, x, z, r, lift, scale, …, wall: { width, height }, style }
```

| Field | Default | Notes |
| :--- | :--- | :--- |
| `wall.width` | 2.4 m | 0.3 m to 6 m. Phones step through 0.6, 1.2, 2.4, 3.6 and 4.8 m. Wide screens also take a typed value. |
| `wall.height` | 2.7 m (full) | Presets: full, 3/4, 2/3, 1/2, 1/3, 1/4 of full. 0.1 m to 6 m. |
| thickness | 0.15 m | Fixed. |
| `style` | plain cream | The ordinary item Style view, with three parts: Front, Back and Edges (top, ends and the inside of holes). Each takes a color, finish and pattern. |

A missing `wall` means the defaults. The panel stands centred on its origin, bottom at the origin, like any other item, so `lift`, rotation and scale behave as usual. Scaling a wall scales its holes with it. Resizing is one undo step.

The 100 wall finishes of the Build paint tool are not offered on wall items yet. That would mean giving the Style view a wall-finish row.

### Geometry

1. Clip each attached opening's hole rectangle to the panel. Ignore holes smaller than 5 cm either way.
2. Split the panel into a grid along every panel and hole edge. A cell is solid unless a hole covers it, so overlapping holes merge on their own and a hole at an edge becomes a notch.
3. Each solid cell gives a front and a back quad. Each side of a solid cell with no solid neighbour gives an edge quad, which makes the top, the ends and the hole reveals.
4. UVs are in metres, so patterns tile the same on every wall size.
5. Material groups: Front, Back, Edges.

The wall system rebuilds a wall only when its size or holes change. It runs after every save, after loading, and while an opening is dragged over a wall.

### Collision

The solid cells, merged into vertical runs per column, become box barriers. A hole is therefore open for the player as well as the camera. The existing door rule still applies: an opening item whose bottom is below `walkThroughSill` (0.25 m) does not block the player itself.

### Joining walls

The wall item is in the `architecture` category, so it is connectable for [sockets](../src/lib/engine/sockets.js): a ghost wall snaps face to face with another wall to make a longer run or a corner. Each panel stays its own item. Openings never use sockets.

## Attaching openings

### Snapping

While the player drags or stamps a tagged opening (in [builder.js](../src/lib/engine/builder.js)):

1. Intersect the pointer ray with the centre plane of every visible wall item, within 0.3 m of its edges. Take the nearest. A wall behind the ground hit (more than 0.5 m) does not count. This uses the pointer ray, not the ground spot, so floating walls work and the hole being moved never blocks the ray.
2. The ghost turns to the wall, keeping whichever side the player had it facing. Its box is centred in the wall's thickness and its centre moves in 0.1 m steps along the wall, kept inside the wall when it fits. Doors sit on the wall's bottom edge. Windows follow the pointer up and down in 0.1 m steps, kept inside the wall when they fit.
3. The wall shows the hole while the ghost is snapped.
4. Fine placement (Alt) skips wall snapping.

Dropping a snapped ghost places the item attached to that wall.

### Record fields

```js
{
  uid, asset, x, z, r, lift, scale, …,  // as today
  host: 'wallUid',                       // the wall this opening cuts, or absent
  hostOffset: { u, v, d, flip }          // the opening's origin in the wall's local space, and whether it faces the back
}
```

The hole is measured from the opening's actual bounding box each time, so it always matches what is on screen. `hostOffset` is used to carry the opening along when its wall moves.

### Rules

| Action | Result |
| :--- | :--- |
| Move, rotate or lift the wall | Its openings move with it, live during the gizmo drag. |
| Resize the wall | Openings keep their offset. Holes are clipped to the new size, and a hole fully outside cuts nothing. |
| Drag an opening along its wall | It stays attached and the hole follows. |
| Drag an opening off its wall | It detaches and the hole closes. |
| Lift, scale or type a position for an attached opening | It stays attached if it still lies flat in the wall, and its offset updates. Turning it off the wall's angle detaches it. |
| Delete the wall | Its openings stay where they are. They keep `host`, so undoing the delete restores the holes. A host that does not exist cuts nothing. |
| Delete an opening | The hole closes. |
| Duplicate a wall | The copy has no openings. |
| Duplicate an opening | The copy stays attached only if the offset left it flat in the wall. |
| Copy items in Play (carry) | Copies of openings start detached. |
| Undo or redo | Attach and detach are part of the same history entry as the move. |

An opening is attached to at most one wall. A wall can hold any number of openings.

## Changes to existing code

- [openings.js](../src/lib/engine/openings.js): `isOpeningAsset` reads `asset.opening`. The name regexes are gone. Saved items carry a copy of their catalog entry, so the builder copies the current `opening` and `cut` onto placed items when the catalog loads.
- [wallPanels.js](../src/lib/engine/wallPanels.js): the wall item, its geometry and collision boxes, and the wall system that keeps holes in sync.
- [builder.js](../src/lib/engine/builder.js): snapping openings to wall items, `host` and `hostOffset`, walls carrying their openings, and wall resizing with undo.
- [motion.js](../src/lib/engine/motion.js): a wall item gives one collider per solid box.
- [IslandScene.svelte](../src/lib/scene/IslandScene.svelte): builds wall items from their record and syncs holes after saves and loading.
- [houses.js](../src/lib/engine/houses.js) (the disabled building system): ignores openings attached to a wall item. Otherwise unchanged.
- Wall models in the catalog (Low-Poly 8 ft Wall, Clapboard wall with … opening, and so on) stay ordinary props and never cut.
- Inspector: a Wall section on wide screens (height presets and a width field) and two chips on phones (height and width presets).

## Build status

1. Done: the `opening` tag replaces the name regexes.
2. Done: the wall item, its size and styling, and collision.
3. Done: holes from rectangles.
4. Done: snap, attach and detach, with saves and undo.
5. Untested: walls joining through sockets. It should work through the existing socket code.
6. To do: tag the rest of the doors and windows.

## Out of scope

- Cutting catalog wall models or any other mesh.
- Rooms, roofs, floors, storeys or anything that understands a building.
- Doors that open as an animation. That is a separate item behaviour.
- Curved or sloped walls.

## Open questions

- **Default sizes.** Full height 2.7 m, default width 2.4 m and thickness 0.15 m are guesses. At the game's catalog scale the Classic Door Frame is taller than a full wall, so it cuts a notch through the top. Pick numbers that suit the catalog's doors.
- **Tags to check.** These are in the tagged list but may not belong:
  - `277dabba` Freestanding 3 m Plaza Light Frame (a decoration)
  - `0205ce40` Pale floating window memory echo (an effect)
  - `d789fed6` Bowed narrow security door-lite shape (a glazing insert)
  - `10941783` and `de1bca3f` Angled bay window insert and shell (they stick out from the wall, so the hole may be too deep or too wide)
  - `5b505364` and `78e76f84` Window casing and jamb reveal (trim, likely needs a `cut` override)
- **Remaining doors and windows.** The ID list was cut off after 34 items. The catalog has about 60 door and 37 window candidates in architecture.
