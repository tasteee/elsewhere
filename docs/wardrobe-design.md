# Wardrobe design for Elsewhere

[Roadmap](../ROADMAP.md#32-personalize-the-player) · [Island plan](island-design.md) · [Mobile standards](../DESIGN.md) · [Creator workflow](wearable-creation.md)

**Agreed direction.** Keep each player's wardrobe across islands, permit compatible layering, support named outfits and full looks, and require mid-poly hair. Panties are a permanent customizable base. A shirt replacing a dress never selects an outer bottom. The [engineering record](avatar-wardrobe.md) describes earlier implementation work. The dock layout below is the design target. Tune measurements through phone tests.

**The moment to get right.** At a seaside bazaar, try a short necklace over a favorite dress. The scarf covers it. Temporarily lift the scarf in the preview, collect the necklace, choose Wear now and go home. At a different dresser, change the dress to a tee. Your chosen panties remain, the outer Bottoms slot stays empty and the new necklace is right where you expect it.

[Bottom dock](#the-bottom-dock) · [Permanent base](#permanent-base-and-optional-bottoms) · [Clothing combinations](#clothing-combinations) · [Accessory limits](#accessory-limits) · [Dyes](#color-and-materials) · [Face and body](#face-and-body) · [Hair](#hair) · [Outfits](#saved-outfits) · [Collecting](#collecting-on-another-island) · [Playtests](#playtests)

## A fitting room on a phone

1. Walk up to any usable dresser, then choose **Change outfit**. The dresser opens the player's own collection. It never contains a copy of the profile. Give a first-time player access through character creation before they own furniture.
2. Open a private draft on **Clothes → Wearing**. Include hidden pieces in the list. **Looks** opens saved outfits. **Clothes** includes accessories. Keep **Hair**, **Face** and **Body** easy to find. Use one collection picker beside the thumbnails and a single destination row. Replace them with the active controls for a specific item. Keep search, favorites, collected items and filters inside browsing.
3. Tap a sleeve or the corresponding entry in Wearing. If several garments overlap, show a short list in outer-to-inner order. A named list always reaches small jewelry, hidden items and the far ear. Never make a player tap a tiny mesh precisely. Center the selected part above the dock. Keep left and right labels relative to the avatar.
4. Tap a piece to try it. Show the actual result on the avatar, including the layers that remain equipped. For an ordinary replacement, a short contextual line with Undo is enough. For a conflict that changes other slots, show the proposed result with **Use combination** and **Keep current** in the same dock. One decision equals one undo. No repeated popups.
5. Spin, zoom and compare front, side, back, sitting and movement. Offer neutral lighting to judge dye and the island lighting to judge the result. Preview-only changes such as hiding a hat or lifting a scarf never enter a save. Restore the last category, search, selection and scroll position after every detail view.
6. **Apply** commits the entire resolved appearance once. Other players see the previous outfit until the new one is ready. Cancel restores exactly what was worn at entry. Back first closes the keyboard, then detail, then the draft. If a load fails, the last complete appearance stays visible. An interrupted save keeps a retryable draft.

## The bottom dock

**Design goal.** The player looks at the character to decide what looks good. Their thumb should be able to find the next control without covering that character. Keep the soft studio backdrop, grounded shadow, Back at top left, Undo and Redo at top center, and **Apply** at top right. Apply commits the whole wardrobe draft. It reads **Done** when nothing has changed. It stays in the same place across all five sections.

The reference screens show four problems to fix together. Clothes stacks a handle, main navigation, categories, dye options and garment cards until the stage loses more than half its height. The zoomed face sits behind history controls. Hair thumbnails are gray and their names are cut off. Body shows several nearly identical tracks with no clear current value. Use the following layout for the replacement.

### Two rows at rest

**One dark Zest surface.** Put the five stable destinations at the thumb edge. Immediately above them, show the choices for the current task. The first control on the choice row names the current collection and opens its alternatives. It stays still while the item strip scrolls. A small chevron gives the collection picker a visible affordance. No separate handle band, subgroup tabs or permanent dye bar.

Illustrative row order on a portrait phone, from the stage down to the home indicator. Brackets denote targets, not boxes to draw. Each pair is a different state of the same dock.

```text
Browse
[Bottoms ▾]  [Track ✓] [Muse] [Rebel] …
[Looks] [Face] [Hair] [Body] [Clothes]

Edit Track
[Back]       Track shorts       [Color]
[Change]     [Pattern]          [Remove]

Dye
[Back]        Trim ▾          [Original]
[Mint ✓] [Ink] [Gold] [Recent] [Custom]

Adjust shoulders
[Back]      Shoulder width      [Reset]
[−] ──────────●─────── [+]       [+12]
```

- **Browse.** Start on Clothes → Wearing. One tap on Hair, Looks, Face or Body shows immediately useful choices. Keep these destinations in the same order and place while browsing. Tap the active destination to toggle Peek and Browse. Give the control an accessible expanded state. The first tile can read Wearing, Bottoms, Styles or Saved. Tapping it replaces the strip with a named category picker. Selecting a category returns to its items. No sideways hunt through an alphabet of tiny tabs.
- **Try.** A thumbnail tap changes the draft in place and keeps siblings available for comparison. Show an inset selection ring and a check. The selected item has a visible **Edit** action in its caption area, with its full name announced to assistive technology. Tapping the worn item on the character also opens Edit. A second tap never silently removes an item. Hide unavailable actions and give the selected name the extra space.
- **Focus.** Editing the selected piece replaces both rows. Back returns one level and restores the exact collection, scroll position and focus. Name the edited region by what it is, such as Cuff, rather than its current color. The color row replaces the garment rail. The pattern picker works the same way. Never show tiles, channels, swatches and category buttons together.
- **Adjust.** The value button opens precise entry. Each drag previews continuously and commits one undo on release. Back from a detail view keeps its draft changes. A canceled drag restores the previous value. A pending conflict or unaccepted numeric entry cancels before navigating back. The top-left Back follows the same sequence, then offers to discard a changed wardrobe at the root. No nested Done buttons.
- **Recover.** Undo restores the full previous selection, fit and dyes together. Keep the scroll anchor stable even if a load finishes late. A brief local message can explain an unexpected swap. A routine color change needs no toast. If a new asset fails, keep the last rendered appearance and show Retry only by the failed item.

### Browse more without losing the model

Use three intentional positions for the same sheet. **Peek** keeps only the five destinations for a clean inspection. **Browse** is the default above. **Library** replaces Browse with a searchable grid and a compact heading for one category. Open it with **See all** in the category picker or an upward pull on the sheet edge. Provide a visible collapse control and a tap equivalent for Peek. Keep a short grip within the surface padding. Never charge a whole row for it.

- In Library, reveal favorites, collected items and search on demand. Start with three useful columns on a narrow phone. Grow columns on wider displays. A tap previews. **Back** returns to the same browse strip with the selected item in view. Reopening Library remembers the prior filter and location. Grid scroll owns vertical movement until the top edge. Dragging the sheet edge moves the sheet.
- Design at 390 × 844 CSS pixels first. Start with a 48 px destination row, a roughly 88–104 px thumbnail row and compact padding. Reserve the device's bottom inset once. Aim for at least three whole choices beside the picker at 390 px and two at 320 px. Keep text readable at large system sizes. If labels cannot fit, use an icon plus a named section picker or a shorter localized label with a complete accessible name. Never clip a caption or primary action.
- At least 60% of the viewport must stay clear during ordinary browsing, counting the HUD and safe areas. An expanded search may use more space temporarily. On a short landscape display, move choices into a compact side panel beside the stage before the bottom sheet crowds the model. Preserve control order, state and gesture ownership. On a wide tablet cap tile size and add visible options instead of stretching controls across the screen.
- Derive the usable stage from the actual top controls, side controls, keyboard and moving sheet bounds. Fit the character's projected bounds into that region with padding. Show the crown and shoes in full-body view. In Hair include the entire silhouette, including a tall bun and long tips. In Face keep eyes clear of Undo. In Shoes include the heels. In Clothes show the hem and neighboring layers. Suppress unrelated stage buttons before shrinking the subject.
- Follow the sheet while it moves, settle once and preserve manual rotation. A new drag interrupts the camera glide immediately. Never reframe for a swatch change. Preserve the player's zoom across adjacent items when it still fits. Back restores the previous framing. Use the existing 120–160 ms control transition and roughly 320 ms camera glide. Reduced motion removes the glide and inertia.

### What each section should feel like

| Destination | First choice | Go deeper only on intent |
| --- | --- | --- |
| Looks | Saved or starter outfits shown head to toe | Preview the outfit on the player's own body. Put **Include hair** inside save options. A full look clearly lists changes to face, skin and body. Keep garment colors with the outfit. Remove the ambiguous “Include hair & colors” browse toggle. |
| Face | Eyes, brows, features, skin and makeup | Show shape choices on this face. Edit iris color or one named adjustment at a time. A temporary glasses preview restores them on exit. |
| Hair | Full-color cuts in the current hair color | Show fringe only when supported. Use the selected style's detail view for roots, lengths and tips. Compare the back of two cuts without snapping to the front. |
| Body | Named groups such as Build, Torso, Legs and Head | Choose a proportion, then show one slider, a neutral mark, value, step buttons and Reset. Preview changes through the current outfit. Keep the body region fully visible. |
| Clothes | Wearing, including items beneath other layers | Choose a named category or tap the avatar. Distinguish active, temporarily hidden and incompatible items. Edit cut, pattern and dyes only where supported. |

**Thumbnail art direction.** Let the item fill one well-lit tile with a consistent camera, scale, neutral background and contact shadow. Remove the card inside a card. Use complete silhouettes for Looks, a consistent waist-to-hem crop for Bottoms and a three-quarter head for Hair. A rear-angle inset is useful only for a back-defined style. Never use a gray modeling proxy as final art. Render or cache previews for visible items first. Reserve tile dimensions while loading. Keep the last valid preview until the new one is ready. Preserve the selected item's location when colors change.

**Motion and input.** Keep a stationary target under the thumb as previews load. A horizontal swipe over thumbnails scrolls without applying the item touched first. A slider owns its drag through release. A touch starting on the stage turns the avatar. A second contact cannot commit a dye or change tabs. Respect the game’s 44 px preferred thumb targets, 8 px separation, clear focus, contrast and reduced-motion settings. Use a restrained selection sound or haptic only on an accepted change.

**One-handed proof.** From a selected pair of shorts, tap Edit → Color → a swatch to change the default region. Switch the region to Trim without leaving Color. Back twice to compare another pair, then Undo. The same item, filter, tint, scroll position and stage framing should be easy to recognize. Repeat with a long translated name, one thumb and screen magnification. A keyboard or screen-reader user must reach the same destinations without swiping the stage.

## Clothing combinations

**A dress counts as a complete outfit.** That answers whether the avatar is dressed. A separate question decides whether a specific pair of trousers fits under the skirt. Keep those two decisions independent.

### Permanent base and optional bottoms

**Panties always remain equipped.** The outer Bottoms slot may be empty. Choosing a shirt in place of a dress changes the main garment. It never fetches an old skirt, jeans or default shorts. An already equipped pair of jeans intentionally layered under the dress stays equipped. Preserve hosiery, shoes, accessories and the chosen base. One Undo restores the previous dress and all its selections.

- **Clothes → Underwear → Panties** opens Cut, Color and Pattern. Choose a fitted cut, dye the fabric and trim independently where supported, then pick a print or Solid. Support pattern scale and color where the art permits. Preview cut and print on the item tile when covered. Never automatically take off outer clothing to show a change.
- Show the base in Wearing even under a dress. Offer **Change** and **Reset style**, never Remove, None or a toggle that clears the base. Switching cuts preserves compatible colors and pattern choices. A failed swap leaves the previous base in place. Every cut must fit the supported body range. Make **Remove bottoms** available on an actual outer garment.
- A saved outfit can intentionally have no outer bottom. Applying it clears any currently worn outer bottom, even at another dresser. Preserve the selected underwear style with the outfit. A missing requested asset is a different case from an intentionally empty slot. Preserve its reference for repair. Use a built-in fitted base if the selected base is unavailable. Preview missing garments before replacing a worn look.
- A dress, costume, creator asset or body change cannot delete the underlying base. Verified masks may hide covered geometry only while an opaque garment covers it. Resolve and display the next complete state in one step.


### Three outcomes the player can understand

- **Wear together.** Both pieces are selected and visible where they fit. Skinny jeans can show under a flared dress. A short necklace can show inside an open collar.
- **Keep underneath.** A covering item can temporarily hide all or part of another piece. Keep its identity, placement and colors in Wearing. Show “Hidden by boots” or “Under helmet” beside it. Removing the cover reveals the same piece. Explicitly removing the hidden piece cancels its return.
- **Replace.** Two tees compete for the same position. The newly chosen tee takes that position and the previous one leaves the outfit. Undo restores it. An occupied slot never picks a random victim. For multiple destinations, choose one explicitly.

**Invalid fit is different from being covered.** Where clipping cannot be fixed by an authored variant, tuck or safe mask, preview a valid alternative. If no valid combination exists, leave the current outfit intact and explain which piece conflicts. Never resize the body in response to a clothing selection.

### What happens when I choose this?

| Already wearing | I choose | Proposed result |
| --- | --- | --- |
| Tee and skirt | Ordinary dress | Replace both separates with the dress. Keep the permanent base and compatible hosiery, footwear and accessories. Undo returns both separates. |
| Flared dress | Slim jeans | Keep the dress and wear the compatible jeans underneath. These jeans are actively equipped. |
| Fitted dress | Wide jeans | Show the jeans with the last compatible top. “Switch to jeans and your cream tee?” Keep the dress until accepted. |
| Ordinary dress | T-shirt | Replace the dress with the shirt. Keep the chosen panties. Leave outer Bottoms empty. No automatic shorts, suggestions or extra confirmation. |
| Ordinary dress | Skirt or shorts | Replace the dress and restore the remembered compatible top, otherwise a plain tee. A separate bottom never overwrites a top that still fits. |
| Pinafore or slip marked for layering | Fitted tee | Offer **Wear underneath** when tested. Keep **Replace dress** available. A regular dress defaults to replacement. |
| Tee and jeans | Flared dress | Default to the dress alone over the base. Offer **Keep jeans under dress** when compatible. Only that explicit choice keeps the jeans equipped. |
| Dress and intentional under-jeans | Remove jeans | Return to the dress alone. Choosing a tee next leaves outer Bottoms empty. |
| Dress | Open jacket | Keep both. A closed coat can hide the bodice without canceling the dress. |
| Jeans, socks and boots | Shorts | Keep the boots and socks. Reveal any sock or hosiery regions the shorter hem exposes. |
| Two-piece outfit | One-piece costume | Preview all affected positions together. Keep compatible accessories. Removing the costume restores the prior outfit except for deliberate changes made since. |
| Several items | Outfit bundle | Show the included pieces and any replacements. **Wear set** is one change. Each separable piece can be edited afterward. |

**Replacement and visibility are separate.** A replaced bottom can return through Undo, a deliberate selection or a saved outfit. It cannot come back just because a dress was removed. For the reverse transition from a dress to a skirt or trousers, preserve the previously chosen compatible top or offer a plain tee. That top preference never fills Bottoms.

### How to decide what fits

1. Record the player's requested pieces and the last valid outfit. Every item declares occupied positions, required coverage, visible regions, allowed neighboring layers, available fitted variants and supported body controls. Categories are for finding things. Never infer compatibility from a title like “dress” or “mask”.
2. Resolve the selected position and any explicit choice first. A one-piece outfit is an alternative to the main separates. It can permit a fitted under-top or under-bottom. Model a coat, belt, gloves, hosiery and shoes independently. A bundled costume lists its individual pieces. A single mesh costume declares every occupied position.
3. Apply known fits, including tucked hair, short trouser cuffs inside boots and sleeves beneath gloves. Evaluate coverage from the outside in. Hide only fully covered regions with verified masks. A sheer fabric cannot safely hide the body or replace an opaque fallback. A full hidden item must fit again before it reappears.
4. If a requested combination still conflicts, offer the smallest understandable change. Prefer a fitted variant, then reversible hiding, then an explicit swap. Never silently remove several accessories. Resolve the same requested set and explicit choices the same way after reload, on another device and for visitors.
5. Recompute from the selected set whenever a blocker changes. If a hood and helmet both hide an earring, removing just the hood leaves the earring hidden. If the player changed the earring underneath, show the new one when both covers leave. Avoid blindly restoring a snapshot over later choices.
6. Check coverage, fit, missing items and ownership before applying. Only a complete look becomes visible. Keep requested items separate from temporary display fallbacks. Close the fitting room or change categories during a slow download without letting a late response overwrite a newer decision.

## Accessory limits

Start with a few predictable places for each type. Keep a visible **Add another** only where there is room. When full, show the occupied positions and ask which one to replace. Use these capacities for the first fit and usability pass.

| Family | Starting capacity | Compatibility and restoration |
| --- | --- | --- |
| Bra or undershirt, panties | One base top and one permanent base bottom | Edit independently. Panties always stay equipped, with customizable cut, color and pattern. |
| Tee, shirt, sweater | One main top, one outer jacket or coat | Offer a fitted inner shirt only where the outer piece supports it. Hood up can hide a hat. |
| Pants, jeans, shorts, skirt | Zero or one main bottom | An overskirt or skirt over leggings needs an approved layered fit. Dresses follow the table above. |
| Tights, fishnets, socks | One of each, in that order from skin outward | All three coexist. Tights provide color underneath the mesh. Socks cover the ankle portion. Boots and pant legs hide only covered lengths. |
| Shoes, boots | One pair | Keep hosiery. Use a boot tuck or warn about incompatible flares. |
| Gloves, handwear | One pair | Long gloves may cover bracelets. Compatible cuffs can sit above them. |
| Hat, helmet | One headpiece | Use a tucked hair version. Hide covered hair sections only. Return to the exact original style after removal. |
| Scarf | One | Can cover chains, a collar or the lower edge of a mask. Offer a tucked scarf if supplied. |
| Shades, glasses, goggles | One eye accessory | A lower-face mask leaves glasses in place. A full visor covering the eyes temporarily hides them. A rigid clash needs an alternative or explicit swap. |
| Mask | One face piece | Specify lower face, eyes or full face. Half masks and frames coexist only if their bridge and temples fit. |
| Earrings | Three anchors per ear, six total | Lower lobe, upper lobe and helix on each side. Pair by default. Unlink for asymmetry. A single ear cuff can occupy two anchors. Preview both sides before replacing a pair. |
| Necklaces | Three lengths | Choker, short and long. One per length. A layered chain set occupies the lengths it uses. Scarves hide covered sections. |
| Bracelets | Three positions per wrist | Left and right independent. A watch or wide cuff can span neighboring positions. Offer **Mirror** if the item supports it. |
| Belt, back accessory | One each | Test against the waistline and hair. A backpack can request a long-hair variant. |

**Example.** Put on plum tights, black fishnets, cream socks and tall boots. The sock item stays selected even when its cuff disappears. Replacing the boots with low shoes reveals the cream cuff. Changing the tights to blue affects neither the net lines nor the socks. This should work without dragging layers into order.

## Color and materials

- Choose **Color** on the worn piece. Name the actual regions, such as Fabric, Piping, Buttons and Buckle. Highlight the selected region with a quiet outline and name. Start with authored swatches, recent colors and personal palettes. Offer a color picker, hex entry and an eyedropper for another garment's chosen color.
- Let players link matching regions intentionally. A gold chain can match the buckle without changing every metal in the outfit. Unlink retains the last visible value. Preview continuously, accept a whole drag as one undo and allow **Original** for one region or the item.
- Preserve authored fabric texture, line work, roughness and transparency. A dye mask controls which pixels change. Do not promise accurate recoloring for a baked multicolor region. Offer only verified finishes. Make names and selected marks readable without relying on hue.
- Give each worn instance its own overrides. Two earrings from the same item can differ. A saved outfit, another avatar, a catalog thumbnail and the original item remain untouched. Compare in neutral light and under the island's actual green sun before applying.

## Face and body

**Start with a silhouette the player likes.** Offer varied starting points that are still fully editable. Never tie clothing, hair, voice or animation availability to a body preset. Use plain labels and equal-quality previews across the range. Let players compare against the draft they started with.

| Area | First view | Fine adjustments |
| --- | --- | --- |
| Eyes | Shape thumbnails on this face and a linked iris color | Size, spacing, height, tilt, lid openness, iris size and separate left and right colors. Keep blinking and gaze aligned. |
| Face | Head outline, brows, nose, mouth and skin | Jaw, cheek fullness, chin, facial proportions, ear shape, skin undertone, freckles and makeup. Keep earrings and glasses attached. |
| Body | Stature, fullness, build and proportions | Height, weight or fullness, shoulder width, bust or chest size, waist, hip width, torso and leg proportions, head size. Move one control at a time with a neutral marker, precise value and reset. |
| Hair | Style and color | Compatible fringe, roots, main color, tips and streaks where authored. Preview with and without headwear. |

**Color the eyes directly.** Face → Eyes → Shape previews a few eye shapes on the player's own face. Color starts linked. Unlink and choose Left or Right for different irises. Relinking previews which color both eyes will take. A shape change leaves color untouched. Offer a temporary view without shades. Restore the shades on exit. Reset shape and reset color independently.

**Use body controls without guessing.** Body → Torso → Hips moves the camera to include the waist and knees. The selected slider replaces the thumbnail strip. Give each control a readable name and a relative value, with the starting shape at the center. Let players type the value or tap step buttons. Provide a clothed comparison preview in a fitted neutral outfit when a costume obscures the change. It never replaces what they own or wear.

**Fit is the hard requirement.** Test every control across several silhouettes, then combinations. A slider updates the avatar, skin coverage, clothes and accessory anchors together. Keep the previous dressed model until the next one is ready. Never force a body change to rescue one garment. Flag a creator item that fails and offer to keep adjusting the body with a suggested clothing replacement.

**Height needs its own trial.** Start with a modest visual range. Recheck foot placement, stairs, seat height, hand targets, jump clearance and the follow camera. Keep gameplay reach and movement fair. Test doorways, low roofs and two occupants on a swing before settling endpoints. Defer a slider that breaks fitting or movement.

## Hair

**Current collection.** The [studio manifest](../public/avatars/v1/hair/manifest.json) includes Petal Pixie, Halo Afro, Box Braids, Bell Bob, Bare head and two modular fronts. Count the four cuts toward the pilot after fit and art review. [Headwear handling](../src/lib/engine/avatars/hair.js) currently falls back to the headpiece’s preset pairing. Retain the stored selection while testing true tucked variants.

**Launch target of 36 distinct mid-poly silhouettes plus a shaved or bare-head option.** Count each cut once regardless of colorways, flipped copies or hat variants. Prototype 12 varied styles first to validate fitting and representation. Expand to 36 after movement, cost and silhouette checks. Use three preview angles because rear volume matters.

| Design brief | Target |
| --- | ---: |
| Crops, fades, pixies and short cuts | 6 |
| Bobs, shags and shoulder-length styles | 5 |
| Long straight and wavy styles | 5 |
| Curls, coils and natural volume across lengths | 6 |
| Braids, twists and locs across lengths | 6 |
| Buns, puffs, ponytails and other tied styles | 5 |
| Asymmetric, sculptural and fantasy styles | 3 |

These are planning buckets. Produce varied textures and hairlines across the whole collection. Review coverage of short, medium, long and tied silhouettes for straight, wavy, curly and coily hair. A handful of recolors does not fill a missing silhouette.

**One library, specialized fit.** Browse hair alongside its compatible fringes, optional pieces and dye regions. Use the same acquisition, versioning, favorites, preview and creator tools as clothing. A close crop may only need a head fitting. Long braids need neck and shoulder checks. A hat can request a tucked version. Preserve the hairstyle and its dyes underneath. If no version fits, preview a replacement or cancel.

### Mid-poly hair art standard

**Mid-poly hair is required.** Apply this to the player model, wardrobe close-ups, item portraits, starter styles, fitted variants under hats and approved creator hair. Preserve the stylized proportions of the face. Avoid the flat helmet shape and sharp planar bands visible on the reference fringe.

- **Build the silhouette first.** Give the crown, part, hairline, ears, fringe and tips a clean contour from the front, profile, rear and three-quarter view. Give curves enough segments to stay round while rotating at maximum wardrobe zoom. Use overlapping locks with thickness and tapered ends. Design braids, locs, waves and coils around their own shapes.
- **Make the lighting travel smoothly.** Use intentional normals and smooth shading along each lock, controlled creases at partings and soft highlights following the flow. Avoid a bright painted stripe, a faceted staircase across the forehead and glossy plastic on every style. Check dark hair against dark UI and pale hair against bright sky.
- **Fit in motion.** Test short, long, tightly curled and tied styles through full head turns, blinking, hats, glasses, scarves, shoulders, sitting and jumping. Hair should meet the scalp, clear the eyes and avoid visible holes when a hat comes off. Preserve dyes when swapping in a tucked variant.
- **Spend geometry where players can see it.** Simplify hidden interiors, combine materials and limit transparent overdraw first. Distance reductions for remote characters must preserve the silhouette at actual viewing size. Never use a coarse distant model for the local player or portraits. Set numeric budgets after measuring the twelve-style pilot with full outfits on phones.
- **Review gate.** Capture the same cut at thumbnail size, maximum zoom and ordinary third-person distance. Slowly turn it through 360° under neutral, sunset and colored room light. Reject visible crown facets, broken hairlines, abrupt highlights, scalp leaks, shivering edges or an obvious jump between detail levels. Compare the same camera path on Low and High.

## Saved outfits

**A named outfit belongs to the player.** It is available at every dresser on every island where wardrobe access is permitted. Changing or deleting a dresser never removes its owner's or visitor's outfits. A fresh player can save immediately without first creating an island.

- **Save outfit** captures clothing, footwear, accessories, underlying selections, dyes, intentional layering choices, underwear style and the explicit empty or occupied Bottoms slot. Default to preserving the wearer's current body, face, skin and hair. Offer **Include hair** as an explicit option.
- **Save full look** also captures hair, face, eyes, skin and body. Label this scope and preview the changes clearly. Nobody changes their face by choosing a pair of jeans.
- Name, thumbnail, favorite, duplicate, rename, update and delete. **Save as new** is the default from a modified preset. Changing the current jacket never rewrites a named outfit. Deleting a preset leaves collected items and the currently worn outfit intact.
- Edit at a dresser. Offer an optional favorites shortcut from the player's existing menu for quick changes in Play. Preview the selected favorite, confirm Wear and offer Undo. Never add a permanent row of outfit buttons or open the editor from an ordinary world tap.
- Stage preset edits with the draft. Apply saves the intended updates and equips the final appearance. Cancel discards draft edits, including unsaved presets. **Collect** is a separate library action and survives canceling a try-on. A signed-in profile syncs across devices. A local guest sees where their changes live. Keep the profile separate from island saves and backups.
- Pin item IDs, versions, intended attachment positions, region keys and overrides. Keep temporary previews, render meshes and cached downloads out of the profile. If an asset disappears, label it, keep the original reference for repair, offer a compatible substitute and never overwrite the saved preset automatically.

## Collecting on another island

1. A creator chooses which approved clothing, hair or accessories to list. Visitors can browse the [Bazaar](island-design.md#bazaar) from the stall or destination menu. Seeing a piece on someone gives no rights to it. Offer **Find this item** only for an opted-in public listing.
2. **Try on** clones the visitor's current outfit into a private preview. Compare, inspect dye regions, check the creator and version, then rotate or sit. Disclose which pieces would change. A visitor can try a jacket without adopting the seller's face, colors or proportions.
3. **Collect** adds the approved item to the account once. Retain the collection receipt through a reconnect, avoid duplicates and show **In wardrobe** on return. It never equips automatically. **Wear now** is a separate deliberate action. The library's Collected filter finds it at any dresser.
4. For an ensemble, show collected, available and unavailable pieces separately. Collect only eligible pieces. A shared preset references its items. It cannot copy a private asset or bypass rights. A creator cannot relist someone else's work merely by dyeing it.
5. If a listing closes, honor existing grants where allowed. If rights or safety require removal, use an approved fallback and keep the outfit repairable. A failed download keeps the last working draft visible. An intentionally empty outer Bottoms slot is a valid look. Use a lightweight complete representation for distant visitors and load verified details on demand.

## Playtests

| Case | Expected outcome |
| --- | --- |
| Skirt → dress → tee at a different dresser | Change the base cut, color and pattern first. The skirt stays off. No replacement shorts. Save, reload and reopen at another dresser. Outer Bottoms stays empty with the chosen base. Test Undo and Redo before Apply. |
| Clear all outer layers | No path removes the base, including a second tap, replace, preset, undo, invalid import or asset failure. A missing base resolves to a fitted local base. |
| Browsing Looks, Hair, Body and Clothes | Compare the four reference states at a square viewport and on narrow phones. No clipped labels, gray proxies, stacked control rows, cropped full-body shoes or history buttons across the eyes. |
| Hair quality | Review the [mid-poly hair checks](#mid-poly-hair-art-standard) in the editor and during play with both high-volume and close-fitting styles. |
| Dress → compatible jeans → tee | Keep both layers first, then show the tee with those jeans. Undo once to return to the layered dress. |
| Dress → incompatible jeans → cancel | No change to the outfit, active layers or undo history. |
| Tights + fishnets + socks + boots | Change the tights, remove the boots and see the original sock cuff. No flicker at distance. |
| Mask + shades + hat | Try a lower mask, then a full visor. Change the hidden glasses. Remove the visor and recover the new glasses. |
| Full ear and wrist | Replace one left stud without changing the right. A wide cuff previews every affected position. |
| Body change with a fitted outfit | Move, sit, jump and blink at combined extremes. Hair, glasses, clothing and feet stay aligned. |
| Shared item, two outfits | Recolor the coat in one without changing the other. Wear the outfit on a different body. Only a full look changes the body. |
| Visit → try → collect → cancel | The worn appearance is unchanged. The piece is available once at home. Test a withdrawn version and a failed download. |
| Narrow phone and interruption | At 320 px and 390 px, change a small earring by name, open the keyboard, rotate the avatar, discard and reopen. No lost place, late asset swap or input leaking into Play. |

## Choices still to settle

| Choice | Starting recommendation | What would change it |
| --- | --- | --- |
| How does the new dock perform on a short phone? | Prioritize the active subject and two browse rows. | Test all five sections with long labels and the keyboard. Adjust dimensions before shrinking targets. |
| What needs to be available on day one? | Validate a diverse first dozen hairstyles and the difficult layering combinations before scaling. | Let playtests identify missing silhouettes, fit gaps and the limits of the slowest supported phone. |


## Release decisions

**Solo candidate.** Prove the dressed transition, ordinary layer combinations, coloring, body fit, presets and multiple dressers on one account. Start with a supported subset and measure peak memory, skinning, texture cost, draw calls and time to first complete outfit on phones. Never reduce a saved outfit's pieces to meet a device limit. Prefer combined thin layers, lower-detail meshes and simpler secondary motion.

**With visits and the Bazaar.** Try on, collect, display approved outfits to other players and recover from unavailable items. Start with a curated library. Private custom clothing, hair and accessories use the proposed [V2 Blender workflow](wearable-creation.md). Creator publishing follows private fitting and review. No scripting dependency.
