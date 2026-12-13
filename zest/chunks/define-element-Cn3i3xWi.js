var at = Object.defineProperty;
var lt = (s, t, e) => t in s ? at(s, t, { enumerable: !0, configurable: !0, writable: !0, value: e }) : s[t] = e;
var $ = (s, t, e) => lt(s, typeof t != "symbol" ? t + "" : t, e);
const C = (s) => Symbol.for(`atomico/${s}`), z = (s) => ({ current: s });
function ft(s, t) {
  const e = s.length;
  if (e !== t.length) return !1;
  for (let n = 0; n < e; n++)
    if (s[n] !== t[n]) return !1;
  return !0;
}
const A = (s) => typeof s == "function", y = (s) => s !== null && typeof s == "object", { isArray: X } = Array;
function q(s, t, e = !1) {
  let n;
  const o = (i) => {
    for (let a = 0; a < i.length; a++) {
      const h = i[a];
      if (h && X(h))
        o(h);
      else {
        const c = typeof h, r = c === "function";
        if (!e && (h == null || r || c === "boolean") || r)
          continue;
        if (c === "string" || c === "number")
          n = (n ?? "") + h;
        else {
          const f = h === !0 ? "" : h || "";
          n != null && (t(n), n = null), t(f);
        }
      }
    }
  };
  o(s), n != null && t(n);
}
const J = (s, t, e, n) => (s.addEventListener(t, e, n), () => s.removeEventListener(t, e)), L = C("hooks");
globalThis[L] = globalThis[L] || {};
let N = globalThis[L];
const W = "unmount", ut = C("hook/suspense"), H = (s) => {
  const { i: t, hooks: e } = N.c, n = e[t] = e[t] || {};
  return n.value = s(n.value), N.c.i++, e[t].value;
}, I = (s, t) => {
  const { i: e, hooks: n } = N.c;
  n[s] = n[s] || {}, n[s][e] = t, N.c.i++;
}, ht = (s) => H((t = z(s)) => t), K = () => H((s = z(N.c.host)) => s), Jt = () => N.c.update, dt = (s, t, e = 0) => {
  let n = {}, o = !1;
  return { render: (c) => {
    N.c = { host: t, hooks: n, update: s, i: 0, id: e };
    let r;
    try {
      o = !1, r = c();
    } catch (f) {
      if (f !== ut) throw f;
      o = !0;
    } finally {
      N.c = null;
    }
    return r;
  }, dispatch: (c, r) => {
    const f = n[c];
    for (const d in f) f[d](r);
  }, isSuspense: () => o };
}, Z = "effect", x = "layoutEffect", Q = "insertionEffect", j = (s) => (t, e) => {
  const n = ht({});
  I(s, () => {
    var i;
    const { current: o } = n;
    if (!o.args || !ft(o.args, e)) {
      o.args = e, (i = o.clean) == null || i.call(o);
      const a = t();
      a && (o.clean = a);
    }
  }), I(W, () => {
    n.current.clean && (n.current.clean(), n.current = {});
  });
}, U = j(Q), Wt = j(x), Ht = j(Z), V = "formAssociated", tt = "formDisabled", st = "formReset", k = (s) => (t) => I(s, (e) => t(e)), Kt = k(V), Zt = k(tt), xt = k(st), mt = {
  checked: 1,
  value: 1,
  selected: 1
}, pt = {
  list: 1,
  type: 1,
  size: 1,
  form: 1,
  width: 1,
  height: 1,
  src: 1,
  href: 1,
  slot: 1
}, Et = {
  shadowDom: 1,
  staticNode: 1,
  cloneNode: 1,
  children: 1,
  key: 1
}, _ = {}, D = [], Nt = 0, O = 1, P = 2;
class M extends Text {
}
const bt = C("id"), w = C("ref"), St = () => {
}, et = (s, t, ...e) => {
  const n = t || _;
  let { children: o } = n;
  return o = o ?? (e.length ? e : D), s === St ? o : !s.prototype && s instanceof Function ? s(
    o != D ? { children: o, ...n } : n
  ) : {
    type: s,
    props: n,
    key: n.key
  };
};
function nt(s, t, e = bt, n, o) {
  let i;
  const a = !o;
  o = a ? [] : o;
  const h = t && t[e];
  if (h && h.vnode == s) return t;
  const { type: c, props: r = _ } = s;
  n = n || s.type == "svg";
  const f = c instanceof Node ? O : c.prototype instanceof HTMLElement ? P : Nt;
  i = c != "host" && (f == O ? (t && r.cloneNode ? t[w] : t) != c : f == P ? !(t instanceof c) : t ? t[w] || t.localName != c : !t), i && (f == O && r.cloneNode ? (t = c.cloneNode(!0), t[w] = c) : t = f == O ? c : f == P ? new c() : n ? document.createElementNS(
    "http://www.w3.org/2000/svg",
    c
  ) : document.createElement(
    c,
    r.is ? { is: r.is } : void 0
  ));
  const d = h || _, { vnode: m = _, cycle: l = 0 } = d;
  let { fragment: u, handlers: T = {} } = i ? {} : d;
  const { props: b = _ } = i ? _ : m, { children: v = D } = b;
  if (r.staticNode && !i) return t;
  if (r.shadowDom && !t.shadowRoot && t.attachShadow({ mode: "open", ...r.shadowDom }), r != b && Tt(t, b, r, T, n, o), r.children !== v) {
    const E = r.shadowDom ? t.shadowRoot : t;
    u = _t(
      r.children,
      u,
      E,
      e,
      // add support to foreignObject, children will escape from svg
      n && s.type == "foreignObject" ? !1 : n,
      o
    );
  }
  if (t[e] = { vnode: s, handlers: T, fragment: u, cycle: l + 1 }, a)
    for (let E = 0; E < o.length; E++) o[E]();
  return t;
}
function gt(s) {
  const t = new M(""), e = new M("");
  return s.append(t, e), {
    markStart: t,
    markEnd: e
  };
}
function _t(s, t, e, n, o, i) {
  s = s == null ? null : X(s) ? s : [s];
  const a = t || gt(e), { markStart: h, markEnd: c, keyes: r } = a;
  let f;
  const d = r && /* @__PURE__ */ new Set(), m = r && "moveBefore" in e;
  let l = h;
  if (s && q(
    s,
    (u) => {
      const T = typeof u, b = T === "string";
      if (!(T == "object" && "type" in u && "props" in u) && !b)
        return;
      const E = u.key, B = r && E != null && r.get(E);
      l != c && l === B ? d.delete(l) : l = l == c ? c : l.nextSibling;
      const S = r ? B : l;
      let p = S;
      if (b) {
        const g = u + "";
        !(p instanceof Text) || p instanceof M ? p = new Text(g) : p.data != g && (p.data = g);
      } else
        p = nt(
          u,
          // @ts-ignore
          S,
          n,
          o,
          i
        );
      if (p != l) {
        r && d.delete(p);
        const g = m && (p || S).isConnected ? "moveBefore" : "insertBefore";
        !S || r ? (e[g](p, l), r && l != c && d.add(l)) : S == c ? e[g](p, c) : (e.replaceChild(p, S), l = p);
      }
      E != null && (f = f || /* @__PURE__ */ new Map(), f.set(E, p));
    },
    !r
  ), l = l == c ? c : l.nextSibling, t && l != c)
    for (; l != c; ) {
      const u = l;
      l = l.nextSibling, u.remove();
    }
  return d && d.forEach((u) => u.remove()), a.keyes = f, a;
}
function Tt(s, t, e, n, o, i) {
  for (const a in t)
    a in e || G(
      s,
      a,
      t[a],
      null,
      n,
      o,
      i
    );
  for (const a in e)
    G(
      s,
      a,
      t[a],
      e[a],
      n,
      o,
      i
    );
}
function G(s, t, e, n, o, i, a) {
  if (t = t == "class" && !i ? "className" : t, e = e ?? null, n = n ?? null, t in s && mt[t] && (e = s[t]), n === e || Et[t] || t[0] == "_") return;
  if (s.localName === "slot" && t === "assignNode" && "assign" in s) {
    a.push(() => s.assign(n));
    return;
  }
  const h = A(e), c = A(n);
  if (t.startsWith("on") && (c || h)) {
    yt(s, t.slice(2), n, o);
    return;
  }
  if (t === "ref") {
    n && (c ? a.push(() => n(s)) : n.current = s);
    return;
  }
  if (t === "style" && "style" in s) {
    const { style: d } = s, m = e && y(e), l = n && y(n);
    if (m && l) {
      for (const u in e)
        u in n || R(d, u, null);
      for (const u in n)
        e[u] !== n[u] && R(d, u, n[u]);
    } else if (l)
      for (const u in n) R(d, u, n[u]);
    else
      d.cssText = n || "";
    return;
  }
  const r = t.startsWith("$") ? t.slice(1) : t;
  r === t && (!i && !pt[t] && t in s || c || h) ? s[t] = n ?? "" : n == null ? s.removeAttribute(r) : s.setAttribute(
    r,
    y(n) ? JSON.stringify(n) : n
  );
}
function yt(s, t, e, n) {
  if (!n) return;
  n.handleEvent || (n.handleEvent = function(i) {
    const a = n[i.type];
    if (A(a)) return a.call(s, i);
  });
  const o = !!n[t];
  if (e) {
    const a = e.capture || e.once || e.passive ? {
      capture: !!e.capture,
      once: !!e.once,
      passive: !!e.passive
    } : void 0;
    o || s.addEventListener(t, n.handleEvent, a), n[t] = e;
  } else o && (s.removeEventListener(t, n.handleEvent), delete n[t]);
}
function R(s, t, e) {
  if (t[0] === "-") {
    e == null ? s.removeProperty(t) : s.setProperty(t, e);
    return;
  }
  s[t] = e;
}
class ot {
  /**
   *
   * @param {HTMLElement} target
   * @param {string} message
   * @param {string} value
   */
  constructor(t, e, n) {
    this.message = e, this.target = t, this.value = n;
  }
}
class Ct extends ot {
}
class Ot extends ot {
}
const rt = C("event"), At = null, Pt = { true: 1, "": 1, 1: 1 };
function wt(s, t, e, n, o) {
  const {
    type: i,
    reflect: a,
    value: h,
    attr: c = Rt(t)
  } = y(e) && e != At ? e : { type: e };
  Object.defineProperty(s, t, {
    configurable: !0,
    
    set(r) {
      const f = this[t];
      h && r == null && (r = h.call({ self: this, prop: t }));
      const { error: d, value: m } = It(i, r);
      if (d && m != null)
        throw new Ct(
          this,
          `The value defined for prop '${t}' must be of type '${i.name}'`,
          m
        );
      f != m && (this._props[t] = m ?? void 0, this.update(), this.updated.then(() => {
        a && (this._ignoreAttr = c, Ft(this, i, c, this[t]), this._ignoreAttr = null);
      }));
    },
    
    get() {
      return this._props[t];
    }
  }), h && (o[t] = null), n[c] = { prop: t, type: i };
}
const ct = (s, { type: t, base: e = CustomEvent, ...n }) => s.dispatchEvent(new e(t, n)), Rt = (s) => s.replace(/([A-Z])/g, "-$1").toLowerCase(), Ft = (s, t, e, n) => n == null || t == Boolean && !n ? s.removeAttribute(e) : s.setAttribute(
  e,
  y(n) ? JSON.stringify(n) : t == Boolean ? "" : n.toString()
), Lt = (s, t) => s == Boolean ? !!Pt[t] : s == Number ? Number(t) : s == String ? t : s == Array || s == Object ? JSON.parse(t) : (
  // TODO: If when defining reflect the prop can also be of type string?
  new s(t)
), It = (s, t) => s == null || t == null ? { value: t, error: !1 } : s != String && t === "" ? { value: void 0, error: !1 } : s == Object || s == Array || s == Symbol ? {
  value: t,
  error: {}.toString.call(t) !== `[object ${s.name}]`
} : t instanceof s ? {
  value: t,
  error: s == Number && Number.isNaN(t.valueOf())
} : s == String || s == Number || s == Boolean ? {
  value: t,
  error: s == Number ? typeof t != "number" || Number.isNaN(t) : s == String ? typeof t != "string" : typeof t != "boolean"
} : { value: t, error: !0 }, Qt = (s) => ({
  type: Function,
  value() {
    const t = (e) => ct(this.self, {
      ...s,
      type: this.prop,
      detail: e || (s == null ? void 0 : s.detail)
    });
    return t[rt] = !0, t;
  }
}), Vt = (s) => s;
let Dt = 0;
const Mt = (s, t) => {
  const e = {}, n = {}, { props: o, styles: i, form: a } = {
    props: {},
    ...t
  };
  class h extends HTMLElement {
    constructor() {
      super(), this._setup(), this._render = () => s(
        //@ts-ignore
        { ...this._props }
      );
      for (const r in n) this[r] = n[r];
    }
    async _setup() {
      this._props = this._props || {}, this.symbolId = this.symbolId || Symbol(), this._hooks = this._hooks || dt(() => this.update(), this, "c" + Dt++);
      let r = new Promise((m) => this._mount = m), f, d = !0;
      this.update = () => {
        if (f) return;
        f = !0;
        const m = this._hooks;
        this.updated = r.then(() => {
          try {
            const l = m.render(this._render);
            m.dispatch(Q), l && nt(l, this, this.symbolId), f = !1, d && !m.isSuspense() && (d = !1, jt(this)), m.dispatch(x);
          } finally {
            f = !1;
          }
        }).then(() => {
          m.dispatch(Z);
        });
      }, this.update();
    }
    /***
     * A highly important method, as it allows evaluating the mount and unmount lifecycle.
     * Note that this process, to avoid duplicating effects, verifies that:
     * 1. The parent is different from the one in the previous mount.
     * 2. The node is connected.
     */
    connectedCallback() {
      this._unmount = () => {
        (!this.isConnected || this.lastParentNode != this.parentNode) && this._hooks.dispatch(W), this.parentNode || (this.lastParentNode = this.parentNode);
      }, this.lastParentNode != this.parentNode && (this._mount(), this.update()), this.lastParentNode = this.parentNode;
    }
    disconnectedCallback() {
      this._unmount();
    }
    
    attributeChangedCallback(r, f, d) {
      if (e[r]) {
        if (r === this._ignoreAttr || f === d) return;
        const { prop: m, type: l } = e[r];
        try {
          this[m] = Lt(l, d);
        } catch {
          throw new Ot(
            this,
            `The value defined as attr '${r}' cannot be parsed by type '${l.name}'`,
            d
          );
        }
      }
    }
    static get observedAttributes() {
      for (const r in o)
        wt(this.prototype, r, o[r], e, n);
      return Object.keys(e);
    }
    static get styles() {
      return [i];
    }
    static get props() {
      return o;
    }
    async formResetCallback() {
      await this.updated, this._hooks.dispatch(st);
    }
    async formAssociatedCallback(r) {
      await this.updated, this._hooks.dispatch(V, r);
    }
    async formDisabledCallback(r) {
      await this.updated, this._hooks.dispatch(tt, r);
    }
  }
  return $(h, "formAssociated", a), h;
};
function jt(s) {
  const { styles: t } = s.constructor, { shadowRoot: e } = s;
  if (e && t.length) {
    const n = [];
    q(t, (o) => n.push(o)), n.length && (e.adoptedStyleSheets = n);
  }
}
const kt = (s, t = {}) => {
  const e = K();
  return e[s] || (e[s] = (n = t.detail) => {
    const o = e.current[s];
    A(o) && o[rt] ? o(n) : ct(e.current, {
      type: s,
      ...t,
      detail: n
    });
  }), e[s];
};
new Promise((s) => {
  document.readyState === "loading" ? J(document, "DOMContentLoaded", s) : s();
});
const vt = et("host", { style: "display: contents" }), it = "value", Bt = "ChangedValue", $t = "ConnectContext", Ut = (s, t) => {
  const e = K(), n = kt(Bt);
  U(() => {
    n();
  }, [t]), U(
    () => J(
      e.current,
      $t,
      
      (o) => {
        o.composedPath().at(0) !== o.currentTarget && s === o.detail.id && (o.stopPropagation(), o.detail.connect(e.current));
      }
    ),
    [s]
  ), e.current[it] = t;
}, Gt = (s) => {
  const t = Mt(
    ({ value: e }) => (Ut(t, e), vt),
    {
      props: {
        value: {
          type: Object,
          value: () => s
        }
      }
    }
  );
  return t[it] = s, t;
}, F = {};
function ts(s, ...t) {
  const e = (s.raw || s).reduce(
    (n, o, i) => n + o + (t[i] || ""),
    ""
  );
  return F[e] || (F[e] = Yt(e));
}
function Yt(s) {
  const t = new CSSStyleSheet();
  return t.replaceSync(s), t;
}
Gt({
  /**
   *
   * @param {string} type
   * @param {string} id
   */
  dispatch(s, t) {
  }
});
const zt = (s, t, e) => (t == null ? t = { key: e } : t.key = e, et(s, t)), ss = zt, Y = Symbol("zest.dsdCleanup"), Xt = (s) => {
  const t = s.prototype;
  if (!t || t[Y]) return;
  t[Y] = !0;
  const e = t.connectedCallback;
  t.connectedCallback = function() {
    const n = this.shadowRoot;
    if (n) {
      const o = n.querySelectorAll("[data-zest-dsd]");
      for (let i = 0; i < o.length; i += 1)
        o[i].remove();
    }
    if (typeof e == "function")
      return e.call(this);
  };
}, es = (s, t) => {
  typeof customElements > "u" || customElements.get(s) || (Xt(t), customElements.define(s, t));
};
export {
  St as F,
  Ct as P,
  Mt as a,
  H as b,
  ts as c,
  es as d,
  Qt as e,
  ht as f,
  Wt as g,
  J as h,
  U as i,
  zt as j,
  Ht as k,
  A as l,
  Jt as m,
  ft as n,
  ss as o,
  Kt as p,
  Zt as q,
  xt as r,
  Vt as t,
  K as u
};
