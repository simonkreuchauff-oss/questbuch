/* Zuhause: Pflanzen, Möbel und das isometrische Zimmer. Reine Logik und Zeichnen, gespeichert wird in app.js.
   Koordinaten: u läuft an der rechten Wand entlang, v an der linken, (0, 0) ist die hintere Ecke.
   Ein Feld ist 50 × 25 Einheiten groß. Bei Wandsachen ist u der Abstand zur Ecke und v die Höhe der Oberkante. */
(function () {
  'use strict';

  // Pflanzen wachsen in 5 Schritten. Werte in ml, jeweils für den nächsten Schritt.
  var STEPS = [2000, 4000, 6000, 8000, 10000];
  var DAY_CAP = 3000; // mehr zählt pro Tag nicht fürs Wachsen, damit niemand für die Pflanze zu viel trinkt
  var PLANTS = {
    sunflower: { n: 'Sonnenblume', d: 'Dreht sich immer zum Licht.' },
    cactus: { n: 'Kaktus', d: 'Geduldig, zäh und heimlich romantisch.' },
    monstera: { n: 'Monstera', d: 'Ihre Löcher sind Absicht. Ihr Charme auch.' },
    lavender: { n: 'Lavendel', d: 'Riecht nach Sommer und Ruhe.' },
    cherry: { n: 'Kirschbonsai', d: 'Klein gewachsen, groß geblüht.' }
  };
  function growth(ml) {
    var stage = 0, rest = Math.max(0, ml);
    while (stage < STEPS.length && rest >= STEPS[stage]) { rest -= STEPS[stage]; stage++; }
    return { stage: stage, done: stage >= STEPS.length, have: rest, need: STEPS[stage] || 0 };
  }

  var FURN = {};
  function f(id, n, r, price, d) { FURN[id] = { id: id, n: n, r: r, price: price, d: d }; }
  f('painting', 'Landschaftsbild', 'common', 50, 'Ein kleines Haus unter einem großen Himmel.');
  f('window', 'Mondfenster', 'common', 60, 'Mit Aussicht auf eine ruhige Nacht.');
  f('lamp', 'Stehlaterne', 'common', 70, 'Macht jede Ecke gemütlich.');
  f('rug', 'Flickenteppich', 'common', 80, 'Warm unter den Füßen.');
  f('table', 'Runder Tisch', 'common', 90, 'Platz für Tee und kleine Schätze.');
  f('chest', 'Schatztruhe', 'rare', 120, 'Beißt garantiert nicht.');
  f('shelf', 'Holzregal', 'rare', 120, 'Acht Plätze für alles, was dir wichtig ist.');
  f('armchair', 'Ohrensessel', 'rare', 140, 'Hier darfst du einfach sitzen.');
  f('bed', 'Kuschelbett', 'rare', 180, 'Mit Sternen auf der Decke.');
  f('fireplace', 'Kamin', 'epic', 260, 'Knistert, wenn man genau hinhört.');

  var N = 7, WALL = 132, SIZE = { item: 34, tro: 34, plant: 48 };
  var geo = function (id) { return window.qbRaw('furn', id); };
  var isWall = function (r) { return r.kind === 'furn' && geo(r.ref).wall; };
  var p = function (u, v) { return [(u - v) * 25, (u + v) * 12.5]; };
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var snap = function (x) { return Math.round(x * 4) / 4; };

  // Bildschirmpunkt des Ankers eines Eintrags
  function anchor(r) {
    if (isWall(r)) return [(r.flip ? -1 : 1) * r.u * 25, r.u * 12.5 - r.v];
    return p(r.u, r.v);
  }
  // Größe auf dem Boden (gedrehte Möbel tauschen Breite und Tiefe)
  function foot(r) {
    if (r.kind !== 'furn') return [0, 0];
    var g = geo(r.ref);
    return r.flip ? [g.dv, g.du] : [g.du, g.dv];
  }
  // Neue Position aus einem Ankerpunkt, eingerastet und innerhalb des Zimmers
  function place(r, x, y) {
    var o = Object.assign({}, r);
    delete o.on; delete o.slot;
    if (isWall(r)) {
      var g = geo(r.ref), t;
      o.flip = x + (r.flip ? -22 : 22) < 0;
      t = clamp(snap(Math.abs(x) / 25), 0.25, N - g.du - 0.1);
      o.u = t; o.v = Math.round(clamp(t * 12.5 - y, g.h + 2, WALL - 12) / 4) * 4;
      return o;
    }
    var s = foot(r), m = r.kind === 'furn' ? 0 : 0.4;
    o.u = clamp(snap((x / 25 + y / 12.5) / 2), m, N - s[0] - m);
    o.v = clamp(snap((y / 12.5 - x / 25) / 2), m, N - s[1] - m);
    return o;
  }
  // Abstellplätze auf Möbeln in Bildkoordinaten
  function slots(r) {
    if (r.kind !== 'furn') return [];
    var a = anchor(r);
    return geo(r.ref).slots.map(function (s) { return { x: a[0] + (r.flip ? -s[0] : s[0]), y: a[1] + s[1], size: s[2] }; });
  }
  function freeSlots(list, exceptId) {
    var used = {}, out = [];
    list.forEach(function (r) { if (r.on && r.id !== exceptId) used[r.on + '/' + r.slot] = 1; });
    list.forEach(function (r) { slots(r).forEach(function (s, i) { if (!used[r.id + '/' + i]) out.push({ on: r.id, slot: i, x: s.x, y: s.y, size: s.size }); }); });
    return out;
  }
  function nearSlot(list, r, x, y) {
    var best = null, bd = 17;
    freeSlots(list, r.id).forEach(function (s) { var d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } });
    return best;
  }

  // Zeichenreihenfolge: von hinten nach vorn
  function order(list) {
    var box = list.map(function (r) { var s = foot(r), e = s[0] ? 0 : 0.2; return { r: r, u1: r.u - e, v1: r.v - e, u2: r.u + s[0] + e, v2: r.v + s[1] + e, flat: r.kind === 'furn' && r.ref === 'rug' }; });
    function behind(a, b) { // liegt a hinter b?
      if (a.flat !== b.flat) return a.flat;
      var ab = a.u2 <= b.u1 + 0.01 || a.v2 <= b.v1 + 0.01, ba = b.u2 <= a.u1 + 0.01 || b.v2 <= a.v1 + 0.01;
      return ab !== ba ? ab : a.u1 + a.u2 + a.v1 + a.v2 < b.u1 + b.u2 + b.v1 + b.v2;
    }
    var out = [], seen = new Set();
    function visit(b) { if (seen.has(b)) return; seen.add(b); box.forEach(function (a) { if (a !== b && !seen.has(a) && behind(a, b)) visit(a); }); out.push(b.r); }
    box.forEach(visit);
    return out;
  }

  function small(r, size, stageOf) {
    var g = window.qbRaw(r.kind, r.kind === 'plant' ? stageOf(r.ref) : r.ref);
    return g ? '<ellipse cx="0" cy="0" rx="' + size * 0.3 + '" ry="' + size * 0.12 + '" opacity=".22"/><rect x="' + -size / 2 + '" y="' + (3 - size) + '" width="' + size + '" height="' + size + '" fill="transparent"/>' +
      '<svg x="' + -size / 2 + '" y="' + (3 - size) + '" width="' + size + '" height="' + size + '" viewBox="' + g.vb + '" overflow="visible">' + g.s + '</svg>' : '';
  }
  // list: Einträge { id, kind, ref, u, v, flip, on, slot }; stageOf(pflanzenId) → "sunflower-3"; label(r) → Name
  function scene(list, sel, stageOf, label) {
    var by = {}; list.forEach(function (r) { by[r.id] = r; });
    var top = list.filter(function (r) { return !r.on || !by[r.on]; });
    function draw(r, x, y, size) {
      var inner = r.kind === 'furn' ? '<g' + (r.flip ? ' transform="scale(-1 1)"' : '') + '>' + geo(r.ref).s + '</g>' : small(r, size, stageOf);
      if (r.kind === 'furn') {
        var sl = geo(r.ref).slots;
        list.filter(function (k) { return k.on === r.id && sl[k.slot]; }).sort(function (a, b) { return sl[a.slot][1] - sl[b.slot][1]; })
          .forEach(function (k) { var s = sl[k.slot]; inner += draw(k, r.flip ? -s[0] : s[0], s[1], k.kind === 'plant' && s[2] > 30 ? 42 : s[2]); });
      }
      return '<g class="pl' + (r.id === sel ? ' sel' : '') + '" data-pid="' + r.id + '" transform="translate(' + x + ' ' + y + ')"><title>' + label(r) + '</title>' + inner + '</g>';
    }
    var html = '';
    top.filter(isWall).concat(order(top.filter(function (r) { return !isWall(r); }))).forEach(function (r) { var a = anchor(r); html += draw(r, a[0], a[1], SIZE[r.kind]); });
    return '<svg id="room" viewBox="-182 -140 364 334" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Dein Zimmer">' + window.qbRaw('room').s + html + '</svg>';
  }

  window.QB_HOUSE = { STEPS: STEPS, DAY_CAP: DAY_CAP, PLANTS: PLANTS, FURN: FURN, growth: growth, scene: scene, place: place, anchor: anchor, isWall: isWall, nearSlot: nearSlot, freeSlots: freeSlots, foot: foot };
})();
