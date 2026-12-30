# Übergabe: Projekt „Questbuch“

*Kontext für Claude und alle, die am Code arbeiten. Bitte vollständig lesen, bevor du etwas änderst.*
*Stand: Version `questbuch-v37`.*

## 1. Worum es geht

Eine gamifizierte To-do-App. Eine Person legt Aufgaben als **Quests** an (selbst ausgedacht oder von anderen vorgegeben). Dazu kommen **Dailies** und **Weeklies**. Je nach gefühlter Schwierigkeit gibt es XP, Level, Erfolge, Münzen und Fundstücke. Mit erledigten Quests verdient man außerdem **Kampfmarken** für eine **Arena**, in der ein selbst gestalteter Charakter mit Begleiter automatisch gegen Monster kämpft. Mit Münzen kauft man **Ausrüstung und Tränke** im Laden.

Genutzt wird die App auf iPhone, iPad und Windows-PCs. Alles ist synchronisiert und auch offline nutzbar.

## 2. Leitlinien (wichtig, bitte beibehalten)

- **Keine Strafen.** Verpasste Quests, verlorene Kämpfe oder ausgelassene Mahlzeiten kosten nichts.
- **Ruhetage** sind ausdrücklich erwünscht (eigener Erfolg „Gut zu mir“).
- Die Schwierigkeit richtet sich danach, **wie schwer es sich anfühlt**, nicht nach dem äußeren Anschein.
- Kleine Quests („Fenster öffnen“) sollen sich lohnen.
- Texte sind warm und ermutigend, nie belehrend. Oberfläche auf Deutsch.
- Gesundheitsnahe Funktionen (Einnahme-Bonus, Mahlzeiten) sind **optional und abschaltbar** (Profil → Zusatzfunktionen). Es wird nur gespeichert, *dass* etwas gemacht wurde und wann, keine Namen oder Mengen.
- Die App läuft komplett eigenständig, ohne KI-Dienste zur Laufzeit.
- Die Leitlinien haben Vorrang vor „mehr Gamification“.

## 3. Technik

- **Reine Web-App ohne Build-Schritt** (HTML/CSS/JavaScript), installierbar (PWA) und offlinefähig.
- **Hosting:** GitHub Pages aus einem **öffentlichen** Repository (nur Code, keine Nutzerdaten, keine Geheimnisse).
- **Synchronisation und Login:** Supabase (Free-Plan, Region Frankfurt), E-Mail und Passwort, Registrierung abgeschaltet, Konten werden manuell angelegt. Die Supabase-Bibliothek liegt in fester Version im Repository (`lib/`), es wird kein fremder Server für Code angefragt. Das Passwort lässt sich im Profil ändern.
- **Schriften** liegen im Repository (`fonts/`, Fraunces 800 und Nunito 600/800, Lizenz SIL OFL). Es werden keine Fremdserver für Schriften angefragt.
- Login, Synchronisation und Installation sind auf echten Geräten getestet und funktionieren.

### Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst, Tab-Leiste (6 Tabs), Einbindung der Skripte |
| `styles.css` | Design „Taverne bei Nacht“ (Holz, Pergament, Gold, dicke Konturen), auf Handy optimiert, iPhone-Ränder berücksichtigt |
| `app.js` | gesamte App-Logik und Oberfläche (~95 KB), eine sofort ausgeführte Funktion |
| `arena.js` | reine Kampf- und Charakterlogik ohne Oberfläche (`window.QB_ARENA`) |
| `house.js` | Pflanzen, Möbel und das isometrische Zimmer: Logik und Zeichnen (`window.QB_HOUSE`) |
| `dungeon.js` | Dungeon: Etagen, Räume, Gegnerwerte, Truhen, Karte und Raumansicht (`window.QB_DUNGEON`), ohne Zugriff auf den Spielstand |
| `icons.js` | alle gezeichneten SVG-Icons (`window.qbIcon`, `qbAvatar`, `qbMon`) und die Monsterbilder-Anbindung |
| `monsters.js` | Ganzkörper-Zeichnungen für Goblin, Wolf, Troll, Pilz, Skelett, Golem, Echse und Ritter (über `qbAddRaw('mon', …)`) |
| `garden.js` | Garten: Hintergrund und Gartensachen (als `furn` mit `garden: 1`), trägt sich über `qbAddRaw` in die Zeichnungen ein |
| `petgear.js` | Ausrüstung für den Gefährten (Halsband, Umhang, Kopf): Werte in `QB_ARENA.GEAR` (`pet: 1`), Zeichnungen und `qbPetDress` |
| `charmaker.js` | Charakter-Erstellung: Ganzkörper-Figur aus Teilen (`QB_CHAR.PARTS`, `draw`, `head`, `svg` mit Ausschnitt full/bust/head/room), Farben, Jahreszeiten |
| `config.js` | `window.QUEST_CONFIG = { supabaseUrl, supabaseAnonKey, appName, passwordReset, vapidPublicKey }` (nur öffentliche Schlüssel) |
| `sw.js` | Offline-Speicher. **Bei Änderungen `CACHE` hochzählen und neue Dateien in `ASSETS` eintragen** |
| `manifest.webmanifest`, `icons/` | Installation als App |
| `photos.js` | Fotos zu Quests: Speicher auf dem Gerät (IndexedDB) und Verkleinern |
| `supabase/` | Fotos: `fotos.sql` (privater Speicher mit Zugriffsregeln). Erinnerungen: `push.sql` (Tabellen), `push-zeitplan.sql` (alle 5 Minuten), `functions/erinnerungen/index.ts` (Supabase-Funktion, sendet per `jsr:@negrel/webpush`) |
| `tools/push-schluessel.ps1` | erzeugt die Schlüssel für Push (der geheime Teil kommt nur in Supabase) |
| `PUSH-EINRICHTUNG.md` | Schritt-für-Schritt-Anleitung für die Erinnerungen |
| `fonts/` | selbst gehostete Schriften |
| `lib/` | Supabase-Bibliothek (`supabase-2.121.0.js`, Lizenz MIT) |
| `images/monsters/` | gemalte Monsterbilder als WebP (`goblin`, `wolf`, `troll`). Seit v37 ungenutzt (`MON_IMG` in `icons.js` ist leer), alle Gegner sind Zeichnungen, damit sie im Dungeon-Raum stehen können |

