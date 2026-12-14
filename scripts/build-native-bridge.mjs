import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const root = process.cwd();
const output = path.join(root, "www");
fs.mkdirSync(output, { recursive: true });
await build({
  entryPoints: [path.join(root, "scripts/native-bridge.js")],
  outfile: path.join(output, "native-bridge.js"),
  bundle: true,
  platform: "browser",
  format: "esm",
  target: ["es2020"],
});
console.log("Bundled Capacitor 8 native Downloads plugin proxy for the Android WebView.");
