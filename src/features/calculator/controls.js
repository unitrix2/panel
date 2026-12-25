// Unit & Quantity Converter from unitrix2/panel index.html @ a359ba4
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
let holdStepTimer = null;
let holdStepInterval = null;

function stepNumberInput(target, delta) {
  const el =
    typeof target === "string" ? document.getElementById(target) : target;
  if (!el) return;
  const min = el.min !== "" ? parseFloat(el.min) : -Infinity;
  const max = el.max !== "" ? parseFloat(el.max) : Infinity;
  const step = el.step !== "" ? parseFloat(el.step) || 1 : 1;
  let val = parseFloat(el.value) || 0;
  const decimals = (String(step).split(".")[1] || "").length;
  val = Math.min(max, Math.max(min, val + delta * step));
  if (decimals > 0) {
    el.value = val.toFixed(decimals);
  } else {
    el.value = String(Math.round(val));
  }
  if (typeof el.oninput === "function") {
    try {
      el.oninput();
    } catch (e) {}
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function startHoldStep(target, delta, e) {
  if (e && e.button !== undefined && e.button !== 0) return;
  if (e && e.isPrimary === false) return;
  if (e?.pointerId !== undefined)
    e.currentTarget.setPointerCapture(e.pointerId);
  stepNumberInput(target, delta);
  stopHoldStep();
  holdStepTimer = setTimeout(() => {
    holdStepInterval = setInterval(() => {
      stepNumberInput(target, delta);
    }, 60);
  }, 280);
  window.addEventListener("pointerup", stopHoldStep, { once: true });
  window.addEventListener("mouseleave", stopHoldStep, { once: true });
  window.addEventListener("touchend", stopHoldStep, { once: true });
}

window.addEventListener("pointercancel", stopHoldStep);
window.addEventListener("blur", stopHoldStep);
function stopHoldStep() {
  if (holdStepTimer) {
    clearTimeout(holdStepTimer);
    holdStepTimer = null;
  }
  if (holdStepInterval) {
    clearInterval(holdStepInterval);
    holdStepInterval = null;
  }
}
function awStepRaw(eid, val, min, step, oninput, ph) {
  return (
    '<div class="aw-step"><input type="number" id="' +
    eid +
    '" value="' +
    val +
    '" min="' +
    min +
    '" step="' +
    step +
    '"' +
    (ph ? ' placeholder="' + ph + '"' : "") +
    ' oninput="' +
    oninput +
    '">' +
    '<div class="aw-step-b"><button type="button" tabindex="-1" onpointerdown="startHoldStep(\'' +
    eid +
    '\',1,event)"><svg viewBox="0 0 24 24"><polyline points="18 15 12 9 6 15"/></svg></button>' +
    '<button type="button" tabindex="-1" onpointerdown="startHoldStep(\'' +
    eid +
    '\',-1,event)"><svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></button></div></div>'
  );
}
function awF(label, inner) {
  return '<div class="aw-f"><label>' + label + "</label>" + inner + "</div>";
}
function awSeg(items) {
  return (
    '<div class="aw-seg">' +
    items
      .map(
        (it) =>
          '<button type="button" class="' +
          (it.on ? "on" : "") +
          '" onclick="' +
          it.js +
          '">' +
          it.t +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function awToggleLabel(checked, onchangeJs, textOn, textOff, title) {
  return (
    '<label class="board-export-toggle' +
    (checked ? " is-on" : "") +
    '"' +
    (title ? ' title="' + title + '"' : "") +
    '><input type="checkbox"' +
    (checked ? " checked" : "") +
    ' onchange="' +
    onchangeJs +
    '"><span class="chk-lbl">' +
    (checked ? textOn : textOff) +
    "</span></label>"
  );
}
