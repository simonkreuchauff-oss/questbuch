# Questbuch

Eine To-do-App, die sich wie ein kleines Abenteuer anfühlt: Aufgaben sind Quests, dafür gibt es Erfahrungspunkte, Münzen und Fundstücke. Nichts wird bestraft, und Ruhetage sind ausdrücklich erlaubt.

**App öffnen:** https://simonkreuchauff-oss.github.io/questbuch/

Die App läuft im Browser auf iPhone, iPad, Android und PC, auch offline. Du brauchst nur ein Konto, wenn deine Quests auf mehreren Geräten gleich sein sollen.

## Für neue Leute: So geht's los

1. **App öffnen:** den Link oben antippen.
2. **Auf den Home-Bildschirm legen:**
   - iPhone und iPad (Safari): Teilen → „Zum Home-Bildschirm“
   - Android (Chrome): Menü ⋮ → „Zum Startbildschirm hinzufügen“ oder „App installieren“
   - PC (Edge oder Chrome): Installieren-Symbol rechts in der Adressleiste
3. **Anmelden:** die App vom Home-Bildschirm starten, unten auf „Profil“ gehen und dich mit E-Mail und Startpasswort anmelden. Beides bekommst du von der Person, die dich eingeladen hat.
4. **Eigenes Passwort setzen:** Profil → Synchronisation → „Passwort ändern“.
5. **Erste Quest anlegen:** auf „Heute“ das **+** antippen. Gern etwas ganz Kleines.

**Gut zu wissen**

- Teilt ihr euch ein Gerät? Dann meldet euch ab, bevor jemand anderes die App benutzt. Jedes Konto hat seine eigenen Einträge, sie werden nicht vermischt. Sie bleiben aber auf dem Gerät gespeichert, auch nach dem Abmelden.
- Deine Einträge liegen auf deinem Gerät und, wenn du angemeldet bist, in der Datenbank (Supabase). Wer die Datenbank verwaltet, kann sie dort technisch einsehen.
- **Passwort vergessen?** Unter dem Anmeldeformular gibt es dafür einen Knopf. Deine Einträge gehen dabei nicht verloren.
- „Abmelden“ gilt nur für das Gerät, auf dem du es antippst.
- Unter Profil → „Sicherung speichern“ kannst du deine Daten jederzeit als Datei sichern (ohne Fotos).
- Fotos zu Quests kann kein anderes Konto sehen. Wer das Supabase-Projekt verwaltet, hat technisch Zugriff darauf, so wie auf alle anderen Einträge auch.

## Für Verwaltende: Neue Person einladen

Eine Registrierung in der App gibt es absichtlich nicht. Konten werden von Hand in Supabase angelegt.

1. Im [Supabase-Dashboard](https://supabase.com/dashboard) das Projekt öffnen.
2. **Vor der ersten Einladung prüfen:** Bei der Tabelle `quest_state` muss Row Level Security (RLS) eingeschaltet sein. Nur so sieht jede Person ausschließlich ihre eigenen Daten.
3. **Authentication → Users → Add user → Create new user** wählen.
4. E-Mail und ein zufälliges Startpasswort eintragen und „Auto Confirm User“ einschalten.
5. Den App-Link und das Startpasswort auf getrennten Wegen schicken und darum bitten, das Passwort gleich zu ändern.

**Hinweise**

- „Send invitation“ funktioniert mit dieser App nicht, weil es keine Seite zum Festlegen des ersten Passworts gibt. Für vergessene Passwörter siehe unten.
- Ein Konto nicht löschen, nur weil das Passwort vergessen wurde: Dabei können die gespeicherten Daten verloren gehen.
- Kostenlose Supabase-Projekte können nach längerer Zeit ohne Zugriffe pausiert werden. Im Dashboard lassen sie sich wieder starten.
- Dieses Repository ist öffentlich. Hier gehören keine Namen, E-Mail-Adressen oder Passwörter hinein.

## Für Verwaltende: „Passwort vergessen“ einschalten

Ohne eigenen Mailversand schickt Supabase E-Mails nur an Mitglieder des Supabase-Teams und höchstens 2 pro Stunde. Deshalb ist die Funktion zunächst aus, und die App verweist auf die einladende Person.

1. Bei einem Mailanbieter mit SMTP ein Konto anlegen und dort die Absenderadresse bestätigen. Man bekommt Server, Port, Benutzername und Passwort.
2. In Supabase unter **Authentication → Emails → SMTP Settings** „Custom SMTP“ einschalten und die Werte eintragen. **Das SMTP-Passwort gehört nur dorthin, niemals in dieses Repository.**
3. Unter **Authentication → Emails → Templates → Reset password** Betreff und Text ersetzen. Wichtig ist `{{ .Token }}`, das ist der Code:

   ```html
   <h2>Neues Passwort für dein Questbuch</h2>
   <p>Dein Code: <strong>{{ .Token }}</strong></p>
   <p>Gib ihn in der App ein. Du hast nichts angefordert? Dann ignoriere diese E-Mail einfach.</p>
   ```

4. In `config.js` `passwordReset: true` setzen, in `sw.js` die Versionsnummer um 1 erhöhen und beides hochladen.
5. Mit dem eigenen Konto ausprobieren: abmelden, „Passwort vergessen?“, Code eingeben.

## Für alle, die am Code arbeiten

Reines HTML, CSS und JavaScript ohne Build-Schritt. Technik, Datenmodell und Spielregeln stehen in [UEBERGABE.md](UEBERGABE.md).
