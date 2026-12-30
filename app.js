/* =====================================================================
   Questbuch – Alltag als Abenteuer
   Eine Web-App ohne Build-Schritt. Daten liegen lokal im Browser und
   werden (wenn in config.js eingetragen) über Supabase zwischen allen
   Geräten synchronisiert.
   ===================================================================== */
(() => {
  'use strict';

  // -------------------------------------------------------------------
  //  Konfiguration
  // -------------------------------------------------------------------
  const CFG = window.QUEST_CONFIG || {};
  const SYNC_ENABLED = !!(CFG.supabaseUrl && CFG.supabaseAnonKey &&
    !CFG.supabaseUrl.includes('DEIN-PROJEKT') && !CFG.supabaseAnonKey.includes('DEIN-'));
  const APP_NAME = CFG.appName || 'Questbuch';
  const STORE_KEY = 'questbuch.state.v1';

  // -------------------------------------------------------------------
  //  Spielregeln (hier lässt sich alles bequem anpassen)
  // -------------------------------------------------------------------
  const DIFF = {
    tiny:   { label: 'Winzig', icon: '🌱', xp: 5,   coins: 1 },
    easy:   { label: 'Leicht', icon: '🍃', xp: 10,  coins: 2 },
    medium: { label: 'Mittel', icon: '🔥', xp: 25,  coins: 5 },
    hard:   { label: 'Schwer', icon: '⚔️', xp: 50,  coins: 10 },
    epic:   { label: 'Episch', icon: '🐉', xp: 100, coins: 20 }
  };
  const DIFF_ORDER = ['tiny', 'easy', 'medium', 'hard', 'epic'];

  const SOURCES = {
    self:    { label: 'Selbst',   icon: '✨' },
    clinic:  { label: 'Klinik',   icon: '🏥' },
    therapy: { label: 'Therapie', icon: '💬' }
  };
  const TYPES = { once: 'Einmalig', daily: 'Täglich', weekly: 'Wöchentlich' };
  const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  // Anrede (Profil): f = weiblich (Standard), m = männlich, n = neutral.
  // G('Heldin', 'Held', 'Heldenseele') gibt die passende Form zurück.
  const GENDERS = { f: 'Weiblich', m: 'Männlich', n: 'Neutral' };
  const gender = () => GENDERS[state.settings.gender] ? state.settings.gender : 'f';
  const G = (f, m, n) => ({ f, m, n })[gender()];

  const AV_F = ['🧙‍♀️', '🧝‍♀️', '🧚‍♀️', '🦸‍♀️', '👸'];
  const AV_M = ['🧙‍♂️', '🧝‍♂️', '🧚‍♂️', '🦸‍♂️', '🤴']; // in icons.js aus den weiblichen abgeleitet
  const AV_ANIMALS = ['🐱', '🦊', '🐼', '🦉', '🐢', '🌻', '🌙'];
  const avatarList = () => [...G(AV_F, AV_M, [...AV_F, ...AV_M]), ...AV_ANIMALS];
  const myAvatar = () => state.settings.avatar || G('🧙‍♀️', '🧙‍♂️', '🧙‍♀️');
  const defaultName = () => G('Abenteurerin', 'Abenteurer', 'Abenteuerseele');

  // Titel ab bestimmtem Level, je Anrede
  const TITLES = [
    [1, 'Neuling', 'Neuling', 'Neuling'], [3, 'Wanderin', 'Wanderer', 'Wanderseele'],
    [5, 'Abenteurerin', 'Abenteurer', 'Abenteuerseele'], [8, 'Heldin', 'Held', 'Heldenseele'],
    [12, 'Meisterin', 'Meister', 'Meisterseele'], [16, 'Legende', 'Legende', 'Legende'],
    [20, 'Mythos', 'Mythos', 'Mythos'], [30, 'Sternenwandlerin', 'Sternenwandler', 'Sternenseele']
  ];
  // Klassennamen der Arena (arena.js nennt sie männlich)
  const CLS_NAMES = {
    krieger: ['Kriegerin', 'Krieger', 'Kriegerseele'], jaeger: ['Jägerin', 'Jäger', 'Jägerseele'],
    schurke: ['Schurkin', 'Schurke', 'Schattenseele'], magier: ['Magierin', 'Magier', 'Zauberseele']
  };
  const clsName = (id) => CLS_NAMES[id] ? G(...CLS_NAMES[id]) : ((AR && AR.CLASSES[id]) || {}).name || '';

  // Wahrscheinlichkeit, beim Erledigen einen Gegenstand zu finden
  const DROP_CHANCE = { tiny: 0.06, easy: 0.10, medium: 0.20, hard: 0.35, epic: 0.60 };
  // Gewichtung der Seltenheit je Schwierigkeit
  const RARITY_WEIGHTS = {
    tiny:   { common: 75, rare: 20, epic: 4,  legendary: 1 },
    easy:   { common: 70, rare: 23, epic: 6,  legendary: 1 },
    medium: { common: 60, rare: 28, epic: 10, legendary: 2 },
    hard:   { common: 45, rare: 33, epic: 17, legendary: 5 },
    epic:   { common: 25, rare: 38, epic: 25, legendary: 12 },
    level:  { common: 0,  rare: 60, epic: 30, legendary: 10 }
  };
  const FURN_SHARE = 0.4; // Chance auf ein Möbelstück im Verhältnis zur Fund-Chance
  const RARITY = {
    common:    { label: 'Gewöhnlich' },
    rare:      { label: 'Selten' },
    epic:      { label: 'Episch' },
    legendary: { label: 'Legendär' }
  };

  const ITEMS = [
    { id: 'tea',       e: '🍵', n: 'Warmer Tee',          r: 'common', d: 'Wärmt von innen. Eine Pause ist auch ein Schritt.' },
    { id: 'candle',    e: '🕯️', n: 'Kerze der Ruhe',      r: 'common', d: 'Ein kleines Licht für dunklere Tage.' },
    { id: 'feather',   e: '🪶', n: 'Leichte Feder',       r: 'common', d: 'Erinnert daran, dass nicht alles schwer sein muss.' },
    { id: 'mushroom',  e: '🍄', n: 'Glückspilz',          r: 'common', d: 'Manchmal wächst Gutes ganz still.' },
    { id: 'acorn',     e: '🌰', n: 'Eichel der Geduld',   r: 'common', d: 'Aus Kleinem wird mit Zeit etwas Großes.' },
    { id: 'shell',     e: '🐚', n: 'Muschel',             r: 'common', d: 'Wer genau hinhört, hört das Meer.' },
    { id: 'clover',    e: '🍀', n: 'Kleeblatt',           r: 'common', d: 'Vier Blätter, ein bisschen Glück.' },
    { id: 'scroll',    e: '📜', n: 'Alte Schriftrolle',   r: 'common', d: 'Darauf steht: „Du machst das gut.“' },
    { id: 'cookie',    e: '🍪', n: 'Abenteuerkeks',       r: 'common', d: 'Proviant für unterwegs.' },
    { id: 'button',    e: '🔴', n: 'Verlorener Knopf',    r: 'common', d: 'Irgendwo fehlt er. Hier ist er willkommen.' },
    { id: 'pinecone',  e: '🌲', n: 'Kiefernzapfen',       r: 'common', d: 'Riecht nach Wald und tiefem Durchatmen.' },
    { id: 'marble',    e: '🔵', n: 'Bunte Murmel',        r: 'common', d: 'Eine kleine Welt zum Festhalten.' },
    { id: 'sock',      e: '🧦', n: 'Einzelne Socke',      r: 'common', d: 'Die andere macht gerade Pause. Darf sie auch.' },
    { id: 'crystal',   e: '💎', n: 'Klarer Kristall',     r: 'rare',   d: 'Bringt Klarheit in trübe Gedanken.' },
    { id: 'compass',   e: '🧭', n: 'Kompass',             r: 'rare',   d: 'Zeigt nicht nach Norden, sondern zu dir.' },
    { id: 'orb',       e: '🔮', n: 'Kristallkugel',       r: 'rare',   d: 'Die Zukunft? Ein Tag nach dem anderen.' },
    { id: 'moonstone', e: '🌙', n: 'Mondstein',           r: 'rare',   d: 'Leuchtet besonders an ruhigen Abenden.' },
    { id: 'key',       e: '🗝️', n: 'Silberschlüssel',     r: 'rare',   d: 'Öffnet Türen, die gestern noch zu waren.' },
    { id: 'plant',     e: '🪴', n: 'Kleine Pflanze',      r: 'rare',   d: 'Wächst mit jeder erledigten Quest.' },
    { id: 'chime',     e: '🎐', n: 'Windspiel',           r: 'rare',   d: 'Klingt nach Sommer und offenen Fenstern.' },
    { id: 'shield',    e: '🛡️', n: 'Holzschild',          r: 'rare',   d: 'Schützt vor zu strengen Gedanken.' },
    { id: 'bottle',    e: '🍾', n: 'Flaschenpost',        r: 'rare',   d: 'Eine Nachricht für dich: „Schön, dass du da bist.“' },
    { id: 'hourglass', e: '⏳', n: 'Sanduhr',             r: 'rare',   d: 'Du hast mehr Zeit, als es sich anfühlt.' },
    { id: 'snowglobe', e: '🔮', n: 'Schneekugel',         r: 'rare',   d: 'Schütteln, zuschauen, zur Ruhe kommen.' },
    { id: 'owl',       e: '🦉', n: 'Eulenfreundin',       r: 'epic',   d: 'Eine weise Begleiterin auf deiner Reise.' },
    { id: 'rainbow',   e: '🌈', n: 'Regenbogen\u00ADsplitter',  r: 'epic',   d: 'Nach jedem Regen kommt etwas Buntes.' },
    { id: 'book',      e: '📖', n: 'Buch der Weisheit',   r: 'epic',   d: 'Jede Seite: ein Tag, den du gemeistert hast.' },
    { id: 'lantern',   e: '🏮', n: 'Laterne',             r: 'epic',   d: 'Leuchtet den Weg, auch wenn er neblig ist.' },
    { id: 'fox',       e: '🐱', n: 'Katzengefährte',       r: 'epic',   d: 'Schlau, treu und immer an deiner Seite.' },
    { id: 'butterfly', e: '🦋', n: 'Schmetterling',       r: 'epic',   d: 'Veränderung darf langsam gehen.' },
    { id: 'telescope', e: '🔭', n: 'Fernrohr',            r: 'epic',   d: 'Manchmal hilft ein Blick in die Ferne.' },
    { id: 'dragon',    e: '🐉', n: 'Kleiner Drache',      r: 'legendary', d: 'Mutig wie du. Wächst mit dir.' },
    { id: 'phoenix',   e: '🔥', n: 'Phönixfeder',         r: 'legendary', d: 'Steht für Neuanfänge – immer wieder.' },
    { id: 'stardust',  e: '⭐', n: 'Sternenstaub',        r: 'legendary', d: 'Ein Stück Himmel für die Hosentasche.' },
    { id: 'aurora',    e: '🌌', n: 'Polarlicht im Glas',  r: 'legendary', d: 'Selbst die längste Nacht hat Farben.' },
    { id: 'unicorn',   e: '🦄', n: 'Einhorn',             r: 'legendary', d: 'Selten, besonders – und echt.' }
  ];
  const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));

  // SVG-Icons aus icons.js. Fehlt die Datei, werden weiter die Emojis gezeigt.
  const ico = (kind, id, size) => (window.qbIcon && window.qbIcon(kind, id, size)) || '';
  const itemIcon = (i, size) => ico('item', i.id, size) || i.e;
  const achIcon = (a, size) => ico('ach', a.id, size) || a.e;
  const diffIcon = (k) => ico('ui', 'd-' + k, 16) || (DIFF[k] || DIFF.easy).icon;
  // 'look' ist der selbst gestaltete Charakter (charmaker.js), als Brustbild
  const avatarIcon = (e, size) => e === 'look' && window.QB_CHAR ? window.QB_CHAR.svg(lookOf(), size, 'bust') : (window.qbAvatar && window.qbAvatar(e, size)) || esc(e);
  const srcIcon = (k) => ico('ui', k, 16) || (SOURCES[k] || SOURCES.self).icon;

  const ACH_BONUS = 10; // Münzen pro Erfolg
  const ACHIEVEMENTS = [
    { id: 'q1',     e: '👣', n: 'Erste Schritte',      d: 'Die erste Quest erledigt.',                  c: s => s.total >= 1 },
    { id: 'q10',    e: '🥾', n: 'Auf dem Weg',          d: '10 Quests erledigt.',                        c: s => s.total >= 10 },
    { id: 'q50',    e: '🗺️', get n() { return G('Durchhalterin', 'Durchhalter', 'Durchhaltekraft'); }, d: '50 Quests erledigt.',                        c: s => s.total >= 50 },
    { id: 'q100',   e: '💯', n: 'Hundert Mal stark',    d: '100 Quests erledigt.',                       c: s => s.total >= 100 },
    { id: 'q250',   e: '🏔️', n: 'Unaufhaltsam',         d: '250 Quests erledigt.',                       c: s => s.total >= 250 },
    { id: 'l3',     e: '🌿', get n() { return G('Wanderin', 'Wanderer', 'Wanderseele'); }, d: 'Level 3 erreicht.',                          c: s => s.level >= 3 },
    { id: 'l5',     e: '🎒', get n() { return G('Abenteurerin', 'Abenteurer', 'Abenteuerseele'); }, d: 'Level 5 erreicht.',                          c: s => s.level >= 5 },
    { id: 'l10',    e: '🏅', get n() { return G('Heldin', 'Held', 'Heldenseele'); }, d: 'Level 10 erreicht.',                         c: s => s.level >= 10 },
    { id: 'l20',    e: '👑', n: 'Mythos',               d: 'Level 20 erreicht.',                         c: s => s.level >= 20 },
    { id: 's3',     e: '✨', n: 'Funke',                d: '3 Tage in Folge dabei (Ruhetage zählen).',   c: s => s.best >= 3 },
    { id: 's7',     e: '🔥', n: 'Flamme',               d: '7 Tage in Folge dabei.',                     c: s => s.best >= 7 },
    { id: 's30',    e: '🌋', n: 'Leuchtfeuer',          d: '30 Tage in Folge dabei.',                    c: s => s.best >= 30 },
    { id: 'rest',   e: '🌙', n: 'Gut zu mir',           d: 'Den ersten Ruhetag genommen. Auch das zählt.', c: s => s.rest >= 1 },
    { id: 'clinic', e: '🏥', n: 'Mitgenommen',          d: 'Die erste Klinik-Quest erledigt.',           c: s => (s.src.clinic || 0) >= 1 },
    { id: 'ther1',  e: '💬', n: 'Drangeblieben',        d: 'Die erste Therapie-Quest erledigt.',         c: s => (s.src.therapy || 0) >= 1 },
    { id: 'ther10', e: '🌱', n: 'Wurzeln schlagen',     d: '10 Therapie-Quests erledigt.',               c: s => (s.src.therapy || 0) >= 10 },
    { id: 'self10', e: '💜', n: 'Eigene Wege',          d: '10 selbst ausgedachte Quests erledigt.',     c: s => (s.src.self || 0) >= 10 },
    { id: 'week1',  e: '📅', n: 'Wochenwerk',           d: 'Die erste Wochen-Quest erledigt.',           c: s => (s.type.weekly || 0) >= 1 },
    { id: 'daily30',e: '🔁', n: 'Routine',              d: '30 tägliche Quests erledigt.',               c: s => (s.type.daily || 0) >= 30 },
    { id: 'hard',   e: '⚔️', n: 'Mutig',                d: 'Eine schwere oder epische Quest erledigt.',  c: s => (s.diff.hard || 0) + (s.diff.epic || 0) >= 1 },
    { id: 'epic',   e: '🐉', get n() { return G('Drachen\u00ADbezwingerin', 'Drachen\u00ADbezwinger', 'Drachenmut'); }, d: 'Eine epische Quest erledigt.',               c: s => (s.diff.epic || 0) >= 1 },
    { id: 'early',  e: '🌅', get n() { return G('Frühaufsteherin', 'Frühaufsteher', 'Morgenstund'); }, d: 'Eine Quest vor 9 Uhr erledigt.',             c: s => s.early },
    { id: 'busy',   e: '⚡', n: 'Volle Kraft',          d: '5 Quests an einem Tag erledigt.',            c: s => s.maxDay >= 5 },
    { id: 'items5', e: '🎒', get n() { return G('Sammlerin', 'Sammler', 'Sammelglück'); }, d: '5 verschiedene Gegenstände gefunden.',       c: s => s.uniqueItems >= 5 },
    { id: 'items15',e: '🏰', n: 'Schatzkammer',         d: '15 verschiedene Gegenstände gefunden.',      c: s => s.uniqueItems >= 15 },
    { id: 'legend', e: '🌟', n: 'Legendärer Fund',      d: 'Einen legendären Gegenstand gefunden.',      c: s => s.legendary >= 1 },
    { id: 'reward', e: '🎁', n: 'Verdient!',            d: 'Die erste Belohnung eingelöst.',             c: s => s.purchases >= 1 }
  ];

  const PRAISE = [
    'Stark gemacht!', 'Ein Schritt nach dem anderen.', 'Das zählt!', 'Gut gemacht!',
    'Du kommst voran.', 'Wunderbar!', 'Schön, dass du drangeblieben bist.', 'Geschafft! 💜',
    'Jede Quest macht dich stärker.', 'Klasse!'
  ];

  // -------------------------------------------------------------------
  //  Hilfsfunktionen
  // -------------------------------------------------------------------
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const now = () => Date.now();
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  // Der Tag kann später als um Mitternacht enden (Profil → Zusatzfunktionen)
  const DAY_STARTS = [0, 2, 3, 4, 5];
  const dayStart = () => DAY_STARTS.includes(state.settings.dayStart) ? state.settings.dayStart : 0;
  const dayNow = () => {
    const d = new Date();
    if (d.getHours() < dayStart()) d.setDate(d.getDate() - 1);
    return d;
  };
  const weekday = (d = dayNow()) => ((d.getDay() + 6) % 7) + 1; // 1 = Mo … 7 = So
  const weekKey = (d = dayNow()) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - (weekday(x) - 1));
    return dateKey(x);
  };
  const today = () => dateKey(dayNow());
  const dayDiff = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
  const fmtDate = (k) => parseKey(k).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
  const fmtTs = (ts) => new Date(ts).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  // -------------------------------------------------------------------
  //  Zustand
  //  Jede Sammlung ist ein Objekt {id: Datensatz}. Datensätze tragen
  //  updatedAt und werden beim Löschen nur markiert (deleted), damit
  //  die Synchronisation zwischen Geräten sauber zusammenführen kann.
  // -------------------------------------------------------------------
  const COLLECTIONS = ['quests', 'completions', 'rewards', 'purchases', 'restDays', 'achievements', 'drops', 'levelRewards', 'meals', 'meds', 'lists', 'battles', 'gear', 'potions', 'drinks', 'plants', 'furniture', 'house', 'photos'];

  function emptyState() {
    const s = { settings: { name: '', avatar: '🧙‍♀️', updatedAt: 0 } };
    COLLECTIONS.forEach(c => { s[c] = {}; });
    return s;
  }
  function normalize(s) {
    const e = emptyState();
    if (!s || typeof s !== 'object') return e;
    if (s.settings && typeof s.settings === 'object') e.settings = { ...e.settings, ...s.settings };
    COLLECTIONS.forEach(c => { if (s[c] && typeof s[c] === 'object') e[c] = s[c]; });
    return e;
  }
  function merge(a, b) {
    a = normalize(a); b = normalize(b);
    const out = emptyState();
    out.settings = (b.settings.updatedAt || 0) > (a.settings.updatedAt || 0) ? b.settings : a.settings;
    COLLECTIONS.forEach(c => {
      const m = { ...a[c] };
      for (const [id, rec] of Object.entries(b[c])) {
        const cur = m[id];
        if (!cur || (rec.updatedAt || 0) > (cur.updatedAt || 0)) m[id] = rec;
      }
      out[c] = m;
    });
    return out;
  }

  // Jedes Konto hat auf dem Gerät einen eigenen Speicherplatz, damit sich die
  // Einträge verschiedener Personen nie vermischen. owner = Konto-ID, zu der
  // der angezeigte Zustand gehört ('' = ohne Konto eingetragen).
  const OWNER_KEY = 'questbuch.owner';
  const LOGIN_KEY = 'questbuch.login'; // gesetzt, solange eine frische Anmeldung noch nicht zugeordnet ist
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => {
    try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); return true; }
    catch (e) { console.warn('Speichern fehlgeschlagen', e); return false; }
  };
  const storeKey = (id) => id ? `${STORE_KEY}.${id}` : STORE_KEY;
  let owner = lsGet(OWNER_KEY) || '';
  let state = loadLocal();
  function loadLocal(id = owner) {
    try { return normalize(JSON.parse(lsGet(storeKey(id)))); }
    catch { return emptyState(); }
  }
  function saveLocal() { return lsSet(storeKey(owner), JSON.stringify(state)); }
  const hasEntries = (s) => !!s.settings.updatedAt || COLLECTIONS.some(c => Object.keys(s[c]).length);
  const alive = (coll) => Object.values(state[coll]).filter(x => !x.deleted);
  function put(coll, obj) { obj.updatedAt = now(); state[coll][obj.id] = obj; return obj; }
  function remove(coll, id) {
    const o = state[coll][id];
    if (o) { o.deleted = true; o.updatedAt = now(); }
  }
  function commit() { saveLocal(); render(); scheduleSync(); }

  // -------------------------------------------------------------------
  //  Tagesplan, Mahlzeiten, Medikamenten-Bonus
  //  Nichts davon bestraft: Unerledigtes wird nicht gezählt oder angemahnt.
  // -------------------------------------------------------------------
  const LIST_KINDS = { need: 'Need-to-do', should: 'Should-do', want: 'Wanna-do' };
  const LIST_HINTS = { need: 'Muss heute sein', should: 'Wäre gut', want: 'Hätte ich gern' };
  const LIST_MAX = 3; // pro Liste und Tag
  const MEAL_SLOTS = [
    { id: 'breakfast', label: 'Frühstück' },
    { id: 'lunch', label: 'Mittag' },
    { id: 'dinner', label: 'Abend' }
  ];
  const MEAL_PRAISE = ['Lass es dir schmecken.', 'Gut für dich gesorgt.', 'Dein Körper sagt danke.'];
  const MED_FACTOR = 1.2; // XP-Bonus nach der Einnahme
  const MED_HOURS = 24;
  let planOpen = false;

  const fmtMult = (m) => String(m).replace('.', ',');
  const fmtClock = (ts) => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const medsOn = () => !!state.settings.medEnabled;
  const mealsOn = () => state.settings.mealsEnabled !== false;

  // Faktor, der für eine Erledigung zum Zeitpunkt ts gilt
  function medMult(ts) {
    if (!medsOn()) return 1;
    return alive('meds').some(m => m.ts <= ts && ts < m.ts + MED_HOURS * 3600000) ? MED_FACTOR : 1;
  }
  // aktueller Bonus (oder null)
  function medBoost() {
    if (!medsOn()) return null;
    const t = now();
    const act = alive('meds').filter(m => m.ts <= t && t < m.ts + MED_HOURS * 3600000).sort((a, b) => b.ts - a.ts)[0];
    if (!act) return null;
    const until = act.ts + MED_HOURS * 3600000;
    return { factor: MED_FACTOR, since: act.ts, until, id: act.id, hours: Math.max(1, Math.ceil((until - t) / 3600000)) };
  }
  function xpBadge(xp) {
    const b = medBoost();
    return b ? `<span class="xp boosted">+${Math.round(xp * b.factor)} XP <em>×${fmtMult(b.factor)}</em></span>` : `<span class="xp">+${xp} XP</span>`;
  }

  function toggleMeal(slot) {
    const id = today() + '-' + slot;
    const m = state.meals[id];
    if (m && !m.deleted) { remove('meals', id); commit(); return; }
    put('meals', { id, date: today(), slot, ts: now() });
    commit();
    toast('Mahlzeit gehabt ✓', pick(MEAL_PRAISE));
  }

  const listItems = (kind) => alive('lists')
    .filter(x => x.date === today() && x.kind === kind)
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  function addListItem(kind, text) {
    text = String(text || '').trim();
    if (!text || !LIST_KINDS[kind] || listItems(kind).length >= LIST_MAX) return;
    put('lists', { id: uid(), date: today(), kind, text: text.slice(0, 80), done: false, createdAt: now() });
    commit();
  }

  function mealCard() {
    if (!mealsOn()) return '';
    const done = MEAL_SLOTS.map(s => { const m = state.meals[today() + '-' + s.id]; return !!(m && !m.deleted); });
    const pay = !!state.settings.mealPayEnabled;
    const hg = hunger();
    return `<div class="card daycard"><div class="dc-head">Mahlzeiten <small>${done.filter(Boolean).length}/3</small></div>
      <div class="meals">${MEAL_SLOTS.map((s, i) => `<div class="mealcol"><button class="meal ${done[i] ? 'on' : ''}" data-action="meal" data-slot="${s.id}" aria-pressed="${done[i]}"><span class="dot">${done[i] ? '✓' : ''}</span>${s.label}</button>${pay && !done[i] ? `<button class="linkbtn tiny" data-action="meal-pay" data-slot="${s.id}">mit ${MEAL_PAY_COST} ${ico('ui', 'coin', 12) || '🪙'}</button>` : ''}</div>`).join('')}</div>
      <div class="hint">Jede Mahlzeit gibt dir und deinem Begleiter +${Math.round(MEAL_HP_PCT * 100)} % Lebenspunkte im Kampf.${hg ? ' Gerade: ' + hg.label + '.' : ''}</div></div>`;
  }
  function medCard() {
    if (!medsOn()) return '';
    const b = medBoost();
    const pill = ico('ui', 'pill', 16);
    if (b) {
      return `<div class="card daycard"><div class="row"><div class="grow small"><b>${pill} Genommen um ${fmtClock(b.since)}</b><br><span class="muted">XP-Bonus ×${fmtMult(b.factor)} · noch ${b.hours} h</span></div>
        <button class="linkbtn small" data-action="med-undo" data-id="${b.id}">Rückgängig</button></div></div>`;
    }
    return `<div class="card daycard"><div class="row"><div class="grow small"><b>${pill} Medis</b><br><span class="muted">Nach dem Eintragen gibt es 24 h lang ×${fmtMult(MED_FACTOR)} XP.</span></div>
      <button class="btn small" data-action="med-open">Genommen</button></div></div>`;
  }
  function listCard() {
    const kinds = Object.keys(LIST_KINDS);
    const total = kinds.reduce((n, k) => n + listItems(k).length, 0);
    if (!total && !planOpen) {
      return `<div class="card banner small">Magst du deinen Tag kurz planen? <button class="linkbtn" data-action="plan-open">Tagesliste anlegen</button></div>`;
    }
    const doneN = kinds.reduce((n, k) => n + listItems(k).filter(x => x.done).length, 0);
    return `<h2 class="section">Mein Tag <small>${doneN}/${total}</small></h2>` + kinds.map(k => {
      const items = listItems(k);
      return `<div class="card listblock k-${k}"><div class="lb-head"><b>${LIST_KINDS[k]}</b><span class="muted small">${LIST_HINTS[k]} · ${items.length}/${LIST_MAX}</span></div>
        ${items.map(x => `<div class="li ${x.done ? 'done' : ''}"><button class="check sm" data-action="list-toggle" data-id="${x.id}" aria-label="${x.done ? 'Wieder offen' : 'Erledigt'}">✓</button><span class="grow">${esc(x.text)}</span><button class="linkbtn x" data-action="list-del" data-id="${x.id}" aria-label="Entfernen">×</button></div>`).join('')}
        ${items.length < LIST_MAX ? `<form class="list-add" data-kind="${k}"><input type="text" name="t" maxlength="80" placeholder="Hinzufügen …" autocomplete="off"><button class="btn small" type="submit" aria-label="Hinzufügen">+</button></form>` : ''}</div>`;
    }).join('');
  }
  const dayCards = () => (isOpen('shop') ? mealCard() + drinkCard() + medCard() : '') + listCard();

  // -------------------------------------------------------------------
  //  Schrittweise Einführung: Bereiche gehen nach aktiven Tagen auf (ein Tag zählt mit
  //  einer erledigten Quest oder einem Ruhetag). Der heutige Tag zählt schon mit, bevor
  //  etwas passiert ist. Bisherige Tage zählen mit, bestehende Konten haben also alles offen.
  //  Zu jedem neuen Bereich gibt es einmal eine Erklärkarte (settings.introSeen).
  // -------------------------------------------------------------------
  const UNLOCKS = [
    { id: 'shop', day: 2, icon: '🎁', n: 'Der Laden ist offen', d: 'Hier tauschst du Münzen gegen eigene Belohnungen und vieles mehr. Neu auf „Heute“: Trinken mit deiner Pflanze und Mahlzeiten. Abschalten kannst du beides im Profil.', go: 'rewards' },
    { id: 'collection', day: 3, icon: '🏆', n: 'Deine Sammlung', d: 'Erfolge, Funde und Trophäen auf einen Blick. Für jeden Erfolg gibt es auch eine Ausgleichsmarke.', go: 'collection' },
    { id: 'home', day: 4, icon: '🏡', n: 'Dein Zuhause', d: 'In der Sammlung wartet ein eigenes Zimmer. Richte es mit Funden und Möbeln ein.', go: 'home' },
    { id: 'char', day: 5, icon: '✂️', n: 'Charakter gestalten', d: 'Gesicht, Frisur, Kleidung und mehr. Deine Figur zieht dann auch in dein Zimmer.', go: 'char' },
    { id: 'arena', day: 6, icon: '⚔️', n: 'Die Arena', d: 'Jede erledigte Quest gibt eine Kampfmarke. Wähle eine Klasse und tritt gegen Gegner an. Verlieren kostet nichts.', go: 'arena' },
    { id: 'pet', day: 7, icon: '🐱', n: 'Ein Kätzchen zieht ein!', d: 'In den nächsten zwei Wochen wächst es heran und wird stärker. Mit ihm schaffst du auch die schweren Arena-Stufen.', go: 'home' },
    { id: 'garden', day: 10, icon: '🌿', n: 'Der Garten', d: 'Neben deinem Zimmer gibt es jetzt einen Garten mit eigenen Gartensachen.', go: 'garden' }
  ];
  const dayNum = () => { const d = activeDays(); return d.size + (d.has(today()) ? 0 : 1); };
  const isOpen = (id) => { const u = UNLOCKS.find(x => x.id === id); return !u || dayNum() >= u.day; };
  const tabOpen = (t) => ({ rewards: 'shop', collection: 'collection', arena: 'arena' }[t] ? isOpen({ rewards: 'shop', collection: 'collection', arena: 'arena' }[t]) : true);
  const lockLine = (id) => { const u = UNLOCKS.find(x => x.id === id); return `<div class="card small muted locked-area">🔒 ${u.icon} ${esc(u.n)} – kommt an deinem ${u.day}. Tag (noch ${u.day - dayNum()} ${u.day - dayNum() === 1 ? 'Tag' : 'Tage'} mit einer Quest oder einem Ruhetag)</div>`; };
  function introCard() {
    const n = dayNum(), seen = state.settings.introSeen || {};
    if (n <= 1 && !seen.welcome) return `<div class="card intro"><b>👋 Willkommen im Questbuch!</b><p class="small">Heute geht es nur um deine Quests. An jedem Tag, an dem du etwas schaffst oder dir einen Ruhetag nimmst, öffnet sich etwas Neues.</p><div class="row" style="gap:8px"><button class="btn small" data-action="intro-ok" data-id="welcome">Los geht's</button></div></div>`;
    // Nur was gerade erst aufgegangen ist, bekommt eine Karte. Ältere Freischaltungen gelten als bekannt.
    const u = UNLOCKS.find(x => n >= x.day && n <= x.day + 2 && !seen[x.id]);
    if (u) return `<div class="card intro"><b>${u.icon} Neu: ${esc(u.n)}</b><p class="small">${esc(u.d)}</p><div class="row" style="gap:8px"><button class="btn small" data-action="intro-go" data-id="${u.id}">Ansehen</button><button class="btn small secondary" data-action="intro-ok" data-id="${u.id}">Später</button></div></div>`;
    const next = UNLOCKS.find(x => n < x.day);
    return next ? `<p class="hint center">Als Nächstes: ${next.icon} ${esc(next.n.replace(/ ist offen| zieht ein!/, ''))} an deinem ${next.day}. Tag</p>` : '';
  }
  const introSeen = (id) => setSettings({ introSeen: { ...(state.settings.introSeen || {}), [id]: 1 } });
  function introGo(id) {
    const u = UNLOCKS.find(x => x.id === id);
    if (!u) return;
    state.settings = { ...state.settings, introSeen: { ...(state.settings.introSeen || {}), [id]: 1 }, updatedAt: now() };
    if (u.go === 'char') { charEdit = true; tab = 'profile'; }
    else if (u.go === 'home' || u.go === 'garden') { tab = 'collection'; collectionView = 'home'; houseArea = u.go === 'garden' ? 'garden' : 'room'; }
    else tab = u.go;
    commit(); window.scrollTo(0, 0);
  }
  // Der Gefährte (Kätzchen) kommt an Tag 7 und wächst bis Tag 21 zur Katze heran
  const petHere = () => isOpen('pet');
  function petGrow(id) {
    if (id !== 'fox') return { f: 1, label: '' };
    const n = dayNum();
    return n < 14 ? { f: 0.6, label: 'Kätzchen', next: 14 - n } : n < 21 ? { f: 0.8, label: 'Junge Katze', next: 21 - n } : { f: 1, label: '' };
  }
  const petWait = () => `<div class="card center muted">🐾 Dein Gefährte kommt an deinem 7. Tag. Noch ${7 - dayNum()} ${7 - dayNum() === 1 ? 'Tag' : 'Tage'}.</div>`;

  // -------------------------------------------------------------------
  //  Volle Tage: alle an dem Tag fälligen Dailies erledigt (auch nachgetragen).
  //  Belohnung je nach settings.dayReward ('both' | 'gem' | 'vase'): ein Edelstein im Gürtel
  //  und/oder eine Blume in der Vase im Zimmer. Eine volle Woche (Mo–So) gibt WEEK_BONUS Münzen,
  //  berechnet in totals(). Ruhetage sind keine vollen Tage, kosten aber auch nichts.
  // -------------------------------------------------------------------
  const WEEK_BONUS = 25;
  const dayReward = () => ['gem', 'vase', 'both'].includes(state.settings.dayReward) ? state.settings.dayReward : 'both';
  const gemOn = () => dayReward() !== 'vase', vaseOn = () => dayReward() !== 'gem';
  const DAY_MS = 86400000;
  const PET_STAGE = 5; // ab Arena-Stufe 5 (Glutberg und Boss) nur mit Gefährten
  // Edelsteine im Gürtel der Figur: Farben der vollen Tage dieser Woche
  const beltGems = () => gemOn() ? weekSlots().map((s, i) => s === 'full' ? GEM_COLS[i] : '') : null;
  // Dailies, die an einem Tag fällig waren (gab es schon, war nicht gelöscht, Wochentag passt)
  function dailiesOn(k) {
    const d = parseKey(k), wd = weekday(d), start = d.getTime(), end = start + DAY_MS;
    return Object.values(state.quests).filter(q => q.type === 'daily' && (!q.createdAt || q.createdAt < end) && (!q.deleted || (q.updatedAt || 0) >= end)
      && ((q.weekdays && q.weekdays.length) ? q.weekdays : [1, 2, 3, 4, 5, 6, 7]).includes(wd));
  }
  let fullMemo = { key: '', days: null };
  function fullDays() { // Set der vollen Tage
    const cs = alive('completions');
    const key = cs.length + '|' + cs.reduce((m, c) => Math.max(m, c.updatedAt || 0), 0) + '|' + Object.values(state.quests).reduce((m, q) => Math.max(m, q.updatedAt || 0), 0) + '|' + today();
    if (fullMemo.key === key) return fullMemo.days;
    const by = {};
    cs.forEach(c => { if (c.type === 'daily' || (state.quests[c.questId] || {}).type === 'daily') (by[c.date] = by[c.date] || new Set()).add(c.questId); });
    const days = new Set();
    Object.keys(by).forEach(k => { const due = dailiesOn(k); if (due.length && due.every(q => by[k].has(q.id))) days.add(k); });
    fullMemo = { key, days };
    return days;
  }
  // Die sieben Tage der Woche: 'full', 'miss' (vorbei, nicht voll), 'open' (heute oder später)
  function weekSlots(wk = weekKey()) {
    const full = fullDays(), t = today(), out = [];
    for (let i = 0; i < 7; i++) { const d = parseKey(wk); d.setDate(d.getDate() + i); const k = dateKey(d); out.push(full.has(k) ? 'full' : k < t ? 'miss' : 'open'); }
    return out;
  }
  function fullWeeks() {
    const weeks = {};
    fullDays().forEach(k => { const w = weekKey(parseKey(k)); weeks[w] = (weeks[w] || 0) + 1; });
    return Object.keys(weeks).filter(w => weeks[w] === 7);
  }
  const GEM_COLS = ['#d8402f', '#f27a2a', '#ffd23f', '#4f9a5a', '#4fa3c7', '#9b6fd6', '#e8f4ff'];
  const gemIcon = (i, s, size) => `<svg viewBox="0 0 20 20" width="${size}" height="${size}" aria-hidden="true">${s === 'full' ? `<path d="M10 2L17 8L10 18L3 8Z" fill="${GEM_COLS[i]}" stroke="#2b170b" stroke-width="1.6" stroke-linejoin="round"/><path d="M6 8L10 4L11 8Z" fill="#fff" opacity=".6"/>` : `<path d="M10 2L17 8L10 18L3 8Z" fill="${s === 'miss' ? '#cbb68e' : '#efe2c4'}" stroke="#2b170b" stroke-width="1.2" stroke-dasharray="${s === 'miss' ? '0' : '2 2'}" stroke-linejoin="round" opacity=".7"/>`}</svg>`;
  const flowerIcon = (i, s, size) => `<svg viewBox="0 0 20 20" width="${size}" height="${size}" aria-hidden="true">${s === 'full' ? `<path d="M10 11V19" stroke="#3f7a2a" stroke-width="2"/>${[0, 1, 2, 3, 4].map(p => `<circle cx="${(10 + Math.cos(p * 1.2566) * 4).toFixed(1)}" cy="${(8 + Math.sin(p * 1.2566) * 4).toFixed(1)}" r="3.4" fill="${GEM_COLS[i]}" stroke="#2b170b" stroke-width="1"/>`).join('')}<circle cx="10" cy="8" r="2.2" fill="#ffd23f" stroke="#2b170b" stroke-width="1"/>` : `<circle cx="10" cy="10" r="6" fill="none" stroke="#2b170b" stroke-width="1.2" stroke-dasharray="${s === 'miss' ? '0' : '2 2'}" opacity=".45"/>`}</svg>`;
  // Vase im Zimmer: eine Blume für jeden vollen Tag der Woche
  function vaseSvg(sl) {
    const xs = [18, 24, 30, 36, 42, 27, 33], tops = [20, 14, 9, 13, 19, 4, 5];
    let s = '';
    sl.forEach((st, i) => {
      if (st !== 'full') return;
      const x = xs[i], y = tops[i];
      s += `<path d="M30 40Q${(30 + x) / 2} ${(40 + y) / 2 + 4} ${x} ${y + 3}" fill="none" stroke="#2b170b" stroke-width="2.6"/><path d="M30 40Q${(30 + x) / 2} ${(40 + y) / 2 + 4} ${x} ${y + 3}" fill="none" stroke="#4f9a5a" stroke-width="1.3"/>`;
      s += [0, 1, 2, 3, 4].map(p => `<circle cx="${(x + Math.cos(p * 1.2566) * 2.6).toFixed(1)}" cy="${(y + Math.sin(p * 1.2566) * 2.6).toFixed(1)}" r="2.3" fill="${GEM_COLS[i]}" stroke="#2b170b" stroke-width=".9"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.5" fill="#ffd23f" stroke="#2b170b" stroke-width=".8"/>`;
    });
    return s + '<path d="M22 36H38L40 42Q42 50 37 57H23Q18 50 20 42Z" fill="#7cb7d6" stroke="#2b170b" stroke-width="2"/><path d="M21 36H39V39H21Z" fill="#5c9cc0" stroke="#2b170b" stroke-width="1.6"/><path d="M24 44Q23 50 25 54" fill="none" stroke="#fff" stroke-width="1.4" opacity=".6"/>';
  }
  function weekStripCard() {
    const sl = weekSlots(), n = sl.filter(s => s === 'full').length, ic = gemOn() ? gemIcon : flowerIcon;
    return `<div class="card weekstrip"><div class="row" style="justify-content:space-between;align-items:center"><b class="small">${gemOn() ? '💎 Edelsteingürtel' : '🌷 Blumenvase'} · ${n}/7</b><span class="muted small">Volle Woche: +${WEEK_BONUS} 🪙</span></div>
      <div class="ws-row">${sl.map((s, i) => `<span class="ws-day ${s}">${ic(i, s, 26)}<small>${DAY_NAMES[i].slice(0, 2)}</small></span>`).join('')}</div>
      <div class="muted small">Ein Stein${vaseOn() && gemOn() ? ' und eine Blume' : ''} für jeden Tag, an dem alle Dailies geschafft sind.</div></div>`;
  }

  // -------------------------------------------------------------------
  //  Ausgleichsmarken: eine verpasste Daily der letzten 7 Tage nachtragen (ohne XP und Münzen,
  //  zählt für Serie und volle Tage). Eine Marke zum Start, eine für jeden Erfolg.
  //  Nachgetragene Erledigungen haben token: true.
  // -------------------------------------------------------------------
  const MAKEUP_DAYS = 7;
  const makeupLeft = () => Math.max(0, 1 + alive('achievements').length - alive('completions').filter(c => c.token).length);
  function missedDailies() {
    const out = [], d = dayNow();
    for (let i = 1; i <= MAKEUP_DAYS; i++) {
      const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i), k = dateKey(x);
      const done = new Set(alive('completions').filter(c => c.date === k).map(c => c.questId));
      dailiesOn(k).filter(q => !q.deleted && !done.has(q.id)).forEach(q => out.push({ k, q }));
    }
    return out;
  }
  function makeupCard() {
    if (!isOpen('collection')) return '';
    const m = missedDailies();
    if (!m.length) return '';
    return `<div class="card row small"><span>🎟️</span><div class="grow"><b>${makeupLeft()} ${makeupLeft() === 1 ? 'Ausgleichsmarke' : 'Ausgleichsmarken'}</b><div class="muted">Etwas aus den letzten ${MAKEUP_DAYS} Tagen nachtragen.</div></div><button class="btn small secondary" data-action="makeup">Nachtragen</button></div>`;
  }
  function makeupDialog() {
    const m = missedDailies(), left = makeupLeft();
    openModal(`<h3>🎟️ Nachtragen</h3><p class="small muted">${left ? `Du hast ${left} ${left === 1 ? 'Marke' : 'Marken'}. Nachgetragenes zählt für deine Serie und volle Tage, gibt aber keine XP oder Münzen.` : 'Gerade keine Marke übrig. Neue gibt es für jeden Erfolg.'}</p>
      <div class="makeup-list">${m.map(({ k, q }) => `<div class="row"><div class="grow"><b>${esc(q.title)}</b><div class="muted small">${fmtDate(k)}</div></div><button class="btn small" data-mk="${q.id}|${k}" ${left ? '' : 'disabled'}>Nachtragen</button></div>`).join('') || '<p class="muted">Nichts verpasst.</p>'}</div>
      <div class="actions"><button class="btn secondary" data-m="cancel">Schließen</button></div>`, (el) => {
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      el.querySelectorAll('[data-mk]').forEach(b => { b.onclick = () => { const [qid, k] = b.dataset.mk.split('|'); closeModal(); makeup(qid, k); }; });
    });
  }
  function makeup(qid, k) {
    const q = state.quests[qid];
    if (!q || makeupLeft() <= 0 || !missedDailies().some(x => x.q.id === qid && x.k === k)) return;
    const wasFull = fullDays().has(k);
    put('completions', { id: uid(), questId: q.id, title: q.title, difficulty: q.difficulty, source: q.source, type: q.type, date: k, week: weekKey(parseKey(k)), ts: now(), xp: 0, coins: 0, token: true });
    commit();
    toast(`„${q.title}“ nachgetragen ✓`, !wasFull && fullDays().has(k) ? `Der ${fmtDate(k)} ist jetzt ein voller Tag ✨` : 'Deine Serie freut sich.');
  }

  // -------------------------------------------------------------------
  //  Trinken und Pflanzen (Logik in house.js)
  //  Pro Tag und Pflanze gibt es einen Datensatz mit den Mengen in ml.
  // -------------------------------------------------------------------
  const HO = window.QB_HOUSE;
  const DRINK_SIZES = [200, 300, 500];
  const drinksOn = () => !!HO && state.settings.drinksEnabled !== false;
  const drinkSum = (d) => (d.log || []).reduce((a, b) => a + b, 0);
  const fmtL = (ml) => (ml / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' l';
  const drunkToday = () => alive('drinks').filter(d => d.date === today()).reduce((a, d) => a + drinkSum(d), 0);
  const plantMl = (pid) => alive('drinks').filter(d => d.plant === pid).reduce((a, d) => a + Math.min(HO.DAY_CAP, drinkSum(d)), 0);
  const plantGrowth = (pid) => HO.growth(plantMl(pid));
  const plantsSorted = () => alive('plants').filter(p => HO.PLANTS[p.kind]).sort((a, b) => a.ts - b.ts);
  const activePlant = () => plantsSorted().find(p => !plantGrowth(p.id).done) || null;
  const plantStage = (pid) => { const p = state.plants[pid]; return p ? p.kind + '-' + plantGrowth(pid).stage : ''; };

  function plantSeed(kind) {
    if (!HO.PLANTS[kind] || activePlant()) return;
    put('plants', { id: uid(), kind, ts: now() });
    commit();
    toast(HO.PLANTS[kind].n + ' eingepflanzt 🌱', 'Mit jedem Schluck wächst deine Pflanze ein Stück.');
  }
  function addDrink(ml) {
    const p = activePlant();
    if (!p || !DRINK_SIZES.includes(ml)) return;
    const before = plantGrowth(p.id).stage, id = today() + '-' + p.id;
    const old = state.drinks[id] && !state.drinks[id].deleted ? state.drinks[id].log : [];
    put('drinks', { id, date: today(), plant: p.id, log: [...old, ml] });
    const g = plantGrowth(p.id);
    commit();
    if (g.stage === before) return;
    if (g.done) queueEvents([{ kind: 'plant', plant: p }]);
    else toast(HO.PLANTS[p.kind].n + ' ist gewachsen 🌱', `Schritt ${g.stage} von ${HO.STEPS.length}`);
  }
  const lastDrink = () => alive('drinks').filter(d => d.date === today() && (d.log || []).length).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  function undoDrink() {
    const d = lastDrink();
    if (!d) return;
    put('drinks', { ...d, log: d.log.slice(0, -1) });
    commit();
  }
  function drinkCard() {
    if (!drinksOn()) return '';
    const p = activePlant(), sum = drunkToday();
    const head = `<div class="dc-head">Trinken <small>${sum ? fmtL(sum) + ' heute' : ''}</small></div>`;
    const undo = lastDrink() ? '<button class="linkbtn small" data-action="drink-undo">Letztes zurücknehmen</button>' : '';
    if (!p) {
      const grown = plantsSorted().length;
      return `<div class="card daycard">${head}<div class="small">${grown ? 'Deine Pflanze ist ausgewachsen und kann in dein <button class="linkbtn" data-action="home">Zuhause</button>. Welche soll als Nächstes wachsen?' : 'Such dir eine Pflanze aus. Wenn du etwas trinkst, wird sie gegossen und wächst.'}</div>
        <div class="seeds">${Object.keys(HO.PLANTS).map(k => `<button class="seed" data-action="seed" data-kind="${k}"><span>${ico('plant', k + '-5', 46)}</span>${HO.PLANTS[k].n}</button>`).join('')}</div>${undo}</div>`;
    }
    const g = plantGrowth(p.id), full = drinkSum(state.drinks[today() + '-' + p.id] || {}) >= HO.DAY_CAP;
    return `<div class="card daycard">${head}<div class="row drinkrow"><span class="plantpic">${ico('plant', p.kind + '-' + g.stage, 72)}</span><div class="grow">
        <b>${HO.PLANTS[p.kind].n}</b> <small class="muted">Schritt ${g.stage} von ${HO.STEPS.length}</small>
        <div class="growbar"><div style="width:${Math.round(g.have / g.need * 100)}%"></div></div>
        <div class="muted small">${full ? 'Für heute ist deine Pflanze gut versorgt. Morgen wächst sie weiter.' : 'Noch ' + fmtL(g.need - g.have) + ' bis zum nächsten Schritt'}</div></div></div>
      <div class="drinks">${DRINK_SIZES.map(ml => `<button class="btn small secondary" data-action="drink" data-ml="${ml}">+ ${ml} ml</button>`).join('')}</div>${undo}</div>`;
  }

  // -------------------------------------------------------------------
  //  Zuhause: gefundene und gekaufte Sachen frei im Zimmer anordnen
  // -------------------------------------------------------------------
  let houseEdit = false, houseSel = '', houseCat = 'furn', houseDrag = null, houseView = 0; // houseView: Vierteldrehungen des Zimmers
  // Zweites Feld: der Garten (garden.js). Einträge dort haben area: 'garden', alle anderen stehen im Zimmer.
  let houseArea = 'room';
  const areaOf = (r) => r.area === 'garden' ? 'garden' : 'room';
  const isGardenFurn = (ref) => !!(HO.FURN[ref] && HO.FURN[ref].garden);
  const canHangHere = (r) => houseArea === 'room' && HO.canHang(r);
  const START_SHELF = { id: 'start-shelf', kind: 'furn', ref: 'shelf', u: 2.5, v: 0, dir: 0 }; // das erste Regal gehört allen
  const HOME_PET = 'home-pet';
  const HOME_VASE = 'home-vase'; // Blumenvase für volle Tage, steht da, solange die Vase gewählt ist
  const HOME_ME = 'home-me'; // der eigene Charakter (charmaker.js), steht da, sobald er gestaltet ist
  const HOUSE_CATS = { furn: 'Möbel', plant: 'Pflanzen', item: 'Fundstücke', tro: 'Trophäen' };
  const LOOK_CATS = { wall: 'Tapeten', floor: 'Böden' };
  const lookOwned = (id) => !!HO.LOOKS[id] && (!HO.LOOKS[id].price || alive('furniture').some(x => x.itemId === id));
  const lookNow = (kind) => { const id = state.settings[kind === 'wall' ? 'roomWall' : 'roomFloor']; return id && lookOwned(id) ? id : kind === 'wall' ? 'wall-cream' : 'floor-planks'; };
  const useLook = (id) => setSettings({ [HO.LOOKS[id].kind === 'wall' ? 'roomWall' : 'roomFloor']: id });
  function pickLook(id) {
    const it = HO.LOOKS[id];
    if (!it) return;
    if (lookOwned(id)) { useLook(id); return; }
    if (shopLocked(id)) return;
    const { coins } = totals();
    if (coins < it.price) { toast(`Noch ${it.price - coins} 🪙 bis dahin`, 'Du schaffst das!'); return; }
    confirmDialog(`„${it.n}“ für ${it.price} 🪙 kaufen?`, 'Kaufen', () => {
      put('furniture', { id: uid(), itemId: id, ts: now(), cost: it.price, source: 'shop' });
      useLook(id);
      toast(`${it.n} ✓`, 'Schon in deinem Zimmer. Ändern geht unter Sammlung → Zuhause → Einrichten.');
    });
  }
  const furnCount = (id) => alive('furniture').filter(x => x.itemId === id).length + (id === 'shelf' ? 1 : 0);
  function houseOwned(kind) { // { ref: Anzahl }
    if (kind === 'plant') return Object.fromEntries(plantsSorted().map(p => [p.id, 1]));
    if (kind === 'tro') return trophyCounts();
    const out = {};
    if (kind === 'furn') Object.keys(HO.FURN).forEach(id => { const n = furnCount(id); if (n) out[id] = n; });
    else {
      alive('drops').forEach(d => { if (ITEM_BY_ID[d.itemId]) out[d.itemId] = (out[d.itemId] || 0) + 1; });
      if (petHere()) ownedPets().forEach(id => { out[id] = 1; }); // jedes Tier gibt es nur einmal
    }
    return out;
  }
  const houseName = (r) => r.kind === 'vase' ? 'Blumenvase' : r.kind === 'me' ? (state.settings.name || defaultName()) : r.kind === 'furn' ? HO.FURN[r.ref].n : r.kind === 'tro' ? AR.TROPHIES[r.ref].n
    : r.kind === 'plant' ? HO.PLANTS[state.plants[r.ref].kind].n : PETS.includes(r.ref) ? petName(r.ref) : ITEM_BY_ID[r.ref].n;
  // Was im Zimmer steht. Sachen, die es nicht mehr gibt (z. B. nach „Rückgängig“), werden übersprungen.
  // Alles, was aufgestellt ist, in Zimmer und Garten zusammen (zum Zählen)
  function housePlacedAll() {
    const own = {}, all = alive('house').filter(r => r.id !== HOME_PET && r.id !== HOME_ME && r.id !== HOME_VASE);
    if (!state.house[START_SHELF.id]) all.unshift(START_SHELF);
    Object.keys(HOUSE_CATS).forEach(k => { own[k] = { ...houseOwned(k) }; });
    const list = all.filter(r => own[r.kind] && own[r.kind][r.ref]-- > 0 && (r.kind !== 'furn' || isGardenFurn(r.ref) === (areaOf(r) === 'garden')));
    // Der aktuelle Gefährte wohnt immer hier. Wer noch keinen Platz für ihn ausgesucht hat, findet ihn im Zimmer auf dem Boden.
    const pet = currentPet(), spot = state.house[HOME_PET];
    if (petHere() && !list.some(r => r.kind === 'item' && r.ref === pet)) list.push({ ...(spot && !spot.deleted ? spot : HO.freeSpot(list.filter(r => areaOf(r) === 'room'))), id: HOME_PET, kind: 'item', ref: pet });
    // Der eigene Charakter wohnt auch hier
    const me = state.house[HOME_ME];
    const vase = state.house[HOME_VASE];
    if (vaseOn()) list.push({ ...(vase && !vase.deleted ? vase : HO.freeSpot(list.filter(r => areaOf(r) === 'room'))), id: HOME_VASE, kind: 'vase', ref: 'vase' });
    if (CH && state.settings.avatar === 'look') list.push({ ...(me && !me.deleted ? me : HO.freeSpot(list.filter(r => areaOf(r) === 'room'))), id: HOME_ME, kind: 'me', ref: 'me' });
    // Steht das Möbel nicht mehr da, kommt die Sache darauf auf den Boden
    return list.map(r => r.on && !list.some(x => x.id === r.on) ? { ...r, on: undefined, slot: undefined } : r);
  }
  const housePlaced = (area = houseArea) => housePlacedAll().filter(r => areaOf(r) === area);
  const houseIcon = (kind, ref, size) => ico(kind, kind === 'plant' ? plantStage(ref) : ref, size);
  const houseAvailable = (kind) => {
    const own = houseOwned(kind), placed = housePlacedAll();
    return Object.keys(own).filter(ref => kind !== 'furn' || isGardenFurn(ref) === (houseArea === 'garden'))
      .map(ref => ({ ref, n: own[ref] - placed.filter(r => r.kind === kind && r.ref === ref).length })).filter(x => x.n > 0);
  };
  const houseShown = () => housePlaced().map(r => HO.rot(r, houseView)); // wie gerade zu sehen
  const saveShown = (r) => saveSpot(HO.rot(r, 4 - houseView));
  const saveSpot = (r) => { const { on, slot, updatedAt, ...o } = r; return put('house', on ? { ...o, on, slot } : o); };
  function houseAdd(kind, ref) {
    if (!houseAvailable(kind).some(x => x.ref === ref)) return;
    const list = houseShown();
    let r = { id: uid(), kind, ref, u: 3.5, v: 3.5, ...(kind === 'furn' ? { dir: 0 } : {}), ...(houseArea === 'garden' ? { area: 'garden' } : {}) };
    if (HO.isWall(r)) r = HO.place(r, 100, 100 * 0.5 - 118);
    else if (kind === 'furn') r = HO.place(r, 0, 45);
    else {
      const s = HO.freeSlots(list)[0];
      if (s) r = { ...r, on: s.on, slot: s.slot };
      else { r.u = 2 + Math.floor(Math.random() * 13) / 4; r.v = 3 + Math.floor(Math.random() * 13) / 4; }
    }
    houseSel = saveShown(r).id;
    commit();
    const el = $('#room');
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function houseTurn() {
    const r = houseShown().find(x => x.id === houseSel);
    if (!r || r.kind !== 'furn') return;
    saveShown(HO.turn(r));
    commit();
  }
  // An die Decke hängen oder wieder abnehmen (Windspiel, Laterne, Schmetterling, Sternenstaub, Wimpelkette)
  function houseHang() {
    const list = houseShown(), r = list.find(x => x.id === houseSel);
    if (!r || !canHangHere(r)) return;
    const { hang, on, slot, ...o } = r;
    if (hang) { // abnehmen: Kleines landet darunter auf dem Boden, die Wimpelkette an der nächsten Wand
      const a = HO.anchor(r);
      saveShown(r.kind === 'furn' ? HO.place(o, a[0], a[1]) : o);
    } else if (r.kind === 'furn') { // von der Wand mitten unter die Decke
      const w = window.qbRaw('furn', r.ref).du;
      saveShown({ ...o, hang: 1, dir: o.dir % 2, ...(o.dir % 2 ? { u: 3.5, v: (7 - w) / 2 } : { u: (7 - w) / 2, v: 3.5 }) });
    } else {
      const spot = on ? HO.freeSpot(list.filter(x => x.id !== r.id)) : o;
      saveShown({ ...o, u: spot.u, v: spot.v, hang: 1 });
    }
    commit();
  }
  // Knöpfe für das ausgewählte Stück (unter dem Zimmer und direkt daneben)
  function houseSelButtons(sel) {
    const pet = (sel.kind === 'item' && sel.ref === currentPet()) || sel.kind === 'me' || sel.kind === 'vase';
    return (sel.kind === 'furn' ? '<button class="btn small secondary" data-action="home-turn">Drehen</button>' : '') +
      (canHangHere(sel) ? `<button class="btn small secondary" data-action="home-hang">${sel.hang ? 'Abnehmen' : 'Aufhängen'}</button>` : '') +
      (sel.kind !== 'furn' ? `<button class="btn small secondary" data-action="home-move">${houseArea === 'garden' ? 'Ins Zimmer' : 'In den Garten'}</button>` : '') +
      (pet ? '' : '<button class="btn small secondary" data-action="home-store">Wegräumen</button>');
  }
  // Pflanze, Fundstück, Trophäe oder Gefährte zwischen Zimmer und Garten tragen
  function houseMove() {
    const r = housePlaced().find(x => x.id === houseSel);
    if (!r || r.kind === 'furn') return;
    const to = houseArea === 'garden' ? 'room' : 'garden';
    const spot = HO.freeSpot(housePlaced(to));
    const { on, slot, hang, area, ...o } = r;
    saveSpot({ ...o, u: spot.u, v: spot.v, ...(to === 'garden' ? { area: 'garden' } : {}) });
    houseSel = '';
    commit();
    toast(to === 'garden' ? `${houseName(r)} ist jetzt im Garten 🌿` : `${houseName(r)} ist jetzt im Zimmer 🏠`);
  }
  function houseStore(id) {
    const list = housePlaced(), r = list.find(x => x.id === (id || houseSel));
    if (!r || r.kind === 'me' || r.kind === 'vase') return;
    if (!state.house[r.id]) saveSpot(r);
    list.filter(x => x.id === r.id || x.on === r.id).forEach(x => remove('house', x.id));
    houseSel = '';
    commit();
  }
  function viewHome() {
    if (!HO || !AR) return '<div class="card empty">Das Zimmer konnte nicht geladen werden.</div>';
    const list = houseShown(), sel = houseEdit && list.find(r => r.id === houseSel);
    const garden = houseArea === 'garden' && !!HO.GARDEN;
    if (garden && LOOK_CATS[houseCat]) houseCat = 'furn'; // Tapeten und Böden gibt es nur drinnen
    if (!isOpen('garden')) houseArea = 'room';
    let html = `${HO.GARDEN && isOpen('garden') ? `<div class="chips areatabs"><button class="chipbtn ${garden ? '' : 'active'}" data-action="home-area" data-v="room">🏠 Zimmer</button><button class="chipbtn ${garden ? 'active' : ''}" data-action="home-area" data-v="garden">🌿 Garten</button></div>` : ''}
      <div class="room ${houseEdit ? 'edit' : ''}${garden ? ' garden' : ''}">${HO.scene(list, sel ? sel.id : '', plantStage, r => esc(houseName(r)), houseView, { wall: lookNow('wall').slice(5), floor: lookNow('floor').slice(6), asleep: petAsleep(), tap: !houseEdit, garden })}
      <button class="roomturn l" data-action="home-view" data-n="3" aria-label="Zimmer nach links drehen">↺</button>
      <button class="roomturn r" data-action="home-view" data-n="1" aria-label="Zimmer nach rechts drehen">↻</button>${sel ? (() => {
        const a = HO.below(sel.on ? list.find(r => r.id === sel.on) || sel : sel), left = Math.min(66, Math.max(34, (a[0] + 182) / 364 * 100)), top = Math.min(90, (a[1] + 140) / 334 * 100);
        return `<div class="roomsel" style="left:${left}%;top:${top}%">${houseSelButtons(sel)}</div>`;
      })() : ''}</div>`;
    if (!houseEdit) {
      return html + `<div class="center"><button class="btn" data-action="home-edit">Einrichten</button></div>
        <p class="hint center">Tippe deinen Gefährten ruhig mal an. Möbel, Gartensachen, Tapeten und Böden gibt es im Laden, Möbel und Gartensachen manchmal auch nach einer Quest.</p>`;
    }
    const look = LOOK_CATS[houseCat], av = look ? [] : houseAvailable(houseCat);
    const looks = look && Object.values(HO.LOOKS).filter(x => x.kind === houseCat).map(x => {
      const on = lookNow(houseCat) === x.id, own = lookOwned(x.id);
      return `<button class="stuffbtn${on ? ' on' : ''}" data-action="home-look" data-id="${x.id}" aria-pressed="${on}" aria-label="${esc(x.n)}${own ? '' : `, ${x.price} Münzen, ab Level ${shopLevel(x.id)}`}">${own ? '' : `<span class="count">${playerLevel() < shopLevel(x.id) ? `ab Lv. ${shopLevel(x.id)}` : `${x.price} 🪙`}</span>`}<span class="pic">${ico('look', x.id, 54)}</span><span>${esc(x.n)}</span></button>`;
    }).join('');
    return html + `<div class="card"><div class="row roombar"><div class="grow small">${sel ? `<b>${esc(houseName(sel))}</b>` : '<span class="muted">Tippe etwas an oder zieh es an seinen Platz. Zum Wegräumen ziehst du es einfach aus dem Zimmer.</span>'}</div>
        ${sel ? houseSelButtons(sel) : ''}
        <button class="btn small" data-action="home-edit">Fertig</button></div></div>
      <div class="chips">${Object.entries({ ...HOUSE_CATS, ...(garden ? { furn: 'Gartensachen' } : LOOK_CATS) }).map(([k, n]) => `<button class="chipbtn ${k === houseCat ? 'active' : ''}" data-action="home-cat" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="card stuff">${looks ? looks : av.length ? av.map(x => `<button class="stuffbtn" data-action="home-add" data-kind="${houseCat}" data-ref="${x.ref}" aria-label="${esc(houseName({ kind: houseCat, ref: x.ref }))} aufstellen">${x.n > 1 ? `<span class="count">×${x.n}</span>` : ''}<span class="pic">${houseIcon(houseCat, x.ref, 44)}</span><span>${esc(houseName({ kind: houseCat, ref: x.ref }))}</span></button>`).join('')
        : `<div class="muted small">${{ furn: garden ? 'Alles aufgestellt. Gartensachen gibt es im Laden und manchmal nach einer Quest.' : 'Alles aufgestellt. Neue Möbel gibt es im Laden.', plant: 'Keine weitere Pflanze da. Unter „Heute“ kannst du eine wachsen lassen.', item: 'Keine weiteren Fundstücke. Du findest sie beim Erledigen von Quests.', tro: 'Keine weiteren Trophäen. Es gibt sie nach Siegen in der Arena.' }[houseCat]}</div>`}</div>`;
  }
  // Ziehen im Zimmer (nur im Einrichten-Modus, damit man sonst normal scrollen kann)
  function roomPoint(e) {
    const m = $('#room').getScreenCTM().inverse();
    return [e.clientX * m.a + m.e, e.clientY * m.d + m.f];
  }
  document.addEventListener('pointerdown', (e) => {
    const room = houseEdit && !houseDrag && e.isPrimary && e.target.closest && e.target.closest('#room');
    if (!room) return;
    const g = e.target.closest('[data-pid]');
    if (!g) { if (houseSel) { houseSel = ''; render(); } return; }
    e.preventDefault();
    const list = houseShown(), r = list.find(x => x.id === g.dataset.pid);
    if (!r) return;
    const pt = roomPoint(e), own = g.transform.baseVal.consolidate().matrix;
    let a = [own.e, own.f];
    if (r.on) { const pm = g.parentNode.transform.baseVal.consolidate().matrix; a = [a[0] + pm.e, a[1] + pm.f]; }
    houseDrag = { id: e.pointerId, r, next: r, list, g, a, pt, moved: false };
  });
  document.addEventListener('pointermove', (e) => {
    const d = houseDrag;
    if (!d || e.pointerId !== d.id) return;
    const pt = roomPoint(e), dx = pt[0] - d.pt[0], dy = pt[1] - d.pt[1];
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) { d.moved = true; $('#room').appendChild(d.g); d.g.classList.add('drag'); }
    const x = d.a[0] + dx, y = d.a[1] + dy;
    // Aus dem Zimmer gezogen: beim Loslassen wird es weggeräumt (der aktuelle Gefährte bleibt immer da)
    const box = $('#room').getBoundingClientRect();
    d.out = !(d.r.kind === 'item' && d.r.ref === currentPet()) && d.r.kind !== 'me' && d.r.kind !== 'vase' && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
    d.g.classList.toggle('out', d.out);
    const s = d.r.kind === 'furn' || d.r.kind === 'me' || d.r.hang ? null : HO.nearSlot(d.list, d.r, x, y);
    d.next = s ? { ...d.r, on: s.on, slot: s.slot } : HO.place(d.r, x, y);
    const q = s ? [s.x, s.y] : HO.anchor(d.next);
    d.g.setAttribute('transform', `translate(${q[0]} ${q[1]})`);
    if (HO.isWall(d.r)) d.g.querySelector('g').setAttribute('transform', d.next.dir % 2 ? 'scale(-1 1)' : 'scale(1 1)');
  });
  const endDrag = (e) => {
    const d = houseDrag;
    if (!d || e.pointerId !== d.id) return;
    houseDrag = null;
    houseSel = d.r.id;
    if (d.moved && d.out && e.type === 'pointerup') { houseStore(d.r.id); toast(`${houseName(d.r)} weggeräumt`, 'Du findest es unten in der Liste.'); }
    else if (d.moved && e.type === 'pointerup') { saveShown(d.next); commit(); } else render();
  };
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  // Tiere im Zimmer: nachts schlafen sie, sonst reagieren sie aufs Antippen. Nur zum Freuen, ohne Punkte.
  const petAsleep = () => { const h = new Date().getHours(); return h >= 22 || h < 6; };
  const PET_LINES = {
    fox: ['schnurrt.', 'reibt den Kopf an deiner Hand.', 'zeigt dir den Bauch. Ein großer Vertrauensbeweis.', 'blinzelt dich langsam an.'],
    owl: ['plustert sich zufrieden auf.', 'macht leise „Schuhu“.', 'dreht den Kopf einmal fast ganz herum.', 'nickt dir weise zu.'],
    dragon: ['pustet ein winziges Rauchwölkchen.', 'wackelt mit den Flügeln.', 'brummt vor Freude.', 'will dir unbedingt einen Stein schenken.'],
    unicorn: ['schüttelt glitzernd die Mähne.', 'stupst dich sanft an.', 'wiehert ganz leise.', 'tänzelt auf der Stelle.']
  };
  const PET_TALK = ['freut sich, dass du da bist.', 'findet es hier richtig gemütlich.', 'ist gern bei dir, auch an ruhigen Tagen.'];
  let petLine = '';
  function petTap(g) {
    const id = g.dataset.pet, room = g.closest('.room'), body = g.querySelector('.petbody');
    if (!PET_LINES[id] || !room) return;
    let line = 'schläft tief und fest. Pssst.';
    if (!petAsleep()) {
      const pool = [...PET_LINES[id], ...PET_TALK];
      if (alive('completions').some(c => c.date === today())) pool.push('hat gesehen, was du heute geschafft hast. Stark!');
      const rest = pool.filter(x => x !== petLine);
      line = rest[Math.floor(Math.random() * rest.length)];
      body.classList.remove('hop'); void body.getBoundingClientRect(); body.classList.add('hop');
    }
    petLine = line;
    room.querySelectorAll('.petsay').forEach(x => x.remove());
    const say = document.createElement('div'), a = room.getBoundingClientRect(), b = body.getBoundingClientRect();
    say.className = 'petsay'; say.setAttribute('role', 'status');
    say.textContent = petName(id) + ' ' + line;
    room.appendChild(say);
    const w = say.offsetWidth, x = b.left + b.width / 2 - a.left;
    say.style.left = Math.max(8, Math.min(a.width - w - 8, x - w / 2)) + 'px';
    say.style.top = Math.max(0, b.top - a.top - say.offsetHeight - 10) + 'px';
    setTimeout(() => say.remove(), 3800);
  }

  function buyFurniture(id) {
    const it = HO.FURN[id];
    if (!it || shopLocked(id)) return;
    const { coins } = totals();
    if (coins < it.price) { toast(`Noch ${it.price - coins} 🪙 bis dahin`, 'Du schaffst das!'); return; }
    put('furniture', { id: uid(), itemId: id, ts: now(), cost: it.price, source: 'shop' });
    commit();
    toast(`${it.n} gekauft ✓`, 'Aufstellen kannst du es unter Sammlung → Zuhause.');
  }

  // -------------------------------------------------------------------
  //  Arena: Charakter, Begleiter, Werte und Kämpfe (Logik in arena.js)
  //  Verlieren kostet nichts. Hunger ist nur eine Anzeige.
  // -------------------------------------------------------------------
  const AR = window.QB_ARENA;
  const FIGHT_COOLDOWN = 5 * 60 * 1000; // 5 Minuten Pause zwischen Kämpfen
  const MEAL_HP_PCT = 0.10;             // je Mahlzeit +10 % Lebenspunkte (max. 3 Mahlzeiten)
  const MEAL_PAY_COST = 25;             // Münzen, um eine Mahlzeit auszugleichen
  const PETS = ['fox', 'owl', 'dragon', 'unicorn'];
  const ZERO = () => ({ sta: 0, agi: 0, int: 0, str: 0 });
  let fightTimer = null;

  const safeImg = (s) => (typeof s === 'string' && s.length < 200000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(s)) ? s : '';
  const heroAvatar = () => {
    const img = safeImg(state.settings.charImg);
    return img ? `<img class="avatar-img" alt="" src="${img}">` : avatarIcon(myAvatar(), 46);
  };
  const sumOf = (o) => Object.values(o || {}).reduce((a, b) => a + (b || 0), 0);
  const charOf = () => (AR && state.settings.char && AR.CLASSES[state.settings.char.cls]) ? state.settings.char : null;
  const playerLevel = () => levelInfo(totals().xp).level;
  const mealsFedToday = () => !mealsOn() ? 0 : MEAL_SLOTS.filter(s => { const m = state.meals[today() + '-' + s.id]; return m && !m.deleted; }).length;
  const pointsLeft = (c, lvl) => Math.max(0, (lvl - 1) * AR.POINTS_PER_LEVEL - sumOf(c.alloc));
  function playerStats(buff) {
    const c = charOf();
    return c ? AR.derive(c.cls, c.alloc, playerLevel(), mealsFedToday() * MEAL_HP_PCT, gearBonus(), buff) : null;
  }
  // Kampfmarken: jede erledigte Quest gibt eine, jeder Kampf kostet eine
  const fightTokens = () => {
    const since = state.settings.arenaSince || 0;
    const earned = alive('completions').filter(c => !c.token && (c.ts || 0) >= since).length;
    const used = alive('battles').filter(b => !b.chest && (b.ts || 0) >= since).length; // Truhen öffnen kostet nichts
    return Math.max(0, earned - used);
  };
  // Ausrüstung und Tränke
  const gearOwned = (id) => { const g = state.gear[id]; return !!(g && !g.deleted); };
  const equipOf = () => state.settings.equip || {};
  function gearBonus() {
    const b = { sta: 0, agi: 0, int: 0, str: 0 };
    Object.values(equipOf()).forEach(id => {
      const it = AR && AR.GEAR[id];
      if (it && gearOwned(id)) Object.keys(it.bonus).forEach(k => { b[k] += it.bonus[k]; });
    });
    return b;
  }
  const potionCount = (id) => alive('potions').filter(p => p.potionId === id && !p.usedTs).length;
  const selectedPotion = () => { const p = state.settings.potion; return (p && AR && AR.POTIONS[p] && potionCount(p) > 0) ? p : null; };
  const RARITY_LABEL = { common: 'Gewöhnlich', rare: 'Selten', epic: 'Episch', legendary: 'Legendär' };
  const bonusText = (b) => Object.keys(b).map(k => '+' + b[k] + ' ' + AR.STATS.find(s => s.id === k).label).join(' · ');
  // Ab welchem Level es etwas im Laden gibt. Was hier fehlt, gibt es von Anfang an. Besitz und Funde sind davon unabhängig.
  const SHOP_LEVEL = {
    bow: 2, spear: 2, twig: 2, helm: 3, laurel: 3, wizhat: 3, amulet: 3, bracer: 3, horseshoe: 3, sword: 3, crossbow: 4, starwand: 4,
    cloak: 4, chain: 4, scale: 4, axe: 5, grimoire: 5, crown: 6, moonring: 6, tooth: 6, plate: 7,
    stones: 1, mushrooms: 2, flowerbed: 2, birdbath: 3, gardenlamp: 3, bench: 4, pond: 5, appletree: 6, fountain: 8,
    bellcollar: 1, nightcap: 1, starcollar: 2, petcape: 2, rubycollar: 3, flowerwreath: 3, starcape: 4, herocape: 6, minicrown: 7,
    window: 2, lamp: 2, rug: 3, board: 3, table: 3, mirror: 4, chest: 4, shelf: 5, armchair: 5, bed: 6, desk: 6, aquarium: 7, clock: 8, piano: 9, fireplace: 10,
    'wall-stripes': 1, 'floor-dark': 2, 'wall-leaves': 3, 'wall-flowers': 4, 'floor-checker': 4, 'floor-stones': 5, 'wall-castle': 6, 'floor-moss': 7, 'wall-stars': 8
  };
  const shopLevel = (id) => SHOP_LEVEL[id] || 1;
  function shopLocked(id) {
    if (playerLevel() >= shopLevel(id)) return false;
    toast(`Gibt es ab Level ${shopLevel(id)}`, 'Mit jeder Quest kommst du näher.');
    return true;
  }
  // Freigeschaltetes und Eigenes, dahinter als Vorschau nur, was als Nächstes kommt
  function shopShelf(items, owned, row) {
    const lvl = playerLevel(), open = items.filter(it => shopLevel(it.id) <= lvl || owned(it.id)), rest = items.filter(it => !open.includes(it));
    const next = Math.min(...rest.map(it => shopLevel(it.id))), soon = rest.filter(it => shopLevel(it.id) === next), later = rest.length - soon.length;
    return open.map(it => row(it, false)).join('') + soon.map(it => row(it, true)).join('') +
      (later ? `<p class="hint center">${later === 1 ? 'Noch eine Überraschung wartet' : `Noch ${later} Überraschungen warten`} auf dich.</p>` : '');
  }
  const lockTag = (id) => `<span class="locktag">ab Level ${shopLevel(id)}</span>`;
  const shopNews = (lvl) => [...Object.values(AR ? AR.GEAR : {}).map(x => [x.id, x.name]), ...Object.values(HO ? { ...HO.FURN, ...HO.LOOKS } : {}).map(x => [x.id, x.n])].filter(([id]) => shopLevel(id) === lvl).map(x => x[1]);
  function buyGear(id) {
    const it = AR.GEAR[id];
    if (!it || gearOwned(id) || shopLocked(id)) return;
    const { coins } = totals();
    if (coins < it.price) { toast(`Noch ${it.price - coins} 🪙 bis dahin`, 'Du schaffst das!'); return; }
    put('gear', { id, itemId: id, ts: now(), cost: it.price, source: 'shop' });
    commit();
    toast(`${it.name} gekauft ✓`, 'Anlegen kannst du es in der Arena.');
  }
  // -------------------------------------------------------------------
  //  Charakter gestalten (charmaker.js): Aussehen in settings.look, settings.avatar = 'look'
  //  Gekaufte und gefundene Kleidung liegt wie Ausrüstung in state.gear (id „w-slot-teil“, zählt bei den Ausgaben mit).
  //  Arena-Teile gibt es mit der passenden Ausrüstung, Jahreszeit-Teile mit erledigten Quests in der Jahreszeit.
  // -------------------------------------------------------------------
  const CH = window.QB_CHAR || null;
  let charEdit = false, charSlot = 'face';
  const WEAR_SHARE = 0.25; // Chance auf ein Kleidungsstück im Verhältnis zur Fund-Chance
  const lookOf = () => CH ? CH.fill(state.settings.look, gender()) : null;
  const wearKey = (slot, id) => 'w-' + slot + '-' + id;
  const partOf = (slot, id) => CH && CH.PARTS[slot] && CH.PARTS[slot].find(p => p.id === id);
  const shopWear = () => CH ? Object.keys(CH.PARTS).flatMap(slot => CH.PARTS[slot].filter(p => p.get && p.get.price).map(p => ({ slot, p }))) : [];
  // Erledigte Quests je Jahreszeit, über alle Jahre gezählt
  function seasonCounts() {
    const n = { winter: 0, spring: 0, summer: 0, autumn: 0 };
    alive('completions').forEach(c => { const m = +String(c.date || '').slice(5, 7); if (m) n[CH.seasonOf(m)]++; });
    return n;
  }
  function wearOwned(slot, p, sc) {
    const g = p.get;
    if (!g) return true;
    if (g.price) return gearOwned(wearKey(slot, p.id));
    if (g.gear) return gearOwned(g.gear);
    if (g.season) return (sc || seasonCounts())[g.season] >= g.need;
    return false;
  }
  function wearHint(p, sc) {
    const g = p.get;
    if (g.price) return playerLevel() >= g.lvl ? g.price + ' 🪙' : 'ab Level ' + g.lvl;
    if (g.gear) return '⚔️ Arena';
    return CH.SEASONS[g.season].icon + ' ' + Math.min(sc[g.season], g.need) + '/' + g.need;
  }
  const wearOn = (patch) => setSettings({ look: { ...lookOf(), ...patch }, avatar: 'look' });
  function wearPick(slot, id) {
    const p = partOf(slot, id);
    if (!p) return;
    const sc = seasonCounts(), g = p.get;
    if (wearOwned(slot, p, sc)) { wearOn({ [slot]: id }); return; }
    if (g.price) { buyWear(slot, id); return; }
    if (g.gear) { const it = AR && AR.GEAR[g.gear]; toast(`${p.n}: kommt mit ${it ? '„' + it.name + '“' : 'Ausrüstung'} aus der Arena`, 'Die gibt es im Laden oder als Beute nach Siegen.'); return; }
    const S = CH.SEASONS[g.season], left = g.need - sc[g.season];
    toast(`${S.icon} ${S.n}-Bonus`, `Noch ${left} ${left === 1 ? 'Quest' : 'Quests'} im ${S.n}, dann gehört dir „${p.n}“.`);
  }
  function buyWear(slot, id) {
    const p = partOf(slot, id);
    if (!p || !p.get || !p.get.price || gearOwned(wearKey(slot, id))) return;
    if (playerLevel() < p.get.lvl) { toast(`Gibt es ab Level ${p.get.lvl}`, 'Mit jeder Quest kommst du näher.'); return; }
    const { coins } = totals();
    if (coins < p.get.price) { toast(`Noch ${p.get.price - coins} 🪙 bis dahin`, 'Du schaffst das!'); return; }
    confirmDialog(`„${p.n}“ für ${p.get.price} 🪙 kaufen?`, 'Kaufen', () => {
      const k = wearKey(slot, id);
      put('gear', { id: k, itemId: k, ts: now(), cost: p.get.price, source: 'shop' });
      wearOn({ [slot]: id });
      toast(`${p.n} ✓`, 'Schon angezogen. Ändern kannst du es unter Profil → Charakter gestalten.');
    });
  }
  // Zufälliges Aussehen aus allem, was schon da ist
  function wearDice() {
    const sc = seasonCounts(), o = {};
    ['face', 'hair', 'top', 'bottom', 'coat', 'hat', 'neck', 'shoes', 'item', 'glasses'].forEach(slot => {
      const own = CH.PARTS[slot].filter(p => wearOwned(slot, p, sc));
      o[slot] = pick(slot === 'hat' || slot === 'coat' || slot === 'neck' || slot === 'glasses' ? [...own, CH.PARTS[slot][0], CH.PARTS[slot][0]] : own).id;
    });
    ['topCol', 'bottomCol', 'coatCol', 'hatCol', 'neckCol', 'shoesCol'].forEach(k => { o[k] = pick(CH.COLORS.cloth); });
    wearOn(o);
  }
  function viewCharMaker() {
    const o = lookOf(), sc = seasonCounts(), cur = CH.SLOTS.find(s => s.id === charSlot) || CH.SLOTS[0];
    const crop = { face: 'head', hair: 'bust', hat: 'bust', neck: 'bust', glasses: 'head', beard: 'head' };
    const tile = (slot, p) => {
      const own = wearOwned(slot, p, sc), on = o[slot] === p.id;
      return `<button class="wtile${on ? ' on' : ''}${own ? '' : ' locked'}" data-action="wear" data-slot="${slot}" data-id="${p.id}" aria-label="${esc(p.n)}${own ? '' : ' (noch nicht freigeschaltet)'}">${CH.svg({ ...o, [slot]: p.id }, 66, crop[slot] || 'full')}<span>${esc(p.n)}</span>${own ? '' : `<small class="wlock">${wearHint(p, sc)}</small>`}</button>`;
    };
    const grid = (slot) => `<div class="wgrid">${CH.PARTS[slot].map(p => tile(slot, p)).join('')}</div>`;
    const swatches = (key, pal) => `<div class="swatches">${CH.COLORS[pal].map(c => `<button class="swatch${o[key] === c ? ' on' : ''}" style="background:${c}" data-action="wear-col" data-key="${key}" data-c="${c}" aria-label="Farbe"></button>`).join('')}</div>`;
    let body;
    if (cur.id === 'face') body = `<span class="lbl">Hautton</span>${swatches('skin', 'skin')}<span class="lbl">Ausdruck</span>${grid('face')}<span class="lbl">Bart</span>${grid('beard')}<span class="lbl">Brille</span>${grid('glasses')}`;
    else body = (cur.col && !(CH.FIXED[cur.id] || {})[o[cur.id]] ? `<span class="lbl">Farbe</span>${swatches(cur.col, cur.pal || 'cloth')}` : '') + `<span class="lbl">${cur.label}</span>${grid(cur.id)}`;
    const season = CH.seasonOf(new Date().getMonth() + 1), S = CH.SEASONS[season];
    const sParts = [];
    Object.keys(CH.PARTS).forEach(slot => CH.PARTS[slot].forEach(p => { if (p.get && p.get.season === season) sParts.push({ slot, p }); }));
    sParts.sort((a, b) => a.p.get.need - b.p.get.need);
    return `<div class="greeting"><h1>Charakter gestalten</h1><p>Alles wird sofort gespeichert.</p></div>
      <div class="card cm-stage">${CH.svg(o, 200, 'full', { gems: beltGems() })}
        <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap"><button class="btn small secondary" data-action="wear-dice">🎲 Würfeln</button><button class="btn small" data-action="char-done">Fertig</button></div></div>
      <div class="chips cm-tabs">${CH.SLOTS.map(s => `<button class="chipbtn${s.id === cur.id ? ' active' : ''}" data-action="wear-tab" data-id="${s.id}">${s.label}</button>`).join('')}</div>
      <div class="card">${body}</div>
      <h2 class="section">${S.icon} ${S.n}-Bonus</h2>
      <div class="card"><div class="muted small">Jede erledigte Quest im ${S.n} zählt. Bisher: <b>${sc[season]}</b>. Was frei wird, bleibt dir für immer.</div>
        ${sParts.map(({ slot, p }) => { const own = sc[season] >= p.get.need; return `<div class="row cm-season"><span>${CH.svg({ ...o, [slot]: p.id }, 44, slot === 'hat' || slot === 'glasses' ? 'bust' : 'full')}</span><div class="grow"><b>${esc(p.n)}</b><div class="xpbar"><div style="width:${Math.min(100, Math.round(sc[season] / p.get.need * 100))}%"></div></div></div><small class="muted">${own ? 'gehört dir ✓' : sc[season] + '/' + p.get.need}</small></div>`; }).join('')}</div>
      <p class="hint center">Mehr gibt es im Laden, manchmal als Fund nach einer Quest, und Rüstung und Waffen kommen mit deiner Arena-Ausrüstung.</p>`;
  }

  function buyPotion(id) {
    const p = AR.POTIONS[id];
    if (!p) return;
    const { coins } = totals();
    if (coins < p.price) { toast(`Noch ${p.price - coins} 🪙 bis dahin`, 'Du schaffst das!'); return; }
    put('potions', { id: uid(), potionId: id, ts: now(), cost: p.price });
    commit();
    toast(`${p.name} gekauft ✓`, 'Wähle ihn in der Arena für den nächsten Kampf.');
  }
  const ownedPets = () => PETS.filter(id => id === 'fox' || alive('drops').some(d => d.itemId === id));
  const currentPet = () => ownedPets().includes(state.settings.pet) ? state.settings.pet : 'fox';
  const PET_NAME_MAX = 24;
  const petOwnName = (id) => String((state.settings.petNames || {})[id] || '');
  const petName = (id) => petOwnName(id) || (ITEM_BY_ID[id] ? ITEM_BY_ID[id].n : 'Begleiter');
  const petAllocOf = (id) => ({ ...ZERO(), ...((state.settings.petAlloc || {})[id] || {}) });
  const petPointsLeft = (id) => Math.max(0, (playerLevel() - 1) * AR.PET_POINTS_PER_LEVEL - sumOf(petAllocOf(id)));
  const petImg = (id) => safeImg((state.settings.petImg || {})[id]);
  // Ausrüstung des Gefährten (petgear.js): je Tier in settings.petEquip[tier][slot], nur was man besitzt
  const petEquipOf = (id) => { const e = (state.settings.petEquip || {})[id] || {}, o = {}; Object.keys(e).forEach(k => { if (e[k] && gearOwned(e[k])) o[k] = e[k]; }); return o; };
  function petGearBonus(id) {
    const b = { sta: 0, agi: 0, int: 0, str: 0 };
    Object.values(petEquipOf(id)).forEach(g => { const it = AR && AR.GEAR[g]; if (it) Object.keys(it.bonus).forEach(k => { b[k] += it.bonus[k]; }); });
    return b;
  }
  // Das Kätzchen ist anfangs schwächer und wächst bis zum 21. Tag zur vollen Stärke heran
  const petStats = () => {
    const id = currentPet(), p = AR && AR.derivePet ? AR.derivePet(id, petAllocOf(id), playerLevel(), mealsFedToday() * MEAL_HP_PCT, petGearBonus(id)) : null;
    const f = petGrow(id).f;
    return p && f < 1 ? { ...p, maxHp: Math.round(p.maxHp * f), dmg: p.dmg * f, grow: petGrow(id) } : p;
  };
  // Gefährte mit angelegter Ausrüstung als Bild
  function petArt(id, size) {
    const g = window.qbRaw && window.qbRaw('pet', id);
    if (!g) return ico('item', id, size);
    const d = window.qbPetDress ? window.qbPetDress(id, petEquipOf(id)) : { back: '', front: '' };
    return `<svg class="qbi" viewBox="${g.vb}" width="${size}" height="${size}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.back}${g.s}${d.front}</svg>`;
  }
  if (HO && CH) { // eigener Charakter im Zimmer: stehend, nachts schlafend (im Bett nur der Kopf)
    HO.meArt = (asleep) => ({ vb: CH.VB.room, s: CH.draw(lookOf(), { asleep, gems: beltGems() }) + (asleep ? '<text class="zzz" x="96" y="40">z</text><text class="zzz b" x="108" y="24">z</text>' : '') });
    HO.meHead = () => ({ vb: CH.VB.head, s: CH.head(lookOf(), true) });
  }
  if (HO) HO.petSize = (ref) => petGrow(ref).f; // Kätzchen ist kleiner (house.js)
  if (HO) HO.vaseArt = () => ({ vb: '0 0 60 60', s: vaseSvg(weekSlots()) });
  if (HO) HO.petDress = (ref) => window.qbPetDress ? window.qbPetDress(ref, petEquipOf(ref)) : { back: '', front: '' };
  const petPortrait = (id, size) => petImg(id) ? `<img src="${petImg(id)}" alt="">` : petArt(id, Math.round(size * 0.7));
  function hunger() {
    if (!mealsOn()) return null;
    const hr = new Date().getHours();
    if (hr >= 22 || hr < 6) return { id: 'rest', label: 'ruht sich aus' };
    const last = alive('meals').reduce((m, x) => Math.max(m, x.ts || 0), 0);
    const h = last ? (now() - last) / 3600000 : Infinity;
    return h < 3 ? { id: 'full', label: 'satt' } : h < 5 ? { id: 'ok', label: 'zufrieden' } : { id: 'hungry', label: 'hungrig' };
  }
  const lastBattle = () => alive('battles').reduce((m, b) => Math.max(m, b.ts || 0), 0);
  const cooldownLeft = () => Math.max(0, lastBattle() + FIGHT_COOLDOWN - now());
  const fmtCd = (ms) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + pad(s % 60); };
  const setSettings = (patch) => { state.settings = { ...state.settings, ...patch, updatedAt: now() }; commit(); };

  // Eigene Texte über den Charakter und die Gefährten (je Tier einer)
  const BIO_MAX = 400;
  const bioOf = (pid) => String((pid ? (state.settings.petBio || {})[pid] : state.settings.charBio) || '');
  const bioText = (pid) => bioOf(pid) ? `<div class="bio">${esc(bioOf(pid))}</div>` : '';
  function bioDialog(pid) {
    openModal(`<h3>${pid ? 'Mein Gefährte' : 'Über meinen Charakter'}</h3>
      ${pid ? `<label class="field"><span class="lbl">Name</span><input type="text" id="pet-name" maxlength="${PET_NAME_MAX}" value="${esc(petOwnName(pid))}" placeholder="${esc(ITEM_BY_ID[pid].n)}" autocomplete="off"></label><span class="lbl">Über deinen Gefährten</span>` : ''}
      <textarea id="bio" rows="6" maxlength="${BIO_MAX}" aria-label="Beschreibung" placeholder="${pid ? 'Woher kennt ihr euch? Was mag dein Gefährte am liebsten?' : 'Woher kommst du? Was macht dich aus? Wovon träumst du?'}">${esc(bioOf(pid))}</textarea>
      <div class="actions"><button class="btn secondary" data-m="cancel">Abbrechen</button><button class="btn" data-m="ok">Speichern</button></div>`, (el) => {
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      el.querySelector('[data-m=ok]').onclick = () => {
        const text = el.querySelector('#bio').value.trim().slice(0, BIO_MAX);
        const name = pid ? el.querySelector('#pet-name').value.trim().slice(0, PET_NAME_MAX) : '';
        closeModal();
        setSettings(pid ? { petBio: { ...(state.settings.petBio || {}), [pid]: text }, petNames: { ...(state.settings.petNames || {}), [pid]: name } } : { charBio: text });
      };
    });
  }
  function aboutCards() {
    const c = charOf(), lvl = playerLevel(), pid = currentPet(), pt = AR && AR.PET_TYPES[pid], img = safeImg(state.settings.charImg);
    const edit = (id) => `<button class="linkbtn small" data-action="bio" data-id="${id}">${id ? 'Name und Text ändern' : bioOf(id) ? 'Text ändern' : 'Etwas darüber schreiben'}</button>`;
    return `<h2 class="section">Mein Charakter</h2><div class="card charcard"><div class="char-top">
        <div class="portrait ${c ? 'cls-' + c.cls : ''}">${img ? `<img src="${img}" alt="">` : avatarIcon(myAvatar(), 72)}</div>
        <div class="grow"><div class="char-name">${esc(state.settings.name || defaultName())}</div>
          <div class="muted small">${c ? clsName(c.cls) + ' · ' : ''}Level ${lvl} · ${esc(titleFor(lvl))}</div></div></div>${bioText('')}${edit('')}</div>
      <h2 class="section">Mein Gefährte</h2>${petHere() ? '' : petWait()}<div class="card charcard" ${petHere() ? '' : 'hidden'}><div class="char-top">
        <div class="portrait pet">${petPortrait(pid, 84)}</div>
        <div class="grow"><div class="char-name">${esc(petName(pid))}</div>${pt ? `<div class="muted small">${pt.title} · Level ${lvl}</div><div class="muted small">${pt.desc}</div>` : ''}</div></div>
        ${ownedPets().length > 1 ? `<div class="pets">${ownedPets().map(id => `<button class="pet ${id === pid ? 'on' : ''}" data-action="pet" data-pet="${id}" aria-label="${esc(petName(id))}">${petArt(id, 40)}</button>`).join('')}</div>` : ''}
        ${bioText(pid)}${edit(pid)}</div>`;
  }

  function payMeal(slot) {
    const id = today() + '-' + slot;
    const m = state.meals[id];
    if (m && !m.deleted) return;
    if (totals().coins < MEAL_PAY_COST) { toast('Noch nicht genug Münzen', `Dafür braucht es ${MEAL_PAY_COST} 🪙`); return; }
    put('meals', { id, date: today(), slot, ts: now(), paid: true, cost: MEAL_PAY_COST });
    commit();
    toast('Ausgeglichen ✓', `Der Bonus gilt trotzdem. −${MEAL_PAY_COST} 🪙`);
  }

  const statRows = (stats, left, action, bonus) => AR.STATS.map(st => `<div class="statrow"><div class="grow"><b>${st.label}</b><div class="muted small">${st.hint}</div></div><b class="sv">${stats[st.id]}${bonus && bonus[st.id] ? ` <small class="buff">+${bonus[st.id]}</small>` : ''}</b><button class="btn small" data-action="${action}" data-stat="${st.id}" ${left ? '' : 'disabled'} aria-label="${st.label} erhöhen">+</button></div>`).join('');

  // Ausrüstung des Gefährten anlegen (in der Begleiter-Karte der Arena)
  function petGearSection(pet) {
    if (!AR.PET_GEAR_SLOTS) return '';
    const eq = petEquipOf(pet);
    return `<div class="petgear">` + AR.PET_GEAR_SLOTS.map(sl => {
      const cur = eq[sl.id] ? AR.GEAR[eq[sl.id]] : null;
      const owned = Object.values(AR.GEAR).filter(it => it.slot === sl.id && gearOwned(it.id));
      return `<div class="eqslot"><div class="eqhead"><span class="gplate sm ${cur ? 'r-' + cur.r : ''}">${cur ? ico('gear', cur.id, 36) : ''}</span>
        <div class="grow"><b>${sl.label}</b><div class="muted small">${cur ? esc(cur.name) + ' · ' + bonusText(cur.bonus) : 'noch nichts angelegt'}</div></div></div>
        ${owned.length ? `<div class="eqchips">${owned.map(it => `<button class="eqchip ${cur && cur.id === it.id ? 'on' : ''}" data-action="pet-equip" data-item="${it.id}" aria-label="${esc(it.name)}" title="${esc(it.name)}">${ico('gear', it.id, 30)}</button>`).join('')}</div>` : ''}</div>`;
    }).join('') + '<div class="hint">Halsband, Umhang und Kopfschmuck gibt es im Laden oder als Beute nach Siegen. Man sieht sie auch im Zimmer.</div></div>';
  }
  function gearSection() {
    const eq = equipOf();
    const slots = AR.GEAR_SLOTS.map(sl => {
      const cur = eq[sl.id] && gearOwned(eq[sl.id]) ? AR.GEAR[eq[sl.id]] : null;
      const owned = Object.values(AR.GEAR).filter(it => it.slot === sl.id && gearOwned(it.id));
      return `<div class="eqslot"><div class="eqhead"><span class="gplate sm ${cur ? 'r-' + cur.r : ''}">${cur ? ico('gear', cur.id, 36) : ''}</span>
        <div class="grow"><b>${sl.label}</b><div class="muted small">${cur ? esc(cur.name) + ' · ' + bonusText(cur.bonus) : 'noch nichts angelegt'}</div></div></div>
        ${owned.length ? `<div class="eqchips">${owned.map(it => `<button class="eqchip ${cur && cur.id === it.id ? 'on' : ''}" data-action="equip" data-item="${it.id}" aria-label="${esc(it.name)}" title="${esc(it.name)}">${ico('gear', it.id, 30)}</button>`).join('')}</div>` : ''}</div>`;
    }).join('');
    const sel = selectedPotion();
    const pots = Object.keys(AR.POTIONS).filter(id => potionCount(id) > 0);
    return `<h2 class="section">Ausrüstung</h2><div class="card">${slots}
      <div class="eqslot"><b>Trank für den nächsten Kampf</b>
        <div class="eqchips"><button class="eqchip txt ${sel ? '' : 'on'}" data-action="potion-pick" data-id="">keiner</button>${pots.map(id => `<button class="eqchip ${sel === id ? 'on' : ''}" data-action="potion-pick" data-id="${id}" aria-label="${esc(AR.POTIONS[id].name)}" title="${esc(AR.POTIONS[id].name)}">${ico('pot', id, 30)}<small>×${potionCount(id)}</small></button>`).join('')}</div>
        <div class="muted small">${sel ? esc(AR.POTIONS[sel].name) + ': ' + AR.POTIONS[sel].desc : (pots.length ? 'Wähle einen Trank, er wird im Kampf verbraucht.' : 'Tränke gibt es im Laden.')}</div></div>
      <div class="hint">Mehr Ausrüstung gibt es im Laden oder als Beute nach Siegen.</div></div>`;
  }

  function viewArena() {
    if (!AR) return '<div class="card empty">Die Arena konnte nicht geladen werden.</div>';
    const c = charOf();
    if (!c) {
      return `<div class="greeting"><h1>Arena</h1><p>Wähle deine Klasse. Du kannst sie später jederzeit wechseln.</p></div>` +
        Object.entries(AR.CLASSES).map(([id, k]) => `<div class="card"><div class="row"><span class="cls-ico">${ico('ui', 'c-' + id, 32)}</span><div class="grow"><b>${clsName(id)}</b><div class="muted small">${k.desc}</div><div class="muted small">${k.res.name} · ${k.ability.name}</div></div><button class="btn small" data-action="cls" data-cls="${id}">Wählen</button></div></div>`).join('');
    }
    const lvl = playerLevel(), ps = playerStats(), left = pointsLeft(c, lvl), k = AR.CLASSES[c.cls];
    const fed = mealsFedToday(), hg = hunger(), tokens = fightTokens();
    const img = safeImg(state.settings.charImg);
    const gb = gearBonus();
    const pets = ownedPets(), pet = currentPet(), pst = petStats(), ptype = AR.PET_TYPES[pet], pleft = petPointsLeft(pet);
    const buff = fed ? ` <em class="buff">+${Math.round(fed * MEAL_HP_PCT * 100)} % Mahlzeiten</em>` : '';
    return `<div class="greeting"><h1>Arena</h1></div>
      <div class="card charcard">
        <div class="char-top">
          <div class="portrait cls-${c.cls}">${img ? `<img src="${img}" alt="">` : avatarIcon(myAvatar(), 72)}</div>
          <div class="grow">
            <div class="char-name">${esc(state.settings.name || defaultName())}</div>
            <div class="muted small">${ico('ui', 'c-' + c.cls, 16)} ${clsName(c.cls)} · Level ${lvl}</div>
            <div class="small"><b>${ps.maxHp}</b> Lebenspunkte${buff}</div>
            ${hg ? `<div class="small muted">Du: ${hg.label}</div>` : ''}
            <div class="tokens">${ico('ui', 'arena', 14)} ${tokens} ${tokens === 1 ? 'Kampfmarke' : 'Kampfmarken'}</div>
          </div>
        </div>
        ${bioText('')}
        <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:12px">
          <label class="btn secondary small">Bild wählen<input type="file" accept="image/*" id="char-img" hidden></label>
          ${img ? '<button class="btn secondary small" data-action="img-del">Bild entfernen</button>' : ''}
          <button class="btn secondary small" data-action="cls-reset">Klasse wechseln</button>
        </div>
      </div>
      <h2 class="section">Werte <small>${left} ${left === 1 ? 'Punkt' : 'Punkte'} frei</small></h2>
      <div class="card">
        ${statRows(ps.stats, left, 'stat-up', gb)}
        <div class="muted small" style="margin-top:8px">Kritischer Treffer ab Würfelwurf ${ps.critMin} (W20) · Rüstung ${ps.ac} · ${ps.res.name}: ${ps.ability.name} kostet ${ps.ability.cost}</div>
        <div class="hint">Pro Level gibt es ${AR.POINTS_PER_LEVEL} Punkte. Du kannst sie jederzeit neu verteilen.</div>
        <button class="linkbtn small" data-action="stat-reset">Punkte zurücksetzen</button>
      </div>
      ${gearSection()}
      ${petHere() ? '' : '<h2 class="section">Begleiter</h2>' + petWait()}<div ${petHere() ? '' : 'hidden'}><h2 class="section">Begleiter <small>${pleft} ${pleft === 1 ? 'Punkt' : 'Punkte'} frei</small></h2>${pst && pst.grow ? `<div class="card small">🍼 Noch ${pst.grow.label}: wächst in ${pst.grow.next} ${pst.grow.next === 1 ? 'Tag' : 'Tagen'} weiter und wird stärker.</div>` : ''}
      <div class="card petcard">
        <div class="pets">${pets.map(id => `<button class="pet ${id === pet ? 'on' : ''}" data-action="pet" data-pet="${id}" aria-label="${esc(petName(id))}">${petArt(id, 40)}</button>`).join('')}</div>
        <div class="char-top" style="margin-top:12px">
          <div class="portrait pet">${petPortrait(pet, 84)}</div>
          <div class="grow">
            <div class="char-name">${esc(petName(pet))}</div>
            <div class="muted small">${ptype.title} · Level ${lvl}</div>
            <div class="small"><b>${pst.maxHp}</b> Lebenspunkte${buff}</div>
            ${hg ? `<div class="small muted">${hg.label}</div>` : ''}
            <div class="muted small">${ptype.desc}</div>
          </div>
        </div>
        ${bioText(pet)}
        <div style="margin-top:10px">${statRows(pst.stats, pleft, 'pet-stat-up', petGearBonus(pet))}</div>
        ${petGearSection(pet)}
        <div class="hint">Pro Level gibt es ${AR.PET_POINTS_PER_LEVEL} Punkte für den Begleiter. Er kämpft an deiner Seite${ptype.heal ? ' und heilt dich' : ''}.</div>
        <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:8px">
          <label class="btn secondary small">Bild wählen<input type="file" accept="image/*" id="pet-img" hidden></label>
          ${petImg(pet) ? '<button class="btn secondary small" data-action="pet-img-del">Bild entfernen</button>' : ''}
          <button class="linkbtn small" data-action="pet-stat-reset">Punkte zurücksetzen</button>
        </div>
      </div></div>
      ${dungeonSection(tokens)}
      <p class="hint center">Jede erledigte Quest gibt eine Kampfmarke, jeder Kampf kostet eine. ${tokens ? '' : 'Erledige eine Quest, dann geht es weiter. '}Verlieren kostet nichts.</p>`;
  }

  // -------------------------------------------------------------------
  //  Dungeon (seit v37): Etagen mit Räumen statt Arena-Stufen (dungeon.js).
  //  Fortschritt kommt aus den Kampf-Datensätzen: dg = 'Etage-Raum-Platz',
  //  Platz '0'…'2' Gegner, 'g' Raumwächter, 'b' Etagenboss, 'c' Truhe/Mimik.
  //  Geöffnete Truhen sind Datensätze in 'battles' mit chest: true (kosten keine Marke).
  // -------------------------------------------------------------------
  const DG = window.QB_DUNGEON || null;
  let dgSel = null; // gewählter Raum {f, r}; null = der aktuelle
  const dgKey = (f, r, s) => `${f}-${r}-${s}`;
  function dgWon() {
    const s = new Set();
    alive('battles').forEach(b => { if (b.dg && (b.win || b.chest)) s.add(b.dg); });
    return s;
  }
  const dgRoomDone = (won, f, r) => DG.room(f, r).slots.every(s => won.has(dgKey(f, r, s)));
  // Erster Raum, der noch nicht geschafft ist (alle beginnen vorn auf der Wiese)
  function dgPos(won) {
    for (let f = 0; f < DG.FLOORS.length; f++) for (let r = 0; r <= DG.ROOMS; r++) if (!dgRoomDone(won, f, r)) return { f, r };
    return { f: DG.FLOORS.length - 1, r: DG.ROOMS, all: true };
  }
  // Der angezeigte Raum: der gewählte, wenn er schon erreicht ist, sonst der aktuelle
  function dgCur(won, pos) {
    const s = dgSel;
    return s && (s.f < pos.f || (s.f === pos.f && s.r <= pos.r)) ? s : { f: pos.f, r: pos.r };
  }
  function dgChest(won, f, r) {
    const rm = DG.room(f, r);
    if (rm.boss) return won.has(dgKey(f, r, 'b')) ? 'open' : 'closed';
    if (!rm.chest) return '';
    return won.has(dgKey(f, r, 'c')) ? 'open' : 'closed';
  }
  // Warum eine Etage noch zu ist ('' = offen)
  function dgLock(f) {
    const F = DG.FLOORS[f], lvl = playerLevel();
    if (lvl < (F.minLevel || 0)) return `🔒 Diese Etage öffnet sich ab Level ${F.minLevel}. Noch ${F.minLevel - lvl} Level, jede Quest bringt dich näher.`;
    if (F.stage >= PET_STAGE && !petHere()) return '🐾 Hier geht es nur mit Gefährten. Dein Kätzchen kommt an deinem 7. Tag.';
    return '';
  }
  // Ausrüstung als Beute; preferNew: lieber etwas, das noch fehlt (große Truhe)
  function dropGear(pool, preferNew) {
    let ids = pool;
    if (preferNew) { const fresh = pool.filter(g => !gearOwned(g)); if (fresh.length) ids = fresh; }
    const gid = pick(ids), it = AR.GEAR[gid];
    if (gearOwned(gid)) return { id: gid, name: it.name, dup: true, extra: Math.round(it.price * 0.3) };
    put('gear', { id: gid, itemId: gid, ts: now(), cost: 0, source: 'drop' });
    return { id: gid, name: it.name, dup: false };
  }

  function startFight(slot) {
    const c = charOf();
    if (!c || !DG) return;
    const won = dgWon(), pos = dgPos(won), cur = dgCur(won, pos), { f, r } = cur, rm = DG.room(f, r);
    if (rm.slots.indexOf(slot) < 0 && !(slot === 'c' && rm.mimic)) return;
    const replay = dgRoomDone(won, f, r);
    if (fightTokens() <= 0) { toast('Erledige erst eine Quest', 'Jede erledigte Quest gibt eine Kampfmarke.'); return; }
    if (!replay) {
      const lock = dgLock(f);
      if (lock) { toast('Hier geht es noch nicht weiter', lock.replace(/^\S+ /, '')); return; }
      if (won.has(dgKey(f, r, slot))) return;
      if (slot === 'g' && rm.slots.some(s => s !== 'g' && !won.has(dgKey(f, r, s)))) { toast('Der Raumwächter wartet noch', 'Besiege erst die anderen Gegner im Raum.'); return; }
    }
    dgSel = cur;
    const mon = DG.mon(f, r, slot), F = DG.FLOORS[f];
    const pot = selectedPotion();
    const ps = playerStats(pot ? AR.POTIONS[pot].buff : null), pst = petHere() ? petStats() : null;
    const seed = Math.floor(Math.random() * 2147483647);
    const res = AR.simulate(ps, mon, seed, pst);
    let coins = res.win ? mon.coins : 0, loot = null, trophy = false;
    if (pot) {
      const rec = alive('potions').filter(p => p.potionId === pot && !p.usedTs).sort((a, b) => a.ts - b.ts)[0];
      if (rec) put('potions', { ...rec, usedTs: now() });
    }
    if (res.win) {
      trophy = Math.random() < AR.TROPHY_CHANCE;
      // Beute nur beim ersten Mal: große Truhe nach dem Etagenboss, Mimik bewacht ihre Beute selbst
      if ((slot === 'b' && !won.has(dgKey(f, r, 'b'))) || (slot === 'c' && !won.has(dgKey(f, r, 'c')))) {
        loot = dropGear(F.st.pool, slot === 'b');
        if (loot.dup) coins += loot.extra;
      }
    }
    put('battles', { id: uid(), ts: now(), mon: mon.id, win: res.win, coins, seed, dg: dgKey(f, r, slot), ...(pot ? { potion: pot } : {}), ...(loot ? { loot: loot.name } : {}), ...(trophy ? { trophy: true } : {}) });
    commit();
    fightModal(ps, mon, res, coins, pst, loot, pot, trophy);
    if (loot) eventQueue.push({ kind: 'gear', id: loot.id, extra: loot.extra });
    if (trophy) eventQueue.push({ kind: 'trophy', mon: mon.id });
  }

  // Truhe öffnen: kostet nichts, außer sie entpuppt sich als Truhenmimik
  function openChest() {
    if (!DG) return;
    const won = dgWon(), pos = dgPos(won), { f, r } = dgCur(won, pos), rm = DG.room(f, r), st = dgChest(won, f, r);
    if (!st) return;
    if (rm.boss) { toast(st === 'open' ? 'Die große Truhe ist leer' : 'Die große Truhe ist verschlossen', st === 'open' ? 'Ihre Beute hast du schon bekommen.' : 'Sie öffnet sich, wenn der Etagenboss besiegt ist.'); return; }
    if (st === 'open') { toast('Die Truhe ist leer', 'Ihre Beute hast du schon bekommen.'); return; }
    if (!dgRoomDone(won, f, r)) { toast('Die Truhe ist noch bewacht', 'Besiege erst alle Gegner im Raum.'); return; }
    if (rm.mimic) {
      if (fightTokens() <= 0) { toast('Die Truhe hat Zähne!', 'Komm mit einer Kampfmarke wieder, dann zeigst du ihr, wer hier die Beute holt.'); return; }
      toast('Die Truhe hat Zähne!', 'Eine Truhenmimik. Besiege sie, dann gehört die Beute dir.');
      startFight('c');
      return;
    }
    const F = DG.FLOORS[f], base = AR.MONSTERS[F.mons[0]].coins;
    let coins = base * 2, loot = null;
    if (Math.random() < DG.CHEST_CHANCE) { loot = dropGear(F.st.pool, false); if (loot.dup) coins += loot.extra; }
    else coins = base * 4;
    put('battles', { id: uid(), ts: now(), chest: true, dg: dgKey(f, r, 'c'), coins, ...(loot ? { loot: loot.name } : {}) });
    commit();
    toast('Truhe geöffnet', `+${coins} Münzen${loot && !loot.dup ? ' und ein Fund' : ''}.`);
    if (loot) eventQueue.push({ kind: 'gear', id: loot.id, extra: loot.extra });
    render();
    nextEvent();
  }

  // Abschnitt in der Arena: Karte der Etage und der gewählte Raum
  function dungeonSection(tokens) {
    if (!DG) return '<div class="card empty">Das Dungeon konnte nicht geladen werden.</div>';
    const won = dgWon(), pos = dgPos(won), cur = dgCur(won, pos), { f, r } = cur, F = DG.FLOORS[f], rm = DG.room(f, r);
    const rooms = [];
    for (let i = 0; i <= DG.ROOMS; i++) {
      const done = dgRoomDone(won, f, i), dead = {};
      DG.room(f, i).slots.forEach(s => { if (done || won.has(dgKey(f, i, s))) dead[s] = true; });
      rooms.push({ st: done ? 'done' : f === pos.f && i === pos.r ? 'now' : 'fog', dead, chest: dgChest(won, f, i) });
    }
    const doneCount = rooms.filter(x => x.st === 'done').length;
    const head = HO && HO.meHead ? HO.meHead() : null;
    const roomDone = rooms[r].st === 'done', lock = roomDone ? '' : dgLock(f);
    const pet = petHere() ? currentPet() : '';
    const info = {
      dead: rooms[r].dead, chest: rooms[r].chest,
      me: HO && HO.meArt ? HO.meArt(false) : null,
      pet: pet && window.qbRaw ? (() => { const g = window.qbRaw('pet', pet), d = HO.petDress ? HO.petDress(pet) : { back: '', front: '' }; return g ? { vb: g.vb, s: d.back + g.s + d.front } : null; })() : null,
      petSize: pet ? petGrow(pet).f : 1
    };
    const title = rm.boss ? `Etagenboss: ${DG.mon(f, r, 'b').name}` : `Raum ${r + 1}`;
    // Liste unter dem Raum: wer steht hier, was geht als Nächstes
    const enemiesLeft = rm.slots.filter(s => s !== 'g' && !won.has(dgKey(f, r, s))).length;
    const row = (slot) => {
      const m = DG.mon(f, r, slot), beaten = won.has(dgKey(f, r, slot));
      let btn;
      if (roomDone) btn = `<button class="btn small secondary" data-action="dg-fight" data-slot="${slot}" ${tokens ? '' : 'disabled'}>Nochmal</button>`;
      else if (beaten) btn = '<span class="dg-ok">✓ besiegt</span>';
      else if (slot === 'g' && enemiesLeft) btn = '<span class="muted small">kommt zuletzt</span>';
      else btn = `<button class="btn small" data-action="dg-fight" data-slot="${slot}" ${tokens && !lock ? '' : 'disabled'}>Kämpfen</button>`;
      return `<div class="row dg-row${beaten && !roomDone ? ' beaten' : ''}"><span class="mon-ico">${window.qbMon(m.id, 44, true)}</span>
        <div class="grow"><b>${m.crown || m.big ? '👑 ' : ''}${esc(m.name)}</b><div class="muted small">${m.role ? m.role + ' · ' : ''}${m.hp} Lebenspunkte · ${m.coins} Münzen</div></div>${btn}</div>`;
    };
    const chestRow = () => {
      const st = rooms[r].chest;
      if (!st) return '';
      const label = rm.boss ? 'Große Truhe' : 'Truhe';
      const txt = st === 'open' ? 'Geöffnet' : rm.boss ? 'Sichere Beute nach dem Sieg über den Boss' : roomDone ? 'Bereit zum Öffnen … oder hat sie Zähne?' : 'Wird frei, wenn der Raum geschafft ist';
      const btn = st === 'closed' && !rm.boss && roomDone ? '<button class="btn small" data-action="dg-chest">Öffnen</button>' : '';
      return `<div class="row dg-row"><span class="mon-ico">${DG.chestSvg(st === 'open', 38)}</span><div class="grow"><b>${label}</b><div class="muted small">${txt}</div></div>${btn}</div>`;
    };
    const isNow = f === pos.f && r === pos.r;
    const next = roomDone && !isNow && !pos.all ? `<button class="btn small" data-action="dg-now">Weiter: ${pos.r >= DG.ROOMS ? 'Etagenboss' : 'Raum ' + (pos.r + 1)}${pos.f !== f ? ` (${DG.FLOORS[pos.f].name})` : ''}</button>` : '';
    const sub = pos.all ? '🏆 Du hast das ganze Dungeon geschafft. Alle Räume kannst du weiter erneut spielen.'
      : roomDone ? 'Geschafft. Erneut kämpfen gibt Münzen und Trophäen.'
        : rm.boss ? 'Der Boss dieser Etage. Danach geht es eine Etage tiefer.'
          : enemiesLeft ? `Noch ${enemiesLeft} Gegner, dann der Raumwächter.` : 'Jetzt fehlt nur noch der Raumwächter.';
    return `<h2 class="section">Dungeon <small>Etage ${f + 1} von ${DG.FLOORS.length}</small></h2>
      <div class="card dg-mapcard">
        <div class="row dg-floor"><button class="btn small secondary" data-action="dg-floor" data-floor="${f - 1}" aria-label="Etage höher" ${f > 0 ? '' : 'disabled'}>‹</button>
          <div class="grow center"><b>${F.name}</b><div class="muted small">${doneCount}/${DG.ROOMS + 1} Räume · ab Level ${F.minLevel}${F.stage >= PET_STAGE ? ' · nur mit Gefährten' : ''}</div></div>
          <button class="btn small secondary" data-action="dg-floor" data-floor="${f + 1}" aria-label="Etage tiefer" ${f < pos.f ? '' : 'disabled'}>›</button></div>
        ${DG.mapSvg(f, rooms, r, head)}
        <div class="row" style="gap:8px;flex-wrap:wrap">${isNow ? '' : '<button class="btn small secondary" data-action="dg-now">Zum aktuellen Raum</button>'}<span class="muted small">Geschaffte Räume antippen zum erneut Spielen.</span></div>
      </div>
      <h2 class="section">${esc(title)}</h2>
      <div class="card dg-roomcard">
        <div class="dg-room">${DG.roomSvg(f, r, info)}</div>
        <p class="small">${sub}</p>
        ${lock ? `<p class="small">${lock}</p>` : ''}
        ${rm.slots.map(row).join('')}${chestRow()}
        ${next ? `<div class="row" style="margin-top:10px">${next}</div>` : ''}
      </div>`;
  }

  function fightLine(e, mon, pname) {
    if (e.heal != null) return `${pname} heilt dich um ${e.heal}.`;
    if (e.who === 'm') {
      const tgt = e.tgt === 'c' ? pname : 'dich';
      if (e.fumble) return `${mon.name} würfelt eine 1 und stolpert.`;
      if (!e.hit) return `${mon.name} würfelt ${e.roll} – verfehlt ${tgt}.`;
      return `${mon.name} würfelt ${e.roll} – ${e.crit ? 'kritisch! ' : ''}${e.dmg} Schaden an ${tgt}.${e.down ? ' ' + pname + ' ist erschöpft und ruht sich aus.' : ''}`;
    }
    const who = e.who === 'c' ? pname : 'Du';
    const verb = e.who === 'c' ? 'würfelt' : 'würfelst';
    if (e.fumble) return `${who} ${verb} eine 1 – Patzer, das passiert.`;
    if (!e.hit) return `${who} ${verb} ${e.roll} – daneben.`;
    return `${e.ability ? e.ability + '! ' : ''}${who} ${verb} ${e.roll} – ${e.crit ? 'KRITISCHER TREFFER! ' : 'Treffer. '}${e.dmg} Schaden.`;
  }

  function fightModal(ps, mon, r, coins, pst, loot, pot, trophy) {
    const img = safeImg(state.settings.charImg);
    const pid = currentPet(), pname = petName(pid);
    openModal(`<div class="fight">
        <div class="fgroup">
          <div class="fcol"><div class="portrait small cls-${ps.cls}">${img ? `<img src="${img}" alt="">` : myAvatar() === 'look' ? avatarIcon('look', 56) : ico('ui', 'c-' + ps.cls, 36)}</div><b>${esc(state.settings.name || 'Du')}</b>
            <div class="hpbar"><div id="f-php" style="width:100%"></div></div><small id="f-phpt">${ps.maxHp} / ${ps.maxHp}</small></div>
          ${pst ? `<div class="fcol"><div class="portrait small pet">${petPortrait(pid, 56)}</div><b>${esc(pname)}</b>
            <div class="hpbar c"><div id="f-chp" style="width:100%"></div></div><small id="f-chpt">${pst.maxHp} / ${pst.maxHp}</small></div>` : ''}
        </div>
        <div class="vs">gegen</div>
        <div class="fcol"><div class="mon-ico big">${window.qbMon ? window.qbMon(mon.id, 84) : ''}</div><b>${mon.crown || mon.big ? '👑 ' : ''}${mon.name}</b>${mon.role && mon.role !== mon.name ? `<small class="muted">${mon.role}</small>` : ''}
          <div class="hpbar m"><div id="f-mhp" style="width:100%"></div></div><small id="f-mhpt">${mon.hp} / ${mon.hp}</small></div>
      </div>
      <div class="d20wrap"><svg id="f-d20" width="84" height="84" viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,4 91,27 91,73 50,96 9,73 9,27" fill="#e0a93b" stroke="#120a05" stroke-width="4" stroke-linejoin="round"/><path d="M50 4L9 73H91Z M9 27H91 M9 73L50 96L91 73" fill="#ffd36a" stroke="#120a05" stroke-width="2.5" stroke-linejoin="round"/><text id="f-d20t" x="50" y="62" text-anchor="middle" font-family="Fraunces,Georgia,serif" font-weight="800" font-size="30" fill="#3b2616">20</text></svg></div>
      <div class="flog" id="f-log" aria-live="polite"></div>
      <div class="actions"><button class="btn secondary" id="f-skip">Überspringen</button><button class="btn" id="f-done" hidden>Weiter</button></div>`, (el) => {
      const log = el.querySelector('#f-log');
      let i = 0;
      if (pot) { const pl = document.createElement('div'); pl.className = 'ln p'; pl.innerHTML = `<span class="die">+</span><span>${esc('Du trinkst ' + AR.POTIONS[pot].name + '.')}</span>`; log.appendChild(pl); }
      const apply = (e) => {
        el.querySelector('#f-php').style.width = Math.round(e.php / ps.maxHp * 100) + '%';
        el.querySelector('#f-mhp').style.width = Math.round(e.mhp / mon.hp * 100) + '%';
        el.querySelector('#f-phpt').textContent = e.php + ' / ' + ps.maxHp;
        el.querySelector('#f-mhpt').textContent = e.mhp + ' / ' + mon.hp;
        if (pst) {
          el.querySelector('#f-chp').style.width = Math.round(e.chp / pst.maxHp * 100) + '%';
          el.querySelector('#f-chpt').textContent = e.chp + ' / ' + pst.maxHp;
        }
        const d20 = el.querySelector('#f-d20');
        el.querySelector('#f-d20t').textContent = e.heal != null ? '+' + e.heal : e.roll;
        d20.classList.remove('roll'); void d20.getBoundingClientRect(); d20.classList.add('roll');
        const ln = document.createElement('div');
        ln.className = 'ln ' + (e.who === 'm' ? 'm' : 'p') + (e.crit ? ' crit' : '');
        ln.innerHTML = `<span class="die">${e.heal != null ? '+' + e.heal : e.roll}</span><span>${esc(fightLine(e, mon, pname))}</span>`;
        log.appendChild(ln);
        log.scrollTop = log.scrollHeight;
      };
      const finish = () => {
        clearInterval(fightTimer);
        const end = document.createElement('div');
        end.className = 'ln end';
        end.textContent = r.win ? `Sieg! ${mon.name} gibt auf.${coins ? ' +' + coins + ' Münzen' : ''}`
          : r.timeout ? 'Der Kampf ist zu lang geworden, beide ziehen sich zurück. Nichts geht verloren.'
          : 'Diesmal hat es nicht gereicht. Dein Charakter ruht sich aus, nichts geht verloren.';
        log.appendChild(end);
        if (loot) {
          const lt = document.createElement('div');
          lt.className = 'ln loot';
          lt.textContent = loot.dup ? `Beute: ${loot.name} (schon vorhanden, +${loot.extra} Münzen)` : `Beute: ${loot.name}! Du findest es in der Ausrüstung.`;
          log.appendChild(lt);
        }
        if (trophy) {
          const tr = document.createElement('div');
          tr.className = 'ln loot';
          tr.innerHTML = `${ico('tro', mon.id, 36)}<span>${esc('Trophäe: ' + AR.TROPHIES[mon.id].n + '! Du findest sie in der Sammlung.')}</span>`;
          log.appendChild(tr);
        }
        log.scrollTop = log.scrollHeight;
        el.querySelector('#f-skip').hidden = true;
        el.querySelector('#f-done').hidden = false;
      };
      el.querySelector('#f-done').onclick = () => { clearInterval(fightTimer); closeModal(); };
      el.querySelector('#f-skip').onclick = () => { while (i < r.events.length) apply(r.events[i++]); finish(); };
      clearInterval(fightTimer);
      fightTimer = setInterval(() => {
        if (!document.body.contains(log)) { clearInterval(fightTimer); return; }
        if (i >= r.events.length) { finish(); return; }
        apply(r.events[i++]);
      }, 800);
    });
  }

  // Bild einpassen: verschieben und zoomen, Ergebnis wird quadratisch zugeschnitten
  function imageEditor(file, outSize, onSave) {
    if (!file || !/^image\//.test(file.type)) return;
    const fr = new FileReader();
    fr.onerror = () => toast('Das Bild konnte nicht gelesen werden');
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => toast('Das Bild konnte nicht gelesen werden');
      im.onload = () => cropDialog(im, outSize, onSave);
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function cropDialog(im, outSize, onSave) {
    const V = 240;
    const s0 = V / Math.min(im.width, im.height);
    let zoom = 1, ox = (V - im.width * s0) / 2, oy = (V - im.height * s0) / 2;
    const clamp = () => {
      const sc = s0 * zoom;
      ox = Math.min(0, Math.max(V - im.width * sc, ox));
      oy = Math.min(0, Math.max(V - im.height * sc, oy));
    };
    openModal(`<h3>Bild einpassen</h3>
      <div class="crop"><canvas id="crop-cv" width="${V}" height="${V}"></canvas></div>
      <label class="field"><span class="lbl">Zoom</span><input type="range" id="crop-zoom" min="1" max="4" step="0.01" value="1"></label>
      <p class="hint">Mit Finger oder Maus verschieben, mit dem Regler vergrößern. Der helle Kreis zeigt den sichtbaren Ausschnitt.</p>
      <div class="actions"><button type="button" class="btn secondary" id="crop-cancel">Abbrechen</button><button type="button" class="btn" id="crop-ok">Speichern</button></div>`, (el) => {
      const cv = el.querySelector('#crop-cv'), ctx = cv.getContext('2d');
      const draw = () => { ctx.clearRect(0, 0, V, V); const sc = s0 * zoom; ctx.drawImage(im, ox, oy, im.width * sc, im.height * sc); };
      clamp(); draw();
      let drag = null;
      cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const k = V / cv.getBoundingClientRect().width;
        ox += (e.clientX - drag.x) * k; oy += (e.clientY - drag.y) * k;
        drag = { x: e.clientX, y: e.clientY };
        clamp(); draw();
      });
      const end = () => { drag = null; };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
      el.querySelector('#crop-zoom').addEventListener('input', (e) => {
        const old = s0 * zoom, ix = (V / 2 - ox) / old, iy = (V / 2 - oy) / old;
        zoom = parseFloat(e.target.value);
        const sc = s0 * zoom;
        ox = V / 2 - ix * sc; oy = V / 2 - iy * sc;
        clamp(); draw();
      });
      el.querySelector('#crop-cancel').onclick = closeModal;
      el.querySelector('#crop-ok').onclick = () => {
        const out = document.createElement('canvas');
        out.width = out.height = outSize;
        const f = outSize / V, sc = s0 * zoom;
        out.getContext('2d').drawImage(im, ox * f, oy * f, im.width * sc * f, im.height * sc * f);
        closeModal();
        onSave(out.toDataURL('image/jpeg', 0.82));
        toast('Bild gespeichert ✓');
      };
    });
  }

  function medDialog() {
    const d = new Date();
    openModal(`<h3>Wann hast du sie genommen?</h3>
      <form id="med-form">
        <label class="field"><span class="lbl">Uhrzeit</span><input type="time" name="time" value="${pad(d.getHours())}:${pad(d.getMinutes())}" required></label>
        <p class="hint">Du kannst die Zeit ändern, falls du es erst später einträgst. Gespeichert wird nur, dass und wann du sie genommen hast.</p>
        <div class="actions"><button type="button" class="btn secondary" data-m="cancel">Abbrechen</button><button type="submit" class="btn">Speichern</button></div>
      </form>`, (el) => {
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      el.querySelector('form').onsubmit = (e) => {
        e.preventDefault();
        const [h, m] = String(new FormData(e.target).get('time')).split(':').map(Number);
        const when = new Date(); when.setHours(h, m, 0, 0);
        if (when.getTime() > now()) when.setDate(when.getDate() - 1); // Uhrzeit liegt in der Zukunft: gestern
        put('meds', { id: uid(), ts: when.getTime() });
        closeModal(); commit();
        toast('Eingetragen ✓', `XP-Bonus ×${fmtMult(MED_FACTOR)} für 24 Stunden`);
      };
    });
  }
  function optionsCard() {
    return `<h2 class="section">Zusatzfunktionen</h2><div class="card">
      <label class="switch"><input type="checkbox" id="p-meals" ${mealsOn() ? 'checked' : ''}><span>Mahlzeiten-Punkte auf „Heute“</span></label>
      <label class="switch"><input type="checkbox" id="p-drinks" ${drinksOn() ? 'checked' : ''}><span>Trinken eintragen und Pflanzen wachsen lassen</span></label>
      <label class="switch"><input type="checkbox" id="p-pay" ${state.settings.mealPayEnabled ? 'checked' : ''}><span>Mahlzeiten mit ${MEAL_PAY_COST} Münzen ausgleichen können (der Bonus gilt dann trotzdem)</span></label>
      <label class="switch"><input type="checkbox" id="p-meds" ${medsOn() ? 'checked' : ''}><span>XP-Bonus ×${fmtMult(MED_FACTOR)} nach der Einnahme von Medikamenten</span></label>
      <span class="lbl" style="display:block;margin-top:8px">Belohnung für Tage mit allen Dailies</span>
      <div class="chips">${[['gem', '💎 Edelsteine'], ['vase', '🌷 Blumenvase'], ['both', 'Beides']].map(([k, l]) => `<button class="chipbtn ${dayReward() === k ? 'active' : ''}" data-action="day-reward" data-id="${k}">${l}</button>`).join('')}</div>
      <label class="switch"><input type="checkbox" id="p-autodiff" ${autoDiffOn() ? 'checked' : ''}><span>Schwierigkeit automatisch vorschlagen (fragt nach dem Erledigen kurz „Wie war's?“)</span></label>
      <p class="hint">Alles lässt sich jederzeit ein- und ausschalten. Wenn etwas mal ausfällt, kostet das nichts.</p>
      <label class="field" style="margin-top:14px"><span class="lbl">Mein Tag endet um</span>
        <select id="p-daystart">${DAY_STARTS.map(h => `<option value="${h}" ${dayStart() === h ? 'selected' : ''}>${h ? h + ' Uhr nachts' : 'Mitternacht'}</option>`).join('')}</select></label>
      <p class="hint">Was du davor abhakst, zählt noch zum Tag davor. Praktisch, wenn es abends mal später wird.</p></div>`;
  }

  // -------------------------------------------------------------------
  //  Erinnerungen per Push. Gesendet wird von der Supabase-Funktion „erinnerungen“
  //  (Ordner supabase/), die alle 5 Minuten schaut, was dran ist. Die Uhrzeiten
  //  liegen in settings.push und gelten für alle Geräte, ob ein Gerät etwas
  //  bekommt, entscheidet es selbst (Tabelle push_subs). An Ruhetagen bleibt es still.
  // -------------------------------------------------------------------
  const PUSH_KEY = CFG.vapidPublicKey || '';
  const PUSH_DEFAULT = { morningOn: false, morning: '08:30', dailiesOn: false, dailies: '18:00', drinkOn: false, drinkEvery: 2, drinkFrom: '09:00', drinkTo: '20:00', reviewOn: true };
  const pushCfg = () => ({ ...PUSH_DEFAULT, ...(state.settings.push || {}) });
  // Abstand der Trinkerinnerung in Minuten. drinkEvery (2 oder 3 Stunden) stammt aus v22 bis v32.
  const DRINK_MIN = 15;
  const drinkMins = (c) => Math.max(DRINK_MIN, c.drinkMins || (c.drinkEvery === 3 ? 180 : 120));
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const pushTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin'; } catch { return 'Europe/Berlin'; } };
  let appVersion = ''; // wird beim Start aus dem Offline-Speicher gelesen
  let pushDevice = location.protocol === 'https:' && 'serviceWorker' in navigator ? null : false; // ist dieses Gerät angemeldet? null = noch nicht geprüft
  // Merkt sich pro Gerät, für welches Konto Erinnerungen gewünscht sind. Verliert das Gerät
  // seine Anmeldung (kommt beim iPhone vor), meldet pushHeal es beim Öffnen wieder an.
  const PUSH_WANT = 'questbuch.push';
  let pushLost = false, pushHealAt = 0;
  let pushBusy = false;
  const b64uToBytes = (s) => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  async function pushSub() {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? reg.pushManager.getSubscription() : null;
  }
  async function pushCheck() {
    if (!pushSupported()) { pushDevice = false; return; }
    try { pushDevice = !!(await pushSub()); } catch { pushDevice = false; }
    if (tab === 'profile' && !modalOpen) render();
  }
  async function pushRegister(sub) {
    const j = sub.toJSON();
    const { error } = await sync.client.from('push_subs').upsert({ endpoint: j.endpoint, user_id: sync.session.user.id, p256dh: j.keys.p256dh, auth: j.keys.auth, updated_at: new Date().toISOString() }, { onConflict: 'endpoint' });
    if (error) throw error;
    lsSet(PUSH_WANT, sync.session.user.id);
    pushDevice = true; pushLost = false;
  }
  const pushSubscribe = (reg) => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(PUSH_KEY) });
  async function pushHeal() {
    if (!PUSH_KEY || !pushSupported() || pushBusy || !sync.client || !sync.session || sync.session.user.id !== owner || now() - pushHealAt < 6 * 3600000) return;
    const who = owner, wanted = lsGet(PUSH_WANT) === who;
    pushBusy = true;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return;
      let sub = await reg.pushManager.getSubscription();
      if (!sub && !wanted) { pushHealAt = now(); return; } // hier waren nie welche an
      if (sub) {
        // Kennt der Server das Gerät noch? Er entfernt es, wenn die Anmeldung abgelaufen ist.
        const { data, error } = await sync.client.from('push_subs').select('endpoint').eq('endpoint', sub.endpoint);
        if (error) return; // offline, später noch einmal
        pushHealAt = now();
        if (data && data.length) { lsSet(PUSH_WANT, who); pushDevice = true; pushLost = false; return; }
        await sub.unsubscribe();
        sub = null;
        lsSet(PUSH_WANT, who);
      }
      pushHealAt = now();
      pushDevice = false; pushLost = true; // gilt, falls das Gerät es nicht ohne Antippen erlaubt
      if (Notification.permission !== 'granted') return;
      await navigator.serviceWorker.ready;
      sub = await pushSubscribe(reg);
      if (owner !== who || !sync.session) { await sub.unsubscribe(); return; }
      await pushRegister(sub);
    } catch (err) { console.warn('Erinnerungen konnten nicht erneuert werden', err); }
    finally { pushBusy = false; if (!modalOpen && ['today', 'profile'].includes(tab)) render(); }
  }
  const pushLostCard = () => !pushLost || !sync.session ? '' : `<div class="card banner small">🔔 Deine Erinnerungen sind auf diesem Gerät ausgegangen.
    <div class="row" style="gap:8px; margin-top:8px; flex-wrap:wrap"><button class="btn small" data-action="push-on">Wieder einschalten</button><button class="btn secondary small" data-action="push-forget">Aus lassen</button></div></div>`;
  async function pushOn() {
    if (!sync.client || !sync.session) { toast('Erst anmelden', 'Erinnerungen brauchen die Anmeldung unter „Synchronisation“.'); return; }
    if (pushBusy) return;
    pushBusy = true;
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('Keine Erlaubnis', 'Du kannst Mitteilungen in den Einstellungen des Geräts erlauben.'); return; }
      const reg = await navigator.serviceWorker.ready;
      await pushRegister((await reg.pushManager.getSubscription()) || await pushSubscribe(reg));
      setSettings({ push: { ...pushCfg(), tz: pushTz() } });
      toast('Erinnerungen sind an 🔔', 'Stell unten ein, woran du erinnert werden möchtest.');
    } catch (err) {
      console.error(err);
      toast('Hat nicht geklappt', 'Bist du online? Versuch es gleich noch einmal.');
    } finally { pushBusy = false; render(); }
  }
  async function pushOff(quiet) {
    try {
      const sub = await pushSub();
      if (sub) {
        if (sync.client && sync.session) await sync.client.from('push_subs').delete().eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
      pushDevice = false; pushLost = false;
      lsSet(PUSH_WANT, '');
      if (!quiet) { toast('Erinnerungen auf diesem Gerät aus'); render(); }
    } catch (err) { console.error(err); if (!quiet) toast('Hat nicht geklappt', 'Versuch es gleich noch einmal.'); }
  }
  async function pushTest() {
    if (!sync.client || !sync.session) return;
    const { data, error } = await sync.client.functions.invoke('erinnerungen', { body: { test: true } });
    if (error || !data || !data.sent) toast('Test nicht angekommen', 'Ist die Supabase-Funktion schon eingerichtet? Siehe PUSH-EINRICHTUNG.md.');
    else toast('Test gesendet', 'Gleich sollte eine Mitteilung erscheinen.');
  }
  function pushCard() {
    if (!SYNC_ENABLED) return '';
    let html = `<h2 class="section">Erinnerungen</h2><div class="card">`;
    if (!PUSH_KEY) return html + `<p class="small muted" style="margin:0">Noch nicht eingerichtet. Die Schritte stehen in <code>PUSH-EINRICHTUNG.md</code>.</p></div>`;
    if (!pushSupported()) return html + `<p class="small muted" style="margin:0">Dieses Gerät kann hier keine Mitteilungen empfangen. Auf dem iPhone und iPad geht es, wenn das Questbuch über <b>Teilen → Zum Home-Bildschirm</b> installiert ist und von dort geöffnet wird (ab iOS 16.4).</p></div>`;
    const c = pushCfg(), t = (id, v) => `<input type="time" id="${id}" value="${esc(v)}" class="timein">`;
    html += pushDevice
      ? `<div class="row" style="gap:8px; flex-wrap:wrap"><div class="grow small">🔔 Auf diesem Gerät an</div>
          <button class="btn secondary small" data-action="push-test">Test senden</button><button class="btn secondary small" data-action="push-off">Ausschalten</button></div>`
      : pushDevice === null ? '<p class="small muted" style="margin-top:0">Einen Moment, wird geprüft …</p>'
      : `<p class="small" style="margin-top:0">Sanfte Erinnerungen, wenn du magst. Jedes Gerät entscheidet selbst, ob es welche bekommt.</p>
          <button class="btn small" data-action="push-on" ${sync.session ? '' : 'disabled'}>Auf diesem Gerät einschalten</button>${sync.session ? '' : '<p class="hint">Dafür musst du unten unter „Synchronisation“ angemeldet sein.</p>'}`;
    const num = (id, max, step, val, label) => `<select id="${id}" aria-label="${label}">${Array.from({ length: max / step + 1 }, (_, i) => i * step).map(n => `<option ${n === val ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    html += `<div class="pushopts">
      <label class="switch"><input type="checkbox" id="pu-morningOn" ${c.morningOn ? 'checked' : ''}><span>Morgengruß für den Tagesplan um ${t('pu-morning', c.morning)}</span></label>
      <label class="switch"><input type="checkbox" id="pu-dailiesOn" ${c.dailiesOn ? 'checked' : ''}><span>Offene Dailies um ${t('pu-dailies', c.dailies)}</span></label>
      ${drinksOn() ? `<label class="switch"><input type="checkbox" id="pu-drinkOn" ${c.drinkOn ? 'checked' : ''}><span>Ans Trinken erinnern, alle ${num('pu-drinkH', 12, 1, Math.floor(drinkMins(c) / 60), 'Stunden')} Std. ${num('pu-drinkM', 55, 5, drinkMins(c) % 60, 'Minuten')} Min. von ${t('pu-drinkFrom', c.drinkFrom)} bis ${t('pu-drinkTo', c.drinkTo)}</span></label>` : ''}
      <label class="switch"><input type="checkbox" id="pu-reviewOn" ${c.reviewOn ? 'checked' : ''}><span>Wochenrückblick sonntags um 18 Uhr</span></label>
      <p class="hint">Uhrzeiten für einzelne Quests stellst du in der Quest ein. Erinnert wird nur an Offenes, an Ruhetagen bleibt es ganz still. Gilt für alle Geräte, auf denen Erinnerungen an sind.</p></div></div>`;
    return html;
  }
  function pushSave() {
    const v = (id) => { const el = $('#' + id); return el ? (el.type === 'checkbox' ? el.checked : el.value) : undefined; };
    const c = pushCfg(), n = { ...c, tz: pushTz() };
    ['morningOn', 'dailiesOn', 'drinkOn', 'reviewOn'].forEach(k => { const x = v('pu-' + k); if (x !== undefined) n[k] = x; });
    ['morning', 'dailies', 'drinkFrom', 'drinkTo'].forEach(k => { const x = v('pu-' + k); if (x) n[k] = x; });
    const h = v('pu-drinkH'), m = v('pu-drinkM');
    if (h !== undefined) {
      n.drinkMins = Math.max(DRINK_MIN, Number(h) * 60 + Number(m));
      if (Number(h) * 60 + Number(m) < DRINK_MIN) toast(`Kürzer als ${DRINK_MIN} Minuten geht nicht`, `Ich habe ${DRINK_MIN} Minuten eingestellt.`);
    }
    setSettings({ push: n });
  }

  // -------------------------------------------------------------------
  //  Abgeleitete Werte: Erfahrung, Level, Münzen, Serien
  // -------------------------------------------------------------------
  function totals() {
    // Nach einem Neuanfang zählt nur, was danach kam. Die älteren Einträge bleiben erhalten.
    const from = state.settings.freshFrom || 0;
    const sum = (k, f) => alive(k).reduce((a, x) => a + ((x.ts || 0) >= from ? x[f] || 0 : 0), 0);
    const comps = alive('completions');
    const xp = sum('completions', 'xp');
    const fromWeek = from ? weekKey(new Date(from)) : '';
    const earned = sum('completions', 'coins') + sum('achievements', 'bonus') + sum('battles', 'coins') + fullWeeks().filter(w => w >= fromWeek).length * WEEK_BONUS; // volle Wochen (alle Dailies Mo–So)
    const spent = ['purchases', 'meals', 'gear', 'potions', 'furniture'].reduce((a, k) => a + sum(k, 'cost'), 0);
    return { xp, coins: Math.max(0, earned - spent), comps };
  }
  // Levelkurve: seit v36 braucht jedes Level 75 XP mehr als das davor (Level n → n+1: 75·n XP).
  // XP von vor CURVE_FROM zählen nach der alten Kurve (75, dann je 25 mehr), damit erreichte
  // Level erhalten bleiben. Danach geht es vom erreichten Stand mit der neuen Kurve weiter.
  const CURVE_FROM = new Date(2026, 11, 30).getTime();
  const oldNeed = (level) => 50 + 25 * level;
  const newNeed = (level) => 75 * level;
  function xpBeforeCurve() {
    const from = state.settings.freshFrom || 0;
    return alive('completions').reduce((a, c) => a + ((c.ts || 0) >= from && (c.ts || 0) < CURVE_FROM ? c.xp || 0 : 0), 0);
  }
  function levelInfo(xp) {
    const pre = Math.min(xp, xpBeforeCurve());
    let level = 1, into = pre, need = oldNeed(1);
    while (into >= need) { into -= need; level++; need = oldNeed(level); }
    into += xp - pre; need = newNeed(level);
    while (into >= need) { into -= need; level++; need = newNeed(level); }
    return { level, into, need, pct: into / need };
  }
  function titleFor(level) {
    const i = { f: 1, m: 2, n: 3 }[gender()];
    let t = TITLES[0][i];
    for (const row of TITLES) if (level >= row[0]) t = row[i];
    return t;
  }
  function activeDays() {
    const set = new Set(alive('completions').map(c => c.date));
    alive('restDays').forEach(r => set.add(r.id));
    return set;
  }
  function streaks() {
    const days = activeDays();
    let cur = 0;
    const d = dayNow();
    if (!days.has(dateKey(d))) d.setDate(d.getDate() - 1); // heute zählt erst, wenn etwas passiert ist
    while (days.has(dateKey(d))) { cur++; d.setDate(d.getDate() - 1); }
    let best = 0, run = 0, prev = null;
    for (const k of [...days].sort()) {
      run = (prev && dayDiff(prev, k) === 1) ? run + 1 : 1;
      best = Math.max(best, run); prev = k;
    }
    return { cur, best: Math.max(best, cur) };
  }
  function computeStats() {
    const { xp } = totals(), comps = totals().comps.filter(c => !c.token); // Nachgetragenes zählt nicht für Erfolge
    const st = streaks();
    const count = (k) => comps.reduce((m, c) => { m[c[k]] = (m[c[k]] || 0) + 1; return m; }, {});
    const perDay = count('date');
    const drops = alive('drops');
    return {
      total: comps.length, xp, level: levelInfo(xp).level,
      src: count('source'), type: count('type'), diff: count('difficulty'),
      streak: st.cur, best: st.best, rest: alive('restDays').length,
      early: comps.some(c => new Date(c.ts).getHours() < 9),
      maxDay: Math.max(0, ...Object.values(perDay)),
      days: Object.keys(perDay).length,
      uniqueItems: new Set(drops.map(d => d.itemId)).size,
      totalItems: drops.length,
      legendary: drops.filter(d => ITEM_BY_ID[d.itemId]?.r === 'legendary').length,
      purchases: alive('purchases').length
    };
  }

  // -------------------------------------------------------------------
  //  Quest-Logik
  // -------------------------------------------------------------------
  const compsFor = (qid) => alive('completions').filter(c => c.questId === qid);
  function isDone(q) {
    const cs = compsFor(q.id);
    if (q.type === 'daily') return cs.some(c => c.date === today());
    if (q.type === 'weekly') return perWeek(q) > 1 ? cs.some(c => c.date === today()) : cs.some(c => c.week === weekKey());
    return cs.length > 0;
  }
  // „x-mal pro Woche“ (nur wöchentliche Quests): ohne perWeek gilt einmal
  function perWeek(q) { return q.type === 'weekly' && q.perWeek > 1 ? Math.min(7, q.perWeek) : 1; }
  function weekCount(q) { return compsFor(q.id).filter(c => c.week === weekKey()).length; }
  // -------------------------------------------------------------------
  //  Automatische Schwierigkeit (Profil → Zusatzfunktionen, standardmäßig aus).
  //  Grundlage: die kurze Nachfrage nach dem Erledigen (feel: -1 leichter, 0 passte,
  //  1 schwerer, an der Erledigung gespeichert) und wie oft eine Quest liegen bleibt.
  //  Die App ändert nie selbst etwas, sie schlägt nur vor. „Nein“ ruht 14 Tage.
  // -------------------------------------------------------------------
  const autoDiffOn = () => !!state.settings.autoDiff;
  const DIFF_ASK_PAUSE = 14 * 86400000;
  function diffHint(q) {
    const i = DIFF_ORDER.indexOf(DIFF[q.difficulty] ? q.difficulty : 'easy');
    const feels = compsFor(q.id).filter(c => typeof c.feel === 'number' && c.difficulty === q.difficulty)
      .sort((a, b) => b.ts - a.ts).slice(0, 3).map(c => c.feel);
    let dir = 0, why = '';
    if (feels.length >= 2) {
      const avg = feels.reduce((a, b) => a + b, 0) / feels.length;
      if (avg >= 0.6) { dir = 1; why = 'Du hast sie zuletzt als schwerer empfunden.'; }
      else if (avg <= -0.6) { dir = -1; why = 'Du hast sie zuletzt als leichter empfunden.'; }
    }
    // Liegen geblieben: Daily an weniger als 40 % ihrer Tage in den letzten 14 Tagen erledigt (Ruhetage zählen nicht)
    if (!dir && q.type === 'daily' && now() - (q.createdAt || now()) > 14 * 86400000) {
      let dueN = 0, doneN = 0;
      const doneDays = new Set(compsFor(q.id).map(c => c.date));
      for (let k = 1; k <= 14; k++) {
        const d = dayNow(); d.setDate(d.getDate() - k);
        const key = dateKey(d), rest = state.restDays[key] && !state.restDays[key].deleted;
        const days = q.weekdays && q.weekdays.length ? q.weekdays : [1, 2, 3, 4, 5, 6, 7];
        if (rest || !days.includes(weekday(d))) continue;
        dueN++; if (doneDays.has(key)) doneN++;
      }
      if (dueN >= 5 && doneN / dueN < 0.4) { dir = 1; why = 'Sie bleibt oft liegen. Vielleicht kostet sie mehr Kraft, als es aussieht.'; }
    }
    // Einmalige Quest, die seit über zwei Wochen offen ist
    if (!dir && q.type === 'once' && !isDone(q) && now() - (q.createdAt || now()) > 14 * 86400000) {
      dir = 1; why = 'Sie wartet schon über zwei Wochen. Das spricht dafür, dass sie schwer ist.';
    }
    const to = DIFF_ORDER[i + dir];
    if (!dir || !to) return null;
    const ask = q.diffAsk;
    if (ask && ask.to === to && now() - ask.ts < DIFF_ASK_PAUSE) return null; // kürzlich abgelehnt
    return { to, why };
  }
  function diffSuggestionCard() {
    if (!autoDiffOn()) return '';
    for (const q of alive('quests')) {
      const h = diffHint(q);
      if (!h) continue;
      return `<div class="card diffsugg"><div class="small muted">💡 Vorschlag</div>
        <div>„${esc(q.title)}“ auf <b>${diffIcon(h.to)} ${DIFF[h.to].label}</b> stellen?</div>
        <div class="hint">${esc(h.why)} Es zählt, wie es sich für dich anfühlt.</div>
        <div class="row" style="gap:8px;margin-top:8px"><button class="btn small" data-action="diff-yes" data-id="${q.id}" data-to="${h.to}">Ja, ändern</button>
        <button class="btn secondary small" data-action="diff-no" data-id="${q.id}" data-to="${h.to}">Nein, passt so</button></div></div>`;
    }
    return '';
  }
  // Nach dem Erledigen: kurze, überspringbare Frage, verschwindet nach ein paar Sekunden
  function askFeel(cid) {
    if (!autoDiffOn()) return;
    document.querySelectorAll('.feelbar').forEach(x => x.remove());
    const bar = document.createElement('div');
    bar.className = 'updatebar feelbar';
    bar.innerHTML = '<span>Wie war\'s?</span>' + [[-1, 'leichter'], [0, 'passte'], [1, 'schwerer']]
      .map(([v, l]) => `<button class="btn secondary small" data-v="${v}">${l}</button>`).join('');
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const c = state.completions[cid];
      if (c && !c.deleted) { put('completions', { ...c, feel: Number(b.dataset.v) }); commit(); }
      bar.remove();
    });
    document.body.appendChild(bar);
    setTimeout(() => bar.remove(), 9000);
  }

  // -------------------------------------------------------------------
  //  Wochenrückblick: sonntags ab 18 Uhr als Karte auf „Heute“ (bis zum Tageswechsel).
  //  Alles wird aus den Datensätzen der Woche berechnet, gespeichert wird nur,
  //  dass er gesehen wurde (settings.reviewSeen = Wochenschlüssel).
  // -------------------------------------------------------------------
  const DAY_NAMES = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  function weekReview(wk = weekKey()) {
    const inWeek = (key) => { const d = dayDiff(wk, key); return d >= 0 && d < 7; };
    const comps = alive('completions').filter(c => c.week === wk);
    const perDay = [0, 0, 0, 0, 0, 0, 0];
    comps.forEach(c => { perDay[weekday(parseKey(c.date)) - 1]++; });
    const best = Math.max(...perDay);
    const tsWeek = (ts) => ts && inWeek(dateKey(new Date(ts)));
    return {
      n: comps.length,
      xp: comps.reduce((a, c) => a + (c.xp || 0), 0),
      coins: comps.reduce((a, c) => a + (c.coins || 0), 0),
      days: perDay.filter(Boolean).length,
      bestDay: best ? DAY_NAMES[perDay.indexOf(best)] : '',
      best,
      hard: comps.filter(c => c.difficulty === 'hard' || c.difficulty === 'epic').length,
      goals: comps.filter(c => c.goal).length,
      finds: alive('drops').filter(d => tsWeek(d.ts)).map(d => ITEM_BY_ID[d.itemId]).filter(Boolean),
      achs: ACHIEVEMENTS.filter(a => state.achievements[a.id] && !state.achievements[a.id].deleted && tsWeek(state.achievements[a.id].ts)),
      rest: Object.keys(state.restDays).filter(k => !state.restDays[k].deleted && inWeek(k)).length,
      drinks: drinksOn() ? alive('drinks').filter(x => inWeek(x.date)).length : 0
    };
  }
  const reviewTime = () => weekday() === 7 && (new Date().getHours() >= 18 || new Date().getHours() < dayStart());
  function reviewCard() {
    if (!reviewTime() || state.settings.reviewSeen === weekKey()) return '';
    const r = weekReview();
    return `<div class="card banner"><b>📖 Dein Wochenrückblick ist da</b>
      <div class="small muted">${r.n ? `${r.n} ${r.n === 1 ? 'Quest' : 'Quests'} in dieser Woche. Magst du kurz zurückschauen?` : 'Eine ruhige Woche. Magst du trotzdem kurz zurückschauen?'}</div>
      <button class="btn small" data-action="review" style="margin-top:8px">Ansehen</button></div>`;
  }
  function showReview(wk = weekKey()) {
    const r = weekReview(wk);
    const line = (icon, text) => `<li><span>${icon}</span><span>${text}</span></li>`;
    let items = '';
    if (r.n) {
      items += line('✅', `<b>${r.n}</b> ${r.n === 1 ? 'Quest' : 'Quests'} geschafft, an <b>${r.days}</b> ${r.days === 1 ? 'Tag' : 'Tagen'}`);
      items += line('⭐', `<b>${r.xp}</b> XP und <b>${r.coins}</b> Münzen`);
      if (r.best > 1) items += line('🌟', `Dein stärkster Tag war der <b>${r.bestDay}</b> mit ${r.best} Quests`);
      if (r.hard) items += line('⚔️', `${r.hard} davon ${r.hard === 1 ? 'war' : 'waren'} schwer oder episch. Mutig!`);
      if (r.goals) items += line('🎯', `${r.goals} ${r.goals === 1 ? 'Wochenziel' : 'Wochenziele'} erreicht`);
    }
    if (r.finds.length) items += line('🎁', `Gefunden: ${r.finds.slice(0, 5).map(i => esc(i.n)).join(', ')}${r.finds.length > 5 ? ' und mehr' : ''}`);
    if (r.achs.length) items += line('🏆', `Neue Erfolge: ${r.achs.map(a => esc(a.n)).join(', ')}`);
    if (r.drinks) items += line('💧', `${r.drinks}-mal getrunken. Deine Pflanze dankt es dir.`);
    if (r.rest) items += line('🌙', `${r.rest} ${r.rest === 1 ? 'Ruhetag' : 'Ruhetage'} genommen. Gut, dass du auf dich achtest.`);
    const intro = r.n >= 10 ? 'Was für eine Woche!' : r.n >= 3 ? 'Schau mal, was du geschafft hast.' : r.n ? 'Jeder Schritt zählt, auch die kleinen.' : 'Diese Woche war ruhig. Auch das ist okay, Ausruhen gehört dazu.';
    openModal(`<div class="celebrate"><span class="big">📖</span><h3>Deine Woche</h3><p>${intro}</p></div>
      ${items ? `<ul class="reviewlist">${items}</ul>` : ''}
      <p class="center muted small">Nächste Woche geht es weiter, ganz in deinem Tempo. 💜</p>
      <div class="actions"><button class="btn" data-m="ok">Schließen</button></div>`, (el) => {
      el.querySelector('[data-m=ok]').onclick = () => { closeModal(); if (wk === weekKey()) setSettings({ reviewSeen: wk }); };
    });
  }

  function isDueToday(q) {
    if (q.type !== 'daily') return true;
    const days = (q.weekdays && q.weekdays.length) ? q.weekdays : [1, 2, 3, 4, 5, 6, 7];
    return days.includes(weekday());
  }
  // Kleine Schritte: Merkhilfe in der Quest, ohne eigene XP. Ein Haken gilt für
  // den Zeitraum in doneFor (Tag, Woche oder einmalig) und ist danach wieder offen.
  const STEP_MAX = 8;
  const stepsOf = (q) => Array.isArray(q.steps) ? q.steps : [];
  const stepPeriod = (q) => q.type === 'daily' || perWeek(q) > 1 ? today() : q.type === 'weekly' ? weekKey() : 'once';
  const stepDone = (q, s) => s.doneFor === stepPeriod(q);
  function toggleStep(qid, sid) {
    const q = state.quests[qid];
    if (!q || q.deleted || !stepsOf(q).some(s => s.id === sid)) return;
    const steps = stepsOf(q).map(s => s.id === sid ? { ...s, doneFor: stepDone(q, s) ? '' : stepPeriod(q) } : s);
    const next = put('quests', { ...q, steps });
    commit();
    if (steps.find(s => s.id === sid).doneFor && steps.every(s => stepDone(next, s))) toast('Alle Schritte geschafft ✨', 'Jetzt kannst du die Quest abhaken.');
  }
  // Text (ein Schritt pro Zeile) → Schritte; unveränderte Zeilen behalten ihren Haken
  function parseSteps(text, old) {
    const rest = [...old];
    return text.split('\n').map(l => l.trim().slice(0, 80)).filter(Boolean).slice(0, STEP_MAX).map(l => {
      const i = rest.findIndex(s => s.text === l);
      return i >= 0 ? rest.splice(i, 1)[0] : { id: uid(), text: l, doneFor: '' };
    });
  }

  function rollItem(weights) {
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let r = Math.random() * total, rarity = 'common';
    for (const [k, w] of Object.entries(weights)) { if (r < w) { rarity = k; break; } r -= w; }
    return pick(ITEMS.filter(i => i.r === rarity));
  }

  function completeQuest(qid) {
    const q = state.quests[qid];
    if (!q || q.deleted || isDone(q)) return;
    const before = levelInfo(totals().xp).level;
    const d = DIFF[q.difficulty] || DIFF.easy;
    const ts = now();
    const mult = medMult(ts);
    const c = {
      id: uid(), questId: q.id, title: q.title, difficulty: q.difficulty, source: q.source,
      type: q.type, date: today(), week: weekKey(), ts, xp: Math.round(d.xp * mult), coins: d.coins
    };
    if (mult > 1) c.mult = mult;
    const events = [];
    // „x-mal pro Woche“: Beim Erreichen des Wochenziels gibt es XP und Münzen noch einmal obendrauf
    if (perWeek(q) > 1 && weekCount(q) === perWeek(q) - 1) {
      c.goal = true; c.xp += Math.round(d.xp * mult); c.coins += d.coins;
      setTimeout(() => toast('🎯 Wochenziel erreicht!', `„${q.title}“ ${perWeek(q)}× geschafft. Der Bonus ist schon drin.`), 2600);
    }
    if (Math.random() < (DROP_CHANCE[q.difficulty] ?? 0.1)) {
      const item = rollItem(RARITY_WEIGHTS[q.difficulty] || RARITY_WEIGHTS.easy);
      const drop = put('drops', { id: uid(), itemId: item.id, ts, reason: 'quest', completionId: c.id });
      c.dropId = drop.id;
      events.push({ kind: 'item', item });
    }
    // Manchmal liegt ein Möbelstück dabei, das noch fehlt
    if (HO && Math.random() < (DROP_CHANCE[q.difficulty] ?? 0.1) * FURN_SHARE) {
      const open = Object.values(HO.FURN).filter(x => furnCount(x.id) === 0);
      const weights = { common: 6, rare: 3, epic: 1 };
      const pot = open.flatMap(x => Array(weights[x.r]).fill(x));
      if (pot.length) {
        const it = pick(pot);
        c.furnId = put('furniture', { id: uid(), itemId: it.id, ts, cost: 0, source: 'quest' }).id;
        events.push({ kind: 'furn', furn: it });
      }
    }
    // Und manchmal ein Kleidungsstück aus dem Laden, das noch fehlt
    if (CH && Math.random() < (DROP_CHANCE[q.difficulty] ?? 0.1) * WEAR_SHARE) {
      const open = shopWear().filter(w => !gearOwned(wearKey(w.slot, w.p.id)));
      if (open.length) {
        const w = pick(open), k = wearKey(w.slot, w.p.id);
        put('gear', { id: k, itemId: k, ts, cost: 0, source: 'quest' });
        c.wearId = k;
        events.push({ kind: 'wear', slot: w.slot, part: w.p });
      }
    }
    const wasFull = fullDays().has(c.date), weekBefore = weekSlots().filter(s => s === 'full').length;
    put('completions', c);
    if (q.type === 'daily' && !wasFull && fullDays().has(c.date)) {
      const wk = weekSlots().filter(s => s === 'full').length;
      setTimeout(() => toast(wk === 7 && weekBefore === 6 ? `🏆 Volle Woche! +${WEEK_BONUS} 🪙` : `${gemOn() ? '💎' : '🌷'} Alle Dailies geschafft!`, `${gemOn() ? 'Ein neuer Edelstein im Gürtel' : 'Eine neue Blume in der Vase'}${gemOn() && vaseOn() ? ' und eine Blume in der Vase' : ''}. ${wk}/7 diese Woche.`), 2400);
    }
    const after = levelInfo(totals().xp).level;
    for (let L = before + 1; L <= after; L++) {
      const lid = 'L' + L + (state.settings.freshFrom ? '-' + state.settings.freshFrom : ''); // nach einem Neuanfang gibt es die Geschenke wieder
      const lr = state.levelRewards[lid];
      let item = null;
      if (!lr || lr.deleted) {
        item = rollItem(RARITY_WEIGHTS.level);
        const drop = put('drops', { id: uid(), itemId: item.id, ts, reason: 'level' });
        put('levelRewards', { id: lid, level: L, dropId: drop.id });
      }
      events.unshift({ kind: 'level', level: L, item });
    }
    events.push(...checkAchievements());
    if (arenaIntroDue()) events.push({ kind: 'arena' });
    else setTimeout(fightBar, 1500);
    commit();
    toast(`+${c.xp} XP${mult > 1 ? ' (×' + fmtMult(mult) + ')' : ''} · +${c.coins} 🪙`, pick(PRAISE) + (charOf() ? ' · +1 Kampfmarke' : ''));
    if (events.length) queueEvents(events);
    setTimeout(() => askFeel(c.id), 700);
  }

  // Die Erledigung, die gerade als Haken an der Quest zu sehen ist
  const currentComp = (q) => compsFor(q.id)
    .filter(c => q.type === 'daily' || perWeek(q) > 1 ? c.date === today() : q.type === 'weekly' ? c.week === weekKey() : true)
    .sort((a, b) => b.ts - a.ts)[0];

  // -------------------------------------------------------------------
  //  Fotos zu erledigten Quests. Im Zustand steht nur der Eintrag (photos),
  //  das Bild liegt auf dem Gerät (photos.js) und mit Konto zusätzlich im
  //  privaten Supabase-Speicher unter <Konto-ID>/<Foto-ID>.jpg.
  // -------------------------------------------------------------------
  const PH = window.QB_PHOTO, PHOTO_BUCKET = 'quest-fotos', PHOTO_MAX = 3;
  const photosOf = (cid) => alive('photos').filter(p => p.compId === cid).sort((a, b) => a.ts - b.ts);
  const photoUrls = new Map(); // Foto-ID → Objekt-URL, gilt für die geöffnete App
  const photoPath = (id) => `${owner}/${id}.jpg`;
  const photoImg = (id) => {
    const u = photoUrls.get(id);
    if (!u) setTimeout(fillPhotos, 0);
    return `<img ${u ? `src="${u}"` : `data-photo="${esc(id)}"`} alt="">`;
  };
  const photoLoads = new Map();
  function photoUrl(id) {
    if (photoUrls.has(id)) return Promise.resolve(photoUrls.get(id));
    if (!photoLoads.has(id)) photoLoads.set(id, (async () => {
      const who = owner;
      let blob = await PH.load(id).catch(() => null);
      if (!blob && sync.client && sync.session && sync.session.user.id === who) {
        const { data } = await sync.client.storage.from(PHOTO_BUCKET).download(photoPath(id));
        if (data) { blob = data; PH.save(id, blob).catch(() => {}); }
      }
      if (!blob || owner !== who) return null;
      const u = URL.createObjectURL(blob);
      photoUrls.set(id, u);
      return u;
    })().catch(() => null).finally(() => photoLoads.delete(id)));
    return photoLoads.get(id);
  }
  function fillPhotos() {
    document.querySelectorAll('img[data-photo]').forEach(async (im) => {
      const id = im.dataset.photo;
      im.removeAttribute('data-photo');
      const u = await photoUrl(id);
      if (u) im.src = u; else im.replaceWith(Object.assign(document.createElement('span'), { className: 'nophoto', textContent: '📷', title: 'Gerade nicht erreichbar' }));
    });
  }
  let photoInput = null; // hängt außerhalb der Ansicht, damit ein Neuzeichnen die Auswahl nicht abbricht
  function pickPhoto(cid, then) {
    if (!PH || !state.completions[cid]) return;
    if (photosOf(cid).length >= PHOTO_MAX) { toast(`Hier sind schon ${PHOTO_MAX} Fotos`, 'Lösche eins, wenn du es austauschen magst.'); return; }
    if (photoInput) photoInput.remove();
    photoInput = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true, id: 'photo-file' });
    const who = owner;
    photoInput.onchange = async () => {
      const f = photoInput.files[0];
      if (!f) return;
      let blob;
      try { blob = await PH.shrink(f); } catch { toast('Das Bild konnte nicht gelesen werden'); return; }
      const c = state.completions[cid], id = uid();
      if (owner !== who || !c || c.deleted) return;
      try { await PH.save(id, blob); } catch { toast('Das Foto konnte nicht gespeichert werden', 'Vielleicht ist der Speicher auf dem Gerät voll.'); return; }
      if (owner !== who) { PH.drop(id).catch(() => {}); return; }
      photoUrls.set(id, URL.createObjectURL(blob));
      put('photos', { id, compId: cid, questId: c.questId, title: c.title, date: c.date, ts: now() });
      commit();
      toast('Foto gespeichert 📷', 'Du findest es auch im Questbuch.');
      if (then) then();
    };
    document.body.appendChild(photoInput);
    photoInput.click();
  }
  function removePhoto(id) {
    remove('photos', id);
    PH.drop(id).catch(() => {});
    const u = photoUrls.get(id);
    if (u) { URL.revokeObjectURL(u); photoUrls.delete(id); }
  }
  function showPhoto(id, back) {
    const p = state.photos[id];
    if (!p || p.deleted) return;
    openModal(`<h3>${esc(p.title)}</h3><p class="muted small" style="margin-top:0">${fmtDay(p.date)}</p>
      <div class="bigphoto">${photoImg(id)}</div>
      <div class="actions"><button class="btn secondary" data-m="del">Löschen</button><button class="btn" data-m="ok">${back ? 'Zurück' : 'Schließen'}</button></div>`, (el) => {
      el.querySelector('[data-m=ok]').onclick = back || closeModal;
      el.querySelector('[data-m=del]').onclick = () => confirmDialog('Dieses Foto löschen? Es verschwindet auf allen deinen Geräten.', 'Löschen', () => { removePhoto(id); commit(); if (back) back(); }, true);
    });
  }
  // Hochladen, was noch fehlt, und Gelöschtes auch im Online-Speicher entfernen.
  // up und gone zählen updatedAt nur um 1 weiter, damit eine Löschung auf einem anderen Gerät immer gewinnt.
  let photoBusy = false, photoPause = 0, photoError = false;
  async function photoSync() {
    if (!PH || photoBusy || now() < photoPause || !sync.session || sync.session.user.id !== owner) return;
    const who = owner, box = sync.client.storage.from(PHOTO_BUCKET);
    const mark = (id, key) => {
      const p = state.photos[id];
      if (owner !== who || !p) return;
      state.photos[id] = { ...p, [key]: true, updatedAt: (p.updatedAt || 0) + 1 };
      saveLocal(); scheduleSync();
    };
    photoBusy = true;
    try {
      for (const p of Object.values(state.photos)) {
        if (owner !== who) return;
        if (p.deleted && !p.gone) {
          PH.drop(p.id).catch(() => {});
          const { error } = await box.remove([`${who}/${p.id}.jpg`]);
          if (error) throw error;
          mark(p.id, 'gone');
        } else if (!p.deleted && !p.up) {
          const blob = await PH.load(p.id).catch(() => null);
          if (!blob) continue; // liegt auf dem Gerät, das es aufgenommen hat
          const { error } = await box.upload(`${who}/${p.id}.jpg`, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
          if (error && !/exist|duplicate/i.test(error.message || '')) throw error;
          mark(p.id, 'up');
        }
      }
      photoError = false;
    } catch (err) {
      console.warn('Fotos konnten nicht abgeglichen werden', err);
      photoError = true;
      photoPause = now() + 5 * 60000; // nicht jede Minute neu versuchen
    } finally { photoBusy = false; }
  }

  // Hinweis auf die Arena: beim ersten Mal als Fenster, danach höchstens einmal am Tag als kleine Leiste.
  // Wer schon gekämpft hat, bekommt das Fenster nicht mehr.
  const FIGHT_HINT = 'questbuch.fighthint';
  const arenaIntroDue = () => !!AR && isOpen('arena') && !state.settings.fightHint && !alive('battles').length;
  const openArena = () => { tab = 'arena'; render(); window.scrollTo(0, 0); };
  function fightBar(tries = 40) {
    const key = owner + '|' + today();
    if (!AR || !isOpen('arena') || !charOf() || tab === 'arena' || !fightTokens() || lsGet(FIGHT_HINT) === key) return;
    if (modalOpen || eventQueue.length || document.querySelector('.updatebar')) { if (tries) setTimeout(() => fightBar(tries - 1), 1000); return; }
    lsSet(FIGHT_HINT, key);
    const n = fightTokens(), bar = document.createElement('div');
    bar.className = 'updatebar fightbar';
    bar.innerHTML = `<span>⚔️ ${n === 1 ? 'Eine Kampfmarke wartet' : n + ' Kampfmarken warten'} auf dich.</span><button class="btn small" data-go="1">Zur Arena</button><button class="barx" aria-label="Schließen">✕</button>`;
    bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; bar.remove(); if (b.dataset.go) openArena(); });
    document.body.appendChild(bar);
    setTimeout(() => bar.remove(), 12000);
  }

  function undoQuest(qid) {
    const q = state.quests[qid];
    if (!q) return;
    const c = currentComp(q);
    if (!c) return;
    photosOf(c.id).forEach(p => removePhoto(p.id));
    remove('completions', c.id);
    if (c.dropId) remove('drops', c.dropId);
    if (c.furnId) remove('furniture', c.furnId);
    if (c.wearId) remove('gear', c.wearId);
    commit();
    toast('Rückgängig gemacht');
  }

  function toggleRestDay() {
    const t = today();
    const r = state.restDays[t];
    if (r && !r.deleted) {
      remove('restDays', t);
      commit();
      toast('Ruhetag aufgehoben');
    } else {
      put('restDays', { id: t, ts: now() });
      const ev = checkAchievements();
      commit();
      toast('Ruhetag 🌙', 'Ausruhen ist auch Fortschritt. Deine Serie bleibt.');
      if (ev.length) queueEvents(ev);
    }
  }

  function checkAchievements() {
    const s = computeStats();
    const ev = [];
    for (const a of ACHIEVEMENTS) {
      const ex = state.achievements[a.id];
      if (ex && !ex.deleted) continue;
      if (a.c(s)) {
        put('achievements', { id: a.id, ts: now(), bonus: ACH_BONUS });
        ev.push({ kind: 'ach', ach: a });
      }
    }
    return ev;
  }

  function buyReward(rid) {
    const r = state.rewards[rid];
    if (!r || r.deleted) return;
    const { coins } = totals();
    if (coins < r.cost) { toast(`Noch ${r.cost - coins} 🪙 bis dahin`, 'Du schaffst das!'); return; }
    confirmDialog(`„${r.title}“ für ${r.cost} 🪙 einlösen?`, 'Einlösen', () => {
      put('purchases', { id: uid(), rewardId: r.id, title: r.title, emoji: r.emoji, cost: r.cost, ts: now() });
      const ev = checkAchievements();
      commit();
      queueEvents([{ kind: 'reward', reward: r }, ...ev]);
    });
  }

  // -------------------------------------------------------------------
  //  Oberfläche
  // -------------------------------------------------------------------
  let tab = 'today';
  let questFilter = 'all';
  let collectionView = 'home';

  function render() {
    if (tab !== 'profile') charEdit = false;
    if (houseDrag) { renderHero(); return; } // nicht mitten im Ziehen neu zeichnen
    if (!tabOpen(tab)) tab = 'today';
    document.querySelectorAll('#tabs button').forEach(b => { b.hidden = !tabOpen(b.dataset.tab); });
    renderHero();
    const v = $('#view');
    const fn = { today: viewToday, quests: viewQuests, arena: viewArena, rewards: viewRewards, collection: viewCollection, profile: viewProfile }[tab];
    v.innerHTML = fn();
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    const marks = AR && charOf() ? fightTokens() : 0, at = document.querySelector('#tabs [data-tab=arena]');
    if (marks) { at.dataset.n = marks > 9 ? '9+' : marks; at.setAttribute('aria-label', `Arena, ${marks} ${marks === 1 ? 'Kampfmarke' : 'Kampfmarken'}`); }
    else { delete at.dataset.n; at.removeAttribute('aria-label'); }
    $('#fab').classList.toggle('hidden', !['today', 'quests'].includes(tab));
  }

  function syncBadge() {
    if (!SYNC_ENABLED) return `<span class="sync-dot" title="Nur auf diesem Gerät">${ico('ui', 'device', 18) || '📱'}</span>`;
    if (!sync.session) return `<span class="sync-dot" title="Nicht angemeldet">${ico('ui', 'cloud-off', 18) || '☁️✕'}</span>`;
    const m = ico('ui', { ok: 'cloud-ok', busy: 'cloud-busy', offline: 'cloud-warn' }[sync.status] || 'cloud', 18) || ({ ok: '☁️✓', busy: '☁️…', offline: '☁️⚠︎' }[sync.status] || '☁️');
    return `<span class="sync-dot" title="Synchronisation">${m}</span>`;
  }

  function renderHero() {
    const { xp, coins } = totals();
    const li = levelInfo(xp);
    const st = streaks();
    const name = state.settings.name || defaultName();
    const boost = medBoost();
    const boostPill = boost ? `<div class="boost-pill">${ico('ui', 'self', 14)} XP ×${fmtMult(boost.factor)} · noch ${boost.hours} h</div>` : '';
    $('#hero').innerHTML = `
      <div class="hero${boost ? ' boosted' : ''}">
        <div class="avatar">${heroAvatar()}</div>
        <div class="info">
          <div class="row1"><span class="name">${esc(name)}</span><span class="lvl">Level ${li.level} · ${esc(titleFor(li.level))}</span></div>
          <div class="xpbar"><div style="width:${Math.round(li.pct * 100)}%"></div></div>
          <div class="row2">
            <span class="${boost ? 'xp-boost-num' : ''}">${ico('ui', 'xp', 15) || '⭐'} ${li.into}/${li.need} XP${boost ? ' <em>×' + fmtMult(boost.factor) + '</em>' : ''}</span>
            <span>${ico('ui', 'coin', 15) || '🪙'} ${coins}</span>
            <span>${ico('ui', 'streak', 15) || '🔥'} ${st.cur} ${st.cur === 1 ? 'Tag' : 'Tage'}</span>
            ${syncBadge()}
          </div>
          ${boostPill}
        </div>
      </div>`;
  }

  function questRow(q, opts = {}) {
    const done = opts.done ?? isDone(q);
    const d = DIFF[q.difficulty] || DIFF.easy;
    const s = SOURCES[q.source] || SOURCES.self;
    let extra = '';
    if (opts.manage) {
      if (q.type === 'daily') {
        const wd = (q.weekdays && q.weekdays.length && q.weekdays.length < 7) ? q.weekdays.map(i => WEEKDAYS[i - 1]).join(' ') : 'jeden Tag';
        extra = `<span class="badge">🔁 ${wd}</span>`;
      } else if (q.type === 'weekly') extra = `<span class="badge">📅 ${perWeek(q)}× pro Woche</span>`;
      if (q.remind && q.remind.time) extra += `<span class="badge">🔔 ${q.type === 'weekly' && perWeek(q) === 1 ?WEEKDAYS[(q.remind.day || 1) - 1] + ' ' : q.type === 'once' && q.remind.date ? fmtDate(q.remind.date) + ', ' : ''}${esc(q.remind.time)}</span>`;
      if (stepsOf(q).length) extra += `<span class="badge">👣 ${stepsOf(q).length} ${stepsOf(q).length === 1 ? 'Schritt' : 'Schritte'}</span>`;
    }
    if (!opts.manage && perWeek(q) > 1) {
      const n = weekCount(q), goal = perWeek(q);
      extra += `<span class="badge">${n >= goal ? '🎯' : '📅'} ${n}/${goal} diese Woche</span>`;
    }
    if (q.type === 'once' && q.due && !done) {
      const diff = dayDiff(today(), q.due);
      const txt = diff === 0 ? 'heute' : diff === 1 ? 'morgen' : diff < 0 ? `geplant für ${fmtDate(q.due)}` : `bis ${fmtDate(q.due)}`;
      extra += `<span class="badge">🗓️ ${txt}</span>`;
    }
    return `
      <div class="quest src-${esc(q.source)} ${done ? 'done' : ''}">
        ${opts.manage ? '' : `<button class="check" data-action="${done ? 'undo' : 'complete'}" data-id="${q.id}" aria-label="${done ? 'Rückgängig' : 'Erledigt'}">✓</button>`}
        <div class="q-body" data-action="edit-quest" data-id="${q.id}">
          <div class="q-title">${esc(q.title)}</div>
          ${q.notes && !opts.manage ? `<div class="q-notes">${esc(q.notes)}</div>` : ''}
          ${!opts.manage && !done && stepsOf(q).length ? `<div class="steps">${stepsOf(q).map(s => {
            const on = stepDone(q, s);
            return `<button class="step ${on ? 'on' : ''}" role="checkbox" aria-checked="${on}" data-action="step" data-id="${q.id}" data-step="${esc(s.id)}"><i aria-hidden="true">✓</i><span>${esc(s.text)}</span></button>`;
          }).join('')}</div>` : ''}
          <div class="q-meta">
            <span class="badge">${srcIcon(q.source)} ${s.label}</span>
            <span class="badge">${diffIcon(DIFF[q.difficulty] ? q.difficulty : 'easy')} ${d.label}</span>
            ${xpBadge(d.xp)}
            ${extra}
          </div>
          ${done && !opts.manage ? photoStrip(currentComp(q)) : ''}
        </div>
      </div>`;
  }
  function photoStrip(c) {
    if (!PH || !c) return '';
    const ps = photosOf(c.id);
    return `<div class="q-photos">${ps.map(p => `<button class="thumb" data-action="photo-show" data-id="${p.id}" aria-label="Foto ansehen">${photoImg(p.id)}</button>`).join('')}
      ${ps.length < PHOTO_MAX ? `<button class="photoadd" data-action="photo-add" data-id="${c.id}" aria-label="Foto hinzufügen">📷${ps.length ? ' +' : ' Foto dazu'}</button>` : ''}</div>`;
  }

  function greeting() {
    const h = new Date().getHours();
    const g = h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Hallo' : h < 22 ? 'Guten Abend' : 'Gute Nacht';
    const n = state.settings.name ? `, ${esc(state.settings.name)}` : '';
    const d = dayNow().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    return `<div class="greeting"><h1>${g}${n}</h1><p>${d}</p></div>`;
  }

  function viewToday() {
    const quests = alive('quests');
    const t = today();
    const daily = quests.filter(q => q.type === 'daily' && isDueToday(q));
    const weekly = quests.filter(q => q.type === 'weekly');
    const once = quests.filter(q => q.type === 'once' && !isDone(q))
      .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || a.createdAt - b.createdAt);
    const sortDone = (arr) => arr.map(q => ({ q, d: isDone(q) })).sort((a, b) => a.d - b.d || (a.q.createdAt - b.q.createdAt));
    const todayComps = alive('completions').filter(c => c.date === t);
    const rest = state.restDays[t] && !state.restDays[t].deleted;

    let html = greeting();
    if (SYNC_ENABLED && !sync.session) {
      html += `<div class="card banner small">☁️ Melde dich im <button class="linkbtn" data-action="tab" data-tab="profile">Profil</button> an, damit deine Quests auf allen Geräten gleich sind.</div>`;
    }
    if (todayComps.length) {
      const xp = todayComps.reduce((a, c) => a + c.xp, 0);
      html += `<div class="card small">🎉 Heute geschafft: <b>${todayComps.length}</b> ${todayComps.length === 1 ? 'Quest' : 'Quests'} · <span class="xp">${xp} XP</span></div>`;
    }

    html += introCard();
    html += pushLostCard();
    html += dayCards();
    html += reviewCard();
    html += diffSuggestionCard();

    if (!quests.length) {
      return html + `<div class="card empty"><span class="big">📜</span>Noch keine Quests.<br>Tippe unten auf <b>+</b> und leg deine erste an –<br>gern etwas ganz Kleines.</div>`;
    }

    if (daily.length) {
      const doneN = daily.filter(isDone).length;
      html += `<h2 class="section">Tägliche Quests <small>${doneN}/${daily.length}</small></h2>`;
      html += weekStripCard();
      html += sortDone(daily).map(x => questRow(x.q, { done: x.d })).join('');
      html += makeupCard();
    }
    if (weekly.length) {
      const doneN = weekly.filter(q => perWeek(q) > 1 ? weekCount(q) >= perWeek(q) : isDone(q)).length;
      html += `<h2 class="section">Diese Woche <small>${doneN}/${weekly.length}</small></h2>`;
      html += sortDone(weekly).map(x => questRow(x.q, { done: x.d })).join('');
    }
    if (once.length) {
      html += `<h2 class="section">Offene Quests <small>${once.length}</small></h2>`;
      html += once.map(q => questRow(q, { done: false })).join('');
    }
    const doneOnceToday = quests.filter(q => q.type === 'once' && todayComps.some(c => c.questId === q.id));
    if (doneOnceToday.length) {
      html += `<h2 class="section">Heute abgeschlossen</h2>` + doneOnceToday.map(q => questRow(q, { done: true })).join('');
    }

    if (rest) {
      html += `<div class="card center" style="margin-top:18px">${ico('ui', 'rest', 20) || '🌙'} <b>Heute ist Ruhetag.</b><br><span class="muted small">Ausruhen ist auch Fortschritt – deine Serie bleibt erhalten.</span><br><button class="linkbtn small" data-action="rest" style="margin-top:6px">Ruhetag aufheben</button></div>`;
    } else if (!todayComps.length) {
      html += `<div class="card center" style="margin-top:18px"><span class="muted small">Heute geht nicht viel? Das ist okay.</span><br><button class="btn secondary small" data-action="rest" style="margin-top:8px">${ico('ui', 'rest', 18) || '🌙'} Ruhetag nehmen</button></div>`;
    }
    return html;
  }

  function viewQuests() {
    const all = alive('quests').filter(q => questFilter === 'all' || q.source === questFilter);
    const chips = [['all', 'Alle'], ...Object.entries(SOURCES).map(([k, v]) => [k, `${srcIcon(k)} ${v.label}`])]
      .map(([k, l]) => `<button class="chipbtn ${questFilter === k ? 'active' : ''}" data-action="filter" data-f="${k}">${l}</button>`).join('');
    let html = `<h2 class="section" style="margin-top:18px">Alle Quests</h2><div class="chips scroll">${chips}</div>`;
    if (!all.length) return html + `<div class="card empty" style="margin-top:10px"><span class="big">🧭</span>Hier ist noch nichts.<br>Mit <b>+</b> legst du eine Quest an.</div>`;
    const groups = [
      ['Täglich', all.filter(q => q.type === 'daily')],
      ['Wöchentlich', all.filter(q => q.type === 'weekly')],
      ['Einmalig – offen', all.filter(q => q.type === 'once' && !isDone(q))]
    ];
    for (const [label, qs] of groups) {
      if (!qs.length) continue;
      html += `<h2 class="section">${label} <small>${qs.length}</small></h2>` + qs.map(q => questRow(q, { manage: true, done: false })).join('');
    }
    const finished = all.filter(q => q.type === 'once' && isDone(q));
    if (finished.length) {
      html += `<details><summary>Erledigte einmalige Quests (${finished.length})</summary>${finished.map(q => questRow(q, { manage: true, done: true })).join('')}</details>`;
    }
    return html;
  }

  function viewMyRewards() {
    const { coins } = totals();
    const rewards = alive('rewards').sort((a, b) => a.cost - b.cost);
    let html = `<h2 class="section" style="margin-top:18px">Belohnungen</h2>
      <div class="card row"><span style="font-size:34px;color:var(--gold)">${ico('ui', 'coin', 34) || '🪙'}</span><div class="grow"><b class="coins" style="font-size:24px">${coins}</b><div class="muted small">Münzen – verdient mit Quests und Erfolgen</div></div></div>`;
    if (!rewards.length) {
      html += `<div class="card empty"><span class="big">🎁</span>Lege dir eigene Belohnungen an,<br>die du dir mit Münzen gönnen kannst.<br><span class="small">z. B. „Lieblingskuchen“, „Kinoabend“, „Schaumbad“</span><br><br><button class="btn small" data-action="new-reward">Belohnung anlegen</button></div>`;
    } else {
      html += rewards.map(r => {
        const can = coins >= r.cost;
        return `<div class="card row">
          <span style="font-size:28px">${esc(r.emoji || '🎁')}</span>
          <div class="grow" data-action="edit-reward" data-id="${r.id}" style="cursor:pointer"><b>${esc(r.title)}</b><div class="coins small">${r.cost} ${ico('ui', 'coin', 14) || '🪙'}</div></div>
          <button class="btn small ${can ? '' : 'secondary'}" data-action="buy" data-id="${r.id}">${can ? 'Einlösen' : `noch ${r.cost - coins}`}</button>
        </div>`;
      }).join('');
    }
    const purchases = alive('purchases').sort((a, b) => b.ts - a.ts).slice(0, 15);
    if (purchases.length) {
      html += `<h2 class="section">Zuletzt gegönnt</h2><div class="card">` +
        purchases.map(p => `<div class="list-item"><span>${esc(p.emoji || '🎁')}</span><span class="grow">${esc(p.title)}</span><span class="muted small">${fmtTs(p.ts)}</span></div>`).join('') + `</div>`;
    }
    return html;
  }

  function viewRewards() {
    const { coins } = totals();
    const coin = ico('ui', 'coin', 14) || '🪙';
    let html = `<h2 class="section" style="margin-top:18px">Laden</h2>
      <div class="card row"><span style="font-size:34px;color:var(--gold)">${ico('ui', 'coin', 34) || '🪙'}</span><div class="grow"><b class="coins" style="font-size:24px">${coins}</b><div class="muted small">Münzen – verdient mit Quests, Erfolgen und Siegen</div></div></div>`;
    if (!AR) return html;
    const byPrice = (o) => Object.values(o).sort((a, b) => shopLevel(a.id) - shopLevel(b.id) || a.price - b.price);
    html += `<h2 class="section">Tränke</h2>` + Object.values(AR.POTIONS).map(p => `<div class="card row shopitem"><div class="gplate">${ico('pot', p.id, 44)}</div>
      <div class="grow"><b>${p.name}</b> <small class="muted">im Besitz: ${potionCount(p.id)}</small><div class="muted small">${p.desc}</div></div>
      <button class="btn small ${coins >= p.price ? '' : 'secondary'}" data-action="buy-potion" data-id="${p.id}">${p.price} ${coin}</button></div>`).join('');
    [...AR.GEAR_SLOTS, ...(AR.PET_GEAR_SLOTS || []).map(sl => ({ ...sl, title: 'Für den Gefährten: ' + sl.title }))].forEach(sl => {
      html += `<h2 class="section">${sl.title}</h2>` + shopShelf(Object.values(AR.GEAR).filter(it => it.slot === sl.id).sort((a, b) => a.price - b.price), gearOwned, (it, locked) => {
        const own = gearOwned(it.id);
        return `<div class="card row shopitem${locked ? ' locked' : ''}"><div class="gplate r-${it.r}">${ico('gear', it.id, 44)}</div>
          <div class="grow"><b>${it.name}</b> <small class="muted">${RARITY_LABEL[it.r]}</small><div class="small">${bonusText(it.bonus)}</div><div class="muted small">${it.desc}</div></div>
          ${locked ? lockTag(it.id) : `<button class="btn small ${own || coins < it.price ? 'secondary' : ''}" data-action="buy-gear" data-id="${it.id}" ${own ? 'disabled' : ''}>${own ? 'Im Besitz' : it.price + ' ' + coin}</button>`}</div>`;
      });
    });
    if (HO) {
      const furnRow = (it, locked) => `<div class="card row shopitem${locked ? ' locked' : ''}"><div class="gplate r-${it.r}">${ico('furn', it.id, 50)}</div>
          <div class="grow"><b>${it.n}</b> <small class="muted">im Besitz: ${furnCount(it.id)}</small><div class="muted small">${it.d}</div></div>
          ${locked ? lockTag(it.id) : `<button class="btn small ${coins < it.price ? 'secondary' : ''}" data-action="buy-furn" data-id="${it.id}">${it.price} ${coin}</button>`}</div>`;
      if (CH && !isOpen('char')) html += lockLine('char');
      else if (CH) html += `<h2 class="section">Kleiderschrank</h2>` + shopWear().sort((a, b) => a.p.get.lvl - b.p.get.lvl || a.p.get.price - b.p.get.price).map(({ slot, p }) => {
        const own = gearOwned(wearKey(slot, p.id)), locked = !own && playerLevel() < p.get.lvl;
        return `<div class="card row shopitem${locked ? ' locked' : ''}"><div class="gplate">${CH.svg({ ...lookOf(), [slot]: p.id }, 54, slot === 'hat' || slot === 'neck' ? 'bust' : 'full')}</div>
          <div class="grow"><b>${esc(p.n)}</b><div class="muted small">${CH.SLOTS.find(s => s.id === slot).label} für deinen Charakter</div></div>
          ${locked ? `<span class="locktag">ab Level ${p.get.lvl}</span>` : own ? '<span class="muted small">gehört dir ✓</span>' : `<button class="btn small ${coins < p.get.price ? 'secondary' : ''}" data-action="wear-buy" data-slot="${slot}" data-id="${p.id}">${p.get.price} ${coin}</button>`}</div>`;
      }).join('') + '<p class="hint center">Mehr zum Anziehen gibt es mit Arena-Ausrüstung und als Jahreszeit-Bonus. <button class="linkbtn small" data-action="char-open">Charakter gestalten</button></p>';
      if (HO.GARDEN && isOpen('garden')) html += `<h2 class="section">Garten</h2>` + shopShelf(byPrice(HO.FURN).filter(it => it.garden), () => false, furnRow);
      html += `<h2 class="section">Möbel</h2>` + shopShelf(byPrice(HO.FURN).filter(it => !it.garden), () => false, (it, locked) => `<div class="card row shopitem${locked ? ' locked' : ''}"><div class="gplate r-${it.r}">${ico('furn', it.id, 50)}</div>
          <div class="grow"><b>${it.n}</b> <small class="muted">im Besitz: ${furnCount(it.id)}</small><div class="muted small">${it.d}</div></div>
          ${locked ? lockTag(it.id) : `<button class="btn small ${coins < it.price ? 'secondary' : ''}" data-action="buy-furn" data-id="${it.id}">${it.price} ${coin}</button>`}</div>`);
      html += `<h2 class="section">Tapeten und Böden</h2>` + shopShelf(byPrice(HO.LOOKS).filter(it => it.price), lookOwned, (it, locked) => `<div class="card row shopitem${locked ? ' locked' : ''}"><div class="gplate r-${it.r}">${ico('look', it.id, 50)}</div>
        <div class="grow"><b>${esc(it.n)}</b><div class="muted small">${esc(it.d)}</div></div>
        ${locked ? lockTag(it.id) : lookOwned(it.id) ? '<span class="muted small">gehört dir ✓</span>' : `<button class="btn small ${coins < it.price ? 'secondary' : ''}" data-action="home-look" data-id="${it.id}">${it.price} ${coin}</button>`}</div>`);
    }
    html += `<details class="card" style="margin-top:18px"><summary>Eigene Belohnungen (optional)</summary>${viewMyRewards()}<button class="btn small secondary" data-action="new-reward">Belohnung anlegen</button></details>`;
    return html;
  }

  // Trophäen je Gegner, gezählt aus den gewonnenen Kämpfen
  const trophyCounts = () => alive('battles').reduce((m, b) => { if (b.trophy) m[b.mon] = (m[b.mon] || 0) + 1; return m; }, {});

  function viewCollection() {
    const unlocked = ACHIEVEMENTS.filter(a => state.achievements[a.id] && !state.achievements[a.id].deleted).length;
    const drops = alive('drops');
    const counts = drops.reduce((m, d) => { m[d.itemId] = (m[d.itemId] || 0) + 1; return m; }, {});
    const found = Object.keys(counts).length;
    const tro = trophyCounts();
    let html = `<div class="chips" style="margin-top:18px">
      <button class="chipbtn ${collectionView === 'ach' ? 'active' : ''}" data-action="cview" data-v="ach">🏆 Erfolge ${unlocked}/${ACHIEVEMENTS.length}</button>
      <button class="chipbtn ${collectionView === 'items' ? 'active' : ''}" data-action="cview" data-v="items">🎒 Inventar ${found}/${ITEMS.length}</button>
      ${AR ? `<button class="chipbtn ${collectionView === 'tro' ? 'active' : ''}" data-action="cview" data-v="tro">🏅 Trophäen ${Object.keys(tro).length}/${Object.keys(AR.TROPHIES).length}</button>` : ''}
      ${isOpen('home') ? `<button class="chipbtn ${collectionView === 'home' ? 'active' : ''}" data-action="cview" data-v="home">🏡 Zuhause</button>` : ''}
    </div><div style="height:12px"></div>`;
    if (collectionView === 'home' && !isOpen('home')) collectionView = 'ach';
    if (collectionView === 'home') return html + viewHome();
    if (collectionView === 'ach') {
      html += `<div class="grid">` + ACHIEVEMENTS.map(a => {
        const u = state.achievements[a.id] && !state.achievements[a.id].deleted;
        return `<div class="tile ${u ? '' : 'locked'}" data-action="show-ach" data-id="${a.id}"><span class="em">${u ? achIcon(a, 56) : '🔒'}</span><span class="nm">${esc(a.n)}</span></div>`;
      }).join('') + `</div>`;
    } else if (collectionView === 'tro' && AR) {
      html += `<div class="grid">` + Object.entries(AR.TROPHIES).map(([mid, x]) => {
        const n = tro[mid] || 0;
        return n
          ? `<div class="tile ${x.r}" data-action="show-trophy" data-id="${mid}">${n > 1 ? `<span class="count">×${n}</span>` : ''}<span class="em">${ico('tro', mid, 44)}</span><span class="nm">${esc(x.n)}</span></div>`
          : `<div class="tile locked"><span class="em">❔</span><span class="nm muted">${esc(AR.MONSTERS[mid].name)}</span></div>`;
      }).join('') + `</div><p class="muted small center">Trophäen sind Andenken an Gegner aus der Arena. Nach einem Sieg bekommst du manchmal eine.</p>`;
    } else {
      html += `<div class="grid">` + ITEMS.map(i => {
        const n = counts[i.id] || 0;
        return n
          ? `<div class="tile ${i.r}" data-action="show-item" data-id="${i.id}">${n > 1 ? `<span class="count">×${n}</span>` : ''}<span class="em">${itemIcon(i, 44)}</span><span class="nm">${esc(i.n)}</span></div>`
          : `<div class="tile locked"><span class="em">❔</span><span class="nm muted">???</span></div>`;
      }).join('') + `</div><p class="muted small center">Gegenstände findest du zufällig beim Erledigen von Quests – je schwieriger, desto eher. Bei jedem Level-Aufstieg gibt es einen garantiert.</p>`;
    }
    return html;
  }

  function viewProfile() {
    if (charEdit && CH && isOpen('char')) return viewCharMaker();
    const s = computeStats();
    const st = streaks();
    let html = `<h2 class="section" style="margin-top:18px">Profil</h2>
      <div class="card">
        <label class="field"><span class="lbl">Name</span><input type="text" id="p-name" value="${esc(state.settings.name)}" placeholder="Wie möchtest du heißen?" maxlength="40"></label>
        <span class="lbl">Anrede</span>
        <div class="chips">${Object.entries(GENDERS).map(([k, l]) => `<button class="chipbtn ${gender() === k ? 'active' : ''}" data-action="gender" data-g="${k}">${l} · ${esc(TITLES[3][{ f: 1, m: 2, n: 3 }[k]])}</button>`).join('')}</div>
        <span class="lbl" style="display:block;margin-top:12px">Avatar</span>
        <div class="chips">${CH && isOpen('char') ? `<button class="chipbtn avatar-pick ${state.settings.avatar === 'look' ? 'active' : ''}" data-action="avatar" data-a="look" aria-label="Eigener Charakter">${avatarIcon('look', 34)}</button>` : ''}${avatarList().map(a => `<button class="chipbtn avatar-pick ${state.settings.avatar === a ? 'active' : ''}" data-action="avatar" data-a="${a}">${avatarIcon(a, 34)}</button>`).join('')}</div>
        ${CH && isOpen('char') ? '<button class="btn small" data-action="char-open" style="margin-top:10px">✂️ Charakter gestalten</button>' : ''}
      </div>
      ${aboutCards()}
      ${optionsCard()}
      ${pushCard()}
      <h2 class="section">Statistik</h2>
      <div class="stats">
        <div class="stat"><b>${s.total}</b><span>Quests erledigt</span></div>
        <div class="stat"><b>${s.xp}</b><span>Erfahrungspunkte</span></div>
        <div class="stat"><b>${st.cur}</b><span>Tage-Serie aktuell</span></div>
        <div class="stat"><b>${st.best}</b><span>Längste Serie</span></div>
        <div class="stat"><b>${s.days}</b><span>Aktive Tage</span></div>
        <div class="stat"><b>${s.rest}</b><span>Ruhetage</span></div>
        <div class="stat"><b>${s.totalItems}</b><span>Gegenstände</span></div>
        <div class="stat"><b>${s.purchases}</b><span>Belohnungen gegönnt</span></div>
      </div>`;

    // Synchronisation
    html += `<h2 class="section">Synchronisation</h2><div class="card">`;
    if (!SYNC_ENABLED) {
      html += `<p class="small muted" style="margin:0">Die Daten liegen nur auf diesem Gerät. Für die Synchronisation trägt man in <code>config.js</code> die Supabase-Zugangsdaten ein (siehe Anleitung).</p>`;
    } else if (!sync.client) {
      html += `<p class="small muted" style="margin:0">${sync.error ? '⚠️ ' + esc(sync.error) : 'Verbinde …'}</p>`;
    } else if (!sync.session) {
      html += `<form id="login-form">
        <label class="field"><span class="lbl">E-Mail</span><input type="email" name="email" autocomplete="username" required></label>
        <label class="field"><span class="lbl">Passwort</span><input type="password" name="password" autocomplete="current-password" required></label>
        <button class="btn block" type="submit">Anmelden</button>
        <button class="linkbtn small" type="button" data-action="forgot" style="margin-top:12px">Passwort vergessen?</button>
        <p class="hint">Gibt es auf diesem Gerät schon Einträge ohne Konto, fragt die App, ob sie zu dir gehören.</p>
      </form>`;
    } else {
      const st2 = { ok: '✓ synchronisiert', busy: 'synchronisiere …', offline: '⚠️ offline – wird nachgeholt' }[sync.status] || '';
      html += `<div class="row"><div class="grow small">Angemeldet als <b>${esc(sync.session.user.email)}</b><br><span class="muted">${st2}${sync.last ? ' · ' + sync.last.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''}</span></div>
        <button class="btn secondary small" data-action="sync-now">Jetzt</button></div>
        <div class="row" style="gap:18px; margin-top:10px">
          <button class="linkbtn small" data-action="password">Passwort ändern</button>
          <button class="linkbtn small" data-action="logout">Abmelden</button>
        </div>`;
    }
    html += `</div>`;

    // Questbuch: Übersicht über Quests und Kämpfe
    html += `<h2 class="section">Mein Questbuch</h2><button class="card bookcard" data-action="book"><span>${ico('item', 'book', 64) || '📖'}</span>
      <span class="grow"><b>Buch aufschlagen</b><span class="muted small">Was du wann geschafft hast, mit deinen Fotos</span></span></button>`;

    html += `<h2 class="section">Sicherung</h2><div class="card">
      <div class="row" style="gap:8px; flex-wrap:wrap">
        <button class="btn secondary small" data-action="export">⬇️ Sicherung speichern</button>
        <label class="btn secondary small" style="cursor:pointer">⬆️ Sicherung laden<input type="file" id="import-file" accept="application/json,.json" hidden></label>
      </div>
      <p class="hint">Beim Laden einer Sicherung wird nichts überschrieben, sondern zusammengeführt. Fotos sind in der Datei nicht enthalten.</p>
    </div>
    <h2 class="section">Neu anfangen</h2><div class="card">
      <p class="small" style="margin-top:0">Du möchtest noch einmal bei Level 1 starten? Deine Quests und alles Gesammelte bleiben.</p>
      <button class="btn secondary small" data-action="fresh">Neu anfangen</button>
      ${state.settings.freshFrom ? `<p class="hint">Neu gestartet am ${new Date(state.settings.freshFrom).toLocaleDateString('de-DE')}.</p><button class="linkbtn small" data-action="fresh-undo">Neuanfang zurücknehmen</button>` : ''}
    </div>
    <p class="center muted small">${esc(APP_NAME)}${appVersion ? ' ' + esc(appVersion) : ''} · mit 💜 gebaut</p>`;
    return html;
  }

  // -------------------------------------------------------------------
  //  Dialoge
  // -------------------------------------------------------------------
  let modalOpen = false;
  const eventQueue = [];

  // Das Questbuch: nach Quest, nach Tag oder nach Kampf. Einträge lassen sich ausblenden,
  // XP, Münzen und Trophäen bleiben dabei erhalten (sie werden aus den Datensätzen berechnet).
  const inBook = (x) => !x.hidden && (x.ts || 0) > (state.settings.bookFrom || 0);
  const bookQuests = () => {
    const m = new Map();
    alive('completions').filter(inBook).sort((a, b) => b.ts - a.ts).forEach(c => {
      const k = c.questId || c.title;
      if (!m.has(k)) m.set(k, { key: k, title: c.title, type: c.type, source: c.source, list: [] });
      m.get(k).list.push(c);
    });
    return [...m.values()];
  };
  const fmtDay = (k) => parseKey(k).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  function openBook(view = 'quests', month = today().slice(0, 7), quest = '') {
    const X = (kind, id) => `<button class="bx" data-hide="${kind}" data-id="${id}" aria-label="Eintrag ausblenden">✕</button>`;
    const btn = (v, l) => `<button class="chipbtn ${view === v ? 'active' : ''}" data-view="${v}">${l}</button>`;
    const step = (n) => { const [y, m] = month.split('-').map(Number); return dateKey(new Date(y, m - 1 + n, 1)).slice(0, 7); };
    const pager = `<div class="bookpager"><button class="btn small secondary" data-month="${step(-1)}" aria-label="Vorheriger Monat">‹</button>
      <b>${parseKey(month + '-01').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</b>
      <button class="btn small secondary" data-month="${step(1)}" aria-label="Nächster Monat" ${month >= today().slice(0, 7) ? 'disabled' : ''}>›</button></div>`;
    const empty = (t) => `<p class="muted small center">${t}</p>`;
    // Mit Foto: kleine Vorschau zum Ansehen, sonst eine Kamera zum Hinzufügen
    const cam = (c) => {
      if (!PH) return '';
      const p = photosOf(c.id)[0];
      return p ? `<button class="thumb mini" data-pic="${p.id}" aria-label="Foto ansehen">${photoImg(p.id)}</button>` : `<button class="bx" data-addpic="${c.id}" aria-label="Foto hinzufügen">📷</button>`;
    };
    let page = '';
    const q = quest && bookQuests().find(x => x.key === quest);
    if (view === 'quests' && q) {
      const show = q.list.slice(0, 200);
      page = `<button class="linkbtn small" data-back="1">‹ Alle Quests</button><h4>${esc(q.title)}</h4>
        <p class="booksum"><b>${q.list.length} ×</b> geschafft${q.list.length > 1 ? `, zum ersten Mal am ${fmtDay(q.list[q.list.length - 1].date)}` : ''}</p>
        ${show.map(c => `<div class="bl"><span class="grow">${fmtDay(c.date)}</span><span class="muted small">${fmtClock(c.ts)}</span>${cam(c)}${X('completions', c.id)}</div>`).join('')}
        ${q.list.length > 200 ? empty(`und ${q.list.length - 200} frühere`) : ''}
        <button class="linkbtn small" data-hidequest="1" style="margin-top:10px">Alle Einträge dieser Quest ausblenden</button>`;
    } else if (view === 'quests') {
      const all = bookQuests();
      page = [['daily', 'Tägliche Quests'], ['weekly', 'Wöchentliche Quests'], ['once', 'Einmalige Quests']].map(([t, l]) => {
        const qs = all.filter(x => (x.type || 'once') === t);
        if (t !== 'once') qs.sort((a, b) => b.list.length - a.list.length);
        return qs.length ? `<h4>${l}</h4>` + qs.map(x => `<button class="bl" data-quest="${esc(x.key)}"><span>${srcIcon(x.source)}</span><span class="grow">${esc(x.title)}<small>zuletzt ${fmtDay(x.list[0].date)}</small></span><b>${x.list.length} ×</b></button>`).join('') : '';
      }).join('') || empty('Noch ist die Seite leer. Deine erste erledigte Quest landet hier.');
    } else if (view === 'days') {
      const days = {};
      alive('completions').filter(c => inBook(c) && c.date.startsWith(month)).forEach(c => { (days[c.date] = days[c.date] || []).push(c); });
      alive('restDays').forEach(x => { const k = x.date || x.id; if (k.startsWith(month) && parseKey(k).getTime() + 86400000 > (state.settings.bookFrom || 0)) days[k] = days[k] || []; });
      page = pager + (Object.keys(days).sort().reverse().map(k => `<h4>${fmtDay(k)}</h4>` +
        (state.restDays[k] && !state.restDays[k].deleted ? `<div class="bl"><span>${ico('ui', 'rest', 16)}</span><span class="grow">Ruhetag</span></div>` : '') +
        days[k].sort((a, b) => b.ts - a.ts).map(c => `<div class="bl"><span>${srcIcon(c.source)}</span><span class="grow">${esc(c.title)}</span><span class="xp small">+${c.xp}</span><span class="muted small">${fmtClock(c.ts)}</span>${cam(c)}${X('completions', c.id)}</div>`).join('')).join('') || empty('In diesem Monat steht hier nichts.'));
    } else if (view === 'photos') {
      const shown = (p) => { const c = state.completions[p.compId]; return !c || c.deleted || inBook(c); };
      const all = alive('photos').filter(shown), ps = all.filter(p => p.date.startsWith(month)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts);
      const wait = sync.session ? alive('photos').filter(p => !p.up).length : 0;
      page = pager + (ps.length ? `<div class="gallery">${ps.map(p => `<button data-pic="${p.id}">${photoImg(p.id)}<small>${esc(p.title)}</small></button>`).join('')}</div>`
        : empty(all.length ? 'In diesem Monat gibt es noch keine Fotos.' : 'Noch keine Fotos. Bei einer erledigten Quest kannst du auf 📷 tippen und eins dazulegen.')) +
        (!sync.session ? empty('Ohne Anmeldung bleiben Fotos nur auf diesem Gerät.')
          : photoError && wait ? empty(`${wait === 1 ? 'Ein Foto liegt' : wait + ' Fotos liegen'} bisher nur auf dem Gerät, mit dem du ${wait === 1 ? 'es' : 'sie'} gemacht hast. Die App versucht es bald wieder.`) : '');
    } else {
      const fs = alive('battles').filter(b => inBook(b) && AR && AR.MONSTERS[b.mon] && dateKey(new Date(b.ts)).startsWith(month)).sort((a, b) => b.ts - a.ts);
      const wins = fs.filter(b => b.win).length;
      page = pager + (fs.length ? `<p class="booksum"><b>${wins}</b> ${wins === 1 ? 'Sieg' : 'Siege'} in ${fs.length} ${fs.length === 1 ? 'Kampf' : 'Kämpfen'}</p>` + fs.map(b => `<div class="bl"><span class="bmon">${window.qbMon ? window.qbMon(b.mon, 28) : ''}</span>
        <span class="grow">${AR.MONSTERS[b.mon].name}<small>${b.win ? 'Gewonnen' : 'Tapfer geübt'}${b.coins ? ` · +${b.coins} Münzen` : ''}${b.loot ? ' · ' + esc(b.loot) : ''}</small></span>${b.trophy ? ico('tro', b.mon, 24) : ''}<span class="muted small">${fmtTs(b.ts)}</span>${X('battles', b.id)}</div>`).join('') : empty('In diesem Monat gab es keine Kämpfe.'));
    }
    const hidden = (state.settings.bookFrom || 0) > 0 || [...alive('completions'), ...alive('battles')].some(x => x.hidden);
    const old = $('#modal-root .bookpage'), top = old && old.dataset.k === view + month + quest ? old.scrollTop : 0;
    openModal(`<h3>Mein Questbuch</h3><div class="chips">${btn('quests', 'Quests')}${btn('days', 'Tage')}${PH ? btn('photos', 'Fotos') : ''}${btn('fights', 'Kämpfe')}</div>
      <div class="bookpage" data-k="${esc(view + month + quest)}">${page}</div>
      <div class="bookfoot"><button class="linkbtn small" data-clear="1">Buch leeren</button>${hidden ? '<button class="linkbtn small" data-restore="1">Ausgeblendetes zeigen</button>' : ''}</div>
      <div class="actions"><button class="btn" data-close="1">Zuklappen</button></div>`, (el) => {
      el.classList.add('book');
      el.querySelector('.bookpage').scrollTop = top;
      el.onclick = (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        const s = t.dataset;
        if (s.close) closeModal();
        else if (s.view) openBook(s.view, month);
        else if (s.month) openBook(view, s.month);
        else if (s.quest) openBook('quests', month, s.quest);
        else if (s.back) openBook('quests', month);
        else if (s.pic) showPhoto(s.pic, () => openBook(view, month, quest));
        else if (s.addpic) pickPhoto(s.addpic, () => openBook(view, month, quest));
        else if (s.hide) { const x = state[s.hide][s.id]; if (x) { put(s.hide, { ...x, hidden: true }); commit(); } openBook(view, month, quest); }
        else if (s.hidequest) confirmDialog('Alle Einträge dieser Quest ausblenden? XP und Münzen behältst du.', 'Ausblenden', () => {
          q.list.forEach(c => put('completions', { ...c, hidden: true })); commit(); openBook('quests', month);
        });
        else if (s.clear) confirmDialog('Das ganze Buch leeren? XP, Münzen, Erfolge und Trophäen behältst du.', 'Buch leeren', () => { setSettings({ bookFrom: now() }); openBook(view, month); });
        else if (s.restore) {
          ['completions', 'battles'].forEach(k => alive(k).filter(x => x.hidden).forEach(x => { const { hidden, ...o } = x; put(k, o); }));
          setSettings({ bookFrom: 0 }); openBook(view, month, quest);
        }
      };
    });
  }

  // stay: Tippen daneben schließt nicht (für Funde und Erfolge, die man sonst leicht verpasst)
  function openModal(html, onMount, stay = false) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="backdrop"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
    modalOpen = true;
    const bd = root.firstElementChild;
    bd.addEventListener('click', (e) => { if (e.target === bd && !stay) closeModal(); });
    if (onMount) onMount(bd.firstElementChild);
  }
  function closeModal() {
    $('#modal-root').innerHTML = '';
    modalOpen = false;
    setTimeout(nextEvent, 120);
  }
  function confirmDialog(text, okLabel, onOk, danger = false) {
    openModal(`<h3>${esc(text)}</h3><div class="actions">
      <button class="btn secondary" data-m="cancel">Abbrechen</button>
      <button class="btn ${danger ? 'danger' : ''}" data-m="ok">${esc(okLabel)}</button></div>`, (el) => {
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      el.querySelector('[data-m=ok]').onclick = () => { closeModal(); onOk(); };
    });
  }

  // Passwort ändern: Das bisherige wird durch eine erneute Anmeldung geprüft.
  const PW_MIN = 8;
  function passwordError(err) {
    if (err.code === 'invalid_credentials') return 'Das bisherige Passwort stimmt nicht.';
    if (err.code === 'same_password') return 'Das neue Passwort ist das gleiche wie bisher.';
    if (err.code === 'weak_password') return 'Das neue Passwort ist zu leicht zu erraten. Nimm gern ein längeres.';
    if (err.code === 'over_request_rate_limit') return 'Das waren viele Versuche. Probier es in ein paar Minuten noch einmal.';
    return 'Das hat gerade nicht geklappt. Bist du online?';
  }
  function passwordDialog() {
    if (!sync.client || !sync.session) return;
    const email = sync.session.user.email;
    openModal(`<h3>Passwort ändern</h3>
      <form id="password-form">
        <input type="email" name="email" value="${esc(email)}" autocomplete="username" readonly hidden>
        <label class="field"><span class="lbl">Bisheriges Passwort</span><input type="password" name="old" autocomplete="current-password" required></label>
        <label class="field"><span class="lbl">Neues Passwort</span><input type="password" name="new1" autocomplete="new-password" minlength="${PW_MIN}" required></label>
        <label class="field"><span class="lbl">Neues Passwort wiederholen</span><input type="password" name="new2" autocomplete="new-password" minlength="${PW_MIN}" required></label>
        <p class="hint" role="status" data-m="msg">Mindestens ${PW_MIN} Zeichen. Am besten eines, das du nur hier benutzt.</p>
        <div class="actions">
          <button class="btn secondary" type="button" data-m="cancel">Abbrechen</button>
          <button class="btn" type="submit">Speichern</button>
        </div>
      </form>`, (el) => {
      const form = el.querySelector('form');
      const btn = form.querySelector('button[type=submit]');
      const say = (text) => { form.querySelector('[data-m=msg]').textContent = text; btn.disabled = false; btn.textContent = 'Speichern'; };
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      form.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const oldPw = String(fd.get('old')), newPw = String(fd.get('new1'));
        if (newPw.length < PW_MIN) return say(`Das neue Passwort braucht mindestens ${PW_MIN} Zeichen.`);
        if (newPw !== String(fd.get('new2'))) return say('Die beiden neuen Passwörter sind noch nicht gleich.');
        btn.disabled = true; btn.textContent = 'Speichere …';
        try {
          const check = await sync.client.auth.signInWithPassword({ email, password: oldPw });
          if (check.error) return say(passwordError(check.error));
          const { error } = await sync.client.auth.updateUser({ password: newPw, current_password: oldPw });
          if (error) return say(passwordError(error));
          if (form.isConnected) closeModal();
          toast('Passwort geändert ✓', 'Auf anderen Geräten meldest du dich eventuell neu an.');
        } catch (err) { console.warn(err); say(passwordError(err)); }
      };
    });
  }

  async function signIn(email, password) {
    lsSet(LOGIN_KEY, '1');
    const { error } = await sync.client.auth.signInWithPassword({ email, password });
    if (error) lsSet(LOGIN_KEY, '');
    return error;
  }

  // Passwort vergessen: Code aus der E-Mail eintippen und ein neues Passwort festlegen.
  // Ein Code statt eines Links, weil Links nicht in der installierten App aufgehen.
  // Ein eigener Client prüft den Code. So wird das Gerät erst ganz am Ende normal angemeldet.
  function resetError(err) {
    if (err.code === 'otp_expired') return 'Der Code stimmt nicht oder ist abgelaufen. Du kannst dir einen neuen schicken lassen.';
    if (err.code === 'over_email_send_rate_limit') return 'Gerade wurden schon Codes verschickt. Warte bitte kurz und probier es dann noch einmal.';
    if (err.code === 'email_address_not_authorized') return 'An diese Adresse kann noch nichts verschickt werden. Melde dich bei der Person, die dich eingeladen hat.';
    if (err.code === 'same_password') return 'Das ist schon dein Passwort. Du kannst dich einfach damit anmelden.';
    return passwordError(err);
  }
  function forgotDialog() {
    const field = document.querySelector('#login-form [name=email]');
    if (!CFG.passwordReset) {
      openModal(`<h3>Passwort vergessen?</h3>
        <p>Kein Problem, deine Einträge sind noch da. Melde dich bei der Person, die dich eingeladen hat. Sie kann dir ein neues Startpasswort geben.</p>
        <div class="actions"><button class="btn" data-m="ok">Alles klar</button></div>`, (el) => { el.querySelector('[data-m=ok]').onclick = closeModal; });
      return;
    }
    openModal(`<h3>Passwort vergessen?</h3>
      <form id="forgot-form">
        <p class="small">Du bekommst einen Code per E-Mail. Damit legst du ein neues Passwort fest.</p>
        <label class="field"><span class="lbl">E-Mail</span><input type="email" name="email" value="${esc(field ? field.value.trim() : '')}" autocomplete="username" required></label>
        <p class="hint" role="status" data-m="msg"></p>
        <div class="actions">
          <button class="btn secondary" type="button" data-m="cancel">Abbrechen</button>
          <button class="btn" type="submit">Code schicken</button>
        </div>
        <button class="linkbtn small" type="button" data-m="have" style="margin-top:12px">Ich habe schon einen Code</button>
      </form>`, (el) => {
      const form = el.querySelector('form'), btn = form.querySelector('button[type=submit]');
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      el.querySelector('[data-m=have]').onclick = () => { if (form.reportValidity()) resetDialog(form.email.value.trim(), false); };
      form.onsubmit = async (e) => {
        e.preventDefault();
        const email = form.email.value.trim();
        btn.disabled = true; btn.textContent = 'Schicke …';
        let error;
        try { ({ error } = await sync.client.auth.resetPasswordForEmail(email)); } catch (err) { error = err; }
        if (!form.isConnected) return;
        if (!error) return resetDialog(email, true);
        console.warn(error);
        form.querySelector('[data-m=msg]').textContent = resetError(error);
        btn.disabled = false; btn.textContent = 'Code schicken';
      };
    });
  }
  function resetDialog(email, sent) {
    const helper = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'questbuch-reset' }
    });
    let verified = false; // der Code gilt nur einmal
    openModal(`<h3>Neues Passwort</h3>
      <form id="reset-form">
        <p class="small">${sent ? `Gibt es ein Konto für <b>${esc(email)}</b>, ist der Code gleich da. Schau auch im Spam-Ordner nach.` : `Für <b>${esc(email)}</b>`}</p>
        <input type="email" name="email" value="${esc(email)}" autocomplete="username" readonly hidden>
        <label class="field"><span class="lbl">Code aus der E-Mail</span><input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="14" required></label>
        <label class="field"><span class="lbl">Neues Passwort</span><input type="password" name="new1" autocomplete="new-password" minlength="${PW_MIN}" required></label>
        <label class="field"><span class="lbl">Neues Passwort wiederholen</span><input type="password" name="new2" autocomplete="new-password" minlength="${PW_MIN}" required></label>
        <p class="hint" role="status" data-m="msg">Mindestens ${PW_MIN} Zeichen. Am besten eines, das du nur hier benutzt.</p>
        <div class="actions">
          <button class="btn secondary" type="button" data-m="cancel">Abbrechen</button>
          <button class="btn" type="submit">Speichern</button>
        </div>
        <button class="linkbtn small" type="button" data-m="again" style="margin-top:12px">Neuen Code anfordern</button>
      </form>`, (el) => {
      const form = el.querySelector('form'), btn = form.querySelector('button[type=submit]');
      const say = (text) => { form.querySelector('[data-m=msg]').textContent = text; btn.disabled = false; btn.textContent = 'Speichern'; };
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      el.querySelector('[data-m=again]').onclick = () => { closeModal(); forgotDialog(); };
      form.onsubmit = async (e) => {
        e.preventDefault();
        const token = form.code.value.replace(/\D/g, ''), password = form.new1.value;
        if (token.length < 6) return say('Der Code besteht aus mindestens 6 Ziffern.');
        if (password.length < PW_MIN) return say(`Das neue Passwort braucht mindestens ${PW_MIN} Zeichen.`);
        if (password !== form.new2.value) return say('Die beiden neuen Passwörter sind noch nicht gleich.');
        btn.disabled = true; btn.textContent = 'Speichere …';
        try {
          if (!verified) {
            const { error } = await helper.auth.verifyOtp({ email, token, type: 'recovery' });
            if (error) return say(resetError(error));
            verified = true;
            form.code.readOnly = true;
          }
          const { error } = await helper.auth.updateUser({ password });
          if (error) return say(resetError(error));
        } catch (err) { console.warn(err); return say(resetError(err)); }
        if (form.isConnected) closeModal();
        let failed;
        try { failed = await signIn(email, password); } catch (err) { failed = err; }
        toast('Passwort geändert ✓', failed ? 'Melde dich jetzt mit dem neuen Passwort an.' : 'Du bist angemeldet.');
      };
    });
  }

  function questEditor(q) {
    const isNew = !q;
    q = q || { title: '', notes: '', source: 'self', difficulty: 'easy', type: 'once', weekdays: [1, 2, 3, 4, 5, 6, 7], due: '' };
    const radio = (name, entries, val) => entries.map(([k, l]) =>
      `<label class="chip"><input type="radio" name="${name}" value="${k}" ${val === k ? 'checked' : ''}><span>${l}</span></label>`).join('');
    const wd = q.weekdays && q.weekdays.length ? q.weekdays : [1, 2, 3, 4, 5, 6, 7];
    const rm = q.remind || {};
    openModal(`
      <h3>${isNew ? 'Neue Quest' : 'Quest bearbeiten'}</h3>
      <form id="quest-form">
        <label class="field"><span class="lbl">Was ist zu tun?</span>
          <input type="text" name="title" value="${esc(q.title)}" required maxlength="120" placeholder="z. B. 10 Minuten spazieren gehen"></label>
        <label class="field"><span class="lbl">Notiz (optional)</span>
          <textarea name="notes" maxlength="1000" placeholder="Details, Hinweise der Therapeutin …">${esc(q.notes)}</textarea></label>
        <label class="field"><span class="lbl">Kleine Schritte (optional)</span>
          <textarea name="steps" rows="3" placeholder="Ein Schritt pro Zeile, z. B.&#10;Schuhe anziehen&#10;Vor die Tür gehen">${esc(stepsOf(q).map(s => s.text).join('\n'))}</textarea>
          <span class="hint">Bis zu ${STEP_MAX}. Sie helfen beim Anfangen. Abhaken kannst du die Quest auch ohne alle Schritte.</span></label>
        <div class="field"><span class="lbl">Woher kommt die Quest?</span>
          <div class="chips">${radio('source', Object.entries(SOURCES).map(([k, v]) => [k, `${srcIcon(k)} ${v.label}`]), q.source)}</div></div>
        <div class="field" style="margin-top:14px"><span class="lbl">Wie anstrengend fühlt es sich an?</span>
          <div class="chips">${radio('difficulty', DIFF_ORDER.map(k => [k, `${diffIcon(k)} ${DIFF[k].label} · ${DIFF[k].xp}`]), q.difficulty)}</div>
          <div class="hint">Es zählt, wie schwer es sich für dich anfühlt – nicht, wie es von außen aussieht.</div></div>
        <div class="field" style="margin-top:14px"><span class="lbl">Wie oft?</span>
          <div class="chips">${radio('type', Object.entries(TYPES), q.type)}</div></div>
        <div class="field" id="f-weekdays" style="margin-top:14px"><span class="lbl">An welchen Tagen?</span>
          <div class="chips">${WEEKDAYS.map((l, i) => `<label class="chip"><input type="checkbox" name="wd" value="${i + 1}" ${wd.includes(i + 1) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
        <label class="field" id="f-perweek" style="margin-top:14px"><span class="lbl">Wie oft pro Woche?</span>
          <select name="perweek">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}" ${perWeek(q) === n ? 'selected' : ''}>${n === 1 ? 'einmal' : n + '-mal'}</option>`).join('')}</select>
          <span class="hint">Bei mehrmals: an beliebigen Tagen, höchstens einmal am Tag. Beim Erreichen gibt es einen Bonus.</span></label>
        <label class="field" id="f-due" style="margin-top:14px"><span class="lbl">Geplant für (optional)</span>
          <input type="date" name="due" value="${esc(q.due || '')}"></label>
        <div class="field" style="margin-top:14px"><span class="lbl">🔔 Erinnerung (optional)</span>
          <div class="row remindrow">
            <select name="r-day" id="f-rday">${WEEKDAYS.map((l, i) => `<option value="${i + 1}" ${(rm.day || 1) === i + 1 ? 'selected' : ''}>${l}</option>`).join('')}</select>
            <input type="date" name="r-date" id="f-rdate" value="${esc(rm.date || '')}">
            <input type="time" name="r-time" value="${esc(rm.time || '')}">
            ${rm.time ? '<button type="button" class="linkbtn small" data-m="r-clear">keine</button>' : ''}
          </div>
          <label class="switch"><input type="checkbox" name="r-hide" ${rm.hide ? 'checked' : ''}><span>Titel in der Mitteilung verbergen</span></label>
          <span class="hint">Kommt nur, solange die Quest offen ist, und auf Geräten, auf denen Erinnerungen an sind (Profil).</span></div>
        <div class="actions">
          <button type="button" class="btn secondary" data-m="cancel">Abbrechen</button>
          <button type="submit" class="btn">Speichern</button>
        </div>
        ${isNew ? '' : '<button type="button" class="btn danger block" data-m="delete" style="margin-top:8px">Quest löschen</button>'}
      </form>`, (el) => {
      const form = el.querySelector('form');
      const toggleFields = () => {
        const t = form.type.value;
        el.querySelector('#f-weekdays').style.display = t === 'daily' ? '' : 'none';
        el.querySelector('#f-due').style.display = t === 'once' ? '' : 'none';
        el.querySelector('#f-perweek').style.display = t === 'weekly' ? '' : 'none';
        el.querySelector('#f-rday').style.display = t === 'weekly' && form.perweek.value === '1' ? '' : 'none';
        el.querySelector('#f-rdate').style.display = t === 'once' ? '' : 'none';
      };
      const clr = el.querySelector('[data-m=r-clear]');
      if (clr) clr.onclick = () => { form['r-time'].value = ''; clr.remove(); };
      form.querySelectorAll('input[name=type]').forEach(i => i.addEventListener('change', toggleFields));
      form.perweek.addEventListener('change', toggleFields);
      toggleFields();
      if (isNew) setTimeout(() => form.title.focus(), 250);
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      const del = el.querySelector('[data-m=delete]');
      if (del) del.onclick = () => {
        closeModal();
        setTimeout(() => confirmDialog(`„${q.title}“ löschen?`, 'Löschen', () => {
          remove('quests', q.id); commit(); toast('Quest gelöscht');
        }, true), 150);
      };
      form.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        if (!title) return;
        let weekdays = fd.getAll('wd').map(Number);
        if (!weekdays.length) weekdays = [1, 2, 3, 4, 5, 6, 7];
        const rec = {
          ...(isNew ? { id: uid(), createdAt: now() } : state.quests[q.id]),
          title, notes: String(fd.get('notes') || '').trim(),
          steps: parseSteps(String(fd.get('steps') || ''), isNew ? [] : stepsOf(state.quests[q.id])),
          source: fd.get('source'), difficulty: fd.get('difficulty'), type: fd.get('type'),
          weekdays, due: fd.get('type') === 'once' ? (fd.get('due') || '') : ''
        };
        const pw = Number(fd.get('perweek')) || 1;
        if (fd.get('type') === 'weekly' && pw > 1) rec.perWeek = pw; else delete rec.perWeek;
        // Erinnerung: Dailies an ihren Tagen, Weeklies an einem Wochentag, Einmaliges an einem Datum
        const rt = String(fd.get('r-time') || ''), type = fd.get('type');
        if (rt) rec.remind = { time: rt, hide: !!fd.get('r-hide'), ...(type === 'weekly' && !rec.perWeek ? { day: Number(fd.get('r-day')) || 1 } : {}), ...(type === 'once' ? { date: fd.get('r-date') || rec.due || today() } : {}) };
        else delete rec.remind;
        put('quests', rec);
        closeModal(); commit();
        toast(isNew ? 'Quest angelegt 📜' : 'Gespeichert');
      };
    });
  }

  const REWARD_EMOJIS = ['🎁', '🍰', '🎬', '🛁', '📚', '☕', '🍦', '🎮', '🌸', '🛍️', '🎨', '🧖‍♀️', '🍕', '🎧', '🌳', '💐'];
  function rewardEditor(r) {
    const isNew = !r;
    r = r || { title: '', cost: 30, emoji: '🎁' };
    openModal(`
      <h3>${isNew ? 'Neue Belohnung' : 'Belohnung bearbeiten'}</h3>
      <form id="reward-form">
        <label class="field"><span class="lbl">Womit belohnst du dich?</span>
          <input type="text" name="title" value="${esc(r.title)}" required maxlength="80" placeholder="z. B. Kinoabend"></label>
        <label class="field"><span class="lbl">Preis in Münzen</span>
          <input type="number" name="cost" value="${Number(r.cost) || 30}" min="1" max="100000" required inputmode="numeric">
          <div class="hint">Zur Orientierung: eine mittlere Quest bringt 5 🪙, ein Erfolg 10 🪙.</div></label>
        <span class="lbl">Symbol</span>
        <div class="chips">${REWARD_EMOJIS.map(e => `<label class="chip"><input type="radio" name="emoji" value="${e}" ${r.emoji === e ? 'checked' : ''}><span style="font-size:20px">${e}</span></label>`).join('')}</div>
        <div class="actions">
          <button type="button" class="btn secondary" data-m="cancel">Abbrechen</button>
          <button type="submit" class="btn">Speichern</button>
        </div>
        ${isNew ? '' : '<button type="button" class="btn danger block" data-m="delete" style="margin-top:8px">Belohnung löschen</button>'}
      </form>`, (el) => {
      const form = el.querySelector('form');
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      const del = el.querySelector('[data-m=delete]');
      if (del) del.onclick = () => { remove('rewards', r.id); closeModal(); commit(); toast('Belohnung gelöscht'); };
      form.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const cost = Math.max(1, Math.round(Number(fd.get('cost')) || 1));
        if (!title) return;
        put('rewards', { ...(isNew ? { id: uid(), createdAt: now() } : state.rewards[r.id]), title, cost, emoji: fd.get('emoji') || '🎁' });
        closeModal(); commit();
      };
    });
  }

  // Ereignisse (Level-Aufstieg, Fund, Erfolg) nacheinander feiern
  function queueEvents(events) {
    eventQueue.push(...events);
    if (!modalOpen) nextEvent();
  }
  function nextEvent() {
    if (modalOpen || !eventQueue.length) return;
    const ev = eventQueue.shift();
    let html = '';
    if (ev.kind === 'level') {
      confetti();
      html = `<div class="celebrate"><span class="big">🎉</span><h3>Level ${ev.level}!</h3>
        <p>Du bist jetzt <b>${esc(titleFor(ev.level))}</b>.</p>
        ${ev.item ? `<p style="margin-top:14px">Als Geschenk bekommst du:</p><div style="font-size:44px">${itemIcon(ev.item, 64)}</div><b>${esc(ev.item.n)}</b><div class="rarity r-${ev.item.r}">${RARITY[ev.item.r].label}</div>` : ''}
        ${shopNews(ev.level).length ? `<p class="small" style="margin-top:14px"><b>Neu im Laden:</b> ${shopNews(ev.level).map(esc).join(', ')}</p>` : ''}</div>`;
    } else if (ev.kind === 'item') {
      html = `<div class="celebrate"><p>Du hast etwas gefunden!</p><span class="big">${itemIcon(ev.item, 96)}</span>
        <h3>${esc(ev.item.n)}</h3><div class="rarity r-${ev.item.r}">${RARITY[ev.item.r].label}</div>
        <p style="margin-top:8px">${esc(ev.item.d)}</p></div>`;
      if (ev.item.r === 'legendary' || ev.item.r === 'epic') confetti();
    } else if (ev.kind === 'ach') {
      html = `<div class="celebrate"><p>Erfolg freigeschaltet!</p><span class="big">${achIcon(ev.ach, 80)}</span>
        <h3>${esc(ev.ach.n)}</h3><p>${esc(ev.ach.d)}</p><p class="coins">+${ACH_BONUS} ${ico('ui', 'coin', 16) || '🪙'}</p></div>`;
    } else if (ev.kind === 'wear') {
      html = `<div class="celebrate"><p>Du hast etwas zum Anziehen gefunden!</p><span class="big">${CH.svg({ ...lookOf(), [ev.slot]: ev.part.id }, 130, 'full')}</span>
        <h3>${esc(ev.part.n)}</h3><p class="muted small">Anziehen kannst du es unter Profil → Charakter gestalten.</p></div>`;
    } else if (ev.kind === 'furn') {
      html = `<div class="celebrate"><p>Du hast ein Möbelstück gefunden!</p><span class="big">${ico('furn', ev.furn.id, 110)}</span>
        <h3>${esc(ev.furn.n)}</h3><div class="rarity r-${ev.furn.r}">${RARITY[ev.furn.r].label}</div>
        <p style="margin-top:8px">${esc(ev.furn.d)}</p><p class="muted small">Aufstellen kannst du es unter Sammlung → Zuhause.</p></div>`;
    } else if (ev.kind === 'gear') {
      const it = AR.GEAR[ev.id];
      if (!ev.extra) confetti();
      html = `<div class="celebrate"><p>${ev.extra ? 'Beute, die du schon hast' : 'Du hast Beute gemacht!'}</p><span class="big">${ico('gear', it.id, 96)}</span>
        <h3>${esc(it.name)}</h3><div class="rarity r-${it.r}">${RARITY_LABEL[it.r]}</div><p class="small" style="margin-top:8px">${bonusText(it.bonus)}</p>
        <p class="muted small">${ev.extra ? `Dafür bekommst du ${ev.extra} Münzen.` : it.pet ? 'Anlegen kannst du es deinem Gefährten in der Arena.' : 'Anlegen kannst du es in der Arena.'}</p></div>`;
    } else if (ev.kind === 'trophy') {
      const tr = AR.TROPHIES[ev.mon];
      confetti();
      html = `<div class="celebrate"><p>Du hast eine Trophäe bekommen!</p><span class="big">${ico('tro', ev.mon, 96)}</span>
        <h3>${esc(tr.n)}</h3><div class="rarity r-${tr.r}">${RARITY_LABEL[tr.r]}</div><p style="margin-top:8px">${esc(tr.d)}</p><p class="muted small">Du findest sie in der Sammlung.</p></div>`;
    } else if (ev.kind === 'arena') {
      html = `<div class="celebrate"><span class="big">⚔️</span><h3>Du kannst jetzt kämpfen!</h3>
        <p>Jede erledigte Quest gibt dir eine Kampfmarke. Damit trittst du in der Arena gegen Monster an und kannst Münzen, Ausrüstung und Trophäen gewinnen.</p>
        <p class="muted small">${charOf() ? '' : 'Such dir dort zuerst eine Klasse aus. '}Verlieren kostet nichts, und die Marken verfallen nicht.</p></div>`;
    } else if (ev.kind === 'plant') {
      confetti();
      const pl = HO.PLANTS[ev.plant.kind];
      html = `<div class="celebrate"><p>Ausgewachsen!</p><span class="big">${ico('plant', ev.plant.kind + '-5', 110)}</span>
        <h3>${pl.n}</h3><p>${pl.d}</p><p class="muted small">Deine Pflanze findest du unter Sammlung → Zuhause. Danke, dass du dich um dich kümmerst.</p></div>`;
    } else if (ev.kind === 'reward') {
      confetti();
      html = `<div class="celebrate"><span class="big">${esc(ev.reward.emoji || '🎁')}</span>
        <h3>Gönn dir: ${esc(ev.reward.title)}</h3><p>Hast du dir verdient. Viel Freude damit!</p></div>`;
    }
    const t0 = Date.now();
    openModal(html + (ev.kind === 'arena' ? '<div class="actions"><button class="btn secondary" data-m="ok">Später</button><button class="btn" data-m="arena">Zur Arena</button></div>'
      : `<div class="actions"><button class="btn" data-m="ok">Weiter</button></div>`), (el) => {
      // Ein Tippen, das noch der nächsten Quest galt, soll das Fenster nicht gleich schließen
      const tap = (fn) => () => { if (Date.now() - t0 > 450) fn(); };
      el.querySelector('[data-m=ok]').onclick = tap(closeModal);
      const go = el.querySelector('[data-m=arena]');
      if (go) go.onclick = tap(() => { closeModal(); openArena(); });
    }, true);
    if (ev.kind === 'arena') setSettings({ fightHint: 1 });
  }

  // Eine Quest-Erinnerung wurde angetippt: direkt abhaken oder auf später lassen
  function questPrompt(qid, doneNow = false) {
    const q = state.quests[qid];
    if (!q || q.deleted) return;
    if (isDone(q)) { toast('Schon erledigt 💜', q.title); return; }
    if (doneNow) { completeQuest(qid); return; } // Knopf „Erledigt“ in der Mitteilung
    if (modalOpen) closeModal();
    openModal(`<div class="celebrate"><span class="big">🔔</span><h3>${esc(q.title)}</h3>
      <p>Hast du es schon geschafft? Wenn nicht, ist das völlig okay.</p></div>
      <div class="actions"><button class="btn secondary" data-m="later">Später</button><button class="btn" data-m="done">✓ Erledigt</button></div>`, (el) => {
      el.querySelector('[data-m=later]').onclick = closeModal;
      el.querySelector('[data-m=done]').onclick = () => { closeModal(); completeQuest(qid); };
    });
  }

  function infoModal(emoji, title, text, sub = '') {
    openModal(`<div class="celebrate"><span class="big">${emoji}</span><h3>${esc(title)}</h3>${sub}<p>${esc(text)}</p></div>
      <div class="actions"><button class="btn" data-m="ok">Schließen</button></div>`, (el) => {
      el.querySelector('[data-m=ok]').onclick = closeModal;
    });
  }

  function toast(text, sub = '') {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : '');
    $('#toast-root').appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; }, 2200);
    setTimeout(() => el.remove(), 2700);
  }

  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bits = ['✨', '⭐', '💜', '🎉', '🌟', '💫'];
    for (let i = 0; i < 24; i++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      s.textContent = pick(bits);
      s.style.left = Math.random() * 100 + 'vw';
      s.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
      s.style.animationDelay = Math.random() * 0.4 + 's';
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 4000);
    }
  }

  // -------------------------------------------------------------------
  //  Bedienung (ein zentraler Klick-Handler)
  // -------------------------------------------------------------------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action], #tabs button, #fab');
    if (!t) return;
    if (t.id === 'fab') {
      if (tab === 'rewards') rewardEditor(); else questEditor();
      return;
    }
    if (t.dataset.tab && !t.dataset.action) { tab = t.dataset.tab; render(); window.scrollTo(0, 0); return; }
    const id = t.dataset.id;
    switch (t.dataset.action) {
      case 'complete': {
        const row = t.closest('.quest');
        if (row) row.classList.add('done');
        setTimeout(() => completeQuest(id), 180);
        break;
      }
      case 'undo': {
        const q = state.quests[id];
        const cc = q && currentComp(q), n = cc ? photosOf(cc.id).length : 0;
        confirmDialog(`„${q ? q.title : ''}“ wieder als offen markieren?${n ? (n === 1 ? ' Das Foto dazu wird dabei gelöscht.' : ` Die ${n} Fotos dazu werden dabei gelöscht.`) : ''}`, 'Rückgängig', () => undoQuest(id));
        break;
      }
      case 'photo-add': pickPhoto(id); break;
      case 'photo-show': showPhoto(id); break;
      case 'edit-quest': if (state.quests[id]) questEditor(state.quests[id]); break;
      case 'review': showReview(); break;
      case 'diff-yes': case 'diff-no': {
        const q = state.quests[id], to = t.dataset.to;
        if (!q || !DIFF[to]) break;
        // Bisherige Erledigungen behalten ihre XP, die neue Stufe gilt ab jetzt
        put('quests', t.dataset.action === 'diff-yes' ? { ...q, difficulty: to } : { ...q, diffAsk: { to, ts: now() } });
        commit();
        if (t.dataset.action === 'diff-yes') toast('Geändert', `„${q.title}“ ist jetzt ${DIFF[to].label}.`);
        break;
      }
      case 'step': toggleStep(id, t.dataset.step); break;
      case 'rest': toggleRestDay(); break;
      case 'tab': tab = t.dataset.tab; render(); window.scrollTo(0, 0); break;
      case 'filter': questFilter = t.dataset.f; render(); break;
      case 'cview': collectionView = t.dataset.v; render(); break;
      case 'new-reward': rewardEditor(); break;
      case 'edit-reward': if (state.rewards[id]) rewardEditor(state.rewards[id]); break;
      case 'buy': buyReward(id); break;
      case 'gender': {
        // Beim Wechsel das gewählte Bild mitnehmen (Zauberin ↔ Zauberer usw.)
        const g = t.dataset.g, av = state.settings.avatar;
        let avatar = av;
        if (g === 'm' && AV_F.includes(av)) avatar = AV_M[AV_F.indexOf(av)];
        if (g === 'f' && AV_M.includes(av)) avatar = AV_F[AV_M.indexOf(av)];
        state.settings = { ...state.settings, gender: g, avatar, updatedAt: now() };
        commit(); break;
      }
      case 'avatar':
        state.settings = { ...state.settings, avatar: t.dataset.a, updatedAt: now() };
        commit(); break;
      case 'show-trophy': {
        const x = AR.TROPHIES[id], n = trophyCounts()[id] || 0;
        if (x && n) infoModal(ico('tro', id, 80), x.n, x.d, `<p class="muted small">Von: ${esc(AR.MONSTERS[id].name)} · ${n} × erhalten</p>`);
        break;
      }
      case 'show-ach': {
        const a = ACHIEVEMENTS.find(x => x.id === id);
        const rec = state.achievements[id];
        if (rec && !rec.deleted) infoModal(achIcon(a, 80), a.n, a.d, `<p class="muted small">freigeschaltet am ${fmtTs(rec.ts)}</p>`);
        else infoModal('🔒', a.n, a.d, '<p class="muted small">noch nicht freigeschaltet</p>');
        break;
      }
      case 'show-item': {
        const i = ITEM_BY_ID[id];
        infoModal(itemIcon(i, 96), i.n, i.d, `<div class="rarity r-${i.r}">${RARITY[i.r].label}</div>`);
        break;
      }
      case 'meal': toggleMeal(t.dataset.slot); break;
      case 'plan-open': planOpen = true; render(); break;
      case 'list-toggle': {
        const x = state.lists[id];
        if (x) { put('lists', { ...x, done: !x.done }); commit(); }
        break;
      }
      case 'list-del': remove('lists', id); commit(); break;
      case 'med-open': medDialog(); break;
      case 'meal-pay': payMeal(t.dataset.slot); break;
      case 'cls': setSettings({ char: { cls: t.dataset.cls, alloc: { sta: 0, agi: 0, int: 0, str: 0 } }, arenaSince: state.settings.arenaSince || Math.min(now(), ...alive('completions').filter(c => c.date === today()).map(c => c.ts || now())) }); break;
      case 'cls-reset': setSettings({ char: null }); break;
      case 'stat-up': {
        const c = charOf();
        if (c && pointsLeft(c, playerLevel()) > 0 && ['sta', 'agi', 'int', 'str'].includes(t.dataset.stat)) {
          setSettings({ char: { ...c, alloc: { ...c.alloc, [t.dataset.stat]: (c.alloc[t.dataset.stat] || 0) + 1 } } });
        }
        break;
      }
      case 'stat-reset': { const c = charOf(); if (c) setSettings({ char: { ...c, alloc: { sta: 0, agi: 0, int: 0, str: 0 } } }); break; }
      case 'bio': bioDialog(id || ''); break;
      case 'pet': setSettings({ pet: t.dataset.pet }); break;
      case 'img-del': setSettings({ charImg: '' }); break;
      case 'dg-fight': startFight(t.dataset.slot); break;
      case 'dg-chest': openChest(); break;
      case 'dg-room': { const won = dgWon(), pos = dgPos(won); dgSel = { f: dgCur(won, pos).f, r: +t.dataset.room }; render(); document.querySelector('.dg-roomcard')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); break; }
      case 'dg-floor': { const won = dgWon(), pos = dgPos(won), f = +t.dataset.floor; if (f >= 0 && f <= pos.f) { dgSel = { f, r: f < pos.f ? DG.ROOMS : pos.r }; render(); } break; }
      case 'dg-now': dgSel = null; render(); break;
      case 'buy-gear': buyGear(id); break;
      case 'buy-potion': buyPotion(id); break;
      case 'intro-ok': introSeen(id); break;
      case 'intro-go': introGo(id); break;
      case 'makeup': makeupDialog(); break;
      case 'day-reward': if (['gem', 'vase', 'both'].includes(id)) setSettings({ dayReward: id }); break;
      case 'char-open': charEdit = true; tab = 'profile'; render(); window.scrollTo(0, 0); break;
      case 'char-done': charEdit = false; render(); window.scrollTo(0, 0); break;
      case 'wear-tab': charSlot = id; render(); break;
      case 'wear': wearPick(t.dataset.slot, id); break;
      case 'wear-col': if (/^#[0-9a-f]{6}$/i.test(t.dataset.c) && /^(skin|hairCol|topCol|bottomCol|coatCol|hatCol|neckCol|shoesCol)$/.test(t.dataset.key)) wearOn({ [t.dataset.key]: t.dataset.c }); break;
      case 'wear-dice': wearDice(); break;
      case 'wear-buy': buyWear(t.dataset.slot, id); break;
      case 'pet-equip': {
        const it = AR && AR.GEAR[t.dataset.item], pet = currentPet();
        if (!it || !it.pet || !gearOwned(it.id)) break;
        const all = state.settings.petEquip || {}, cur = all[pet] || {};
        setSettings({ petEquip: { ...all, [pet]: { ...cur, [it.slot]: cur[it.slot] === it.id ? '' : it.id } } });
        break;
      }
      case 'equip': {
        const it = AR.GEAR[t.dataset.item];
        if (it && gearOwned(it.id)) setSettings({ equip: { ...equipOf(), [it.slot]: equipOf()[it.slot] === it.id ? '' : it.id } });
        break;
      }
      case 'potion-pick': setSettings({ potion: id || '' }); break;
      case 'pet-stat-up': {
        const id = currentPet();
        if (petPointsLeft(id) > 0 && ['sta', 'agi', 'int', 'str'].includes(t.dataset.stat)) {
          const a = petAllocOf(id);
          setSettings({ petAlloc: { ...(state.settings.petAlloc || {}), [id]: { ...a, [t.dataset.stat]: (a[t.dataset.stat] || 0) + 1 } } });
        }
        break;
      }
      case 'pet-stat-reset': setSettings({ petAlloc: { ...(state.settings.petAlloc || {}), [currentPet()]: ZERO() } }); break;
      case 'pet-img-del': { const m = { ...(state.settings.petImg || {}) }; delete m[currentPet()]; setSettings({ petImg: m }); break; }
      case 'med-undo': remove('meds', id); commit(); toast('Eintrag entfernt'); break;
      case 'seed': plantSeed(t.dataset.kind); break;
      case 'drink': addDrink(Number(t.dataset.ml)); break;
      case 'drink-undo': undoDrink(); break;
      case 'home': tab = 'collection'; collectionView = 'home'; render(); window.scrollTo(0, 0); break;
      case 'home-edit': houseEdit = !houseEdit; houseSel = ''; render(); break;
      case 'home-view': {
        houseView = (houseView + Number(t.dataset.n)) % 4;
        const s = housePlaced().find(x => x.id === houseSel);
        if (s && HO.isWall(s) && HO.rot(s, houseView).dir > 1) houseSel = ''; // hängt jetzt an einer verdeckten Wand
        render(); break;
      }
      case 'home-cat': houseCat = t.dataset.v; render(); break;
      case 'home-add': houseAdd(t.dataset.kind, t.dataset.ref); break;
      case 'home-turn': houseTurn(); break;
      case 'home-store': houseStore(); break;
      case 'home-move': houseMove(); break;
      case 'home-area': houseArea = t.dataset.v === 'garden' ? 'garden' : 'room'; houseSel = ''; render(); break;
      case 'home-hang': houseHang(); break;
      case 'buy-furn': buyFurniture(id); break;
      case 'home-look': pickLook(id); break;
      case 'pet-tap': petTap(t); break;
      case 'book': openBook(); break;
      case 'export': exportData(); break;
      case 'fresh': freshDialog(); break;
      case 'fresh-undo': freshUndo(); break;
      case 'sync-now': syncNow(); break;
      case 'password': passwordDialog(); break;
      case 'forgot': forgotDialog(); break;
      case 'push-on': pushOn(); break;
      case 'push-off': pushOff(); break;
      case 'push-forget': lsSet(PUSH_WANT, ''); pushLost = false; render(); break;
      case 'push-test': pushTest(); break;
      case 'logout': confirmDialog('Auf diesem Gerät abmelden? Deine Einträge sind nach dem nächsten Anmelden wieder da.', 'Abmelden', logout); break;
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'p-name') {
      state.settings = { ...state.settings, name: e.target.value.trim(), updatedAt: now() };
      commit();
    }
    if (e.target.id === 'char-img') {
      const f = e.target.files[0]; e.target.value = '';
      imageEditor(f, 192, (u) => setSettings({ charImg: u }));
    }
    if (e.target.id === 'pet-img') {
      const f = e.target.files[0], id = currentPet(); e.target.value = '';
      imageEditor(f, 160, (u) => setSettings({ petImg: { ...(state.settings.petImg || {}), [id]: u } }));
    }
    if (e.target.id === 'p-meds' || e.target.id === 'p-meals' || e.target.id === 'p-pay') {
      const key = e.target.id === 'p-meds' ? 'medEnabled' : e.target.id === 'p-pay' ? 'mealPayEnabled' : 'mealsEnabled';
      state.settings = { ...state.settings, [key]: e.target.checked, updatedAt: now() };
      commit();
    }
    if (e.target.id === 'p-drinks') setSettings({ drinksEnabled: e.target.checked });
    if (e.target.id === 'p-autodiff') setSettings({ autoDiff: e.target.checked });
    if (e.target.id && e.target.id.startsWith('pu-')) pushSave();
    if (e.target.id === 'p-daystart') { setSettings({ dayStart: Number(e.target.value) }); lastDay = today(); }
    if (e.target.id === 'import-file') importData(e.target.files[0]);
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.classList.contains('list-add')) {
      e.preventDefault();
      addListItem(e.target.dataset.kind, new FormData(e.target).get('t'));
      return;
    }
    if (e.target.id !== 'login-form') return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Melde an …';
    const error = await signIn(String(fd.get('email')).trim(), String(fd.get('password')));
    if (error) {
      btn.disabled = false; btn.textContent = 'Anmelden';
      toast('Anmeldung fehlgeschlagen', error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort stimmt nicht.' : error.message);
    } else toast('Angemeldet ✨');
  });

  // Neuanfang: Level, XP und Münzen zählen ab jetzt neu. Gelöscht wird nichts, deshalb lässt es sich zurücknehmen.
  function freshDialog() {
    openModal(`<h3>Neu anfangen?</h3>
      <p><b>Auf null:</b> Level, XP und Münzen. Verteilte Punkte bekommst du beim Aufsteigen neu.</p>
      <p><b>Bleibt:</b> Quests, Questbuch, Serie, Erfolge, Fundstücke, Trophäen, Ausrüstung, Möbel, Pflanzen, Namen und Texte.</p>
      <p class="hint">Im Laden schaltest du alles Weitere nach und nach wieder frei. Du kannst den Neuanfang später im Profil zurücknehmen.</p>
      <button class="linkbtn small" data-m="save">Vorher eine Sicherung speichern</button>
      <div class="actions"><button class="btn secondary" data-m="cancel">Abbrechen</button><button class="btn" data-m="ok">Neu anfangen</button></div>`, (el) => {
      el.querySelector('[data-m=save]').onclick = exportData;
      el.querySelector('[data-m=cancel]').onclick = closeModal;
      el.querySelector('[data-m=ok]').onclick = () => {
        closeModal();
        const c = charOf(), old = state.settings;
        setSettings({
          freshFrom: now(), petAlloc: {}, ...(c ? { char: { ...c, alloc: ZERO() } } : {}),
          freshBefore: old.freshFrom ? old.freshBefore : { alloc: c ? c.alloc : null, petAlloc: old.petAlloc || {} }
        });
        window.scrollTo(0, 0);
        toast('Willkommen zurück bei Level 1 ✨', 'Viel Freude beim Neuanfang!');
      };
    });
  }
  function freshUndo() {
    confirmDialog('Neuanfang zurücknehmen? Dein früheres Level und deine Münzen sind dann wieder da. Was du seitdem geschafft hast, zählt dazu.', 'Zurücknehmen', () => {
      const c = charOf(), b = state.settings.freshBefore || {};
      setSettings({ freshFrom: 0, freshBefore: null, petAlloc: b.petAlloc || {}, ...(c && b.alloc ? { char: { ...c, alloc: b.alloc } } : {}) });
      window.scrollTo(0, 0);
      toast('Alles wieder da ✓');
    });
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `questbuch-sicherung-${today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function importData(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        state = merge(state, data);
        commit();
        toast('Sicherung geladen ✓');
      } catch { toast('Die Datei konnte nicht gelesen werden.'); }
    };
    reader.readAsText(file);
  }

  // -------------------------------------------------------------------
  //  Synchronisation über Supabase
  //  Pro Person eine Zeile mit dem gesamten Zustand. Vor jedem Hochladen
  //  wird der Stand vom Server geholt und zusammengeführt, so geht auf
  //  keinem Gerät etwas verloren.
  // -------------------------------------------------------------------
  const sync = { client: null, session: null, status: 'idle', running: false, pending: false, timer: null, last: null, error: '' };

  function setSyncStatus(s) { sync.status = s; renderHero(); }
  function scheduleSync() {
    if (!sync.session) return;
    clearTimeout(sync.timer);
    sync.timer = setTimeout(syncNow, 1200);
  }
  async function syncNow() {
    if (!sync.client || !sync.session || sync.session.user.id !== owner) return;
    if (sync.running) { sync.pending = true; return; }
    sync.running = true;
    setSyncStatus('busy');
    try {
      const userId = sync.session.user.id;
      const { data, error } = await sync.client.from('quest_state').select('data').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      if (owner !== userId) return; // inzwischen abgemeldet oder Konto gewechselt
      const remote = data ? normalize(data.data) : null;
      const merged = remote ? merge(state, remote) : state;
      const localChanged = JSON.stringify(merged) !== JSON.stringify(state);
      const remoteChanged = !remote || JSON.stringify(merged) !== JSON.stringify(remote);
      if (localChanged) { state = merged; saveLocal(); }
      if (remoteChanged) {
        const { error: e2 } = await sync.client.from('quest_state')
          .upsert({ user_id: userId, data: merged, updated_at: new Date().toISOString() });
        if (e2) throw e2;
      }
      sync.last = new Date();
      sync.status = 'ok';
      if (localChanged && !modalOpen) render(); else renderHero();
      photoSync();
    } catch (err) {
      console.warn('Sync-Fehler', err);
      setSyncStatus('offline');
    } finally {
      sync.running = false;
      if (sync.pending) { sync.pending = false; syncNow(); }
    }
  }
  // -------------------------------------------------------------------
  //  Zuordnung: Welchem Konto gehören die Einträge auf diesem Gerät?
  // -------------------------------------------------------------------
  function switchOwner(id) {
    owner = id;
    lsSet(OWNER_KEY, id);
    state = loadLocal();
    // Offene Dialoge gehören noch zum vorherigen Konto
    eventQueue.length = 0;
    photoUrls.forEach(u => URL.revokeObjectURL(u));
    photoUrls.clear();
    photoPause = 0; photoError = false;
    if (modalOpen) closeModal();
    planOpen = false;
    lastDay = today();
    render();
  }
  // Einträge ohne Konto in das Konto übernehmen
  function adoptEntries(id) {
    const prevOwner = owner, prevState = state;
    state = merge(loadLocal(id), state);
    owner = id;
    if (!saveLocal() || !lsSet(OWNER_KEY, id)) { owner = prevOwner; state = prevState; return false; }
    lsSet(STORE_KEY, '');
    return true;
  }
  let askingOwner = false;
  // Ordnet die Anmeldung zu. Erst wenn owner zum Konto passt, wird synchronisiert.
  function bindOwner(session) {
    const id = session && session.user.id;
    if (!id || askingOwner) return;
    const fresh = !!lsGet(LOGIN_KEY);
    if (owner !== id) {
      if (owner || lsGet(OWNER_KEY) === id || !hasEntries(state)) switchOwner(id);
      else if (fresh) { askOwner(id); return; }
      else adoptEntries(id); // Gerät war schon vor dieser Version angemeldet
    }
    lsSet(LOGIN_KEY, '');
  }
  function askOwner(id) {
    askingOwner = true;
    const n = alive('quests').length;
    const finish = (take) => {
      if (!askingOwner) return;
      askingOwner = false;
      if (take && !adoptEntries(id)) toast('Übernehmen hat nicht geklappt', 'Deine Einträge sind noch da. Melde dich ab und wieder an, um es erneut zu versuchen.');
      if (owner !== id) switchOwner(id); else render();
      lsSet(LOGIN_KEY, '');
      syncNow();
    };
    openModal(`<h3>Gehören diese Einträge dir?</h3>
      <p>Auf diesem Gerät wurde schon etwas ohne Konto eingetragen${n ? ` (${n} ${n === 1 ? 'Quest' : 'Quests'})` : ''}. Soll es in dein Konto?</p>
      <p class="hint">Bei „Nein“ geht nichts verloren. Die Einträge bleiben getrennt und sind nach dem Abmelden wieder zu sehen.</p>
      <div class="actions">
        <button class="btn secondary" data-m="no">Nein, getrennt lassen</button>
        <button class="btn" data-m="yes">Ja, übernehmen</button>
      </div>`, (el) => {
      el.querySelector('[data-m=no]').onclick = () => { closeModal(); finish(false); };
      el.querySelector('[data-m=yes]').onclick = () => { closeModal(); finish(true); };
      // Tippen neben den Dialog zählt als „Nein“
      el.parentElement.addEventListener('click', (e) => { if (e.target === el.parentElement) finish(false); });
    });
  }
  async function logout() {
    lsSet(PUSH_WANT, ''); pushLost = false; pushHealAt = 0;
    if (pushDevice) await pushOff(true); // ein abgemeldetes Gerät bekommt keine Erinnerungen mehr
    const { error } = await sync.client.auth.signOut({ scope: 'local' }); // andere Geräte bleiben angemeldet
    if (error && sync.session) { toast('Abmelden hat nicht geklappt', 'Bist du online? Versuch es gleich noch einmal.'); return; }
    switchOwner('');
    toast('Abgemeldet');
  }
  // Ein anderer Tab hat das Konto gewechselt
  window.addEventListener('storage', (e) => {
    if (e.key === OWNER_KEY && (e.newValue || '') !== owner) { askingOwner = false; switchOwner(e.newValue || ''); }
  });

  // Liegt fest im Repository (siehe UEBERGABE.md, „Supabase-Bibliothek aktualisieren“)
  const SUPABASE_LIB = 'lib/supabase-2.121.0.js';
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Nicht geladen: ' + src));
      document.head.appendChild(s);
    });
  }
  async function initSync() {
    if (!SYNC_ENABLED) return;
    try {
      await loadScript(SUPABASE_LIB);
      sync.client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
      });
      const { data } = await sync.client.auth.getSession();
      sync.session = data.session;
      bindOwner(sync.session);
      sync.client.auth.onAuthStateChange((_evt, session) => {
        const was = !!sync.session;
        sync.session = session;
        bindOwner(session);
        if (!modalOpen) render();
        if (session && !was) { syncNow(); pushHeal(); }
      });
      render();
      if (sync.session) { syncNow(); pushHeal(); }
    } catch (err) {
      console.error(err);
      sync.error = 'Synchronisation konnte nicht geladen werden (offline?). Die App funktioniert trotzdem.';
      render();
    }
  }

  // Beim Zurückkehren zur App: aktualisieren (neuer Tag, andere Geräte)
  let lastDay = today();
  function refresh() {
    if (today() !== lastDay) { lastDay = today(); if (!modalOpen) render(); }
    syncNow();
    pushHeal();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
  window.addEventListener('focus', refresh);
  window.addEventListener('online', () => syncNow());
  setInterval(() => {
    renderHero(); // Restzeit des XP-Bonus aktuell halten
    if (today() !== lastDay) { lastDay = today(); if (!modalOpen) render(); }
    if (document.visibilityState === 'visible') syncNow();
  }, 60000);

  // -------------------------------------------------------------------
  //  Start
  // -------------------------------------------------------------------
  document.title = APP_NAME;
  // Aus einer Erinnerung geöffnet: gleich den passenden Reiter zeigen
  const startQs = new URLSearchParams(location.search), startTab = startQs.get('tab'), startQuest = startQs.get('quest');
  if (['today', 'quests', 'profile'].includes(startTab)) { tab = startTab; history.replaceState(null, '', location.pathname); }
  render();
  if (startQuest) setTimeout(() => questPrompt(startQuest, startQs.get('done') === '1'), 300);
  initSync();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const hadSW = !!navigator.serviceWorker.controller; // beim allerersten Start gibt es noch keinen
    navigator.serviceWorker.register('sw.js').then((reg) => {
      pushCheck().then(pushHeal);
      // Beim Zurückkehren in die App (iPhone lädt sie dabei nicht neu) nach einer neuen Version fragen
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => { pushDevice = false; });
    // Neue Version ist aktiv → Hinweis mit Knopf, statt die App zweimal schließen zu müssen
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSW || document.querySelector('.updatebar')) return;
      const bar = document.createElement('div');
      bar.className = 'updatebar';
      bar.innerHTML = '<span>✨ Eine neue Version ist da.</span><button class="btn small">Aktualisieren</button>';
      bar.querySelector('button').addEventListener('click', () => location.reload());
      document.body.appendChild(bar);
    });
  }
  // Versionsnummer für das Profil, aus dem Namen des Offline-Speichers (CACHE in sw.js)
  if (window.caches) caches.keys().then((keys) => {
    const v = keys.map(k => (k.match(/^questbuch-(v\d+)$/) || [])[1]).filter(Boolean).sort((a, b) => b.slice(1) - a.slice(1))[0];
    if (v) { appVersion = v; if (tab === 'profile' && !modalOpen) render(); }
  }).catch(() => {});
  // Eine Erinnerung wurde angetippt, während die App schon offen war
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'open-tab' && ['today', 'quests', 'profile'].includes(e.data.tab)) {
      tab = e.data.tab; if (!modalOpen) render();
      if (e.data.quest) questPrompt(e.data.quest, !!e.data.done);
    }
  });

  // Für Tests im Browser erreichbar
  window.__questbuch = { get state() { return state; }, levelInfo, computeStats, merge, completeQuest, questPrompt, totals, showReview, weekReview };
})();
