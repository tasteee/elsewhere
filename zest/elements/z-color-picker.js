// @ts-self-types="./z-color-picker.d.ts"
import { c as N, a as U, e as a, u as Z, f as v, k as q, o as w, j as i } from "../chunks/define-element-Cn3i3xWi.js";
import { u as c } from "../chunks/use-prop-BQfR5v1d.js";
import { c as J, u as K, d as Q } from "../chunks/form-control-DBapV-w-.js";
import { s as W, d as X, a as Y } from "../chunks/accessible-Db6mPmsR.js";
import { u as _, e as E } from "../chunks/field-link-O-QCzj4e.js";
import { u as ee, r as k } from "../chunks/group-context-W2CmkHqc.js";
import { i as re } from "../chunks/interaction-styles-DuizKgDH.js";
import { u as oe } from "../chunks/locale-DQ_PhFLX.js";
import { l as n, o as te } from "../chunks/prop-types-CXduLMJE.js";
import { o as ae } from "../chunks/overlay-BLgwMxw8.js";
import { r as se, a as ie } from "../chunks/z-color-panel-p0q9B8FN.js";
import "./z-popover.js";
import "./z-color-swatch.js";
const le = N`
	:host {
		display: inline-flex;
		--tone: var(--accent-primary);
	}

	:host([tone='secondary']) {
		--tone: var(--accent-secondary);
	}

	:host([tone='tertiary']) {
		--tone: var(--accent-tertiary);
	}

	:host([is-hidden]) {
		display: none;
	}

	z-popover {
		--z-overlay-padding: var(--space-3);
		--z-overlay-max-width: none;
	}

	.color-picker-trigger {
		display: inline-flex;
		align-items: center;
		height: var(--control-height-md);
		max-width: 100%;
		padding-inline: var(--space-2-5) var(--space-3-5);
		border: var(--control-border-width) solid var(--border-default);
		border-radius: var(--z-color-picker-radius, var(--radius-md));
		background: var(--z-color-picker-bg, var(--control-surface));
		cursor: pointer;
		transition: border-color var(--motion-fast) var(--ease-enter);
	}

	.color-picker-trigger z-color-swatch {
		--z-color-swatch-size: var(--z-color-picker-swatch-size, 1.25rem);
	}

	.color-picker-trigger:hover {
		border-color: var(--border-strong);
	}

	.color-picker-trigger.isOpen {
		border-color: var(--tone);
	}

	.color-picker-trigger:focus-visible {
		outline: 2px solid var(--border-focus);
		outline-offset: var(--focus-ring-offset);
	}

	.color-picker-trigger:disabled {
		opacity: var(--control-disabled-opacity);
		cursor: not-allowed;
	}

	/* The value text is monospace, so a fixed width in characters
	   keeps the trigger still while the color moves. The widths are
	   the longest string each format can print, with alpha. */
	.color-picker-trigger z-color-swatch::part(value) {
		width: 28ch;
	}
	.color-picker-trigger[data-format='hex'] z-color-swatch::part(value) {
		width: 9ch;
	}
	.color-picker-trigger[data-format='rgb'] z-color-swatch::part(value),
	.color-picker-trigger[data-format='hsl'] z-color-swatch::part(value),
	.color-picker-trigger[data-format='hsb'] z-color-swatch::part(value),
	.color-picker-trigger[data-format='hwb'] z-color-swatch::part(value) {
		width: 24ch;
	}

	.color-picker-panel {
		width: var(--z-color-picker-panel-width, 16rem);
	}
`, z = U(
  (r) => {
    const P = oe(), C = Z(), [d, t] = c("value"), [x, F] = c("format"), [h, O] = c("isOpen"), D = v(d), p = v(), B = se(r.formats), l = ie(d, x, B), o = l.text, u = ee(), { isFormDisabled: H, isInvalid: A, isUserInvalid: g, validationMessage: L } = K({
      value: o,
      isDisabled: k(r.isDisabled, u),
      control: p,
      onReset: () => t(D.current),
      onRestore: (e) => {
        typeof e == "string" && e !== "" && t(e);
      }
    }), s = k(r.isDisabled, u, H), { accessibleName: m, descriptionText: f, errorText: b } = _({
      isDisabled: s,
      isInvalid: A,
      isUserInvalid: g,
      validationMessage: L
    }), R = Array.isArray(r.presets) ? r.presets : r.swatches;
    q(() => {
      C.current.style.setProperty("--z-color-value", o);
    }, [o]);
    const T = (e) => {
      e instanceof CustomEvent && (e.stopPropagation(), t(e.detail.value), r.input(e.detail));
    }, I = (e) => {
      e.stopPropagation(), t(e.detail.value), r.change(e.detail);
    }, S = (e) => {
      e.stopPropagation(), F(e.detail.format), t(e.detail.value), r.formatchange(e.detail);
    }, V = (e) => {
      e instanceof CustomEvent && (e.stopPropagation(), r.copy(e.detail));
    }, j = (e) => {
      e.stopPropagation(), O(e.detail.open), r.toggle(e.detail);
    }, $ = m ? `${m}, ${o}` : void 0, G = h ? "color-picker-trigger isOpen" : "color-picker-trigger", M = r.placement || "bottom-start";
    return /* @__PURE__ */ w("host", { shadowDom: { delegatesFocus: !0 }, children: [
      /* @__PURE__ */ w(
        "z-popover",
        {
          part: "base",
          placement: M,
          offset: r.offset ?? 6,
          "aria-label": P("chooseColor"),
          isOpen: !!h,
          isDisabled: s,
          tone: r.tone,
          ontoggle: j,
          children: [
            /* @__PURE__ */ i("slot", { name: "trigger", slot: "trigger", children: /* @__PURE__ */ i(
              "button",
              {
                ref: p,
                type: "button",
                class: G,
                part: "trigger",
                "data-format": l.format,
                disabled: s,
                "aria-label": $,
                "aria-describedby": X(f, b),
                "aria-invalid": g ? "true" : void 0,
                children: /* @__PURE__ */ i("z-color-swatch", { value: o })
              }
            ) }),
            /* @__PURE__ */ i(
              "z-color-panel",
              {
                class: "color-picker-panel",
                part: "panel",
                value: o,
                format: l.format,
                formats: r.formats,
                swatches: R,
                tone: r.tone,
                hasAlpha: r.hasAlpha,
                hasEyedropper: r.hasEyedropper,
                isChannelsHidden: r.isChannelsHidden,
                isCopyHidden: r.isCopyHidden,
                isDisabled: s,
                oninput: T,
                onchange: I,
                onformatchange: S,
                oncopy: V
              }
            )
          ]
        }
      ),
      Y(f, b)
    ] });
  },
  {
    props: {
      ...ae,
      ...J,
      value: { type: String, reflect: !0 },
      format: { type: te("hex", "rgb", "hsl", "hsb", "hwb", "oklch", "oklab", "lch", "lab", "p3"), reflect: !0 },
      formats: { type: n() },
      swatches: { type: n() },
      presets: { type: n() },
      name: { type: String, reflect: !0 },
      hasAlpha: { type: Boolean, reflect: !0 },
      hasEyedropper: { type: Boolean, reflect: !0 },
      isChannelsHidden: { type: Boolean, reflect: !0 },
      isCopyHidden: { type: Boolean, reflect: !0 },
      isOpen: { type: Boolean, reflect: !0 },
      isDisabled: { type: Boolean, reflect: !0 },
      input: a({ bubbles: !0, composed: !0 }),
      change: a({ bubbles: !0, composed: !0 }),
      formatchange: a({ bubbles: !0, composed: !0 }),
      copy: a({ bubbles: !0, composed: !0 }),
      toggle: a({ bubbles: !0, composed: !0 })
    },
    styles: [le, re, W],
    form: !0
  }
);
E(z);
Q("z-color-picker", z);
export {
  z as ZColorPicker
};
