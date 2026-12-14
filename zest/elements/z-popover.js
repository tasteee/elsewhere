// @ts-self-types="./z-popover.d.ts"
import { c as E, a as P, e as x, u as k, f as u, k as d, o as D, j as a, d as O } from "../chunks/define-element-Cn3i3xWi.js";
import { i as R } from "../chunks/interaction-styles-DuizKgDH.js";
import { u as B } from "../chunks/accessible-Db6mPmsR.js";
import { s as F } from "../chunks/popup-trigger-BjSYrGNc.js";
import { g as L } from "../chunks/focus-aE5y9_7D.js";
import { u as S } from "../chunks/use-prop-BQfR5v1d.js";
import { f as T } from "../chunks/overlay-styles-YQoWHvNT.js";
import { o as j, h as y, s as A, a as C, b as I, c as N } from "../chunks/overlay-BLgwMxw8.js";
const H = E`
	.trigger {
		display: inline-flex;
	}

	.surface {
		max-width: var(--z-popover-max-width, var(--z-overlay-max-width, 22rem));
		min-width: var(--z-popover-min-width, 12rem);
		padding: var(--z-popover-padding, var(--z-overlay-padding, var(--space-4)));
		background: var(--z-popover-bg, var(--z-overlay-bg, var(--surface-overlay)));
		border-color: var(--z-popover-border-color, var(--z-overlay-border-color, var(--border-default)));
		border-radius: var(--z-popover-radius, var(--z-overlay-radius, var(--radius-md)));
		pointer-events: auto;
	}
`, K = P(
  (r) => {
    const i = k(), c = u(), f = u(), [o, l] = S("isOpen"), s = u(void 0), h = () => {
      const e = c.current;
      if (!e) return;
      const [t] = L(e);
      t ? t.focus() : e.focus();
    }, p = () => {
      var e;
      return (e = f.current) == null ? void 0 : e.assignedElements({ flatten: !0 })[0];
    }, w = () => {
      var e;
      return (e = p()) == null ? void 0 : e.focus();
    }, m = () => {
      F(p(), "dialog", !!o);
    };
    d(m, [o]), d(() => {
      const e = !!o;
      if (s.current === void 0) {
        s.current = e;
        return;
      }
      s.current !== e && (s.current = e, r.toggle({ open: e }));
    }, [o]), d(() => {
      const e = c.current;
      if (!e || !o) {
        e && y(e);
        return;
      }
      A(e), h();
      const t = () => I(
        e,
        N(i.current, e, {
          placement: r.placement || "bottom",
          offset: r.offset ?? 8
        })
      ), v = C(i.current, e, t), g = (n) => {
        n.composedPath().includes(i.current) || l(!1);
      }, b = (n) => {
        n.key === "Escape" && (n.preventDefault(), l(!1), w());
      };
      return document.addEventListener("pointerdown", g), document.addEventListener("keydown", b), () => {
        v(), document.removeEventListener("pointerdown", g), document.removeEventListener("keydown", b), y(e);
      };
    }, [o, r.placement, r.offset]);
    const z = B();
    return /* @__PURE__ */ D("host", { shadowDom: !0, children: [
      /* @__PURE__ */ a("div", { class: "trigger", onclick: () => !r.isDisabled && l(!o), children: /* @__PURE__ */ a("slot", { ref: f, name: "trigger", onslotchange: m }) }),
      /* @__PURE__ */ a("div", { ref: c, class: "surface", part: "base panel", popover: "manual", role: "dialog", tabindex: "-1", "aria-label": z, children: /* @__PURE__ */ a("slot", {}) })
    ] });
  },
  {
    props: {
      ...j,
      isOpen: { type: Boolean, reflect: !0 },
      isDisabled: { type: Boolean, reflect: !0 },
      toggle: x({ bubbles: !0, composed: !0 })
    },
    styles: [T, H, R]
  }
);
O("z-popover", K);
export {
  K as ZPopover
};
