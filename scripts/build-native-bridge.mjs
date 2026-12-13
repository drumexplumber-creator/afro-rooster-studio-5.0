import { build } from "esbuild";
import path from "node:path";

const root = process.cwd();
const output = path.join(root, "www");
await build({
  entryPoints: [path.join(root, "scripts/native-bridge.js")],
  outfile: path.join(output, "native-bridge.js"),
  bundle: true,
  platform: "browser",
  format: "iife",
  target: ["es2020"],
  minify: true,
});
console.log("Bundled Capacitor Filesystem and Share plugins for the Android WebView.");
