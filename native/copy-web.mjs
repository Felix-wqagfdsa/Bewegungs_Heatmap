// Kopiert die Web-App aus dem übergeordneten Ordner nach www/ und bindet die Capacitor-Laufzeit ein.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const files = ['index.html', 'anleitung.html', 'app.js', 'style.css', 'icon.svg', 'icon-192.png', 'icon-512.png', 'vendor'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of files) cpSync(`../${f}`, `www/${f}`, { recursive: true });
cpSync('node_modules/@capacitor/core/dist/capacitor.js', 'www/vendor/capacitor.js');
const html = readFileSync('www/index.html', 'utf8')
  .replace('<link rel="manifest" href="manifest.webmanifest">', '')
  .replace('<script src="vendor/leaflet.js"></script>', '<script src="vendor/capacitor.js"></script>\n  <script src="vendor/leaflet.js"></script>');
writeFileSync('www/index.html', html);
console.log('Web-App nach www/ kopiert');
