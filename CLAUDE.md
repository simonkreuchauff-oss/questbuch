# Questbuch – Hinweise für Claude

Gamifizierte To-do-App (Web-App, ohne Build-Schritt) für eine Person, die ihren Alltag strukturieren möchte.
**Lies zuerst `UEBERGABE.md`.** Dort stehen Technik, Datenmodell, Spielregeln, Stand und offene Ideen.

## Leitlinien (haben Vorrang vor „mehr Gamification“)
- **Keine Strafen.** Nichts kostet Punkte, Leben oder Münzen, wenn etwas nicht klappt. Verlieren im Kampf kostet nichts, Hunger ist nur eine Anzeige.
- **Ruhetage** sind erwünscht und halten die Serie am Leben.
- Die Schwierigkeit richtet sich danach, wie schwer es sich anfühlt, nicht nach dem äußeren Anschein.
- Texte: warm, ermutigend, nie belehrend. Oberfläche auf **Deutsch**.
- Funktionen mit Gesundheitsbezug (Einnahme-Bonus, Mahlzeiten) bleiben **abschaltbar** und speichern so wenig wie möglich.

## Technische Regeln
- Reines HTML/CSS/JavaScript, **kein Build-Schritt**. Hosting über GitHub Pages, Daten über Supabase.
- Bei jeder Änderung an App-Dateien in `sw.js` die Zeile `const CACHE = 'questbuch-vN';` um eins erhöhen.
- Neue Dateien (JS, Bilder, Schriften) **auch** in die Liste `ASSETS` in `sw.js` eintragen, sonst fehlen sie offline.
- XP, Level, Münzen, Serien und Kampfmarken werden **immer aus den Datensätzen berechnet**, nie separat gespeichert.
- Gelöscht wird nur per Markierung (`deleted: true`), nie physisch. Jeder Datensatz hat `updatedAt`.
- Das Repository ist **öffentlich**. Keine persönlichen Daten, keine Zugangsdaten außer dem öffentlichen Publishable-Key in `config.js`. Niemals den `service_role`- oder Secret-Key von Supabase eintragen.

## Arbeitsweise
- Vor größeren neuen Funktionen **erst Rückfragen stellen**, dann bauen.
- Bei Änderungen nur die betroffenen Stellen zeigen oder ändern, nicht ganze Dateien neu ausgeben.
- Nach jeder größeren Änderung den Abschnitt **„Änderungsprotokoll“** in `UEBERGABE.md` ergänzen und, wenn sich etwas Grundlegendes ändert, den Rest dort aktualisieren.
