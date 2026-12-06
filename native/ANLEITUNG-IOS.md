# Pinkelkarte als iPhone-App – Anleitung für Jonna

Die iPhone-App enthält dieselbe Pinkelkarte wie die Web-App, mit einem großen Unterschied:
**Sie zeichnet auch bei gesperrtem Bildschirm weiter auf.** Alle Daten bleiben weiterhin nur auf dem iPhone.

Für iPhone-Apps verlangt Apple einen **Mac mit Xcode**. Ohne Mac geht es nicht.

---

## 1. Voraussetzungen

| Was | Wofür | Kosten |
|---|---|---|
| Mac mit aktuellem macOS | Xcode läuft nur auf dem Mac | – |
| **Xcode** (aus dem Mac App Store) | App bauen und aufs iPhone bringen | kostenlos |
| **Node.js 24 oder neuer** ([nodejs.org](https://nodejs.org)) | Projekt einrichten | kostenlos |
| Apple-ID | auf dem eigenen iPhone testen | kostenlos |
| **Apple Developer Program** | nur für den App Store oder TestFlight | 99 €/Jahr |

---

## 2. Projekt auf dem Mac einrichten (einmalig)

Den ganzen Ordner `pinkelkarte` auf den Mac kopieren, z. B. per `git clone` aus GitHub. Dann im Terminal:

```bash
cd pinkelkarte/native
npm install
npm run ios:init
npm run open
```

`ios:init` erstellt das Xcode-Projekt, trägt die Standort-Berechtigungen ein (auch für den Hintergrund) und setzt das App-Icon.
`open` öffnet das Projekt in Xcode.

**Bundle-ID anpassen:** Die App heißt intern `de.jonna.pinkelkarte`. Diese Kennung muss weltweit einmalig sein.
Wenn Xcode meckert, eine eigene wählen (z. B. `de.jonnanachname.pinkelkarte`) und sie **an zwei Stellen** gleich eintragen:
in `native/capacitor.config.json` bei `appId` und in Xcode (siehe unten).

---

## 3. Auf dem eigenen iPhone testen (kostenlos)

1. In Xcode links auf **App** (blaues Symbol) klicken → Tab **Signing & Capabilities**.
2. Bei **Team** die eigene Apple-ID auswählen (ggf. „Add an Account…“).
3. Prüfen: Unter **Background Modes** ist **Location updates** angehakt.
   Falls „Background Modes“ fehlt: **+ Capability** → „Background Modes“ → „Location updates“ anhaken.
4. iPhone per Kabel anschließen. Auf dem iPhone **Einstellungen → Datenschutz & Sicherheit → Entwicklermodus** einschalten (das iPhone startet neu).
5. Oben in Xcode das iPhone als Ziel wählen und auf **▶** klicken.
6. Beim ersten Mal auf dem iPhone: **Einstellungen → Allgemein → VPN & Geräteverwaltung** → Entwickler-App vertrauen.
7. In der App auf **Aufzeichnen** tippen und den Standort erlauben. Damit sie auch im Hintergrund weiterläuft:
   **Einstellungen → Pinkelkarte → Standort → „Immer“**.

> Mit einer kostenlosen Apple-ID läuft die App **7 Tage**. Danach einfach wieder per Kabel anschließen und ▶ drücken; die Daten bleiben erhalten.
> Mit dem Developer Program (99 €/Jahr) hält sie ein Jahr, und TestFlight und App Store werden möglich.

**Nach Änderungen an der Web-App** (index.html, app.js …):

```bash
npm run sync
```

Danach in Xcode erneut ▶ drücken.

---

## 4. Ab in den App Store

### Schritt 1 – Apple Developer Program beitreten
- [developer.apple.com/programs](https://developer.apple.com/programs/) → **Enroll**, als **Einzelperson** (Individual).
- Dafür braucht man eine Apple-ID mit Zwei-Faktor-Authentifizierung und einen Ausweis (Verifizierung in der Apple-Developer-App).
- Kosten 99 €/Jahr, Freischaltung dauert meist 1–2 Tage.
- Wichtig: Als Einzelperson steht **Jonnas echter Name** als Anbieterin im App Store.
- Für den Verkauf in der EU verlangt Apple (Digital Services Act) Angaben zum „Trader“-Status. Wer nichts verdient und nur privat veröffentlicht, wählt „kein Händler“ (non-trader).

### Schritt 2 – App in App Store Connect anlegen
[appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Apps → + → Neue App**
- Plattform: iOS
- Name: z. B. *Pinkelkarte*. Der Name muss im Store frei sein, sonst eine Variante wählen, etwa „Pinkelkarte – Heatmap“.
- Primäre Sprache: Deutsch
- Bundle-ID: dieselbe wie in Xcode
- SKU: beliebig, z. B. `pinkelkarte1`

### Schritt 3 – Seiteninhalte im App Store
- **Beschreibung, Untertitel, Keywords:** Sachlich und mit Humor, aber nicht zum Gesetzesverstoß auffordern.
  Wildpinkeln ist in Deutschland eine Ordnungswidrigkeit. Besser „Notfall-Orte merken“ als „Tipps, wo man nicht erwischt wird“.
- **Screenshots:** Pflicht sind Bilder für das größte iPhone (6,9″, 1320 × 2868).
  Am einfachsten in Xcode den Simulator **iPhone 17 Pro Max** starten, die App öffnen und mit **⌘ S** Screenshots machen.
- **Datenschutzrichtlinie (URL):** Pflicht. Liegt fertig als `datenschutz.html` bei und ist über GitHub Pages erreichbar.
  Vorher unten Name und E-Mail eintragen!
- **Support-URL:** z. B. die Anleitung (`…/anleitung.html`).
- **App-Datenschutz („Nutrition Label“):** **„Keine Daten erfasst“**, denn die App sendet nichts an Jonna oder Dritte.
- **Altersfreigabe:** Fragebogen ehrlich ausfüllen; ergibt meist 4+ oder 9+.
- **Kategorie:** z. B. *Navigation* oder *Lifestyle*.
- **Preis:** kostenlos.

### Schritt 4 – Build hochladen
1. In Xcode oben als Ziel **Any iOS Device (arm64)** wählen.
2. Menü **Product → Archive**.
3. Im Organizer-Fenster **Distribute App → App Store Connect → Upload**.
4. Nach ca. 10–30 Minuten erscheint der Build in App Store Connect.

Bei jedem neuen Upload die **Build-Nummer** erhöhen (Xcode → App → General → Build).

### Schritt 5 – Erst mit TestFlight testen (empfohlen)
In App Store Connect → **TestFlight**: Jonna trägt sich selbst als interne Testerin ein und installiert die App über die TestFlight-App.
**Tipp:** Wenn die App nur für Jonna und ein paar Freund:innen gedacht ist, reicht TestFlight völlig. Ein Build hält 90 Tage, und für interne Tester gibt es keine App-Prüfung.

### Schritt 6 – Zur Prüfung einreichen
In App Store Connect bei der Version den Build auswählen → **Zur Prüfung hinzufügen**.
Die Prüfung dauert meist 1–2 Tage. Ins Feld **„Notizen für die Prüfung“** am besten (auf Englisch) schreiben:

> The app records the user's location only after they tap "Aufzeichnen" (Record) to build a personal heatmap of places they have visited.
> Background location is used so recording continues while the phone is locked; it stops when the user taps "Stopp".
> All data is stored locally on the device; nothing is sent to any server. No account is needed.
> To test: tap "Aufzeichnen", walk around or simulate a location, then tap "💧 Pinkelort" to save a spot.

### Worauf Apple besonders achtet (und wie die App dazu steht)
| Thema | Richtlinie | Stand |
|---|---|---|
| Standort im Hintergrund nur mit klarem Nutzen | 2.5.4, 5.1.5 | ✔ Nur nach Tipp auf „Aufzeichnen“, Zweck in den Berechtigungstexten erklärt |
| Datenschutzrichtlinie | 5.1.1 | ✔ `datenschutz.html` (Kontakt eintragen!) |
| „Nur eine Website in einer Hülle“ | 4.2 | ⚠️ Risiko. Die native Hintergrund-Aufzeichnung ist ein echter Mehrwert gegenüber der Website. Wenn Apple ablehnt, in der Antwort darauf hinweisen. |
| Anstößige Inhalte | 1.1 | ⚠️ Beschreibung humorvoll, aber nicht anstößig formulieren |
| Akku | 2.5.4 | Tipp: in der Beschreibung erwähnen, dass GPS im Hintergrund Akku kostet |

### Kartenmaterial (wichtig vor dem Store-Release)
Die App lädt die Karte direkt von den Servern von **OpenStreetMap**. Deren Nutzungsbedingungen erlauben das für einzelne Nutzer:innen,
**nicht aber für eine öffentlich verbreitete App mit vielen Nutzer:innen**.
Vor der Veröffentlichung sollte man zu einem Kartendienst mit kostenlosem Kontingent wechseln, z. B. MapTiler, Stadia Maps oder Thunderforest.
Dafür ist nur eine Zeile in `app.js` (`L.tileLayer(...)`) mit eigenem API-Schlüssel nötig. In `datenschutz.html` dann den Anbieter entsprechend anpassen.

---

## 5. Häufige Probleme

- **„Failed to register bundle identifier“:** Die Bundle-ID ist vergeben → eigene wählen (siehe Abschnitt 2).
- **„The Capacitor CLI requires NodeJS >=24“:** Neueres Node.js von nodejs.org installieren.
- **Aufzeichnung stoppt im Hintergrund:** Standort muss auf „Immer“ stehen, und „Location updates“ muss in den Background Modes angehakt sein.
- **Karte bleibt grau:** keine Internetverbindung. Schon angesehene Ausschnitte erscheinen nur in der Web-App offline.
