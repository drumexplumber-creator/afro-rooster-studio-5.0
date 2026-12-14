import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const output = path.join(root, "www");
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

for (const file of ["index.html", "characters.html", "storyboard.html", "privacy.html"]) {
  const source = path.join(root, file);
  if (!fs.existsSync(source)) throw new Error(`Required Android web asset is missing: ${file}`);
  fs.copyFileSync(source, path.join(output, file));
}

console.log("Prepared local-first Afro Rooster Studio web assets for Capacitor.");
