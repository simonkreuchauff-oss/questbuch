// =====================================================================
//  Questbuch – Supabase-Funktion „erinnerungen“
//  Wird alle 5 Minuten vom Zeitplan aufgerufen (supabase/push-zeitplan.sql),
//  schaut für jede Person nach, was gerade dran ist, und schickt eine Mitteilung.
//  Aus der App heraus (angemeldet) schickt { test: true } eine Probe-Mitteilung.
//
//  Secrets (Dashboard → Edge Functions → Secrets), niemals ins Repository:
//    VAPID_KEYS     JSON mit privateKey und publicKey (aus tools/push-schluessel.ps1)
//    VAPID_SUBJECT  Kontaktadresse, z. B. die Adresse der App (https://…github.io/questbuch/)
//    CRON_SECRET    zufälliger Text, derselbe wie im Zeitplan
//  SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY stellt Supabase selbst bereit.
//
//  Regeln (siehe UEBERGABE.md): nur an Offenes erinnern, an Ruhetagen gar nicht,
//  jede Erinnerung höchstens einmal (Tabelle push_sent), Texte warm und ohne Druck.
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false }
});

let server: webpush.ApplicationServer | null = null;
async function appServer() {
  if (!server) {
    const vapidKeys = await webpush.importVapidKeys(JSON.parse(Deno.env.get('VAPID_KEYS')!));
    server = await webpush.ApplicationServer.new({ contactInformation: Deno.env.get('VAPID_SUBJECT')!, vapidKeys });
  }
  return server;
}

type Sub = { endpoint: string; user_id: string; p256dh: string; auth: string };
type Msg = { title: string; body: string; tag: string; tab: string; quest?: string };

// An alle Geräte einer Person schicken. Abgelaufene Geräte werden entfernt.
async function send(subs: Sub[], msg: Msg): Promise<number> {
  const as = await appServer();
  let ok = 0;
  for (const s of subs) {
    try {
      await as.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
        .pushTextMessage(JSON.stringify(msg), { ttl: 1800, urgency: webpush.Urgency.Normal });
      ok++;
    } catch (e) {
      const status = e instanceof webpush.PushMessageError ? e.response.status : 0;
      if (status === 404 || status === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint);
      else console.error('Senden fehlgeschlagen', status, String(e));
    }
  }
  return ok;
}

// Höchstens einmal pro Schlüssel: erst eintragen, nur wenn das klappt, wird gesendet.
async function once(userId: string, key: string) {
  const { error } = await db.from('push_sent').insert({ user_id: userId, key });
  return !error;
}

// ---------- Zeit, Tag und Woche wie in der App (app.js: dayNow, weekday, weekKey) ----------
const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const mins = (t: string) => { const [h, m] = String(t || '').split(':').map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : -1; };
function clock(tz: string, dayStart: number) {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  } catch { return clock('Europe/Berlin', dayStart); }
  const p = (t: string) => Number(parts.find(x => x.type === t)!.value);
  const h = p('hour'), now = h * 60 + p('minute');
  const day = new Date(Date.UTC(p('year'), p('month') - 1, p('day')));
  if (h < dayStart) day.setUTCDate(day.getUTCDate() - 1); // vor dem Tageswechsel zählt es noch zum Vortag
  const wd = ((day.getUTCDay() + 6) % 7) + 1; // 1 = Mo … 7 = So
  const mon = new Date(day); mon.setUTCDate(mon.getUTCDate() - (wd - 1));
  return { now, dayKey: keyOf(day), wd, weekKey: keyOf(mon) };
}
// Eine Uhrzeit ist dran, wenn sie höchstens 30 Minuten zurückliegt (der Zeitplan läuft alle 5 Minuten)
const due = (now: number, t: string) => { const m = mins(t); return m >= 0 && now >= m && now < m + 30; };