Datenbank: Tabelle `public.quest_state(user_id uuid primary key references auth.users, data jsonb, updated_at timestamptz)` mit Row Level Security. Eine Zeile pro Nutzer, drei Regeln (lesen, anlegen, ändern jeweils nur für `auth.uid() = user_id`), Rechte für `authenticated` per `grant`.

### Supabase-Bibliothek aktualisieren

Ein- bis zweimal im Jahr und bei Sicherheitslücken. In der Version 2.x bleiben.

1. Paket `@supabase/supabase-js` in der gewünschten Version von npm laden und die Prüfsumme (`dist.integrity`) vergleichen.
2. Daraus `dist/umd/supabase.js` unverändert als `lib/supabase-<Version>.js` ablegen, die alte Datei entfernen.
3. Den Dateinamen in `app.js` (`SUPABASE_LIB`) und in `sw.js` (`ASSETS`) anpassen, `CACHE` hochzählen.
4. Anmelden, Synchronisieren und Offline-Start testen.

Aktuell: 2.121.0, Paket-Prüfsumme `sha512-SvsOszZwEBWk3UFlt8uaRcrKjPVnL56rj3qTEVk7FpoB4neJfZac4cc9yKSpvSeYamtJUAL23nkedcfzjAZavQ==`, SHA-256 der Datei `4ec3b7e87b1e41c3b11e62ff3a5a066bb8f35cc18a9f06ea97e03ed58952b782`.

### Aufbau von `app.js` (grob)

1. **Spielregeln** oben (`DIFF`, `SOURCES`, `TYPES`, `TITLES`, `ITEMS` (36 Fundstücke), `ACHIEVEMENTS` (27), `PRAISE`). Hilfsfunktionen `ico`, `itemIcon`, `achIcon`, `srcIcon`, `diffIcon`, `avatarIcon` greifen auf `icons.js` zu und fallen auf Emojis zurück.
2. **Datums-Helfer:** `dateKey`, `weekKey`, `weekday`.
3. **Zustand und Zusammenführen:** `COLLECTIONS`, `merge`, `normalize`, `commit`.
4. **Abgeleitete Werte:** `totals()`, `levelInfo(xp)`, `streaks()`, `computeStats()`.
5. **Quest-Logik:** `completeQuest`, `undoQuest`, `toggleRestDay`, `checkAchievements`, `buyReward`.
6. **Tagesplan, Mahlzeiten, XP-Bonus:** `dayCards()`, `toggleMeal`, `medBoost`, `medMult`.
7. **Arena:** `viewArena`, `gearSection`, `startFight`, `fightModal`, `imageEditor` (Bild einpassen), Kampfmarken, Ausrüstung, Tränke.
8. **Ansichten:** `render()` → `viewToday / viewQuests / viewArena / viewRewards (Laden) / viewCollection / viewProfile`, Dialoge, Feier-Dialoge, Hinweise, Konfetti.
9. **Bedienung:** ein zentraler Klick-Handler über `data-action`, dazu `change`- und `submit`-Handler.
10. **Synchronisation:** `syncNow()`, `initSync()`.

Im Browser ist der Zustand zum Testen über `window.__questbuch` erreichbar.

## 4. Datenmodell

Alles liegt in `state` (lokal in `localStorage` und als JSON in Supabase). Pro Sammlung und ID gewinnt der neuere `updatedAt`. `settings` wird als Ganzes nach `updatedAt` zusammengeführt.

```
state = {
  settings: { name, avatar, updatedAt,
              medEnabled, mealsEnabled (Standard an), mealPayEnabled (Standard aus),
              dayStart (Stunde, zu der der neue Tag beginnt: 0|2|3|4|5, Standard 0),
              char: { cls: krieger|jaeger|schurke|magier, alloc: {sta,agi,int,str} },
              charImg (Data-URL, JPEG 192 px), pet (Gegenstands-ID), petAlloc: { [petId]: alloc },
              petImg: { [petId]: Data-URL, JPEG 160 px }, equip: { weapon, head, chest, trinket },
              potion (gewählter Trank), arenaSince (Zeitstempel),
              drinksEnabled (Standard an), bookFrom (Einträge davor zeigt das Questbuch nicht),
              charBio (eigener Text, höchstens 400 Zeichen), petBio: { [petId]: Text },
              petNames: { [petId]: eigener Name, höchstens 24 Zeichen },
              roomWall, roomFloor (gewählte Tapete und Boden, z. B. `wall-stars`),
              freshFrom (Zeitpunkt des Neuanfangs, 0 = keiner), freshBefore: { alloc, petAlloc },
              push: { tz, morningOn, morning, dailiesOn, dailies, drinkOn, drinkMins (Abstand in Minuten, ab 15; ältere Stände haben drinkEvery 2|3 Stunden), drinkFrom, drinkTo } },
  quests (optional steps: [{ id, text, doneFor }], optional remind: { time, hide, day (weekly, 1–7) | date (once) }), completions (optional mult), rewards, purchases, restDays, achievements, drops, levelRewards,
  meals:   { [YYYY-MM-DD-slot]: { date, slot: breakfast|lunch|dinner, ts, paid?, cost? } },
  meds:    { [id]: { ts } },
  lists:   { [id]: { date, kind: need|should|want, text, done, createdAt } },
  battles: { [id]: { ts, mon, win, coins, seed, potion?, loot? } },
  gear:    { [itemId]: { itemId, ts, cost, source: shop|drop } },
  potions: { [id]: { potionId, ts, cost, usedTs? } },
  drinks:  { [YYYY-MM-DD-pflanzenId]: { date, plant, log: [ml, …] } },
  plants:  { [id]: { kind, ts } },
  photos:  { [id]: { compId, questId, title, date, ts, up? (hochgeladen), gone? (auch online gelöscht) } }, // Bild selbst: photos.js und Supabase-Speicher
  furniture: { [id]: { itemId, ts, cost, source: shop|quest } },
  house:   { [id]: { kind: furn|plant|item|tro, ref, u, v, dir?, z?, on?, slot? } }
}
```

