// @ts-self-types="./z-button.d.ts"
import { c as P, a as O, u as V, f as c, k as p, j as o, o as W } from "../chunks/define-element-Cn3i3xWi.js";
import { i as G } from "../chunks/interaction-styles-DuizKgDH.js";
import { u as K, d as M } from "../chunks/form-control-DBapV-w-.js";
import { u as Z, r as J } from "../chunks/accessible-Db6mPmsR.js";
import { u as Q, r as y } from "../chunks/group-context-W2CmkHqc.js";
import { r as U } from "../chunks/misuse-BkfjLjP6.js";
import { u as X, e as Y } from "../chunks/popup-trigger-BjSYrGNc.js";
import { h as x } from "../chunks/slot-BEZITgh8.js";
import { u as z } from "../chunks/hooks-Bi6WwU8Q.js";
import { o as a } from "../chunks/prop-types-CXduLMJE.js";
const _ = P`
	:host {
		display: inline-flex;
		user-select: none;
		-webkit-user-select: none;
	}

	:host([is-hidden]) {
		display: none;
	}

	:host([is-full-width]) {
		display: flex;
		width: 100%;
	}

	button {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		font-family: inherit;
		font-weight: var(--font-weight-medium);
		white-space: nowrap;
		border: var(--control-border-width) solid var(--z-button-border-color, transparent);
		cursor: pointer;
		line-height: var(--line-height-none);
		box-sizing: border-box;
		/* Fill the host. The host is inline-flex, so it still shrink-wraps to the
		   button's content when standalone, but when a parent stretches the host
		   (full-width, or a z-button-group column), the button fills it instead of
		   staying content-width. */
		width: 100%;
		transition:
			opacity var(--motion-fast),
			border-color var(--motion-fast),
			background-color var(--motion-fast),
			color var(--motion-fast);
	}

	button.is-full-width {
		width: 100%;
	}

	button:focus-visible {
		outline: 2px solid var(--border-focus);
		outline-offset: var(--focus-ring-offset);
	}

	/* sizes: each sets --button-height, which both the height and the
	   square is-icon width read, so is-icon tracks whichever size is active. */

	button.is-xs {
		--button-height: var(--control-height-xs);
		border-radius: var(--z-button-radius, var(--radius-sm));
		height: var(--button-height);
		padding-inline: var(--z-button-padding-inline, var(--space-2-5));
		font-size: var(--font-size-xs);
	}

	button.is-sm {
		--button-height: var(--control-height-sm);
		border-radius: var(--z-button-radius, var(--radius-md));
		height: var(--button-height);
		padding-inline: var(--z-button-padding-inline, var(--space-3-5));
		font-size: var(--font-size-sm);
	}

	button.is-md {
		--button-height: var(--control-height-md);
		border-radius: var(--z-button-radius, var(--radius-md));
		height: var(--button-height);
		padding-inline: var(--z-button-padding-inline, var(--space-4));
		font-size: var(--font-size-sm);
	}

	button.is-lg {
		--button-height: var(--control-height-lg);
		border-radius: var(--z-button-radius, var(--radius-md));
		height: var(--button-height);
		padding-inline: var(--z-button-padding-inline, var(--space-6));
		font-size: var(--font-size-md);
	}

	/* is-icon: a square, icon-only button. A shape modifier that composes with
	   every size, kind and tone, matching z-toggle-button's is-icon. */
	button.is-icon {
		width: var(--button-height);
		padding-inline: 0;
		gap: 0;
	}

	button.is-icon.is-loading .label {
		display: none;
	}

	button.is-neutral {
		--tone: var(--text-primary);
	}

	button.is-primary {
		--tone: var(--accent-primary);
	}

	button.is-secondary {
		--tone: var(--accent-secondary);
	}

	button.is-tertiary {
		--tone: var(--accent-tertiary);
	}

	button.is-success {
		--tone: var(--status-success);
	}

	button.is-warning {
		--tone: var(--status-warning);
	}

	button.is-error {
		--tone: var(--status-danger);
	}

	/* kinds: paint using --tone */

	button.is-solid {
		background: var(--z-button-bg, var(--tone));
		border-color: var(--z-button-border-color, var(--tone));
		color: var(--z-button-color, var(--tone-on-color));
		font-weight: var(--font-weight-semibold);
	}

	/* A mid-tone fill has no good plain black or white label. The label is
	   the tone's own hue pulled very dark, so it stays legible and still
	   reads as part of the same colour family. The theme sets how dark
	   (light themes keep a plain white label). Neutral overrides this below. */
	button.is-solid {
		--tone-on-color: oklch(from var(--tone) var(--on-tone-lightness) calc(c * var(--on-tone-chroma)) h);
	}


	/* The neutral tone is the one fill that flips with the theme — near-white
	   on dark, near-black on light — so its label has to flip with it rather
	   than being pinned to black. */
	button.is-solid.is-neutral,
	button.is-solid.is-primary {
		color: var(--z-button-color, var(--on-accent));
	}

	button.is-solid:hover {
		opacity: 0.9;
	}

	button.is-solid:active {
		opacity: 0.8;
	}

	button.is-outline {
		background: var(--z-button-bg, transparent);
		border-color: var(--z-button-border-color, var(--tone));
		color: var(--z-button-color, var(--tone));
	}

	button.is-outline:hover {
		background: color-mix(in oklch, var(--tone) 10%, transparent);
	}

	button.is-outline:active,
	button.is-outline[aria-expanded='true'] {
		background: color-mix(in oklch, var(--tone) 16%, transparent);
	}

	button.is-ghost {
		background: var(--z-button-bg, transparent);
		border-color: var(--z-button-border-color, transparent);
		color: var(--z-button-color, var(--tone));
	}

	button.is-ghost:hover {
		background: color-mix(in oklch, var(--tone) 10%, transparent);
	}

	button.is-ghost:active,
	button.is-ghost[aria-expanded='true'] {
		background: color-mix(in oklch, var(--tone) 18%, transparent);
	}

	button.is-soft {
		background: var(--z-button-bg, color-mix(in oklch, var(--tone) 15%, transparent));
		border-color: var(--z-button-border-color, transparent);
		/* The tone on its own tint measured 3.7–4.3:1 in the light themes.
		   Pulling the text a quarter of the way to the foreground clears 4.5:1
		   in every theme — darker on paper, lighter on ink — as z-badge does. */
		color: var(--z-button-color, color-mix(in oklab, var(--tone) 72%, var(--text-primary)));
		font-weight: var(--font-weight-semibold);
	}

	button.is-soft:hover {
		background: color-mix(in oklch, var(--tone) 24%, transparent);
	}

	button.is-soft:active,
	button.is-soft[aria-expanded='true'] {
		background: color-mix(in oklch, var(--tone) 32%, transparent);
	}

	button.is-plain {
		background: var(--z-button-bg, transparent);
		border-color: var(--z-button-border-color, transparent);
		color: var(--z-button-color, var(--tone));
	}

	button.is-plain:hover {
		text-decoration: underline;
		text-underline-offset: 0.25em;
		text-decoration-thickness: 1px;
	}

	button.is-plain:active {
		opacity: 0.8;
	}

	/* states */

	button.is-disabled,
	button:disabled {
		opacity: var(--control-disabled-opacity);
		pointer-events: none;
	}

	button.is-loading {
		cursor: progress;
	}

	.spinner {
		width: 0.875em;
		height: 0.875em;
		border: 2px solid currentColor;
		border-top-color: transparent;
		border-radius: var(--radius-full);
		animation: z-button-spin 0.7s linear infinite;
	}

	::slotted(svg) {
		width: 1rem;
		height: 1rem;
		flex-shrink: 0;
	}

	button.is-xs ::slotted(svg) {
		width: 0.75rem;
		height: 0.75rem;
	}

	button.is-sm ::slotted(svg) {
		width: var(--control-icon-size-sm, 0.875rem);
		height: var(--control-icon-size-sm, 0.875rem);
	}

	button.is-lg ::slotted(svg) {
		width: 1.125rem;
		height: 1.125rem;
	}

	.adornment {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		flex-shrink: 0;
		max-height: 100%;
	}

	.adornment[hidden] {
		display: none;
	}

	button.is-outline.is-neutral {
		border-color: var(--border-default);
		color: var(--text-primary);
	}

	button.is-outline.is-neutral:hover,
	button.is-outline.is-neutral[aria-expanded='true'] {
		border-color: var(--border-strong);
	}

	.label {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	/* Trim to cap height where supported; line-height-none centers cleanly elsewhere. */
	.label.is-text {
		display: block;
		line-height: var(--line-height-none);
	}
	@supports (text-box: trim-both cap alphabetic) {
		.label.is-text {
			text-box: trim-both cap alphabetic;
		}
	}

	@media (pointer: coarse) {
		button.is-xs::after,
		button.is-sm::after {
			content: '';
			position: absolute;
			inset: -6px;
		}
	}

	@keyframes z-button-spin {
		to {
			transform: rotate(360deg);
		}
	}
`, $ = (t) => t.size === "xs" ? "is-xs" : t.size === "sm" ? "is-sm" : t.size === "lg" ? "is-lg" : "is-md", tt = (t) => t.kind === "outline" ? "is-outline" : t.kind === "ghost" ? "is-ghost" : t.kind === "soft" ? "is-soft" : t.kind === "plain" ? "is-plain" : "is-solid", et = (t) => t.tone === "primary" ? "is-primary" : t.tone === "secondary" ? "is-secondary" : t.tone === "tertiary" ? "is-tertiary" : t.tone === "success" ? "is-success" : t.tone === "warning" ? "is-warning" : t.tone === "danger" ? "is-error" : "is-neutral", w = O(
  (t) => {
    const s = t.type || "button", d = Z(), b = Q(), { internals: r, isFormDisabled: k } = K({
      value: null,
      isDisabled: y(t.isDisabled, b),
      onReset: () => {
      }
    }), h = y(t.isDisabled, b, k), S = () => {
      const e = r == null ? void 0 : r.form;
      if (!e) return;
      if (s === "reset") {
        e.reset();
        return;
      }
      if (s !== "submit") return;
      const n = !!t.name;
      n && r.setFormValue(t.value ?? "");
      try {
        e.requestSubmit();
      } finally {
        n && r.setFormValue(null);
      }
    }, C = tt(t), T = et(t), B = $(t), l = h || t.isLoading, m = V(), F = c(), g = c(), v = c(), [D, A] = z(!1), [E, N] = z(!1), { ariaHasPopup: j, ariaExpanded: H } = X(), u = () => {
      const e = x(g.current), n = x(v.current);
      A((i) => i === e ? i : e), N((i) => i === n ? i : n);
    };
    p(u, []), p(() => {
      var f;
      if (!t.isIcon) return;
      const e = m.current, n = !!t.label || !!((f = e.textContent) != null && f.trim());
      J(e) || n || U(e, "icon-name", "z-button: an is-icon button has no accessible name. Add aria-label or aria-labelledby.");
    }, [t.isIcon, t.label, d]);
    const I = m.current, L = !t.label && Array.from(I.children).some((e) => !e.getAttribute("slot")), R = !t.isIcon && !L ? "label is-text" : "label", q = [C, T, B].concat(t.isIcon ? ["is-icon"] : []).concat(t.isLoading ? ["is-loading"] : []).concat(h ? ["is-disabled"] : []).concat(t.isFullWidth ? ["is-full-width"] : []).join(" ");
    return /* @__PURE__ */ o("host", { shadowDom: { delegatesFocus: !0 }, children: /* @__PURE__ */ W("button", { ref: F, part: "base control", class: q, type: s, disabled: l, "aria-busy": t.isLoading ? "true" : void 0, "aria-label": d, "aria-haspopup": j, "aria-expanded": H, onclick: S, children: [
      t.isLoading && /* @__PURE__ */ o("span", { class: "spinner", part: "icon", "aria-hidden": "true" }),
      /* @__PURE__ */ o("span", { class: "adornment is-start", hidden: !D, inert: l || void 0, children: /* @__PURE__ */ o("slot", { ref: g, name: "start", onslotchange: u }) }),
      /* @__PURE__ */ o("span", { class: R, part: "label", children: t.label ? t.label : /* @__PURE__ */ o("slot", {}) }),
      /* @__PURE__ */ o("span", { class: "adornment is-end", hidden: !E, inert: l || void 0, children: /* @__PURE__ */ o("slot", { ref: v, name: "end", onslotchange: u }) })
    ] }) });
  },
  {
    props: {
      size: { type: a("xs", "sm", "md", "lg"), reflect: !0 },
      kind: { type: a("solid", "outline", "ghost", "soft", "plain"), reflect: !0 },
      tone: { type: a("neutral", "primary", "secondary", "tertiary", "success", "warning", "danger"), reflect: !0 },
      isIcon: { type: Boolean, reflect: !0 },
      isHidden: { type: Boolean, reflect: !0 },
      isDisabled: { type: Boolean, reflect: !0 },
      isLoading: { type: Boolean, reflect: !0 },
      isFullWidth: { type: Boolean, reflect: !0 },
      label: String,
      type: a("button", "submit", "reset"),
      name: { type: String, reflect: !0 },
      value: String
    },
    styles: [_, G],
    form: !0
  }
);
Y(w);
M("z-button", w);
export {
  w as ZButton
};