// deno-lint-ignore no-explicit-any
const alive = (coll: any): any[] => Object.values(coll || {}).filter((x: any) => x && !x.deleted);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// deno-lint-ignore no-explicit-any
function reminders(s: any): { key: string; msg: Msg }[] {
  const set = s.settings || {}, cfg = set.push || {};
  const ds = [0, 2, 3, 4, 5].includes(set.dayStart) ? set.dayStart : 0;
  const c = clock(cfg.tz || 'Europe/Berlin', ds);
  const rest = s.restDays && s.restDays[c.dayKey] && !s.restDays[c.dayKey].deleted;
  if (rest) return []; // Ruhetag: ganz still

  const comps = alive(s.completions);
  // „x-mal pro Woche“ (perWeek > 1): höchstens einmal am Tag, bis das Wochenziel erreicht ist
  const multi = (q: { type: string; perWeek?: number }) => q.type === 'weekly' && (q.perWeek || 1) > 1;
  const weekCount = (q: { id: string }) => comps.filter(x => x.questId === q.id && x.week === c.weekKey).length;
  const isDone = (q: { id: string; type: string; perWeek?: number }) => (multi(q) && weekCount(q) >= (q.perWeek || 1)) ||
    comps.some(x => x.questId === q.id &&
      (q.type === 'daily' || multi(q) ? x.date === c.dayKey : q.type === 'weekly' ? x.week === c.weekKey : true));
  const dueToday = (q: { type: string; weekdays?: number[] }) =>
    q.type !== 'daily' || (q.weekdays && q.weekdays.length ? q.weekdays : [1, 2, 3, 4, 5, 6, 7]).includes(c.wd);
  const quests = alive(s.quests);
  const out: { key: string; msg: Msg }[] = [];

  // Morgengruß, nur wenn der Tagesplan noch leer ist
  if (cfg.morningOn && due(c.now, cfg.morning) && !alive(s.lists).some(x => x.date === c.dayKey)) {
    out.push({ key: `morning:${c.dayKey}`, msg: { title: pick(['Guten Morgen ☀️', 'Hallo, schön, dass du wach bist 🌱']), body: pick(['Magst du deinen Tag kurz planen? Drei kleine Dinge reichen völlig.', 'Ein neuer Tag. Was wäre heute ein guter erster Schritt?']), tag: 'morning', tab: 'today' } });
  }
  // Offene Dailies
  if (cfg.dailiesOn && due(c.now, cfg.dailies)) {
    const open = quests.filter(q => q.type === 'daily' && dueToday(q) && !isDone(q)).length;
    if (open) out.push({ key: `dailies:${c.dayKey}`, msg: { title: 'Deine Dailies 🌙', body: open === 1 ? 'Eine Daily wartet noch auf dich. Ganz ohne Druck.' : `${open} Dailies warten noch auf dich. Schon eine kleine zählt.`, tag: 'dailies', tab: 'today' } });
  }
  // Trinken: im gewählten Abstand (ab 15 Minuten) im Zeitfenster, aber nicht kurz nach einem Eintrag
  if (cfg.drinkOn && set.drinksEnabled !== false) {
    const from = mins(cfg.drinkFrom || '09:00'), to = mins(cfg.drinkTo || '20:00'), every = Math.max(15, Number(cfg.drinkMins) || (cfg.drinkEvery === 3 ? 180 : 120));
    if (from >= 0 && c.now >= from && c.now < to) {
      const slot = Math.floor((c.now - from) / every);
      const last = Math.max(0, ...alive(s.drinks).filter(x => x.date === c.dayKey).map(x => x.updatedAt || 0));
      if (c.now < from + slot * every + Math.min(30, every) && Date.now() - last > Math.min(60, every) * 60000) {
        out.push({ key: `drink:${c.dayKey}:${every}:${slot}`, msg: { title: 'Kleine Trinkpause 💧', body: pick(['Magst du einen Schluck Wasser trinken? Deine Pflanze freut sich mit.', 'Zeit für ein Glas Wasser. Du und deine Pflanze habt es euch verdient.', 'Ein paar Schlucke tun gut. Trag sie gern ein, dann wächst deine Pflanze.']), tag: 'drink', tab: 'today' } });
      }
    }
  }
  // Wochenrückblick sonntags um 18 Uhr (Standard: an, abschaltbar)
  if (cfg.reviewOn !== false && c.wd === 7 && due(c.now, '18:00')) {
    const n = comps.filter(x => x.week === c.weekKey).length;
    out.push({ key: `review:${c.weekKey}`, msg: {
      title: 'Dein Wochenrückblick 📖',
      body: n ? `${n} ${n === 1 ? 'Quest' : 'Quests'} in dieser Woche. Magst du kurz zurückschauen?` : 'Eine ruhige Woche. Auch das ist okay. Magst du kurz reinschauen?',
      tag: 'review', tab: 'today' } });
  }
  // Einzelne Quests mit eigener Uhrzeit, nur solange sie offen sind
  for (const q of quests) {
    const r = q.remind;
    if (!r || !r.time || isDone(q) || !due(c.now, r.time)) continue;
    const today = q.type === 'daily' ? dueToday(q) : multi(q) ? true : q.type === 'weekly' ? (r.day || 1) === c.wd : r.date === c.dayKey;
    if (!today) continue;
    const step = !r.hide && Array.isArray(q.steps) && q.steps[0] && q.steps[0].text;
    out.push({ key: `q:${q.id}:${c.dayKey}`, msg: {
      title: r.hide ? 'Eine Quest wartet auf dich ✨' : `Zeit für: ${q.title}`,
      body: r.hide ? 'Tippe hier, um sie dir anzusehen.' : step ? `Erster kleiner Schritt: ${step}` : pick(['Du schaffst das, Schritt für Schritt.', 'Fang einfach klein an. Das zählt schon.']),
      tag: 'q-' + q.id, tab: 'today', quest: q.id } }); // quest: App fragt beim Antippen „Erledigt?“
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'nur POST' }, 405);

  // Probe-Mitteilung aus der App: nur an die eigenen Geräte der angemeldeten Person
  const body = await req.json().catch(() => ({}));
  if (body && body.test) {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await db.auth.getUser(jwt);
    if (!u || !u.user) return json({ error: 'nicht angemeldet' }, 401);
    const { data: subs } = await db.from('push_subs').select('*').eq('user_id', u.user.id);
    const sent = await send(subs || [], { title: 'Questbuch 🔔', body: 'So sehen deine Erinnerungen aus. Schön, dass du da bist!', tag: 'test', tab: 'profile' });
    return json({ sent });
  }

  // Aufruf vom Zeitplan
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'nicht erlaubt' }, 401);

  const { data: subs, error } = await db.from('push_subs').select('*');
  if (error) return json({ error: error.message }, 500);
  const byUser = new Map<string, Sub[]>();
  for (const s of subs || []) byUser.set(s.user_id, [...(byUser.get(s.user_id) || []), s]);

  let sent = 0;
  for (const [userId, list] of byUser) {
    const { data: row } = await db.from('quest_state').select('data').eq('user_id', userId).maybeSingle();
    if (!row || !row.data) continue;
    for (const r of reminders(row.data)) {
      if (await once(userId, r.key)) sent += await send(list, r.msg);
    }
  }
  // Alte Einträge im Gesendet-Protokoll aufräumen
  await db.from('push_sent').delete().lt('sent_at', new Date(Date.now() - 3 * 86400000).toISOString());
  return json({ ok: true, users: byUser.size, sent });
});
