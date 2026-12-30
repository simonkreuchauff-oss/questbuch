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
  // v36 ausgeglichen: Beweglichkeit wirkt auf Tempo, Kritisch und Rüstung, daher bei Jäger und Schurke kleinere Schadensfaktoren
  var CLASSES = {
    krieger: {
      name: 'Krieger', desc: 'Hält viel aus und schlägt mit voller Wucht zu.',
      base: { sta: 8, agi: 4, int: 2, str: 9 }, primary: 'str', speed: 1.15, acBonus: 3,
      dmgBase: 2, dmgCoef: { str: 1.15 }, costDiv: 6,
      res: { name: 'Wut', max: 30, gain: 5, hitGain: 5 },
      ability: { name: 'Wuchtschlag', cost: 15, mult: 2.0, hits: 1, critBonus: 0 }
    },
    jaeger: {
      name: 'Jäger', desc: 'Flink und treffsicher, mit vielen kritischen Treffern.',
      base: { sta: 6, agi: 8, int: 3, str: 5 }, primary: 'agi', speed: 0.95, acBonus: 0,
      dmgBase: 2, dmgCoef: { agi: 0.6, str: 0.25 }, costDiv: 6,
      res: { name: 'Fokus', max: 30, gain: 7, hitGain: 0 },
      ability: { name: 'Gezielter Schuss', cost: 14, mult: 1.5, hits: 1, critBonus: 2 }
    },
    schurke: {
      name: 'Schurke', desc: 'Blitzschnell, greift zweimal an und trifft oft kritisch.',
      base: { sta: 5, agi: 10, int: 4, str: 4 }, primary: 'agi', speed: 0.85, acBonus: 0,
      dmgBase: 2, dmgCoef: { agi: 0.45, str: 0.2 }, costDiv: 6,
      res: { name: 'Energie', max: 30, gain: 8, hitGain: 0 },
      ability: { name: 'Hinterhalt', cost: 16, mult: 0.9, hits: 2, critBonus: 2 }
    },
    magier: {
      name: 'Magier', desc: 'Zaubert mächtig und kommt mit wenig Mana aus.',
      base: { sta: 4, agi: 5, int: 10, str: 2 }, primary: 'int', speed: 1.2, acBonus: 0,
      dmgBase: 1, dmgCoef: { int: 1.4 }, costDiv: 3,
      res: { name: 'Mana', max: 30, gain: 6, hitGain: 0 },
      ability: { name: 'Feuerball', cost: 14, mult: 2.2, hits: 1, critBonus: 0 }
    }
  };

  // Gegner nach Stufe (eigene Erfindungen, angelehnt an klassische Fantasy-Gegner).
  // Pro Stufe wird vor dem Kampf zufällig einer der Gegner gezogen. level = empfohlenes Level.
  var MONSTERS = {};
  function m(id, name, level, hp, ac, atk, dmg, interval, regen, coins, desc) {
    MONSTERS[id] = { id: id, name: name, level: level, hp: hp, ac: ac, atk: atk, dmg: dmg, interval: interval, regen: regen, coins: coins, desc: desc };
  }
  m('goblin', 'Moosgoblin', 1, 130, 11, 3, [7, 11], 1.6, 0, 3, 'Klein, frech und leicht zu beeindrucken.');
  m('glibber', 'Glibberling', 1, 195, 9, 2, [8, 13], 1.7, 0, 3, 'Wackelt mehr, als er kämpft.');
  m('wusel', 'Staubwusel', 1, 140, 12, 3, [6, 10], 1.2, 0, 3, 'Wohnt unterm Bett und ist schnell beleidigt.');
  m('pilz', 'Grummelpilz', 2, 230, 10, 4, [12, 19], 2.1, 1, 4, 'Schlecht gelaunt seit dem letzten Regen.');
  m('ratte', 'Käseratte', 2, 190, 12, 4, [9, 14], 1.3, 0, 4, 'Verteidigt ihren Käse mit vollem Einsatz.');
  m('fleder', 'Flatterschreck', 2, 165, 14, 4, [10, 15], 1.4, 0, 4, 'Schwer zu treffen und furchtbar neugierig.');
  m('wolf', 'Steinwolf', 3, 230, 13, 4, [10, 15], 1.2, 0, 6, 'Schnell und zäh. Beißt gern zweimal hin.');
  m('irrlicht', 'Irrlicht', 3, 210, 15, 5, [12, 18], 1.5, 0, 6, 'Flackert mal hier, mal dort.');
  m('skelett', 'Klapperskelett', 3, 265, 12, 5, [14, 20], 1.8, 0, 6, 'Hat nichts auf den Rippen, aber viel Humor.');
  m('dorn', 'Dornenmaul', 4, 355, 11, 5, [18, 26], 1.9, 2, 8, 'Eine Blume mit großem Appetit.');
  m('geist', 'Seufzergeist', 4, 270, 15, 6, [14, 20], 1.5, 0, 8, 'Will eigentlich nur, dass jemand zuhört.');
  m('mimik', 'Truhenmimik', 4, 315, 13, 5, [20, 29], 2.2, 0, 8, 'Sieht aus wie Beute, beißt aber.');
  // Glutberg und Boss seit v36 stärker (+25 % Lebenspunkte, +15 % Schaden)
  m('golem', 'Felsgolem', 5, 545, 14, 5, [28, 38], 2.5, 0, 10, 'Bewegt sich selten. Wenn doch, dann gründlich.');
  m('echse', 'Glutechse', 5, 500, 13, 6, [17, 25], 1.3, 0, 10, 'Heißblütig und ziemlich flink.');
  m('ritter', 'Schattenritter', 5, 455, 15, 6, [22, 31], 1.8, 0, 10, 'Höflich, aber hartnäckig.');
  m('troll', 'Höhlentroll', 7, 880, 12, 6, [29, 43], 2.2, 3, 12, 'Langsam, aber er haut kräftig und erholt sich.');

  // Stufen in der Arena, je mit Beute nach Siegen
  var STAGES = [
    // minLevel: ab diesem Level lässt sich die Stufe betreten (v36)
    { id: 1, minLevel: 1, name: 'Stufe 1', title: 'Moosige Wiese', chance: 0.3, pool: ['club', 'dagger', 'cap', 'hood', 'headband', 'tunic', 'ring', 'robe', 'twig', 'feathercharm'] },
    { id: 2, minLevel: 2, name: 'Stufe 2', title: 'Alter Keller', chance: 0.3, pool: ['bow', 'spear', 'twig', 'hood', 'headband', 'vest', 'tunic', 'robe', 'ring', 'feathercharm', 'helm'] },
    { id: 3, minLevel: 4, name: 'Stufe 3', title: 'Nebelpfad', chance: 0.35, pool: ['bow', 'spear', 'sword', 'helm', 'wizhat', 'laurel', 'vest', 'cloak', 'horseshoe', 'bracer'] },
    { id: 4, minLevel: 6, name: 'Stufe 4', title: 'Vergessenes Gewölbe', chance: 0.35, pool: ['sword', 'crossbow', 'starwand', 'laurel', 'wizhat', 'chain', 'scale', 'cloak', 'amulet', 'bracer'] },
    { id: 5, minLevel: 8, name: 'Stufe 5', title: 'Glutberg', chance: 0.4, pool: ['crossbow', 'starwand', 'grimoire', 'axe', 'crown', 'chain', 'scale', 'plate', 'amulet', 'moonring'] },
    { id: 7, minLevel: 10, name: 'Boss', title: 'Trollhöhle', chance: 0.4, pool: ['grimoire', 'axe', 'crown', 'plate', 'moonring', 'tooth', 'starwand', 'crossbow', 'scale', 'amulet'] }
  ];
  STAGES.forEach(function (s) { s.mons = Object.keys(MONSTERS).filter(function (k) { return MONSTERS[k].level === s.id; }); });

  // Trophäen: Andenken an besiegte Gegner. Gezählt werden sie aus den Kämpfen (battles.trophy).
  var TROPHY_CHANCE = 0.4;
  var TROPHIES = {
    goblin: { n: 'Moosiger Ohrring', r: 'common', d: 'Hat er dir freiwillig geschenkt. Fast.' },
    glibber: { n: 'Glibberwürfel', r: 'common', d: 'Wackelt noch ein bisschen nach.' },
    wusel: { n: 'Flusenknäuel', r: 'common', d: 'Mit Schleife. Eigentlich ganz niedlich.' },
    pilz: { n: 'Leuchtpilz', r: 'common', d: 'Leuchtet auch, wenn die Laune mal nicht mitmacht.' },
    ratte: { n: 'Ehrenkäse', r: 'common', d: 'Aus Respekt mit dir geteilt.' },
    fleder: { n: 'Flügelfächer', r: 'common', d: 'Sorgt für frischen Wind.' },
    wolf: { n: 'Steinkralle', r: 'rare', d: 'Schwer, glatt und sehr beeindruckend.' },
    irrlicht: { n: 'Licht im Glas', r: 'rare', d: 'Es wollte gern mitkommen.' },
    skelett: { n: 'Knochen mit Schleife', r: 'rare', d: 'Er hat ja noch genug davon.' },
    dorn: { n: 'Dornenrose', r: 'rare', d: 'Auch Stacheliges kann blühen.' },
    geist: { n: 'Geisterglocke', r: 'rare', d: 'Klingt leise, wenn jemand an dich denkt.' },
    mimik: { n: 'Goldzahn', r: 'rare', d: 'Das Lächeln der Truhe fehlt jetzt eine Ecke.' },
    golem: { n: 'Runenstein', r: 'epic', d: 'Warm in der Hand, auch im Winter.' },
    echse: { n: 'Glutschuppe', r: 'epic', d: 'Glüht weiter, auch nach langen Tagen.' },
    ritter: { n: 'Schatten\u00ADwappen', r: 'epic', d: 'Mit einer Verbeugung überreicht.' },
    troll: { n: 'Trollhorn', r: 'legendary', d: 'So groß wie dein Mut.' }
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
    g('spear', 'Jagdspeer', 'weapon', 'common', { str: 2, agi: 1 }, 45, 'Hält Monster auf höflichen Abstand.'),
    g('crossbow', 'Armbrust', 'weapon', 'rare', { agi: 4, sta: 1 }, 115, 'Klick, klack, getroffen.'),
    g('grimoire', 'Wachsames Zauberbuch', 'weapon', 'epic', { int: 6, sta: 1 }, 220, 'Liest manchmal zurück.'),
    g('axe', 'Runenaxt', 'weapon', 'epic', { str: 6, agi: 1 }, 220, 'Alte Runen, frisch geschliffen.'),
    g('cap', 'Lederkappe', 'head', 'common', { sta: 2 }, 25, 'Hält den Kopf warm.'),
    g('hood', 'Kapuze', 'head', 'common', { agi: 2 }, 30, 'Praktisch bei Regen und Monstern.'),
    g('helm', 'Eisenhelm', 'head', 'rare', { sta: 3, str: 1 }, 90, 'Dellen sind Erinnerungen.'),
    g('wizhat', 'Weisenhut', 'head', 'rare', { int: 3, sta: 1 }, 90, 'Spitz, schief und sehr schlau.'),
    g('headband', 'Rotes Stirnband', 'head', 'common', { str: 2 }, 30, 'Sitzt fest, wenn es ernst wird.'),
    g('laurel', 'Lorbeerkranz', 'head', 'rare', { agi: 3, sta: 1 }, 90, 'Für alles, was du schon geschafft hast.'),
    g('crown', 'Sternenkrone', 'head', 'epic', { sta: 2, agi: 2, int: 2, str: 2 }, 220, 'Steht dir wirklich gut.'),
    g('tunic', 'Lederwams', 'chest', 'common', { sta: 3 }, 40, 'Robust und bequem.'),
    g('robe', 'Stoffrobe', 'chest', 'common', { int: 3 }, 40, 'Weit, weich, voller Taschen.'),
    g('chain', 'Kettenhemd', 'chest', 'rare', { sta: 5 }, 130, 'Klingt beim Gehen wie ein Glockenspiel.'),
    g('cloak', 'Schattenmantel', 'chest', 'rare', { agi: 3, sta: 2 }, 130, 'Fast unsichtbar bei Kerzenlicht.'),
    g('vest', 'Reiseweste', 'chest', 'common', { agi: 2, sta: 1 }, 40, 'Sieben Taschen, alle nützlich.'),
    g('scale', 'Schuppenpanzer', 'chest', 'rare', { sta: 3, str: 2 }, 130, 'Glitzert wie ein Fisch im Mondschein.'),
    g('plate', 'Prunkharnisch', 'chest', 'epic', { sta: 6, str: 2 }, 230, 'Blitzblank poliert und sehr stabil.'),
    g('ring', 'Messingring', 'trinket', 'common', { sta: 2 }, 30, 'Glänzt mehr, als er kostet.'),
    g('horseshoe', 'Hufeisen', 'trinket', 'rare', { agi: 2, str: 2 }, 100, 'Mit Glück und Eisen.'),
    g('amulet', 'Amulett der Ruhe', 'trinket', 'rare', { int: 3, sta: 2 }, 100, 'Atme ein, atme aus.'),
    g('feathercharm', 'Federkette', 'trinket', 'common', { agi: 2 }, 30, 'Drei Federn, ein leichter Schritt.'),
    g('bracer', 'Bronzearmreif', 'trinket', 'rare', { str: 3, sta: 2 }, 100, 'Für einen starken Arm.'),
    g('moonring', 'Mondring', 'trinket', 'epic', { int: 5, sta: 3 }, 220, 'Leuchtet, wenn es dunkel wird.'),
    g('tooth', 'Drachenzahn', 'trinket', 'epic', { str: 4, agi: 4 }, 220, 'Etwas für ganz Mutige.')
  ].forEach(function (x) {
    // v36: Ausrüstung zählt nur noch halb so viel (aufgerundet), damit Level und Punkte mehr ausmachen
    Object.keys(x.bonus).forEach(function (k) { x.bonus[k] = Math.ceil(x.bonus[k] / 2); });
    GEAR[x.id] = x;
  });

  // Tränke: Buffs für den nächsten Kampf (werden vorher ausgewählt und dabei verbraucht)
  var POTIONS = {
    heal: { id: 'heal', name: 'Heiltrank', price: 12, desc: '+25 % Lebenspunkte im nächsten Kampf', buff: { hp: 0.25 } },
    power: { id: 'power', name: 'Krafttrank', price: 15, desc: '+25 % Schaden im nächsten Kampf', buff: { dmg: 0.25 } },
    speed: { id: 'speed', name: 'Flinktrank', price: 15, desc: 'Du greifst 20 % schneller an', buff: { spd: 0.2 } },
    lucky: { id: 'lucky', name: 'Glückstrank', price: 18, desc: 'Kritische Treffer kommen etwas häufiger', buff: { crit: 2 } }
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
      critMin: Math.max(15, 20 - Math.floor(s.agi / 5) - (buff.crit || 0)),
      interval: 2.0 * c.speed / (1 + s.agi * 0.03) * (1 - (buff.spd || 0)),
      ac: 10 + Math.floor(s.agi / 4) + c.acBonus,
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

  function derivePet(type, alloc, level, mealPct, bonus) { // bonus: Ausrüstung des Gefährten (petgear.js)
    var t = PET_TYPES[type];
    if (!t) return null;
    alloc = alloc || {};
    var s = {};
    bonus = bonus || {};
    STATS.forEach(function (st) { s[st.id] = t.base[st.id] + (alloc[st.id] || 0) + (bonus[st.id] || 0); });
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

  window.QB_ARENA = { POINTS_PER_LEVEL: POINTS_PER_LEVEL, STATS: STATS, CLASSES: CLASSES, MONSTERS: MONSTERS, GEAR_SLOTS: GEAR_SLOTS, GEAR: GEAR, POTIONS: POTIONS, STAGES: STAGES, TROPHIES: TROPHIES, TROPHY_CHANCE: TROPHY_CHANCE, PET_TYPES: PET_TYPES, PET_POINTS_PER_LEVEL: PET_POINTS_PER_LEVEL, derive: derive, derivePet: derivePet, simulate: simulate };
})();