**Immer berechnet, nie gespeichert:** XP, Level, Münzen (Einnahmen minus Ausgaben aus Käufen, bezahlten Mahlzeiten, Ausrüstung, Tränken und Möbeln), Serien, Kampfmarken.

**Trennung der Konten auf einem Gerät:** Jedes Konto hat lokal einen eigenen Schlüssel (`questbuch.state.v1.<Konto-ID>`), Einträge ohne Konto liegen unter `questbuch.state.v1`. `questbuch.owner` merkt sich, wessen Zustand gerade angezeigt wird. Synchronisiert wird nur, wenn das zum angemeldeten Konto passt. Einträge ohne Konto werden erst nach Rückfrage übernommen. Beim Abmelden bleiben die Einträge auf dem Gerät gespeichert, werden aber nicht mehr angezeigt. Abgemeldet wird nur dieses Gerät (`scope: 'local'`).

**Passwort vergessen:** Mit `passwordReset: true` in `config.js` schickt die App einen Code per E-Mail (`resetPasswordForEmail`). Ein zweiter, nicht gespeicherter Client prüft ihn (`verifyOtp`) und setzt das Passwort, danach folgt die normale Anmeldung samt Zuordnung des Kontos. Voraussetzung ist ein eigener Mailversand in Supabase, siehe README. Bei `false` zeigt die App nur einen Hinweis, an wen man sich wendet.

## 5. Spielregeln (aktueller Stand)

**Schrittweise Einführung (seit v35, `UNLOCKS` in app.js):** Bereiche öffnen sich nach *aktiven Tagen* (Quest erledigt oder Ruhetag; der heutige Tag zählt schon mit). Tag 1 Heute + Quests, Tag 2 Laden (und Trinken/Mahlzeiten/Einnahme auf „Heute“), Tag 3 Sammlung, Tag 4 Zuhause, Tag 5 Charakter gestalten (auch Kleiderschrank im Laden), Tag 6 Arena, Tag 7 Gefährte (Kätzchen), Tag 10 Garten. Für frisch Geöffnetes gibt es bis zu 2 Tage lang eine Erklärkarte auf „Heute“ (`settings.introSeen`). Bestehende Konten haben durch ihre bisherigen Tage alles offen.

**Gefährte:** kommt an Tag 7. Bis Tag 14 Kätzchen (60 % Lebenspunkte und Schaden, kleiner im Zimmer), bis Tag 21 junge Katze (80 %), danach volle Stärke. Arena-Stufe 5 und der Boss (`PET_STAGE`) gehen nur mit Gefährten.

**Volle Tage:** alle an dem Tag fälligen Dailies erledigt. Belohnung wählbar im Profil (`settings.dayReward`: Edelsteine, Blumenvase oder beides): Edelstein im Gürtel der Figur bzw. Blume in der Vase im Zimmer (Datensatz-ID `home-vase`), Wochenleiste auf „Heute“. Volle Woche Mo–So: +25 Münzen, berechnet in `totals()`.

**Ausgleichsmarken:** eine zum Start plus eine je Erfolg. Damit lässt sich eine verpasste Daily der letzten 7 Tage nachtragen: Erledigung mit `token: true`, 0 XP, 0 Münzen. Zählt für Serie und volle Tage, nicht für Erfolge und Kampfmarken.

| | Winzig | Leicht | Mittel | Schwer | Episch |
|---|---|---|---|---|---|
| XP | 5 | 10 | 25 | 50 | 100 |
| Münzen | 1 | 2 | 5 | 10 | 20 |
| Fund-Chance | 6 % | 10 % | 20 % | 35 % | 60 % |

