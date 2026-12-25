// Original form controls call the same qcPick / qcSet handlers as the editor.
let bridge, toastTimer;
function showToast(message) {
  const node = document.getElementById("toast");
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (node.hidden = true), 2500);
}
function cSelectHTML(which, items, current, icon, label) {
  return (
    '<select class="custom-select" aria-label="' +
    esc(label) +
    '" onchange="qcPick(\'' +
    which +
    "',+this.value)\">" +
    items
      .map(
        (it, i) =>
          '<option value="' +
          i +
          '" ' +
          (current === i ? "selected" : "") +
          ' data-hint="' +
          esc(it.sub) +
          '">' +
          esc(it.label) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function hideList() {
  document.querySelector(".optionList")?.remove();
}
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".optionList,.picker")) hideList();
});
document.addEventListener(
  "scroll",
  (e) => {
    if (!e.target.closest?.(".optionList")) hideList();
  },
  true,
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (document.querySelector(".optionList")) hideList();
    else bridge.close();
  }
});
function menu(select, trigger) {
  const wasOpen = select === document.querySelector(".optionList")?.anchor;
  hideList();
  if (wasOpen) return;
  const list = document.createElement("div"),
    box = trigger.getBoundingClientRect();
  list.className = "optionList";
  list.anchor = select;
  list.role = "listbox";
  const width = Math.min(innerWidth - 16, Math.max(170, box.width));
  list.style.width = width + "px";
  list.style.left =
    Math.min(innerWidth - 8 - width, Math.max(8, box.left)) + "px";
  const above =
    innerHeight - box.bottom < 230 && box.top > innerHeight - box.bottom;
  list.style[above ? "bottom" : "top"] =
    (above ? innerHeight - box.top + 5 : box.bottom + 5) + "px";
  list.style.maxHeight =
    Math.min(300, (above ? box.top : innerHeight - box.bottom) - 14) + "px";
  for (const opt of select.options) {
    const b = document.createElement("button");
    b.textContent = opt.text;
    b.role = "option";
    b.setAttribute("aria-selected", String(opt.selected));
    if (opt.dataset.hint) {
      const hint = document.createElement("small");
      hint.textContent = opt.dataset.hint;
      b.append(hint);
    }
    b.onclick = () => {
      hideList();
      select.value = opt.value;
      trigger.textContent = opt.text;
      trigger.focus({ preventScroll: true });
      select.dispatchEvent(new Event("change", { bubbles: true }));
    };
    list.append(b);
  }
  document.body.append(list);
  list.children[select.selectedIndex]?.focus();
  list.onkeydown = (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      (e.key === "ArrowUp"
        ? e.target.previousElementSibling
        : e.target.nextElementSibling
      )?.focus();
    }
  };
}
function upgrade() {
  for (const select of document.querySelectorAll("select:not([hidden])")) {
    const b = document.createElement("button");
    b.className = "picker";
    b.type = "button";
    b.textContent = select.selectedOptions[0]?.text || "";
    b.setAttribute("aria-haspopup", "listbox");
    b.setAttribute(
      "aria-label",
      select.getAttribute("aria-label") || b.textContent,
    );
    b.onclick = () => menu(select, b);
    select.hidden = true;
    select.after(b);
  }
}
function mount(api) {
  bridge = api;
  qcRenderAll();
  upgrade();
  new MutationObserver(upgrade).observe(document.querySelector(".qc-wrap"), {
    childList: true,
    subtree: true,
  });
}
