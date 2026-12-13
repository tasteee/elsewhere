import { u as S, f as p, i as k, k as z } from "./define-element-Cn3i3xWi.js";
import { u as P } from "./hooks-Bi6WwU8Q.js";
const E = "z-inherited-channel-request", D = (t, e) => {
  if (Object.is(t, e)) return !0;
  const n = Object.keys(t), l = Object.keys(e);
  if (n.length !== l.length) return !1;
  for (const d of n)
    if (!Object.is(t[d], e[d])) return !1;
  return !0;
}, g = (t, e) => {
  let n = e;
  for (; n; ) {
    if (n === t) return !0;
    const l = n.assignedSlot;
    if (l) {
      n = l;
      continue;
    }
    const d = n.parentNode;
    n = d instanceof ShadowRoot ? d.host : d;
  }
  return !1;
}, R = (t, e) => {
  const n = Symbol.for(`zest/channel/${t}`), l = /* @__PURE__ */ new Set(), d = (r) => {
    for (const o of l)
      o.element !== r && g(r, o.element) && o.reconnect();
  };
  return { id: n, defaultValue: e, useConsumer: () => {
    const r = S(), o = p(null), c = p(null), u = (i) => {
      let s = null;
      return i.dispatchEvent(new CustomEvent(E, {
        bubbles: !0,
        composed: !0,
        detail: {
          channelId: n,
          subscribe: (v) => {
            s = v;
          }
        }
      })), s;
    }, [b, h] = P(() => {
      const i = u(r.current);
      return { value: i ? i.value : e };
    }), a = (i) => {
      h((s) => D(s.value, i) ? s : { value: i });
    }, f = () => {
      o.current && c.current && o.current.subscribers.delete(c.current), o.current = null;
    }, m = () => {
      const i = r.current, s = u(i);
      if (s === o.current) {
        a(s ? s.value : e);
        return;
      }
      f(), o.current = s, s && c.current ? (s.subscribers.add(c.current), a(s.value)) : a(e);
    };
    return z(() => {
      const i = r.current, s = {
        onChange: (y) => a(y),
        onDisconnect: () => {
          o.current = null, m();
        }
      };
      c.current = s;
      const v = { element: i, reconnect: m };
      return l.add(v), m(), () => {
        l.delete(v), f(), c.current = null;
      };
    }, []), b.value;
  }, useProvider: (r) => {
    const o = S(), c = p();
    c.current || (c.current = { value: r, subscribers: /* @__PURE__ */ new Set() }), k(() => {
      const u = c.current;
      if (!D(u.value, r)) {
        u.value = r;
        for (const b of [...u.subscribers])
          b.onChange(r);
      }
    }, [r]), k(() => {
      const u = o.current, b = c.current;
      b.value = r;
      const h = (a) => {
        var m;
        const f = a;
        ((m = f.detail) == null ? void 0 : m.channelId) === n && a.composedPath()[0] !== u && (a.stopPropagation(), f.detail.subscribe(b));
      };
      return u.addEventListener(E, h), d(u), () => {
        u.removeEventListener(E, h);
        const a = [...b.subscribers];
        b.subscribers.clear();
        for (const f of a) f.onDisconnect();
      };
    }, []);
  } };
}, G = Object.freeze({
  isDisabled: !1,
  size: void 0,
  tone: void 0,
  kind: void 0
}), O = (t, e) => ({
  isDisabled: !!(t.isDisabled || e.isDisabled),
  size: e.size ?? t.size,
  tone: e.tone ?? t.tone,
  kind: e.kind ?? t.kind
}), C = R("group-state", G), w = () => C.useConsumer(), x = (t) => {
  const e = C.useConsumer(), n = O(e, t);
  return C.useProvider(n), n;
}, A = (t, e, n = !1) => !!(t || e.isDisabled || n), B = (t, e, n = "md") => t ?? e.size ?? n, L = (t, e, n) => t ?? e ?? n;
export {
  C as G,
  B as a,
  O as b,
  R as c,
  L as d,
  x as e,
  A as r,
  w as u
};
