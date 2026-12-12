import fs from "node:fs";
import path from "node:path";

const htmlFiles = ["index.html", "storyboard.html", "characters.html"];
let failed = false;
for (const file of htmlFiles) {
  if (!fs.existsSync(file)) {
    console.error("Missing HTML file:", file);
    failed = true;
    continue;
  }
  const html = fs.readFileSync(file, "utf8");
  const scripts = [...html.matchAll(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    try {
      new Function(scripts[i][1]);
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
