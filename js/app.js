/* ============================================================
   app.js — UI wiring: tool panels, modals, printing, storage
   ============================================================ */
'use strict';
(function (CM) {

  const S = CM.state;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };

  /* ============================================================
     small helpers
     ============================================================ */
  let toastTimer = null;
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms || 2200);
  }
  function busy(on, text) {
    $('#busyText').textContent = text || 'Working…';
    $('#busy').hidden = !on;
  }
  function hint(msg) {
    const h = $('#stageHint');
    h.textContent = msg;
    h.classList.add('show');
    clearTimeout(h._t);
    h._t = setTimeout(() => h.classList.remove('show'), 2600);
  }

  /* ---------- modals ---------- */
  let openModal = null;
  function showModal(id) {
    $$('#modalRoot .modal').forEach(m => { m.hidden = true; });
    $('#modalRoot').hidden = false;
    $(id).hidden = false;
    openModal = id;
  }
  function closeModal() {
    $('#modalRoot').hidden = true;
    $$('#modalRoot .modal').forEach(m => { m.hidden = true; });
    openModal = null;
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && openModal) closeModal();
  });

  function confirmBox(title, body, onYes) {
    $('#confirmTitle').textContent = title;
    $('#confirmBody').textContent = body;
    const btn = $('#confirmYes');
    const clone = btn.cloneNode(true);
    btn.replaceWith(clone);
    clone.addEventListener('click', () => { closeModal(); onYes(); });
    showModal('#modalConfirm');
  }

  /* ---------- swatch / chip builders ---------- */
  function swatches(current, onPick, extraRainbow) {
    const row = el('div', 'swatch-row');
    CM.COLORS.forEach(c => {
      const b = el('button', 'sw' + (c === current ? ' is-on' : ''));
      b.style.background = c;
      b.title = c;
      b.addEventListener('click', () => {
        row.querySelectorAll('.sw').forEach(s => s.classList.remove('is-on'));
        b.classList.add('is-on');
        onPick(c);
      });
      row.appendChild(b);
    });
    if (extraRainbow) {
      const b = el('button', 'sw sw-rainbow');
      b.title = 'Rainbow';
      b.addEventListener('click', () => {
        row.querySelectorAll('.sw').forEach(s => s.classList.remove('is-on'));
        b.classList.add('is-on');
        onPick('rainbow');
      });
      row.appendChild(b);
    }
    return row;
  }

  function chips(items, currentId, onPick, wrap) {
    const row = el('div', 'chip-row' + (wrap ? ' wrap' : ''));
    items.forEach(it => {
      const b = el('button', 'chip' + (it.id === currentId ? ' is-on' : ''), it.label);
      b.addEventListener('click', () => {
        row.querySelectorAll('.chip').forEach(c => c.classList.remove('is-on'));
        b.classList.add('is-on');
        onPick(it.id, it);
      });
      row.appendChild(b);
    });
    return row;
  }

  function group(label, node) {
    const g = el('div', 'opt-group');
    if (label) g.appendChild(el('div', 'opt-label', label));
    g.appendChild(node);
    return g;
  }

  /* ============================================================
     thumbnails for paper / frame pickers
     ============================================================ */
  const TH_K = Math.min(window.devicePixelRatio || 1, 3);
  function thumbCanvas() {
    /* 52 x 80 for a tall card, 80 x 52 for a wide one */
    const land = CM.isLandscape();
    const tw = land ? 80 : 52, th = land ? 52 : 80;
    const cv = document.createElement('canvas');
    cv.width = Math.round(tw * TH_K); cv.height = Math.round(th * TH_K);
    cv.style.width = tw + 'px'; cv.style.height = th + 'px';
    return cv;
  }
  function paperThumb(def) {
    const cv = thumbCanvas();
    const c = cv.getContext('2d');
    const d = CM.dims();
    c.save(); c.scale(cv.width / d.w, cv.height / d.h);
    CM.Render.paper(c, { id: def.id });
    c.restore();
    return cv;
  }
  function frameThumb(def, color) {
    const cv = thumbCanvas();
    const c = cv.getContext('2d');
    const d = CM.dims();
    c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
    c.save(); c.scale(cv.width / d.w, cv.height / d.h);
    CM.Render.frame(c, { id: def.id, color: color });
    c.restore();
    return cv;
  }

  function pickerGrid(defs, currentId, thumbFn, onPick, cols) {
    const g = el('div', 'grid-pick' + (cols === 2 ? ' two' : ''));
    defs.forEach(d => {
      const b = el('button', 'pick' + (d.id === currentId ? ' is-on' : ''));
      b.appendChild(thumbFn(d));
      b.appendChild(el('b', null, d.label));
      b.addEventListener('click', () => {
        g.querySelectorAll('.pick').forEach(p => p.classList.remove('is-on'));
        b.classList.add('is-on');
        onPick(d);
      });
      g.appendChild(b);
    });
    return g;
  }

  /* ============================================================
     OPTIONS PANEL
     ============================================================ */
  function renderOptions() {
    const box = $('#options');
    box.innerHTML = '';
    const tool = S.tool;

    if (tool === 'move') return optMove(box);
    if (tool === 'draw') return optDraw(box);
    if (tool === 'erase') return optErase(box);
    if (tool === 'fill') return optFill(box);
    if (tool === 'stickers') return optStickers(box);
    if (tool === 'text') return optText(box);
    if (tool === 'photo') return optPhoto(box);
    if (tool === 'magic') return optMagic(box);
    if (tool === 'background') return optPaper(box);
    if (tool === 'border') return optFrame(box);
  }

  function optMove(box) {
    box.appendChild(el('h3', 'opt-title', '🖐️ Move things'));
    const sel = CM.selected();
    if (!sel) {
      box.appendChild(el('p', 'modal-sub', 'Tap a sticker, photo or word on your card to move it, make it bigger, or spin it around.'));
      const clear = el('button', 'btn btn-block', '🧹 Clear this whole side');
      clear.addEventListener('click', () => confirmBox('Clear this side?',
        'Everything on the ' + (S.panelKey === 'front' ? 'front' : 'back') + ' will be removed. You can still tap Undo.',
        () => { CM.Editor.clearPanel(); toast('All cleared!'); }));
      box.appendChild(group(null, clear));
      return;
    }

    const nameMap = { sticker: 'Sticker', text: 'Words', image: 'Picture', shape: 'Shape' };
    box.appendChild(el('p', 'modal-sub', 'Selected: <b>' + (nameMap[sel.t] || 'Thing') + '</b>'));

    if (sel.t === 'text') {
      const edit = el('button', 'btn btn-go btn-block', '✏️ Change the words');
      edit.addEventListener('click', () => openTextModal(sel));
      box.appendChild(group(null, edit));
      box.appendChild(group('Colour', swatches(sel.color, c => { CM.History.push(); sel.color = c; CM.Editor.invalidate(); save(); })));
      box.appendChild(group('Outline', chips(
        [{ id: 'white', label: 'White' }, { id: 'black', label: 'Dark' }, { id: 'none', label: 'None' }],
        sel.outline, v => { CM.History.push(); sel.outline = v; CM.Editor.invalidate(); save(); })));
    }

    if (sel.t === 'shape') {
      box.appendChild(group('Colour', swatches(sel.color, c => { CM.History.push(); sel.color = c; CM.Editor.invalidate(); save(); })));
    }

    if (sel.t === 'image') {
      box.appendChild(group('Shape', chips(
        [{ id: 'rect', label: '▭ Box' }, { id: 'round', label: '▢ Round' }, { id: 'circle', label: '⬤ Circle' },
         { id: 'heart', label: '♥ Heart' }, { id: 'star', label: '★ Star' }],
        sel.shape, v => { CM.History.push(); sel.shape = v; CM.Editor.invalidate(); save(); }, true)));
      box.appendChild(group('Edge', swatches(sel.ring || null, c => { CM.History.push(); sel.ring = c; CM.Editor.invalidate(); save(); })));
      const noRing = el('button', 'btn btn-sm btn-block', 'No edge');
      noRing.addEventListener('click', () => { CM.History.push(); sel.ring = null; CM.Editor.invalidate(); save(); });
      box.appendChild(group(null, noRing));
    }

    const rowA = el('div', 'btn-row');
    const front = el('button', 'btn btn-sm', '⬆️ Front');
    const back = el('button', 'btn btn-sm', '⬇️ Back');
    front.addEventListener('click', () => CM.Editor.bringToFront());
    back.addEventListener('click', () => CM.Editor.sendToBack());
    rowA.append(front, back);
    box.appendChild(group('Layer', rowA));

    const rowB = el('div', 'btn-row');
    const dup = el('button', 'btn btn-sm', '➕ Copy');
    const del = el('button', 'btn btn-sm btn-danger', '🗑️ Delete');
    dup.addEventListener('click', () => { CM.History.push(); CM.Editor.duplicateSel(); });
    del.addEventListener('click', () => { CM.History.push(); CM.Editor.removeSel(); });
    rowB.append(dup, del);
    box.appendChild(group(null, rowB));
  }

  function sizeRow(sizes, current, onPick) {
    const row = el('div', 'size-row');
    sizes.forEach(s => {
      const b = el('button', 'size-btn' + (s === current ? ' is-on' : ''));
      const d = el('div', 'dot');
      const px = Math.max(5, Math.min(30, s * 0.55));
      d.style.width = px + 'px'; d.style.height = px + 'px';
      b.appendChild(d);
      b.addEventListener('click', () => {
        row.querySelectorAll('.size-btn').forEach(x => x.classList.remove('is-on'));
        b.classList.add('is-on');
        onPick(s);
      });
      row.appendChild(b);
    });
    return row;
  }

  function optDraw(box) {
    box.appendChild(el('h3', 'opt-title', '🖍️ Draw'));
    box.appendChild(group('Brush', chips(
      CM.BRUSHES.map(b => ({ id: b.id, label: b.emoji + ' ' + b.label })),
      S.brush, v => { S.brush = v; }, true)));
    box.appendChild(group('How thick', sizeRow(CM.SIZES, S.size, v => { S.size = v; })));
    box.appendChild(group('Colour', swatches(S.color, c => { S.color = c; })));
    const clear = el('button', 'btn btn-block btn-sm', '🧽 Rub out all my drawing');
    clear.addEventListener('click', () => confirmBox('Rub out the drawing?',
      'Your stickers, words and photos will stay. You can still tap Undo.',
      () => { CM.Editor.clearDrawing(); toast('Drawing cleared'); }));
    box.appendChild(group(null, clear));
  }

  function optErase(box) {
    box.appendChild(el('h3', 'opt-title', '🧽 Rubber'));
    box.appendChild(el('p', 'modal-sub', 'Drag over your drawing to rub it out. Stickers and photos are safe — tap them with 🖐️ Move to delete those.'));
    box.appendChild(group('How big', sizeRow([16, 34, 60, 100], S.eraseSize, v => { S.eraseSize = v; })));
    const clear = el('button', 'btn btn-block btn-sm', '🧽 Rub out all my drawing');
    clear.addEventListener('click', () => confirmBox('Rub out the drawing?',
      'Your stickers, words and photos will stay.',
      () => { CM.Editor.clearDrawing(); toast('Drawing cleared'); }));
    box.appendChild(group(null, clear));
  }

  function optFill(box) {
    box.appendChild(el('h3', 'opt-title', '🪣 Paint fill'));
    box.appendChild(el('p', 'modal-sub', 'Tap any spot on the card and it fills with colour up to the lines around it. Draw a closed shape first, then tap inside it!'));
    box.appendChild(group('Colour', swatches(S.color, c => { S.color = c; })));
    box.appendChild(el('p', 'modal-sub', 'If the colour spills out, tap Undo, close the gap in your line and try again. 🧽 Erase rubs fills out too.'));
    const clear = el('button', 'btn btn-block btn-sm', '🧽 Rub out all my drawing');
    clear.addEventListener('click', () => confirmBox('Rub out the drawing?',
      'Your stickers, words and photos will stay. You can still tap Undo.',
      () => { CM.Editor.clearDrawing(); toast('Drawing cleared'); }));
    box.appendChild(group(null, clear));
  }

  function optStickers(box) {
    box.appendChild(el('h3', 'opt-title', '⭐ Stickers'));
    const tabs = el('div', 'sticker-tabs');
    const gridBox = el('div');
    let active = optStickers.cat || CM.STICKERS[0].id;

    function paint() {
      gridBox.innerHTML = '';
      const cat = CM.STICKERS.find(c => c.id === active);
      const g = el('div', 'sticker-grid');
      cat.items.forEach(ch => {
        const b = el('button', 'sticker-btn', ch);
        b.addEventListener('click', () => addSticker(ch));
        g.appendChild(b);
      });
      gridBox.appendChild(g);
    }
    CM.STICKERS.forEach(cat => {
      const b = el('button', 'chip' + (cat.id === active ? ' is-on' : ''), cat.label);
      b.addEventListener('click', () => {
        active = optStickers.cat = cat.id;
        tabs.querySelectorAll('.chip').forEach(c => c.classList.remove('is-on'));
        b.classList.add('is-on');
        paint();
      });
      tabs.appendChild(b);
    });
    box.appendChild(tabs);
    paint();
    box.appendChild(gridBox);

    box.appendChild(el('div', 'opt-label', 'Shapes'));
    const sg = el('div', 'grid-pick');
    CM.SHAPES.forEach(sh => {
      const b = el('button', 'pick');
      const cv = document.createElement('canvas');
      const k = Math.min(window.devicePixelRatio || 1, 3);
      cv.width = 46 * k; cv.height = 46 * k;
      cv.style.width = '46px'; cv.style.height = '46px';
      const c = cv.getContext('2d');
      c.save(); c.translate(23 * k, 23 * k); c.scale(0.16 * k, 0.16 * k);
      CM.Render.element(c, { t: 'shape', kind: sh.id, x: 0, y: 0, w: 240, h: 220, rot: 0, color: S.color });
      c.restore();
      b.appendChild(cv);
      b.appendChild(el('b', null, sh.label));
      b.addEventListener('click', () => {
        const e2 = CM.Editor.place(CM.mk.shape(sh.id, S.color));
        CM.Editor.add(e2);
        setTool('move');
        hint('Drag it around, resize with ⤢, stretch with ↔ ↕');
      });
      sg.appendChild(b);
    });
    box.appendChild(sg);
    box.appendChild(group('Shape colour', swatches(S.color, c => { S.color = c; renderOptions(); })));
  }

  function addSticker(ch) {
    const e2 = CM.mk.sticker(ch);
    const d = CM.dims();
    e2.x = 120 + Math.random() * (d.w - 240);
    e2.y = 160 + Math.random() * (d.h - 320);
    e2.rot = (Math.random() - 0.5) * 18;
    CM.Editor.add(e2);
    setTool('move');
    hint('Drag it, spin it with ↻, resize with ⤢, stretch with ↔ ↕');
  }

  function optText(box) {
    box.appendChild(el('h3', 'opt-title', '🔤 Words'));
    const add = el('button', 'btn btn-go btn-block', '✏️ Add some words');
    add.addEventListener('click', () => openTextModal(null));
    box.appendChild(group(null, add));

    box.appendChild(el('div', 'opt-label', 'Quick words'));
    const quick = ['Happy\nBirthday!', 'Happy Birthday!', 'HAPPY\nBIRTHDAY', 'Get Well Soon', 'Thank You!', 'Merry Christmas', 'Congratulations!', 'I love you'];
    const qg = el('div', 'grid-pick two');
    quick.forEach(q => {
      const b = el('button', 'pick', '<b>' + q.replace(/\n/g, ' ') + '</b>');
      b.addEventListener('click', () => {
        const t = CM.mk.text({ text: q, font: S.textDraft.font, color: S.textDraft.color, outline: S.textDraft.outline, size: 78, y: 190 });
        CM.Editor.add(CM.Editor.place(t));
        setTool('move');
        hint('Drag your words where you like');
      });
      qg.appendChild(b);
    });
    box.appendChild(qg);

    const ideas = el('button', 'btn btn-block', '💡 Message ideas');
    ideas.addEventListener('click', openIdeasModal);
    box.appendChild(group(null, ideas));
  }

  function optPhoto(box) {
    box.appendChild(el('h3', 'opt-title', '📷 Photos'));
    box.appendChild(el('p', 'modal-sub', 'Add a photo from this device. Then use 🖐️ Move to make it a circle, a heart or a star!'));
    const pick = el('button', 'btn btn-go btn-block', '🖼️ Choose a photo');
    pick.addEventListener('click', () => $('#filePicker').click());
    box.appendChild(group(null, pick));
  }

  function optMagic(box) {
    box.appendChild(el('h3', 'opt-title', '✨ Magic Pictures'));
    box.appendChild(el('p', 'modal-sub', 'Describe any picture you want and the computer will draw it for your card.'));
    const go = el('button', 'btn btn-go btn-block', '✨ Make a magic picture');
    go.addEventListener('click', openMagicModal);
    box.appendChild(group(null, go));

    const ideas = el('button', 'btn btn-block', '💡 Message ideas');
    ideas.addEventListener('click', openIdeasModal);
    box.appendChild(group(null, ideas));

    if (!CM.AI.Key.has()) {
      const note = el('p', 'modal-sub', '🔒 Magic Pictures are not switched on for this device. Ask a grown-up to tap the ⚙️ button.');
      box.appendChild(note);
    }
  }

  function optPaper(box) {
    box.appendChild(el('h3', 'opt-title', '🎨 Paper'));
    const p = CM.panel();
    box.appendChild(group('Card shape', chips(
      [{ id: 'portrait', label: '↕️ Tall' }, { id: 'landscape', label: '↔️ Wide' }],
      CM.isLandscape() ? 'landscape' : 'portrait',
      v => setOrientation(v))));
    box.appendChild(pickerGrid(CM.PAPERS, p.paper.id, paperThumb, d => {
      CM.History.push();
      p.paper = { id: d.id };
      CM.Editor.invalidate(); save();
    }));
    box.appendChild(group('Or pick any colour', swatches(null, c => {
      CM.History.push();
      p.paper = { id: 'white', c1: c };
      CM.Editor.invalidate(); save();
    })));
    const both = el('button', 'btn btn-block btn-sm', '↔️ Use this paper on both sides');
    both.addEventListener('click', () => {
      CM.History.push();
      const copy = JSON.parse(JSON.stringify(p.paper));
      S.card.panels.front.paper = copy;
      S.card.panels.back.paper = JSON.parse(JSON.stringify(copy));
      CM.Editor.invalidate(); save(); toast('Same paper on both sides');
    });
    box.appendChild(group(null, both));
  }

  function optFrame(box) {
    box.appendChild(el('h3', 'opt-title', '🖼️ Frame'));
    const p = CM.panel();
    const colour = p.frame.color || S.frameColor;
    box.appendChild(pickerGrid(CM.FRAMES, p.frame.id, d => frameThumb(d, colour), d => {
      CM.History.push();
      p.frame = { id: d.id, color: colour };
      CM.Editor.invalidate(); save();
    }));
    box.appendChild(group('Frame colour', swatches(colour, c => {
      CM.History.push();
      S.frameColor = c;
      p.frame.color = c;
      CM.Editor.invalidate(); save();
      renderOptions();
    })));
  }

  /* ============================================================
     TEXT MODAL
     ============================================================ */
  let editingText = null;

  function openTextModal(existing) {
    editingText = existing;
    const draft = existing
      ? { text: existing.text, font: existing.font, color: existing.color, outline: existing.outline }
      : { text: '', font: S.textDraft.font, color: S.textDraft.color, outline: S.textDraft.outline };

    const input = $('#textInput');
    input.value = draft.text;

    const fontRow = $('#fontRow'); fontRow.innerHTML = '';
    CM.FONTS.forEach(f => {
      const b = el('button', 'chip' + (f.id === draft.font ? ' is-on' : ''), f.label);
      b.style.fontFamily = f.css;
      b.addEventListener('click', () => {
        fontRow.querySelectorAll('.chip').forEach(c => c.classList.remove('is-on'));
        b.classList.add('is-on');
        draft.font = f.id; paint();
      });
      fontRow.appendChild(b);
    });

    const colRow = $('#textColorRow'); colRow.innerHTML = '';
    colRow.appendChild(swatches(draft.color, c => { draft.color = c; paint(); }));

    const outRow = $('#textOutlineRow'); outRow.innerHTML = '';
    [['white', 'White'], ['black', 'Dark'], ['none', 'None']].forEach(([id, label]) => {
      const b = el('button', 'chip' + (id === draft.outline ? ' is-on' : ''), label);
      b.addEventListener('click', () => {
        outRow.querySelectorAll('.chip').forEach(c => c.classList.remove('is-on'));
        b.classList.add('is-on');
        draft.outline = id; paint();
      });
      outRow.appendChild(b);
    });

    function paint() {
      const pv = $('#textPreview');
      const f = CM.FONTS.find(x => x.id === draft.font);
      pv.textContent = input.value || 'Happy Birthday!';
      pv.style.fontFamily = f.css;
      pv.style.fontWeight = f.weight;
      pv.style.color = draft.color;
      pv.style.whiteSpace = 'pre-wrap';
      pv.style.webkitTextStroke = draft.outline === 'none' ? '' :
        ('3px ' + (draft.outline === 'black' ? '#2c2340' : '#ffffff'));
      pv.style.paintOrder = 'stroke fill';
    }
    input.oninput = paint;
    paint();

    $('#textOk').onclick = () => {
      const txt = (input.value || '').trim();
      if (!txt) { toast('Type some words first!'); return; }
      S.textDraft = { font: draft.font, color: draft.color, outline: draft.outline };
      if (editingText) {
        CM.History.push();
        Object.assign(editingText, { text: txt, font: draft.font, color: draft.color, outline: draft.outline });
        CM.Editor.invalidate();
        save();
      } else {
        const t = CM.mk.text({ text: txt, font: draft.font, color: draft.color, outline: draft.outline, size: 80, y: 200 });
        CM.Editor.add(CM.Editor.place(t));
        setTool('move');
        hint('Drag your words where you like');
      }
      closeModal();
    };

    showModal('#modalText');
    setTimeout(() => input.focus(), 60);
  }

  /* ============================================================
     MAGIC MODAL
     ============================================================ */
  let magicKind = 'sticker';

  function openMagicModal() {
    const ideas = $('#magicIdeas');
    ideas.innerHTML = '';
    const shuffled = CM.MAGIC_IDEAS.slice().sort(() => Math.random() - 0.5).slice(0, 6);
    shuffled.forEach(t => {
      const b = el('button', 'chip', t);
      b.addEventListener('click', () => { $('#magicInput').value = t; });
      ideas.appendChild(b);
    });
    $('#magicResults').hidden = true;
    $('#magicResults').innerHTML = '';
    const st = $('#magicStatus');
    if (!CM.AI.Key.has()) {
      st.hidden = false; st.className = 'magic-status err';
      st.textContent = '🔒 Magic Pictures are not switched on for this device yet. A grown-up can turn them on with the ⚙️ button at the top.';
    } else { st.hidden = true; }
    showModal('#modalMagic');
  }

  $('#magicKind').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('#magicKind .chip').forEach(c => c.classList.remove('is-on'));
    b.classList.add('is-on');
    magicKind = b.dataset.kind;
  });

  async function doMagic() {
    const prompt = ($('#magicInput').value || '').trim();
    if (!prompt) { toast('Tell me what to draw first!'); return; }
    const st = $('#magicStatus');
    const btn = $('#magicGo');
    st.hidden = false; st.className = 'magic-status';
    st.textContent = '🎨 Drawing your picture… this can take up to a minute.';
    btn.disabled = true;

    try {
      const out = await CM.AI.generateImage(prompt, magicKind);
      let url = out.dataURL;
      if (magicKind === 'sticker') {
        st.textContent = '✂️ Cutting it out…';
        url = await CM.AI.cutout(url, 30);
      }
      st.className = 'magic-status ok';
      st.textContent = '✨ Ta-da! Tap the picture to put it on your card.';
      showMagicResult(url, prompt);
    } catch (e) {
      st.className = 'magic-status err';
      st.innerHTML = '';
      st.append(document.createTextNode(CM.AI.friendly(e)));
      const tech = el('span', 'tech', (e.code || 'ERROR') + ': ' + (e.message || '').slice(0, 240));
      st.appendChild(tech);
    } finally {
      btn.disabled = false;
    }
  }

  function showMagicResult(url, prompt) {
    const box = $('#magicResults');
    box.hidden = false;
    const card = el('button', 'magic-card');
    const img = new Image();
    img.src = url; img.alt = prompt;
    card.appendChild(img);
    card.appendChild(el('b', null, 'Tap to add ✨'));
    card.addEventListener('click', () => {
      addImageFromDataURL(url, magicKind === 'scene');
      closeModal();
    });
    box.prepend(card);
  }

  $('#magicGo').addEventListener('click', doMagic);

  /* ============================================================
     IDEAS MODAL
     ============================================================ */
  let ideaTone = 'funny';
  $('#ideaTone').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('#ideaTone .chip').forEach(c => c.classList.remove('is-on'));
    b.classList.add('is-on');
    ideaTone = b.dataset.tone;
  });

  function openIdeasModal() {
    $('#ideaList').innerHTML = '';
    showModal('#modalIdeas');
  }

  $('#ideaGo').addEventListener('click', async () => {
    const list = $('#ideaList');
    const who = ($('#ideaWho').value || '').trim() || 'someone special';
    list.innerHTML = '<div class="modal-sub">Thinking of ideas…</div>';
    try {
      const ideas = await CM.AI.messageIdeas(who, ideaTone);
      list.innerHTML = '';
      ideas.forEach(t => {
        const b = el('button', 'idea', t);
        b.addEventListener('click', () => {
          const txt = CM.mk.text({
            text: wrapWords(t, 18), size: 46, y: CM.dims().h * 0.5,
            font: S.textDraft.font, color: S.textDraft.color, outline: S.textDraft.outline
          });
          CM.Editor.add(CM.Editor.place(txt));
          setTool('move');
          closeModal();
          hint('Drag your message where you like');
        });
        list.appendChild(b);
      });
    } catch (e) {
      list.innerHTML = '';
      const p = el('div', 'magic-status err', CM.AI.friendly(e));
      list.appendChild(p);
    }
  });

  function wrapWords(s, max) {
    const words = s.split(/\s+/);
    const lines = []; let cur = '';
    words.forEach(w => {
      if ((cur + ' ' + w).trim().length > max) { if (cur) lines.push(cur); cur = w; }
      else cur = (cur ? cur + ' ' : '') + w;
    });
    if (cur) lines.push(cur);
    return lines.join('\n');
  }

  /* ============================================================
     PHOTOS
     ============================================================ */
  $('#filePicker').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast('That is not a picture file'); return; }
    busy(true, 'Loading your photo…');
    const rd = new FileReader();
    rd.onload = () => {
      downscale(rd.result, 1500).then(url => {
        busy(false);
        addImageFromDataURL(url, false);
        setTool('move');
        hint('Drag it, resize with ⤢ or stretch with ↔ ↕ — try the Shape buttons!');
      });
    };
    rd.onerror = () => { busy(false); toast('Could not open that photo'); };
    rd.readAsDataURL(f);
  });

  function downscale(dataURL, maxSide) {
    return new Promise(res => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
        if (k >= 1 && dataURL.length < 2_000_000) return res(dataURL);
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(im.naturalWidth * k));
        cv.height = Math.max(1, Math.round(im.naturalHeight * k));
        const c = cv.getContext('2d');
        c.imageSmoothingQuality = 'high';
        c.drawImage(im, 0, 0, cv.width, cv.height);
        res(cv.toDataURL('image/jpeg', 0.88));
      };
      im.onerror = () => res(dataURL);
      im.src = dataURL;
    });
  }

  function addImageFromDataURL(url, fullBleed) {
    const im = new Image();
    im.onload = () => {
      const id = CM.Assets.add(url);
      CM.Assets.decode(id).then(() => {
        const ar = im.naturalWidth / im.naturalHeight;
        const d = CM.dims();
        let w, h;
        if (fullBleed) {
          const k = Math.max(d.w / im.naturalWidth, d.h / im.naturalHeight);
          w = im.naturalWidth * k; h = im.naturalHeight * k;
        } else {
          w = d.w * 0.6; h = w / ar;
          if (h > d.h * 0.55) { h = d.h * 0.55; w = h * ar; }
        }
        const e2 = CM.mk.image(id, w, h);
        if (fullBleed) { e2.x = d.w / 2; e2.y = d.h / 2; }
        CM.Editor.add(e2);
        if (fullBleed) CM.Editor.sendToBack();
        setTool('move');
        save();
      });
    };
    im.src = url;
  }

  /* ============================================================
     PRINTING
     ============================================================ */
  let sheetBlobURL = null;
  let sheetCanvas = null;
  let printPaper = 'letter';
  let printMode = 'card';       // 'card' (both sides, fold in half) | 'front' | 'back' (one side, full page)

  /* Which way round the paper goes. The folded card puts two panels side by
     side, so a tall card prints on a landscape sheet (fold left/right) and a
     wide card on a portrait sheet (fold top/bottom). A single side filling the
     page uses the sheet that matches the panel's own shape. */
  function sheetSize(paperId, mode) {
    const ps = CM.PAPER_SIZES[paperId] || CM.PAPER_SIZES.letter;
    const single = mode === 'front' || mode === 'back';
    const upright = single ? !CM.isLandscape() : CM.isLandscape();
    if (!upright) return ps;
    return { label: ps.label, w: ps.h, h: ps.w, css: ps.cssPortrait, ptW: ps.ptH, ptH: ps.ptW };
  }

  function buildSheet(paperId, showFold, safeEdge, mode) {
    const DPI = 300;
    const ps = sheetSize(paperId, mode);
    const single = mode === 'front' || mode === 'back';
    const sw = Math.round(ps.w * DPI), sh = Math.round(ps.h * DPI);
    const cv = document.createElement('canvas');
    cv.width = sw; cv.height = sh;
    const c = cv.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, sw, sh);

    const d = CM.dims();
    const m = safeEdge ? Math.round(0.2 * DPI) : 0;
    const draw = (panel, x, y, scale) => {
      c.save();
      c.translate(x, y);
      CM.Render.panel(c, panel, scale);
      c.restore();
    };

    if (single) {
      const scale = Math.min((sw - 2 * m) / d.w, (sh - 2 * m) / d.h);
      const pw = d.w * scale, ph = d.h * scale;
      draw(S.card.panels[mode], (sw - pw) / 2, (sh - ph) / 2, scale);
      return cv;
    }

    if (!CM.isLandscape()) {
      /* left half = back of the card, right half = front cover.
         Both sit flush against the centre fold. */
      const half = sw / 2;
      const scale = Math.min((half - m) / d.w, (sh - 2 * m) / d.h);
      const pw = d.w * scale, ph = d.h * scale;
      const top = (sh - ph) / 2;
      draw(S.card.panels.back, half - pw, top, scale);
      draw(S.card.panels.front, half, top, scale);
      if (showFold) foldLine(c, half, 0, half, sh, DPI);
    } else {
      /* bottom half = front cover, top half = back of the card printed
         upside down, so it reads the right way up once folded over. */
      const half = sh / 2;
      const scale = Math.min((sw - 2 * m) / d.w, (half - m) / d.h);
      const pw = d.w * scale, ph = d.h * scale;
      const left = (sw - pw) / 2;
      draw(S.card.panels.front, left, half, scale);
      c.save();
      c.translate(left + pw, half);
      c.rotate(Math.PI);
      CM.Render.panel(c, S.card.panels.back, scale);
      c.restore();
      if (showFold) foldLine(c, 0, half, sw, half, DPI);
    }
    return cv;
  }

  function foldLine(c, x0, y0, x1, y1, DPI) {
    c.save();
    c.strokeStyle = 'rgba(120,120,140,.55)';
    c.lineWidth = Math.max(1, DPI / 150);
    c.setLineDash([DPI / 22, DPI / 22]);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.restore();
  }

  function refreshPrint() {
    const showFold = $('#optFold').checked;
    const safeEdge = true;
    const single = printMode !== 'card';
    const prev = $('#printPreview');
    prev.innerHTML = '<div class="pp-spinner">Getting your card ready…</div>';
    prev.classList.toggle('single', single);
    $('#ppLabels').hidden = single;
    $('#foldSteps').hidden = single;
    $('#singleSteps').hidden = !single;
    $('#foldOpt').hidden = single;
    printNote();
    setTimeout(() => {
      const cv = buildSheet(printPaper, showFold, safeEdge, printMode);
      sheetCanvas = cv;
      cv.toBlob(blob => {
        if (sheetBlobURL) URL.revokeObjectURL(sheetBlobURL);
        sheetBlobURL = URL.createObjectURL(blob);
        $('#printImg').src = sheetBlobURL;
        prev.innerHTML = '';
        const img = new Image();
        img.src = sheetBlobURL;
        prev.appendChild(img);
        $('#pageStyle').textContent = '@page { size: ' + sheetSize(printPaper, printMode).css + '; margin: 0; }';
      }, 'image/png');
    }, 30);
    const land = CM.isLandscape();
    const labels = $('#ppLabels');
    labels.classList.toggle('stacked', land);
    labels.innerHTML = land
      ? '<span>top half: back of card (upside down on purpose — it turns the right way up when folded)</span><span>bottom half: front cover</span>'
      : '<span>← back of card</span><span>front cover →</span>';
    $('#printPreview').classList.toggle('tall', land);
  }

  $('#paperRow').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('#paperRow .chip').forEach(c => c.classList.remove('is-on'));
    b.classList.add('is-on');
    printPaper = b.dataset.paper;
    refreshPrint();
  });
  $('#printModeRow').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('#printModeRow .chip').forEach(c => c.classList.remove('is-on'));
    b.classList.add('is-on');
    printMode = b.dataset.mode;
    refreshPrint();
  });
  $('#optFold').addEventListener('change', refreshPrint);

  function printNote() {
    const note = $('#ppNote');
    const back = S.card.panels.back;
    const plainBack = !back.els.length && back.frame.id === 'none' &&
      (!back.paper || back.paper.id === 'white') && !(back.paper && back.paper.c1);
    if (plainBack && printMode !== 'front') {
      note.hidden = false;
      note.innerHTML = '💡 The back of your card is still empty. Tap <b>Back</b> at the top to decorate it — or leave it plain, that works too!';
    } else note.hidden = true;
  }

  $('#btnPrint').addEventListener('click', () => {
    S.selId = null; CM.Editor.invalidate();
    showModal('#modalPrint');
    refreshPrint();
  });

  $('#btnDoPrint').addEventListener('click', () => {
    if (!$('#printImg').src) { toast('Still getting ready…'); return; }
    const img = $('#printImg');
    const go = () => { window.print(); };
    if (img.complete) go(); else img.onload = go;
  });

  function cardFileName(ext) {
    const base = (S.card.name || 'my-card').replace(/[^\w\- ]+/g, '').trim() || 'my-card';
    const suffix = printMode === 'card' ? '' : '-' + printMode;
    return base.replace(/\s+/g, '-').toLowerCase() + suffix + '.' + ext;
  }

  function download(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }

  $('#btnSavePng').addEventListener('click', () => {
    if (!sheetBlobURL) { toast('Still getting ready…'); return; }
    download(sheetBlobURL, cardFileName('png'));
    toast('Picture saved to your downloads 🖼️');
  });

  $('#btnSavePdf').addEventListener('click', async () => {
    if (!sheetCanvas) { toast('Still getting ready…'); return; }
    busy(true, 'Making your PDF…');
    try {
      const blob = await CM.canvasToPdf(sheetCanvas, sheetSize(printPaper, printMode), S.card.name || 'My card');
      const url = URL.createObjectURL(blob);
      download(url, cardFileName('pdf'));
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast('PDF saved to your downloads 📄');
    } catch (e) {
      toast('Could not make the PDF — try Save picture instead');
    } finally {
      busy(false);
    }
  });

  /* ============================================================
     STORAGE  (autosave + gallery)
     ============================================================ */
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        CM.Assets.gc(S.card);
        S.card.updated = Date.now();
        const thumb = CM.Render.toCanvas(S.card.panels.front, 200).toDataURL('image/jpeg', 0.7);
        await CM.Store.save(S.card, thumb);
        await CM.Store.setCurrent(S.card.id);
      } catch (e) { /* storage is a nicety, never break the app over it */ }
    }, 700);
  }
  CM.onChange = save;

  async function openGallery() {
    const grid = $('#cardsGrid');
    grid.innerHTML = '<div class="empty-note">Looking for your cards…</div>';
    showModal('#modalCards');
    const rows = await CM.Store.list();
    grid.innerHTML = '';
    if (!rows || !rows.length) {
      grid.appendChild(el('div', 'empty-note', 'No saved cards yet — the card you are making is saved automatically.'));
      return;
    }
    rows.forEach(r => {
      const t = el('button', 'card-tile');
      const img = new Image();
      img.src = r.thumb || '';
      img.alt = r.name;
      if (r.card && r.card.orient === 'landscape') t.classList.add('wide');
      t.appendChild(img);
      t.appendChild(el('b', null, (r.id === S.card.id ? '✏️ ' : '') + new Date(r.updated).toLocaleDateString()));
      const del = el('span', 'del', '✕');
      del.addEventListener('click', ev => {
        ev.stopPropagation();
        confirmBox('Delete this card?', 'It will be gone for good.', async () => {
          await CM.Store.remove(r.id);
          openGallery();
        });
      });
      t.appendChild(del);
      t.addEventListener('click', async () => {
        if (r.id === S.card.id) { closeModal(); return; }
        busy(true, 'Opening your card…');
        const rec = await CM.Store.get(r.id);
        if (rec) {
          await CM.Store.adopt(rec);
          await CM.Store.setCurrent(rec.id);
          S.panelKey = 'front';
          syncTabs();
          syncOrientation();
          CM.Editor.invalidate();
          renderOptions();
          updateHistoryButtons();
        }
        busy(false);
        closeModal();
      });
      grid.appendChild(t);
    });
  }

  $('#btnCards').addEventListener('click', openGallery);
  $('#btnNewCard').addEventListener('click', () => {
    confirmBox('Start a new card?', 'Your card so far is saved in My Cards.', async () => {
      await CM.Store.save(S.card, CM.Render.toCanvas(S.card.panels.front, 200).toDataURL('image/jpeg', 0.7));
      CM.History.reset();
      CM.Assets.gc({ panels: {} });
      S.card = CM.newCard();
      S.selId = null;
      S.panelKey = 'front';
      syncTabs();
      syncOrientation();
      CM.Editor.invalidate();
      renderOptions();
      save();
      closeModal();
      toast('Fresh card! 🎉');
    });
  });

  /* ============================================================
     GROWN-UPS
     ============================================================ */
  function refreshKeyStatus() {
    const s = $('#keyStatus');
    if (CM.AI.Key.has()) {
      s.className = 'key-status on';
      s.textContent = '✅ A key is saved on this device. Magic Pictures are switched on.';
    } else {
      s.className = 'key-status off';
      s.textContent = '⚠️ No key on this device. Magic Pictures are switched off.';
    }
  }
  $('#btnGrownUps').addEventListener('click', () => {
    $('#keyInput').value = '';
    refreshKeyStatus();
    showModal('#modalGrown');
  });
  $('#btnSaveKey').addEventListener('click', () => {
    const v = ($('#keyInput').value || '').trim();
    if (v.length < 20) { toast('That does not look like a key'); return; }
    CM.AI.Key.set(v);
    refreshKeyStatus();
    renderOptions();
    toast('Magic Pictures switched on ✨');
  });
  $('#btnForgetKey').addEventListener('click', () => {
    CM.AI.Key.clear();
    refreshKeyStatus();
    renderOptions();
    toast('Key removed from this device');
  });

  /* ============================================================
     ORIENTATION  (tall <-> wide)
     ============================================================ */
  function setOrientation(orient) {
    if ((CM.isLandscape() ? 'landscape' : 'portrait') === orient) return;
    CM.History.push();
    CM.setOrientation(orient);
    S.selId = null;
    syncOrientation();
    CM.Editor.invalidate();
    renderOptions();
    save();
    toast(CM.isLandscape() ? 'Your card is wide now ↔️' : 'Your card is tall now ↕️');
  }

  function syncOrientation() {
    const land = CM.isLandscape();
    const b = $('#btnRotate');
    b.title = land ? 'Make the card tall' : 'Make the card wide';
    b.querySelector('b').textContent = land ? 'Tall' : 'Wide';
    b.querySelector('span').textContent = land ? '↕️' : '↔️';
  }

  $('#btnRotate').addEventListener('click', () => {
    setOrientation(CM.isLandscape() ? 'portrait' : 'landscape');
  });

  /* ============================================================
     TOOLBAR
     ============================================================ */
  const TOOL_HINTS = {
    draw: '🖍️ Now drag on the card to draw!',
    erase: '🧽 Drag over your drawing to rub it out',
    fill: '🪣 Tap a spot on the card to fill it with colour',
    stickers: '⭐ Tap a sticker to pop it on your card',
    text: '🔤 Tap "Add some words"',
    photo: '📷 Tap "Choose a photo"',
    magic: '✨ Describe any picture and it gets drawn for you',
    background: '🎨 Pick the paper for this side',
    border: '🖼️ Pick a frame for this side'
  };

  let lastTool = null;
  function setTool(t) {
    S.tool = t;
    $$('#tools .tool').forEach(b => b.classList.toggle('is-active', b.dataset.tool === t));
    $('#canvas').classList.toggle('mode-move', t === 'move');
    if (t !== 'move' && S.selId) { S.selId = null; CM.Editor.invalidate(); }
    renderOptions();
    if (t !== lastTool && TOOL_HINTS[t]) hint(TOOL_HINTS[t]);
    lastTool = t;
  }
  CM.setTool = setTool;

  $('#tools').addEventListener('click', e => {
    const b = e.target.closest('.tool'); if (!b) return;
    setTool(b.dataset.tool);
  });

  function syncTabs() {
    $$('#panelTabs .tab').forEach(t => t.classList.toggle('is-active', t.dataset.panel === S.panelKey));
  }
  $('#panelTabs').addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b) return;
    S.panelKey = b.dataset.panel;
    S.selId = null;
    syncTabs();
    CM.Editor.invalidate();
    renderOptions();
    hint(S.panelKey === 'front' ? 'This is the front of your card' : 'This is the back of your card');
  });

  function updateHistoryButtons() {
    $('#btnUndo').disabled = !CM.History.canUndo();
    $('#btnRedo').disabled = !CM.History.canRedo();
  }
  CM.onHistory = updateHistoryButtons;

  function afterHistory() {
    syncOrientation();
    CM.Editor.invalidate(); renderOptions(); save();
  }
  $('#btnUndo').addEventListener('click', () => { if (CM.History.undo()) afterHistory(); });
  $('#btnRedo').addEventListener('click', () => { if (CM.History.redo()) afterHistory(); });

  CM.onSelect = () => { if (S.tool === 'move') renderOptions(); };
  CM.onEditText = (elm) => openTextModal(elm);

  document.addEventListener('keydown', e => {
    if (openModal) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    const meta = e.metaKey || e.ctrlKey;
    if (meta && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) { if (CM.History.redo()) afterHistory(); }
      else { if (CM.History.undo()) afterHistory(); }
      return;
    }
    if (meta && e.key.toLowerCase() === 'p') { e.preventDefault(); $('#btnPrint').click(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && S.selId) {
      e.preventDefault(); CM.History.push(); CM.Editor.removeSel();
    }
  });

  /* ============================================================
     BOOT
     ============================================================ */
  async function boot() {
    const gotKey = CM.AI.Key.consumeSetupLink();

    await CM.Render.ensureFonts();
    CM.Editor.mount();

    try {
      const id = await CM.Store.getCurrent();
      if (id) {
        const rec = await CM.Store.get(id);
        if (rec && rec.card) await CM.Store.adopt(rec);
      }
    } catch (e) { /* start fresh */ }

    syncTabs();
    syncOrientation();
    setTool('move');
    updateHistoryButtons();
    CM.Editor.invalidate();

    let seen = false;
    try { seen = localStorage.getItem('cm_seen') === '1'; } catch (e) { seen = true; }
    if (!seen && !gotKey) {
      showModal('#modalWelcome');
      $('#welcomeGo').onclick = () => {
        try { localStorage.setItem('cm_seen', '1'); } catch (e) { }
        closeModal();
        hint('Pick a tool to start decorating! 🎨');
      };
    } else if (gotKey) {
      try { localStorage.setItem('cm_seen', '1'); } catch (e) { }
      toast('✨ Magic Pictures are switched on!', 3400);
    } else if (!S.card.panels.front.els.length) {
      hint('Pick a tool to start your card! 🎨');
    }

    window.addEventListener('beforeunload', () => {
      if (sheetBlobURL) URL.revokeObjectURL(sheetBlobURL);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})(window.CM);
