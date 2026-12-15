import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const htmlFiles = ["index.html", "storyboard.html", "characters.html"];
let failed = false;
for (const file of htmlFiles) {
  if (!fs.existsSync(file)) {
    console.error("Missing HTML file:", file);
    failed = true;
    continue;
  }
  const html = fs.readFileSync(file, "utf8");
  const scripts = [...html.matchAll(/<script(?:\\s([^>]*))?>([\\s\\S]*?)<\\/script>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    const attributes = scripts[i][1] || "";
    const source = scripts[i][2] || "";
    const isModule = /(?:^|\\s)type\\s*=\\s*["']module["']/i.test(attributes);
    try {
      if (isModule) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ars-module-check-"));
        const tempFile = path.join(dir, "inline-script.mjs");
        try {
          fs.writeFileSync(tempFile, source, "utf8");
          const check = spawnSync(process.execPath, ["--check", tempFile], { encoding: "utf8" });
          if (check.status !== 0) throw new Error((check.stderr || check.stdout || "Node module syntax check failed").trim());
        } finally {
          fs.rmSync(dir, { recursive: true, force: true });
        }
      } else {
        new Function(source);
      }
    } catch (error) {
      console.error(file + " inline script " + (i + 1) + ":", error.message);
      failed = true;
    }
  }
  for (const match of html.matchAll(/href=["']([^"'#][^"']*)["']/gi)) {
    const href = match[1];
    if (/^(https?:|mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    const target = href.split(/[?#]/)[0];
    if (target && !fs.existsSync(path.join(".", target))) {
      console.error(file + " links to missing local file:", href);
      failed = true;
    }
  }
  console.log("Checked", file, "- inline scripts:", scripts.length);
}
if (failed) process.exit(1);
console.log("Afro Rooster Studio static checks passed.");