- **Level:** Seit v36 braucht Level n → n+1 genau 75·n XP (Level 6 bei 1125 XP, Level 10 bei 3375 XP). XP von vor dem 30.12.2026 (`CURVE_FROM`) zählen nach der alten Kurve (75, dann je 25 mehr), damit erreichte Level bleiben; danach geht es mit der neuen Kurve weiter. Jeder Aufstieg bringt einen garantierten Gegenstand (mindestens selten). Erfolge geben +10 Münzen.
- **Serie:** Tage mit mindestens einer erledigten Quest oder einem Ruhetag.
- **Freischalten im Laden** (`SHOP_LEVEL` in `app.js`): Ausrüstung, Möbel, Tapeten und Böden kommen nach und nach bis Level 10 dazu. Zu sehen ist nur die nächste Stufe („ab Level 5“). Tränke gibt es immer. Besitz bleibt immer nutzbar, Funde und Beute sind nicht ans Level gebunden.
- **Neuanfang** (Profil): setzt nur `freshFrom`. XP und Münzen zählen dann ab diesem Zeitpunkt, alle Datensätze bleiben. Geschenke beim Aufstieg gibt es danach wieder (`levelRewards` mit Zusatz). Lässt sich zurücknehmen.
- **Fotos zu Quests:** Bis zu drei pro Erledigung, hinzufügen an der erledigten Quest oder später im Questbuch, Galerie dort unter „Fotos“. Vor dem Speichern auf 1280 px verkleinert, Ortsangaben fallen dabei weg. Das Bild liegt auf dem Gerät (IndexedDB) und mit Konto im privaten Bucket `quest-fotos` unter `<Konto-ID>/<Foto-ID>.jpg` (`supabase/fotos.sql`). `photoSync` läuft nach jedem Abgleich, lädt Fehlendes hoch und entfernt Gelöschtes. Rückgängigmachen einer Quest löscht ihre Fotos (mit Hinweis). Keine Punkte für Fotos. Nicht in der Sicherungsdatei.
- **XP-Bonus:** Nach eingetragener Einnahme gilt 24 Stunden lang **×1,2 auf XP** (nicht auf Münzen). Der Faktor wird in der Erledigung gespeichert (`xp`, `mult`). Anzeige im Banner und an den Quests.
- **Kleine Schritte:** bis zu 8 je Quest, reine Merkhilfe ohne eigene XP. Ein Haken gilt für den Zeitraum in `doneFor` (Tag, Wochenbeginn oder `once`), bei Dailies und Weeklies ist er danach von selbst wieder offen. Die Quest lässt sich auch ohne alle Schritte abhaken.
- **Tageswechsel:** Standard Mitternacht, im Profil bis 5 Uhr verschiebbar. Alles Tagesbezogene nutzt `today()`, `weekKey()` und `weekday()`, nie direkt `new Date()`.
- **Tagesplan:** drei Checklisten (Need-to-do, Should-do, Wanna-do), höchstens 3 Einträge je Liste, jeder Tag beginnt leer, keine XP. Beim Öffnen ohne Einträge erscheint ein freundlicher Hinweis. Es gibt keine Push-Erinnerung.
- **Mahlzeiten:** drei Punkte pro Tag (Frühstück, Mittag, Abend). Jede Mahlzeit gibt Charakter und Begleiter **+10 % Lebenspunkte** im Kampf. Hunger ist **nur eine Anzeige** (satt unter 3 h, zufrieden unter 5 h, sonst hungrig, nachts 22–6 Uhr „ruht sich aus“) ohne Wirkung auf Werte. Optional: Mahlzeit mit 25 Münzen ausgleichen (Standard aus).
- **Trinken und Pflanzen:** Auf „Heute“ trägt man 200, 300 oder 500 ml ein, das gießt die aktuelle Pflanze (5 Sorten). Sie wächst nach 2, dann 4, 6, 8 und 10 weiteren Litern (`STEPS`), zusammen 30 l. Pro Tag zählen höchstens 3 l fürs Wachsen (`DAY_CAP`), damit niemand für die Pflanze zu viel trinkt. Pflanzen welken nie. Abschaltbar im Profil.
- **Zuhause** (Sammlung → Zuhause): Zimmer mit 7 × 7 Feldern und vier Wänden, in Vierteldrehungen drehbar. Zu sehen sind immer die zwei hinteren Wände, Möbel haben dafür Rückansichten (Feld `back` bei den Möbeln in `icons.js`). Ein Fenster und gegenüber eine Tür sind fest eingebaut und immer zu sehen (an den vorderen Wänden von außen, beim Einrichten durchscheinend), die Dielen drehen sich mit, so erkennt man die Blickrichtung. Gespeichert wird immer in den Koordinaten der ersten Ansicht. Möbel, Pflanzen, Fundstücke und Trophäen lassen sich im Modus „Einrichten“ frei ziehen, Kleines rastet auf Regal, Tisch, Sessel, Kamin und Truhe ein. Aufstellen kann man so viele Stücke, wie man besitzt. Das erste Regal (`start-shelf`) gehört allen.
- **Wegräumen und Aufhängen:** Das angetippte Stück bekommt seine Knöpfe direkt im Zimmer (und weiter in der Leiste darunter). Wer ein Stück aus dem Zimmer hinauszieht, räumt es weg. Windspiel, Laterne, Schmetterling, Sternenstaub und Wimpelkette lassen sich an die Decke hängen (`HANGS` in `house.js`). Gespeichert wird `hang: 1` am Eintrag in `house`, die Sache liegt dann wie Bodensachen auf `u`/`v`, wird aber um `HANG_Z` höher gezeichnet, mit Faden und (bei Kleinem) einem Schatten auf dem Boden. Hängendes rastet nicht auf Möbeln ein.
- **Gefährte im Zimmer:** Der aktuelle Gefährte ist immer da (`home-pet`), weitere gefundene Tiere lassen sich dazustellen. Antippen zeigt einen freundlichen Satz, ohne Punkte. Von 22 bis 6 Uhr schlafen die Tiere.
- **Tapeten und Böden** (`LOOKS` in `house.js`): 6 Tapeten und 5 Böden, je einer gehört allen, die anderen kosten 80–150 Münzen. Gekaufte liegen mit in `furniture` (`itemId` wie `wall-stars`), gewählt wird über `settings.roomWall` und `settings.roomFloor`.
- **Möbel:** 19 Stück, 50–260 Münzen, mehrfach kaufbar. Nach einer Quest findet man mit 40 % der normalen Fund-Chance (`FURN_SHARE`) eins, das noch fehlt.
- **Questbuch** (Profil): Übersicht nach Quest (mit Anzahl), nach Tag und nach Kampf. Ausgelassene Tage werden nicht gezeigt. „Ausblenden“ setzt nur `hidden: true`, „Buch leeren“ setzt `bookFrom`. XP, Münzen und Trophäen bleiben, beides lässt sich wieder einblenden. Die Datensätze selbst werden dabei nicht gelöscht.
- **Erinnerungen (Push):** Im Profil pro Gerät einschaltbar (Tabelle `push_subs`, Abmelden meldet das Gerät mit ab). Uhrzeiten in `settings.push` gelten für alle Geräte: Morgengruß (nur wenn der Tagesplan leer ist), offene Dailies (nur wenn welche offen sind), Trinken in frei wählbarem Abstand ab 15 Minuten im Zeitfenster (nicht kurz nach einem Eintrag: Abstand, höchstens eine Stunde; nur wenn Trinken an ist), dazu pro Quest `remind` (nur solange offen, Titel auf Wunsch verborgen). An Ruhetagen kommt nichts. Die Funktion `erinnerungen` rechnet Tag, Woche und Tageswechsel wie die App, eine Uhrzeit ist bis 30 Minuten danach „dran“, jede Erinnerung geht höchstens einmal raus (`push_sent`). „Test senden“ ruft dieselbe Funktion mit `{ test: true }` auf.
- **Erinnerungen heilen sich:** `questbuch.push` (nur auf dem Gerät) merkt sich, für welches Konto Erinnerungen gewünscht sind. `pushHeal` prüft beim Öffnen (höchstens alle 6 Stunden), ob Gerät und Server die Anmeldung noch kennen, und erneuert sie. Erlaubt das Gerät es nicht ohne Antippen, steht auf „Heute“ eine Karte mit Knopf.
- **Hinweis auf Kämpfe:** Nach der ersten Quest ohne bisherigen Kampf ein Fenster (`settings.fightHint`), danach höchstens einmal am Tag eine kleine Leiste (`fightBar`). Die Zahl am Arena-Reiter zeigt die Kampfmarken. Beim ersten Wählen der Klasse zählen die Quests von heute schon mit.
- **Funde bleiben stehen:** Fenster aus `nextEvent` schließen nur über ihren Knopf. Beute und Trophäen aus Kämpfen kommen nach dem Kampf als eigenes Fenster.
- **Kampfmarken:** Jede erledigte Quest gibt eine, jeder Kampf kostet eine (Zählung ab `arenaSince`). Ohne Marke ist „Kämpfen“ gesperrt. Es gibt keinen Timer.

