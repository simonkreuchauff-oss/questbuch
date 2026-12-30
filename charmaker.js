/* Charakter-Erstellung: eine Ganzkörper-Figur aus Teilen (Gesicht, Haare, Kleidung, Kopf, Hals, Brille, Schuhe, Hand).
   Zeichenfläche 120 × 170, die Figur steht mit den Füßen bei y = 150. Kontur wie bei allen Zeichnungen: #2b170b.
   QB_CHAR.PARTS[slot] = [{ id, n (Name), get (wie man es bekommt) }]. get:
     undefined → von Anfang an da · { price, lvl } → Laden (auch als Fund nach Quests) · { gear } → Arena-Ausrüstung im Besitz
     { season, need } → so viele erledigte Quests in dieser Jahreszeit (über alle Jahre gezählt)
   Ein Aussehen (settings.look) ist ein Objekt { skin, face, beard, glasses, hair, hairCol, top, topCol, bottom, bottomCol,
   coat, coatCol, hat, hatCol, neck, neckCol, shoes, shoesCol, item }. Was fehlt, ergänzt QB_CHAR.fill(). */
(function () {
  'use strict';
  var INK = '#2b170b', SW = 3;
  function shade(hex, k) {
    var n = parseInt(String(hex || '#888888').slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); });
    return '#' + ((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1);
  }
  function P(d, fill, w) { return '<path d="' + d + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="' + (w || SW) + '"/>'; }
  function F(d, fill, op) { return '<path d="' + d + '" fill="' + fill + '"' + (op ? ' opacity="' + op + '"' : '') + '/>'; }
  function L(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + (col || INK) + '" stroke-width="' + (w || 2) + '"/>'; }
  function limb(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (w + SW * 2) + '"/><path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '"/>'; }
  function C(x, y, r, fill, w) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="' + (w == null ? SW : w) + '"/>'; }
  function E(x, y, rx, ry, fill, w) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="' + (w == null ? SW : w) + '"/>'; }
  var f1 = function (n) { return Math.round(n * 10) / 10; };
  function flower(x, y, r, col) { var s = ''; for (var p = 0; p < 5; p++) { var a = p * 1.2566; s += C(f1(x + Math.cos(a) * r), f1(y + Math.sin(a) * r), f1(r * 0.9), col, 0.8); } return s + '<circle cx="' + x + '" cy="' + y + '" r="' + f1(r * 0.55) + '" fill="#ffd23f" stroke="' + INK + '" stroke-width=".6"/>'; }
  function star(x, y, r, fill) { var d = ''; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + f1(x + Math.cos(a) * rr) + ' ' + f1(y + Math.sin(a) * rr); } return P(d + 'Z', fill, 1.2); }
  function leaf(x, y, a, col) { return '<path transform="translate(' + x + ' ' + y + ') rotate(' + a + ')" d="M0 0Q4 -5 0 -10Q-4 -5 0 0Z" fill="' + col + '" stroke="' + INK + '" stroke-width=".9"/>'; }

  var COLORS = {
    skin: ['#fde0c5', '#f6cfa8', '#f1c095', '#e0a979', '#d69a6b', '#b97a4f', '#a86b45', '#8a5636', '#6e4429', '#4f2f1c'],
    hair: ['#2b1a10', '#4a2e1a', '#7a4a26', '#a86a3a', '#c8502a', '#e2b24a', '#f0dca0', '#9a9aa6', '#f4f1ea', '#e58ab5', '#8f6fd6', '#4fa3c7', '#4f9a5a'],
    cloth: ['#d8402f', '#f27a5a', '#ffd23f', '#4f9a5a', '#3f7a2a', '#4fa3c7', '#3f6fb5', '#2b3a6b', '#9b6fd6', '#e58ab5', '#7a5233', '#4a4a58', '#f4f1ea', '#2b2b38']
  };

  // ---------- Frisuren: back hinter dem Körper, front über der Stirn ----------
  var HAIR = {
    short: { front: function (c) { return P('M32 54Q30 24 60 23Q90 24 88 54Q84 40 72 36Q66 43 52 39Q40 41 32 54Z', c) + L('M66 30Q70 34 72 36M50 29Q46 33 44 38M58 27Q57 32 54 37', shade(c, -0.3), 1.5) + L('M40 32Q48 27 56 27', shade(c, 0.3), 1.6); } },
    long: {
      back: function (c) { return P('M34 46Q30 24 60 23Q90 24 86 46L92 100Q80 106 72 94L48 94Q40 106 28 100Z', shade(c, -0.12)) + L('M33 60L32 94M87 60L88 94M38 80L37 96M82 80L83 96', shade(c, -0.35), 1.5); },
      front: function (c) { return P('M31 60Q28 24 60 23Q92 24 89 60Q85 42 66 34Q60 44 44 42Q35 46 31 60Z', c) + L('M66 34Q64 28 60 24M52 33Q46 38 42 42M74 36Q80 42 84 50', shade(c, -0.3), 1.5) + L('M40 32Q50 26 58 26', shade(c, 0.3), 1.6); }
    },
    bob: {
      back: function (c) { return P('M32 46Q30 24 60 23Q90 24 88 46L91 76Q81 80 76 72L44 72Q39 80 29 76Z', shade(c, -0.12)) + L('M34 60L33 74M86 60L87 74', shade(c, -0.35), 1.5); },
      front: function (c) { return P('M31 58Q29 24 60 23Q91 24 89 58L86 44Q60 38 34 44Z', c) + L('M44 41L45 34M54 40L54 32M66 40L66 32M76 41L75 34', shade(c, -0.3), 1.4) + L('M40 31Q50 26 58 26', shade(c, 0.3), 1.6); }
    },
    bun: {
      back: function (c) { return C(60, 21, 11, c) + L('M53 18Q60 14 67 18M52 24Q60 28 68 24', shade(c, -0.3), 1.4); },
      front: function (c) { return P('M32 54Q30 26 60 25Q90 26 88 54Q82 38 60 37Q38 38 32 54Z', c) + L('M48 30Q60 27 72 30M40 38Q38 44 36 48M80 38Q82 44 84 48', shade(c, -0.25), 1.5) + P('M54 32H66V37H54Z', '#e58ab5', 1.4); }
    },
    ponytail: {
      back: function (c) { return P('M80 34Q104 36 100 62Q98 82 86 90Q92 70 86 54Q82 44 76 40Z', shade(c, -0.12)) + L('M92 52Q94 66 90 80', shade(c, -0.35), 1.4); },
      front: function (c) { return P('M32 54Q30 25 60 24Q90 25 88 54Q84 38 64 35Q50 40 32 54Z', c) + L('M48 31Q56 30 64 35M76 34Q82 40 85 46', shade(c, -0.3), 1.5) + P('M80 33L86 30L88 37L82 39Z', '#e58ab5', 1.4); }
    },
    curly: {
      back: function (c) { return P('M30 50Q24 70 30 84Q40 90 46 80L74 80Q80 90 90 84Q96 70 90 50Z', shade(c, -0.12)); },
      front: function (c) { return P('M31 56A7 7 0 0 1 32 41A8 8 0 0 1 43 29A9 9 0 0 1 60 24A9 9 0 0 1 77 29A8 8 0 0 1 88 41A7 7 0 0 1 89 56Q84 44 74 42Q68 46 60 42Q52 46 46 42Q36 44 31 56Z', c) + L('M38 40q3-3 6 0M50 31q3-3 6 0M64 31q3-3 6 0M76 40q3-3 6 0M56 38q3-2 6 0', shade(c, -0.35), 1.4); }
    },
    spiky: { front: function (c) { return P('M32 54Q28 34 36 28L38 18L46 25L52 14L58 23L66 13L70 24L80 17L80 28Q90 34 88 54Q84 42 74 40L70 34L64 40L56 34L50 40L44 36Q36 42 32 54Z', c) + L('M46 25L48 32M58 23L58 31M70 24L68 31', shade(c, -0.3), 1.4); } },
    bald: { front: function () { return '<path d="M44 35Q50 30 57 29" fill="none" stroke="#fff" stroke-width="2.2" opacity=".45"/>'; } }
  };

  // ---------- Gesichter: Augenbrauen in Haarfarbe ----------
  function eye(x, y, big, dx) { dx = dx || 0; return '<ellipse cx="' + (x + dx) + '" cy="' + y + '" rx="' + (big ? 3.6 : 3) + '" ry="' + (big ? 4.6 : 3.8) + '" fill="' + INK + '"/><circle cx="' + (x + dx + 1) + '" cy="' + (y - 1.4) + '" r="1.2" fill="#fff"/><circle cx="' + (x + dx - 1) + '" cy="' + (y + 1.6) + '" r=".6" fill="#fff"/>'; }
  function brows(c, y, tilt) { y = y || 48; tilt = tilt || 0; return L('M45 ' + (y + 1 - tilt) + 'Q50 ' + (y - 2) + ' 54 ' + (y + tilt) + 'M66 ' + (y + tilt) + 'Q70 ' + (y - 2) + ' 75 ' + (y + 1 - tilt), shade(c, -0.2), 2); }
  var nose = L('M59 60Q61 62 59 63', 'rgba(0,0,0,.2)', 1.6);
  function blush(op) { return '<ellipse cx="44" cy="64" rx="4" ry="2.4" fill="#f08a8a" opacity="' + (op || 0.45) + '"/><ellipse cx="76" cy="64" rx="4" ry="2.4" fill="#f08a8a" opacity="' + (op || 0.45) + '"/>'; }
  var closed = L('M46 56Q50 59.5 54 56', INK, 2.2) + L('M66 56Q70 59.5 74 56', INK, 2.2);
  var FACE = {
    happy: function (h) { return brows(h) + eye(50, 56) + eye(70, 56) + nose + blush() + P('M54 65Q60 72 66 65Q60 67 54 65Z', '#8a2f2f', 1.8); },
    grin: function (h) { return brows(h, 47) + L('M46 57Q50 52 54 57M66 57Q70 52 74 57', INK, 2.2) + nose + blush(0.55) + P('M52 63Q60 75 68 63Z', '#8a2f2f', 1.8) + F('M54 64H66L65 66H55Z', '#fff') + F('M56 69Q60 72 64 69Q60 67 56 69Z', '#e86a6a'); },
    calm: function (h) { return brows(h) + closed + L('M45 55.5l-1.5-1M75 55.5l1.5-1', INK, 1.4) + nose + blush() + L('M56 66Q60 68.5 64 66', INK, 2); },
    cheeky: function (h) { return L('M45 48Q50 45 54 48M66 46Q70 44 75 46', shade(h, -0.2), 2) + eye(50, 56) + L('M66 57Q70 52.5 74 57', INK, 2.2) + nose + blush() + P('M53 64Q61 72 68 62Q61 66 53 64Z', '#8a2f2f', 1.8) + F('M60 67.5Q63 70 65 66Q62 67 60 67.5Z', '#e86a6a'); },
    wow: function (h) { return brows(h, 46) + eye(50, 56, 1) + eye(70, 56, 1) + nose + E(60, 67, 3, 3.6, '#8a2f2f', 1.8); },
    shy: function (h) { return brows(h, 48, -1) + eye(50, 57, 0, -1.4) + eye(70, 57, 0, -1.4) + nose + blush(0.7) + L('M44 63l2 2M76 63l2 2', '#e86a6a', 1) + L('M56 66Q58 68 60 66Q62 68 64 66', INK, 1.8); },
    brave: function (h) { return brows(h, 48, 2) + eye(50, 56) + eye(70, 56) + nose + blush(0.3) + L('M54 66Q60 68 66 65', INK, 2.2); },
    sleep: function (h) { return brows(h) + closed + nose + blush() + E(60, 67, 1.8, 2, '#8a2f2f', 1.4); }
  };

  // ---------- Bärte und Brillen ----------
  var MU = 'M60 63.5Q54 60 48 64.5Q50 68 54 66.5Q57 65.5 60 65.5Q63 65.5 66 66.5Q70 68 72 64.5Q66 60 60 63.5Z';
  var BEARD = {
    stubble: function (c) { var s = F('M35 60Q37 77 60 78Q83 77 85 60Q80 70 70 70Q60 74 50 70Q40 70 35 60Z', c, 0.28); for (var i = 0; i < 16; i++) s += '<circle cx="' + f1(42 + (i * 7.3) % 36) + '" cy="' + f1(70 + (i * 3.7) % 6) + '" r=".55" fill="' + shade(c, -0.3) + '" opacity=".6"/>'; return s; },
    mustache: function (c) { return P(MU, c, 1.6); },
    goatee: function (c) { return P('M54 70.5Q60 69 66 70.5Q66 79 60 82Q54 79 54 70.5Z', c, 1.6) + L('M58 73L58 78M62 73L62 78', shade(c, -0.3), 1); },
    full: function (c) { return P('M33 56Q31 89 60 91Q89 89 87 56Q84 68 74 69Q66 64 60 66Q54 64 46 69Q36 68 33 56Z', c) + L('M42 76Q44 82 48 85M78 76Q76 82 72 85M60 78V87', shade(c, -0.3), 1.4) + P(MU, c, 1.6) + L('M56 70Q60 72 64 70', INK, 1.8); }
  };
  var GLASSES = {
    round: function () { return C(50, 56, 6.2, 'rgba(255,255,255,.25)', 1.8) + C(70, 56, 6.2, 'rgba(255,255,255,.25)', 1.8) + L('M56 55Q60 53 64 55M44 55L34 53M76 55L86 53', INK, 1.8); },
    sun: function () { return P('M42 51H57Q58 59 51 61Q43 61 42 51Z', '#2b2b38', 1.8) + P('M63 51H78Q77 61 69 61Q62 59 63 51Z', '#2b2b38', 1.8) + L('M57 52H63M42 52L34 51M78 52L86 51', INK, 1.8) + L('M45 53l3 3M66 53l3 3', '#8fa8c8', 1.2); }
  };

  // ---------- Kopfbedeckungen ----------
  var HAT = {
    cap: function (c) { return P('M33 44Q33 19 60 19Q87 19 87 44Z', c) + L('M60 19V44M46 22Q44 32 44 44M74 22Q76 32 76 44', shade(c, -0.25), 1.5) + P('M34 43Q60 50 86 43Q90 47 84 51Q60 58 36 51Q30 47 34 43Z', shade(c, -0.15), 2.2) + C(60, 19, 2.4, shade(c, -0.2), 1.4); },
    beret: function (c) { return P('M29 42Q28 22 58 21Q92 21 93 34Q86 44 29 42Z', c) + L('M33 40Q60 43 88 37', shade(c, -0.25), 1.6) + P('M60 21L61 15L64 21Z', shade(c, -0.2), 1.4); },
    headband: function (c) { return P('M32 42Q60 32 88 42L88 48Q60 38 32 48Z', c, 2.2) + P('M88 42L97 38L95 46Z', c, 1.6) + P('M88 46L96 50L91 54Z', c, 1.6) + L('M40 42Q60 36 80 42', shade(c, 0.4), 1.2); },
    hood: function (c) { return '<path d="M25 64Q22 14 60 14Q98 14 95 64L90 82Q60 88 30 82ZM60 31C42 31 35 42 35 56C35 70 46 77 60 77C74 77 85 70 85 56C85 42 78 31 60 31Z" fill="' + c + '" fill-rule="evenodd" stroke="' + INK + '" stroke-width="' + SW + '"/>' + L('M60 14V31', shade(c, -0.25), 1.6) + L('M34 70Q30 50 40 36M86 70Q90 50 80 36', shade(c, -0.2), 1.6); },
    laurel: function () { var s = L('M33 44Q60 26 87 44', '#5d7a2a', 2); for (var i = 0; i < 6; i++) { var t = i / 5, x = 36 + t * 22, y = 42 - Math.sin(t * 1.4) * 12; s += leaf(f1(x), f1(y), -60 + i * 8, '#7fae3a') + leaf(f1(120 - x), f1(y), 60 - i * 8, '#7fae3a'); } return s; },
    helm: function () { return P('M30 54Q28 17 60 17Q92 17 90 54Q80 46 60 46Q40 46 30 54Z', '#b9c2cc') + F('M38 26Q48 20 58 20L56 30Q44 30 38 36Z', '#fff', 0.35) + P('M57 17H63V60H57Z', '#9aa4b0', 2.2) + L('M35 40Q60 34 85 40', '#8a94a0', 2) + C(40, 46, 1.4, '#8a94a0', 0) + C(80, 46, 1.4, '#8a94a0', 0); },
    wizhat: function (c) { return P('M38 38Q52 30 62 8Q66 22 84 38Z', c) + L('M62 8Q64 22 72 34', shade(c, -0.25), 1.6) + P('M26 40Q60 30 94 40Q96 46 86 47Q60 42 34 47Q24 46 26 40Z', c, 2.4) + L('M38 38Q60 32 84 38', '#ffd23f', 2.4) + star(56, 26, 3.6, '#ffd23f') + star(70, 32, 2.4, '#fff3c4'); },
    crown: function () { return P('M38 40L36 18L48 28L60 12L72 28L84 18L82 40Z', '#ffd23f', 2.4) + P('M37 36H83V42H37Z', '#e6aa35', 2) + C(60, 30, 2.6, '#d8402f', 1.2) + C(46, 33, 1.8, '#4fa3c7', 1) + C(74, 33, 1.8, '#4f9a5a', 1) + C(36, 18, 1.8, '#fff3c4', 1) + C(60, 12, 1.8, '#fff3c4', 1) + C(84, 18, 1.8, '#fff3c4', 1); },
    bobble: function (c) { var d = shade(c, -0.2); return P('M33 44Q33 18 60 18Q87 18 87 44Z', c) + L('M45 22V42M60 18V42M75 22V42', d, 2) + L('M39 32l3 3 3-3M51 28l3 3 3-3M63 28l3 3 3-3M75 32l3 3 3-3', '#fff', 1.5) + P('M31 44Q60 38 89 44L89 51Q60 45 31 51Z', '#fff') + L('M38 44V49M46 43V48M54 42V47M62 42V47M70 43V48M78 43V48M84 44V49', '#e5ddd0', 1.4) + C(60, 15, 6, '#fff') + L('M57 13q3-2 6 0', '#e5ddd0', 1.3); },
    flowers: function () { var s = L('M33 40Q60 28 87 40', '#3f7a2a', 2.6) + F('M41 35q-4-3-1-6 3 2 1 6zM79 35q4-3 1-6-3 2-1 6z', '#5d9a3a'), cols = ['#e58ab5', '#ffd23f', '#fff', '#9b6fd6', '#f27a5a']; [36, 47, 60, 73, 84].forEach(function (x, i) { s += flower(x, f1(40 - Math.sin((x - 33) / 54 * Math.PI) * 9), 2.6, cols[i]); }); return s; },
    sunhat: function (c) { return E(60, 38, 40, 9, c, 2.6) + P('M38 38Q38 16 60 16Q82 16 82 38Z', c) + P('M38 33Q60 29 82 33L82 38Q60 34 38 38Z', '#e58ab5', 1.6) + flower(78, 33, 2.6, '#fff') + L('M28 40Q60 46 92 40', shade(c, -0.2), 1.4); },
    leaves: function () { var s = L('M33 42Q60 28 87 42', '#7a4a26', 2.2), cols = ['#d8402f', '#f27a2a', '#ffd23f', '#c8502a', '#e6aa35']; for (var i = 0; i < 7; i++) { var t = i / 6, x = 34 + t * 52, y = 42 - Math.sin(t * Math.PI) * 11; s += leaf(f1(x), f1(y), -50 + t * 100, cols[i % 5]); } return s + C(60, 30, 2.4, '#8a5a32', 1); }
  };

  // ---------- Oberteile, Unterteile, Jacken ----------
  var SHADE_R = function (op) { return F('M72 79Q76 79 76 80L80 113Q76 114 74 114Z', '#000', op || 0.1); };
  function torso(c) { return P('M44 78Q60 73 76 78L80 114Q60 118 40 114Z', c) + SHADE_R(); }
  var BELT = P('M40 108H80V114H40Z', '#6b3f1f', 2) + P('M56.5 107.5H63.5V114.5H56.5Z', '#ffd23f', 1.6) + '<rect x="58.6" y="109.6" width="2.8" height="2.8" fill="#6b3f1f"/>';
  var TOP = {
    shirt: function (c) { var d = shade(c, -0.22); return torso(c) + P('M52 76L60 84L55 86L49 78ZM68 76L60 84L65 86L71 78Z', shade(c, 0.25), 1.4) + L('M60 84V112', d, 1.2) + C(62, 90, 1.1, d, 0) + C(62, 98, 1.1, d, 0) + C(62, 106, 1.1, d, 0) + L('M46 92h8v6h-8z', d, 1.3); },
    tshirt: function (c) { return torso(c) + L('M53 77Q60 83 67 77', shade(c, -0.3), 2.2) + F('M42 92H78L78.6 100H41.4Z', shade(c, 0.45)) + star(60, 96, 3.2, '#ffd23f'); },
    tunic: function (c) { var d = shade(c, -0.3); return P('M44 78Q60 73 76 78L81 122Q60 126 39 122Z', c) + F('M73 79L77 79L81 121L76 122Z', '#000', 0.1) + L('M41 119Q60 123 79 119', d, 1.2) + BELT + L('M54 78L60 89L66 78', d, 2) + L('M58 84l4 0M58.5 87l3 0', '#c9965a', 1.2) + P('M44 114h8v7h-8z', '#8a5a32', 1.4); },
    sweater: function (c) { var w = shade(c, 0.55); return torso(c) + F('M42 88H78L78.6 94H41.4ZM41 100H79L79.6 106H40.4Z', w) + P('M40 110H80L80.5 116Q60 120 39.5 116Z', shade(c, -0.15), 2) + L('M44 112v3M50 112v4M56 112v4M62 112v4M68 112v4M74 112v3', shade(c, -0.35), 1) + P('M51 75Q60 82 69 75L68 79Q60 85 52 79Z', shade(c, -0.15), 1.6); },
    dress: function (c) { var d = shade(c, -0.3); return P('M42 104L32 136Q60 143 88 136L78 104Z', c) + F('M72 106L78 104L88 136L80 138Z', '#000', 0.1) + torso(c) + P('M52 76Q60 84 68 76L66 74Q60 79 54 74Z', '#fff', 1.6) + L('M41 104Q60 109 79 104', d, 2.2) + P('M57 102l-5-4v8zM63 102l5-4v8z', '#e58ab5', 1.2) + C(60, 102, 1.8, '#e58ab5', 1.2) + L('M45 118L42 134M60 112V138M75 118L78 134', shade(c, -0.15), 1.6) + L('M34 133Q60 139 86 133', '#fff', 1.6); },
    robe: function (c) { var d = shade(c, -0.3); return P('M44 78Q60 73 76 78L84 142Q60 147 36 142Z', c) + F('M73 79L77 79L84 141L78 143Z', '#000', 0.1) + L('M60 80V144', d, 1.6) + L('M38 136Q60 141 82 136', '#ffd23f', 2) + L('M42 108Q60 113 78 108', '#e6c27a', 3) + L('M58 110l-3 12M62 110l3 12', '#e6c27a', 2) + star(68, 92, 3, '#ffd23f') + star(50, 124, 2.4, '#fff3c4') + P('M52 76L60 86L68 76', 'none', 2); },
    vest: function (c) { return torso('#f4f1ea') + P('M44 78Q50 76 54 76L58 112L40 114Z', c) + P('M76 78Q70 76 66 76L62 112L80 114Z', c) + C(55, 92, 1.4, '#ffd23f', 1) + C(56, 102, 1.4, '#ffd23f', 1) + L('M43 100h7M70 100h7', shade(c, -0.3), 1.4) + SHADE_R(0.12); },
    chain: function () { var s = P('M43 78Q60 73 77 78L82 124L77 120L72 125L66 120L60 125L54 120L48 125L43 120L38 124Z', '#a9b3bd'); for (var y = 84; y < 120; y += 6) for (var x = 46 + (y % 12 ? 3 : 0); x < 76; x += 6) s += L('M' + (x - 3) + ' ' + y + 'Q' + x + ' ' + (y + 4) + ' ' + (x + 3) + ' ' + y, '#7d8792', 1.3); return s + F('M73 79L77 79L82 123L77 120Z', '#000', 0.12) + BELT.replace('#ffd23f', '#c8c8d0') + P('M46 76Q60 82 74 76L72 82Q60 86 48 82Z', '#c33b2e', 1.6); },
    plate: function () { return P('M43 78Q60 73 77 78L81 118Q60 124 39 118Z', '#c3ccd6') + P('M46 82Q60 78 74 82L72 106Q60 112 48 106Z', '#dfe6ee', 2) + F('M50 85Q56 83 60 83L58 100Q52 98 50 94Z', '#fff', 0.5) + L('M60 82V108', '#9aa4b0', 1.6) + L('M41 112Q60 118 79 112', '#9aa4b0', 1.6) + C(60, 94, 2.4, '#ffd23f', 1.2); }
  };
  var TOP_SLEEVE = { vest: '#f4f1ea', chain: '#a9b3bd', plate: '#c3ccd6' };
  var TOP_LONG = { dress: 1, robe: 1 }; // decken die Beine bis zum Knie oder weiter
  var BOTTOM = {
    pants: { legs: 1, s: function (c) { return P('M41 108H79L80 122Q70 124 60 120Q50 124 40 122Z', c) + L('M60 112V120M52 130v8M68 130v8', shade(c, -0.3), 1.2) + L('M47.5 139h9M63.5 139h9', shade(c, -0.3), 1.6); } },
    shorts: { legs: 0.4, s: function (c) { return P('M41 108H79L81 128Q71 130 62 127L60 121L58 127Q49 130 39 128Z', c) + L('M60 112V121M44 125h10M66 125h10', shade(c, -0.3), 1.2); } },
    skirt: { legs: 0, s: function (c) { return P('M41 106L35 130Q60 136 85 130L79 106Z', c) + L('M48 110L45 130M60 110V133M72 110L75 130', shade(c, -0.25), 1.4) + P('M41 105H79V111H41Z', shade(c, -0.2), 2); } }
  };
  var COAT = {
    jacket: { s: function (c) { var d = shade(c, -0.25); return P('M44 78Q60 73 76 78L80 116L64 116L60 88L56 116L40 116Z', c) + P('M52 76L60 90L56 93L48 80Z', d, 1.5) + P('M68 76L60 90L64 93L72 80Z', d, 1.5) + L('M42 106h10M68 106h10', d, 1.5) + L('M41 113h14M65 113h14', d, 1.2); } },
    hoodie: { s: function (c) { var d = shade(c, -0.25); return P('M44 78Q60 73 76 78L80 116L63 116L60 82L57 116L40 116Z', c) + P('M47 100H58V112H47ZM62 100H73V112H62Z', d, 1.4) + L('M57 82V96M63 82V96', '#f4f1ea', 1.4) + C(57, 97, 1.2, '#f4f1ea', 0.8) + C(63, 97, 1.2, '#f4f1ea', 0.8); }, collar: function (c) { return P('M42 80Q44 66 60 66Q76 66 78 80Q70 74 60 74Q50 74 42 80Z', shade(c, -0.12), 2.4); } },
    coat: { s: function (c) { var d = shade(c, -0.25); return P('M44 78Q60 73 76 78L84 134Q72 137 63 134L60 90L57 134Q48 137 36 134Z', c) + F('M76 80L84 133Q80 134 78 134Z', '#000', 0.12) + P('M52 76L60 92L56 96L47 80Z', d, 1.6) + P('M68 76L60 92L64 96L73 80Z', d, 1.6) + L('M60 90V134', INK, 2) + C(65, 102, 1.8, '#ffd23f', 1.2) + C(65, 114, 1.8, '#ffd23f', 1.2) + C(65, 126, 1.8, '#ffd23f', 1.2) + L('M41 112h9M71 112h9', d, 1.6) + L('M37 129Q48 132 56 131M64 131Q72 132 83 129', d, 1.4); } },
    raincoat: { s: function (c) { var d = shade(c, -0.25); return P('M44 78Q60 73 76 78L83 126Q60 132 37 126Z', c) + F('M76 80L83 125Q80 126 78 126Z', '#000', 0.12) + L('M60 80V128', d, 2) + P('M56 92h-5v3h5zM56 104h-5v3h5zM56 116h-5v3h5z', '#f4f1ea', 1.2) + L('M42 110h10M68 110h10', d, 1.6); }, collar: function (c) { return P('M42 80Q44 66 60 66Q76 66 78 80Q70 74 60 74Q50 74 42 80Z', shade(c, -0.12), 2.4); } },
    cloak: { back: function (c) { return P('M42 78L28 144Q60 152 92 144L78 78Z', shade(c, -0.1)) + L('M36 120L32 142M84 120L88 142', shade(c, -0.35), 1.6); }, s: function (c) { return P('M44 77Q52 84 54 90L48 92Q44 86 41 82ZM76 77Q68 84 66 90L72 92Q76 86 79 82Z', c, 2) + C(60, 82, 3, '#ffd23f', 1.4); }, noSleeve: 1 }
  };
  var NECK = {
    scarf: function (c) { var d = shade(c, -0.25); return P('M45 74Q60 84 75 74L76 81Q60 90 44 81Z', c) + P('M64 82L70 82L72 100L64 100Z', c, 2.4) + L('M65 89H71M65 94H71', '#fff', 1.6) + L('M65 100v3M68 100v3M71 100v3', d, 1.4) + L('M50 79l2 3M56 81l1.5 3', d, 1.2); },
    bowtie: function (c) { return P('M60 80L51 75V85ZM60 80L69 75V85Z', c, 1.8) + C(60, 80, 2.2, shade(c, -0.2), 1.4); },
    amulet: function () { return L('M50 77Q60 92 70 77', '#e6aa35', 1.6) + P('M60 88L64 92L60 97L56 92Z', '#9b6fd6', 1.4) + F('M59 90l1.5-1v3z', '#fff'); }
  };
  var SHOES = {
    shoes: function (c) { return P('M42 150Q42 141 51 141Q60 141 60 150Z', c) + P('M60 150Q60 141 69 141Q78 141 78 150Z', c) + L('M42.5 148.5H59.5M60.5 148.5H77.5', shade(c, -0.4), 1.6) + L('M49 144l4 0M67 144l4 0', shade(c, 0.5), 1.2); },
    boots: function (c) { return P('M46 132H57V142Q60 143 60 150H42Q42 143 46 142Z', c) + P('M63 132H74V142Q78 143 78 150H60Q60 143 63 142Z', c) + L('M46 136H57M63 136H74', shade(c, -0.3), 1.6) + L('M42.5 148.5H59.5M60.5 148.5H77.5', shade(c, -0.4), 1.6); }
  };

  // ---------- Gegenstände: Griff an der Hand (92|104). Finger greifen bei grip: 1 darüber ----------
  var ITEM = {
    mug: { s: function () { return L('M87 96Q93 99 87 104', INK, 5) + L('M87 96Q93 99 87 104', '#e2735a', 2.4) + P('M74 92H87V108Q80.5 111 74 108Z', '#e2735a', 2.2) + L('M74 96H87', '#fff', 1.6) + F('M78 100l1.5 1.2 1.5-1.2v2.5l-1.5 1.3-1.5-1.3z', '#fff') + L('M77 88Q75 84 78 81M83 88Q81 84 84 81', '#c8c0b3', 1.4); } },
    book: { s: function () { return P('M80 94L98 92L99 114L81 116Z', '#3f6fb5', 2.2) + F('M82 96L97 94.5L97.5 99L82.5 100.5Z', '#fff', 0.35) + L('M84 104l10-1M84 108l10-1', '#ffd23f', 1.4) + P('M98 92L101 94L102 115L99 114Z', '#f4f1ea', 1.6); } },
    woodsword: { grip: 1, s: function () { return P('M89.5 56L94.5 56L94.5 98L89.5 98Z', '#d8a868', 2.2) + L('M91.5 60V96', '#b98a4e', 1.2) + L('M93 70l-1 3M91 82l1 3', '#9a6c3a', 1) + P('M89.5 56L92 50L94.5 56Z', '#d8a868', 2) + P('M85 98H99V102H85Z', '#8a5a32', 2) + P('M90 102H94V113H90Z', '#6b3f1f', 2) + L('M90 105l4 2M90 109l4 2', '#3b2414', 1); } },
    sword: { grip: 1, s: function () { return P('M89 44L95 44L95 97L89 97Z', '#e3e9f0', 2.2) + L('M92 47V95', '#aab4bf', 1.4) + F('M93 46H94.5V95H93Z', '#fff', 0.7) + P('M89 44L92 36L95 44Z', '#e3e9f0', 2) + P('M83 97H101V102H83Z', '#ffd23f', 2) + C(83, 99.5, 2, '#ffd23f', 1.4) + C(101, 99.5, 2, '#ffd23f', 1.4) + P('M90 102H94V114H90Z', '#6b3f1f', 2) + C(92, 116, 2.4, '#ffd23f', 1.6); } },
    axe: { grip: 1, s: function () { return P('M90 60H94V116H90Z', '#8a5a32', 2) + P('M94 62Q108 56 110 72Q108 88 94 82Z', '#c3ccd6', 2.2) + F('M97 66Q105 64 106 72L98 74Z', '#fff', 0.5) + P('M90 62Q84 66 84 72Q86 78 90 78Z', '#9aa4b0', 1.8); } },
    club: { grip: 1, s: function () { return P('M90 98H94V116H90Z', '#6b3f1f', 2) + P('M88 99Q82 72 92 60Q103 72 96 99Z', '#a0703f', 2.2) + L('M90 72l3 2M94 84l-3 1M89 90l3 1', '#6b3f1f', 1.4) + F('M90 66Q94 64 96 70L92 72Z', '#fff', 0.3); } },
    bow: { grip: 1, s: function () { return L('M90 70Q108 104 90 138', INK, 6) + L('M90 70Q108 104 90 138', '#a0703f', 3.4) + L('M90 70V138', '#f4f1ea', 1) + L('M88 104H112', INK, 1.6) + P('M112 104l-4-3v6z', '#c3ccd6', 1) + F('M88 104l-4-3v6z', '#d8402f'); } },
    wand: { grip: 1, s: function () { return P('M90.5 78H93.5V114H90.5Z', '#4a2e5a', 1.8) + '<circle cx="92" cy="72" r="10" fill="#ffd23f" opacity=".2"/>' + star(92, 72, 7, '#ffd23f') + C(84, 64, 1.1, '#fff3c4', 0) + C(101, 68, 1, '#fff3c4', 0) + C(98, 60, 0.9, '#fff3c4', 0); } },
    grimoire: { s: function () { return P('M80 93L99 91L100 115L81 117Z', '#6a3f9a', 2.2) + star(90, 104, 4.4, '#ffd23f') + P('M99 91L102 93L103 116L100 115Z', '#f4f1ea', 1.6) + P('M95 101H101V106H95Z', '#e6aa35', 1.4); } },
    balloon: { grip: 1, s: function () { return L('M92 104Q86 90 96 76', INK, 1.2) + E(98, 62, 11, 13, '#d8402f', 2.2) + F('M92 56Q94 51 98 51', 'none') + L('M91 57Q93 52 97 51', '#fff', 2) + P('M96 75L98 77L100 75Z', '#d8402f', 1.4); } },
    teddy: { s: function () { var b = '#a0703f', l = '#d8b07a'; return C(83, 97, 3, b, 1.8) + C(97, 97, 3, b, 1.8) + E(90, 112, 9, 8, b, 2.2) + E(90, 113, 4.6, 4.2, l, 0) + C(90, 101, 7.4, b, 2.2) + E(90, 103.5, 3.6, 2.6, l, 0) + C(87.4, 100, 1, INK, 0) + C(92.6, 100, 1, INK, 0) + C(90, 102.6, 1, INK, 0) + P('M84 108L96 108L93 111L87 111Z', '#d8402f', 1.2); } },
    lantern: { grip: 1, s: function () { return '<circle cx="92" cy="122" r="11" fill="#ffd23f" opacity=".22"/>' + L('M92 104V112', INK, 2) + P('M86 114Q92 108 98 114Z', '#2b2b38', 2) + P('M85 114H99L97 128H87Z', '#2b2b38', 2.2) + P('M88 116H96L95 126H89Z', '#ffd23f', 1.4) + F('M91 125q-2-3 1-6 2 3-1 6z', '#f27a2a') + L('M92 116V126', '#2b2b38', 1.4) + P('M84 128H100V131H84Z', '#2b2b38', 2); } },
    bouquet: { grip: 1, s: function () { var s = L('M92 114L87 90M92 114L92 87M92 114L97 90', '#3f7a2a', 2.2) + F('M88 96q-6-1-6-6 5 0 6 6zM96 96q6-1 6-6-5 0-6 6z', '#5d9a3a'); [[87, 88, '#e58ab5'], [97, 88, '#ffd23f'], [92, 83, '#9b6fd6'], [92, 92, '#fff']].forEach(function (f) { s += flower(f[0], f[1], 2.6, f[2]); }); return s + P('M87 101L97 101L94 110L90 110Z', '#fff3c4', 1.6); } },
    watering: { grip: 1, s: function () { return P('M84 108H102V124Q93 127 84 124Z', '#4fa3c7', 2.2) + P('M102 112L114 102L116 104L104 118Z', '#4fa3c7', 1.8) + E(115, 102, 2.2, 3, '#3f6fb5', 1.4) + L('M86 108Q92 96 100 108', INK, 4.4) + L('M86 108Q92 96 100 108', '#4fa3c7', 2) + L('M86 114h14', '#fff', 1.4) + C(118, 108, 0.9, '#7fc4e8', 0) + C(120, 112, 0.9, '#7fc4e8', 0); } },
    icecream: { grip: 1, s: function () { return P('M86 98L98 98L92 114Z', '#e6aa35', 2) + L('M88 101l7 6M96 101l-7 6', '#b9822a', 1) + C(92, 93, 6.4, '#e58ab5', 2) + C(92, 85, 5.2, '#fff3c4', 2) + C(94, 80, 1.6, '#d8402f', 1) + L('M88 91q2-3 5-3', '#fff', 1.4); } },
    pumpkin: { s: function () { return E(88, 106, 11, 9, '#f27a2a', 2.2) + L('M88 97.5V114.5M81 99Q78 106 81 113M95 99Q98 106 95 113', '#c8502a', 1.4) + P('M87 97L88 92L91 92L90 97Z', '#3f7a2a', 1.4) + P('M83 104l3-2 1 3zM93 104l-3-2-1 3zM83 109Q88 113 93 109Q88 111 83 109Z', '#4a2a10', 0.8); } }
  };
  function fingers(skin) { return P('M88 101.5h8q2 0 2 2.5t-2 2.5h-8q-2 0-2-2.5t2-2.5z', skin, 2) + L('M90.6 101.8v4.4M93.3 101.8v4.4', shade(skin, -0.35), 1); }

  // ---------- Katalog: Name und wie man es bekommt ----------
  function list(o) { return Object.keys(o).map(function (k) { var v = o[k]; return { id: k, n: v[0], get: v[1] }; }); }
  var W = 'winter', S = 'spring', SU = 'summer', A = 'autumn';
  var PARTS = {
    face: list({ happy: ['Fröhlich'], grin: ['Strahlend'], calm: ['Ruhig'], cheeky: ['Verschmitzt'], wow: ['Staunend'], shy: ['Schüchtern'], brave: ['Entschlossen'] }),
    beard: list({ none: ['Ohne'], stubble: ['Bartschatten'], mustache: ['Schnauzer'], goatee: ['Kinnbart'], full: ['Vollbart'] }),
    glasses: list({ none: ['Ohne'], round: ['Runde Brille'], sun: ['Sonnenbrille', { season: SU, need: 50 }] }),
    hair: list({ short: ['Kurz'], long: ['Lang'], bob: ['Bob'], bun: ['Dutt'], ponytail: ['Pferdeschwanz'], curly: ['Locken'], spiky: ['Stachelig'], bald: ['Glatze'] }),
    top: list({ shirt: ['Hemd'], tshirt: ['T-Shirt'], tunic: ['Tunika'], dress: ['Kleid'], sweater: ['Pullover', { price: 60, lvl: 2 }], robe: ['Robe', { gear: 'robe' }], vest: ['Weste', { gear: 'vest' }], chain: ['Kettenhemd', { gear: 'chain' }], plate: ['Plattenrüstung', { gear: 'plate' }] }),
    bottom: list({ pants: ['Hose'], shorts: ['Kurze Hose'], skirt: ['Rock'] }),
    coat: list({ none: ['Ohne'], jacket: ['Jacke'], hoodie: ['Kapuzenjacke', { price: 80, lvl: 3 }], coat: ['Mantel', { price: 120, lvl: 4 }], cloak: ['Umhang', { gear: 'cloak' }], raincoat: ['Regenjacke', { season: A, need: 50 }] }),
    hat: list({ none: ['Ohne'], cap: ['Kappe', { gear: 'cap' }], beret: ['Barett', { price: 70, lvl: 3 }], headband: ['Stirnband', { gear: 'headband' }], hood: ['Kapuze', { gear: 'hood' }], laurel: ['Lorbeerkranz', { gear: 'laurel' }], helm: ['Helm', { gear: 'helm' }], wizhat: ['Zauberhut', { gear: 'wizhat' }], crown: ['Krone', { gear: 'crown' }], bobble: ['Pudelmütze', { season: W, need: 10 }], flowers: ['Blumenkranz', { season: S, need: 10 }], sunhat: ['Sonnenhut', { season: SU, need: 10 }], leaves: ['Blätterkranz', { season: A, need: 10 }] }),
    neck: list({ none: ['Ohne'], bowtie: ['Fliege', { price: 40, lvl: 2 }], amulet: ['Amulett', { gear: 'amulet' }], scarf: ['Schal', { season: W, need: 25 }] }),
    shoes: list({ shoes: ['Schuhe'], boots: ['Stiefel'] }),
    item: list({ none: ['Nichts'], mug: ['Tasse'], book: ['Buch'], woodsword: ['Holzschwert'], balloon: ['Luftballon', { price: 50, lvl: 2 }], teddy: ['Teddy', { price: 90, lvl: 4 }], sword: ['Schwert', { gear: 'sword' }], axe: ['Axt', { gear: 'axe' }], club: ['Keule', { gear: 'club' }], bow: ['Bogen', { gear: 'bow' }], wand: ['Sternenstab', { gear: 'starwand' }], grimoire: ['Zauberbuch', { gear: 'grimoire' }], lantern: ['Laterne', { season: W, need: 50 }], bouquet: ['Blumenstrauß', { season: S, need: 25 }], watering: ['Gießkanne', { season: S, need: 50 }], icecream: ['Eis', { season: SU, need: 25 }], pumpkin: ['Kürbis', { season: A, need: 25 }] })
  };
  // Welche Teile eine eigene Farbe haben (sonst feste Farben)
  var FIXED = { hat: { none: 1, helm: 1, crown: 1, laurel: 1, flowers: 1, leaves: 1 }, top: { chain: 1, plate: 1 }, neck: { none: 1, amulet: 1 }, coat: { none: 1 } };
  var SLOTS = [
    { id: 'face', label: 'Gesicht' }, { id: 'hair', label: 'Haare', col: 'hairCol', pal: 'hair' }, { id: 'top', label: 'Oberteil', col: 'topCol' },
    { id: 'bottom', label: 'Unterteil', col: 'bottomCol' }, { id: 'coat', label: 'Jacke', col: 'coatCol' }, { id: 'hat', label: 'Kopf', col: 'hatCol' },
    { id: 'neck', label: 'Hals', col: 'neckCol' }, { id: 'shoes', label: 'Schuhe', col: 'shoesCol' }, { id: 'item', label: 'Hand' }
  ];
  var SEASONS = { winter: { n: 'Winter', icon: '❄️', months: [12, 1, 2] }, spring: { n: 'Frühling', icon: '🌸', months: [3, 4, 5] }, summer: { n: 'Sommer', icon: '☀️', months: [6, 7, 8] }, autumn: { n: 'Herbst', icon: '🍂', months: [9, 10, 11] } };
  function seasonOf(month) { var k; for (k in SEASONS) if (SEASONS[k].months.indexOf(month) >= 0) return k; return 'winter'; }

  var BASE = { skin: '#f1c095', face: 'happy', beard: 'none', glasses: 'none', hair: 'short', hairCol: '#7a4a26', top: 'tunic', topCol: '#4f9a5a', bottom: 'pants', bottomCol: '#7a5233', coat: 'none', coatCol: '#3f6fb5', hat: 'none', hatCol: '#d8402f', neck: 'none', neckCol: '#d8402f', shoes: 'shoes', shoesCol: '#5a3a22', item: 'none' };
  var START = { f: { hair: 'long', hairCol: '#a86a3a', top: 'dress', topCol: '#9b6fd6', shoesCol: '#e58ab5' }, m: { hair: 'short', top: 'tunic' }, n: { hair: 'bob', hairCol: '#c8502a', top: 'sweater', topCol: '#4fa3c7', bottomCol: '#4a4a58' } };
  function fill(o, g) { var r = {}, k, s = START[g] || START.n; for (k in BASE) r[k] = BASE[k]; for (k in s) r[k] = s[k]; for (k in (o || {})) if (o[k] != null) r[k] = o[k]; return r; }

  // Figur zeichnen. opt.asleep: Augen zu, nichts in der Hand
  // Edelsteingürtel für volle Tage: gems = 7 Farben oder '' (leerer Platz), Mo bis So
  function gemBelt(gems) {
    var s = P('M40 104Q60 109 80 104L80.6 111Q60 116 39.4 111Z', '#7a4a26', 1.8) + L('M41 107.5Q60 112.5 79 107.5', '#a8743f', 0.9);
    gems.forEach(function (c, i) {
      var x = 43.5 + i * 5.5, y = 107.6 + Math.sin((i / 6) * Math.PI) * 2.3;
      s += c ? P('M' + x + ' ' + (y - 2.6) + 'L' + (x + 2.3) + ' ' + y + 'L' + x + ' ' + (y + 2.6) + 'L' + (x - 2.3) + ' ' + y + 'Z', c, 1) + F('M' + (x - 0.9) + ' ' + (y - 0.6) + 'l0.9 -1.2 0.5 1.2z', '#fff', 0.7)
        : '<circle cx="' + x + '" cy="' + y + '" r="1.3" fill="#3b2414" opacity=".55"/>';
    });
    return s;
  }
  function draw(o, opt) {
    o = fill(o); opt = opt || {};
    var hair = HAIR[o.hair] || HAIR.short, top = TOP[o.top] ? o.top : 'tunic', coat = COAT[o.coat], hat = HAT[o.hat];
    var item = opt.asleep ? null : ITEM[o.item], hide = hat && (o.hat === 'hood' || o.hat === 'helm');
    var sleeve = coat && !coat.noSleeve ? o.coatCol : TOP_SLEEVE[top] || o.topCol, s = '';
    if (hair.back && !hide) s += hair.back(o.hairCol);
    if (coat && coat.back) s += coat.back(o.coatCol);
    // Beine, Unterteil, Schuhe
    var bt = BOTTOM[o.bottom] || BOTTOM.pants, legCol = bt.legs === 1 ? o.bottomCol : o.skin;
    s += limb('M52 112V143', legCol, 9) + limb('M68 112V143', legCol, 9);
    if (!TOP_LONG[top]) s += bt.s(o.bottomCol);
    s += (SHOES[o.shoes] || SHOES.shoes)(o.shoesCol);
    s += P('M54 68H66V80H54Z', o.skin) + F('M55 70H65V75Q60 78 55 75Z', '#000', 0.12);
    s += TOP[top](o.topCol);
    if (coat) s += coat.s(o.coatCol);
    if (opt.gems) s += gemBelt(opt.gems);
    // Arme mit Bündchen, Hände
    var arm = item ? 'M75 84Q87 90 91 100' : 'M75 84Q81 96 83 107', cuff = shade(sleeve, -0.3);
    s += limb('M45 84Q39 96 37 107', sleeve, 8) + limb(arm, sleeve, 8);
    s += L('M33.5 103.5L41 105.5', cuff, 2) + (item ? L('M87 98.5L94.5 99.5', cuff, 2) : L('M79 105.5L86.5 103.5', cuff, 2));
    s += C(36.5, 111, 5, o.skin, 2.4) + L('M34 113Q36.5 115 39 113', shade(o.skin, -0.3), 1);
    if (item) s += C(92, 104.5, 5, o.skin, 2.4) + item.s() + (item.grip ? fingers(o.skin) : '');
    else s += C(83.5, 111, 5, o.skin, 2.4) + L('M81 113Q83.5 115 86 113', shade(o.skin, -0.3), 1);
    if (coat && coat.collar) s += coat.collar(o.coatCol);
    if (NECK[o.neck]) s += NECK[o.neck](o.neckCol);
    return s + head(o, opt.asleep);
  }
  // Nur der Kopf (auch für das Bett)
  function head(o, asleep) {
    o = fill(o);
    var hair = HAIR[o.hair] || HAIR.short, hat = asleep ? null : HAT[o.hat], hide = hat && (o.hat === 'hood' || o.hat === 'helm');
    var s = C(33, 58, 5, o.skin) + C(87, 58, 5, o.skin) + L('M32 56q2 1 1 4M88 56q-2 1-1 4', shade(o.skin, -0.3), 1.2);
    s += E(60, 52, 27, 25, o.skin);
    s += (FACE[asleep ? 'sleep' : o.face] || FACE.happy)(o.hairCol);
    if (BEARD[o.beard]) s += BEARD[o.beard](o.hairCol);
    if (GLASSES[o.glasses] && !asleep) s += GLASSES[o.glasses]();
    if (!hide) s += hair.front(o.hairCol);
    if (hat) s += hat(o.hatCol);
    return s;
  }
  var VB = { full: '-5 4 130 150', bust: '20 6 80 80', head: '22 8 76 76', room: '-15 4 150 150' };
  function svg(o, size, crop, opt) {
    var body = crop === 'head' ? head(o, opt && opt.asleep) : draw(o, opt);
    return '<svg class="qbi qbchar" viewBox="' + (VB[crop] || VB.full) + '" width="' + size + '" height="' + size + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }
  window.QB_CHAR = { PARTS: PARTS, SLOTS: SLOTS, COLORS: COLORS, FIXED: FIXED, SEASONS: SEASONS, seasonOf: seasonOf, fill: fill, draw: draw, head: head, svg: svg, VB: VB, TOP_LONG: TOP_LONG };
})();
