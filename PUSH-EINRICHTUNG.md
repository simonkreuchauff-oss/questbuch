# Erinnerungen (Push) einrichten

Einmalig, etwa 20 Minuten. Danach kann das Questbuch Erinnerungen schicken: Morgengruß, offene Dailies, Trinken und eigene Uhrzeiten pro Quest. Kosten: keine, das passt in den kostenlosen Supabase-Plan.

So funktioniert es: Eine kleine Funktion bei Supabase („erinnerungen“) schaut alle 5 Minuten nach, was dran ist, und schickt dann eine Mitteilung an die Geräte, auf denen Erinnerungen eingeschaltet sind. An Ruhetagen bleibt sie still.

> ⚠️ Zwei der Werte unten sind **geheim** (`VAPID_KEYS` und `CRON_SECRET`). Sie kommen nur in Supabase, **nie** in eine Datei im Repository und nicht in Commit-Texte.

---

## Schritt 1: Schlüssel erzeugen (auf dem Windows-PC)

PowerShell öffnen und ausführen (Pfad zum Ordner anpassen, in dem die Dateien liegen):

```powershell
powershell -ExecutionPolicy Bypass -File "$HOME\Downloads\questbuch\v20\tools\push-schluessel.ps1"
```

Es erscheinen drei Werte. Das Fenster offen lassen, du brauchst sie gleich:

1. **Öffentlicher Schlüssel** → kommt in `config.js` (Schritt 6)
2. **VAPID_KEYS** (geheim) → Supabase-Secret (Schritt 4)
3. **CRON_SECRET** (geheim) → Supabase-Secret (Schritt 4) und Zeitplan (Schritt 5)

## Schritt 2: Tabellen anlegen

Supabase-Dashboard → **SQL Editor** → **New query** → den Inhalt von `supabase/push.sql` einfügen → **Run**.

## Schritt 3: Funktion anlegen

1. Links **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Name: `erinnerungen` (genau so).
3. Den vorhandenen Beispielcode löschen und den kompletten Inhalt von `supabase/functions/erinnerungen/index.ts` einfügen → **Deploy function**.
4. In der Funktion unter **Details** (bzw. **Settings**) den Schalter **Verify JWT** / **Enforce JWT verification** **ausschalten** und speichern. Die Funktion prüft selbst, wer sie aufruft.

## Schritt 4: Secrets eintragen

**Edge Functions** → **Secrets** (bzw. **Manage secrets**) → drei Einträge anlegen:

| Name | Wert |
|---|---|
| `VAPID_KEYS` | Wert 2 aus Schritt 1 (die ganze Zeile mit `{"publicKey":…}`) |
| `CRON_SECRET` | Wert 3 aus Schritt 1 |
| `VAPID_SUBJECT` | die Adresse der App, z. B. `https://DEIN-GITHUB-NAME.github.io/questbuch/` |

## Schritt 5: Zeitplan anlegen

1. `supabase/push-zeitplan.sql` öffnen, **`DEIN-CRON-GEHEIMNIS`** durch Wert 3 aus Schritt 1 ersetzen.
2. **SQL Editor** → **New query** → einfügen → **Run**.
3. Die geänderte Datei **nicht** speichern bzw. nicht hochladen (sie enthält jetzt das Geheimnis).

## Schritt 6: App aktualisieren

1. In `config.js` bei `vapidPublicKey` den **öffentlichen Schlüssel** (Wert 1) eintragen.
2. Auf GitHub hochladen: `app.js`, `styles.css`, `sw.js`, `config.js`, `house.js`, `UEBERGABE.md`, `PUSH-EINRICHTUNG.md` und die Ordner `supabase/` und `tools/` (die Originale ohne Geheimnisse).
3. Auf den Geräten die App einmal schließen und wieder öffnen.

## Schritt 7: Auf dem Gerät einschalten

- **iPhone/iPad:** Das Questbuch muss über **Teilen → Zum Home-Bildschirm** installiert sein und von dort geöffnet werden (ab iOS 16.4). In Safari selbst geht es nicht.
- **Profil → Erinnerungen → Auf diesem Gerät einschalten** → Mitteilungen erlauben.
- **Test senden** tippen. Nach ein paar Sekunden sollte „Questbuch 🔔“ erscheinen.
- Darunter Morgengruß, Dailies und Trinken einstellen. Uhrzeiten für einzelne Quests gibt es im Quest-Dialog unter „🔔 Erinnerung“.

---

## Wenn etwas nicht klappt

- **Test kommt nicht an:** Edge Functions → `erinnerungen` → **Logs** ansehen. „nicht angemeldet“ heißt: in der App neu anmelden. Fehler bei `VAPID_KEYS`: Secret noch einmal komplett einfügen.
- **Test geht, Erinnerungen nicht:** **Integrations → Cron** (bzw. Database → Cron Jobs) → Job `erinnerungen` → laufen die Aufrufe alle 5 Minuten? In den Logs der Funktion sollte `"ok": true` stehen. Steht dort „nicht erlaubt“, passt `CRON_SECRET` im Zeitplan nicht zum Secret.
- **Erinnerung etwas später als eingestellt:** normal, es wird alle 5 Minuten nachgesehen.
- **Auf dem iPhone nach längerer Zeit nichts mehr:** In der App unter Profil einmal aus- und wieder einschalten.
- **Ganz abschalten:** im SQL Editor `select cron.unschedule('erinnerungen');` ausführen.
