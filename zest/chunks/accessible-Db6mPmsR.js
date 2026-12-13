import { c as b, u as p, k as f, o as v, j as l, F as m } from "./define-element-Cn3i3xWi.js";
const c = "z-description", d = "z-error", B = b`
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
`, x = (e) => {
  var r;
  const t = e.getAttribute("aria-labelledby");
  if (t) {
    const n = e.getRootNode(), o = t.split(/\s+/).map((u) => {
      var a, i;
      return (i = (a = n.getElementById(u)) == null ? void 0 : a.textContent) == null ? void 0 : i.trim();
    }).filter(Boolean).join(" ");
    if (o) return o;
  }
  const s = (r = e.getAttribute("aria-label")) == null ? void 0 : r.trim();
  if (s) return s;
}, y = (e) => {
  const t = e.labels;
  return !t || !t.length ? void 0 : [...t].map((r) => {
    var n;
    return (n = r.textContent) == null ? void 0 : n.trim();
  }).filter(Boolean).join(" ") || void 0;
}, g = (e) => x(e) ?? y(e), h = ["aria-label", "aria-labelledby"], N = () => {
  const e = p();
  return f(() => {
    const t = e.current;
    if (typeof MutationObserver > "u") return;
    const s = new MutationObserver(() => {
      var r;
      (r = t.update) == null || r.call(t);
    });
    return s.observe(t, { attributes: !0, attributeFilter: h }), () => s.disconnect();
  }, []), g(e.current);
}, j = (e, t) => {
  const s = [e ? c : "", t ? d : ""].filter(Boolean);
  return s.length ? s.join(" ") : void 0;
}, E = (e, t) => /* @__PURE__ */ v(m, { children: [
  e && /* @__PURE__ */ l("span", { id: c, class: "sr-only", children: e }),
  t && /* @__PURE__ */ l("span", { id: d, class: "sr-only", children: t })
] });
export {
  E as a,
  x as b,
  y as c,
  j as d,
  g as r,
  B as s,
  N as u
};
