// @ts-self-types="./z-color-swatch.d.ts"
import { c as t, a as c, j as s, o as l, d as n } from "../chunks/define-element-Cn3i3xWi.js";
import { o as h } from "../chunks/prop-types-CXduLMJE.js";
const d = t`
	:host {
		display: inline-flex;
		align-items: center;
		min-width: 0;
		color: var(--text-primary);
		font-family: var(--font-mono);
		font-size: var(--font-size-sm);
		line-height: var(--line-height-none);
		--chip-size: var(--z-color-swatch-size, 1.25rem);
		--chip-radius: var(--z-color-swatch-radius, var(--radius-sm));
		--chip-gap: var(--space-2);
	}

	:host([size='sm']) {
		font-size: var(--font-size-xs);
		--chip-size: var(--z-color-swatch-size, 1rem);
		--chip-radius: var(--z-color-swatch-radius, var(--radius-xs));
		--chip-gap: var(--space-1-5);
	}

	:host([size='lg']) {
		font-size: var(--font-size-md);
		--chip-size: var(--z-color-swatch-size, 1.75rem);
		--chip-radius: var(--z-color-swatch-radius, var(--radius-md));
		--chip-gap: var(--space-2-5);
	}

	:host([is-round]) {
		--chip-radius: var(--z-color-swatch-radius, var(--radius-full));
	}

	:host([is-hidden]) {
		display: none;
	}

	.color-swatch {
		display: inline-flex;
		align-items: center;
		gap: var(--chip-gap);
		min-width: 0;
		max-width: 100%;
	}

	.color-swatch-chip {
		flex-shrink: 0;
		width: var(--chip-size);
		height: var(--chip-size);
		border-radius: var(--chip-radius);
		background:
			linear-gradient(var(--swatch-color), var(--swatch-color)),
			repeating-conic-gradient(var(--surface-strong) 0 25%, var(--surface-default) 0 50%) 0 0 / 0.5rem 0.5rem;
		outline: 1px solid color-mix(in oklch, var(--text-primary) 14%, transparent);
		outline-offset: -1px;
	}

	.color-swatch-value {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
`, p = c(
  (e) => {
    const o = e.value || "transparent", a = e.label || e.value || "", r = !e.isValueHidden && a !== "", i = a !== "" && !r;
    return /* @__PURE__ */ s("host", { shadowDom: !0, children: /* @__PURE__ */ l("span", { class: "color-swatch", part: "base", children: [
      /* @__PURE__ */ s(
        "span",
        {
          class: "color-swatch-chip",
          part: "chip",
          role: i ? "img" : void 0,
          "aria-label": i ? a : void 0,
          "aria-hidden": !i ? "true" : void 0,
          style: { "--swatch-color": o }
        }
      ),
      r && /* @__PURE__ */ s("span", { class: "color-swatch-value", part: "value", children: a })
    ] }) });
  },
  {
    props: {
      value: { type: String, reflect: !0 },
      label: String,
      size: { type: h("sm", "md", "lg"), reflect: !0 },
      isRound: { type: Boolean, reflect: !0 },
      isValueHidden: { type: Boolean, reflect: !0 },
      isHidden: { type: Boolean, reflect: !0 }
    },
    styles: d
  }
);
n("z-color-swatch", p);
export {
  p as ZColorSwatch
};