### Arena (Logik in `arena.js`)

- **Werte:** Ausdauer, Beweglichkeit, Intelligenz, Stärke. Pro Level 3 Punkte für den Charakter, 2 für den Begleiter, jederzeit kostenlos neu verteilbar.
- **Klassen:** Krieger (Wuchtschlag, Wut), Jäger (Gezielter Schuss, Fokus), Schurke (Hinterhalt mit zwei Schlägen, Energie), Magier (Feuerball, Mana, spart durch Intelligenz Ressourcen). Eigene Anfangswerte, Tempo und Rüstung je Klasse.
- **Kampf:** Simulation mit festem Startwert (`seed`), alle Würfe als Ereignisse zum Abspielen. W20 gegen Rüstung. Kritisch ab Wurf 20 minus Beweglichkeit/4 (nicht unter 14). Lebenspunkte `25 + Ausdauer×5 + (Level−1)×4`.
- **Begleiter** (gefundene Tiere: Katze `fox`, Eule, Drache, Einhorn): eigene Werte, greift mit an, wird vom Monster in etwa einem Drittel der Fälle angegriffen. Das Einhorn heilt. Verloren ist ein Kampf erst, wenn der Charakter fällt, und auch das kostet nichts.
- **Gegner:** 16 eigene Erfindungen in fünf Stufen plus Höhlentroll (`STAGES` in arena.js liefern Mindestlevel und Beutetabelle). Seit v37 kämpft man nicht mehr auf einer gewählten Stufe, sondern im Dungeon.
- **Dungeon (seit v37, `dungeon.js`):** 6 Etagen (Wiese, Keller, Nebelpfad, Gewölbe, Glutberg, Trollhöhle), je 4 Räume und ein Etagenboss. Jeder Raum: 2–3 Gegner, danach ein Raumwächter mit Krone (Wiese/Keller +15 % Lebenspunkte, +5 % Schaden, später +30 % / +12 %, doppelte Münzen). Etagenboss (Glibberkönig, Rattenkönigin, Knochenfürst, Uraltes Dornenmaul, Schattenfürst; Wiese/Keller +40 % / +8 %, später +60 % / +15 %, vierfache Münzen; der Höhlentroll bleibt wie er ist). Die Trollhöhle leiht sich die Glutberg-Gegner mit +12 %. Aufbau jedes Raums fest aus Etage und Raumnummer (`hash`), also auf allen Geräten gleich. Mindestlevel und „nur mit Gefährten“ gelten je Etage. Alle beginnen in Raum 1 der Wiese.
- **Fortschritt:** nur aus `battles` berechnet: `dg = "Etage-Raum-Platz"` (Platz `0`–`2` Gegner, `g` Raumwächter, `b` Boss, `c` Truhe). Ein Raum ist geschafft, wenn jeder Platz einmal gewonnen wurde. Aktuell ist der erste nicht geschaffte Raum (`dgPos`). Geschaffte Räume kann man erneut spielen: nur Münzen und Trophäen, keine Beute.
- **Truhen:** 2 von 4 Räumen je Etage. Öffnen kostet keine Marke, geht erst, wenn der Raum geschafft ist, und gibt Münzen plus mit 70 % ein Ausrüstungsteil (`battles` mit `chest: true`, zählt nicht als Kampf). Ab Etage 2 ist in jeder zweiten Etage eine Truhe eine **Truhenmimik** (kämpft, kostet eine Marke, Beute sicher). Etagenboss: große Truhe mit sicherer Beute, bevorzugt noch fehlende Teile. Normale Gegner und Raumwächter geben keine Ausrüstung mehr.
- **Ansicht:** Karte der Etage von oben (Räume mit Gängen, Nebel für noch Unbekanntes, Haken für Geschafftes), darunter der gewählte Raum isometrisch (Zimmer aus `house.js` ohne Fenster, mit Fackeln und Banner, Look je Etage) und eine Liste der Gegner mit Knöpfen. Gewählter Raum in `dgSel` (nur auf dem Gerät).
- Simulation v37 (Kätzchen dabei, ohne Ausrüstung): Wiese auf Level 2 Gegner 99–100 %, Raumwächter 86–97 %, Boss auf Level 3 95–100 %; Keller auf Level 4 Raumwächter 86–97 %, Boss auf Level 5 92–99 %. Spätere Etagen auf Mindestlevel + 1 mit mittlerer Ausrüstung: Raumwächter 85–99 %, Bosse 55–80 %, Troll mit voller Katze auf Level 11 90–99 %.
- **Trophäen:** Jeder Gegner hat ein eigenes Andenken (`TROPHIES`), 40 % Chance pro Sieg. Gespeichert wird nur `trophy: true` am Kampf, gezählt wird aus den Kämpfen (Sammlung → Trophäen).
- **Ausrüstung:** 31 Teile in vier Plätzen mit Bonuswerten, 25–230 Münzen. **Tränke:** Heil-, Kraft-, Flink- und Glückstrank, vor dem Kampf wählbar, werden verbraucht.
- **Seit v36:** Jede Stufe hat ein Mindestlevel (`minLevel`: 1, 2, 4, 6, 8, Boss 10). Ausrüstungsboni zählen halb (aufgerundet, in arena.js beim Anlegen von `GEAR`). Beweglichkeit wirkt schwächer auf Tempo (0,03 je Punkt), Kritisch (agi/5) und Rüstung (agi/4); Jäger und Schurke haben kleinere, Krieger und Magier größere Schadensfaktoren. Glutberg und Troll +25 % Lebenspunkte, +15 % Schaden.
- Simulation v36 (Katze dabei, mittlere Ausrüstung): Glutberg auf Level 8 85–97 % Siege; Boss auf Level 10 etwa 50 % (Krieger, Magier) bis 80 % (Jäger, Schurke), mit bester Ausrüstung 70–95 %. Ohne Katze ist der Boss kaum zu schaffen. **Echte Spielerfahrung steht aus.**

