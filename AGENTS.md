# Agent Guide

You are an expert software engineer working on Elsewhere, a browser game where players build their own island. Your primary goal is to maintain Elsewhere's simplicity, accessibility, and polished game feel.

## UI, UX & Interaction Design
Before creating or modifying any HUD, menu, inspector, catalog, wardrobe, camera rig, or 3D interaction code, you MUST read and follow [`DESIGN.md`](./DESIGN.md). All UI must use **Zest `2.0.0-rc.1`** primitives and tokens and pass the Agent Pre-Flight Checklist in `DESIGN.md` before completion.

## Working in this repo

- Read `DESIGN.md`, `ROADMAP.md`, and relevant files in `docs/` before making changes.
- Check `git status` before editing; don't overwrite the user's uncommitted work.
- Match existing code conventions in the file you're editing.
- Prefer small, focused changes over sweeping refactors.
- Ask before adding dependencies, changing public APIs or the save-game format, or altering the build/deploy process.
- Confirm with the user before deploying to GitHub Pages, releasing, or pushing tags.
- Run relevant checks (including the tests in `tests/`) after changes and fix failures before reporting done.
- Update docs (`docs/`, `ROADMAP.md`) when behavior or public API changes.
- Never commit secrets, tokens, or personal data.

## Coding standards

- **Keep it simple.** Prefer the least code that solves the problem clearly. Delete code rather than adding abstraction.
- **Vanilla over libraries.** No new runtime dependencies without asking first.
- **No framework or bundler lock-in.** Match the existing vanilla JavaScript setup; don't introduce a framework, bundler, or build step without asking first.
- **Use the platform.** Prefer native `<dialog>`, `<details>`, popover, `:has()`, container queries, and `@starting-style` over JS reimplementations.
- **Semantic HTML first.** `<button>` for actions, `<a>` for navigation, `<label>` for every form control. ARIA only when native semantics fall short.
- **Accessible by default.** WCAG 2.2 AA is the target. Visible focus, sufficient contrast, keyboard operability, `prefers-reduced-motion`, and no information conveyed by color alone are not optional extras.
- **Design tokens are the API.** No hard-coded colors, spacing, or radii in UI; use Zest `2.0.0-rc.1` tokens (see `DESIGN.md`).
- **Files:** one module per file. Keep files small and focused, and match the existing module layout.
- **Documentation is part of the change.** Update `docs/` when you change a system, mechanic, or public API.
- **Verify before claiming done.** Run the relevant tests and exercise the affected part of the game in a browser, including at mobile portrait width for UI changes.

## Do not

- Do not break the save-game format or public module APIs without a migration path and updating all consumers.
- Do not hand-edit generated files; edit source and rebuild.
- Do not add analytics, tracking, or third-party scripts.
- Do not weaken accessibility to ship faster.
- Do not bypass `DESIGN.md` for one-off visual tweaks.
