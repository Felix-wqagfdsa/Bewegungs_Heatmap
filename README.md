# Pinkelkarte 💧

Web-App (PWA) fürs Handy: zeichnet Bewegungsdaten als Heatmap auf und speichert Wildpinkelorte.
**Alle Daten bleiben im Browser-Speicher (IndexedDB) auf dem Gerät** – es gibt keinen Server und kein Konto.
Nur die Kartenbilder kommen von OpenStreetMap.

## Funktionen
- **▶ Aufzeichnen**: GPS-Punkte sammeln (alle 15 m Bewegung oder spätestens alle 60 s, ungenaue Punkte über 50 m werden verworfen). Längere Aufenthalte werden in der Heatmap dadurch „heißer“.
- **💧 Pinkelort**: aktuellen Standort mit Notiz, Zeitpunkt und Diskretions-Bewertung (1–5 ★) speichern.
  Lange auf die Karte drücken trägt einen Ort nachträglich ein. Antippen eines 💧 → Bearbeiten/Löschen.
- **☰ Menü**: Statistik, Heatmap-Zeitraum, Ebenen ein/aus, Liste aller Orte, Backup als JSON exportieren/importieren, Daten löschen.
- Funktioniert offline (bereits angesehene Kartenausschnitte werden zwischengespeichert).

## Veröffentlichen mit GitHub Pages
1. Auf github.com ein neues **öffentliches** Repository anlegen, z. B. `pinkelkarte`.
2. Diesen Ordner hineinpushen.
3. Im Repo **Settings → Pages → Build and deployment**: Source „Deploy from a branch“, Branch `main`, Ordner `/ (root)` → **Save**.
4. Nach 1–2 Minuten läuft alles unter `https://<benutzername>.github.io/pinkelkarte/`:
   - App: `…/pinkelkarte/`
   - Erklärseite: `…/pinkelkarte/anleitung.html`
   - Datenschutz: `…/pinkelkarte/datenschutz.html` (vorher Name und E-Mail eintragen)

Der Ordner `native/` (iPhone-App) stört dabei nicht. Wie die iPhone-App gebaut und in den App Store gebracht wird, steht in `native/ANLEITUNG-IOS.md`.

## Installieren
Standortzugriff funktioniert nur über **HTTPS**. Der Ordner muss also einmal irgendwo statisch gehostet werden,
z. B. GitHub Pages, Netlify Drop (Ordner per Drag & Drop) oder Cloudflare Pages. Danach:
- **iPhone (Safari)**: Teilen → „Zum Home-Bildschirm“
- **Android (Chrome)**: Menü ⋮ → „App installieren“

Zum Testen am Rechner: `python3 -m http.server` im Ordner starten und `http://localhost:8000` öffnen.

## Wichtige Einschränkung
Eine Web-App kann **nur aufzeichnen, solange sie geöffnet ist** (Bildschirm an, App im Vordergrund).
Die Option „Bildschirm während Aufzeichnung anlassen“ hilft dabei. Für echte Hintergrund-Aufzeichnung
(Handy in der Tasche, Bildschirm aus) bräuchte es eine native App.

## Datensicherheit
Löscht man die Browserdaten oder deinstalliert die App, sind die Daten weg → regelmäßig **Backup exportieren**.
