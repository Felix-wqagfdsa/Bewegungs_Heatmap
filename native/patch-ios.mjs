// Ergänzt Info.plist (Standort im Hintergrund, Texte, Exportangaben) und setzt das App-Icon.
// Wird einmal nach "cap add ios" ausgeführt; mehrfaches Ausführen schadet nicht.
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';

const plistPath = 'ios/App/App/Info.plist';
if (!existsSync(plistPath)) { console.error('ios/ fehlt – zuerst "npx cap add ios" ausführen.'); process.exit(1); }
let plist = readFileSync(plistPath, 'utf8');

const entries = {
  NSLocationWhenInUseUsageDescription:
    '<string>Die Pinkelkarte nutzt deinen Standort für die Heatmap und um Pinkelorte zu speichern. Die Daten bleiben auf deinem iPhone.</string>',
  NSLocationAlwaysAndWhenInUseUsageDescription:
    '<string>Damit die Heatmap auch bei gesperrtem Bildschirm weiter aufgezeichnet wird, braucht die Pinkelkarte Zugriff auf deinen Standort im Hintergrund. Die Daten bleiben auf deinem iPhone.</string>',
  UIBackgroundModes: '<array>\n\t\t<string>location</string>\n\t</array>',
  ITSAppUsesNonExemptEncryption: '<false/>',
  CFBundleDevelopmentRegion: '<string>de</string>',
};
for (const [key, value] of Object.entries(entries)) {
  const re = new RegExp(`\\s*<key>${key}</key>\\s*(<string>[\\s\\S]*?</string>|<array>[\\s\\S]*?</array>|<true/>|<false/>)`);
  plist = plist.replace(re, '');
  plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${key}</key>\n\t${value}\n</dict>\n</plist>\n`);
}
writeFileSync(plistPath, plist);
console.log('Info.plist ergänzt');

const iconPath = 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png';
if (existsSync(iconPath)) { copyFileSync('icon-1024.png', iconPath); console.log('App-Icon gesetzt'); }
else console.warn('App-Icon nicht gefunden – in Xcode unter Assets → AppIcon icon-1024.png hineinziehen.');
