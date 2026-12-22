// =====================================================================
//  Questbuch – Konfiguration
//  Trage hier die beiden Werte aus deinem Supabase-Projekt ein
//  (Supabase → Project Settings → API). Bleiben die Platzhalter stehen,
//  läuft die App nur lokal auf dem jeweiligen Gerät, ohne Synchronisation.
// =====================================================================
window.QUEST_CONFIG = {
  supabaseUrl: 'https://qxhzuemduolfjvecxhed.supabase.co',
  supabaseAnonKey: 'sb_publishable_yHq_ZntUGoLUovWikXOZjA_yK5AxRyQ',
  appName: 'Questbuch',
  // „Passwort vergessen“ per E-Mail-Code. Erst auf true stellen, wenn in Supabase
  // ein eigener Mailversand eingerichtet ist (Anleitung im README).
  passwordReset: false,
  // Erinnerungen (Push): öffentlicher Schlüssel aus tools/push-schluessel.ps1.
  // Leer lassen, solange die Einrichtung (PUSH-EINRICHTUNG.md) noch nicht gemacht ist.
  vapidPublicKey: 'BDanpM7B884EpE593NJg-1bg1NwTMRiuM6R7ctwVbmE0S1BcaoH70tK8Cry2xbXbK1fujyME3ioGzB06QRra3iQ'
};
