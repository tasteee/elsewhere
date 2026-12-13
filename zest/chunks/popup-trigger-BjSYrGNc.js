import { u as g, k as d } from "./define-element-Cn3i3xWi.js";
import { u as f } from "./hooks-Bi6WwU8Q.js";
const u = Symbol.for("zest/popup-trigger/state"), a = Symbol.for("zest/popup-trigger/notify"), l = Symbol.for("zest/popup-trigger/installed"), h = ["aria-haspopup", "aria-expanded"], S = (e) => {
  const r = e.prototype;
  r[l] || (r[l] = !0, Object.defineProperty(r, "setPopupTrigger", {
    value(t) {
      var o, i;
      const n = this[u] ?? null;
      (n == null ? void 0 : n.haspopup) === (t == null ? void 0 : t.haspopup) && (n == null ? void 0 : n.expanded) === (t == null ? void 0 : t.expanded) || (this[u] = t ? { ...t } : null, (o = this[a]) == null || o.call(this), (i = this.update) == null || i.call(this));
    },
    configurable: !0
  }));
}, x = (e) => e instanceof HTMLElement && typeof e.setPopupTrigger == "function", O = (e, r, t) => {
  if (e) {
    if (x(e)) {
      e.setPopupTrigger({ haspopup: r, expanded: t });
      return;
    }
    e.setAttribute("aria-haspopup", r), e.setAttribute("aria-expanded", t ? "true" : "false");
  }
}, A = () => {
  const e = g(), [r, t] = f(() => e.current[u] ?? null), [, n] = f(0);
  d(() => {
    const s = e.current, p = () => t(s[u] ?? null);
    return s[a] = p, p(), () => {
      s[a] === p && delete s[a];
    };
  }, []), d(() => {
    const s = e.current;
    if (typeof MutationObserver > "u") return;
    const p = new MutationObserver(() => n((b) => b + 1));
    return p.observe(s, { attributes: !0, attributeFilter: h }), () => p.disconnect();
  }, []);
  const o = e.current[u] ?? r, i = e.current.getAttribute("aria-haspopup") ?? void 0, c = e.current.getAttribute("aria-expanded"), P = (o == null ? void 0 : o.haspopup) ?? i, T = (o == null ? void 0 : o.expanded) !== void 0 ? o.expanded ? "true" : "false" : c === "true" || c === "false" ? c : void 0;
  return { ariaHasPopup: P, ariaExpanded: T };
};
export {
  S as e,
  O as s,
  A as u
};
