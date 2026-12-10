// SPDX-License-Identifier: AGPL-3.0-only
import { getRandomColor, hexToHsv, hsvToHex } from "@birdflop/rgbirdflop";
import { normalizeHex, stopPosition } from "./gradient.js";
import { colorInk, colorRow, describeColorRows } from "./view.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function setupPalette(editor, change, message) {
  const list = editor.querySelector("#rgb-colors");
  const popup = editor.querySelector("#rgb-picker");
  const square = editor.querySelector("#rgb-picker-square");
  const tone = editor.querySelector("#rgb-picker-tone");
  const position = editor.querySelector("#rgb-picker-position");
  const presets = [...popup.querySelectorAll("[data-preset]")];
  const add = editor.querySelector("#rgb-add");
  const subtract = editor.querySelector("#rgb-subtract");
  const count = editor.querySelector("#rgb-color-count");
  const status = editor.querySelector("#rgb-palette-status");
  const rows = () => [...list.children];
  let activeField = null;
  let skipFocusOpen = false;
  let pickerColor = { h: 0, s: 0, v: 0 };
  let drag = null;

  function focusField(field) {
    skipFocusOpen = true;
    field.focus({ preventScroll: true });
    skipFocusOpen = false;
  }

  function placePopup() {
    if (!activeField || popup.hidden) return;
    const bounds = editor.getBoundingClientRect();
    const anchor = activeField.closest(".color-row").getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = popup;
    const nextToRow = anchor.right + 10 + width <= bounds.right - 3;
    const left = nextToRow ? anchor.right + 10 : activeField.getBoundingClientRect().left;
    const top = nextToRow ? anchor.top : anchor.bottom + 6;
    popup.style.left = `${clamp(left - bounds.left, 3, bounds.width - width - 3)}px`;
    popup.style.top = `${clamp(top - bounds.top, 3, bounds.height - height - 3)}px`;
  }

  function drawPicker(hex) {
    const { h, s, v } = pickerColor;
    tone.value = String(Math.round(h));
    popup.style.setProperty("--tone", `hsl(${h},100%,50%)`);
    popup.style.setProperty("--pickup", hex);
    popup.style.setProperty("--saturation", `${s}%`);
    popup.style.setProperty("--brightness", `${100 - v}%`);
    square.setAttribute("aria-label", `Saturación ${Math.round(s)} %, brillo ${Math.round(v)} %`);
    presets.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.preset === hex)));
  }

  function syncPickedColor(hex) {
    const hsv = hexToHsv(hex);
    if (!hsv.s) hsv.h = pickerColor.h;
    pickerColor = hsv;
    drawPicker(hex);
  }

  function openPicker(field) {
    if (field === activeField) return;
    activeField?.removeAttribute("data-picker-open");
    activeField = field;
    field.setAttribute("data-picker-open", "");
    const row = field.closest(".color-row");
    syncPickedColor(row.dataset.color);
    position.value = String(Math.round(Number(row.dataset.position)));
    popup.hidden = false;
    placePopup();
  }

  function closePicker(restoreFocus = false) {
    if (!activeField) return;
    const field = activeField;
    activeField = null;
    field.removeAttribute("data-picker-open");
    popup.hidden = true;
    if (restoreFocus) focusField(field);
  }

  function paintRow(row, hex, updateField = true) {
    const field = row.querySelector("[data-hex]");
    if (updateField) field.value = hex;
    field.removeAttribute("aria-invalid");
    row.dataset.color = hex;
    field.style.setProperty("--hex", hex);
    field.style.setProperty("--hex-ink", colorInk(hex));
  }

  function chooseColor() {
    const hex = `#${hsvToHex(pickerColor)}`;
    paintRow(activeField.closest(".color-row"), hex);
    drawPicker(hex);
    change();
  }

  function refreshRows(redistribute = false) {
    const all = rows();
    if (redistribute) all.forEach((row, index) => row.dataset.position = stopPosition(index, all.length));
    describeColorRows(all);
    subtract.disabled = all.length <= 1;
    count.value = all.length;
    placePopup();
    change();
  }

  function changePosition(value) {
    if (!Number.isFinite(value)) return;
    const row = activeField.closest(".color-row");
    const pos = clamp(value, 0, 100);
    row.dataset.position = pos;
    position.value = pos;
    const next = rows().find(item => item !== row && Number(item.dataset.position) > pos);
    if (next && next !== row.nextElementSibling) next.before(row);
    if (!next && row.nextElementSibling) list.append(row);
    refreshRows();
  }

  function removeColor(row, redistribute = false) {
    if (list.children.length <= 1) return;
    closePicker();
    const next = row.nextElementSibling || row.previousElementSibling;
    const focusWasInRow = row.contains(document.activeElement);
    row.remove();
    refreshRows(redistribute);
    if (focusWasInRow) focusField(next.querySelector("[data-hex]"));
    else if (subtract.disabled && redistribute) add.focus({ preventScroll: true });
    status.textContent = "Color eliminado.";
  }

  function moveColor(row, target) {
    const all = rows();
    const positions = all.map(item => item.dataset.position);
    const from = all.indexOf(row);
    const to = all.indexOf(target);
    if (from < to) target.after(row);
    else target.before(row);
    rows().forEach((item, index) => item.dataset.position = positions[index]);
    refreshRows();
    row.querySelector("[data-grip]").focus({ preventScroll: true });
    status.textContent = `Color movido a la posición ${to + 1}.`;
  }

  editor.addEventListener("focusin", ({ target }) => {
    if (target.matches("[data-hex]")) {
      if (!skipFocusOpen) openPicker(target);
    } else if (!popup.contains(target)) closePicker();
  });
  document.addEventListener("pointerdown", ({ target }) => {
    if (!popup.contains(target) && !target.closest("[data-hex]")) closePicker();
  });
  window.addEventListener("blur", () => closePicker());
  new ResizeObserver(placePopup).observe(editor);

  list.addEventListener("click", ({ target }) => {
    if (target.matches("[data-hex]")) openPicker(target);
    if (target.closest("[data-remove]")) removeColor(target.closest(".color-row"));
  });
  list.addEventListener("input", ({ target }) => {
    if (!target.matches("[data-hex]")) return;
    const hex = normalizeHex(target.value);
    if (!hex) {
      target.setAttribute("aria-invalid", "true");
      return;
    }
    paintRow(target.closest(".color-row"), hex, false);
    if (activeField === target) syncPickedColor(hex);
    change();
  });
  list.addEventListener("focusout", ({ target }) => {
    if (!target.matches("[data-hex]")) return;
    if (target.hasAttribute("aria-invalid")) message("Escribe un HEX de seis dígitos, como #FF3B30.");
    target.value = target.closest(".color-row").dataset.color;
    target.removeAttribute("aria-invalid");
  });

  add.addEventListener("click", () => {
    const index = list.children.length;
    list.insertAdjacentHTML("beforeend", colorRow(getRandomColor(), index, index + 1));
    refreshRows(true);
    status.textContent = `Color añadido en la posición ${index + 1}.`;
  });
  subtract.addEventListener("click", () => removeColor(list.lastElementChild, true));
  editor.querySelector("#rgb-random").addEventListener("click", () => {
    closePicker();
    rows().forEach(row => paintRow(row, getRandomColor()));
    change();
    status.textContent = "Colores al azar aplicados.";
  });

  editor.addEventListener("keydown", event => {
    const { key, target } = event;
    if (key === "Escape" && activeField) {
      event.preventDefault();
      closePicker(true);
    }
    if (key === "ArrowDown" && target.matches("[data-hex]")) {
      event.preventDefault();
      openPicker(target);
      square.focus({ preventScroll: true });
    }
    if (target.matches("[data-grip]") && (key === "ArrowUp" || key === "ArrowDown")) {
      event.preventDefault();
      const row = target.closest(".color-row");
      const sibling = key === "ArrowUp" ? row.previousElementSibling : row.nextElementSibling;
      if (sibling) moveColor(row, sibling);
    }
  });

  function pickPoint(event) {
    const box = square.getBoundingClientRect();
    pickerColor.s = clamp((event.clientX - box.left) / box.width * 100, 0, 100);
    pickerColor.v = clamp((box.bottom - event.clientY) / box.height * 100, 0, 100);
    chooseColor();
  }

  square.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !activeField) return;
    event.preventDefault();
    square.setPointerCapture(event.pointerId);
    pickPoint(event);
  });
  square.addEventListener("pointermove", event => {
    if (activeField && square.hasPointerCapture(event.pointerId)) pickPoint(event);
  });
  square.addEventListener("keydown", event => {
    const changeBy = event.shiftKey ? 10 : 1;
    if (event.key === "ArrowLeft") pickerColor.s = clamp(pickerColor.s - changeBy, 0, 100);
    else if (event.key === "ArrowRight") pickerColor.s = clamp(pickerColor.s + changeBy, 0, 100);
    else if (event.key === "ArrowDown") pickerColor.v = clamp(pickerColor.v - changeBy, 0, 100);
    else if (event.key === "ArrowUp") pickerColor.v = clamp(pickerColor.v + changeBy, 0, 100);
    else return;
    event.preventDefault();
    chooseColor();
  });
  tone.addEventListener("input", () => {
    pickerColor.h = Number(tone.value);
    chooseColor();
  });
  position.addEventListener("input", () => changePosition(position.valueAsNumber));
  position.addEventListener("blur", () => {
    if (activeField && position.value === "") position.value = Math.round(Number(activeField.closest(".color-row").dataset.position));
  });
  popup.addEventListener("click", ({ target }) => {
    const preset = target.closest("[data-preset]");
    if (preset) {
      paintRow(activeField.closest(".color-row"), preset.dataset.preset);
      syncPickedColor(preset.dataset.preset);
      change();
    }
    const shift = target.closest("[data-shift]");
    if (shift) changePosition(Number(activeField.closest(".color-row").dataset.position) + Number(shift.dataset.shift));
  });

  list.addEventListener("pointerdown", event => {
    const grip = event.target.closest("[data-grip]");
    if (!grip || grip.disabled || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, row: grip.closest(".color-row"), start: event.clientY, target: null, moving: false };
    grip.setPointerCapture(event.pointerId);
  });
  list.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moving && Math.abs(event.clientY - drag.start) < 5) return;
    drag.moving = true;
    drag.row.setAttribute("data-dragging", "");
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".color-row");
    const drop = target?.parentElement === list && target !== drag.row ? target : null;
    if (drag.target === drop) return;
    drag.target?.removeAttribute("data-drop");
    drag.target = drop;
    if (drop) drop.dataset.drop = rows().indexOf(drop) < rows().indexOf(drag.row) ? "before" : "after";
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    list.addEventListener(type, event => {
      if (drag?.id !== event.pointerId) return;
      const { row, target } = drag;
      drag = null;
      row.removeAttribute("data-dragging");
      target?.removeAttribute("data-drop");
      if (target && type === "pointerup") moveColor(row, target);
    });
  }

  return () => rows().map(({ dataset }) => ({ hex: dataset.color, position: Number(dataset.position) }));
}
