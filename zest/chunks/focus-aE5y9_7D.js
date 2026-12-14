const i = 'a[href], area[href], button, input, select, textarea, iframe, summary, [tabindex], [contenteditable="true"]', n = (t) => {
  if (t.hidden) return !1;
  const e = getComputedStyle(t);
  return e.display !== "none" && e.visibility !== "hidden";
}, o = (t) => !t.matches(i) || t.disabled || t.tabIndex < 0 ? !1 : n(t), a = (t, e) => {
  if (t instanceof HTMLSlotElement) {
    for (const s of t.assignedNodes({ flatten: !0 })) a(s, e);
    return;
  }
  if (t instanceof HTMLElement && (o(t) && e.push(t), t.shadowRoot)) {
    for (const s of t.shadowRoot.childNodes) a(s, e);
    return;
  }
  for (const s of t.childNodes) a(s, e);
}, r = (t) => {
  const e = [];
  return a(t, e), e;
}, f = () => {
  var e;
  let t = document.activeElement;
  for (; (e = t == null ? void 0 : t.shadowRoot) != null && e.activeElement; ) t = t.shadowRoot.activeElement;
  return t;
};
export {
  f as a,
  r as g
};
