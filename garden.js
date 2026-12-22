/* Garten: zweites Feld neben dem Zimmer. Gezeichnet wird mit denselben Regeln wie im Zimmer (house.js):
   Ein Feld ist 50 × 25 Einheiten, P(u, v, z) gibt den Bildpunkt, (0, 0) ist die hintere Ecke eines Stücks.
   Die Gartensachen werden als Möbel („furn“) mit garden: 1 in QB_HOUSE.FURN und in die Zeichnungen (qbAddRaw)
   eingetragen. Sie lassen sich nur im Garten aufstellen, Zimmermöbel nur im Zimmer.
   Pflanzen, Fundstücke, Trophäen und der Gefährte dürfen in beide. */
(function () {
  'use strict';
  var HO = window.QB_HOUSE;
  if (!HO || !window.qbAddRaw) return;

  var INK = '#2b170b';
  var P = function (u, v, z) { return [(u - v) * 25, (u + v) * 12.5 - (z || 0)]; };
  var pt = function (a) { return a[0].toFixed(1) + ' ' + a[1].toFixed(1); };
  var poly = function (pts, fill, extra) { return '<path d="M' + pts.map(pt).join('L') + 'z" fill="' + fill + '"' + (extra || '') + '/>'; };
  var line = function (pts, w) { return '<path d="M' + pts.map(pt).join('L') + 'z" fill="none" stroke="' + INK + '" stroke-width="' + (w || 1.8) + '"/>'; };
  // Quader von (u0, v0, z0) bis (u1, v1, z1): Deckel, linke Vorderseite, rechte Seite. c = [Deckel, links, rechts]
  function box(u0, v0, z0, u1, v1, z1, c) {
    var top = [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)];
    var left = [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)];
    var right = [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)];
    return poly(left, c[1]) + poly(right, c[2]) + poly(top, c[0]) + line(left) + line(right) + line(top);
  }
  var shadow = function (du, dv) { return poly([P(0, 0), P(du, 0), P(du, dv), P(0, dv)], '#000', ' opacity=".18"'); };
  var ell = function (c, rx, ry, fill, stroke) { return '<ellipse cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (stroke === false ? '' : ' stroke="' + INK + '" stroke-width="1.8"') + '/>'; };
  function flower(c, col) { // kleine Blüte mit Stiel
    var s = '<path d="M' + pt([c[0], c[1] + 9]) + 'V' + (c[1] + 2).toFixed(1) + '" stroke="#3f7a2a" stroke-width="2"/>';
    for (var i = 0; i < 5; i++) { var a = i * 1.2566; s += ell([c[0] + Math.cos(a) * 3, c[1] + Math.sin(a) * 3], 2.6, 2.6, col, false); }
    return s + ell(c, 1.8, 1.8, '#ffd23f', false);
  }

  var WOOD = ['#c98a52', '#a5683a', '#7a4522'], STONE = ['#d8d2c7', '#b3aa9c', '#8a8174'], DARK = ['#6b4a2a', '#4f341c', '#3b2614'];
  var G = {};
  function add(id, n, r, price, d, du, dv, h, s, extra) {
    var top = Math.ceil(h + 10), w = (du + dv) * 25 + 16;
    var vb = (-dv * 25 - 8) + ' ' + (-top) + ' ' + w + ' ' + Math.max(w, top + (du + dv) * 12.5 + 8);
    var data = Object.assign({ vb: vb, du: du, dv: dv, h: h, wall: 0, slots: [], s: s }, extra || {});
    window.qbAddRaw('furn', id, data);
    HO.FURN[id] = { id: id, n: n, r: r, price: price, d: d, garden: 1 };
    G[id] = 1;
  }

  // ---------- Gartensachen ----------
  add('stones', 'Trittsteine', 'common', 40, 'Ein Weg, Schritt für Schritt.', 1, 1, 4,
    ell(P(0.3, 0.35), 9, 4.5, '#b3aa9c') + ell(P(0.55, 0.7), 10, 5, '#c8c0b3') + ell(P(0.85, 0.3), 8, 4, '#a39a8c'), { flat: 1 });

  add('mushrooms', 'Pilzkreis', 'common', 50, 'Hier tanzen nachts die Glühwürmchen.', 1, 1, 14,
    [[0.3, 0.3], [0.75, 0.25], [0.2, 0.7], [0.8, 0.7], [0.5, 0.85]].map(function (q, i) {
      var b = P(q[0], q[1]), r = i % 2 ? 5 : 6.5;
      return '<path d="M' + pt([b[0] - 1.8, b[1]]) + 'v-7h3.6v7z" fill="#f3e6c8" stroke="' + INK + '" stroke-width="1.4"/>' +
        '<path d="M' + pt([b[0] - r, b[1] - 6]) + 'a' + r + ' ' + (r * 0.8) + ' 0 0 1 ' + (2 * r) + ' 0z" fill="#d8402f" stroke="' + INK + '" stroke-width="1.6"/>' +
        ell([b[0] - r * 0.3, b[1] - 8.5], 1.2, 1, '#fff', false);
    }).join(''));

  add('flowerbed', 'Blumenbeet', 'common', 60, 'Bunt und ein bisschen wild, genau richtig.', 2, 1, 22,
    shadow(2, 1) + box(0.05, 0.05, 0, 1.95, 0.95, 9, ['#5a3a20', '#a5683a', '#7a4522']) +
    [[0.3, 0.3, '#e58ab5'], [0.75, 0.6, '#ffd23f'], [1.2, 0.3, '#9b6fd6'], [1.65, 0.6, '#f27a5a'], [0.55, 0.75, '#ffffff'], [1.45, 0.78, '#e58ab5'], [1.05, 0.7, '#7fb0e8']]
      .map(function (f) { var c = P(f[0], f[1], 9); return flower([c[0], c[1] - 9], f[2]); }).join(''));

  add('birdbath', 'Vogeltränke', 'common', 70, 'Ein kleiner Treffpunkt für Spatzen.', 1, 1, 34,
    shadow(1, 1) + (function () {
      var c = P(0.5, 0.5), top = P(0.5, 0.5, 26);
      return '<path d="M' + pt([c[0] - 9, c[1] + 2]) + 'h18l-4-6h-10z" fill="#b3aa9c" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M' + pt([c[0] - 4, c[1] - 4]) + 'V' + top[1].toFixed(1) + 'h8V' + (c[1] - 4).toFixed(1) + 'z" fill="#c8c0b3" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M' + pt([top[0] - 17, top[1] - 4]) + 'q17 16 34 0z" fill="#a39a8c" stroke="' + INK + '" stroke-width="1.8"/>' +
        ell([top[0], top[1] - 4], 17, 7, '#d8d2c7') + ell([top[0], top[1] - 3.5], 12.5, 4.5, '#5fb3d9', false) +
        '<path d="M' + pt([top[0] - 6, top[1] - 5]) + 'q3-1.5 6 0" stroke="#d6f0fb" stroke-width="1.3" fill="none"/>' +
        // kleiner Vogel auf dem Rand
        ell([top[0] + 12, top[1] - 12], 5, 4, '#8a6a4a') + ell([top[0] + 15.5, top[1] - 15], 3.2, 3.2, '#8a6a4a') +
        '<path d="M' + pt([top[0] + 18.5, top[1] - 15]) + 'l3 .8-3 .8z" fill="#e6aa35" stroke="' + INK + '" stroke-width="1"/>' + ell([top[0] + 16.2, top[1] - 15.6], 0.8, 0.8, INK, false);
    })());

  add('gardenlamp', 'Gartenlaterne', 'common', 70, 'Leuchtet dir den Weg nach Hause.', 1, 1, 72,
    shadow(1, 1) + ell(P(0.5, 0.5), 18, 9, '#ffd85e', false).replace('/>', ' opacity=".18"/>') +
    box(0.4, 0.4, 0, 0.6, 0.6, 50, ['#4a4a52', '#3a3a42', '#2a2a32']) +
    box(0.28, 0.28, 50, 0.72, 0.72, 64, ['#ffe58a', '#ffd23f', '#e6aa35']) +
    (function () { var a = P(0.22, 0.22, 64), b = P(0.78, 0.22, 64), c = P(0.78, 0.78, 64), d = P(0.22, 0.78, 64), t = P(0.5, 0.5, 74);
      return poly([d, c, t], '#3a3a42') + poly([c, b, t], '#2a2a32') + line([d, c, t]) + line([c, b, t]); })());

  add('bench', 'Gartenbank', 'rare', 120, 'Für eine Pause in der Sonne.', 2, 1, 40,
    shadow(2, 1) +
    box(0.15, 0.2, 0, 0.3, 0.32, 16, WOOD) + box(1.7, 0.2, 0, 1.85, 0.32, 16, WOOD) +
    box(0.1, 0.12, 16, 1.9, 0.26, 38, WOOD) +
    box(0.1, 0.26, 14, 1.9, 0.85, 19, WOOD) +
    box(0.15, 0.7, 0, 0.3, 0.82, 14, WOOD) + box(1.7, 0.7, 0, 1.85, 0.82, 14, WOOD),
    { slots: [[10, 0, 30]] });

  add('pond', 'Seerosenteich', 'rare', 150, 'Die Frösche sagen Hallo.', 2, 2, 6,
    (function () {
      var c = P(1, 1);
      return ell([c[0], c[1] + 1], 44, 21, '#8a8174') + ell(c, 41, 18.5, '#3f88b8') + ell([c[0] - 6, c[1] - 3], 28, 11, '#5fb3d9', false) +
        '<path d="M' + pt([c[0] - 22, c[1] - 4]) + 'q6-3 12 0M' + pt([c[0] + 6, c[1] + 6]) + 'q5-2.5 10 0" stroke="#d6f0fb" stroke-width="1.4" fill="none"/>' +
        '<path d="M' + pt([c[0] + 14, c[1] - 6]) + 'a8 4 0 1 0 1 -.5l-5 2.2z" fill="#5e9a3a" stroke="' + INK + '" stroke-width="1.4"/>' +
        flower([c[0] + 15, c[1] - 9], '#f6c0d8') +
        '<path d="M' + pt([c[0] - 16, c[1] + 5]) + 'a7 3.5 0 1 0 1 -.5l-4 2z" fill="#6fae45" stroke="' + INK + '" stroke-width="1.4"/>' +
        [[-40, 2], [-30, 13], [34, 10], [42, -2], [10, 19], [-8, -16], [24, -14]].map(function (q, i) { return ell([c[0] + q[0], c[1] + q[1]], 5 + i % 3, 3 + i % 2, i % 2 ? '#b3aa9c' : '#c8c0b3'); }).join('');
    })(), { flat: 1 });

  add('appletree', 'Apfelbaum', 'rare', 160, 'Wächst langsam, so wie alles Gute.', 1, 1, 110,
    shadow(1, 1) + ell(P(0.5, 0.5), 30, 13, '#000', false).replace('/>', ' opacity=".12"/>') +
    box(0.38, 0.38, 0, 0.62, 0.62, 52, ['#8a5a32', '#7a4522', '#5a2f18']) +
    (function () {
      var c = P(0.5, 0.5, 78), s = '';
      [[-16, 6, 20], [16, 6, 20], [0, -10, 24], [-8, 14, 18], [10, 16, 18], [0, 4, 24]].forEach(function (q, i) {
        s += ell([c[0] + q[0], c[1] + q[1]], q[2], q[2] * 0.9, i === 5 ? '#6fae45' : i % 2 ? '#4f8a3a' : '#5e9a3a');
      });
      s += ell([c[0] - 6, c[1] - 6], 10, 7, '#8fc75a', false);
      [[-14, 10], [8, -6], [16, 14], [-4, 20], [2, 6], [-18, -2]].forEach(function (q) { s += ell([c[0] + q[0], c[1] + q[1]], 3.6, 3.6, '#d8402f'); });
      return s;
    })());

  add('fountain', 'Brunnen', 'epic', 240, 'Plätschert leise vor sich hin.', 2, 2, 62,
    shadow(2, 2) + box(0.1, 0.1, 0, 1.9, 1.9, 14, STONE) +
    poly([P(0.3, 0.3, 14), P(1.7, 0.3, 14), P(1.7, 1.7, 14), P(0.3, 1.7, 14)], '#3f88b8') +
    poly([P(0.4, 0.4, 14), P(1.3, 0.4, 14), P(1.3, 1.2, 14), P(0.4, 1.3, 14)], '#5fb3d9') +
    box(0.85, 0.85, 14, 1.15, 1.15, 40, STONE) +
    (function () {
      var t = P(1, 1, 40);
      return '<path d="M' + pt([t[0] - 20, t[1] - 3]) + 'q20 16 40 0z" fill="#a39a8c" stroke="' + INK + '" stroke-width="1.8"/>' +
        ell([t[0], t[1] - 3], 20, 8, '#d8d2c7') + ell([t[0], t[1] - 2.5], 15, 5, '#5fb3d9', false) +
        '<path d="M' + pt([t[0], t[1] - 4]) + 'v-14M' + pt([t[0], t[1] - 18]) + 'q-10 2-16 16M' + pt([t[0], t[1] - 18]) + 'q10 2 16 16" stroke="#bfe6f7" stroke-width="2.4" fill="none"/>' +
        '<path d="M' + pt([t[0] - 18, t[1] + 6]) + 'q-4 8-6 18M' + pt([t[0] + 18, t[1] + 6]) + 'q4 8 6 18" stroke="#bfe6f7" stroke-width="2" fill="none" opacity=".9"/>';
    })());

  // ---------- Hintergrund: Wiese mit Zaun an den hinteren Kanten, Hecke und Bäume dahinter ----------
  var N = 7;
  function background() {
    var s = '';
    // Erdkante wie beim Zimmer
    s += '<path d="M-175 87.5L0 175L0 185L-175 97.5z" fill="#6b4a2a"/><path d="M0 175L175 87.5L175 97.5L0 185z" fill="#4f341c"/>';
    s += '<path d="M0 0L175 87.5L175 97.5L0 185L-175 97.5L-175 87.5z" fill="none" stroke="' + INK + '" stroke-width="2.4"/>';
    // Bäume und Hecke hinter dem Zaun
    [[-130, 30, 34], [118, 26, 36], [-40, -24, 30], [52, -20, 32]].forEach(function (t) {
      s += '<path d="M' + (t[0] - 4) + ' ' + (t[1] + 6) + 'v-30h8v30z" fill="#5a2f18" stroke="' + INK + '" stroke-width="1.6"/>';
      s += ell([t[0], t[1] - 34], t[2], t[2] * 0.85, '#3f6f2f') + ell([t[0] - 8, t[1] - 42], t[2] * 0.45, t[2] * 0.35, '#4f8a3a', false);
    });
    for (var i = 0; i <= N; i += 0.5) {
      var a = P(i, -0.2), b = P(-0.2, i);
      s += ell([a[0], a[1] - 14], 15, 14, i % 1 ? '#4f8a3a' : '#5e9a3a') + ell([b[0], b[1] - 14], 15, 14, i % 1 ? '#4f8a3a' : '#5e9a3a');
    }
    // Wiese
    s += '<path d="M0 0L175 87.5L0 175L-175 87.5z" fill="#7cad48"/>';
    [[-60, 70, 40, 14], [50, 95, 46, 16], [0, 140, 34, 10], [-110, 95, 26, 9], [100, 60, 26, 9]].forEach(function (q) { s += ell([q[0], q[1]], q[2], q[3], '#8bbd55', false); });
    for (var k = 0; k < 46; k++) { // Grasbüschel an festen, zufällig wirkenden Stellen
      var u = (k * 2.71) % N, v = (k * 4.37 + 1.3) % N, g = P(u, v);
      s += '<path d="M' + pt([g[0] - 3, g[1]]) + 'l1.5-4.5l1.5 3l1.5-4l1 5.5" stroke="#5e8a33" stroke-width="1.4" fill="none"/>';
    }
    s += '<path d="M0 0L175 87.5L0 175L-175 87.5z" fill="none" stroke="' + INK + '" stroke-width="1.5"/>';
    // Zaun: Pfosten und zwei Latten entlang beider hinteren Kanten
    var fence = function (ax) {
      var f = '', post = function (q) { var b = ax ? P(q, 0) : P(0, q);
        return '<path d="M' + pt([b[0] - 2.5, b[1]]) + 'v-30l2.5-3l2.5 3v30z" fill="#f1ddb0" stroke="' + INK + '" stroke-width="1.5"/>'; };
      [10, 22].forEach(function (z) { var a = ax ? P(0, 0, z) : P(0, 0, z), b = ax ? P(N, 0, z) : P(0, N, z);
        f += '<path d="M' + pt(a) + 'L' + pt(b) + '" stroke="' + INK + '" stroke-width="5"/><path d="M' + pt(a) + 'L' + pt(b) + '" stroke="#e3c88f" stroke-width="2.6"/>'; });
      for (var q = 0; q <= N; q += 0.5) f += post(q);
      return f;
    };
    return s + fence(0) + fence(1);
  }
  window.qbAddRaw('garden', 'bg', background());
  HO.GARDEN = G;
})();
