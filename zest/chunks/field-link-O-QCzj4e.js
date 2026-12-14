import { u as k, f as L, k as v } from "./define-element-Cn3i3xWi.js";
import { u as I } from "./hooks-Bi6WwU8Q.js";
import { b as z, c as N } from "./accessible-Db6mPmsR.js";
import { r as m } from "./misuse-BkfjLjP6.js";
const D = "statechange", r = Symbol.for("zest/field-link/link"), u = Symbol.for("zest/field-link/notify"), y = Symbol.for("zest/field-link/state"), T = Symbol.for("zest/field-link/installed"), M = ["aria-label", "aria-labelledby"], b = (e) => {
  const t = e == null ? void 0 : e.trim();
  return t || void 0;
}, A = (e) => ({
  labelText: b(e.labelText),
  descriptionText: b(e.descriptionText)
}), S = (e, t) => (e == null ? void 0 : e.labelText) === (t == null ? void 0 : t.labelText) && (e == null ? void 0 : e.descriptionText) === (t == null ? void 0 : t.descriptionText), B = (e, t) => e !== null && e.isRequired === t.isRequired && e.isDisabled === t.isDisabled && e.isReadOnly === t.isReadOnly && e.size === t.size && e.isInvalid === t.isInvalid && e.isUserInvalid === t.isUserInvalid && e.validationMessage === t.validationMessage, x = (e) => e === "xs" || e === "sm" || e === "md" || e === "lg" ? e : "md", w = (e) => {
  const t = e.prototype;
  t[T] || (t[T] = !0, Object.defineProperties(t, {
    linkField: {
      value(i) {
        var c, d;
        const l = A(i);
        S(this[r] ?? null, l) || (this[r] = l, (c = this[u]) == null || c.call(this), (d = this.update) == null || d.call(this));
      },
      configurable: !0
    },
    unlinkField: {
      value() {
        var i, l;
        this[r] && (this[r] = null, (i = this[u]) == null || i.call(this), (l = this.update) == null || l.call(this));
      },
      configurable: !0
    }
  }));
}, O = (e) => e instanceof HTMLElement && typeof e.linkField == "function" && typeof e.unlinkField == "function", K = (e, t) => {
  const i = t.filter(O);
  return i.length === 1 ? i[0] : i.length === 0 ? (m(e, "field-missing-control", "z-field: expected one Zest form control in the default slot, found none."), null) : (m(e, "field-multiple-controls", "z-field: expected one control, found multiple. Put each control in its own z-field or use a group element."), null);
}, _ = (e) => {
  const t = e[y];
  return t ? { ...t } : {
    isRequired: !!e.isRequired,
    isDisabled: !!e.isDisabled,
    isReadOnly: !!e.isReadOnly,
    size: x(e.size),
    isInvalid: e.validity ? !e.validity.valid : !1,
    isUserInvalid: !!e.isUserInvalid,
    validationMessage: e.validationMessage ?? ""
  };
}, $ = (e) => {
  _(e).isDisabled || (typeof e.activateFromLabel == "function" ? e.activateFromLabel() : e.focus());
}, q = (e, t) => {
  const i = b(t), l = z(e);
  return i ? (l && l !== i && m(
    e,
    "field-label-conflict",
    `${e.localName}: inside a z-field labeled "${i}", but also has an accessible name "${l}". Remove aria-label/aria-labelledby on the control so the field label is the single source.`
  ), i) : l ?? N(e);
}, P = (e) => {
  const t = k(), [i, l] = I(() => t.current[r] ?? null), [, c] = I(0), d = L(null), p = L({ fn: e.onActivateFromLabel });
  p.current.fn = e.onActivateFromLabel;
  const s = {
    isRequired: !!e.isRequired,
    isDisabled: !!e.isDisabled,
    isReadOnly: !!e.isReadOnly,
    size: x(e.size),
    isInvalid: !!e.isInvalid,
    isUserInvalid: !!e.isUserInvalid,
    validationMessage: e.validationMessage ?? ""
  };
  t.current[y] = s, v(() => {
    const n = t.current, a = () => l(n[r] ?? null);
    return n[u] = a, a(), () => {
      n[u] === a && delete n[u];
    };
  }, []), v(() => {
    const n = t.current;
    if (typeof MutationObserver > "u") return;
    const a = new MutationObserver(() => c((f) => f + 1));
    return a.observe(n, { attributes: !0, attributeFilter: M }), () => a.disconnect();
  }, []), v(() => {
    const n = t.current;
    if (!e.onActivateFromLabel) {
      delete n.activateFromLabel;
      return;
    }
    const a = () => {
      var f, F;
      return (F = (f = p.current).fn) == null ? void 0 : F.call(f);
    };
    return n.activateFromLabel = a, () => {
      n.activateFromLabel === a && delete n.activateFromLabel;
    };
  }, [!!e.onActivateFromLabel]), v(() => {
    const n = d.current;
    B(n, s) || (d.current = s, (n !== null || t.current[r] != null) && t.current.dispatchEvent(new CustomEvent(D, {
      bubbles: !1,
      composed: !1,
      detail: { ...s }
    })));
  }, [
    s.isRequired,
    s.isDisabled,
    s.isReadOnly,
    s.size,
    s.isInvalid,
    s.isUserInvalid,
    s.validationMessage
  ]);
  const o = t.current[r] ?? i, E = q(t.current, o == null ? void 0 : o.labelText), R = o == null ? void 0 : o.descriptionText, h = s.isUserInvalid && s.validationMessage ? s.validationMessage : void 0;
  return {
    accessibleName: E,
    descriptionText: R,
    errorText: h,
    isFieldLinked: o !== null
  };
};
export {
  D as F,
  _ as a,
  $ as b,
  w as e,
  O as i,
  K as r,
  P as u
};
