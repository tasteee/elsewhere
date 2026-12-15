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

1. **The 3D world owns the screen:** Keep `>= 90%` of the viewport unobstructed in Play mode, `100%` in Photo mode, and `>= 60%` in Build, Furnish, and Wardrobe browsing states.
2. **Separate world signifiers from screen triggers:** The 3D scene communicates *what* is targeted (Fresnel rim highlight, character head-look IK, subtle anchor cue). Fixed thumb-zone HUD communicates *what you can do*. Never spawn floating HTML tooltip cards or multi-button modals on top of 3D objects.
3. **Progressive disclosure over density:** Default bottom bars MUST NEVER exceed **2 compact rows**. Deep parameter sets (such as Light Studio or Garment Dyeing) open as an **in-place sub-view** inside the same dock—never stacked drawers or sprawling 4-row panels.
4. **Properties live inside the subject:** Never create detached "Colors" or "Settings" junk-drawer tabs. Hair color lives in `Hair`; eye color lives in `Face`; garment dyes live inline on the equipped `Clothes` slot; prop finishes live on the selected prop or catalog card.
5. **Conditional chrome:** Hide controls that have no valid effect in the current state. Do not burn space on disabled `Reset` buttons when values are already at default.
6. **Zero dead chrome:** Never display non-interactive status pills (e.g., `Wardrobe · Ready`), catalog SKU subtitles during live play, or permanently mounted tutorial text footers. Hints MUST auto-retire after the player performs the action once.

---

## 3. Global Spatial Invariants (The 4 Locked Zones)

Muscle memory must transfer seamlessly across every mode. Controls NEVER wander between zones.

| Zone | Permanent Role | Play | Build | Furnish | Wardrobe |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Top-Left** | Spatial View / Mode | `[Map]` (`[← Back]` in map view) | Mode toggle (`Build \| Furnish`) | Mode toggle (`Build \| Furnish`) | `[←]` Back button |
| **Top-Center** | History & Structural View | *Empty* | `[Undo] [Redo]` · `[1F]` · `[Wall View]` | `[Undo] [Redo]` · `[1F]` · `[Wall View]` | `[Undo] [Redo]` |
| **Top-Right** | Atmosphere, Menu & Primary Commit | `[World]` · `[Photo]` · `[Menu]` · `[Build]` | `[World]` · `[Menu]` · `[Play]` | `[World]` · `[Menu]` · `[Play]` | `[Apply]` |
| **Bottom Dock** | Active Manipulation | Floating stick (L) + Action/Jump arc (R) | Architectural tool rail | Catalog drawer OR Selected-item bar | Collapsible 3-detent studio sheet |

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
* **Photo mode:** Suppress all HUD chrome, rim highlights, and world indicators unconditionally.

### Build & Furnish Modes (Architectural & Tactile Editing)
* **Camera is ALWAYS a gesture, never a tool:** NEVER put `Pan` or `Orbit` buttons in the bottom tool rail.
  * 2-finger drag = pan, 2-finger pinch = zoom, 2-finger twist = orbit (plus one compact edge `↻ 45°` snap button for one-handed thumb use).
  * 1-finger drag on empty ground = active Build tool (`Walls`, `Openings`, `Stairs`) OR pan camera (in `Select` / Furnish browse).
  * 1-finger drag on object = direct move.
* **Clean Build rail:** Limit the rail to true construction verbs (`Walls`, `Openings`, `Stairs`, `Surfaces`, `Select`). Wall visibility (`Cutaway / Full / Down`) belongs in Top-Center next to `1F`, not in the tool rail.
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
  * Row 2: Contextual primary toggle (e.g., `[● Light: Night ›]` with live color dot) · `[Duplicate]` · `[Delete]` (right-aligned muted crimson).
* **Light Studio (in-place swap, `160ms` transition):**
  * Header: `[← Item Name]` · Segmented schedule (`Off | Night | On`) · `[☾]` Night Preview icon toggle (auto-reverts on exit).
  * Color row: Horizontally scrollable `28px` circular Zest `color-swatch` presets + final conic-ring custom color picker swatch.
  * Sliders: Custom Zest monochrome sliders for `Brightness` and `Glow` (`36px` minimum touch hit height, `4px` track, `18px` thumb, `tabular-nums` percentage readout). Dim to `0.4` opacity when schedule is `Off`.
  * Rigging row: Proper styled fixture pill (e.g., `[💡 Lamp ▾]`) + `[⊕ Anchor]`. Conditionally render `[Reset anchor]` *only* when modified. During anchor drag, collapse the panel to a single slim instruction banner with `[Reset]` and `[✓ Done]`.

### Wardrobe (Character Studio)
* **5-pillar IA:** `Looks` (`Presets | Saved`), `Face` (`Eyes | Features | Skin`), `Hair` (`Style | Fringe | Color`), `Body`, `Clothes` (`Tops | Bottoms | Shoes | Gloves | Extras`).
* **Inline garment dyeing:** Inside `Clothes`, render a single-row Dye Bar for the equipped slot (`[● Ink] [● Bubblegum] [● Silver] [↺]`) directly above the item strip. Tapping a channel swaps the strip into swatches and briefly flashes (`180ms`) the targeted mesh zone on the character.
* **Bounded cylindrical turntable rig:**
  * 1-finger horizontal drag = 360° inertial spin (`damping: ~0.92`).
  * 2-finger pinch = smooth zoom (`Full Body` ↔ `Face Macro`).
  * 1-finger vertical drag (when zoomed in) = vertical pan strictly clamped between `shoesY` and `crownY`.
  * Double-tap stage = smoothly resets yaw to `0°` and framing (DO NOT add a `Face forward` button).
* **Smart auto-framing:** Switching tabs smoothly glides the camera (`320ms`) to frame the edited area (centered within the *visible viewport above the sheet*), yielding immediately on any manual touch.
* **Right-edge floating stage buttons (max 3):** Lighting backdrop cycle, Pose/Expression reaction (no `Preview blink` radio pill), and contextual `Hide Hat` toggle (visible only in `Hair`).
* **Clean saving:** Use a `+ Save Current` tile inside `Looks → Saved` rather than a permanently mounted text input field.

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

### Horizontal rails (mood cards, catalog tiles, chips, swatches, garment strips)
Attach `use:rail` (`src/lib/ui/rail.ts`) to every horizontal strip; do not hand-roll masks or drag code.
* **Flush and full-bleed:** The track reaches the panel edge (negative inline margin equal to the panel padding, mirrored as padding inside), so the first item lines up with the content around it.
* **Conditional fade:** `16px`, only on an edge with hidden content. No native scrollbar.
* **Mouse:** Click-and-drag past a `5px` threshold with a short coast, never selecting the item under a drag release. The wheel scrolls sideways. Touch scrolling stays native.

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
6. **Camera & occlusion check:** Does camera movement work purely via gestures without stealing toolbar slots, and do 3D indicators respect wall occlusion and `Photo` mode suppression?
