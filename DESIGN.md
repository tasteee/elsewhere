# DESIGN.md — UI, UX & Interaction Standards

This document is the source of truth for all interface, HUD, camera-control, and interaction work in this repository. Every UI change MUST read like a polished, native AAA game—never a web app, form, or admin dashboard bolted onto a 3D viewport.

---

## 1. Design System Mandate: Zest `2.0.0-rc.1`

All screen-space UI MUST be built on **Zest `2.0.0-rc.1`**.

* **Primitives first:** Before writing custom markup or styles, inspect the installed `zest` (`2.0.0-rc.1`) primitives and tokens and compose directly from them (`surface`, `sheet`, `drawer`, `toolbar`, `dock`, `tabs`, `button`, `button-group`, `toggle-button-group`, `chip`, `chip-group`, `slider`, `color-swatch`, `color-picker`, `input`, `scroll-area`, `separator`, `badge`, `status-dot`, `popover`, `dialog`, `toaster`).
* **Tokens everywhere:** Never hardcode arbitrary hex colors, border radii, font sizes, spacing values, or z-index layers when a Zest `2.0.0-rc.1` token exists. Even custom game-specific controls (radial thumbsticks, 3D-projected reticles, custom color wheels) MUST consume Zest surface, border, radius, typography, and motion tokens.
* **No utility-class CSS:** Never introduce Tailwind or utility-class styling. Use Zest primitives and declarative semantic styles.
* **Zero native browser controls:** Never expose unstyled browser `<input type="range">`, `<input type="color">`, or native `<select>` widgets. Every interactive control must use Zest `2.0.0-rc.1` styling and match the stepped dark-surface game aesthetic.

### Visual Language
* **Layered flat monochrome surfaces:** Use Zest's stepped dark surface scale with solid or high-opacity fills and crisp `1px` border tokens. No `backdrop-filter` blur or translucency unless a Zest `surface` token defines it. Avoid heavy drop shadows, neon outlines, and decorative gradients.
* **One corner-radius scale:** Buttons, including icon-only triggers, are square-cornered Zest buttons sharing the height and radius tokens of `Build` / `Play`. Circles are only for things that are inherently round: `color-swatch`, `status-dot`, slider thumbs, and the wind compass.
* **Strict hierarchy:** Reserve high-contrast solid light fills strictly for:
  1. The single primary mode-exit or commit CTA (`Play`, `Build`, `Apply`, `✓`).
  2. The active item inside a segmented toggle (`Build | Furnish`, `Off | Night | On`, `All`).
* **Restrained color:** Let the 3D world provide the color. HUD chrome stays monochrome neutral except for semantic states (destructive `Delete` in muted crimson, live color swatches, and subtle active-light previews).

---

## 2. Core AAA Game UI Principles

1. **The 3D world owns the screen:** Keep `>= 90%` of the viewport unobstructed in Play mode and `>= 60%` in Build, Furnish, and Wardrobe browsing states.
2. **Separate world signifiers from screen triggers:** The 3D scene communicates *what* is targeted (Fresnel rim highlight, character head-look IK, subtle anchor cue). Fixed thumb-zone HUD communicates *what you can do*. Never spawn floating HTML tooltip cards or multi-button modals on top of 3D objects.
3. **Progressive disclosure over density:** Default bottom bars MUST NEVER exceed **2 compact rows**. Deep parameter sets (such as Light Studio or Garment Dyeing) open as an **in-place sub-view** inside the same dock—never stacked drawers or sprawling 4-row panels.
4. **Properties live inside the subject:** Never create detached "Colors" or "Settings" junk-drawer tabs. Hair color lives in `Hair`; eye color lives in `Face`; garment dyes live inline on the equipped `Clothes` slot; prop finishes live on the selected prop or catalog card.
5. **Conditional chrome:** Hide controls that have no valid effect in the current state. Do not burn space on disabled `Reset` buttons when values are already at default.
6. **Zero dead chrome:** Never display non-interactive status pills (e.g., `Wardrobe · Ready`), catalog SKU subtitles during live play, or permanently mounted tutorial text footers. Hints MUST auto-retire after the player performs the action once.

---

### Mobile-first information architecture

