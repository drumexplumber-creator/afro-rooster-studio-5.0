import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const output = path.join(root, "www");
fs.copyFileSync(
  path.join(root, "scripts/native-bridge.js"),
  path.join(output, "native-bridge.js"),
);
console.log("Prepared Capacitor native plugin proxy bridge for the Android WebView.");
