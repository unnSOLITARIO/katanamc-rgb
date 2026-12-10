// SPDX-License-Identifier: AGPL-3.0-only
import { example, generateExample, generateGradient } from "./gradient.js";
import { setupPalette } from "./palette.js";
import { drawStrokes } from "./preview-strokes.js";
import "./styles.css";

const editor = document.querySelector("#generator");
const textField = document.querySelector("#rgb-text");
const spectrum = document.querySelector(".spectrum");
const textEditor = document.querySelector("#rgb-editor");
const previewText = textEditor.querySelector(".preview-text");
const previewGlyphs = previewText.querySelector(".preview-glyphs");
const previewStrokes = previewText.querySelector(".preview-strokes");
const output = document.querySelector("#rgb-output");
const format = document.querySelector("#rgb-format");
const copyButton = document.querySelector("#rgb-copy");
const copyLabel = copyButton.querySelector("[data-copy-label]");
const status = document.querySelector("#rgb-status");
const copyNotice = "Código copiado al portapapeles.";
const styleInputs = [...editor.querySelectorAll("[data-style]")];
const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
let frame = 0;
let layoutFrame = 0;
let feedbackTimer = 0;
let choseTextStyle = false;
const readPalette = setupPalette(editor, scheduleRender, message);

function message(text) {
  status.textContent = text;
}

function resetCopy() {
  clearTimeout(feedbackTimer);
  copyButton.removeAttribute("data-copied");
  copyLabel.textContent = "Copiar código";
  if (status.textContent === copyNotice) status.textContent = "";
}

function syncPreviewScroll() {
  previewText.scrollTop = textField.scrollTop;
  previewText.scrollLeft = textField.scrollLeft;
}

function layoutPreview() {
  const style = getComputedStyle(textField);
  const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
  previewText.style.width = `${textField.clientWidth}px`;
  previewText.style.left = `${textField.clientLeft}px`;

  if (previewGlyphs.getClientRects().length) {
    const height = `${Math.ceil(previewGlyphs.getBoundingClientRect().height + padding)}px`;
    if (height !== textField.style.height) textField.style.height = height;
  }
  if (textEditor.matches("[data-underline], [data-strikethrough]")) {
    drawStrokes(previewGlyphs, previewStrokes, Number.parseFloat(style.lineHeight));
  } else if (previewStrokes.childElementCount) {
    previewStrokes.replaceChildren();
  }
  syncPreviewScroll();
}

function scheduleLayout() {
  if (layoutFrame) return;
  layoutFrame = requestAnimationFrame(() => {
    layoutFrame = 0;
    layoutPreview();
  });
}

function drawPreview(text, preview) {
  // Leave combining characters and emoji sequences intact so their widths match the textarea.
  const segments = segmenter?.segment(text) ?? preview.map(({ text: segment }) => ({ segment }));
  const glyphs = document.createDocumentFragment();
  let offset = 0;
  for (const { segment } of segments) {
    const { color } = preview[offset];
    offset += segment.length === 1 ? 1 : Array.from(segment).length;
    if (glyphs.lastChild?.dataset.color === color) {
      glyphs.lastChild.append(segment);
      continue;
    }
    const span = document.createElement("span");
    span.textContent = segment;
    span.dataset.color = color;
    span.style.color = color;
    glyphs.append(span);
  }
  previewGlyphs.replaceChildren(glyphs);
  previewGlyphs.toggleAttribute("data-final-break", text.endsWith("\n"));
}

function render() {
  frame = 0;
  const stops = readPalette();
  const isExample = textEditor.hasAttribute("data-example");
  const styles = isExample && !choseTextStyle ? example.styles : Object.fromEntries(styleInputs.map(input => [input.value, input.checked]));
  const settings = { colors: stops.map(stop => stop.hex), positions: stops.map(stop => stop.position), format: format.value, styles };
  const text = isExample ? example.text : textField.value;
  const data = isExample ? generateExample(settings) : generateGradient({ ...settings, text });
  spectrum.style.background = stops.length === 1 ? stops[0].hex
    : `linear-gradient(90deg, ${stops.map(stop => `${stop.hex} ${stop.position}%`).join(", ")})`;
  for (const input of styleInputs) textEditor.toggleAttribute(`data-${input.value}`, Boolean(styles[input.value]));
  drawPreview(text, data.preview);
  layoutPreview();

  if (output.value !== data.result) {
    output.value = data.result;
    resetCopy();
  }
  copyButton.disabled = !data.result;
}

function scheduleRender() {
  if (!frame) frame = requestAnimationFrame(render);
}

textField.addEventListener("focus", () => {
  textEditor.removeAttribute("data-example");
  scheduleRender();
}, { once: true });
textField.addEventListener("scroll", syncPreviewScroll, { passive: true });
textField.addEventListener("compositionstart", () => textEditor.setAttribute("data-composing", ""));
textField.addEventListener("compositionend", () => {
  textEditor.removeAttribute("data-composing");
  scheduleRender();
});
new ResizeObserver(scheduleLayout).observe(textField);
document.fonts?.addEventListener("loadingdone", scheduleLayout);
if (document.activeElement === textField || textField.value) textEditor.removeAttribute("data-example");

editor.addEventListener("input", ({ target }) => {
  if (target === textField) textEditor.removeAttribute("data-example");
  if (target.matches("[data-style]")) choseTextStyle = true;
  if (target === textField || target.matches("[data-style]")) scheduleRender();
});

format.addEventListener("change", scheduleRender);
copyButton.addEventListener("click", async () => {
  if (frame) {
    cancelAnimationFrame(frame);
    render();
  }
  const text = output.value;
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
  } catch {
    output.focus();
    output.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch { /* The code stays selected for manual copying. */ }
    if (!copied) {
      message("El código está seleccionado para que lo copies.");
      return;
    }
    copyButton.focus({ preventScroll: true });
  }

  if (output.value !== text) return;
  resetCopy();
  copyButton.setAttribute("data-copied", "");
  copyLabel.textContent = "Copiado";
  message(copyNotice);
  feedbackTimer = setTimeout(resetCopy, 2200);
});

if (window.parent !== window) {
  const parentOrigin = window.origin === "null" ? "*" : window.origin;
  const announceSize = () => window.parent.postMessage({
    type: "rgbirdflop:resize", height: Math.ceil(editor.getBoundingClientRect().height),
  }, parentOrigin);
  new ResizeObserver(announceSize).observe(editor);
  window.addEventListener("message", ({ source, origin, data }) => {
    if (source === window.parent && origin === window.origin && data?.type === "rgbirdflop:measure") announceSize();
  });
}

render();
textEditor.setAttribute("data-ready", "");