Design the phone interaction first. Use the [mobile task map and dresser walkthrough](docs/island-design.md#mobile-first-information-architecture) to place new controls. These principles apply across Home, Play, Build, Furnish, Sky and future features.

* **One clear home per action.** Put atmosphere in World Studio, object choices on the selected item and part choices on the part. Player comfort settings stay personal. Use the same names across discovery, editing and recovery.
* **Budget the screen before adding a button.** Specify its resting, selected, editing and keyboard states. Name which controls it replaces. Keep common actions in reach and advanced settings in a focused replacement view. Preserve the four zones, thumb targets and default two-row limit.
* **Preserve context.** Back closes the keyboard first, then the active detail and then its parent. Return to the same selection, filter, scroll offset and framing. Cancel restores the state from before the preview. Never consume the same gesture twice.
* **Touch is sufficient.** Offer a visible alternative to every shortcut, precision hit and long press. Let a player select a named part even when it is tiny or hidden. Confirm the target in the scene before changing it.

### Design the interaction before drawing the panel

Start with a real in-world moment. “I want to dim this lamp without getting up” is enough. A list of model properties is a poor starting point for the interface. Use the following questions in the implementation plan and the review. A few lines suffice for a small change.

1. **Intent.** What is the player already doing? Which hand is busy? What needs to stay visible? Name the likely accidental action, such as moving a lamp while trying to turn it on.
2. **Owner.** Choose the mode, subject and action. Give the action one canonical location. Shortcuts and keyboard equivalents invoke that same action with the same checks. Reject a new top-level destination when the action belongs on an existing subject.
3. **Screen cost.** Name what disappears when this control arrives. Sketch idle, focused, acting, blocked and return states at phone width. Include long item names, a missing capability, a slow load and the keyboard when relevant. Keep the world useful in every state.
4. **Input contract.** State what happens on press, motion past tolerance, hold, release, a second contact and cancellation. State when a change becomes durable. Identify who owns the pointer until the gesture ends.
5. **Exit and proof.** Show the shortest path to success and the path out of a mistake. Verify both with touch. A screenshot of the happy path alone cannot demonstrate the latter.

### Information architecture by player intent

Use the same subject and verb wherever a feature appears. A player who knows how to edit a chair should already know where to edit a teleporter.

| Intent | Home and first action | What stays out of this context |
| --- | --- | --- |
| Return, create, restore, rename or switch islands | Home → My islands → selected island | No permanent management sidebar in Play |
| Move, look, use or express | Play → nearby focus or player action | No authoring handles, transforms, palettes, property forms or catalog |
| Change camera distance or inspect the island | Play → camera control in the view zone | No character movement caused by moving the view |
| Set island atmosphere | World Studio → Sky, Weather or Moods | Personal sound, flash and motion preferences stay with the player |
| Construct or reshape | Explicit Build mode → construction tool → target | No object-use events while drawing or selecting |
| Place or customize | Explicit Furnish mode → item → Style, Light or More | No gameplay action fires while inspecting an object |
| Edit one component | Furnish → Style → named part | No raw material IDs, shader parameters or unrelated parts |
| Recall a lighting preset | Play → linked switch or World Studio → Lighting (planned) → group | No editing, group selection handles or schedule changes |
| Author lighting presets | Furnish → light or glowing part → Light Studio → Group | No room drawing or programming required |
| Place a sound or area | Furnish → Sounds → Point or Area | No persistent range rings, source icons or audio inspector in Play |
| Put art or video on a surface | Furnish → verified display → Media | No file picker in Play. A living-room TV and framed canvas share the same editor. |
| Change the avatar | Explicit Wardrobe action → body or garment → relevant property | A dresser's own finish never opens here |

**Choose what a world tap means.** An unambiguous, nearby, reversible action such as toggling a lamp can happen on release. If the action changes pose, opens another mode, moves the player or has meaningful alternatives, focus first and offer the verb above Jump. The player can also walk into range and press the verb directly. Keep that button stable while the thumb is down. If the target changes or becomes invalid before release, cancel. Never apply a press meant for one object to its neighbor.

**Mode boundaries are functional.** Gate world hit testing, shortcut handlers, delayed callbacks and mutations by the active mode and permission. A Play tap, hold or repeated tap may only focus or use. No implicit entry into customization, even for the owner. A dresser can offer **Change outfit**. Only choosing that verb enters Wardrobe. To paint the dresser, deliberately enter Furnish and select it. In Style, tapping its handle picks a part. In Play that tap cannot expose Style. A lamp may be dimmed in Play. Setting its fixture, emission surface and saved schedule belongs in Furnish.

Switching modes clears timer, pointer capture, pending edit, old focus and queued interaction after resolving unsaved changes. Require a fresh press in the new mode. Never route the release of the Build button to the wall beneath it. A camera change preserves mode. A visitor without edit privileges cannot invoke owner actions through shortcuts.

**Built-in controls only for V1.** Keep light schedules, switch assignments and sound zones with their respective objects. Do not add scripting controls or reserve HUD space for them. [Reconsider scripting in V2](docs/island-design.md#scripting-discussion-for-v2).

### Progressive disclosure in a game

| Moment | Show | Remove or postpone |
| --- | --- | --- |
| Rest | The world, movement and the existing mode controls | Headings, instruction cards, permanent legends, counters and “Ready” text |
| Focus | A world cue on one reachable subject and its most likely verb by the thumb | Distant labels, a list of all nearby items and unrelated actions |
| Selection in an editor | Identity, a direct manipulation cue, frequent actions and a clear exit | The browsing tray and actions for the previous selection |
| Fine adjustment | One part or property, its current value, immediate scene feedback and a way back | Sibling controls competing for the same space |
| Precision input | A single labeled value, unit, valid range if needed and a commit path | Full engineering forms, every axis at once and docks behind the keyboard |
| Completion | The changed world, a short confirmation only when the result is hard to see, and available Undo | Success dialogs and permanent status badges |

**Choose the right control.** Move a chair by dragging its selected body. Change a continuous value with a scrubber and offer exact entry on its value. Use a short labeled choice for mutually exclusive states. Use a swatch plus a readable selected name for color. For long sets, show searchable visual results and preserve position. For a tiny mesh, provide a named part list with the same world highlight. Use verbs such as **Set as arrival**, **Detach** and **Stand up**. Avoid generic **Manage**, ambiguous icons and exposing implementation nouns.

**Limit depth and density together.** From a selected item, put frequent adjustments one action away. Aim for a visible common change within three taps. Open a part strip and replace only the lower controls as the part changes. An uncommon action may live in one More view. If More needs another More, regroup around the subject. Keep Back, Done and the dominant action steady. Show advanced controls only when their effect can be observed. If a meaningful action is temporarily blocked, briefly explain the remedy where the player attempted it. Omit impossible capabilities entirely.

**Use the scene as the preview.** Selecting Handles briefly picks out the pulls. Moving the color slider changes only those pulls on this placement. Dragging a wall shows its exact run, opening collisions and the proposed endpoint. Let the player see the result before saving. Never require opening a second preview window to judge a change.

**Protect the player's place.** Remember the camera pivot and zoom, tool, floor, selection ID, part, search text, filters and scroll offset as applicable. Close the keyboard first, then details, then the parent. Restore focus to the invoking control. If its target vanished, return to the nearest valid parent. Cancel rolls back only this preview. Apply groups a related edit into one undo. A slow asset response may update only the still-current preview. Reserve blocking confirmation for meaningful irreversible losses. Give frequent reversible changes Undo.

### How to reject a generic web interface

* Remove the title, introductory copy and boxed groups from a proposed overlay. If the player now cannot identify the subject or next action, fix selection and action placement before adding words back.
* Keep the HUD at the edges and the active 3D subject clear of the dock, keyboard and pressed thumb. A transparent panel still costs space. Count its entire hit area when checking the unobstructed view. Measure the union of overlapping controls once. Treat a full-screen transparent gesture listener separately.
* Use one hierarchy of Zest surfaces. Do not put cards inside sheets, a dashboard sidebar beside Play, page navigation above the scene, a floating action button over a doorway or a second row of global navigation under the first. Use a dedicated Home screen for management and a focused editor for a detailed task.
* Keep help local and temporary. For an unfamiliar hold, teach it on first tool use, acknowledge the hold with the world preview and retire the hint after success. Preserve a discoverable alternative. Do not make players read a paragraph to make a gesture work.
* Give taps immediate pressed feedback, scrubs same-frame feedback and commits one settled response. Avoid reflow under a finger. Sound and haptics supplement readable feedback. Reduced Motion removes inertia and ornamental movement without removing state changes.
* Reuse the closest existing interaction. Before adding a new component, explain what the existing action arc, tool rail, inspector, list or replacement view cannot express. Do not create a custom component simply to give one feature its own look.

### Worked interaction reviews

**A seat behind a coffee table.** Walk toward the sofa. A visible, reachable cushion may offer Sit. Check the entry and exit for each suitable seat before choosing the nearest. A blocked center cushion must not hide a reachable end. If the table blocks every approach, leave control with the player. No automatic walk, collision loop or error toast on a distant tap. A deliberate Sit may settle the avatar into a clear adjacent seat. Movement cancels that short alignment. Zoom and cutaways never change physical reach.

**A fixture with many settings.** In Play, tap the reachable lamp for its use actions. In Furnish, select it, open Light and preview brightness. Advanced fixture and anchor controls replace the current detail. While dragging the anchor, keep only the anchor and completion affordance. Back returns to the same lamp. No lamp panel remains when switching to a chair.

**A wall near the edge of the screen.** With Walls selected, orbit to inspect the bank, pan with two fingers, then hold to start the wall. Show the preview offset above the thumb. Pinching halfway through cancels the proposed wall without touching committed walls. The next contact begins cleanly. Test this before adding any new construction tool.

## 3. Global Spatial Invariants (The 4 Locked Zones)

Muscle memory must transfer seamlessly across every mode. Controls NEVER wander between zones.

| Zone | Permanent Role | Play | Build | Furnish | Wardrobe |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Top-Left** | Spatial View / Mode | `[Map]` (`[← Back]` in map view) | Mode toggle (`Build \| Furnish`) | Mode toggle (`Build \| Furnish`) | `[←]` Back button |
| **Top-Center** | History & Structural View | *Empty* | `[Undo] [Redo]` · `[1F]` · `[Wall View]` | `[Undo] [Redo]` · `[1F]` · `[Wall View]` | `[Undo] [Redo]` |
| **Top-Right** | Atmosphere, Menu & Primary Commit | `[World]` · `[Photo]` · `[Menu]` · `[Build]` | `[World]` · `[Menu]` · `[Play]` | `[World]` · `[Menu]` · `[Play]` | `[Apply]` |
| **Bottom Dock** | Active Manipulation | Floating stick (L) + Action/Jump arc (R) | Architectural tool rail | Catalog drawer OR Selected-item bar | Collapsible 3-detent studio sheet (Peek, Browse, Library) |

### Non-Negotiable Spatial Rules
* **`Undo` and `Redo` NEVER leave Top-Center.** Never place `Undo` inside a search bar, catalog drawer, or selected-item inspector.
* **No naked text over 3D space.** Every top-level control lives inside a stepped-surface toolbar; `[World]`, `[Photo]` and `[Menu]` share one.
* **Never name a button after a state.** The World Studio button shows the current sky as its icon and is labelled `World & Weather`; `Night` or `Storm` is never its name. While time flows it widens to `[icon HH:MM]`; paused, it is a square icon. Below `480px`, Build and Furnish keep it square. The studio header has no clock; `Sky → Time` shows it.
* **World Studio and Settings stay apart.** Live atmosphere (`Sky | Weather | Moods`) is in World Studio. Graphics, audio and accessibility are in the Settings dialog, opened from the game menu.
* **One top-right surface at a time.** Opening World Studio closes the game menu and the reverse. A press on other HUD closes both; the 3D view leaves World Studio open.
* **Saved moods:** save and rename happen in the footer row. `Reset` and `Save` show together only while the mood has unsaved edits (`140ms` fade); a clean preset leaves only the tints. On a built-in mood `Save` opens the name row; on a saved mood it offers `Update` or `Save as new…`. Rename and Delete live on the mood card (`⋯` or right-click), never in the footer; the card also offers Update. Delete is instant, with a 5-second `Undo` toast.
* **No zoom preset buttons.** Scroll, pinch and `+` / `-` zoom continuously, and the camera pitch follows the distance.
* **Game menu:** a Zest `popover`, because `z-menu` only renders its own items. Renaming opens a centered dialog, never an inline field.
* **Game menu rows:** left-aligned rows with a leading icon and `40px` minimum height, headed by the current island (name, an owner-only rename button and a `Private | Public` toggle), with `Sign out` last below a separator.
* **One primary CTA per screen.** The Top-Right solid light button is always the unmistakable forward/exit action.

---

## 4. Mode-Specific Specifications

### Island Gallery (World Selection)
* **Full viewport, never a modal box:** title top-left, account menu (email, `Sign out`) top-right, then a card grid (`minmax(300px, 1fr)`, `1120px` max).
* **Cards:** a full-bleed `16:10` preview, visibility badge and `⋯` menu over it, name and last-played line below. The whole card enters the island; `Enter` is its solid button.
* **Destructive actions** live only in the `⋯` menu and confirm in a dialog that names the island.
* **Creating** opens a dialog from the header button or the dashed tile. No permanently mounted inputs.
* **No preview yet:** the quiet horizon art, never a broken-image box.

### Play Mode (Immersion & Proximity Interaction)
* **Single focused target:** Use weighted spatial scoring (facing alignment `0.50`, distance `0.35`, screen-center bias `0.15`) with hysteresis (`1.15×` bonus, `120ms` switch cooldown) so adjacent props never flicker.
* **Diegetic focus only:** Highlight the single focused object with a subtle Fresnel rim sheen and smooth avatar head-look IK. Do NOT render RTS floor rings around furniture or floating icon bubbles on distant objects.
* **Strict wall occlusion:** Always raycast against architectural occluders so interior indicators never bleed through exterior walls.
* **Thumb-anchored controls:**
  * Left side: Dynamic floating thumbstick (faint at rest, anchors to touch-down point).
  * Right side: `Jump` anchored in the bottom-right corner; contextual action pills (`Sit`, `Lie down`, `Turn on`) stack cleanly above it (primary action lowest, closest to thumb).
  * Stateful morphing: While seated/engaged, `Jump` morphs into `Stand up`, in-place transitions (`Lie down`) stay one tap away, and pushing the stick past `60%` exits smoothly.
* **Unified tap-to-use:** Tapping an object in the world routes through the exact same focus and thumb-zone action pipeline—never a separate world-space modal.
* **Perspective.** V1 stays in third person. First person is deferred to V2 or V3. Keep it out of V1 controls and tests. Check reach from the avatar even when zoomed out. A visual cutaway never grants access through a wall. See [camera and movement](docs/island-design.md#camera-and-movement).
* **Proximity.** Require manual approach. Taps outside reach do not move the player. Offer only valid local actions. Treat a short seat alignment after Sit as part of the animation. See the [couch case](docs/island-design.md#approach-and-use).
* **Responsive actions.** Keep Jump in one place through Jump, Flip and Boost. Use one contextual posture control and one transient expression picker instead of permanent action grids. Keep a visible way out of every stance. Preserve the left stick while the right thumb looks or acts.

### Build & Furnish Modes (Architectural & Tactile Editing)
* **Build camera and gesture ownership.** One finger dragging across the world orbits around the current work point. Two fingers moving together pan. Distance between them controls zoom around their midpoint. Translation and zoom can combine. Keep the optional 45° view snap at the edge. No Pan or Orbit tool. Avoid incidental rotation from a two-finger twist.
* **One gesture, one owner.** The following rules apply to touch. The hold delay and movement tolerance are starting values for device tests. Route events once, even when UI and canvas handlers coexist.

| Touch sequence | Owner and outcome |
| --- | --- |
| Press begins on a button, rail, catalog tile or explicit handle | That control owns the gesture. A drag outside its bounds never starts a world tap. Catalog placement is an explicit handoff to a preview. |
| First finger on Build canvas with Walls selected | Record the world point. Arm a roughly 400 ms timer. No geometry, history or save changes yet. |
| Drag exceeds a small tolerance, initially 8 CSS px, before the timer | Orbit immediately. Cancel the hold for this contact even if the finger stops again. |
| Still held at about 400 ms | Latch the snapped start, pulse the point once and show a ghost segment. Drag extends it. Release commits one valid, nonzero run as one edit. A hold without length makes no wall. |
| Release before hold without a drag | Resolve only a tap valid for the selected tool. With Walls, no accidental segment. Offer a visible **Two taps** alternative in Walls for picking start and end without a hold. |
| Second finger joins before or during the preview | Cancel the timer and discard uncommitted geometry. Start pan and pinch from the current view. Never convert the remaining finger into a wall, tap or orbit until all fingers lift. |
| Gesture is interrupted by lost capture, backgrounding or a mode switch | Cancel timers and uncommitted state, release capture and ignore late releases. No partial edit or history entry. |

Use this deliberate start for other drag-to-create tools where they conflict with orbit. Directly grabbed existing handles respond immediately. Select can use a quick tap for targeting. In Furnish, a selected item or handle can be dragged directly. Dragging unselected scenery or empty ground orbits. A styling tap picks a part only while Style is open. Keep direct mouse drawing, keyboard cancellation and accessible control alternatives. No artificial hold on every button.

* **Clean Build rail:** Limit the rail to construction tools (for example Walls, Openings, Stairs, Surfaces, Terrain and Select). Wall visibility (`Cutaway / Full / Down`) belongs in Top-Center next to `1F`, not in the tool rail.
* **Subtle grids & gizmos:**
  * Build grid: `18%–25%` opacity with radial fade around the active work area.
  * Furnish grid: Render a soft localized `3×3` grid *only* under the actively dragged item.
  * Transform gizmo: Thin `2px` crisp architectural ring with soft `15°` snapping; keep `Height (↕)` and `Scale (⤢)` chips outside the item's silhouette.
  * Live telemetry (`+0.45 m`, `115%`): Show in a transient floating pill with `font-variant-numeric: tabular-nums` *only while dragging*, then hide on release.
* **Choreographed transitions:** Smoothly tween the camera (`~380ms`, ease-out-cubic) between Play and Build/Furnish and keep the avatar clear of active gizmos.

### Catalog & Search (Visual-First)
* **Image-only full-bleed tiles:** Catalog cards MUST NOT render visible text labels. Players browse 3D assets visually.
  * Size: `1:1` square (`76px` mobile, `84px` desktop), `8px` gap, Zest medium radius (`12px`).
  * Padding: `0px` inner image padding (`width: 100%; height: 100%; object-fit: cover`) over a subtle neutral radial backdrop with a `1px` inset hairline border.
  * Accessibility: Always set `aria-label` to the item's display name; show the readable name in the Inspector header once selected.
* **Edge fade:** Thumbnail rails follow the global horizontal-rail rules in §6.
* **Collapse variants:** Represent multi-colorway assets as **one card** with tiny corner swatch dots (`5px`)—never duplicate cards for each color.

### Selected-Item Inspector & Light Studio
* **Default selected bar (max 2 rows):**
  * Row 1: `[← Catalog]` · Readable item name · Swatch dots (if applicable) · `[✓ Done]`
  * Row 2 uses Style or Light, Duplicate, More and a separated Delete. Move secondary actions into More before shrinking targets. With a light selected, keep part styling reachable via the header swatch.
* **Furniture editing.** Give Style a named entry or accessible swatches in the selected bar. More opens a replacement view for precise transforms, lock and grouping. Preserve one-tap entry to Light on fixtures. When a part is selected, show named parts and a swatch strip in place of the item bar. Hide transform handles until the player returns. Keep Size uniform and separate from Lift. Offer three-axis rotation one axis at a time.
* **Light Studio (in-place swap, `160ms` transition):**
  * Header: `[← Item Name]` · Segmented schedule (`Off | Night | On`) · `[☾]` Night Preview icon toggle (auto-reverts on exit).
  * Color row: Horizontally scrollable `28px` circular Zest `color-swatch` presets + final conic-ring custom color picker swatch.
  * Sliders: Custom Zest monochrome sliders for `Brightness` and `Glow` (`36px` minimum touch hit height, `4px` track, `18px` thumb, `tabular-nums` percentage readout). Dim to `0.4` opacity when schedule is `Off`.
  * Rigging row: Proper styled fixture pill (e.g., `[💡 Lamp ▾]`) + `[⊕ Anchor]`. Conditionally render `[Reset anchor]` *only* when modified. During anchor drag, collapse the panel to a single slim instruction banner with `[Reset]` and `[✓ Done]`.

### Landscaping on a phone

* **Separate paint, scatter and planting.** In Build → Terrain, Paint changes the ground and Greenery adds decorative plants. Furnish selects an individual tree for moving, seasonal appearance or color. Plant seed is an explicit gardening action. Keep growth controls off ordinary scenery.
* **Show the result before committing.** Use the [vegetation brush](docs/island-design.md#paint-ground-or-brush-in-a-grove) footprint and a stable preview. Protect the walking route and make skipped areas apparent. A stationary hold begins a stroke, an early drag orbits and a second contact cancels. Offer Tap to stamp. Undo once for the entire sweep.
* **Use one control pattern for invisible sources.** Give decorative effects the same temporary bounds, named list and active-floor editing as sound sources. Keep both sets of guides out of Play.


### Lighting and sound on a phone

* **Distinguish live use from editing.** A linked switch can recall a look immediately. For an ordinary object, expose Glow under Style. Reveal Light Studio from that part after glow is enabled. Keep Sit as the Play action on a luminous sofa. World Studio → Lighting (planned) lists existing groups and replaces that list with the selected group's presets. World Studio → Sky changes the island atmosphere. Keep device quality, flash consent and listening levels personal.
* **Reveal one decision at a time.** In Furnish, pick targets in the world, review names and floors in the same dock, then name the group. Highlight the included fixtures before saving. A room shortcut previews its members. Keep the individual fixture inspector out of the selection step. Never show a spreadsheet of bulbs and values.
* **Make invisible effects editable.** Use a temporary footprint and edge handles for a sound area. Provide a named list for sources hidden by geometry. Preview one sound with an obvious Stop action. Auditioning, moving the camera and dragging a boundary must never fire gameplay events. Leaving the tool restores the live mix and clears all guides.
* **Protect the view.** Preview sky changes against the actual horizon and glow on the actual surface. Keep the common controls and reset near the thumb. Replace the swatch row with exact entry only on request. A local graphics fallback must preserve the owner's authored setting.

### Media and shared actions

* **Frame the content in place.** For a [media surface](docs/island-design.md#media-surfaces), replace the selection bar with one source choice, then Fit or Fill on the object. Keep the frame visible above the dock. Offer explicit crop handles, a labeled focal-point reset and a visible way to stop the preview. A queue replaces the crop tools. Reveal reorder actions only for multiple clips.
* **Prepare on the device.** Accept supported full-resolution recordings. Show Preparing, Checking and Uploading separately. Offer Trim for excess duration. Preview the final compressed result and size before upload. On failure name the affected clip and offer a specific next action. Keep the old queue. No codec settings or silent original upload.
* **Preserve physical intent.** TVs and monitors start off and black. Dedicated media panels start green. Choose green for a TV in Furnish. A powered TV can offer Pause. A poster stays quiet. A seated player keeps Stand up within reach. A second occupant sees a free spot on the furniture and the ordinary Sit action. Never show another person's reservation controls. Let a temporary roleplay action replace its start button with Stop.


### Wardrobe (Character Studio)
Follow the [wardrobe dock specification](docs/wardrobe-design.md#the-bottom-dock) for the five sections, state transitions, short screens and thumbnail art. The four reference views must pass the [wardrobe tests](docs/wardrobe-design.md#playtests).

* **Browse.** Anchor Looks, Face, Hair, Body and Clothes along the thumb edge. Above them, use one pinned collection picker beside one thumbnail strip. Start at Clothes → Wearing. No dedicated grip row. Peek leaves only navigation. Library replaces Browse with a focused grid. Keep an accessible tap route to both.
* **Detail.** Selecting an alternative previews it without moving the strip. Edit replaces both rows with a subject, Back and the relevant actions. One selected property replaces the actions with its controls. Body uses one named proportion, value, slider and Reset at a time. Back restores the prior selection and scroll offset. Top-right Apply commits the draft. It reads Done when unchanged. Save outfit is a separate named snapshot.
* **Permanent base.** Panties are always equipped. Offer cut, color and pattern. No Remove. The outer Bottoms slot can be empty. A shirt replacing a dress never adds a bottom. Keep explicitly worn layers only. Preserve this across Undo, presets and reload.
* **Layer feedback.** Distinguish Wear together, Temporarily hidden and Replaced. Tapping a familiar alternative previews immediately. For an unexpected multi-item change, show the proposed outfit, affected pieces and a choice to keep the current outfit. Never flash an incomplete avatar. Preserve filters, scroll and dyes when moving between layers. Undo reverses a full swap.
* **Private try-on.** Use the same fit and dye preview at the Bazaar. A visitor can cancel without changing their appearance. Collect and Wear are separate actions. Keep paid or unavailable item prompts out of the core editing flow.
* **Garment dyeing.** Edit → Color replaces browsing. Put the active region and Original above a single swatch row. Name regions by their purpose, such as Trim. Never stack dyes over a garment carousel. Highlight the matching region in the scene and preview immediately.
* **Art direction.** Use lit, full-color thumbnails with one consistent crop per category, readable names and an inset check on selection. Show hair in the chosen color. Require [mid-poly hair](docs/wardrobe-design.md#mid-poly-hair-art-standard) on the local player, in the studio and in portraits. Never ship gray mannequin thumbnails or angular proxy hair.
* **Bounded cylindrical turntable rig:**
  * 1-finger horizontal drag = 360° inertial spin (`damping: ~0.92`).
  * 2-finger pinch = smooth zoom (`Full Body` ↔ `Face Macro`).
  * 1-finger vertical drag (when zoomed in) = vertical pan strictly clamped between `shoesY` and `crownY`.
  * Double-tap stage = smoothly resets yaw to `0°` and framing (DO NOT add a `Face forward` button).
* **Smart auto-framing.** Fit the visible subject between the actual HUD bounds, safe insets, keyboard and current sheet edge. History must never cover the eyes. Full-body framing includes hair and shoes. Reframe once on subject change, yield to touch instantly and preserve orientation when comparing items. A swatch change never moves the camera.
* **Right-edge floating stage buttons (max 3):** Lighting backdrop cycle, Pose/Expression reaction (no `Preview blink` radio pill), and contextual `Hide Hat` toggle (visible only in `Hair`).
* **Clean saving:** Use a Save outfit tile inside Looks → Saved. Preview the scope of an optional full look explicitly. Open naming only when needed. Cancel returns to the draft.

---

## 5. Mobile Viewport, Keyboard & Touch Ergonomics

* **Touch targets:** Interactive buttons must be `>= 40px × 40px` (`36px` minimum height for compact chips and slider hit zones) with `>= 8px` spacing between adjacent targets to prevent accidental mis-taps.
* **Single viewport source of truth:** NEVER combine `100dvh` / `interactive-widget=resizes-content` with a manual `window.innerHeight - visualViewport.height` JS offset—this double-offsets floating panels and creates a floating gap above mobile keyboards. Pick **one** mechanism and enforce it globally.
* **Flush keyboard docking:** When the virtual keyboard is open (`isKeyboardOpen === true`):
  * Snap the search dock `0px` flush to the keyboard top (`bottom: 0; left: 0; right: 0; margin: 0; border-radius: 16px 16px 0 0;`). Zero canvas sliver may appear below the dock.
  * Remove redundant trigger icons (hide the `🔍` toggle when the search input is already open; provide an inline clear `×` and collapse action).
  * Place the search input at the **bottom** of the dock (closest to the keyboard/thumbs) and the image results strip directly above it (closest to the 3D scene).

---

## 6. Motion, Feedback & State Hygiene

| Interaction | Duration & Easing | Behavior |
| :--- | :--- | :--- |
| Tap press / Focus exit | `80–90ms` ease-out | Tactile scale compression (`0.95`) or fast fade-out |
| Focus acquire / Panel swap | `120–160ms` ease-out | Subtle slide (`+6px`–`+8px`) + opacity cross-fade; zero layout jump |
| Camera mode / tab glide | `320–380ms` ease-out-cubic | Smoothly interpolates rig; cancels immediately on user pointer-down |
| Live scrubbing (sliders/swatches) | `0ms` (real-time frame update) | Coalesce continuous drags into **one** Undo history entry on pointer-up |

### Horizontal rails (scrollable tabs, mood cards, catalog tiles, chips, swatches, garment strips)
Attach `use:rail` (`src/lib/ui/rail.ts`) to **every** horizontally scrollable strip—including scrollable `z-tabs` bars, chip rails, swatch strips, and tile rows. Do not hand-roll masks, drag code, or rely on chevron scroll arrows (`‹`/`›`).
* **Flush and full-bleed:** The track reaches the panel edge (negative inline margin equal to the panel padding, mirrored as padding inside), so the first item lines up with the content around it.
* **Conditional edge fade:** `16px` fade on the left and/or right edge whenever options extend beyond that side—hidden when flush at an end. No native scrollbar and no `‹`/`›` arrow scroll buttons.
* **Mouse:** Normal vertical mouse wheel scrolls sideways (stopping propagation so the 3D camera behind the panel never zooms). Click-and-drag past a `5px` threshold scrolls 1:1 with a short coast and never activates the tab or item under the drag release. Touch scrolling stays native.

---

## 7. Hard Anti-Patterns (Never Ship These)

* ❌ Native browser blue range sliders, raw `<input type="color">` boxes, or Tailwind utility classes.
* ❌ Floating HTML popovers, catalog subtitles, or RTS ground rings over 3D objects in Play mode.
* ❌ `Pan`, `Orbit`, or `Preview` buttons inside construction toolbars, or `Face forward` buttons in Wardrobe.
* ❌ `Undo` / `Redo` placed anywhere outside Top-Center.
* ❌ Text filenames printed on catalog item tiles, or duplicate tiles for color variants.
* ❌ A standalone `Colors` tab detached from the items being colored.
* ❌ Inspectors taller than 2 rows by default, or permanently visible disabled `Reset` buttons.
* ❌ Exposed canvas gap beneath a floating dock when a mobile keyboard opens.
* ❌ Clipped avatars behind headers/sheets or non-interactive status pills (`Ready`).

---

## 8. Agent Pre-Flight Checklist

Before finishing any UI or interaction change, verify every item:

1. **Zest `2.0.0-rc.1` compliance:** Are all controls built from Zest primitives and tokens with zero native browser input styling?
2. **Spatial invariants:** Do Top-Left, Top-Center (`Undo/Redo`), Top-Right (single primary CTA), and Bottom Dock obey the locked zone map?
3. **Density check:** Is the default bottom bar `<= 2` rows with zero dead chrome, unbacked floating text, or permanently mounted forms?
4. **Visual-first check:** Are catalog tiles `1:1` full-bleed images with zero text labels and clean edge fades?
5. **Mobile & keyboard check:** At mobile portrait width (`390×844`) and with a virtual keyboard open, is there `0px` gap below the dock, zero text truncation on primary controls, and comfortable `>= 40px` tap targets?
6. **Camera & occlusion check:** Does camera movement work purely via gestures without stealing toolbar slots, and do 3D indicators respect wall occlusion and mode boundaries?
7. **Information architecture.** Can someone find the main action with one thumb, identify the affected object or part, cancel safely and return to the same state? Verify at 320 px, 390 × 844 and in landscape with large text and the keyboard. Confirm safe-area clearance on hardware. Record accidental edits and backtracking during the task.
8. **Mode isolation.** Try the same object in Play, Furnish and Style. Does only the intended action fire? Switch modes while a hold or asset load is pending. Verify no pointer release, selection, keyboard shortcut or callback leaks through.
9. **Gesture conflicts.** With Walls active, test a quick drag, a stationary hold followed by a drag, a second contact at 350 ms and one after the ghost appears. Only the valid completed wall creates an undo entry. Verify easy orbit, pan and pinch after each interruption.
10. **Review evidence.** Compare the old and new idle view, the busiest relevant state and the recovered view in the same scene. Note how many taps a frequent action took, whether the target stayed visible and whether a mistaken gesture wrote anything. Use touch, keyboard and reduced motion. Report unverified states honestly. Repeat after fixing any lost context, accidental commit, invisible exit or clipped action.
