// @ts-self-types="./z-slider.d.ts"
import { c as W, a as q, e as V, u as A, f as l, k as F, o as N, j as f } from "../chunks/define-element-Cn3i3xWi.js";
import { i as G } from "../chunks/interaction-styles-DuizKgDH.js";
import { c as K, u as U, d as X } from "../chunks/form-control-DBapV-w-.js";
import { s as Z, d as _, a as J } from "../chunks/accessible-Db6mPmsR.js";
import { u as Q, e as Y } from "../chunks/field-link-O-QCzj4e.js";
import { u as ee, r as P } from "../chunks/group-context-W2CmkHqc.js";
import { h as re } from "../chunks/slot-BEZITgh8.js";
import { u as te } from "../chunks/use-prop-BQfR5v1d.js";
import { u as ae } from "../chunks/hooks-Bi6WwU8Q.js";
import { o as ie } from "../chunks/prop-types-CXduLMJE.js";
const ne = W`
	:host {
		display: block;
		width: 100%;
		--tone: var(--accent-primary);
	}

	.track-row {
		display: flex;
		align-items: center;
		gap: var(--space-2-5);
		width: 100%;
		min-width: 0;
	}

	.value {
		flex-shrink: 0;
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-semibold);
		font-variant-numeric: tabular-nums;
		color: var(--tone);
		background: color-mix(in oklch, var(--tone) 12%, transparent);
		padding: var(--space-0-5) var(--space-2);
		border-radius: var(--radius-full);
		line-height: var(--line-height-snug);
		white-space: nowrap;
	}

	.value[hidden] {
		display: none;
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

	:host([is-disabled]) {
		opacity: 0.5;
		pointer-events: none;
	}

	input {
		flex: 1 1 auto;
		min-width: 0;
		appearance: none;
		width: 100%;
		height: var(--z-slider-thumb-size, 1rem);
		margin: 0;
		background: transparent;
		cursor: pointer;
	}

	/* WebKit track */
	input::-webkit-slider-runnable-track {
		height: var(--z-slider-track-height, 4px);
		border-radius: var(--radius-full);
		background: linear-gradient(
			to right,
			var(--tone) 0%,
			var(--tone) var(--fill, 0%),
			var(--z-slider-track-bg, var(--border-default)) var(--fill, 0%),
			var(--z-slider-track-bg, var(--border-default)) 100%
		);
	}
	input:dir(rtl)::-webkit-slider-runnable-track {
		background: linear-gradient(
			to left,
			var(--tone) 0%,
			var(--tone) var(--fill, 0%),
			var(--z-slider-track-bg, var(--border-default)) var(--fill, 0%),
			var(--z-slider-track-bg, var(--border-default)) 100%
		);
	}

	/* Firefox track + progress */
	input::-moz-range-track {
		height: var(--z-slider-track-height, 4px);
		border-radius: var(--radius-full);
		background: var(--z-slider-track-bg, var(--border-default));
	}
	input::-moz-range-progress {
		height: var(--z-slider-track-height, 4px);
		border-radius: var(--radius-full);
		background: var(--tone);
	}

	input::-webkit-slider-thumb {
		appearance: none;
		width: var(--z-slider-thumb-size, 1rem);
		height: var(--z-slider-thumb-size, 1rem);
		margin-top: calc((var(--z-slider-track-height, 4px) - var(--z-slider-thumb-size, 1rem)) / 2);
		border-radius: var(--radius-full);
		background: var(--tone);
		border: 2px solid var(--surface-page);
		transition: transform var(--motion-instant) var(--ease-enter);
	}
	input::-webkit-slider-thumb:active {
		transform: scale(1.15);
	}

	/* Firefox thumb */
	input::-moz-range-thumb {
		width: var(--z-slider-thumb-size, 1rem);
		height: var(--z-slider-thumb-size, 1rem);
		border-radius: var(--radius-full);
		background: var(--tone);
		border: 2px solid var(--surface-page);
	}

	input:focus-visible::-webkit-slider-thumb {
		outline: 2px solid var(--border-focus);
		outline-offset: var(--focus-ring-offset);
	}
	input:focus-visible::-moz-range-thumb {
		outline: 2px solid var(--border-focus);
		outline-offset: var(--focus-ring-offset);
	}
`, m = Symbol.for("zest/slider/reset"), u = q(
  (r) => {
    const v = A(), [b, s] = te("value"), h = l(), p = l(), [B, T] = ae(!1), g = l(b), o = l({ at: 0, fill: 0 }), y = ee(), a = r.min ?? 0, i = r.max ?? 100, n = Math.min(i, Math.max(a, b ?? a)), { isFormDisabled: M, isInvalid: j, isUserInvalid: k, validationMessage: E } = U({
      value: String(n),
      isDisabled: P(r.isDisabled, y),
      control: h,
      onReset: () => s(g.current),
      onRestore: (e) => {
        typeof e == "string" && e !== "" && s(Number(e));
      }
    }), c = P(r.isDisabled, y, M), { accessibleName: O, descriptionText: x, errorText: z } = Q({
      isDisabled: c,
      isInvalid: j,
      isUserInvalid: k,
      validationMessage: E
    }), w = i > a ? (n - a) / (i - a) * 100 : 0, S = () => {
      if (c) return;
      const e = Math.min(i, Math.max(a, g.current ?? a));
      e !== n && (s(e), r.input({ value: e }), r.change({ value: e }));
    };
    v.current[m] = S, F(() => () => {
      delete v.current[m];
    }, []);
    const C = (e) => {
      const t = e.timeStamp - o.current.at > 600;
      o.current = { at: e.timeStamp, fill: t ? w : o.current.fill };
    }, $ = (e) => {
      if (!r.canReset) return;
      const t = e.currentTarget, d = 16, L = d / 2 + (t.clientWidth - d) * o.current.fill / 100;
      Math.abs(e.offsetX - L) <= d && S();
    }, D = () => {
      const e = re(p.current);
      T((t) => t === e ? t : e);
    };
    F(D, []);
    const R = `${r.valuePrefix ?? ""}${n}${r.valueSuffix ?? ""}`, H = !!(r.valuePrefix || r.valueSuffix), I = !!r.doesShowValue || B;
    return /* @__PURE__ */ N("host", { shadowDom: { delegatesFocus: !0 }, style: { "--fill": `${w}%` }, children: [
      /* @__PURE__ */ N("div", { class: "track-row", part: "base", children: [
        /* @__PURE__ */ f(
          "input",
          {
            ref: h,
            part: "control",
            type: "range",
            min: a,
            max: i,
            step: r.step ?? 1,
            value: n,
            disabled: c,
            "aria-label": O,
            "aria-valuetext": H ? R : void 0,
            "aria-describedby": _(x, z),
            "aria-invalid": k ? "true" : void 0,
            onpointerdown: r.canReset ? C : void 0,
            ondblclick: r.canReset ? $ : void 0,
            oninput: (e) => {
              e.stopPropagation();
              const t = Number(e.target.value);
              s(t), r.input({ value: t });
            },
            onchange: (e) => {
              e.stopPropagation(), r.change({ value: Number(e.target.value) });
            }
          }
        ),
        /* @__PURE__ */ f("span", { class: "value", part: "value", hidden: !I, children: /* @__PURE__ */ f("slot", { ref: p, name: "value", onslotchange: D, children: R }) })
      ] }),
      J(x, z)
    ] });
  },
  {
    props: {
      ...K,
      value: { type: Number, reflect: !0 },
      min: { type: Number, reflect: !0 },
      max: { type: Number, reflect: !0 },
      step: { type: Number, reflect: !0 },
      name: { type: String, reflect: !0 },
      doesShowValue: { type: Boolean, reflect: !0 },
      canReset: { type: Boolean, reflect: !0 },
      valuePrefix: String,
      valueSuffix: String,
      tone: { type: ie("primary", "secondary", "tertiary"), reflect: !0 },
      isDisabled: { type: Boolean, reflect: !0 },
      isHidden: { type: Boolean, reflect: !0 },
      input: V({ bubbles: !0, composed: !0 }),
      change: V({ bubbles: !0, composed: !0 })
    },
    styles: [ne, G, Z],
    form: !0
  }
);
Object.getOwnPropertyDescriptor(u.prototype, "reset") || Object.defineProperty(u.prototype, "reset", {
  value() {
    var r;
    (r = this[m]) == null || r.call(this);
  },
  configurable: !0
});
Y(u);
X("z-slider", u);
export {
  u as ZSlider
};
