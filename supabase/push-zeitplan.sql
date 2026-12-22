-- =====================================================================
--  Questbuch – Erinnerungen (Push), Teil 2: alle 5 Minuten nachsehen
--  Erst ausführen, wenn die Funktion „erinnerungen“ angelegt ist.
--  Vorher DEIN-CRON-GEHEIMNIS durch den Wert von CRON_SECRET ersetzen
--  (derselbe Wert wie bei den Secrets der Funktion).
--  Die Adresse ist die Project URL aus config.js mit /functions/v1/erinnerungen.
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Das Geheimnis liegt verschlüsselt im Vault, nicht im Zeitplan selbst
select vault.create_secret('DEIN-CRON-GEHEIMNIS', 'erinnerungen_secret');

-- Falls es den Zeitplan schon gibt, vorher entfernen
select cron.unschedule('erinnerungen') where exists (select 1 from cron.job where jobname = 'erinnerungen');

select cron.schedule('erinnerungen', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://qxhzuemduolfjvecxhed.supabase.co/functions/v1/erinnerungen',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'erinnerungen_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
$$);

-- Ausschalten (falls nötig):  select cron.unschedule('erinnerungen');
