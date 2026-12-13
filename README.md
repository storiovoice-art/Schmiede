# Konzeptschmiede

Offline-App (Android) zum Planen und Priorisieren von Spielkonzepten und zum Vorbereiten von Prompt-Abläufen.
Keine Konten, kein Server, keine KI, keine Werbung. Daten liegen lokal (IndexedDB).

**Technik:** TypeScript + Vite, verpackt mit Capacitor. Paket-ID `de.konzeptschmiede.app`.

## APK herunterladen
Jeder Push baut per GitHub Actions eine debug-signierte APK:
- Releases → **„Neueste APK“** → `konzeptschmiede.apk` (direkter Download), oder
- Actions → letzter Lauf → Artefakt `konzeptschmiede-apk`.

Der Debug-Schlüssel liegt fest im Repo (`android/app/debug.keystore`), damit Updates ohne Neuinstallation klappen.

## Lokal
```
npm install
npm test          # Tests
npm run dev       # im Browser
npm run build && npx cap sync android && (cd android && ./gradlew assembleDebug)
```
**Bausteine:** wiederverwendbare Textstücke mit Variablen (`{{spielname}}`, `{{plattform}}`, `{{etappe}}`, eigene pro Konzept). In jeder Etappe baut „Zusammenbauen“ daraus einen Prompt. Gespeichert in einem eigenen IndexedDB-Bereich (`bausteine`), im Backup enthalten.

Die Schätzformel und Gewichte stehen in `src/estimate-config.json`.