## 6. Aussehen

- **Taverne bei Nacht:** Holzhintergrund, Pergament-Karten mit dicker dunkler Kontur und Sticker-Schatten, Banner als Überschriften, Wachssiegel als Haken, goldene Knöpfe, Holz-Tableiste, W20 im Kampf.
- **Icons** (`icons.js`): eigene Zeichnungen im Stil der Taverne auf einer Fläche von 64 × 64: dunkle Kontur (`#2b170b`), Licht von links oben, Schatten rechts, echte Materialien (Holz, Messing, Stahl, Leder). Erfolge sind goldene Medaillen mit Motiv. Die UI-Symbole bleiben einfache Linien (24 × 24), weil sie klein gezeigt werden. Icons liegen auf **dunklen Plätzen**, der farbige Schein zeigt die Seltenheit. `qbIcon(kind, id, size)` mit `item`, `ach`, `ui`, `gear`, `pot`; `qbAvatar` für die 12 Avatare; `qbMon` für Monster (Bild aus `images/monsters/`, sonst SVG).
- Das Charakterbild lädt die Nutzerin selbst hoch und passt es im Editor ein (Verschieben und Zoomen); es bleibt im Zustand, nicht im Repository.

## 7. Stand

- ✅ Quests, Level, Erfolge, Fundstücke, Ruhetage, Sicherung, Login und Sync (auf echten Geräten getestet)
- ✅ Tagesplan, Mahlzeiten-Punkte, XP-Bonus
- ✅ Arena: Klasse, Werte, Charakterbild, Begleiter mit Werten und eigenem Bild, Kampf mit Würfeln, Kampfmarken
- ✅ Laden mit Ausrüstung und Tränken, Beute, Monsterbilder
- ✅ Look „Taverne bei Nacht“, selbst gehostete Schriften
- ✅ Erinnerungen (Push): eingerichtet, Test-Mitteilung kommt auf dem iPhone an (Home-Bildschirm-App). Die zeitgesteuerten Erinnerungen selbst sind noch nicht über einen ganzen Tag beobachtet (Einrichtung siehe `PUSH-EINRICHTUNG.md`)
- ⚠️ Arena, Laden und Taverne-Look sind lokal im Browser getestet, **noch nicht ausführlich auf echten Geräten** (besonders das Ziehen im Bild-Editor mit dem Finger)

## 8. Offene Ideen (noch nicht entschieden)

- Eigene Bilder (per Bildgenerator) für Ausrüstung, Tränke, Avatare, Fundstücke; die App zeigt ein Bild, wenn es da ist, sonst die Zeichnung
- Ausrüstung für den Begleiter
- Weitere Bosse, Beute-Feinschliff, Balance nach echtem Spielen
- Weitere Zimmer oder ein Garten für die Pflanzen
- Gemeinsam kämpfen (Gruppen, Wochenboss); braucht geteilte Daten mit eigenen Zugriffsregeln in Supabase
- Wochenrückblick, Wochen-Quests „x-mal pro Woche“
- Stimmungs-Check-in: nur in Absprache mit der Nutzerin
- Wenn die Datenmenge stark wächst: alte Erledigungen zusammenfassen

## 9. So arbeiten wir

- Vor größeren Funktionen **erst Rückfragen stellen**, dann bauen.
- Nur betroffene Stellen zeigen oder ändern, nicht ganze Dateien neu ausgeben.
- Nach Änderungen: `CACHE` in `sw.js` hochzählen, neue Dateien in `ASSETS` eintragen.
- Änderungen kommen per git auf GitHub (Arbeitskopie lokal, ausführliche Commit-Texte auf Deutsch). Das Repository ist öffentlich, also **keine persönlichen Angaben** in Dateien oder Commit-Texten.
- Neue Texte: warm, kurz, auf Deutsch.

