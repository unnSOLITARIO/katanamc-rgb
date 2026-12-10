// SPDX-License-Identifier: AGPL-3.0-only
import { build } from "esbuild";

const { outputFiles } = await build({
  entryPoints: ["test/gradient.test.js"],
  bundle: true, format: "esm", platform: "node", write: false,
});
await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
