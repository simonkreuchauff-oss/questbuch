/* Questbuch-Arena: reine Charakter- und Kampflogik (ohne Oberfläche).
   Alles wird aus Klasse, verteilten Punkten und Level berechnet, nichts davon wird extra gespeichert. */
(function () {
  'use strict';

  var POINTS_PER_LEVEL = 3;
  var STATS = [
    { id: 'sta', label: 'Ausdauer', hint: 'Mehr Lebenspunkte' },
    { id: 'agi', label: 'Beweglichkeit', hint: 'Schneller, weicht aus, mehr kritische Treffer' },
    { id: 'int', label: 'Intelligenz', hint: 'Stärkt Magie, spart Ressourcen' },
    { id: 'str', label: 'Stärke', hint: 'Mehr Wucht bei Nahkampf-Schlägen' }
  ];

  // speed: kleiner = schneller. dmg = dmgBase + Summe(Stat * Faktor) + Level * 0,5
  var CLASSES = {
    krieger: {
      name: 'Krieger', desc: 'Hält viel aus und schlägt mit voller Wucht zu.',
      base: { sta: 8, agi: 4, int: 2, str: 9 }, primary: 'str', speed: 1.15, acBonus: 3,
      dmgBase: 2, dmgCoef: { str: 1.0 }, costDiv: 6,
      res: { name: 'Wut', max: 30, gain: 5, hitGain: 5 },
      ability: { name: 'Wuchtschlag', cost: 15, mult: 2.0, hits: 1, critBonus: 0 }
    },
    jaeger: {
      name: 'Jäger', desc: 'Flink und treffsicher, mit vielen kritischen Treffern.',
      base: { sta: 6, agi: 8, int: 3, str: 5 }, primary: 'agi', speed: 0.95, acBonus: 1,
      dmgBase: 2, dmgCoef: { agi: 1.0, str: 0.3 }, costDiv: 6,
      res: { name: 'Fokus', max: 30, gain: 7, hitGain: 0 },
      ability: { name: 'Gezielter Schuss', cost: 14, mult: 1.5, hits: 1, critBonus: 4 }
    },
    schurke: {
      name: 'Schurke', desc: 'Blitzschnell, greift zweimal an und trifft oft kritisch.',
      base: { sta: 5, agi: 10, int: 4, str: 4 }, primary: 'agi', speed: 0.85, acBonus: 0,
      dmgBase: 2, dmgCoef: { agi: 0.8, str: 0.2 }, costDiv: 6,
      res: { name: 'Energie', max: 30, gain: 8, hitGain: 0 },
      ability: { name: 'Hinterhalt', cost: 16, mult: 0.9, hits: 2, critBonus: 2 }
    },
    magier: {
      name: 'Magier', desc: 'Zaubert mächtig und kommt mit wenig Mana aus.',
      base: { sta: 4, agi: 5, int: 10, str: 2 }, primary: 'int', speed: 1.2, acBonus: 0,
      dmgBase: 1, dmgCoef: { int: 1.25 }, costDiv: 3,
      res: { name: 'Mana', max: 30, gain: 6, hitGain: 0 },
      ability: { name: 'Feuerball', cost: 14, mult: 2.2, hits: 1, critBonus: 0 }
    }
  };

  // Testmonster (eigene Erfindungen, angelehnt an klassische Fantasy-Gegner)
  var MONSTERS = {
    goblin: { id: 'goblin', name: 'Moosgoblin', level: 1, hp: 130, ac: 11, atk: 3, dmg: [7, 11], interval: 1.6, regen: 0, coins: 3, desc: 'Klein, frech und leicht zu beeindrucken.' },
    wolf: { id: 'wolf', name: 'Steinwolf', level: 3, hp: 230, ac: 13, atk: 4, dmg: [10, 15], interval: 1.2, regen: 0, coins: 6, desc: 'Schnell und zäh. Beißt gern zweimal hin.' },
    troll: { id: 'troll', name: 'Höhlentroll', level: 7, hp: 480, ac: 12, atk: 6, dmg: [16, 24], interval: 2.2, regen: 3, coins: 12, desc: 'Langsam, aber er haut kräftig und erholt sich.' }
  };

  // Ausrüstung: Bonuswerte auf die vier Werte. Alle Klassen dürfen alles tragen.
  var GEAR_SLOTS = [
    { id: 'weapon', label: 'Waffe', title: 'Waffen' },
    { id: 'head', label: 'Kopf', title: 'Kopfschutz' },
    { id: 'chest', label: 'Brust', title: 'Rüstung' },
    { id: 'trinket', label: 'Schmuck', title: 'Schmuck' }
  ];
  function g(id, name, slot, r, bonus, price, desc) { return { id: id, name: name, slot: slot, r: r, bonus: bonus, price: price, desc: desc }; }
  var GEAR = {};
  [
    g('club', 'Knüppel', 'weapon', 'common', { str: 2 }, 30, 'Schlicht, aber er trifft.'),
    g('dagger', 'Kurzdolch', 'weapon', 'common', { agi: 2 }, 30, 'Klein und flink.'),
    g('bow', 'Eschenbogen', 'weapon', 'common', { agi: 3 }, 45, 'Leicht zu spannen, schwer zu verfehlen.'),
    g('twig', 'Zweigstab', 'weapon', 'common', { int: 3 }, 45, 'Ein Ast mit etwas Magie darin.'),
    g('sword', 'Stahlschwert', 'weapon', 'rare', { str: 4, sta: 1 }, 110, 'Gute Klinge, gute Laune.'),
    g('starwand', 'Sternenstab', 'weapon', 'rare', { int: 4, agi: 2 }, 120, 'Funkelt, wenn du dich konzentrierst.'),
    g('axe', 'Runenaxt', 'weapon', 'epic', { str: 6, agi: 1 }, 220, 'Alte Runen, frisch geschliffen.'),
    g('cap', 'Lederkappe', 'head', 'common', { sta: 2 }, 25, 'Hält den Kopf warm.'),
    g('hood', 'Kapuze', 'head', 'common', { agi: 2 }, 30, 'Praktisch bei Regen und Monstern.'),
    g('helm', 'Eisenhelm', 'head', 'rare', { sta: 3, str: 1 }, 90, 'Dellen sind Erinnerungen.'),
    g('wizhat', 'Weisenhut', 'head', 'rare', { int: 3, sta: 1 }, 90, 'Spitz, schief und sehr schlau.'),
    g('tunic', 'Lederwams', 'chest', 'common', { sta: 3 }, 40, 'Robust und bequem.'),
    g('robe', 'Stoffrobe', 'chest', 'common', { int: 3 }, 40, 'Weit, weich, voller Taschen.'),
    g('chain', 'Kettenhemd', 'chest', 'rare', { sta: 5 }, 130, 'Klingt beim Gehen wie ein Glockenspiel.'),
    g('cloak', 'Schattenmantel', 'chest', 'rare', { agi: 3, sta: 2 }, 130, 'Fast unsichtbar bei Kerzenlicht.'),
    g('ring', 'Messingring', 'trinket', 'common', { sta: 2 }, 30, 'Glänzt mehr, als er kostet.'),
    g('horseshoe', 'Hufeisen', 'trinket', 'rare', { agi: 2, str: 2 }, 100, 'Mit Glück und Eisen.'),
    g('amulet', 'Amulett der Ruhe', 'trinket', 'rare', { int: 3, sta: 2 }, 100, 'Atme ein, atme aus.'),
    g('tooth', 'Drachenzahn', 'trinket', 'epic', { str: 4, agi: 4 }, 220, 'Etwas für ganz Mutige.')
  ].forEach(function (x) { GEAR[x.id] = x; });

  // Tränke: Buffs für den nächsten Kampf (werden vorher ausgewählt und dabei verbraucht)
  var POTIONS = {
    heal: { id: 'heal', name: 'Heiltrank', price: 12, desc: '+25 % Lebenspunkte im nächsten Kampf', buff: { hp: 0.25 } },
    power: { id: 'power', name: 'Krafttrank', price: 15, desc: '+25 % Schaden im nächsten Kampf', buff: { dmg: 0.25 } },
    speed: { id: 'speed', name: 'Flinktrank', price: 15, desc: 'Du greifst 20 % schneller an', buff: { spd: 0.2 } },
    lucky: { id: 'lucky', name: 'Glückstrank', price: 18, desc: 'Kritische Treffer kommen etwas häufiger', buff: { crit: 2 } }
  };

  // Beute nach Siegen
  var DROPS = {
    goblin: { chance: 0.3, pool: ['club', 'dagger', 'cap', 'hood', 'tunic', 'ring', 'robe', 'twig', 'bow'] },
    wolf: { chance: 0.35, pool: ['bow', 'twig', 'hood', 'tunic', 'robe', 'helm', 'wizhat', 'cloak', 'horseshoe', 'sword'] },
    troll: { chance: 0.4, pool: ['sword', 'starwand', 'helm', 'wizhat', 'chain', 'cloak', 'amulet', 'axe', 'tooth'] }
  };

  function derive(cls, alloc, level, mealPct, bonus, buff) {
    var c = CLASSES[cls];
    if (!c) return null;
    alloc = alloc || {};
    bonus = bonus || {};
    buff = buff || {};
    var s = {};
    STATS.forEach(function (st) { s[st.id] = c.base[st.id] + (alloc[st.id] || 0) + (bonus[st.id] || 0); });
    var prim = s[c.primary];
    var dmg = c.dmgBase + level * 0.5;
    Object.keys(c.dmgCoef).forEach(function (k) { dmg += s[k] * c.dmgCoef[k]; });
    dmg *= 1 + (buff.dmg || 0);
    var cost = Math.max(Math.ceil(c.ability.cost * 0.5), c.ability.cost - Math.floor(prim / c.costDiv));
    return {
      cls: cls, level: level, stats: s,
      maxHp: Math.round((25 + s.sta * 5 + (level - 1) * 4) * (1 + (mealPct || 0) + (buff.hp || 0))),
      atkBonus: Math.floor(prim / 3),
      critMin: Math.max(14, 20 - Math.floor(s.agi / 4) - (buff.crit || 0)),
      interval: 2.0 * c.speed / (1 + s.agi * 0.05) * (1 - (buff.spd || 0)),
      ac: 10 + Math.floor(s.agi / 3) + c.acBonus,
      dmg: dmg,
      res: c.res,
      ability: { name: c.ability.name, cost: cost, mult: c.ability.mult, hits: c.ability.hits, critBonus: c.ability.critBonus }
    };
  }

  // Begleiter (die gefundenen Tiere). Sie kämpfen mit, haben eigene Werte und bekommen pro Level 2 Punkte.
  var PET_POINTS_PER_LEVEL = 2;
  var PET_TYPES = {
    fox: { title: 'Katze', desc: 'Flink, mit vielen kritischen Treffern.', base: { sta: 4, agi: 9, int: 3, str: 3 }, primary: 'agi', speed: 0.9, dmgBase: 1, dmgCoef: { agi: 0.8, str: 0.2 } },
    owl: { title: 'Eule', desc: 'Weise und treffsicher.', base: { sta: 4, agi: 5, int: 8, str: 2 }, primary: 'int', speed: 1.1, dmgBase: 1, dmgCoef: { int: 1.0 } },
    dragon: { title: 'Drache', desc: 'Langsam, aber mit Feuer hinter jedem Schlag.', base: { sta: 6, agi: 3, int: 4, str: 8 }, primary: 'str', speed: 1.3, dmgBase: 2, dmgCoef: { str: 1.0 } },
    unicorn: { title: 'Einhorn', desc: 'Heilt dich mit seinem Glanz.', base: { sta: 7, agi: 5, int: 6, str: 3 }, primary: 'int', speed: 1.2, dmgBase: 1, dmgCoef: { int: 0.6 }, heal: true }
  };

  function derivePet(type, alloc, level, mealPct) {
    var t = PET_TYPES[type];
    if (!t) return null;
    alloc = alloc || {};
    var s = {};
    STATS.forEach(function (st) { s[st.id] = t.base[st.id] + (alloc[st.id] || 0); });
    var dmg = t.dmgBase + level * 0.4;
    Object.keys(t.dmgCoef).forEach(function (k) { dmg += s[k] * t.dmgCoef[k]; });
    return {
      type: type, level: level, stats: s,
      maxHp: Math.round((20 + s.sta * 4 + (level - 1) * 3) * (1 + (mealPct || 0))),
      atkBonus: Math.floor(s[t.primary] / 3),
      critMin: Math.max(14, 20 - Math.floor(s.agi / 4)),
      interval: 2.2 * t.speed / (1 + s.agi * 0.05),
      ac: 10 + Math.floor(s.agi / 3),
      dmg: dmg,
      heal: t.heal ? { every: 5, amount: Math.round(2 + s.int * 0.6 + level) } : null
    };
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Simuliert einen Kampf. c ist der Begleiter (optional). Alle Würfe kommen als Ereignisse zurück.
  function simulate(p, m, seed, c) {
    var rng = mulberry32(seed);
    var d = function (n) { return 1 + Math.floor(rng() * n); };
    var php = p.maxHp, mhp = m.hp, chp = c ? c.maxHp : 0, res = 0, t = 0, ev = [];
    var np = p.interval * 0.5, nm = m.interval * 0.5, nc = c ? c.interval * 0.6 : Infinity, nh = 5, nr = 1;

    function push(o) { o.t = t; o.php = php; o.chp = chp; o.mhp = mhp; o.res = res; ev.push(o); }
    function roll20(atk, critMin, ac) {
      var roll = d(20);
      var crit = roll >= critMin && roll !== 1;
      var hit = roll !== 1 && (crit || roll + atk >= ac);
      return { roll: roll, crit: crit, hit: hit, fumble: roll === 1 };
    }
    function playerAct() {
      res = Math.min(p.res.max, res + p.res.gain);
      var useAbility = res >= p.ability.cost;
      if (useAbility) res -= p.ability.cost;
      var hits = useAbility ? p.ability.hits : 1;
      var mult = useAbility ? p.ability.mult : 1;
      var critMin = p.critMin - (useAbility ? p.ability.critBonus : 0);
      for (var i = 0; i < hits && mhp > 0; i++) {
        var r = roll20(p.atkBonus, critMin, m.ac);
        var dmg = r.hit ? Math.max(1, Math.round((p.dmg + d(4)) * mult * (r.crit ? 1.8 : 1))) : 0;
        mhp = Math.max(0, mhp - dmg);
        push({ who: 'p', roll: r.roll, hit: r.hit, crit: r.crit, fumble: r.fumble, dmg: dmg, ability: useAbility ? p.ability.name : null });
      }
    }
    function companionAct() {
      var r = roll20(c.atkBonus, c.critMin, m.ac);
      var dmg = r.hit ? Math.max(1, Math.round((c.dmg + d(4)) * (r.crit ? 1.8 : 1))) : 0;
      mhp = Math.max(0, mhp - dmg);
      push({ who: 'c', roll: r.roll, hit: r.hit, crit: r.crit, fumble: r.fumble, dmg: dmg });
    }
    function companionHeal() {
      var n = Math.min(c.heal.amount, p.maxHp - php);
      php += n;
      push({ who: 'c', heal: n });
    }
    function monsterAct() {
      var toPet = c && chp > 0 && rng() < 0.35;
      var ac = toPet ? c.ac : p.ac;
      var roll = d(20);
      var crit = roll === 20;
      var hit = roll !== 1 && (crit || roll + m.atk >= ac);
      var dmg = 0, down = false;
      if (hit) {
        dmg = m.dmg[0] + Math.floor(rng() * (m.dmg[1] - m.dmg[0] + 1));
        if (crit) dmg = Math.round(dmg * 1.5);
        if (toPet) { chp = Math.max(0, chp - dmg); down = chp === 0; }
        else { php = Math.max(0, php - dmg); if (p.res.hitGain) res = Math.min(p.res.max, res + p.res.hitGain); }
      }
      push({ who: 'm', tgt: toPet ? 'c' : 'p', roll: roll, hit: hit, crit: crit, fumble: roll === 1, dmg: dmg, down: down });
    }

    while (php > 0 && mhp > 0 && t < 90) {
      var next = Math.min(np, nm, nc, c && c.heal && chp > 0 ? nh : Infinity);
      t = next;
      if (next === np) { playerAct(); np += p.interval; }
      else if (next === nm) { monsterAct(); nm += m.interval; }
      else if (next === nc) { if (chp > 0) companionAct(); nc += c.interval; }
      else { if (chp > 0 && php < p.maxHp) companionHeal(); nh += c.heal.every; }
      while (nr <= t) { if (m.regen && mhp > 0) mhp = Math.min(m.hp, mhp + m.regen); nr += 1; }
    }
    var win = mhp <= 0 && php > 0;
    return { win: win, timeout: !win && php > 0 && mhp > 0, events: ev, php: php, chp: chp, mhp: mhp, seconds: t };
  }

  window.QB_ARENA = { POINTS_PER_LEVEL: POINTS_PER_LEVEL, STATS: STATS, CLASSES: CLASSES, MONSTERS: MONSTERS, GEAR_SLOTS: GEAR_SLOTS, GEAR: GEAR, POTIONS: POTIONS, DROPS: DROPS, PET_TYPES: PET_TYPES, PET_POINTS_PER_LEVEL: PET_POINTS_PER_LEVEL, derive: derive, derivePet: derivePet, simulate: simulate };
})();