## 10. Änderungsprotokoll

*(Neueste zuerst. Jede Arbeitssitzung hier einen kurzen Eintrag ergänzen.)*

- **v37:** Dungeon statt Arena-Stufen: 6 Etagen mit je 4 Räumen und Etagenboss, Raumwächter mit Krone, Truhen (manchmal eine Truhenmimik), große Truhe nach dem Boss, Karte von oben mit Gängen und isometrische Raumansicht. Alle Gegner als Ganzkörper-Zeichnungen (`monsters.js`, auch Goblin, Wolf und Troll statt der gemalten Büsten). Beute kommt nur noch aus Truhen.
- **v36:** Langsameres Leveln (Level n → n+1: 75·n XP), bisher erreichte Level bleiben. Arena: Mindestlevel je Stufe (Boss ab Level 10), Ausrüstung zählt halb, Klassen angeglichen (Jäger und Schurke waren viel stärker), Glutberg und Boss stärker.
- **v35:** Schrittweise Einführung nach aktiven Tagen mit Erklärkarten. Gefährte (Kätzchen) erst ab Tag 7, wächst bis Tag 21, Arena-Stufe 5 und Boss nur mit Gefährten. Belohnung für volle Daily-Tage: Edelsteingürtel und/oder Blumenvase (wählbar), Wochenbonus 25 Münzen. Ausgleichsmarken zum Nachtragen verpasster Dailies.
- **v34:** Erinnerungen melden sich selbst wieder an, Hinweis auf Kämpfe nach Quests mit Zahl am Arena-Reiter, Funde und Beute bleiben als Fenster stehen, bis man sie wegtippt.
- **v33:** Fotos zu erledigten Quests mit Galerie im Questbuch (**einmalig `supabase/fotos.sql` ausführen**, vorher bleiben Fotos auf dem Gerät). Trinkerinnerung in Stunden und Minuten ab 15 Minuten (**Supabase-Funktion `erinnerungen` neu bereitstellen**).
- **v32:** Kampf-Fenster zeigt den eigenen Charakter (Brustbild), wenn er als Avatar gewählt ist und kein Bild hochgeladen wurde (vorher nur das Klassen-Symbol).
- **v31:** Sammlung: „Zuhause“ steht jetzt rechts hinter Erfolge, Inventar und Trophäen (öffnet weiter als Erstes).
- **v30:** Charakter gestalten (`charmaker.js`): eigene Ganzkörper-Figur mit Hautton, 7 Ausdrücken, Bart, Brille, 8 Frisuren in 13 Haarfarben, Oberteil, Unterteil, Jacke, Kopf, Hals, Schuhen (Kleidung in 14 Farben) und einem Gegenstand in der Hand. Aussehen in `settings.look`, aktiv mit `settings.avatar = 'look'` (Brustbild in Kopfzeile, Profil, Arena). Seite über Profil → „Charakter gestalten“ (Würfeln, alles sofort gespeichert). Freischalten: Grundset frei; Laden-Teile („Kleiderschrank“, mit Level) liegen in `gear` als `w-slot-teil` und kommen auch als Fund nach Quests (`WEAR_SHARE`, `c.wearId`, Rückgängig entfernt sie); Arena-Teile (Kettenhemd, Helm, Schwert …) mit der passenden Ausrüstung im Besitz; Jahreszeit-Teile mit 10/25/50 erledigten Quests in der Jahreszeit (über alle Jahre gezählt, bleiben für immer). Die Figur steht im Zimmer oder Garten (`home-me`, `kind: 'me'`, verschiebbar, nicht auf Möbeln) und liegt nachts im Bett, wenn eins da ist (nur der Kopf auf dem Kissen, `sleeper()` in `house.js`).
- **v29:** Ausrüstung für den Gefährten (`petgear.js`): neun Teile in drei Plätzen (Halsband, Umhang, Kopfschmuck), Bonuswerte über `derivePet(…, bonus)`, angelegt je Tier in `settings.petEquip[tier][slot]`. Im Laden unter „Für den Gefährten“, als Beute auf allen Arena-Stufen. Sichtbar am Bild im Zimmer, Garten, Profil und in der Arena (`qbPetDress` → `back` hinter, `front` vor dem Tier; Ankerpunkte je Tierart in `ANCHOR`).
- **v28:** Garten als zweites Feld neben dem Zimmer (`garden.js`): Wiese mit Zaun, Hecke und Bäumen; neun Gartensachen (Trittsteine, Pilzkreis, Blumenbeet, Vogeltränke, Gartenlaterne, Gartenbank, Seerosenteich, Apfelbaum, Brunnen) als `furn` mit `garden: 1`, im Laden unter „Garten“ und als Fund nach Quests. Einträge im Garten haben `house.area = 'garden'`. Pflanzen, Fundstücke, Trophäen und der Gefährte lassen sich mit „In den Garten“ / „Ins Zimmer“ umziehen. Im Garten gibt es kein Aufhängen und keine Wandsachen. Flache Stücke (Teppich, Teich, Trittsteine) über `flat` in den Zeichendaten. `qbAddRaw` in `icons.js` nimmt Zeichnungen aus anderen Dateien auf.
- **v27:** Wochenrückblick: sonntags ab 18 Uhr (bis zum Tageswechsel) Karte auf „Heute“, Ansicht mit Quests, XP, stärkstem Tag, Wochenzielen, Funden, Erfolgen, Trinken und Ruhetagen (``weekReview()``, alles berechnet). Gesehen: ``settings.reviewSeen``. Push sonntags 18 Uhr über ``settings.push.reviewOn`` (Standard an). **Supabase-Funktion neu bereitstellen.**
- **v26:** Automatische Schwierigkeit (Profil → Zusatzfunktionen, ``settings.autoDiff``, standardmäßig aus). Nach dem Erledigen fragt eine überspringbare Leiste „Wie war's?“ (``feel`` -1/0/1 an der Erledigung). ``diffHint`` schlägt eine Stufe höher/tiefer vor, wenn die letzten 2–3 Antworten eindeutig sind, eine Daily in 14 Tagen an weniger als 40 % ihrer Tage erledigt wurde (Ruhetage zählen nicht) oder eine einmalige Quest über 14 Tage offen ist. Nur Vorschlag als Karte auf „Heute“; „Nein“ speichert ``quests.diffAsk`` und ruht 14 Tage. Alte Erledigungen behalten ihre XP.
- **v25:** Hinweis „Neue Version da“ mit Knopf (``controllerchange`` im Service Worker, beim Zurückkehren in die App ``reg.update()``). Quest-Erinnerungen tragen die Quest-ID: Antippen öffnet „Erledigt?“, auf Android/PC gibt es den Knopf „✓ Erledigt“ direkt in der Mitteilung. Wöchentliche Quests „x-mal pro Woche“ (``perWeek`` 2–7): höchstens einmal am Tag, beim Erreichen des Ziels ``goal: true`` und doppelte XP/Münzen in dieser Erledigung, weitere zählen normal. **Supabase-Funktion neu bereitstellen**, damit Erinnerungen das kennen.
- **v24:** Anrede im Profil (Weiblich, Männlich, Neutral; `settings.gender` = f/m/n, Standard f). Danach richten sich Titel, Erfolgsnamen, Standardname, Arena-Klassen und die Avatare (männliche Fassungen werden in `icons.js` aus den weiblichen abgeleitet, `MALE`). Helfer `G(f, m, n)` in `app.js`.
- **v23:** Updates kommen sofort an: Der Offline-Speicher lädt am Browser-Zwischenspeicher vorbei (`cache: 'reload'` beim Installieren, `cache: 'no-cache'` beim Laden). Vorher konnte das iPhone bis zu 10 Minuten (GitHub Pages, `max-age=600`) eine alte Fassung behalten. Die Versionsnummer steht jetzt unten im Profil (gelesen aus dem Namen des Offline-Speichers).
- **v22:** Erinnerungen per Push: Morgengruß, offene Dailies, Trinken und eigene Uhrzeit pro Quest (Titel verbergbar). Supabase-Funktion `erinnerungen`, Tabellen `push_subs` und `push_sent`, Einrichtung in `PUSH-EINRICHTUNG.md`. **Noch nicht auf echten Geräten getestet.**
- **v21:** Knöpfe direkt am ausgewählten Stück im Zimmer, Wegräumen durch Hinausziehen; Windspiel, Laterne, Schmetterling, Sternenstaub und Wimpelkette lassen sich an die Decke hängen.
- **v20:** Laden schaltet nach Level frei; Neuanfang bei Level 1 im Profil, umkehrbar.
- **v19:** Tapeten (6) und Böden (5), neun neue Möbel, der Gefährte wohnt im Zimmer, reagiert aufs Antippen und schläft nachts.
- **v18:** „Passwort vergessen“ mit Code per E-Mail (Schalter in `config.js`, noch aus); eigene Namen für Gefährten; Abmelden gilt nur noch für dieses Gerät.
- **v17:** Zimmer mit festem Fenster, Tür (beide in jeder Ansicht zu sehen) und mitdrehenden Dielen; Charakter und Gefährte im Profil, beide mit eigener Beschreibung (auch in der Arena zu sehen).
- **v16:** Trinken gießt Pflanzen (5 Sorten, 5 Schritte), isometrisches, drehbares Zuhause zum Einrichten mit 10 Möbeln, Questbuch statt Verlauf im Profil.
- **v15:** Arena mit Stufen: 3 zufällige Gegner je Stufe 1–5 und Troll als Boss (stärker als bisher). 12 neue Ausrüstungsteile, 10 neue Fundstücke, 16 Trophäen mit eigenem Reiter in der Sammlung.
- **v14:** Alle Fundstücke, Ausrüstung, Tränke, Erfolge und Avatare neu gezeichnet (88 Icons).
- **v13:** Einträge verschiedener Konten auf einem Gerät werden getrennt gespeichert, Übernahme von Einträgen ohne Konto nur nach Rückfrage.
- **v12:** Kleine Schritte in Quests; einstellbarer Tageswechsel.
- **v11:** Supabase-Bibliothek fest eingebunden (`lib/`) statt von jsdelivr; „Passwort ändern“ im Profil; README mit Anleitung für neue Leute.
- **v10:** Schriften und Monsterbilder in die richtigen Ordner verschoben (`fonts/`, `images/monsters/`). Sie wurden vorher nicht gefunden, dadurch ließ sich auch der Offline-Speicher von v9 nicht installieren.
- **v9:** Laden mit Ausrüstung (19 Teile) und Tränken statt Real-Life-Belohnungen (diese bleiben optional im Laden); Kampfmarken statt Pause; Beute nach Siegen; Monsterbilder als WebP.
- **v8:** Neuer Look „Taverne bei Nacht“, selbst gehostete Schriften, W20 im Kampf.
- **v7:** Bild-Editor (einpassen), Begleiter mit Werten, eigenem Bild und Kampfeinsatz.
- **v6:** Arena mit Klassen, Werten, Charakterbild, Kampf, Mahlzeiten-Lebenspunkten.
- **v5:** Tagesplan, Mahlzeiten-Punkte, XP-Bonus nach Einnahme.
- **v4:** SVG-Icons für Avatare, Schwierigkeiten, Sync-Zeichen.
- **v3 und früher:** Aurora-Look, SVG-Icons für Items und Erfolge, Katzengefährte statt Fuchs.
