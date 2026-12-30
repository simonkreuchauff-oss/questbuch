/* Zuhause: Pflanzen, Möbel und das isometrische Zimmer. Reine Logik und Zeichnen, gespeichert wird in app.js.
   Koordinaten: u läuft an der rechten Wand entlang, v an der linken, (0, 0) ist die hintere Ecke.
   Ein Feld ist 50 × 25 Einheiten groß. dir ist die Blickrichtung eines Möbels: 0 = nach +v (Rücken an der rechten Wand),
   1 = nach +u (Rücken an der linken Wand), 2 und 3 = von hinten zu sehen. Wandsachen haben zusätzlich z (Höhe der Oberkante).
   Gespeichert wird immer in den Koordinaten der ersten Ansicht. rot() rechnet in die gedrehte Ansicht um und zurück,
   alle anderen Funktionen arbeiten mit den Koordinaten der gerade gezeigten Ansicht.
   Hängende Sachen (hang: 1, siehe HANGS) liegen wie Bodensachen auf u und v, ihr Anker sitzt aber um HANG_Z höher. */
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
  f('garland', 'Wimpelkette', 'common', 50, 'Heute ist ein guter Tag zum Feiern.');
  f('stool', 'Hocker', 'common', 50, 'Klein, aber immer für dich da.');
  f('basket', 'Kuschelkorb', 'common', 70, 'Der Lieblingsplatz für deinen Gefährten.');
  f('board', 'Wandbrett', 'common', 80, 'Zwei Plätze für besonders Schönes.');
  f('mirror', 'Goldspiegel', 'common', 90, 'Zeigt dir jemanden, der das gut macht.');
  f('desk', 'Schreibtisch', 'rare', 150, 'Für große Pläne und kleine Notizen.');
  f('aquarium', 'Aquarium', 'rare', 160, 'Zwei Fische, die es nie eilig haben.');
  f('clock', 'Standuhr', 'rare', 170, 'Tickt in deinem Tempo.');
  f('piano', 'Klavier', 'epic', 240, 'Kennt ein Lied für jede Stimmung.');

  // Tapeten und Böden. price 0 = gehört allen von Anfang an
  var LOOKS = {};
  function lk(id, n, r, price, d) { LOOKS[id] = { id: id, kind: id.split('-')[0], n: n, r: r, price: price, d: d }; }
  lk('wall-cream', 'Cremeweiß', 'common', 0, 'Schlicht und warm.');
  lk('wall-stripes', 'Beerenstreifen', 'common', 80, 'Wie in einem kleinen Café.');
  lk('wall-leaves', 'Blätterranken', 'common', 90, 'Ein bisschen Wald für drinnen.');
  lk('wall-flowers', 'Blümchen', 'common', 90, 'Hier ist immer Frühling.');
  lk('wall-castle', 'Burgmauer', 'rare', 130, 'Fest gebaut, für ruhige Nächte.');
  lk('wall-stars', 'Sternenhimmel', 'rare', 150, 'Zum Träumen, auch am Tag.');
  lk('floor-planks', 'Holzdielen', 'common', 0, 'Knarzen nur ganz leise.');
  lk('floor-dark', 'Dunkle Dielen', 'common', 80, 'Gemütlich wie in der Taverne.');
  lk('floor-checker', 'Schachbrett', 'common', 100, 'Du bist am Zug.');
  lk('floor-stones', 'Steinplatten', 'rare', 110, 'Im Sommer angenehm kühl.');
  lk('floor-moss', 'Moosboden', 'rare', 140, 'Barfuß am schönsten.');

  var N = 7, WALL = 132, SIZE = { item: 34, tro: 34, plant: 48 };
  // Was an die Decke darf. Hängende Sachen haben hang: 1 und schweben in fester Höhe über ihrem Bodenfeld.
  var HANGS = { item: { chime: 1, lantern: 1, butterfly: 1, stardust: 1 }, furn: { garland: 1 } };
  var HANG_Z = { item: 70, furn: 104 }; // Höhe über dem Boden (Unterkante bzw. Oberkante der Wimpelkette)
  var canHang = function (r) { return !!(HANGS[r.kind] && HANGS[r.kind][r.ref]); };
  var hz = function (r) { return r.hang ? HANG_Z[r.kind] || 0 : 0; };
  var geo = function (id) { return window.qbRaw('furn', id); };
  var isPet = function (r) { return r.kind === 'item' && !!window.qbRaw('pet', r.ref); };
  var isWall = function (r) { return r.kind === 'furn' && !r.hang && geo(r.ref).wall; };
  var isFlat = function (r) { return r.kind === 'furn' && (r.ref === 'rug' || !!geo(r.ref).flat); }; // liegt flach auf dem Boden (Teppich, Teich)
  var p = function (u, v) { return [(u - v) * 25, (u + v) * 12.5]; };
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var snap = function (x) { return Math.round(x * 4) / 4; };

  var dirOf = function (r) { return r.dir || 0; };
  var side = function (r) { var g = geo(r.ref); return dirOf(r) > 1 && g.back ? g.back : g; }; // Vorder- oder Rückansicht
  var mirrored = function (r) { return dirOf(r) % 2 === 1; };
  var hiddenWall = function (r) { return isWall(r) && dirOf(r) > 1; }; // hängt an einer Wand, die gerade vorn liegt

  // Bildschirmpunkt des Ankers eines Eintrags
  function anchor(r) {
    var a = p(r.u, r.v);
    return isWall(r) ? [a[0], a[1] - r.z] : [a[0], a[1] - hz(r)];
  }
  // Bildschirmpunkt knapp unter der Mitte eines Eintrags (für Knöpfe daneben)
  function below(r) {
    var a = anchor(r), s = foot(r);
    if (r.kind !== 'furn') return [a[0], a[1] + 4];
    if (isWall(r) || r.hang) return [a[0] + (s[0] - s[1]) * 12.5, a[1] + geo(r.ref).h + (s[0] + s[1]) * 6.25 + 4];
    return [a[0] + (s[0] - s[1]) * 12.5, a[1] + (s[0] + s[1]) * 12.5 + 4];
  }
  // Größe auf dem Boden (quer stehende Möbel tauschen Breite und Tiefe)
  function foot(r) {
    if (r.kind !== 'furn') return [0, 0];
    var g = geo(r.ref);
    return mirrored(r) ? [g.dv, g.du] : [g.du, g.dv];
  }
  // Eintrag um k Vierteldrehungen des Zimmers umrechnen
  function rot(r, k) {
    if (r.on) return r;
    var o = Object.assign({}, r), fix = function (x) { return Math.round(x * 1000) / 1000; };
    for (var i = 0; i < k % 4; i++) {
      var s = foot(o), u = o.u;
      o.u = o.v; o.v = fix(N - u - s[0]);
      if (o.kind === 'furn') o.dir = (dirOf(o) + 1) % 4;
    }
    return o;
  }
  // Neue Position aus einem Ankerpunkt, eingerastet und innerhalb des Zimmers
  function place(r, x, y) {
    var o = Object.assign({}, r);
    delete o.on; delete o.slot;
    if (isWall(r)) {
      var g = geo(r.ref), left = x + (mirrored(r) ? -22 : 22) < 0;
      var t = clamp(snap(Math.abs(x) / 25), 0.25, N - g.du - 0.1);
      o.dir = left ? 1 : 0; o.u = left ? 0 : t; o.v = left ? t : 0;
      o.z = Math.round(clamp(t * 12.5 - y, g.h + 2, WALL - 12) / 4) * 4;
      return o;
    }
    var s = foot(r), m = r.kind === 'furn' ? 0 : 0.4;
    y += hz(r); // hängende Sachen: vom Ankerpunkt oben zurück auf ihr Bodenfeld
    o.u = clamp(snap((x / 25 + y / 12.5) / 2), m, N - s[0] - m);
    o.v = clamp(snap((y / 12.5 - x / 25) / 2), m, N - s[1] - m);
    return o;
  }
  function turn(r) {
    if (isWall(r)) return Object.assign({}, r, { dir: mirrored(r) ? 0 : 1, u: r.v, v: r.u });
    var a = anchor(r);
    return place(Object.assign({}, r, { dir: (dirOf(r) + 1) % 4 }), a[0], a[1]);
  }
  // Abstellplätze auf Möbeln in Bildkoordinaten (null = von hinten nicht zu sehen)
  function slots(r) {
    if (r.kind !== 'furn' || hiddenWall(r)) return [];
    var a = anchor(r);
    return side(r).slots.map(function (s) { return s && { x: a[0] + (mirrored(r) ? -s[0] : s[0]), y: a[1] + s[1], size: s[2] }; });
  }
  function freeSlots(list, exceptId) {
    var used = {}, out = [];
    list.forEach(function (r) { if (r.on && r.id !== exceptId) used[r.on + '/' + r.slot] = 1; });
    list.forEach(function (r) { slots(r).forEach(function (s, i) { if (s && !used[r.id + '/' + i]) out.push({ on: r.id, slot: i, x: s.x, y: s.y, size: s.size }); }); });
    return out;
  }
  function nearSlot(list, r, x, y) {
    var best = null, bd = 17;
    freeSlots(list, r.id).forEach(function (s) { var d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } });
    return best;
  }

  // Freier Platz auf dem Boden, möglichst weit vorn in der Mitte
  function freeSpot(list) {
    var best = null, bd = 99;
    var blocked = function (u, v) {
      return list.some(function (r) {
        if (r.on || r.hang || isWall(r) || isFlat(r)) return false;
        var s = foot(r), e = s[0] ? 0.45 : 0.8;
        return u > r.u - e && u < r.u + s[0] + e && v > r.v - e && v < r.v + s[1] + e;
      });
    };
    for (var u = 0.75; u <= 6.25; u += 0.5) for (var v = 0.75; v <= 6.25; v += 0.5) {
      var d = Math.hypot(u - 4.25, v - 4.25);
      if (d < bd && !blocked(u, v)) { bd = d; best = { u: u, v: v }; }
    }
    return best || { u: 4.25, v: 4.25 };
  }

  // Zeichenreihenfolge: von hinten nach vorn
  function order(list) {
    var box = list.map(function (r) { var s = foot(r), e = s[0] ? 0 : 0.2; return { r: r, u1: r.u - e, v1: r.v - e, u2: r.u + s[0] + e, v2: r.v + s[1] + e, flat: isFlat(r) }; });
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

  function small(r, size, stageOf, asleep) {
    var pet = isPet(r), g = r.kind === 'vase' ? (HOUSE.vaseArt ? HOUSE.vaseArt() : null) : r.kind === 'me' ? (HOUSE.meArt ? HOUSE.meArt(asleep) : null) : pet ? window.qbRaw('pet', r.ref) : window.qbRaw(r.kind, r.kind === 'plant' ? stageOf(r.ref) : r.ref);
    var dress = pet && HOUSE.petDress ? HOUSE.petDress(r.ref) : { back: '', front: '' }; // Ausrüstung des Gefährten (petgear.js)
    if (pet) g = { vb: g.vb, s: '<g class="petbody' + (asleep ? ' asleep' : '') + '">' + dress.back + (asleep ? g.asleep : g.s) + dress.front + '</g>' + (asleep ? '<text class="zzz" x="52" y="24">z</text><text class="zzz b" x="60" y="12">z</text>' : '') };
    var h = hz(r);
    var base = h ? '<ellipse cx="0" cy="' + h + '" rx="' + size * 0.22 + '" ry="' + size * 0.09 + '" opacity=".13"/>' + // Schatten auf dem Boden
      '<path d="M0 ' + (h - WALL) + 'V' + (8 - size) + '" stroke="#2b170b" stroke-width="2.4"/><path d="M0 ' + (h - WALL) + 'V' + (8 - size) + '" stroke="#e6aa35" stroke-width="1"/>' // Faden zur Decke
      : '<ellipse cx="0" cy="0" rx="' + size * 0.3 + '" ry="' + size * 0.12 + '" opacity=".22"/>';
    return g ? base + '<rect x="' + -size / 2 + '" y="' + (3 - size) + '" width="' + size + '" height="' + size + '" fill="transparent"/>' +
      '<svg x="' + -size / 2 + '" y="' + (3 - size) + '" width="' + size + '" height="' + size + '" viewBox="' + g.vb + '" overflow="visible">' + g.s + '</svg>' : '';
  }
  // list: Einträge { id, kind, ref, u, v, dir, z, on, slot } in der gezeigten Ansicht; stageOf(pflanzenId) → "sunflower-3"; label(r) → Name
  // look: { wall, floor (Muster), asleep (Tiere schlafen), tap (Tiere lassen sich antippen) }
  // view: Vierteldrehungen des Zimmers. Dielen, Fenster (Wand 1) und Tür (Wand 3) drehen mit.
  function background(view, look) {
    var q = window.qbRaw('room');
    var turn = (view % 2 ? 'scale(-1 1) ' : '') + (view > 1 ? 'rotate(180 0 ' + N * 12.5 + ')' : '');
    var paper = q.papers[look.wall] || q.papers.cream;
    return q.edge + '<g transform="' + turn + '">' + (q.floors[look.floor] || q.floors.planks) + '</g>' +
      '<g transform="matrix(-1 .5 0 1 0 -132)">' + paper + '</g><g transform="matrix(1 .5 0 1 0 -132)">' + paper + '<path d="M0 0h175v132H0z" fill="#2b1204" opacity=".15"/></g>' + q.frame + fixed(view, false);
  }
  // Fenster und Tür: innen an den hinteren Wänden oder (front) von außen an den vorderen, dann vor allen Möbeln
  function fixed(view, front) {
    var q = window.qbRaw('room');
    return [['window', 1], ['door', 3]].map(function (x) {
      var d = (x[1] + view) % 4;
      if (d > 1 !== front) return '';
      return '<g class="' + (front ? 'outer' : 'inner') + '"' + (d % 2 ? ' transform="scale(-1 1)"' : '') + '>' + q[x[0] + (front ? 'Back' : '')] + '</g>';
    }).join('');
  }
  // Kopf auf dem Kissen und Bettdecke darüber, in Bildkoordinaten des Betts (Kopfteil an der Rückseite)
  function sleeper(r) {
    var d = dirOf(r), g = geo(r.ref), k = [[1, 0.62], [0.62, 1], [1, g.dv - 0.62], [g.dv - 0.62, 1]][d], c = p(k[0], k[1]), h = window.QB_HOUSE.meHead(), y = c[1] - 30;
    var along = d % 2 ? [-12.5, 6.25] : [12.5, 6.25], q = d % 2 ? p(0, 0.5) : p(0.5, 0), x0 = c[0] - along[0] * 1.6, y0 = y + 14 - along[1] * 1.6;
    return '<svg x="' + (c[0] - 17) + '" y="' + (y - 24) + '" width="34" height="34" viewBox="' + h.vb + '" overflow="visible">' + h.s + '</svg>' +
      '<path d="M' + x0 + ' ' + y0 + 'l' + along[0] * 3.2 + ' ' + along[1] * 3.2 + 'l' + q[0] * 0.6 + ' ' + q[1] * 0.6 + 'l' + -along[0] * 3.2 + ' ' + -along[1] * 3.2 + 'z" fill="#f4f1ea" stroke="#2b170b" stroke-width="2"/>' +
      '<text class="zzz" x="' + (c[0] + 10) + '" y="' + (y - 22) + '">z</text><text class="zzz b" x="' + (c[0] + 18) + '" y="' + (y - 34) + '">z</text>';
  }
  function scene(list, sel, stageOf, label, view, look) {
    look = look || {};
    var by = {}; list.forEach(function (r) { by[r.id] = r; });
    var top = list.filter(function (r) { return !r.on || !by[r.on]; });
    // Nachts liegt der eigene Charakter im Bett, wenn eins da ist: dann ist nur der Kopf auf dem Kissen zu sehen
    var bed = look.asleep && HOUSE.meHead && top.some(function (r) { return r.kind === 'me'; }) ? top.filter(function (r) { return r.kind === 'furn' && r.ref === 'bed' && !r.hang; })[0] : null;
    if (bed) top = top.filter(function (r) { return r.kind !== 'me'; });
    function draw(r, x, y, size) {
      var part = function (s) { return '<g' + (mirrored(r) ? ' transform="scale(-1 1)"' : '') + '>' + s + '</g>'; };
      var inner = r.kind === 'furn' ? part(side(r).s) : small(r, size, stageOf, look.asleep);
      if (r.kind === 'furn' && r.hang) { // zwei kurze Fäden zur Decke an den Enden
        var w = geo(r.ref).du * 25, up = hz(r) - WALL, str = 'M0 ' + up + 'V2M' + w + ' ' + (up + w / 2) + 'V' + (w / 2 + 2);
        inner = part('<path d="' + str + '" stroke="#2b170b" stroke-width="2.4"/><path d="' + str + '" stroke="#e6aa35" stroke-width="1"/>') + inner;
      }
      if (r.kind === 'furn') {
        var sl = side(r).slots;
        list.filter(function (k) { return k.on === r.id && sl[k.slot]; }).sort(function (a, b) { return sl[a.slot][1] - sl[b.slot][1]; })
          .forEach(function (k) { var s = sl[k.slot]; inner += draw(k, mirrored(r) ? -s[0] : s[0], s[1], s[2] > 30 && (k.kind === 'plant' || isPet(k)) ? Math.max(42, s[2]) : s[2]); });
        if (side(r).over) inner += part(side(r).over);
        if (bed && r.id === bed.id) inner += sleeper(r);
      }
      return '<g class="pl' + (r.id === sel ? ' sel' : '') + '" data-pid="' + r.id + '"' + (look.tap && isPet(r) ? ' data-action="pet-tap" data-pet="' + r.ref + '"' : '') + ' transform="translate(' + x + ' ' + y + ')"><title>' + label(r) + '</title>' + inner + '</g>';
    }
    var html = '';
    top.filter(function (r) { return isWall(r) && !hiddenWall(r); }).concat(order(top.filter(function (r) { return !isWall(r); }))).forEach(function (r) { var a = anchor(r); html += draw(r, a[0], a[1], isPet(r) ? Math.round(54 * (HOUSE.petSize ? HOUSE.petSize(r.ref) : 1)) : r.kind === 'me' ? 78 : r.kind === 'vase' ? 40 : SIZE[r.kind]); });
    // look.garden: Wiese mit Zaun statt Wänden, ohne Fenster und Tür (garden.js)
    if (look.garden) return '<svg id="room" viewBox="-182 -140 364 334" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Dein Garten">' + window.qbRaw('garden', 'bg') + html + '</svg>';
    return '<svg id="room" viewBox="-182 -140 364 334" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Dein Zimmer">' + background(view || 0, look) + html + fixed(view || 0, true) + '</svg>';
  }

  var HOUSE = window.QB_HOUSE = { STEPS: STEPS, DAY_CAP: DAY_CAP, PLANTS: PLANTS, FURN: FURN, LOOKS: LOOKS, freeSpot: freeSpot, growth: growth, scene: scene, place: place, anchor: anchor, below: below, isWall: isWall, canHang: canHang, nearSlot: nearSlot, freeSlots: freeSlots, rot: rot, turn: turn };
})();
