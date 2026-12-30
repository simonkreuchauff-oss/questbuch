// Dungeon: Etagen mit Räumen statt einer Liste von Arena-Stufen.
// Eine Etage pro alter Stufe. Jede Etage hat 4 Räume und einen Etagenboss.
// In jedem Raum stehen 2–3 Gegner und ein stärkerer Raumwächter (mit Krone).
// Manche Räume haben eine Truhe, manchmal ist die Truhe eine Truhenmimik.
// Der Aufbau jedes Raums ergibt sich fest aus Etage und Raumnummer, damit alle Geräte dasselbe zeigen.
// Der Fortschritt wird in app.js aus den Kampf-Datensätzen berechnet (Feld dg, z. B. '0-2-g').
// Hier stehen nur Daten, Regeln und Zeichnungen, kein Zugriff auf den Spielstand.
(function () {
  var A = window.QB_ARENA, H = window.QB_HOUSE;
  if (!A) return;
  var INK = '#2b170b';
  var ROOMS = 4; // Räume pro Etage, danach kommt der Etagenboss (Raumnummer 4)

  // stage = alte Arena-Stufe (Mindestlevel, Gefährte, Beutetabelle). pool = Gegner in den Räumen.
  // scale = Zuschlag für die Gegner der Räume (die Trollhöhle leiht sich die Gegner vom Glutberg).
  // gs / bs = [Lebenspunkte, Schaden] für Raumwächter und Etagenboss; die ersten Etagen sind milder,
  // weil man dort noch wenig Level und Ausrüstung hat (Simulation v37: mit Kätzchen meist 75–97 %).
  var FLOORS = [
    { stage: 1, name: 'Moosige Wiese', look: { wall: 'leaves', floor: 'moss' }, boss: 'glibber', bossName: 'Glibberkönig', gs: [1.15, 1.05], bs: [1.4, 1.08] },
    { stage: 2, name: 'Alter Keller', look: { wall: 'stripes', floor: 'planks' }, boss: 'ratte', bossName: 'Rattenkönigin', gs: [1.15, 1.05], bs: [1.4, 1.08] },
    { stage: 3, name: 'Nebelpfad', look: { wall: 'stars', floor: 'dark' }, boss: 'skelett', bossName: 'Knochenfürst' },
    { stage: 4, name: 'Vergessenes Gewölbe', look: { wall: 'castle', floor: 'checker' }, boss: 'dorn', bossName: 'Uraltes Dornenmaul' },
    { stage: 5, name: 'Glutberg', look: { wall: 'castle', floor: 'dark' }, boss: 'ritter', bossName: 'Schattenfürst' },
    { stage: 7, name: 'Trollhöhle', look: { wall: 'castle', floor: 'stones' }, boss: 'troll', bossName: 'Höhlentroll', pool: [5], scale: 1.12, bs: [1, 1] }
  ];
  FLOORS.forEach(function (f, i) {
    f.i = i;
    f.st = A.STAGES.filter(function (s) { return s.id === f.stage; })[0];
    f.minLevel = f.st.minLevel;
    // Die Truhenmimik kämpft nur als Truhe, nie als normaler Gegner im Raum
    f.mons = Object.keys(A.MONSTERS).filter(function (k) { return (f.pool || [f.stage]).indexOf(A.MONSTERS[k].level) >= 0 && k !== 'mimik'; });
  });

  // Fester Zufall pro Raum: gleiche Zahlen auf jedem Gerät
  function hash(a, b, c) {
    var h = (a + 1) * 374761393 + (b + 1) * 668265263 + (c + 1) * 2246822519;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0);
  }
  // Truhen: 2 von 4 Räumen pro Etage. Ab Etage 2 ist in jeder zweiten Etage eine davon eine Mimik.
  function chestRooms(fi) {
    var a = hash(fi, 9, 1) % ROOMS, b = (a + 1 + hash(fi, 9, 2) % (ROOMS - 1)) % ROOMS;
    if (fi === 0) { a = 1; b = 3; } // erste Etage: Truhe erst nach dem ersten Raum, damit es sich verdient anfühlt
    return [a, b];
  }
  function mimicRoom(fi) {
    if (fi === 0 || hash(fi, 7, 3) % 2) return -1;
    var c = chestRooms(fi);
    return c[hash(fi, 7, 4) % 2];
  }
  // Aufbau eines Raums: Gegner, Raumwächter, Truhe
  function room(fi, ri) {
    var f = FLOORS[fi];
    if (ri >= ROOMS) return { boss: true, slots: ['b'], chest: false, mimic: false };
    var n = fi === 0 && ri === 0 ? 2 : 2 + hash(fi, ri, 0) % 2, en = [];
    for (var k = 0; k < n; k++) en.push(f.mons[hash(fi, ri, k + 1) % f.mons.length]);
    var c = chestRooms(fi), chest = c.indexOf(ri) >= 0;
    return {
      enemies: en, guard: f.mons[hash(fi, ri, 8) % f.mons.length], chest: chest, mimic: chest && mimicRoom(fi) === ri,
      slots: en.map(function (_, k) { return String(k); }).concat('g')
    };
  }
  function scaled(base, hp, dmg, coins, extra) {
    var m = {}; for (var k in base) m[k] = base[k];
    m.hp = Math.round(base.hp * hp);
    m.dmg = [Math.round(base.dmg[0] * dmg), Math.round(base.dmg[1] * dmg)];
    m.coins = Math.round(base.coins * coins);
    for (var e in extra) m[e] = extra[e];
    return m;
  }
  // Gegnerwerte für einen Platz im Raum: '0'…'2' Gegner, 'g' Raumwächter, 'b' Etagenboss, 'c' Truhenmimik
  function mon(fi, ri, slot) {
    var f = FLOORS[fi], r = room(fi, ri), s = f.scale || 1;
    if (slot === 'b') {
      var bs = f.bs || [1.6, 1.15];
      return scaled(A.MONSTERS[f.boss], bs[0], bs[1], bs[0] === 1 ? 2 : 4, { name: f.bossName, role: 'Etagenboss', big: true });
    }
    var gs = f.gs || [1.3, 1.12];
    if (slot === 'g') return scaled(A.MONSTERS[r.guard], gs[0] * s, gs[1] * s, 2, { role: 'Raumwächter', crown: true });
    if (slot === 'c') {
      // Die Mimik passt sich der Etage an: Durchschnitt der Gegner hier, etwas zäher
      var avg = { hp: 0, ac: 0, d0: 0, d1: 0, coins: 0 };
      f.mons.forEach(function (id) { var m = A.MONSTERS[id]; avg.hp += m.hp; avg.ac += m.ac; avg.d0 += m.dmg[0]; avg.d1 += m.dmg[1]; avg.coins += m.coins; });
      var n = f.mons.length, mm = A.MONSTERS.mimik;
      return scaled({ id: 'mimik', name: mm.name, desc: mm.desc, level: f.stage, hp: avg.hp / n, ac: Math.round(avg.ac / n), atk: mm.atk, dmg: [avg.d0 / n, avg.d1 / n], interval: mm.interval, regen: 0, coins: avg.coins / n },
        1.15 * s, 1.05 * s, 2, { role: 'Truhenmimik' });
    }
    return scaled(A.MONSTERS[r.enemies[+slot]], s, s, 1, {});
  }
  // Beute: große Truhe des Bosses immer, normale Truhe meistens
  var CHEST_CHANCE = 0.7;

  // ------------------------------------------------------------------ Zeichnungen
  var p = function (u, v) { return [(u - v) * 25, (u + v) * 12.5]; };
  function torch(v, h) {
    var x = -25 * v, y = 12.5 * v - h;
    return '<path d="M' + (x - 4) + ' ' + (y + 6) + 'h8l-2 14h-4z" fill="#5a4636" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M' + (x - 7) + ' ' + (y + 6) + 'h14" stroke="' + INK + '" stroke-width="3"/>' +
      '<path class="flame" d="M' + x + ' ' + (y - 16) + 'q9 9 4 18q-4 4 -8 0q-5 -9 4 -18z" fill="#ffb02e" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M' + x + ' ' + (y - 6) + 'q3 4 1 7q-2 1 -3 0q-1 -4 2 -7z" fill="#fff3b0"/>' +
      '<ellipse cx="' + x + '" cy="' + (y - 4) + '" rx="22" ry="20" fill="#ffb02e" opacity=".14"/>';
  }
  function banner(v, h, col) {
    var x = -25 * v, y = 12.5 * v - h;
    return '<path d="M' + (x - 14) + ' ' + (y - 7) + 'L' + (x + 14) + ' ' + (y - 21) + '" stroke="' + INK + '" stroke-width="4"/>' +
      '<path d="M' + (x - 12) + ' ' + (y - 6) + 'L' + (x + 12) + ' ' + (y - 18) + 'L' + (x + 12) + ' ' + (y + 22) + 'L' + x + ' ' + (y + 22) + 'L' + (x - 12) + ' ' + (y + 34) + 'Z" fill="' + col + '" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M' + (x - 4) + ' ' + (y + 6) + 'l4 -8 4 6 -4 8z" fill="#ffd23f" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>';
  }
  var BANNERS = ['#4f8a3a', '#7a5230', '#4b5a8a', '#7a2f3a', '#a8401f', '#4b2f78'];
  // Isometrischer Raum aus house.js, aber ohne Fenster (Fackeln und Banner an der Wand)
  function scene(fi, list) {
    var RAW = window.qbRaw('room'), w = RAW.window, wb = RAW.windowBack;
    RAW.window = ''; RAW.windowBack = '';
    var s;
    try { s = H.scene(list, '', function () { return ''; }, function () { return ''; }, 0, FLOORS[fi].look); }
    finally { RAW.window = w; RAW.windowBack = wb; }
    var deco = torch(1.4, 92) + banner(3.5, 86, BANNERS[fi]) + torch(5.6, 92);
    if (s.indexOf('<g class="inner"') >= 0) s = s.replace('<g class="inner"', deco + '<g class="inner"');
    else s = s.replace(/(<svg id="room"[^>]*>)/, '$1' + deco);
    return s.replace('<svg id="room"', '<svg class="dg-scene"');
  }
  function monSvg(id, x, y, size) {
    return window.qbMon(id, size, true).replace('<svg class="qbi"', '<svg x="' + (x - size / 2) + '" y="' + (y - size + 4) + '"');
  }
  function shadow(x, y, w) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + w * 0.32 + '" ry="' + w * 0.11 + '" opacity=".25"/>'; }
  function crown(x, y) { return '<path d="M' + (x - 9) + ' ' + y + 'l3 -10 6 6 6 -6 3 10Z" fill="#ffd23f" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>'; }
  function art(g, x, y, size) { return g ? '<svg x="' + (x - size / 2) + '" y="' + (y - size + 3) + '" width="' + size + '" height="' + size + '" viewBox="' + g.vb + '" overflow="visible">' + g.s + '</svg>' : ''; }

  // Raumansicht. info: { dead: {slot: true}, done, chest: 'closed'|'open'|'' , me, pet, petSize }
  function roomSvg(fi, ri, info) {
    var r = room(fi, ri), list = [];
    if (r.chest || r.boss) list.push({ id: 'c', kind: 'furn', ref: 'chest', u: 2.4, v: 0.3, dir: 0 });
    var svg = scene(fi, list).replace(/<\/svg>$/, ''), parts = [];
    var act = function (slot) { return ' data-action="dg-fight" data-slot="' + slot + '" role="button" aria-label="' + mon(fi, ri, slot).name + '"'; };
    if (r.boss) {
      var b = p(3.8, 3.4), bm = mon(fi, ri, 'b'), dead = info.dead.b;
      parts.push({ y: b[1], s: '<g class="dg-mon' + (dead ? ' dead' : '') + '"' + act('b') + '>' + shadow(b[0], b[1], 100) + monSvg(bm.id, b[0], b[1], 100) + crown(b[0], b[1] - 76) + '</g>' });
    } else {
      var spots = [[2.2, 2.4], [4.0, 2.0], [2.6, 4.2]];
      r.enemies.forEach(function (id, i) {
        var c = p(spots[i][0], spots[i][1]);
        parts.push({ y: c[1], s: '<g class="dg-mon' + (info.dead[i] ? ' dead' : '') + '"' + act(String(i)) + '>' + shadow(c[0], c[1], 46) + monSvg(id, c[0], c[1], 46) + '</g>' });
      });
      var g = p(5.0, 4.4);
      parts.push({ y: g[1], s: '<g class="dg-mon' + (info.dead.g ? ' dead' : '') + '"' + act('g') + '>' + shadow(g[0], g[1], 64) + monSvg(r.guard, g[0], g[1], 64) + crown(g[0], g[1] - 46) + '</g>' });
    }
    var me = p(1.0, 5.6);
    if (info.me) parts.push({ y: me[1], s: shadow(me[0], me[1], 62) + art(info.me, me[0], me[1], 62) });
    if (info.pet) { var cp = p(0.4, 6.4), ps = Math.round(40 * (info.petSize || 1)); parts.push({ y: cp[1], s: shadow(cp[0], cp[1], ps) + art(info.pet, cp[0], cp[1], ps) }); }
    parts.sort(function (a, b) { return a.y - b.y; });
    svg += parts.map(function (x) { return x.s; }).join('');
    if (r.chest || r.boss) {
      var cc = p(2.9, 0.8), open = info.chest === 'open';
      if (open) svg += '<text x="' + cc[0] + '" y="' + (cc[1] - 44) + '" text-anchor="middle" font-size="20">✨</text>';
      svg += '<g class="dg-chest' + (open ? ' open' : '') + '" data-action="dg-chest" role="button" aria-label="Truhe"><rect x="' + (cc[0] - 26) + '" y="' + (cc[1] - 42) + '" width="52" height="46" fill="transparent"/></g>';
    }
    return svg + '</svg>';
  }

  // 2D-Karte von oben: Räume als Rechtecke, Gänge dazwischen, der Boss rechts unten
  var MAP = [
    { x: 20, y: 20, w: 120, h: 92 }, { x: 200, y: 20, w: 120, h: 92 }, { x: 200, y: 172, w: 120, h: 92 },
    { x: 380, y: 172, w: 120, h: 92 }, { x: 560, y: 150, w: 140, h: 136 }
  ];
  var HALLS = [[[140, 66], [200, 66]], [[298, 112], [298, 172]], [[320, 218], [380, 218]], [[500, 218], [560, 218]]];
  function hall(pts, lit) {
    var d = 'M' + pts.map(function (q) { return q[0] + ' ' + q[1]; }).join('L');
    if (!lit) return '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="20" stroke-opacity=".35"/><path d="' + d + '" fill="none" stroke="#6b5d4e" stroke-width="13" stroke-dasharray="4 7"/>';
    return '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="22"/><path d="' + d + '" fill="none" stroke="#c4b191" stroke-width="15"/>' +
      '<path d="' + d + '" fill="none" stroke="#9c8a6a" stroke-width="15" stroke-dasharray="1.5 9"/>';
  }
  function chestIcon(x, y, open) {
    return '<rect x="' + (x - 9) + '" y="' + (y - 5) + '" width="18" height="11" fill="#a8743f" stroke="' + INK + '" stroke-width="2"/>' +
      (open ? '<path d="M' + (x - 9) + ' ' + (y - 5) + 'l2 -7h18l-2 7" fill="#8a5a32" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>'
        : '<path d="M' + (x - 9) + ' ' + (y - 5) + 'q9 -8 18 0z" fill="#8a5a32" stroke="' + INK + '" stroke-width="2"/><rect x="' + (x - 2) + '" y="' + (y - 4) + '" width="4" height="5" fill="#ffd23f" stroke="' + INK + '" stroke-width="1.2"/>');
  }
  function place(id, x, y, size) { return window.qbMon(id, size, true).replace('<svg class="qbi"', '<svg x="' + x + '" y="' + y + '"'); }
  // rooms[i] = { st: 'done'|'now'|'fog'|'open', dead: {slot: true}, chest: 'closed'|'open'|'' }, sel = gewählter Raum, head = {vb, s}
  function mapSvg(fi, rooms, sel, head) {
    var out = '<svg class="dg-map" viewBox="0 0 720 316" role="group" aria-label="Karte der Etage"><defs><pattern id="dgflags" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#cfc6b6"/><path d="M0 0h10v10H0zM10 10h10v10H10z" fill="#c2b8a6"/><path d="M0 10h20M10 0v20" stroke="#a99d88" stroke-width="1"/></pattern>' +
      '<pattern id="dgfog" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#4a4038"/><path d="M0 14L14 0" stroke="#3b332c" stroke-width="3"/></pattern></defs>';
    HALLS.forEach(function (h, i) { out += hall(h, rooms[i + 1].st !== 'fog'); });
    rooms.forEach(function (rs, i) {
      var b = MAP[i], r = room(fi, i), fog = rs.st === 'fog', cx = b.x + b.w / 2, cy = b.y + b.h / 2, g = '';
      g += '<rect class="frame" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" rx="4" fill="' + (fog ? 'url(#dgfog)' : 'url(#dgflags)') + '" stroke="' + INK + '" stroke-width="3"/>';
      g += '<rect x="' + (b.x + 4) + '" y="' + (b.y + 4) + '" width="' + (b.w - 8) + '" height="' + (b.h - 8) + '" fill="none" stroke="' + (fog ? '#3b332c' : '#8c7f6c') + '" stroke-width="5"/>';
      if (fog) {
        g += '<text x="' + cx + '" y="' + (cy + 12) + '" text-anchor="middle" font-size="' + (r.boss ? 40 : 32) + '" font-weight="700" fill="#cbbba0">' + (r.boss ? '☠' : '?') + '</text>';
      } else if (r.boss) {
        var bd = rs.dead.b;
        g += '<g' + (bd ? ' opacity=".35"' : '') + '>' + place(FLOORS[fi].boss, cx - 36, cy - 44, 72) + crown(cx, cy - 34) + '</g>';
        g += chestIcon(b.x + 24, b.y + b.h - 18, rs.chest === 'open');
      } else {
        r.enemies.forEach(function (id, k) { g += '<g' + (rs.dead[k] ? ' opacity=".35"' : '') + '>' + place(id, b.x + 12 + k * 28, b.y + 12, 26) + '</g>'; });
        var gx = b.x + b.w - 46, gy = b.y + b.h - 46;
        g += '<g' + (rs.dead.g ? ' opacity=".35"' : '') + '>' + place(r.guard, gx, gy, 36) + crown(gx + 18, gy + 6) + '</g>';
        if (r.chest) g += chestIcon(b.x + 22, b.y + b.h - 18, rs.chest === 'open');
      }
      if (rs.st === 'now' && head) g += '<svg x="' + (b.x + 36) + '" y="' + (b.y + b.h - 42) + '" width="34" height="34" viewBox="' + head.vb + '">' + head.s + '</svg>';
      if (rs.st === 'done') g += '<circle cx="' + (b.x + b.w - 4) + '" cy="' + (b.y + 4) + '" r="12" fill="#4f9a5a" stroke="' + INK + '" stroke-width="2.4"/><path d="M' + (b.x + b.w - 9) + ' ' + (b.y + 4) + 'l4 4 7-8" fill="none" stroke="#fff" stroke-width="3"/>';
      if (rs.st === 'now') g += '<rect class="pulse" x="' + (b.x - 5) + '" y="' + (b.y - 5) + '" width="' + (b.w + 10) + '" height="' + (b.h + 10) + '" rx="7" fill="none" stroke="#e6aa35" stroke-width="4"/>';
      if (i === sel && !fog) g += '<rect x="' + (b.x - 2) + '" y="' + (b.y - 2) + '" width="' + (b.w + 4) + '" height="' + (b.h + 4) + '" rx="5" fill="none" stroke="#3b7dd8" stroke-width="3"/>';
      g += '<text x="' + cx + '" y="' + (b.y + b.h + 20) + '" text-anchor="middle" font-size="15" font-weight="700" fill="' + INK + '">' + (r.boss ? 'Etagenboss' : 'Raum ' + (i + 1)) + '</text>';
      out += fog ? '<g>' + g + '</g>' : '<g class="tile" data-action="dg-room" data-room="' + i + '" role="button" aria-label="' + (r.boss ? 'Etagenboss' : 'Raum ' + (i + 1)) + '">' + g + '</g>';
    });
    return out + '</svg>';
  }

  // Kleine Truhe als eigenes Bild (Liste unter dem Raum)
  function chestSvg(open, size) { return '<svg class="qbi" viewBox="-13 -15 26 26" width="' + size + '" height="' + size + '" aria-hidden="true">' + chestIcon(0, 2, open) + '</svg>'; }

  window.QB_DUNGEON = { FLOORS: FLOORS, ROOMS: ROOMS, CHEST_CHANCE: CHEST_CHANCE, room: room, mon: mon, roomSvg: roomSvg, mapSvg: mapSvg, chestSvg: chestSvg };
})();
