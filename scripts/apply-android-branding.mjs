import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "assets/android/afro-rooster-app-icon.png");
if (!fs.existsSync(source)) throw new Error("Original Afro Rooster launcher artwork is missing.");
const res = path.join(root, "android/app/src/main/res");
for (const density of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
  const dir = path.join(res, `mipmap-${density}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"]) {
    fs.copyFileSync(source, path.join(dir, name));
  }
}
const adaptive = path.join(res, "mipmap-anydpi-v26");
fs.mkdirSync(adaptive, { recursive: true });
const xml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/rooster_icon_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
fs.writeFileSync(path.join(adaptive, "ic_launcher.xml"), xml);
fs.writeFileSync(path.join(adaptive, "ic_launcher_round.xml"), xml);
const values = path.join(res, "values");
fs.mkdirSync(values, { recursive: true });
const colorsPath = path.join(values, "rooster_icon_colors.xml");
const colors = `<?xml version="1.0" encoding="utf-8"?>
<resources><color name="rooster_icon_background">#0A0000</color></resources>
`;
fs.writeFileSync(colorsPath, colors);
console.log("Applied the supplied red-neon Afro Rooster emblem to Android launcher icons.");
