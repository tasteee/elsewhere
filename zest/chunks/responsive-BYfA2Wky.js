import { k as S } from "./define-element-Cn3i3xWi.js";
import { u as x } from "./hooks-Bi6WwU8Q.js";
const O = {
  small: "40rem",
  medium: "48rem",
  large: "64rem",
  "extra-large": "80rem"
}, P = {
  small: 640,
  medium: 768,
  large: 1024,
  "extra-large": 1280
}, C = (i, r, a = "viewport") => {
  const [l, s] = x(!1);
  return S(() => {
    var f, h;
    const d = r ? O[r] : void 0, u = r ? P[r] : void 0;
    if (!d || !u) {
      s(!1);
      return;
    }
    const R = `(max-width: calc(${d} - 0.02px))`, e = typeof window < "u" && typeof window.matchMedia == "function" ? window.matchMedia(R) : null;
    if (a === "container" && typeof ResizeObserver < "u" && i.current) {
      const c = i.current, n = (o) => {
        const t = o ?? c.getBoundingClientRect().width;
        t > 0 ? s(t < u) : e && s(e.matches);
      };
      n();
      const m = new ResizeObserver((o) => {
        var w, E, g;
        const t = o[0], p = ((E = (w = t == null ? void 0 : t.borderBoxSize) == null ? void 0 : w[0]) == null ? void 0 : E.inlineSize) ?? ((g = t == null ? void 0 : t.contentRect) == null ? void 0 : g.width);
        n(p);
      });
      m.observe(c);
      const v = () => n();
      return (f = e == null ? void 0 : e.addEventListener) == null || f.call(e, "change", v), () => {
        var o;
        m.disconnect(), (o = e == null ? void 0 : e.removeEventListener) == null || o.call(e, "change", v);
      };
    }
    if (e) {
      s(e.matches);
      const c = (n) => s(n.matches);
      return (h = e.addEventListener) == null || h.call(e, "change", c), () => {
        var n;
        return (n = e.removeEventListener) == null ? void 0 : n.call(e, "change", c);
      };
    }
    s(!1);
  }, [r, a]), l;
};
export {
  C as u
};
