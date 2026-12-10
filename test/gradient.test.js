// SPDX-License-Identifier: AGPL-3.0-only
import { equal, deepEqual, match, doesNotMatch } from "node:assert/strict";
import { test } from "node:test";
import { generateExample, generateGradient, normalizeHex } from "../src/gradient.js";

const colors = ["#FF0000", "#00FF00", "#0000FF"];

test("el ejemplo muestra KATANAMC en negrita con el MiniMessage y los colores pedidos", () => {
  const { result, preview } = generateExample();
  equal(result, "<gradient:#ff3b30:#ffb000><bold>KATANAMC</bold></gradient>");
  equal(preview.map(entry => entry.text).join(""), "KATANAMC");
  equal(preview[0].color.toUpperCase(), "#FF3B30");
  equal(preview.at(-1).color.toUpperCase(), "#FFB000");
});

test("MiniMessage usa el orden de todos los colores y aplica cada estilo una vez", () => {
  const { result, preview } = generateGradient({ text: "ABC", colors, format: "mini", styles: { bold: true, italic: true, underline: true, strikethrough: true } });
  equal(result, "<gradient:#FF0000:#00FF00:#0000FF><st><u><i><b>ABC</b></i></u></st></gradient>");
  deepEqual(preview.map(entry => entry.color.toUpperCase()), colors);
});

test("el formato ampersand se obtiene del mismo gradiente y conserva un emoji por paso", () => {
  const { result, preview } = generateGradient({ text: "A☀️😀B", colors, format: "legacy", styles: { bold: true, underline: true } });
  equal(preview.map(entry => entry.text).join(""), "A☀️😀B");
  match(result, /^&#ff0000&l&nA/i);
  match(result, /&#0000ff&l&nB$/i);
  doesNotMatch(result, /<gradient|\uE000/);
});

test("MiniMessage conserva saltos de línea y convierte etiquetas escritas en texto literal", () => {
  const text = '<color:red>Forja</color> $& \\ ruta\nLínea dos';
  const { result, preview } = generateGradient({ text, colors, format: "mini", styles: { bold: true } });
  match(result, /\\<color:red>Forja\\<\/color> \$& \\\\ ruta\nLínea dos/);
  equal(preview.map(entry => entry.text).join(""), text);
});

test("un texto vacío produce un resultado vacío y valida códigos de seis dígitos", () => {
  deepEqual(generateGradient({ text: "", colors, format: "mini", styles: {} }), { result: "", preview: [] });
  equal(normalizeHex(" ff00a2 "), "#FF00A2");
  equal(normalizeHex("#10ff"), null);
  equal(normalizeHex("#aa0000;"), null);
});

test("un solo color sigue siendo válido en la vista previa y los dos formatos", () => {
  const args = { text: "Katana", colors: ["#FFB000"], positions: [100], styles: { bold: true } };
  const mini = generateGradient({ ...args, format: "mini" });
  const legacy = generateGradient({ ...args, format: "legacy" });
  deepEqual(mini.preview.map(entry => entry.color.toUpperCase()), Array(6).fill("#FFB000"));
  match(mini.result, /#FFB000/);
  match(legacy.result, /^&#FFB000&lKatana$/);
});

test("una posición intermedia modifica los colores renderizados", () => {
  const args = { text: "ABCDEFGHI", colors, styles: {}, format: "legacy" };
  const distributed = generateGradient(args);
  const moved = generateGradient({ ...args, positions: [0, 25, 100] });
  equal(distributed.preview[4].color, "#00FF00");
  equal(moved.preview[2].color, "#00FF00");
  doesNotMatch(moved.result, /\uE000/);
});
