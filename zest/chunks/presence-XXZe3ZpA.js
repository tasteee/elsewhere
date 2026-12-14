const r = /* @__PURE__ */ new WeakMap(), p = (t) => {
  const s = getComputedStyle(t), e = (n) => (n.trim().endsWith("ms") ? parseFloat(n) : parseFloat(n) * 1e3) || 0, o = s.transitionDuration.split(",").map(e), a = s.transitionDelay.split(",").map(e);
  return Math.max(0, ...o.map((n, i) => n + (a[i % a.length] ?? 0)));
}, d = (t) => {
  var s;
  (s = r.get(t)) == null || s(), r.delete(t);
}, m = (t) => t.dataset.state === "closing", u = (t, s) => {
  if (m(t)) return;
  d(t), t.dataset.state = "closing";
  let e;
  const o = () => {
    n(), delete t.dataset.state, s();
  }, a = (c) => {
    c.target === t && c.propertyName === "opacity" && o();
  }, n = () => {
    clearTimeout(e), t.removeEventListener("transitionend", a), r.delete(t);
  };
  t.addEventListener("transitionend", a);
  const i = p(t);
  e = setTimeout(o, i > 0 ? i + 34 : 0), r.set(t, n);
}, g = (t) => {
  d(t), t.dataset.state !== "open" && (t.offsetWidth, t.dataset.state = "open");
};
export {
  g as a,
  d as c,
  u as r
};
