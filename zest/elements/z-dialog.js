// @ts-self-types="./z-dialog.d.ts"
import { c as L, a as M, e as x, u as P, f, k as y, o as c, j as r, d as Y } from "../chunks/define-element-Cn3i3xWi.js";
import { i as j } from "../chunks/interaction-styles-DuizKgDH.js";
import { u as E } from "../chunks/accessible-Db6mPmsR.js";
import { u as N } from "../chunks/use-prop-BQfR5v1d.js";
import { u as R } from "../chunks/hooks-Bi6WwU8Q.js";
import { d as X } from "../chunks/overlay-styles-YQoWHvNT.js";
import { i as F, t as I, o as T, c as A } from "../chunks/modal-BuLz-eDI.js";
import { u as U } from "../chunks/locale-DQ_PhFLX.js";
import { o as z } from "../chunks/prop-types-CXduLMJE.js";
import { u as Z } from "../chunks/responsive-BYfA2Wky.js";
const $ = L`
	.trigger {
		display: inline-flex;
	}

	.dialog[data-layout='drawer'] {
		position: fixed;
		inset: auto 0 0 0;
		margin: 0;
		width: 100%;
		max-width: none;
		height: auto;
		max-height: var(--z-drawer-size, 90vh);
		max-height: var(--z-drawer-size, 90dvh);
		border-radius: var(--z-dialog-radius, var(--radius-xl)) var(--z-dialog-radius, var(--radius-xl)) 0 0;
		scale: 1;
		translate: 0 calc(100% * var(--motion-travel));
		transition:
			opacity var(--motion-exit-slow) var(--ease-exit),
			translate var(--motion-exit-slow) var(--ease-exit);
		touch-action: none;
	}

	.dialog[data-layout='drawer'][data-state='open'] {
		scale: 1;
		translate: 0 0;
		transition:
			opacity var(--motion-slow) var(--ease-enter),
			translate var(--motion-slow) var(--ease-enter);
	}

	.dialog[data-layout='drawer'].is-dragging {
		transition: none;
	}

	.dialog[data-layout='drawer']::backdrop {
		transition: opacity var(--motion-exit-slow) var(--ease-exit);
	}

	.dialog[data-layout='drawer'][data-state='open']::backdrop {
		transition: opacity var(--motion-slow) var(--ease-enter);
	}

	.handle-area {
		display: flex;
		justify-content: center;
		padding: var(--space-3) 0 var(--space-1);
		cursor: grab;
		touch-action: none;
	}

	.handle-area[hidden] {
		display: none;
	}

	.handle-area:active {
		cursor: grabbing;
	}

	.handle {
		width: 2.5rem;
		height: 0.3125rem;
		border-radius: var(--radius-full);
		background: var(--border-default);
	}

	.dialog[data-layout='drawer'] .body {
		flex: 1;
		padding-top: var(--space-2);
	}

	.dialog[data-layout='drawer']:not(.has-footer) .body {
		padding-bottom: max(var(--space-6), env(safe-area-inset-bottom, 0px));
	}

	.dialog[data-layout='drawer'] .footer {
		padding-bottom: max(var(--space-6), env(safe-area-inset-bottom, 0px));
	}

	:host([size='sm']) .dialog:not([data-layout='drawer']) { --z-dialog-width: 22rem; }
	:host([size='md']) .dialog:not([data-layout='drawer']) { --z-dialog-width: 30rem; }
	:host([size='lg']) .dialog:not([data-layout='drawer']) { --z-dialog-width: 42rem; }
	:host([size='xl']) .dialog:not([data-layout='drawer']) { --z-dialog-width: 56rem; }
	:host([size='full']) .dialog:not([data-layout='drawer']) {
		width: calc(100vw - 2rem);
		max-width: calc(100vw - 2rem);
		max-height: calc(100dvh - 2rem);
	}

	.header {
		position: sticky;
		inset-block-start: 0;
		z-index: 1;
		background: var(--z-dialog-bg, var(--surface-overlay));
	}

	.footer {
		position: sticky;
		inset-block-end: 0;
		z-index: 1;
		background: var(--z-dialog-bg, var(--surface-overlay));
		border-top: var(--control-border-width) solid var(--border-default);
	}
`, k = (t, m) => {
  const i = m.getBoundingClientRect();
  return i.width === 0 && i.height === 0 ? !1 : t.clientX < i.left || t.clientX > i.right || t.clientY < i.top || t.clientY > i.bottom;
}, q = M(
  (t) => {
    const m = U(), i = P(), o = f(), n = f(null), l = f(0), d = f(!1), [u, v] = N("isOpen"), [w, C] = R(!1), s = Z(i, t.drawerBelow, "viewport");
    y(() => {
      const e = o.current;
      e && (u ? (e.style.translate = "", T(e) && t.open()) : A(e));
    }, [u]), y(() => {
      const e = o.current;
      if (!e) return;
      const a = () => {
        u && v(!1), t.close();
      };
      return e.addEventListener("close", a), () => e.removeEventListener("close", a);
    }, [u]), y(() => {
      !s && o.current && (o.current.style.translate = "", o.current.classList.remove("is-dragging"), n.current = null, l.current = 0);
    }, [s]);
    const g = () => v(!1), S = E(), D = (e) => {
      const a = o.current;
      if (!a || t.isStatic) {
        d.current = !1;
        return;
      }
      d.current = e.target === a && k(e, a);
    }, B = (e) => {
      const a = o.current;
      if (!a || t.isStatic || e.target !== a) {
        d.current = !1;
        return;
      }
      const h = e.detail === 0 && e.clientX === 0 && e.clientY === 0 || d.current && k(e, a);
      d.current = !1, h && g();
    }, H = (e) => {
      var p, h;
      if (!s) return;
      n.current = e.clientY, l.current = 0;
      const a = o.current;
      a && a.classList.add("is-dragging"), (h = (p = e.currentTarget).setPointerCapture) == null || h.call(p, e.pointerId);
    }, O = (e) => {
      if (n.current == null) return;
      const a = o.current;
      a && (l.current = Math.max(0, e.clientY - n.current), a.style.translate = `0 ${l.current}px`);
    }, b = () => {
      const e = o.current;
      if (n.current == null || !e) return;
      n.current = null, e.classList.remove("is-dragging");
      const a = Math.min(160, e.offsetHeight * 0.4);
      e.style.translate = "", !t.isStatic && (l.current ?? 0) > a && g();
    };
    return /* @__PURE__ */ c("host", { shadowDom: !0, "data-drawer": s ? "" : null, children: [
      /* @__PURE__ */ r("div", { class: "trigger", onclick: () => !t.isDisabled && v(!0), children: /* @__PURE__ */ r("slot", { name: "trigger" }) }),
      /* @__PURE__ */ c(
        "dialog",
        {
          class: w ? "dialog has-footer" : "dialog",
          part: "base panel",
          "data-layout": s ? "drawer" : "dialog",
          ref: o,
          onpointerdown: D,
          onclick: B,
          onkeydown: (e) => I(e, o.current),
          oncancel: (e) => F(e, g, t.isStatic),
          "aria-labelledby": t.heading ? "dialog-title" : void 0,
          "aria-label": t.heading ? void 0 : S,
          "aria-describedby": t.description ? "dialog-description" : void 0,
          children: [
            /* @__PURE__ */ r(
              "div",
              {
                class: "handle-area",
                hidden: !s,
                onpointerdown: H,
                onpointermove: O,
                onpointerup: b,
                onpointercancel: b,
                children: /* @__PURE__ */ r("span", { class: "handle", part: "handle", "aria-hidden": "true" })
              }
            ),
            /* @__PURE__ */ c("div", { class: "body", part: "body", children: [
              (t.heading || !t.isCloseHidden) && /* @__PURE__ */ c("div", { class: "header", part: "header", children: [
                t.heading ? /* @__PURE__ */ r("h2", { id: "dialog-title", class: "title", part: "title", children: t.heading }) : /* @__PURE__ */ r("span", {}),
                !t.isCloseHidden && /* @__PURE__ */ r("button", { type: "button", class: "close", part: "close", "aria-label": m("close"), onclick: g, children: /* @__PURE__ */ c("svg", { viewBox: "0 0 24 24", children: [
                  /* @__PURE__ */ r("line", { x1: "6", y1: "6", x2: "18", y2: "18" }),
                  /* @__PURE__ */ r("line", { x1: "18", y1: "6", x2: "6", y2: "18" })
                ] }) })
              ] }),
              t.description && /* @__PURE__ */ r("p", { id: "dialog-description", class: "description", part: "description", children: t.description }),
              /* @__PURE__ */ r("slot", {})
            ] }),
            /* @__PURE__ */ r("div", { class: "footer", part: "footer", style: w ? "" : "display: none", children: /* @__PURE__ */ r(
              "slot",
              {
                name: "footer",
                onslotchange: (e) => C(e.target.assignedNodes().length > 0)
              }
            ) })
          ]
        }
      )
    ] });
  },
  {
    props: {
      isOpen: { type: Boolean, reflect: !0 },
      heading: String,
      description: String,
      size: { type: z("sm", "md", "lg", "xl", "full"), reflect: !0 },
      drawerBelow: { type: z("small", "medium", "large", "extra-large"), reflect: !0 },
      isCloseHidden: { type: Boolean, reflect: !0 },
      isStatic: { type: Boolean, reflect: !0 },
      isDisabled: { type: Boolean, reflect: !0 },
      open: x({ bubbles: !0, composed: !0 }),
      close: x({ bubbles: !0, composed: !0 })
    },
    styles: [X, $, j]
  }
);
Y("z-dialog", q);
export {
  q as ZDialog
};
