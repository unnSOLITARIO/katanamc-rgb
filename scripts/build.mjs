// SPDX-License-Identifier: AGPL-3.0-only
import { execFile } from "node:child_process";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");
const sourceArchive = "codigo-fuente.tar.gz";
const sourceUrl = process.env.RGB_SOURCE_URL || `./${sourceArchive}`;
const sourceFiles = ["src", "scripts", "test", "package.json", "package-lock.json", "README.md", "LICENSE", "NOTICE.md", "upstream"];

if (process.env.RGB_SOURCE_URL) {
  const url = new URL(sourceUrl);
  if (url.protocol !== "https:" || url.hostname !== "github.com" || !/^\/[\w.-]+\/[\w.-]+(?:\/tree\/[\w./-]+)?\/?$/.test(url.pathname) || url.username || url.password) {
    throw new Error("RGB_SOURCE_URL debe apuntar al repositorio de GitHub de esta versión del generador.");
  }
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
const { metafile } = await build({
  absWorkingDir: root,
  entryPoints: ["src/app.js"],
  outdir: "dist",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["chrome105", "firefox110", "safari16"],
  minify: true,
  legalComments: "eof",
  banner: { js: "/*! Uses @birdflop/rgbirdflop 0.3.1 under AGPL-3.0. License and corresponding source accompany this widget. */" },
  entryNames: "assets/rgb-[hash]",
  assetNames: "assets/[name]-[hash]",
  loader: { ".woff": "file", ".woff2": "file" },
  metafile: true,
});

// Generate the initial screen with the same library and palette as the interactive editor.
const { outputFiles } = await build({
  absWorkingDir: root,
  stdin: { contents: "export * from './src/gradient.js'; export { colorRow } from './src/view.js';", resolveDir: root },
  bundle: true, format: "esm", platform: "node", write: false,
});
const { example, generateExample, colorRow } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
const { result, preview } = generateExample();
const escape = value => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const paths = Object.keys(metafile.outputs);
const asset = regex => `./${relative(dist, join(root, paths.find(path => regex.test(path)))).replaceAll("\\", "/")}`;
const swatches = ["#F8E3B8", "#D9EDE1", "#CDE5F9", "#E8D7FB", "#F8CFE1",
  "#FFB000", "#42D9AF", "#469DE0", "#8F5EEA", "#FF3B30",
  "#101014", "#525058", "#8C8993", "#CCC9D0", "#FFFFFF"];
const slots = {
  CSS: asset(/\.css$/), JS: asset(/\.js$/), FONT: asset(/MinecraftBold-.+\.woff$/),
  BOLDSTYLE: example.styles.bold ? " data-bold" : "",
  STOPS: example.colors.join(", "),
  COLORS: example.colors.map((hex, index) => colorRow(hex, index, example.colors.length)).join(""),
  COUNT: example.colors.length,
  SWATCHES: swatches.map(hex => `<button type="button" data-preset="${hex}" style="--chip:${hex}" aria-label="Elegir ${hex}" aria-pressed="false"></button>`).join(""),
  OUTPUT: escape(result), PREVIEW: preview.map(({ color, text }) => `<span data-color="${color}" style="color:${color}">${escape(text)}</span>`).join(""),
  SOURCE: escape(sourceUrl),
};
const template = await readFile(join(root, "src/index.html"), "utf8");
const html = template.replace(/\{\{([A-Z]+)\}\}/g, (_, slot) => slots[slot]);

await Promise.all([
  writeFile(join(dist, "index.html"), html),
  copyFile(join(root, "LICENSE"), join(dist, "LICENSE.txt")),
  copyFile(join(root, "NOTICE.md"), join(dist, "NOTICE.md")),
  copyFile(join(root, "upstream/Pixelify-Sans-OFL.txt"), join(dist, "Pixelify-Sans-OFL.txt")),
  promisify(execFile)("tar", ["-czf", join(dist, sourceArchive), ...sourceFiles], { cwd: root }),
]);
console.log(`Compilado ${paths.length} recursos estáticos y el archivo de código fuente en dist/.`);
