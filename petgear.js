/* Ausrüstung für den Gefährten: Halsband, Umhang und Kopfschmuck. Gibt Bonuswerte in der Arena und ist am Bild zu sehen.
   Die Teile stehen in QB_ARENA.GEAR (slot pcollar, pcape, phat; pet: 1), Besitz wie bei der eigenen Ausrüstung in state.gear.
   Angelegt wird je Gefährte in settings.petEquip[tier][slot]. qbPetDress(tier, ausrüstung) liefert { back, front }:
   back wird hinter das Tier gezeichnet (Umhang), front davor. Zeichenfläche wie die Tiere: 64 × 64. */
(function () {
  'use strict';
  var AR = window.QB_ARENA;
  if (!AR || !window.qbAddRaw) return;
  var INK = '#2b170b';

  var SLOTS = [
    { id: 'pcollar', label: 'Halsband', title: 'Halsbänder' },
    { id: 'pcape', label: 'Umhang', title: 'Umhänge' },
    { id: 'phat', label: 'Kopf', title: 'Kopfschmuck' }
  ];
  function g(id, name, slot, r, bonus, price, desc) { AR.GEAR[id] = { id: id, name: name, slot: slot, r: r, bonus: bonus, price: price, desc: desc, pet: 1 }; }
  g('bellcollar', 'Glöckchenhalsband', 'pcollar', 'common', { agi: 2 }, 35, 'Bimmelt bei jedem Sprung.');
  g('starcollar', 'Sternhalsband', 'pcollar', 'common', { sta: 2 }, 35, 'Mit einem kleinen goldenen Stern.');
  g('rubycollar', 'Rubinhalsband', 'pcollar', 'rare', { str: 3, sta: 1 }, 100, 'Funkelt rot wie Glut.');
  g('petcape', 'Kleiner Umhang', 'pcape', 'common', { sta: 2 }, 40, 'Weht so schön im Wind.');
  g('starcape', 'Sternenumhang', 'pcape', 'rare', { int: 3, agi: 1 }, 110, 'Ein Stück Nachthimmel zum Umhängen.');
  g('herocape', 'Heldenumhang', 'pcape', 'epic', { sta: 3, str: 2, agi: 1 }, 210, 'Für kleine Heldinnen und Helden.');
  g('nightcap', 'Zipfelmütze', 'phat', 'common', { sta: 1, int: 1 }, 30, 'Gemütlich, auch tagsüber.');
  g('flowerwreath', 'Blumenkranz', 'phat', 'rare', { int: 2, agi: 1 }, 90, 'Duftet nach Frühlingswiese.');
  g('minicrown', 'Mini-Krone', 'phat', 'epic', { sta: 2, agi: 2, int: 2, str: 2 }, 220, 'Klein, aber königlich.');
  // Beute in der Arena: Gewöhnliches auf den ersten Stufen, Seltenes in der Mitte, Episches oben
  var LOOT = { 1: ['bellcollar', 'starcollar', 'nightcap'], 2: ['petcape', 'bellcollar', 'nightcap'], 3: ['rubycollar', 'flowerwreath', 'petcape'], 4: ['starcape', 'flowerwreath', 'rubycollar'], 5: ['starcape', 'herocape'], 7: ['herocape', 'minicrown'] };
  AR.STAGES.forEach(function (s) { (LOOT[s.id] || []).forEach(function (id) { s.pool.push(id); }); });
  AR.PET_GEAR_SLOTS = SLOTS;

  // Wo Hals und Kopf bei den Tieren sitzen: [x, y, Breite]
  var ANCHOR = {
    fox: { neck: [32, 41, 21], head: [32, 13, 24] },
    owl: { neck: [32, 51, 26], head: [32, 15, 26] },
    dragon: { neck: [32, 43, 22], head: [32, 11, 22] },
    unicorn: { neck: [32, 42, 20], head: [32, 13, 22] }
  };
  var f = function (n) { return Math.round(n * 10) / 10; };

  function collar(id, x, y, w) {
    var col = { bellcollar: '#d8402f', starcollar: '#8a5a32', rubycollar: '#e6aa35' }[id];
    var band = 'M' + f(x - w / 2) + ' ' + f(y - 1) + 'q' + f(w / 2) + ' 6 ' + w + ' 0';
    var s = '<path d="' + band + '" fill="none" stroke="' + INK + '" stroke-width="5"/><path d="' + band + '" fill="none" stroke="' + col + '" stroke-width="3"/>';
    var cy = y + 2.2;
    if (id === 'bellcollar') s += '<circle cx="' + x + '" cy="' + f(cy + 1.6) + '" r="2.6" fill="#ffd23f" stroke="' + INK + '" stroke-width="1.1"/><path d="M' + f(x - 1.4) + ' ' + f(cy + 2.4) + 'h2.8" stroke="' + INK + '" stroke-width=".8"/>';
    if (id === 'starcollar') s += star(x, cy + 1.8, 3, '#ffd23f');
    if (id === 'rubycollar') s += '<path d="M' + x + ' ' + f(cy - 0.8) + 'l2.6 2.8-2.6 2.8-2.6-2.8z" fill="#d8402f" stroke="' + INK + '" stroke-width="1"/><path d="M' + f(x - 0.8) + ' ' + f(cy + 1) + 'l.8-.9" stroke="#fff" stroke-width=".8"/>';
    return s;
  }
  function star(x, y, r, fill) {
    var d = '';
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + f(x + Math.cos(a) * rr) + ' ' + f(y + Math.sin(a) * rr); }
    return '<path d="' + d + 'z" fill="' + fill + '" stroke="' + INK + '" stroke-width=".9"/>';
  }
  function cape(id, x, y, w) {
    var c = { petcape: ['#d8402f', '#a52a23'], starcape: ['#3a3f8f', '#262a66'], herocape: ['#7b52b5', '#4f2f85'] }[id];
    var L = x - w * 0.55, R = x + w * 0.55, B = y + 23;
    var d = 'M' + f(L) + ' ' + y + 'Q' + f(x - w * 0.95) + ' ' + f(B - 6) + ' ' + f(x - w * 0.9) + ' ' + B + 'q' + f(w * 0.3) + ' -3 ' + f(w * 0.45) + ' 0q' + f(w * 0.25) + ' 3 ' + f(w * 0.45) + ' 0q' + f(w * 0.25) + ' -3 ' + f(w * 0.45) + ' 0q' + f(w * 0.25) + ' 3 ' + f(w * 0.45) + ' 0Q' + f(x + w * 0.95) + ' ' + f(B - 6) + ' ' + f(R) + ' ' + y + 'z';
    var back = '<path d="' + d + '" fill="' + c[0] + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M' + f(x + w * 0.35) + ' ' + f(y + 2) + 'Q' + f(x + w * 0.8) + ' ' + f(B - 6) + ' ' + f(x + w * 0.85) + ' ' + f(B - 1) + '" fill="none" stroke="' + c[1] + '" stroke-width="3"/>';
    if (id === 'starcape') back += star(x - w * 0.62, y + 14, 2.2, '#ffd23f') + star(x + w * 0.7, y + 9, 1.8, '#ffd23f') + star(x - w * 0.75, y + 21, 1.6, '#fff3c4');
    if (id === 'herocape') back += '<path d="M' + f(x - w * 0.9) + ' ' + f(B - 1.5) + 'q' + f(w * 0.3) + ' -3 ' + f(w * 0.45) + ' 0" fill="none" stroke="#ffd23f" stroke-width="1.6"/>';
    // Spange vorn am Hals
    var front = '<path d="M' + f(x - w * 0.42) + ' ' + f(y - 1) + 'q' + f(w * 0.42) + ' 4 ' + f(w * 0.84) + ' 0" fill="none" stroke="' + INK + '" stroke-width="4"/><path d="M' + f(x - w * 0.42) + ' ' + f(y - 1) + 'q' + f(w * 0.42) + ' 4 ' + f(w * 0.84) + ' 0" fill="none" stroke="' + c[0] + '" stroke-width="2.2"/>' +
      '<circle cx="' + x + '" cy="' + f(y + 1.2) + '" r="2.3" fill="#ffd23f" stroke="' + INK + '" stroke-width="1"/>';
    return { back: back, front: front };
  }
  function hat(id, x, y, w) {
    if (id === 'nightcap') {
      var b = y + 3;
      return '<path d="M' + f(x - w * 0.4) + ' ' + b + 'Q' + f(x - w * 0.2) + ' ' + f(y - 12) + ' ' + f(x + w * 0.55) + ' ' + f(y - 9) + 'Q' + f(x + w * 0.2) + ' ' + f(y - 4) + ' ' + f(x + w * 0.4) + ' ' + b + 'z" fill="#4f7fc4" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M' + f(x - w * 0.45) + ' ' + f(b + 1) + 'q' + f(w * 0.45) + ' -4 ' + f(w * 0.9) + ' 0" fill="none" stroke="' + INK + '" stroke-width="5"/><path d="M' + f(x - w * 0.45) + ' ' + f(b + 1) + 'q' + f(w * 0.45) + ' -4 ' + f(w * 0.9) + ' 0" fill="none" stroke="#fff" stroke-width="3"/>' +
        '<circle cx="' + f(x + w * 0.58) + '" cy="' + f(y - 9) + '" r="3" fill="#fff" stroke="' + INK + '" stroke-width="1.4"/>';
    }
    if (id === 'flowerwreath') {
      var s = '<path d="M' + f(x - w * 0.48) + ' ' + f(y + 1) + 'q' + f(w * 0.48) + ' -5 ' + f(w * 0.96) + ' 0" fill="none" stroke="#3f7a2a" stroke-width="2.4"/>';
      [-0.42, -0.21, 0, 0.21, 0.42].forEach(function (k, i) {
        var cx = x + k * w, cy = y + 1 - Math.cos(k * 2.4) * 3.4 + 0.6, col = ['#e58ab5', '#ffd23f', '#fff', '#9b6fd6', '#f27a5a'][i];
        for (var p = 0; p < 5; p++) { var a = p * 1.2566; s += '<circle cx="' + f(cx + Math.cos(a) * 1.9) + '" cy="' + f(cy + Math.sin(a) * 1.9) + '" r="1.7" fill="' + col + '" stroke="' + INK + '" stroke-width=".6"/>'; }
        s += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="1.1" fill="#ffd23f"/>';
      });
      return s;
    }
    if (id === 'minicrown') {
      var h = w * 0.42, l = x - w * 0.32, r = x + w * 0.32, bb = y + 2;
      return '<path d="M' + f(l) + ' ' + bb + 'L' + f(l - 1) + ' ' + f(bb - h) + 'L' + f(x - w * 0.16) + ' ' + f(bb - h * 0.55) + 'L' + x + ' ' + f(bb - h * 1.15) + 'L' + f(x + w * 0.16) + ' ' + f(bb - h * 0.55) + 'L' + f(r + 1) + ' ' + f(bb - h) + 'L' + f(r) + ' ' + bb + 'z" fill="#ffd23f" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M' + f(l) + ' ' + f(bb - 2.5) + 'H' + f(r) + '" stroke="#d9921f" stroke-width="1.6"/>' +
        '<circle cx="' + x + '" cy="' + f(bb - h * 0.45) + '" r="1.7" fill="#d8402f" stroke="' + INK + '" stroke-width=".8"/>' +
        '<circle cx="' + f(l - 1) + '" cy="' + f(bb - h) + '" r="1.1" fill="#fff3c4"/><circle cx="' + x + '" cy="' + f(bb - h * 1.15) + '" r="1.1" fill="#fff3c4"/><circle cx="' + f(r + 1) + '" cy="' + f(bb - h) + '" r="1.1" fill="#fff3c4"/>';
    }
    return '';
  }

  // eq: { pcollar, pcape, phat } mit Gegenstands-IDs
  window.qbPetDress = function (pet, eq) {
    var a = ANCHOR[pet] || ANCHOR.fox, back = '', front = '';
    eq = eq || {};
    if (eq.pcape && AR.GEAR[eq.pcape]) { var c = cape(eq.pcape, a.neck[0], a.neck[1], a.neck[2]); back += c.back; front += c.front; }
    if (eq.pcollar && AR.GEAR[eq.pcollar]) front += collar(eq.pcollar, a.neck[0], a.neck[1], a.neck[2]);
    if (eq.phat && AR.GEAR[eq.phat]) front += hat(eq.phat, a.head[0], a.head[1], a.head[2]);
    return { back: back, front: front };
  };

  // Symbole für Laden und Ausrüstung
  var COL = { common: '#c8c0b3', rare: '#7fb0e8', epic: '#b48be8' };
  Object.keys(AR.GEAR).forEach(function (id) {
    var it = AR.GEAR[id];
    if (!it.pet) return;
    var s = it.slot === 'pcollar' ? collar(id, 32, 30, 34) : it.slot === 'phat' ? hat(id, 32, 40, 40) : (function () { var c = cape(id, 32, 18, 26); return c.back + c.front; })();
    var k = { pcollar: 1.6, phat: 1.35, pcape: 1.45 }[it.slot]; // im Symbol größer zeigen
    s = '<g transform="translate(32 32) scale(' + k + ') translate(-32 -32)">' + s + '</g>';
    window.qbAddRaw('gear', id, { vb: '0 0 64 64', s: s, r: it.r, c: COL[it.r] });
  });
})();
