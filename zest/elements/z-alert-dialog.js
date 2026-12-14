// @ts-self-types="./z-alert-dialog.d.ts"
import { c as f, a as m, e as n, f as u, k as b, o as r, j as a, d as h } from "../chunks/define-element-Cn3i3xWi.js";
import { i as v } from "../chunks/interaction-styles-DuizKgDH.js";
import { u as z } from "../chunks/use-prop-BQfR5v1d.js";
import { d as y } from "../chunks/overlay-styles-YQoWHvNT.js";
import { t as p, o as w, c as L } from "../chunks/modal-BuLz-eDI.js";
import { o as c } from "../chunks/prop-types-CXduLMJE.js";
import { u as k } from "../chunks/locale-DQ_PhFLX.js";
import "./z-button.js";
const x = f`
	.trigger {
		display: inline-flex;
	}

	.dialog {
		width: min(var(--z-alert-dialog-width, var(--z-dialog-width, 26rem)), calc(100vw - 2rem));
		background: var(--z-alert-dialog-bg, var(--z-dialog-bg, var(--surface-overlay)));
		border-color: var(--z-alert-dialog-border-color, var(--z-dialog-border-color, var(--border-default)));
		border-radius: var(--z-alert-dialog-radius, var(--z-dialog-radius, var(--radius-lg)));
	}

	.footer {
		padding-top: var(--space-3);
		border-top: var(--control-border-width) solid var(--border-default);
	}

	:host([size='sm']) .dialog { --z-alert-dialog-width: 22rem; }
	:host([size='md']) .dialog { --z-alert-dialog-width: 26rem; }
	:host([size='lg']) .dialog { --z-alert-dialog-width: 36rem; }
	:host([size='xl']) .dialog { --z-alert-dialog-width: 48rem; }
	:host([size='full']) .dialog { width: calc(100vw - 2rem); max-width: calc(100vw - 2rem); }
`, S = m(
  (e) => {
    const d = k(), o = u(), [s, l] = z("isOpen");
    b(() => {
      const i = o.current;
      i && (s ? w(i) : L(i));
    }, [s]);
    const t = (i) => {
      e.isLoading || (i ? (e.confirm(), e.isLoading || l(!1)) : (l(!1), e.cancel()));
    }, g = e.tone || "primary";
    return /* @__PURE__ */ r("host", { shadowDom: !0, children: [
      /* @__PURE__ */ a("div", { class: "trigger", onclick: () => l(!0), children: /* @__PURE__ */ a("slot", { name: "trigger" }) }),
      /* @__PURE__ */ r(
        "dialog",
        {
          class: "dialog",
          part: "base panel",
          ref: o,
          role: "alertdialog",
          "aria-labelledby": e.heading ? "alert-dialog-title" : void 0,
          "aria-describedby": e.description ? "alert-dialog-description" : void 0,
          onkeydown: (i) => p(i, o.current),
          oncancel: (i) => {
            i.preventDefault(), t(!1);
          },
          children: [
            /* @__PURE__ */ r("div", { class: "body", part: "body", children: [
              e.heading && /* @__PURE__ */ a("h2", { id: "alert-dialog-title", class: "title", part: "title", children: e.heading }),
              e.description && /* @__PURE__ */ a("p", { id: "alert-dialog-description", class: "description", part: "description", children: e.description }),
              /* @__PURE__ */ a("slot", {})
            ] }),
            /* @__PURE__ */ r("div", { class: "footer", part: "footer", children: [
              /* @__PURE__ */ a("z-button", { kind: "outline", tone: "primary", "is-disabled": e.isLoading, onclick: () => t(!1), children: e.cancelLabel || d("cancel") }),
              /* @__PURE__ */ a("z-button", { kind: "solid", tone: g, "is-loading": e.isLoading, "is-disabled": e.isLoading, onclick: () => t(!0), children: e.confirmLabel || d("confirm") })
            ] })
          ]
        }
      )
    ] });
  },
  {
    props: {
      isOpen: { type: Boolean, reflect: !0 },
      isLoading: { type: Boolean, reflect: !0 },
      size: { type: c("sm", "md", "lg", "xl", "full"), reflect: !0 },
      heading: String,
      description: String,
      confirmLabel: String,
      cancelLabel: String,
      tone: { type: c("primary", "secondary", "tertiary", "danger"), reflect: !0 },
      confirm: n({ bubbles: !0, composed: !0 }),
      cancel: n({ bubbles: !0, composed: !0 })
    },
    styles: [y, x, v]
  }
);
h("z-alert-dialog", S);
export {
  S as ZAlertDialog
};
