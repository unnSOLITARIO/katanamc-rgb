// SPDX-License-Identifier: AGPL-3.0-only
import { hexToRGB } from "@birdflop/rgbirdflop";
import { normalizeHex, stopPosition } from "./gradient.js";

export function colorInk(hex) {
  const [r, g, b] = hexToRGB(hex).map(channel => {
    const srgb = channel / 255;
    return srgb <= .04045 ? srgb / 12.92 : ((srgb + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b > .179 ? "#000" : "#fff";
}

export function colorRow(hex, index, count) {
  const color = normalizeHex(hex);
  const number = index + 1;
  return `<li class="color-row" data-color="${color}" data-position="${stopPosition(index, count)}">
    <span class="color-index" aria-hidden="true">${number}</span>
    <button class="icon-button color-grip" type="button" data-grip aria-label="Reordenar color ${number}" aria-describedby="rgb-sort-help" aria-keyshortcuts="ArrowUp ArrowDown"${count <= 1 ? " disabled" : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" /></svg>
    </button>
    <input class="color-hex" type="text" value="${color}" style="--hex:${color};--hex-ink:${colorInk(color)}" spellcheck="false" autocomplete="off" autocapitalize="characters" maxlength="7" data-hex aria-label="HEX del color ${number}" aria-haspopup="dialog" aria-controls="rgb-picker" aria-describedby="rgb-picker-help" />
    <button class="icon-button color-delete" type="button" data-remove aria-label="Eliminar color ${number}"${count <= 1 ? " disabled" : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
    </button>
  </li>`;
}

export function describeColorRows(rows) {
  rows.forEach((row, index) => {
    const number = index + 1;
    row.querySelector(".color-index").textContent = number;
    row.querySelector("[data-hex]").setAttribute("aria-label", `HEX del color ${number}`);
    const grip = row.querySelector("[data-grip]");
    const remove = row.querySelector("[data-remove]");
    grip.setAttribute("aria-label", `Reordenar color ${number}`);
    remove.setAttribute("aria-label", `Eliminar color ${number}`);
    grip.disabled = rows.length <= 1;
    remove.disabled = rows.length <= 1;
  });
}
