// =====================================================================
//  Questbuch – Fotos zu erledigten Quests: Speicher auf dem Gerät und Verkleinern
//  Die Bilder liegen in IndexedDB (nicht im Zustand, der wäre sonst zu groß).
//  Hochladen und Herunterladen steuert app.js (Abschnitt „Fotos“).
// =====================================================================
(function () {
  'use strict';
  const MAX = 1280, QUALITY = 0.8;
  let dbp = null;
  function db() {
    if (!dbp) {
      dbp = new Promise((resolve, reject) => {
        const q = indexedDB.open('questbuch-fotos', 1);
        q.onupgradeneeded = () => q.result.createObjectStore('fotos');
        q.onsuccess = () => resolve(q.result);
        q.onerror = () => reject(q.error);
      });
      dbp.catch(() => { dbp = null; });
    }
    return dbp;
  }
  async function run(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction('fotos', mode), q = fn(t.objectStore('fotos'));
      t.oncomplete = () => resolve(q.result);
      t.onerror = t.onabort = () => reject(t.error);
    });
  }
  // Als ArrayBuffer gespeichert, weil ältere iPhones mit Blobs in IndexedDB Mühe haben
  const save = async (id, blob) => { const buf = await blob.arrayBuffer(); await run('readwrite', s => s.put(buf, id)); };
  const load = async (id) => { const buf = await run('readonly', s => s.get(id)); return buf ? new Blob([buf], { type: 'image/jpeg' }) : null; };
  const drop = (id) => run('readwrite', s => s.delete(id));

  // Verkleinert auf höchstens 1280 px. Durch das neue Zeichnen fallen auch Ort und Kameradaten weg.
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild nicht lesbar')); };
      im.onload = () => {
        const k = Math.min(1, MAX / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? resolve(b) : reject(new Error('Bild nicht lesbar')), 'image/jpeg', QUALITY);
      };
      im.src = url;
    });
  }
  window.QB_PHOTO = { save, load, drop, shrink };
})();
