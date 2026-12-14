import { o as C } from "./prop-types-CXduLMJE.js";
import { r as O, c as T, a as $ } from "./presence-XXZe3ZpA.js";
const p = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left"
}, q = (t) => {
  const [e, n] = String(t).split("-");
  return { side: ["top", "bottom", "left", "right"].includes(e) ? e : "bottom", align: n === "start" || n === "end" ? n : "center" };
}, F = (t, e, n, o, s) => {
  switch (t) {
    case "top":
      return { x: e.left, y: e.top - o - s };
    case "bottom":
      return { x: e.left, y: e.bottom + s };
    case "left":
      return { x: e.left - n - s, y: e.top };
    case "right":
      return { x: e.right + s, y: e.top };
  }
}, P = (t, e, n) => Math.max(e, Math.min(t, n)), Y = (t, e, n = {}) => {
  const { placement: o = "bottom", offset: s = 8, padding: r = 8 } = n, { side: c, align: a } = q(o);
  e.style.maxHeight = "";
  const i = t.getBoundingClientRect(), l = e.offsetWidth, f = e.offsetHeight, S = document.documentElement.clientWidth, g = document.documentElement.clientHeight;
  let d = c;
  const y = (m) => {
    const { x: H, y: M } = F(m, i, l, f, s);
    return m === "top" ? M >= r : m === "bottom" ? M + f <= g - r : m === "left" ? H >= r : H + l <= S - r;
  };
  !y(c) && y(p[c]) && (d = p[c]);
  const v = (m) => m === "bottom" ? g - i.bottom - s - r : m === "top" ? i.top - s - r : g - r * 2, R = c === "top" || c === "bottom", A = !y(c) && !y(p[c]);
  R && A && (d = v(c) >= v(p[c]) ? c : p[c]);
  const w = Math.max(v(d), 0), E = f > w, x = E ? w : f, L = E ? Math.floor(w) : void 0;
  let { x: h, y: u } = F(d, i, l, x, s);
  return d === "top" || d === "bottom" ? a === "center" ? h = i.left + (i.width - l) / 2 : a === "end" && (h = i.right - l) : a === "center" ? u = i.top + (i.height - x) / 2 : a === "end" && (u = i.bottom - x), d === "top" || d === "bottom" ? h = P(h, r, Math.max(r, S - l - r)) : u = P(u, r, Math.max(r, g - x - r)), {
    x: Math.round(h),
    y: Math.round(u),
    side: d,
    placement: a === "center" ? d : `${d}-${a}`,
    maxHeight: L
  };
}, B = /* @__PURE__ */ new WeakSet(), W = (t, e) => {
  const n = t.composedPath();
  for (const o of n) {
    if (o === e.parentNode) return !1;
    if (!(o instanceof HTMLElement)) continue;
    const s = getComputedStyle(o);
    if (!(/(auto|scroll)/.test(s.overflowY) && o.scrollHeight > o.clientHeight)) continue;
    const c = t.deltaY < 0, a = o.scrollTop > 0, i = o.scrollTop + o.clientHeight < o.scrollHeight - 1;
    if (c ? a : i) return !0;
  }
  return !1;
}, z = (t) => {
  B.has(t) || (B.add(t), t.style.overscrollBehavior = "contain", t.addEventListener(
    "wheel",
    (e) => {
      e.ctrlKey || W(e, t) || e.preventDefault();
    },
    { passive: !1 }
  ));
}, k = (t, e, n) => {
  n();
  const o = () => n();
  window.addEventListener("scroll", o, !0), window.addEventListener("resize", o);
  let s = t.getBoundingClientRect(), r = 0;
  const c = () => {
    const i = t.getBoundingClientRect(), l = i.left !== s.left || i.top !== s.top, f = i.width !== s.width || i.height !== s.height;
    s = i, (l || f) && n(), r = requestAnimationFrame(c);
  };
  r = requestAnimationFrame(c);
  let a;
  return typeof ResizeObserver < "u" && (a = new ResizeObserver(o), t instanceof Element && a.observe(t), a.observe(e)), () => {
    window.removeEventListener("scroll", o, !0), window.removeEventListener("resize", o), cancelAnimationFrame(r), a == null || a.disconnect();
  };
}, b = (t) => {
  try {
    return t.matches(":popover-open");
  } catch {
    return !1;
  }
}, D = (t) => {
  !t.isConnected || typeof t.showPopover != "function" || (T(t), b(t) || (delete t.dataset.state, t.showPopover()), requestAnimationFrame(() => {
    t.isConnected && b(t) && t.dataset.state !== "closing" && $(t);
  }));
}, I = (t) => {
  !b(t) || typeof t.hidePopover != "function" || O(t, () => {
    t.isConnected && b(t) && t.hidePopover();
  });
}, V = (t, e) => {
  t.style.left = `${e.x}px`, t.style.top = `${e.y}px`, t.dataset.side = e.side, z(t);
  const n = e.maxHeight !== void 0;
  t.style.maxHeight = n ? `${e.maxHeight}px` : "", t.style.overflowY = n ? "auto" : "";
}, K = (t, e, n, o) => {
  const s = e.getBoundingClientRect(), r = n.side === "top" || n.side === "bottom", c = r ? s.left + s.width / 2 : s.top + s.height / 2, a = r ? n.x : n.y, i = r ? t.offsetWidth : t.offsetHeight, l = Math.max(o, i - o), f = P(c - a, o, l);
  t.style.setProperty(r ? "--arrow-x" : "--arrow-y", `${Math.round(f)}px`);
}, j = {
  placement: {
    type: C(
      "top",
      "bottom",
      "left",
      "right",
      "top-start",
      "top-center",
      "top-end",
      "bottom-start",
      "bottom-center",
      "bottom-end",
      "left-start",
      "left-center",
      "left-end",
      "right-start",
      "right-center",
      "right-end"
    ),
    reflect: !0
  },
  offset: { type: Number },
  tone: { type: C("primary", "secondary", "tertiary"), reflect: !0 },
  isHidden: { type: Boolean, reflect: !0 }
};
export {
  k as a,
  V as b,
  Y as c,
  K as d,
  I as h,
  j as o,
  D as s
};
