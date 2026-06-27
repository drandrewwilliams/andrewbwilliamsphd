/* ui.js — small, XSS-safe DOM helpers. User text is always set via textContent. */
(function () {
  "use strict";

  /** Create an element. props may include text, html(=trusted only), class, attrs, on{event}. children optional. */
  function el(tag, props, children) {
    const node = document.createElement(tag);
    props = props || {};
    for (const key in props) {
      const val = props[key];
      if (val == null) continue;
      if (key === "class") node.className = val;
      else if (key === "text") node.textContent = val;
      else if (key === "html") node.innerHTML = val; // only used with app-controlled strings
      else if (key === "dataset") Object.assign(node.dataset, val);
      else if (key.slice(0, 2) === "on" && typeof val === "function")
        node.addEventListener(key.slice(2).toLowerCase(), val);
      else if (key in node && key !== "list") {
        try { node[key] = val; } catch (e) { node.setAttribute(key, val); }
      } else node.setAttribute(key, val);
    }
    appendChildren(node, children);
    return node;
  }

  function appendChildren(node, children) {
    if (children == null) return;
    const arr = Array.isArray(children) ? children : [children];
    for (const c of arr) {
      if (c == null || c === false) continue;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }

  let toastTimer = null;
  function toast(message, kind) {
    const t = document.getElementById("toast");
    t.textContent = message;
    t.className = "toast" + (kind ? " " + kind : "");
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  /** Open a bottom-sheet modal. content is a DOM node. Returns close fn. */
  function modal(title, content, opts) {
    opts = opts || {};
    const host = document.getElementById("modalHost");
    clear(host);
    const closeBtn = el("button", { class: "icon-btn", text: "✕", "aria-label": "Close" });
    const box = el("div", { class: "modal", role: "dialog", "aria-modal": "true" }, [
      el("div", { class: "modal-head" }, [el("h2", { text: title }), closeBtn]),
      content,
    ]);
    host.appendChild(box);
    host.hidden = false;

    function close() {
      host.hidden = true;
      clear(host);
      document.removeEventListener("keydown", onKey);
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    closeBtn.addEventListener("click", close);
    host.addEventListener("click", (e) => { if (e.target === host) close(); });
    document.addEventListener("keydown", onKey);
    return close;
  }

  /** Simple confirm dialog returning a Promise<boolean>. */
  function confirmDialog(message, { confirmText = "Confirm", danger = false } = {}) {
    return new Promise((resolve) => {
      let close;
      const yes = el("button", {
        class: "btn " + (danger ? "btn-danger" : "btn-primary"),
        text: confirmText,
        onclick: () => { close(); resolve(true); },
      });
      const no = el("button", { class: "btn btn-ghost", text: "Cancel",
        onclick: () => { close(); resolve(false); } });
      const body = el("div", {}, [
        el("p", { text: message }),
        el("div", { class: "btn-row", style: "margin-top:8px" }, [yes, no]),
      ]);
      close = modal("Please confirm", body, { onClose: () => resolve(false) });
    });
  }

  function fmtDate(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    } catch (e) { return ""; }
  }

  window.UI = { el, clear, toast, modal, confirmDialog, fmtDate };
})();
