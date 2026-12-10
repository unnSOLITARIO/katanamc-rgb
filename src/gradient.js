// SPDX-License-Identifier: AGPL-3.0-only
import { colorFormats, generateOutput, rgbDefaults } from "@birdflop/rgbirdflop";

export const example = {
  text: "KATANAMC",
  colors: ["#FF3B30", "#FFB000"],
  format: "mini",
  styles: { bold: true },
};

const mini = colorFormats.find(({ color }) => color === "MiniMessage");
const legacy = colorFormats.find(({ color }) => color === "&#$1$2$3$4$5$6$f$c");
const json = colorFormats.find(({ color }) => color === "JSON");
const glyph = "\uE000";

export function normalizeHex(value) {
  const hex = value.trim().replace(/^#/, "");
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toUpperCase()}` : null;
}

export function stopPosition(index, count) {
  return count > 1 ? Math.round((100 / (count - 1)) * index * 1000) / 1000 : 0;
}

export function generateGradient({ text, colors, format, styles, positions }) {
  if (!text) return { result: "", preview: [] };

  const characters = Array.from(text);
  // The library counts UTF-16 units. Use one unit per character when sampling the gradient.
  const options = {
    ...rgbDefaults,
    text: glyph.repeat(characters.length),
    colors: colors.map((hex, index) => ({ hex, pos: positions?.[index] ?? stopPosition(index, colors.length) })),
    baseFormatting: styles,
    trimSpaces: false,
  };
  const { extra } = JSON.parse(generateOutput({ ...options, colorFormat: json }));
  const preview = extra.map(({ color }, index) => ({ color, text: characters[index] }));

  if (format === "mini") {
    const literalText = text.replace(/[\\<]/g, character => `\\${character}`);
    const result = generateOutput({
      ...options,
      text: literalText,
      colorFormat: mini,
      formatting: [{ start: 0, end: literalText.length, ...styles }],
    });
    return { result, preview };
  }

  let index = 0;
  const result = generateOutput({ ...options, colorFormat: legacy })
    .replaceAll(glyph, () => characters[index++]);
  return { result, preview };
}

export function generateExample(settings = example) {
  const { result, preview } = generateGradient({ ...settings, text: example.text });
  if (settings.format !== "mini") return { result, preview };

  const showcase = result
    .replace(/^<gradient:[^>]+>/, tag => tag.toLowerCase())
    .replace(/<(\/?)b>/g, "<$1bold>");
  return { result: showcase, preview };
}
