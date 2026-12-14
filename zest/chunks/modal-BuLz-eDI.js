import { c as a, r as f } from "./presence-XXZe3ZpA.js";
import { g as o, a as r } from "./focus-aE5y9_7D.js";
const i = (e) => {
  if (!e.isConnected) return !1;
  a(e);
  const t = e.open;
  return t || (delete e.dataset.state, e.showModal(), e.offsetWidth), e.dataset.state = "open", !t;
}, l = (e, t) => {
  !e.open || e.dataset.state === "closing" || f(e, () => {
    e.open && e.close();
  });
}, u = (e, t) => {
  if (e.key !== "Tab" || !t) return;
  const s = o(t);
  if (s.length === 0) return;
  const n = s.indexOf(r());
  e.shiftKey && n <= 0 ? (e.preventDefault(), s[s.length - 1].focus()) : !e.shiftKey && (n < 0 || n === s.length - 1) && (e.preventDefault(), s[0].focus());
}, b = (e, t, s) => {
  e.preventDefault(), s || t();
};
export {
  l as c,
  b as i,
  i as o,
  u as t
};
