// SPDX-License-Identifier: AGPL-3.0-only
export function drawStrokes(glyphs, strokes, lineHeight) {
  const { top, left } = glyphs.getBoundingClientRect();
  const lines = new Map();

  for (const glyph of glyphs.children) {
    for (const rect of glyph.getClientRects()) {
      if (!rect.width) continue;
      const line = Math.max(0, Math.floor((rect.top + rect.height / 2 - top) / lineHeight));
      if (!lines.has(line)) lines.set(line, []);
      lines.get(line).push({ left: rect.left - left, right: rect.right - left, color: glyph.dataset.color });
    }
  }

  const fragment = document.createDocumentFragment();
  for (const [line, parts] of lines) {
    parts.sort((a, b) => a.left + a.right - b.left - b.right);
    const start = Math.min(...parts.map(part => part.left));
    const end = Math.max(...parts.map(part => part.right));
    const width = end - start;
    const paint = parts.length === 1 ? parts[0].color : `linear-gradient(90deg, ${parts.map(part => {
      const middle = (part.left + part.right) / 2;
      return `${part.color} ${((middle - start) / width * 100).toFixed(3)}%`;
    }).join(", ")})`;

    const stroke = document.createElement("span");
    stroke.className = "preview-stroke";
    stroke.style.left = `${start}px`;
    stroke.style.top = `${line * lineHeight}px`;
    stroke.style.width = `${width}px`;
    stroke.style.height = `${lineHeight}px`;
    stroke.style.setProperty("--stroke-paint", paint);
    fragment.append(stroke);
  }
  strokes.replaceChildren(fragment);
}
