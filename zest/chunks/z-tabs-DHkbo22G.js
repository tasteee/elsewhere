import { c as P, a as $, e as q, u as I, f as A, k as R, j as o, o as V } from "./define-element-Cn3i3xWi.js";
import { i as K } from "./interaction-styles-DuizKgDH.js";
import { u as U } from "./accessible-Db6mPmsR.js";
import { u as G } from "./use-prop-BQfR5v1d.js";
import { u as y } from "./hooks-Bi6WwU8Q.js";
import { o as j, l as J } from "./prop-types-CXduLMJE.js";
import { u as M, h as Q } from "./child-items-CTb_YxE9.js";
const X = P`
	:host {
		display: block;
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

	.list {
		display: flex;
		overflow-x: auto;
		overflow-y: hidden;
		gap: var(--z-tabs-gap, var(--space-1));
		border-bottom: var(--control-border-width) solid var(--z-tabs-border-color, var(--border-default));
		user-select: none;
		-webkit-user-select: none;
	}

	:host([is-fitted]) .list {
		gap: 0;
	}

	.tab {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		background: transparent;
		border: 0;
		padding: var(--z-tabs-tab-padding, var(--space-3) var(--space-4));
		margin-bottom: calc(var(--control-border-width) * -1);
		font-family: inherit;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-medium);
		color: var(--text-secondary);
		cursor: pointer;
		white-space: nowrap;
		border-bottom: 2px solid transparent;
		transition:
			color var(--motion-fast) var(--ease-enter),
			border-color var(--motion-fast) var(--ease-enter);
	}

	:host([is-fitted]) .tab {
		flex: 1;
	}

	.tab:hover {
		color: var(--text-primary);
	}

	.tab.is-active {
		color: var(--z-tabs-indicator-color, var(--tone));
		border-bottom-color: var(--z-tabs-indicator-color, var(--tone));
	}

	.tab:focus-visible {
		outline: 2px solid var(--border-focus);
		outline-offset: -2px;
		border-radius: var(--radius-sm);
	}

	.tab:disabled {
		opacity: 0.4;
		pointer-events: none;
	}

	.panel {
		padding-top: var(--z-tabs-panel-padding-top, var(--space-5));
		color: var(--text-primary);
	}

	.list-wrap {
		position: relative;
		display: flex;
		align-items: center;
	}

	.list-wrap > .list {
		flex: 1 1 auto;
		min-width: 0;
		scrollbar-width: none;
	}

	.list-wrap > .list::-webkit-scrollbar {
		display: none;
	}

	.scroll-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--text-secondary);
		cursor: pointer;
		flex-shrink: 0;
	}
	.scroll-btn:hover { color: var(--text-primary); background: color-mix(in oklch, var(--text-primary) 8%, transparent); }
	.scroll-btn:focus-visible { outline: 2px solid var(--border-focus); outline-offset: -2px; }

	/* Visual kinds: pill & enclosed */
	:host([kind='pill']) .list {
		border-bottom: none;
		gap: var(--space-1);
		padding: var(--space-1);
		background: var(--surface-subtle);
		border-radius: var(--radius-md);
	}
	:host([kind='pill']) .tab {
		border-bottom: none;
		margin-bottom: 0;
		padding: var(--space-1-5) var(--space-3);
		border-radius: var(--radius-sm);
	}
	:host([kind='pill']) .tab.is-active {
		background: var(--surface-default);
		color: var(--text-primary);
		box-shadow: var(--shadow-card);
	}

	:host([kind='enclosed']) .tab {
		border: var(--control-border-width) solid transparent;
		border-bottom: none;
		border-radius: var(--radius-md) var(--radius-md) 0 0;
		margin-bottom: calc(var(--control-border-width) * -1);
	}
	:host([kind='enclosed']) .tab.is-active {
		background: var(--surface-default);
		border-color: var(--z-tabs-border-color, var(--border-default));
		color: var(--text-primary);
	}

	/* Vertical orientation */
	:host([is-vertical]) .base {
		display: flex;
		align-items: flex-start;
		gap: var(--space-5);
	}
	:host([is-vertical]) .list-wrap {
		flex-direction: column;
		align-items: stretch;
		flex-shrink: 0;
	}
	:host([is-vertical]) .list {
		flex-direction: column;
		border-bottom: none;
		border-inline-end: var(--control-border-width) solid var(--z-tabs-border-color, var(--border-default));
	}
	:host([is-vertical]) .tab {
		justify-content: flex-start;
		margin-bottom: 0;
		margin-inline-end: calc(var(--control-border-width) * -1);
		border-bottom: none;
		border-inline-end: 2px solid transparent;
	}
	:host([is-vertical]) .tab.is-active {
		border-inline-end-color: var(--z-tabs-indicator-color, var(--tone));
	}
	:host([is-vertical]) .panel {
		padding-top: 0;
		flex: 1 1 auto;
		min-width: 0;
	}
`, se = $(
  (s) => {
    const p = I(), c = A(), [B, C] = G("value");
    R(() => {
      var e, t;
      c.current !== void 0 && ((t = (e = p.current.shadowRoot) == null ? void 0 : e.querySelector(`#tab-${c.current}`)) == null || t.focus(), c.current = void 0);
    });
    const [L, O] = y([]), F = M("z-tab", ["is-disabled"]).map((e) => ({
      value: e.value,
      label: e.label,
      isDisabled: Q(e, "is-disabled"),
      slot: e.slot
    })), N = Array.isArray(s.tabs) ? s.tabs : [], r = [...F, ...N], f = r.find((e) => e.value === B && !e.isDisabled), h = r.find((e) => !e.isDisabled), d = (f == null ? void 0 : f.value) ?? (h == null ? void 0 : h.value), g = (e) => {
      e.isDisabled || e.value === d || (C(e.value), s.change({ value: e.value }));
    }, w = () => getComputedStyle(p.current).direction === "rtl", b = A(), [T, x] = y(!1), [E, k] = y(!1), m = () => {
      const e = b.current;
      if (!e || s.isVertical) {
        x(!1), k(!1);
        return;
      }
      x(e.scrollLeft > 2), k(e.scrollLeft + e.clientWidth < e.scrollWidth - 2);
    };
    R(() => {
      m();
      const e = b.current;
      if (!e || typeof ResizeObserver > "u") return;
      const t = new ResizeObserver(m);
      return t.observe(e), () => t.disconnect();
    }, [r.length, s.isVertical]);
    const z = (e) => {
      var t;
      (t = b.current) == null || t.scrollBy({ left: e * 160, behavior: "smooth" });
    }, H = (e, t) => {
      var v, S;
      const i = s.isVertical ? "ArrowDown" : w() ? "ArrowLeft" : "ArrowRight", l = s.isVertical ? "ArrowUp" : w() ? "ArrowRight" : "ArrowLeft";
      let a = t, n = 1;
      if (e.key === i) a = t + 1;
      else if (e.key === l)
        a = t - 1, n = -1;
      else if (e.key === "Home") a = 0;
      else if (e.key === "End")
        a = r.length - 1, n = -1;
      else return;
      e.preventDefault();
      for (let D = 0; D < r.length; D++) {
        const u = (a % r.length + r.length) % r.length;
        if (!r[u].isDisabled) {
          c.current = u, g(r[u]), r[u].value === d && ((S = (v = p.current.shadowRoot) == null ? void 0 : v.querySelector(`#tab-${u}`)) == null || S.focus(), c.current = void 0);
          break;
        }
        a += n;
      }
    }, Z = (e, t) => {
      const l = t.target.assignedNodes().length > 0;
      O((a) => {
        const n = a.filter((v) => v !== e);
        return l ? [...n, e] : n;
      });
    }, W = U();
    return /* @__PURE__ */ o("host", { shadowDom: !0, children: /* @__PURE__ */ V("div", { class: "base", part: "base", children: [
      /* @__PURE__ */ V("div", { class: "list-wrap", children: [
        T && /* @__PURE__ */ o("button", { type: "button", class: "scroll-btn", tabindex: -1, "aria-hidden": "true", onclick: () => z(-1), children: "‹" }),
        /* @__PURE__ */ o(
          "div",
          {
            ref: b,
            class: "list",
            part: "header",
            role: "tablist",
            "aria-orientation": s.isVertical ? "vertical" : "horizontal",
            "aria-label": W,
            onscroll: m,
            children: r.map((e, t) => {
              const i = e.value === d;
              return /* @__PURE__ */ o(
                "button",
                {
                  type: "button",
                  class: i ? "tab is-active" : "tab",
                  part: "trigger",
                  role: "tab",
                  id: `tab-${t}`,
                  "aria-controls": `panel-${t}`,
                  "aria-selected": i ? "true" : "false",
                  tabindex: i ? "0" : "-1",
                  disabled: e.isDisabled,
                  onclick: () => {
                    e.value !== d && (c.current = t), g(e);
                  },
                  onkeydown: (l) => H(l, t),
                  children: e.slot ? /* @__PURE__ */ o("slot", { name: e.slot }) : e.label
                },
                e.value
              );
            })
          }
        ),
        E && /* @__PURE__ */ o("button", { type: "button", class: "scroll-btn", tabindex: -1, "aria-hidden": "true", onclick: () => z(1), children: "›" })
      ] }, "tablist-wrap"),
      r.map((e, t) => {
        const i = e.value === d, l = L.includes(e.value), a = i && l;
        return /* @__PURE__ */ o(
          "div",
          {
            id: `panel-${t}`,
            class: "panel",
            part: "panel",
            role: l ? "tabpanel" : void 0,
            "aria-labelledby": `tab-${t}`,
            tabindex: a ? "0" : void 0,
            hidden: !a,
            children: /* @__PURE__ */ o("slot", { name: e.value, onslotchange: (n) => Z(e.value, n) })
          },
          e.value
        );
      })
    ] }) });
  },
  {
    props: {
      value: { type: String, reflect: !0 },
      tabs: { type: J() },
      kind: { type: j("underline", "pill", "enclosed"), reflect: !0 },
      tone: { type: j("primary", "secondary", "tertiary"), reflect: !0 },
      isVertical: { type: Boolean, reflect: !0 },
      isFitted: { type: Boolean, reflect: !0 },
      isHidden: { type: Boolean, reflect: !0 },
      change: q({ bubbles: !0, composed: !0 })
    },
    styles: [X, K]
  }
), ie = $(
  () => /* @__PURE__ */ o("host", { shadowDom: !0, children: /* @__PURE__ */ o("span", { class: "base", part: "base", children: /* @__PURE__ */ o("slot", {}) }) }),
  {
    props: {
      value: { type: String, reflect: !0 },
      isDisabled: { type: Boolean, reflect: !0 }
    },
    styles: P`
			:host {
				display: inline-flex;
				align-items: center;
				gap: var(--space-2);
			}

			.base {
				display: inline-flex;
				align-items: center;
				gap: var(--z-tab-gap, var(--space-2));
			}
		`
  }
);
export {
  ie as Z,
  se as a
};
