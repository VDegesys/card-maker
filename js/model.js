/* ============================================================
   model.js — card state, assets, undo/redo, local storage
   ============================================================ */
'use strict';
(function (CM) {

  const uid = () => Math.random().toString(36).slice(2, 10);
  CM.uid = uid;

  /* ---------------- image assets ----------------
     Element objects only hold an asset id, so undo snapshots stay tiny. */
  const assets = new Map();      // id -> dataURL (null while a canvas asset is still un-encoded)
  const decoded = new Map();     // id -> HTMLImageElement or HTMLCanvasElement (ready to draw)
  const born = new Map();        // id -> timestamp, so gc cannot race a pending insert
  const stale = new Set();       // canvas assets whose dataURL needs re-encoding

  /* encode a canvas-backed asset to a dataURL (lazily, so pixel edits stay cheap) */
  function flush(id) {
    if (!stale.has(id)) return;
    const cv = decoded.get(id);
    if (cv) assets.set(id, cv.toDataURL('image/png'));
    stale.delete(id);
  }

  const Assets = {
    add(dataURL) {
      const id = 'a' + uid();
      assets.set(id, dataURL);
      born.set(id, Date.now());
      Assets.decode(id);
      return id;
    },
    /* register a canvas as an asset; it is drawn directly and encoded only when saved */
    addCanvas(cv) {
      const id = 'a' + uid();
      assets.set(id, null);
      decoded.set(id, cv);
      stale.add(id);
      born.set(id, Date.now());
      return id;
    },
    /* copy an asset into a fresh, editable canvas asset (so undo keeps the original pixels) */
    cloneToCanvas(id) {
      const src = decoded.get(id);
      if (!src) return null;
      const cv = document.createElement('canvas');
      cv.width = src.naturalWidth || src.width;
      cv.height = src.naturalHeight || src.height;
      cv.getContext('2d').drawImage(src, 0, 0);
      return Assets.addCanvas(cv);
    },
    /* mark a canvas asset as edited so it is re-encoded on the next save */
    touch(id) { if (decoded.get(id) instanceof HTMLCanvasElement) stale.add(id); },
    put(id, dataURL) { assets.set(id, dataURL); stale.delete(id); born.set(id, Date.now()); Assets.decode(id); },
    url(id) { flush(id); return assets.get(id); },
    img(id) { return decoded.get(id); },
    all() { for (const id of [...stale]) flush(id); return Object.fromEntries(assets); },
    decode(id) {
      const url = assets.get(id);
      if (!url || decoded.has(id)) return Promise.resolve(decoded.get(id));
      return new Promise(res => {
        const im = new Image();
        im.onload = () => { decoded.set(id, im); res(im); };
        im.onerror = () => res(null);
        im.src = url;
      });
    },
    decodeAll() { return Promise.all([...assets.keys()].map(k => Assets.decode(k))); },
    /* drop assets no longer referenced by the card or by any undo / redo snapshot */
    gc(card) {
      const used = new Set();
      const mark = c => {
        for (const p of Object.values((c && c.panels) || {}))
          for (const el of p.els) if (el.img) used.add(el.img);
      };
      mark(card);
      CM.History.cards().forEach(mark);
      const now = Date.now();
      for (const k of [...assets.keys()]) {
        if (used.has(k)) continue;
        if (now - (born.get(k) || 0) < 20000) continue;   // just added, element not attached yet
        assets.delete(k); decoded.delete(k); born.delete(k); stale.delete(k);
      }
    }
  };
  CM.Assets = Assets;

  /* ---------------- card ---------------- */
  function newPanel(paperId) {
    return { paper: { id: paperId }, frame: { id: 'none', color: '#ff5fa2' }, els: [] };
  }

  CM.newCard = function () {
    return {
      id: 'c' + uid(),
      name: 'My card',
      created: Date.now(),
      updated: Date.now(),
      orient: 'portrait',            // 'portrait' (tall) or 'landscape' (wide)
      panels: { front: newPanel('white'), back: newPanel('white') }
    };
  };

  /* ---------------- panel size ----------------
     A portrait card panel is PANEL_W x PANEL_H; a landscape card simply swaps
     the two. Everything that draws or places things asks CM.dims() at call
     time, so the whole app follows the current card's orientation. */
  CM.isLandscape = () => !!(CM.state && CM.state.card && CM.state.card.orient === 'landscape');
  CM.dims = function () {
    return CM.isLandscape()
      ? { w: CM.PANEL_H, h: CM.PANEL_W }
      : { w: CM.PANEL_W, h: CM.PANEL_H };
  };

  /* ---------------- element factories ---------------- */
  const cx = () => CM.dims().w / 2, cy = () => CM.dims().h / 2;

  CM.mk = {
    stroke: (color, size, brush) => ({ id: uid(), t: 'stroke', pts: [], color, size, brush, seed: Math.floor(Math.random() * 9999) }),
    sticker: (ch) => ({ id: uid(), t: 'sticker', ch, x: cx(), y: cy(), size: 130, rot: 0 }),
    text: (o) => Object.assign({ id: uid(), t: 'text', text: 'Hello', x: cx(), y: cy(), size: 64, rot: 0, font: 'luckiest', color: '#ff3b6b', outline: 'white' }, o),
    image: (imgId, w, h) => ({ id: uid(), t: 'image', img: imgId, x: cx(), y: cy(), w, h, rot: 0, shape: 'rect' }),
    shape: (kind, color) => ({ id: uid(), t: 'shape', kind, x: cx(), y: cy(), w: 220, h: 200, rot: 0, color }),
    /* a paint-bucket fill: a cropped raster (asset) covering bx,by,bw,bh in card units */
    fill: (imgId, color, x, y, bx, by, bw, bh) => ({ id: uid(), t: 'fill', img: imgId, color, x, y, bx, by, bw, bh })
  };

  /* ---------------- state ---------------- */
  const state = CM.state = {
    card: CM.newCard(),
    panelKey: 'front',
    tool: 'move',
    selId: null,
    /* tool settings */
    color: '#ff3b6b',
    size: 9,
    brush: 'marker',
    eraseSize: 34,
    textDraft: { font: 'luckiest', color: '#ff3b6b', outline: 'white' },
    frameColor: '#ff5fa2'
  };

  CM.panel = () => state.card.panels[state.panelKey];

  /* ---------------- orientation ----------------
     Turn the card between tall and wide. Positions (and stroke points) are
     mapped proportionally onto the new panel so nothing falls off the edge,
     and turning back restores the original layout. Anything that would no
     longer fit is shrunk to fit. Caller is responsible for History.push(). */
  CM.setOrientation = function (orient) {
    orient = orient === 'landscape' ? 'landscape' : 'portrait';
    const card = state.card;
    const cur = card.orient === 'landscape' ? 'landscape' : 'portrait';
    if (orient === cur) return false;

    const from = CM.dims();
    card.orient = orient;
    const to = CM.dims();
    const kx = to.w / from.w, ky = to.h / from.h;

    for (const p of Object.values(card.panels)) {
      for (const el of p.els) {
        if (el.t === 'stroke') {
          el.pts = el.pts.map(pt => [pt[0] * kx, pt[1] * ky]);
          el._bb = null;
          continue;
        }
        if (el.t === 'fill') {
          /* a fill is a raster covering a box in card units; stretch the box like a stroke */
          el.x *= kx; el.y *= ky;
          el.bx *= kx; el.by *= ky; el.bw *= kx; el.bh *= ky;
          continue;
        }
        el.x *= kx; el.y *= ky;
        const [hw, hh] = CM.halfSize(el);
        const k = Math.min(1, to.w / (hw * 2), to.h / (hh * 2));
        if (k < 1) {
          if (el.t === 'text' || el.t === 'sticker') el.size *= k;
          else { el.w *= k; el.h *= k; }
        }
      }
    }
    return true;
  };
  CM.selected = function () {
    const p = CM.panel();
    return p.els.find(e => e.id === state.selId) || null;
  };

  /* ---------------- undo / redo ---------------- */
  const undoStack = [], redoStack = [];
  const MAX_UNDO = 60;
  const clone = c => JSON.parse(JSON.stringify(c));

  CM.History = {
    push() {
      undoStack.push(clone(state.card));
      if (undoStack.length > MAX_UNDO) undoStack.shift();
      redoStack.length = 0;
      CM.onHistory && CM.onHistory();
    },
    undo() {
      if (!undoStack.length) return false;
      redoStack.push(clone(state.card));
      state.card = undoStack.pop();
      state.selId = null;
      CM.onHistory && CM.onHistory();
      return true;
    },
    redo() {
      if (!redoStack.length) return false;
      undoStack.push(clone(state.card));
      state.card = redoStack.pop();
      state.selId = null;
      CM.onHistory && CM.onHistory();
      return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    /* every card snapshot still reachable through undo / redo */
    cards: () => undoStack.concat(redoStack),
    reset() { undoStack.length = 0; redoStack.length = 0; CM.onHistory && CM.onHistory(); }
  };

  /* ---------------- IndexedDB ---------------- */
  const DB_NAME = 'cardmaker', STORE = 'cards', META = 'meta';
  let dbp = null;

  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const rq = indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = () => {
        const d = rq.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
        if (!d.objectStoreNames.contains(META)) d.createObjectStore(META);
      };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    }).catch(() => null);
    return dbp;
  }

  function tx(store, mode, fn) {
    return db().then(d => {
      if (!d) return null;
      return new Promise((res, rej) => {
        const t = d.transaction(store, mode);
        const rq = fn(t.objectStore(store));
        t.oncomplete = () => res(rq ? rq.result : null);
        t.onerror = () => rej(t.error);
      }).catch(() => null);
    });
  }

  CM.Store = {
    /* one record per saved card, including its image assets + a thumbnail */
    save(card, thumbDataURL) {
      const rec = {
        id: card.id,
        name: card.name,
        updated: Date.now(),
        card: clone(card),
        assets: Assets.all(),
        thumb: thumbDataURL || null
      };
      return tx(STORE, 'readwrite', s => s.put(rec)).then(() => rec);
    },
    list() {
      return tx(STORE, 'readonly', s => s.getAll()).then(rows =>
        (rows || []).sort((a, b) => b.updated - a.updated));
    },
    get(id) { return tx(STORE, 'readonly', s => s.get(id)); },
    remove(id) { return tx(STORE, 'readwrite', s => s.delete(id)); },

    setCurrent(id) { return tx(META, 'readwrite', s => s.put(id, 'currentId')); },
    getCurrent() { return tx(META, 'readonly', s => s.get('currentId')); },

    /* load a record into live state */
    async adopt(rec) {
      assets.clear(); decoded.clear(); born.clear(); stale.clear();
      for (const [k, v] of Object.entries(rec.assets || {})) { assets.set(k, v); born.set(k, Date.now()); }
      await Assets.decodeAll();
      state.card = rec.card;
      state.selId = null;
      CM.History.reset();
      return state.card;
    }
  };

})(window.CM);
