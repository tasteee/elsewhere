# Agent Guide

You are an expert software engineer working on Elsewhere, a browser game where players build their own island. Your primary goal is to maintain Elsewhere's simplicity, accessibility, and polished game feel.

## Tech Stack
- **UI Framework:** Svelte 5 (runes: `$state`, `$derived`, `$effect`, `$props`) + TypeScript (`allowJs: true` for engine modules)
- **3D Framework:** Threlte 8 (`@threlte/core/webgpu`, `@threlte/extras/webgpu`) on Three.js `0.187.0` (`three/webgpu` + `three/tsl`) with automatic WebGL2 fallback
- **Build Tool:** Vite (static SPA + multi-page entries for `look-test.html`, `device-probe.html`, `privacy.html`)
- **Design System:** **Zest `2.0.0-rc.1`** (`@tasteee/zest`) primitives and tokens

## UI, UX & Interaction Design
Before creating or modifying any HUD, menu, inspector, catalog, wardrobe, camera rig, or 3D interaction code, you MUST read and follow [`DESIGN.md`](./DESIGN.md). All UI must use **Zest `2.0.0-rc.1`** primitives and tokens and pass the Agent Pre-Flight Checklist in `DESIGN.md` before completion.

Use [the interaction review](DESIGN.md#design-the-interaction-before-drawing-the-panel) before adding controls. Identify the player's intent, mode, existing HUD location, gesture owner, what the new view replaces and how to cancel. Keep Play taps for gameplay. Require explicit entry to Build, Furnish or Wardrobe before authoring. Never use screen space as a substitute for deciding which action matters now.

For UI changes, verify a complete task, an interruption and a return on a narrow touch viewport. Report what you actually tested, including unintended input or lost state. Label simulated devices and outstanding hardware checks. Keep detailed UX rules in DESIGN.md so agents have one reference.

## Working in this repo

- Read `DESIGN.md`, `ROADMAP.md`, and relevant files in `docs/` before making changes.
- Check `git status` before editing; don't overwrite the user's uncommitted work.
- Match existing code conventions in the file you're editing.
- Prefer small, focused changes over sweeping refactors.
- Ask before adding dependencies, changing public APIs or the save-game format, or altering the build/deploy process.
- Confirm with the user before deploying to GitHub Pages, releasing, or pushing tags.
- Run `npm run check` and `npm run build` (and any tests) after changes and fix failures before reporting done.
- Update docs (`docs/`, `ROADMAP.md`) when behavior or public API changes.
- Never commit secrets, tokens, or personal data.

## Coding standards

- **Keep it simple.** Prefer the least code that solves the problem clearly. Delete code rather than adding abstraction.
- **Svelte 5 runes first.** Use `$state`, `$derived`, `$effect`, and `.svelte.ts` state modules rather than legacy Svelte 4 stores or manual DOM manipulation (`document.getElementById`, `createElement`).
- **Threlte WebGPU entry points only.** Import from `@threlte/core/webgpu`, `@threlte/extras/webgpu`, `three/webgpu`, and `three/tsl` — never mix WebGL and WebGPU entry points.
- **Use the platform.** Prefer native `<dialog>`, `<details>`, popover, `:has()`, container queries, and `@starting-style` alongside Zest web components.
- **Semantic HTML first.** `<button>` for actions, `<a>` for navigation, `<label>` for every form control. ARIA only when native semantics fall short.
- **Accessible by default.** WCAG 2.2 AA is the target. Visible focus, sufficient contrast, keyboard operability, `prefers-reduced-motion`, and no information conveyed by color alone are not optional extras.
- **Design tokens are the API.** No hard-coded colors, spacing, or radii in UI; use Zest `2.0.0-rc.1` tokens (see `DESIGN.md`). No Tailwind or utility-class CSS.
- **Files:** one focused component or module per file. Keep UI in `src/lib/ui/`, reactive state in `src/lib/state/`, Threlte 3D components in `src/lib/scene/`, and pure 3D/simulation modules in `src/lib/engine/`.
- **Documentation is part of the change.** Update `docs/` when you change a system, mechanic, or public API.
- **Verify before claiming done.** Run `npm run check` and `npm run build` and exercise the affected part of the game in a browser, including at mobile portrait width (`390×844`) for UI changes.

## Do not

- Do not break the save-game format (`elsewhere-v1`, `elsewhere.homes.1`, `elsewhere-atmosphere-v1`, avatar profile, IndexedDB bake cache) or public module APIs without a migration path and updating all consumers.
- Do not hand-edit generated files (`dist/`); edit source and rebuild.
- Do not add analytics, tracking, or third-party scripts.
- Do not weaken accessibility to ship faster.
- Do not bypass `DESIGN.md` for one-off visual tweaks.
