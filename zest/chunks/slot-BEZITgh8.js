const o = (t) => t ? t.assignedNodes({ flatten: !0 }).some((n) => {
  var e;
  return n.nodeType === Node.ELEMENT_NODE || !!((e = n.textContent) != null && e.trim());
}) : !1, r = (t) => t && t.assignedNodes({ flatten: !0 }).map((e) => e.textContent ?? "").join(" ").trim() || void 0;
export {
  o as h,
  r
};
