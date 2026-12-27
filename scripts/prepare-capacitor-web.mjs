import { cp, mkdir, access } from 'node:fs/promises';

const webDir = new URL('../www/', import.meta.url);
await mkdir(webDir, { recursive: true });

for (const file of ['index.html', 'characters.html', 'storyboard.html']) {
  await access(new URL('../' + file, import.meta.url));
  await cp(new URL('../' + file, import.meta.url), new URL(file, webDir));
}

try {
  await access(new URL('../assets/', import.meta.url));
  await cp(new URL('../assets/', import.meta.url), new URL('assets/', webDir), { recursive: true });
} catch {
  // Current app embeds its primary artwork; assets are optional.
}

console.log('Prepared Afro Rooster Studio web files for Capacitor.');
