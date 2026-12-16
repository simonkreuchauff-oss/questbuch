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
    goblin: { id: 'goblin', name: 'Moosgoblin', level: 1, hp: 100, ac: 11, atk: 3, dmg: [6, 10], interval: 1.6, regen: 0, coins: 3, desc: 'Klein, frech und leicht zu beeindrucken.' },
    wolf: { id: 'wolf', name: 'Steinwolf', level: 3, hp: 170, ac: 13, atk: 4, dmg: [9, 14], interval: 1.2, regen: 0, coins: 6, desc: 'Schnell und zäh. Beißt gern zweimal hin.' },
    troll: { id: 'troll', name: 'Höhlentroll', level: 7, hp: 360, ac: 12, atk: 6, dmg: [14, 22], interval: 2.2, regen: 3, coins: 12, desc: 'Langsam, aber er haut kräftig und erholt sich.' }
  };

  function derive(cls, alloc, level, mealPct) {
    var c = CLASSES[cls];
    if (!c) return null;
    alloc = alloc || {};
    var s = {};
    STATS.forEach(function (st) { s[st.id] = c.base[st.id] + (alloc[st.id] || 0); });
    var prim = s[c.primary];
    var dmg = c.dmgBase + level * 0.5;
    Object.keys(c.dmgCoef).forEach(function (k) { dmg += s[k] * c.dmgCoef[k]; });
    var cost = Math.max(Math.ceil(c.ability.cost * 0.5), c.ability.cost - Math.floor(prim / c.costDiv));
    return {
      cls: cls, level: level, stats: s,
      maxHp: Math.round((25 + s.sta * 5 + (level - 1) * 4) * (1 + (mealPct || 0))),
      atkBonus: Math.floor(prim / 3),
      critMin: Math.max(14, 20 - Math.floor(s.agi / 4)),
      interval: 2.0 * c.speed / (1 + s.agi * 0.05),
      ac: 10 + Math.floor(s.agi / 3) + c.acBonus,
      dmg: dmg,
      res: c.res,
      ability: { name: c.ability.name, cost: cost, mult: c.ability.mult, hits: c.ability.hits, critBonus: c.ability.critBonus }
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

  // Simuliert einen Kampf. Gibt alle Würfe als Ereignisse zurück, damit die Oberfläche sie abspielen kann.
  function simulate(p, m, seed) {
    var rng = mulberry32(seed);
    var d = function (n) { return 1 + Math.floor(rng() * n); };
    var php = p.maxHp, mhp = m.hp, res = 0, t = 0, ev = [];
    var np = p.interval * 0.5, nm = m.interval * 0.5, nr = 1;

    function attackRoll(critMin) {
      var roll = d(20);
      var crit = roll >= critMin && roll !== 1;
      var hit = roll !== 1 && (crit || roll + p.atkBonus >= m.ac);
      return { roll: roll, crit: crit, hit: hit };
    }
    function playerDamage(mult, crit) {
      return Math.max(1, Math.round((p.dmg + d(4)) * mult * (crit ? 1.8 : 1)));
    }
    function playerAct() {
      res = Math.min(p.res.max, res + p.res.gain);
      var useAbility = res >= p.ability.cost;
      if (useAbility) res -= p.ability.cost;
      var hits = useAbility ? p.ability.hits : 1;
      var mult = useAbility ? p.ability.mult : 1;
      var critMin = p.critMin - (useAbility ? p.ability.critBonus : 0);
      for (var i = 0; i < hits && mhp > 0; i++) {
        var r = attackRoll(critMin);
        var dmg = r.hit ? playerDamage(mult, r.crit) : 0;
        mhp = Math.max(0, mhp - dmg);
        ev.push({ t: t, who: 'p', roll: r.roll, hit: r.hit, crit: r.crit, fumble: r.roll === 1, dmg: dmg, ability: useAbility ? p.ability.name : null, php: php, mhp: mhp, res: res });
      }
    }
    function monsterAct() {
      var roll = d(20);
      var crit = roll === 20;
      var hit = roll !== 1 && (crit || roll + m.atk >= p.ac);
      var dmg = 0;
      if (hit) {
        dmg = m.dmg[0] + Math.floor(rng() * (m.dmg[1] - m.dmg[0] + 1));
        if (crit) dmg = Math.round(dmg * 1.5);
        php = Math.max(0, php - dmg);
        if (p.res.hitGain) res = Math.min(p.res.max, res + p.res.hitGain);
      }
      ev.push({ t: t, who: 'm', roll: roll, hit: hit, crit: crit, fumble: roll === 1, dmg: dmg, php: php, mhp: mhp, res: res });
    }

    while (php > 0 && mhp > 0 && t < 90) {
      if (np <= nm) { t = np; playerAct(); np += p.interval; }
      else { t = nm; monsterAct(); nm += m.interval; }
      while (nr <= t) { if (m.regen && mhp > 0) mhp = Math.min(m.hp, mhp + m.regen); nr += 1; }
    }
    var win = mhp <= 0 && php > 0;
    return { win: win, timeout: !win && php > 0 && mhp > 0, events: ev, php: php, mhp: mhp, seconds: t };
  }

  window.QB_ARENA = { POINTS_PER_LEVEL: POINTS_PER_LEVEL, STATS: STATS, CLASSES: CLASSES, MONSTERS: MONSTERS, derive: derive, simulate: simulate };
})();
