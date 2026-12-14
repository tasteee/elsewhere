// @ts-self-types="./z-input.d.ts"
import { c as U, a as Z, e as C, f as i, k as O, o as d, j as r } from "../chunks/define-element-Cn3i3xWi.js";
import { i as J } from "../chunks/interaction-styles-DuizKgDH.js";
import { c as K, u as Q, d as W } from "../chunks/form-control-DBapV-w-.js";
import { s as X, d as Y, a as _ } from "../chunks/accessible-Db6mPmsR.js";
import { u as ee, e as te } from "../chunks/field-link-O-QCzj4e.js";
import { u as re, a as ne, r as F } from "../chunks/group-context-W2CmkHqc.js";
import { h as I } from "../chunks/slot-BEZITgh8.js";
import { u as oe } from "../chunks/use-prop-BQfR5v1d.js";
import { u as v } from "../chunks/hooks-Bi6WwU8Q.js";
import { o as m } from "../chunks/prop-types-CXduLMJE.js";
import { u as ae } from "../chunks/locale-DQ_PhFLX.js";
const ie = U`
	.field:focus-within { outline: 1px solid var(--border-focus); outline-offset: var(--focus-ring-offset, -1px); }

	:host {
		display: inline-flex;
		width: 100%;
		min-width: 0;
	}

	:host([is-hidden]) {
		display: none;
	}

	:host([is-inline]) {
		width: auto;
	}

	.field {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2-5);
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		background: var(--z-input-bg, var(--control-surface));
		border: var(--control-border-width) solid var(--z-input-border-color, var(--border-default));
		border-radius: var(--z-input-radius, var(--radius-md));
		color: var(--text-primary);
		font-family: inherit;
		cursor: text;
		transition:
			border-color var(--motion-fast) var(--ease-enter),
			background-color var(--motion-fast) var(--ease-enter);
		--tone: var(--accent-primary);
	}

	:host([tone='secondary']) .field {
		--tone: var(--accent-secondary);
	}

	:host([tone='tertiary']) .field {
		--tone: var(--accent-tertiary);
	}

	/* sizes */
	.field.is-xs {
		height: var(--control-height-xs);
		padding-inline: var(--z-input-padding-inline, var(--space-2));
		border-radius: var(--z-input-radius, var(--radius-sm));
		font-size: var(--font-size-xs);
	}
	.field.is-sm {
		height: var(--control-height-sm);
		padding-inline: var(--z-input-padding-inline, var(--space-2-5));
		font-size: var(--font-size-sm);
	}
	.field.is-md {
		height: var(--control-height-md);
		padding-inline: var(--z-input-padding-inline, var(--space-3));
		font-size: var(--font-size-sm);
	}
	.field.is-lg {
		height: var(--control-height-lg);
		padding-inline: var(--z-input-padding-inline, var(--space-3-5));
		font-size: var(--font-size-md);
	}

	.field.is-filled {
		background: var(--z-input-bg, var(--surface-subtle));
		border-color: var(--z-input-border-color, transparent);
	}

	.field.is-subtle {
		background: var(--z-input-bg, color-mix(in oklch, var(--text-primary) 5%, transparent));
		border-color: var(--z-input-border-color, color-mix(in oklch, var(--border-default) 60%, transparent));
	}

	.field.is-ghost {
		border-color: transparent;
		background: transparent;
	}

	.field:hover {
		border-color: color-mix(in oklch, var(--text-primary) 30%, transparent);
	}

	.field.is-filled:hover {
		background: var(--surface-strong);
		border-color: transparent;
	}

	.field.is-subtle:hover {
		background: color-mix(in oklch, var(--text-primary) 8%, transparent);
		border-color: var(--border-default);
	}

	.field.is-focused {
		border-color: var(--tone);
		background: color-mix(in oklch, var(--tone) 5%, transparent);
	}

	.field.is-filled.is-focused {
		border-color: var(--tone);
		background: var(--surface-default);
	}

	.field.is-ghost:hover {
		border-color: transparent;
		background: color-mix(in oklch, var(--tone) 10%, transparent);
	}

	.field.is-ghost.is-focused,
	.field.is-ghost:active {
		border-color: transparent;
		background: color-mix(in oklch, var(--tone) 18%, transparent);
	}

	.field.is-invalid:not(.is-ghost) {
		border-color: var(--status-danger);
		--tone: var(--status-danger);
	}

	.field.is-ghost.is-invalid {
		--tone: var(--status-danger);
		background: color-mix(in oklch, var(--tone) 18%, transparent);
	}

	.field.is-disabled {
		opacity: var(--control-disabled-opacity);
		pointer-events: none;
	}

	input {
		flex: 1 1 auto;
		min-width: 0;
		height: 100%;
		appearance: none;
		background: transparent;
		border: none;
		outline: none;
		color: inherit;
		font-family: inherit;
		font-size: inherit;
		line-height: var(--line-height-none);
		padding: 0;
	}

	input::placeholder {
		color: var(--text-secondary);
		user-select: none;
		-webkit-user-select: none;
	}

	/* kill the ugly native number spinners / search clear */
	input::-webkit-outer-spin-button,
	input::-webkit-inner-spin-button {
		appearance: none;
		margin: 0;
	}
	input[type='search']::-webkit-search-cancel-button {
		appearance: none;
	}

	.adornment {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1-5);
		max-height: 100%;
		overflow: hidden;
		color: var(--text-secondary);
		flex-shrink: 0;
		cursor: default;
	}

	.adornment[hidden] {
		display: none;
	}

	.field.is-focused .adornment {
		color: var(--tone);
	}

	::slotted(svg) {
		width: 1.125em;
		height: 1.125em;
	}

	.action-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.5rem;
		height: 1.5rem;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--text-secondary);
		cursor: pointer;
		flex-shrink: 0;
		transition: color var(--motion-fast) var(--ease-enter), background-color var(--motion-fast) var(--ease-enter);
	}

	.action-btn:hover {
		color: var(--text-primary);
		background: color-mix(in oklch, var(--text-primary) 8%, transparent);
	}

	.action-btn:focus-visible {
		outline: 2px solid var(--border-focus);
		outline-offset: -2px;
	}

	.action-btn svg {
		width: 0.9375rem;
		height: 0.9375rem;
		stroke: currentColor;
		stroke-width: var(--icon-stroke-width);
		stroke-linecap: round;
		stroke-linejoin: round;
		fill: none;
	}

	.count {
		font-size: var(--font-size-xs);
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
		flex-shrink: 0;
		user-select: none;
	}
`, se = (e) => e === "xs" ? "is-xs" : e === "sm" ? "is-sm" : e === "lg" ? "is-lg" : "is-md", P = Z(
  (e) => {
    const p = ae(), k = i(), c = i(), w = i(), z = i(), [o, u] = oe("value"), j = i(o ?? ""), f = i(o ?? ""), [b, R] = v(!1), [s, q] = v(!1), [E, M] = v(!1), [V, $] = v(!1), g = re(), S = ne(e.size, g), { internals: h, isFormDisabled: H, isInvalid: L, isUserInvalid: y, validationMessage: A } = Q({
      value: o ?? "",
      isDisabled: F(e.isDisabled, g),
      isReadOnly: e.isReadOnly,
      control: c,
      submitsOnEnter: !0,
      onReset: () => u(j.current),
      onRestore: (t) => {
        typeof t == "string" && u(t);
      }
    }), a = F(e.isDisabled, g, H), { accessibleName: N, descriptionText: B, errorText: D } = ee({
      isRequired: e.isRequired,
      isDisabled: a,
      isReadOnly: e.isReadOnly,
      size: S,
      isInvalid: L,
      isUserInvalid: y,
      validationMessage: A
    }), x = () => {
      const t = I(w.current), n = I(z.current);
      M((l) => l === t ? l : t), $((l) => l === n ? l : n);
    };
    O(x, []), O(() => {
      const t = h == null ? void 0 : h.states;
      t && (b ? t.add("focused") : t.delete("focused"));
    }, [h, b]);
    const T = (t) => {
      var n;
      t.target === k.current && (t.preventDefault(), (n = c.current) == null || n.focus());
    }, G = ["field", se(S)].concat(e.kind && e.kind !== "outline" ? [`is-${e.kind}`] : []).concat(b ? ["is-focused"] : []).concat(y ? ["is-invalid"] : []).concat(a ? ["is-disabled"] : []).join(" ");
    return /* @__PURE__ */ d("host", { shadowDom: { delegatesFocus: !0 }, children: [
      /* @__PURE__ */ d("div", { ref: k, part: "base", class: G, onpointerdown: T, children: [
        /* @__PURE__ */ r("span", { class: "adornment", hidden: !E, inert: a || void 0, children: /* @__PURE__ */ r("slot", { ref: w, name: "start", onslotchange: x }) }),
        /* @__PURE__ */ r(
          "input",
          {
            ref: c,
            part: "control",
            type: e.type === "password" && e.canReveal && s ? "text" : e.type || "text",
            value: o ?? "",
            placeholder: e.placeholder,
            maxlength: e.maxlength,
            disabled: a,
            readonly: e.isReadOnly ? !0 : void 0,
            required: e.isRequired,
            autocomplete: e.autocomplete,
            inputmode: e.inputmode,
            "aria-label": N,
            "aria-describedby": Y(B, D),
            "aria-invalid": y ? "true" : void 0,
            onfocus: () => {
              f.current = o ?? "", R(!0);
            },
            onblur: (t) => {
              R(!1);
              const n = t.target.value;
              n !== f.current && (f.current = n, e.change({ value: n }));
            },
            onchange: (t) => t.stopPropagation(),
            oninput: (t) => {
              t.stopPropagation();
              const n = t.target.value;
              u(n), e.input({ value: n });
            }
          }
        ),
        e.doesShowCount && /* @__PURE__ */ r("span", { class: "count", "aria-live": "polite", children: e.maxlength ? `${(o ?? "").length}/${e.maxlength}` : `${(o ?? "").length}` }),
        e.canClear && !!o && !a && !e.isReadOnly && /* @__PURE__ */ r(
          "button",
          {
            type: "button",
            part: "close",
            class: "action-btn",
            "aria-label": p("clearInput"),
            onmousedown: (t) => t.preventDefault(),
            onclick: () => {
              var t;
              u(""), f.current = "", e.input({ value: "" }), e.change({ value: "" }), (t = c.current) == null || t.focus();
            },
            children: /* @__PURE__ */ d("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", children: [
              /* @__PURE__ */ r("line", { x1: "18", y1: "6", x2: "6", y2: "18" }),
              /* @__PURE__ */ r("line", { x1: "6", y1: "6", x2: "18", y2: "18" })
            ] })
          }
        ),
        e.type === "password" && e.canReveal && !a && /* @__PURE__ */ r(
          "button",
          {
            type: "button",
            class: "action-btn",
            "aria-label": p(s ? "hidePassword" : "showPassword"),
            "aria-pressed": s ? "true" : "false",
            onmousedown: (t) => t.preventDefault(),
            onclick: () => q(!s),
            children: s ? /* @__PURE__ */ d("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", children: [
              /* @__PURE__ */ r("path", { d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" }),
              /* @__PURE__ */ r("path", { d: "M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" }),
              /* @__PURE__ */ r("line", { x1: "1", y1: "1", x2: "23", y2: "23" })
            ] }) : /* @__PURE__ */ d("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", children: [
              /* @__PURE__ */ r("path", { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" }),
              /* @__PURE__ */ r("circle", { cx: "12", cy: "12", r: "3" })
            ] })
          }
        ),
        /* @__PURE__ */ r("span", { class: "adornment", hidden: !V, inert: a || void 0, children: /* @__PURE__ */ r("slot", { ref: z, name: "end", onslotchange: x }) })
      ] }),
      _(B, D)
    ] });
  },
  {
    props: {
      ...K,
      value: { type: String, reflect: !0 },
      type: { type: m("text", "email", "password", "number", "search", "tel", "url") },
      placeholder: String,
      name: { type: String, reflect: !0 },
      autocomplete: String,
      inputmode: String,
      maxlength: { type: Number, reflect: !0 },
      canClear: { type: Boolean, reflect: !0 },
      canReveal: { type: Boolean, reflect: !0 },
      doesShowCount: { type: Boolean, reflect: !0 },
      kind: { type: m("outline", "filled", "subtle", "ghost"), reflect: !0 },
      size: { type: m("xs", "sm", "md", "lg"), reflect: !0 },
      tone: { type: m("primary", "secondary", "tertiary"), reflect: !0 },
      isDisabled: { type: Boolean, reflect: !0 },
      isReadOnly: { type: Boolean, reflect: !0 },
      isRequired: { type: Boolean, reflect: !0 },
      isInline: { type: Boolean, reflect: !0 },
      isHidden: { type: Boolean, reflect: !0 },
      input: C({ bubbles: !0, composed: !0 }),
      change: C({ bubbles: !0, composed: !0 })
    },
    styles: [ie, J, X],
    form: !0
  }
);
te(P);
W("z-input", P);
export {
  P as ZInput
};
