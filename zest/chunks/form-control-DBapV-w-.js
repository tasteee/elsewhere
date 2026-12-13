import { u as X, f as R, p as Z, q as $, r as x, k as A, d as tt } from "./define-element-Cn3i3xWi.js";
import { u as F } from "./hooks-Bi6WwU8Q.js";
import { u as et } from "./locale-DQ_PhFLX.js";
const E = Symbol.for("zest/form-control/internals"), S = Symbol.for("zest/form-control/custom-message"), B = Symbol.for("zest/form-control/custom-validity-wrapped"), Y = Symbol.for("zest/form-control/restore"), V = Symbol.for("zest/form-control/interacted"), H = Symbol.for("zest/form-control/is-user-invalid"), D = Symbol.for("zest/form-control/silent-check"), O = Symbol.for("zest/form-control/sync-validity"), K = [
  "valueMissing",
  "typeMismatch",
  "patternMismatch",
  "tooLong",
  "tooShort",
  "rangeUnderflow",
  "rangeOverflow",
  "stepMismatch",
  "badInput"
], ft = {
  customValidity: { type: String, reflect: !0 }
}, d = (t) => t ? String(t) : "", st = (t) => d(t.customValidity ?? t[S] ?? t.getAttribute("custom-validity")), rt = (t) => {
  const e = t.constructor.observedAttributes;
  return Array.isArray(e) && e.includes("custom-validity");
}, it = (t, e) => {
  let n = e;
  for (; n; ) {
    if (n === t) return !0;
    const i = n.assignedSlot;
    if (i) {
      n = i;
      continue;
    }
    const o = n.parentNode;
    n = o instanceof ShadowRoot ? o.host : o;
  }
  return !1;
}, q = (t, e, n) => {
  const i = t == null ? void 0 : t.states;
  i && (n ? i.add(e) : i.delete(e));
}, W = (t) => {
  if (t[E] !== void 0) return t[E];
  const e = typeof t.attachInternals == "function";
  return t[E] = e ? t.attachInternals() : null, t[E];
}, ot = (t) => {
  const e = {}, n = t;
  if (!(n != null && n.validity)) return { flags: e, message: "" };
  for (const i of K) n.validity[i] && (e[i] = !0);
  return { flags: e, message: n.validationMessage ?? "" };
}, nt = (t) => Object.values(t).some(Boolean), mt = (t) => {
  var T;
  const e = X(), [n, i] = F(!1), o = W(e.current), [l, r] = F(() => (o == null ? void 0 : o.form) ?? null), [u, v] = F({
    isInvalid: !1,
    isUserInvalid: !1,
    validationMessage: ""
  }), w = et(), p = R(t);
  p.current = t;
  const C = R(n);
  C.current = n;
  const z = R(w);
  z.current = w;
  const J = () => {
    if (!o) return;
    const s = p.current;
    !!(s.isDisabled || C.current) ? o.setFormValue(null) : o.setFormValue(s.value, s.value);
  }, b = () => {
    var N, U, j, _;
    const s = e.current, a = p.current, m = !!(a.isDisabled || C.current) || !!a.isReadOnly;
    let c = !1, g = "", k = !1;
    if (m)
      o == null || o.setValidity({});
    else {
      const y = ot((N = a.control) == null ? void 0 : N.current), L = st(s);
      k = !!L;
      const M = { ...y.flags, ...(U = a.validity) == null ? void 0 : U.flags };
      if (L && (M.customError = !0), c = nt(M), g = L || ((j = a.validity) == null ? void 0 : j.message) || y.message || (c ? z.current("invalidValue") : ""), o) {
        const Q = (_ = a.control) == null ? void 0 : _.current;
        c ? o.setValidity(M, g, Q) : o.setValidity({}), c = !o.validity.valid, g = o.validationMessage;
      }
    }
    const I = c && (!!s[V] || k);
    s[H] = I, q(o, "invalid", c), q(o, "user-invalid", I), v((y) => y.isInvalid === c && y.isUserInvalid === I && y.validationMessage === g ? y : { isInvalid: c, isUserInvalid: I, validationMessage: g });
  }, h = () => {
    e.current[V] || (e.current[V] = !0, b());
  };
  Z((s) => r(s)), $((s) => i(s)), x(() => {
    e.current[V] = !1, p.current.onReset(), b();
  }), e.current[Y] = t.onRestore, e.current[O] = b, A(() => {
    J(), b();
  }), A(() => {
    const s = e.current, a = (c) => {
      it(s, c.relatedTarget) || h();
    }, f = () => h(), m = () => {
      s[D] || h();
    };
    return s.addEventListener("focusout", a), s.addEventListener("change", f), s.addEventListener("invalid", m), () => {
      s.removeEventListener("focusout", a), s.removeEventListener("change", f), s.removeEventListener("invalid", m);
    };
  }, []), A(() => {
    const s = l ?? (o == null ? void 0 : o.form) ?? null;
    if (!s) return;
    const a = () => h();
    return s.addEventListener("submit", a), () => s.removeEventListener("submit", a);
  }, [l]), A(() => {
    const s = e.current;
    if (rt(s) || typeof MutationObserver > "u") return;
    const a = new MutationObserver(() => {
      var f;
      s[S] = d(s.getAttribute("custom-validity")), b(), (f = s.update) == null || f.call(s);
    });
    return a.observe(s, { attributes: !0, attributeFilter: ["custom-validity"] }), () => a.disconnect();
  }, []);
  const P = () => {
    const s = o == null ? void 0 : o.form;
    s && s.requestSubmit();
  };
  return A(() => {
    var f;
    if (!t.submitsOnEnter) return;
    const s = (f = t.control) == null ? void 0 : f.current;
    if (!s) return;
    const a = (m) => {
      m.key !== "Enter" || m.isComposing || m.defaultPrevented || t.isDisabled || n || t.isReadOnly || (m.preventDefault(), P());
    };
    return s.addEventListener("keydown", a), () => s.removeEventListener("keydown", a);
  }, [(T = t.control) == null ? void 0 : T.current, t.submitsOnEnter, t.isDisabled, n, t.isReadOnly]), {
    internals: o,
    isFormDisabled: n,
    isInvalid: u.isInvalid,
    isUserInvalid: u.isUserInvalid,
    validationMessage: u.validationMessage,
    markInteracted: h,
    requestSubmit: P
  };
}, at = () => {
  const t = { valid: !0 };
  for (const e of K) t[e] = !1;
  return t.customError = !1, t;
}, lt = () => document.createDocumentFragment().childNodes, G = (t) => {
  if (t[B]) return;
  t[B] = !0;
  const e = Object.getOwnPropertyDescriptor(t, "customValidity");
  if (e != null && e.get && (e != null && e.set)) {
    Object.defineProperty(t, "customValidity", {
      configurable: !0,
      get() {
        return d(e.get.call(this));
      },
      set(n) {
        var l, r;
        const i = d(n);
        if (d(e.get.call(this)) === i) {
          !i && this.hasAttribute("custom-validity") && this.removeAttribute("custom-validity");
          return;
        }
        e.set.call(this, i || void 0), i || (this.hasAttribute("custom-validity") && this.removeAttribute("custom-validity"), (l = this.updated) == null || l.then(() => {
          !d(e.get.call(this)) && this.hasAttribute("custom-validity") && this.removeAttribute("custom-validity");
        })), (r = this[O]) == null || r.call(this);
      }
    });
    return;
  }
  Object.defineProperty(t, "customValidity", {
    configurable: !0,
    get() {
      return d(this[S] ?? this.getAttribute("custom-validity"));
    },
    set(n) {
      var r, u;
      const i = d(n), o = d(this[S] ?? this.getAttribute("custom-validity")), l = i ? this.getAttribute("custom-validity") === i : !this.hasAttribute("custom-validity");
      o === i && l || (this[S] = i, i ? this.getAttribute("custom-validity") !== i && this.setAttribute("custom-validity", i) : this.hasAttribute("custom-validity") && this.removeAttribute("custom-validity"), (r = this[O]) == null || r.call(this), (u = this.update) == null || u.call(this));
    }
  });
}, vt = (t, e) => {
  const n = e.prototype, i = (r) => W(r);
  Object.getOwnPropertyDescriptor(n, "checkValidity") || Object.defineProperties(n, {
    form: { get() {
      var r;
      return ((r = i(this)) == null ? void 0 : r.form) ?? null;
    }, configurable: !0 },
    validity: { get() {
      var r;
      return ((r = i(this)) == null ? void 0 : r.validity) ?? at();
    }, configurable: !0 },
    validationMessage: { get() {
      var r;
      return ((r = i(this)) == null ? void 0 : r.validationMessage) ?? "";
    }, configurable: !0 },
    willValidate: { get() {
      var r;
      return ((r = i(this)) == null ? void 0 : r.willValidate) ?? !1;
    }, configurable: !0 },
    labels: { get() {
      var r;
      return ((r = i(this)) == null ? void 0 : r.labels) ?? lt();
    }, configurable: !0 },
    isUserInvalid: { get() {
      return !!this[H];
    }, configurable: !0 },
    checkValidity: {
      value() {
        var r;
        this[D] = !0;
        try {
          return ((r = i(this)) == null ? void 0 : r.checkValidity()) ?? !0;
        } finally {
          this[D] = !1;
        }
      },
      configurable: !0
    },
    reportValidity: {
      value() {
        var v;
        const r = i(this);
        if (!r) return !0;
        const u = r.reportValidity();
        return u || (this[V] = !0, (v = this[O]) == null || v.call(this)), u;
      },
      configurable: !0
    },
    setCustomValidity: {
      value(r) {
        this.customValidity = d(r);
      },
      configurable: !0
    },
    formStateRestoreCallback: {
      value(r, u) {
        var v;
        (v = this[Y]) == null || v.call(this, r, u);
      },
      configurable: !0
    }
  });
  const l = Object.getOwnPropertyDescriptor(e, "observedAttributes");
  if (l != null && l.get) {
    const r = l.get;
    let u;
    Object.defineProperty(e, "observedAttributes", {
      configurable: !0,
      get() {
        return u || (u = r.call(this), G(n)), u;
      }
    });
  }
  tt(t, e), l != null && l.get ? e.observedAttributes : G(n);
};
export {
  ft as c,
  vt as d,
  mt as u
};
