/* ============================================================
   editor.js — canvas sizing, pointer input, drawing, eraser,
               selection and transform handles
   ============================================================ */
'use strict';
(function (CM) {

  const S = CM.state;

  let canvas, ctx, wrap, stage;
  let cssScale = 1;        // css px per panel unit
  let devScale = 1;        // device px per panel unit
  let fitW = 0, fitH = 0;  // panel size the canvas was last fitted for
  let cache = null, cacheCtx = null, dirty = true;
  let live = null;         // stroke being drawn
  let eraseCursor = null;  // {x,y,r} while erasing
  let rafPending = false;

  const HANDLE_PX = 17;    // on-screen radius of a transform handle

  /* ---------------- sizing ---------------- */
  function fit() {
    if (!canvas) return;
    const availW = stage.clientWidth - 30;
    const availH = stage.clientHeight - 30;
    if (availW <= 0 || availH <= 0) return;
    const { w: W, h: H } = CM.dims();
    fitW = W; fitH = H;
    const ratio = W / H;
    let cw = availW, ch = cw / ratio;
    if (ch > availH) { ch = availH; cw = ch * ratio; }
    cw = Math.max(120, Math.floor(cw)); ch = Math.max(120, Math.floor(ch));

    wrap.style.width = cw + 'px';
    wrap.style.height = ch + 'px';
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);

    cssScale = cw / W;
    devScale = canvas.width / W;

    cache = document.createElement('canvas');
    cache.width = canvas.width; cache.height = canvas.height;
    cacheCtx = cache.getContext('2d');
    dirty = true;
    draw();
  }

  /* ---------------- drawing loop ---------------- */
  function invalidate() {
    dirty = true;
    /* the card may have been turned (rotate, undo, opening another card) */
    const d = CM.dims();
    if (canvas && (d.w !== fitW || d.h !== fitH)) { fit(); return; }
    schedule();
  }
  function schedule() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => { rafPending = false; draw(); });
  }

  function draw() {
    if (!ctx || !cacheCtx) return;
    if (dirty) {
      CM.Render.panel(cacheCtx, CM.panel(), devScale);
      dirty = false;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(cache, 0, 0);

    ctx.save();
    ctx.scale(devScale, devScale);
    if (live && live.pts.length) CM.Render.element(ctx, live);
    if (eraseCursor) {
      ctx.strokeStyle = 'rgba(44,35,64,.75)';
      ctx.lineWidth = 2.5 / cssScale;
      ctx.setLineDash([7 / cssScale, 6 / cssScale]);
      ctx.beginPath(); ctx.arc(eraseCursor.x, eraseCursor.y, eraseCursor.r, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
    drawSelection(ctx);
    ctx.restore();
  }

  /* ---------------- selection chrome ---------------- */
  function handlePositions(el) {
    const [hw, hh] = CM.halfSize(el);
    const pad = 12;
    const a = (el.rot || 0) * Math.PI / 180;
    const cs = Math.cos(a), sn = Math.sin(a);
    const corner = (lx, ly) => [el.x + lx * cs - ly * sn, el.y + lx * sn + ly * cs];
    return {
      hw: hw + pad, hh: hh + pad, a, pad,
      del: corner(-(hw + pad), -(hh + pad)),
      rot: corner(hw + pad, -(hh + pad)),
      size: corner(hw + pad, hh + pad),
      copy: corner(-(hw + pad), hh + pad),
      /* edge handles: width only (right edge) and height only (bottom edge) */
      w: corner(hw + pad, 0),
      h: corner(0, hh + pad)
    };
  }

  /* edge handles are hidden while the box is too small for them to sit clear of the corners */
  function edgeVisible(hp) {
    const min = HANDLE_PX * 2.3 / cssScale;
    return { w: hp.hh >= min, h: hp.hw >= min };
  }

  function drawSelection(c) {
    const el = CM.selected();
    if (!el) return;
    const hp = handlePositions(el);
    const r = HANDLE_PX / cssScale;

    c.save();
    c.translate(el.x, el.y); c.rotate(hp.a);
    c.strokeStyle = '#8b5cf6';
    c.lineWidth = 3 / cssScale;
    c.setLineDash([9 / cssScale, 7 / cssScale]);
    CM.Render.rr(c, -hp.hw, -hp.hh, hp.hw * 2, hp.hh * 2, 10 / cssScale);
    c.stroke();
    c.restore();

    const btn = (pos, bg, glyph, rot) => {
      c.save();
      c.translate(pos[0], pos[1]);
      c.fillStyle = bg;
      c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.lineWidth = 3 / cssScale; c.strokeStyle = '#fff';
      c.stroke();
      if (rot) c.rotate(rot);
      c.fillStyle = '#fff';
      c.font = '700 ' + (r * 1.15) + 'px "Fredoka",sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(glyph, 0, r * 0.06);
      c.restore();
    };
    const ev = edgeVisible(hp);
    if (ev.w) btn(hp.w, '#1fc8b0', '↔', hp.a);
    if (ev.h) btn(hp.h, '#1fc8b0', '↕', hp.a);
    btn(hp.del, '#ff5b5b', '✕');
    btn(hp.rot, '#3aa7ff', '↻');
    btn(hp.copy, '#4ecb71', '＋');
    btn(hp.size, '#8b5cf6', '⤢');
  }

  function handleAt(el, x, y) {
    const hp = handlePositions(el);
    const r = (HANDLE_PX + 7) / cssScale;
    for (const k of ['del', 'rot', 'size', 'copy'])
      if (Math.hypot(x - hp[k][0], y - hp[k][1]) <= r) return k;
    const ev = edgeVisible(hp);
    for (const k of ['w', 'h'])
      if (ev[k] && Math.hypot(x - hp[k][0], y - hp[k][1]) <= r) return k;
    return null;
  }

  /* ---------------- eraser (splits vector strokes) ---------------- */
  function strokeBBox(el) {
    if (el._bb) return el._bb;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of el.pts) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
    }
    const m = el.size;
    el._bb = [x0 - m, y0 - m, x1 + m, y1 + m];
    return el._bb;
  }

  function eraseAt(x, y, r, touched) {
    const p = CM.panel();
    let changed = false;
    for (let i = p.els.length - 1; i >= 0; i--) {
      const el = p.els[i];
      if (el.t === 'fill') { if (CM.Fill.erase(el, x, y, r, touched)) changed = true; continue; }
      if (el.t !== 'stroke' || !el.pts.length) continue;
      const bb = strokeBBox(el);
      if (x + r < bb[0] || x - r > bb[2] || y + r < bb[1] || y - r > bb[3]) continue;

      const rad = r + el.size / 2;
      const runs = [];
      let cur = null;
      for (const pt of el.pts) {
        const hit = Math.hypot(pt[0] - x, pt[1] - y) <= rad;
        if (hit) { cur = null; }
        else { if (!cur) { cur = []; runs.push(cur); } cur.push(pt); }
      }
      if (runs.length === 1 && runs[0].length === el.pts.length) continue;
      changed = true;
      const keep = runs.filter(rn => rn.length >= 1);
      if (!keep.length) { p.els.splice(i, 1); continue; }
      const made = keep.map(rn => Object.assign({}, el, { id: CM.uid(), pts: rn, _bb: null }));
      p.els.splice(i, 1, ...made);
    }
    return changed;
  }

  /* ---------------- pointer handling ---------------- */
  function toPanel(e) {
    const rect = canvas.getBoundingClientRect();
    return [(e.clientX - rect.left) / cssScale, (e.clientY - rect.top) / cssScale];
  }

  let drag = null;
  let lastTap = { t: 0, id: null };

  function onDown(e) {
    if (e.button === 2) return;
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = toPanel(e);
    const tool = S.tool;

    if (tool === 'draw') {
      CM.History.push();
      live = CM.mk.stroke(S.color, S.size, S.brush);
      live.pts.push([x, y]);
      drag = { mode: 'draw' };
      schedule();
      return;
    }

    if (tool === 'erase') {
      CM.History.push();
      drag = { mode: 'erase', touched: new Set() };
      eraseCursor = { x, y, r: S.eraseSize / 2 };
      if (eraseAt(x, y, S.eraseSize / 2, drag.touched)) invalidate(); else schedule();
      return;
    }

    if (tool === 'fill') {
      const f = CM.Fill.create(CM.panel(), x, y, S.color);
      if (f) {
        CM.History.push();
        CM.panel().els.push(f);
        invalidate();
        CM.onChange && CM.onChange();
      }
      drag = null;
      return;
    }

    /* move / select */
    const sel = CM.selected();
    if (sel) {
      const h = handleAt(sel, x, y);
      if (h === 'del') { CM.History.push(); removeSel(); return; }
      if (h === 'copy') { CM.History.push(); duplicateSel(); return; }
      if (h === 'rot') {
        CM.History.push();
        drag = { mode: 'rot', el: sel, start: Math.atan2(y - sel.y, x - sel.x), rot0: sel.rot || 0 };
        return;
      }
      if (h === 'size') {
        CM.History.push();
        const d0 = Math.hypot(x - sel.x, y - sel.y) || 1;
        drag = {
          mode: 'size', el: sel, d0,
          base: sel.t === 'text' || sel.t === 'sticker' ? sel.size : null,
          bw: sel.w, bh: sel.h
        };
        return;
      }
      if (h === 'w' || h === 'h') {
        CM.History.push();
        const [hw0, hh0] = CM.halfSize(sel);
        drag = {
          mode: 'stretch', axis: h, el: sel,
          half: h === 'w' ? hw0 : hh0,
          scalable: sel.t === 'text' || sel.t === 'sticker',
          s0: h === 'w' ? (sel.sx || 1) : (sel.sy || 1),
          d0: h === 'w' ? sel.w : sel.h
        };
        return;
      }
    }

    const p = CM.panel();
    let hitEl = null;
    for (let i = p.els.length - 1; i >= 0; i--) {
      if (CM.hitEl(p.els[i], x, y, 0)) { hitEl = p.els[i]; break; }
    }

    if (hitEl) {
      const now = Date.now();
      const isDouble = lastTap.id === hitEl.id && now - lastTap.t < 400;
      lastTap = { t: now, id: hitEl.id };
      S.selId = hitEl.id;
      CM.onSelect && CM.onSelect(hitEl);
      if (isDouble && hitEl.t === 'text') { CM.onEditText && CM.onEditText(hitEl); schedule(); return; }
      CM.History.push();
      drag = { mode: 'move', el: hitEl, dx: x - hitEl.x, dy: y - hitEl.y, moved: false };
      schedule();
      return;
    }

    if (S.selId) { S.selId = null; CM.onSelect && CM.onSelect(null); }
    drag = null;
    schedule();
  }

  function onMove(e) {
    if (!drag) return;
    const [x, y] = toPanel(e);

    if (drag.mode === 'draw') {
      const last = live.pts[live.pts.length - 1];
      if (Math.hypot(x - last[0], y - last[1]) < 1.4) return;
      live.pts.push([x, y]);
      schedule();
      return;
    }
    if (drag.mode === 'erase') {
      eraseCursor = { x, y, r: S.eraseSize / 2 };
      if (eraseAt(x, y, S.eraseSize / 2, drag.touched)) invalidate(); else schedule();
      return;
    }
    if (drag.mode === 'move') {
      const { w: W, h: H } = CM.dims();
      drag.el.x = clamp(x - drag.dx, -60, W + 60);
      drag.el.y = clamp(y - drag.dy, -60, H + 60);
      drag.moved = true;
      invalidate();
      return;
    }
    if (drag.mode === 'rot') {
      const a = Math.atan2(y - drag.el.y, x - drag.el.x);
      let deg = drag.rot0 + (a - drag.start) * 180 / Math.PI;
      const near = Math.round(deg / 90) * 90;
      if (Math.abs(deg - near) < 5) deg = near;                      // snap to right angles
      drag.el.rot = deg;
      invalidate();
      return;
    }
    if (drag.mode === 'size') {
      /* corner handle: uniform scale, so the width-to-height ratio never changes */
      const d = Math.hypot(x - drag.el.x, y - drag.el.y) || 1;
      const k = clamp(d / drag.d0, 0.12, 12);
      const { w: W, h: H } = CM.dims();
      if (drag.base != null) drag.el.size = clamp(drag.base * k, 12, 900);
      else { drag.el.w = clamp(drag.bw * k, 20, W * 3); drag.el.h = clamp(drag.bh * k, 20, H * 3); }
      invalidate();
      return;
    }
    if (drag.mode === 'stretch') {
      /* edge handle: one axis only; the box edge follows the pointer in the element's own frame */
      const [lx, ly] = CM.localPoint(drag.el, x, y);
      const want = (drag.axis === 'w' ? lx : ly) - 12;               // 12 = handle padding
      const k = clamp(want / (drag.half || 1), 0.05, 20);
      const el = drag.el;
      const { w: W, h: H } = CM.dims();
      if (drag.scalable) {
        const v = clamp(drag.s0 * k, 0.2, 6);
        if (drag.axis === 'w') el.sx = v; else el.sy = v;
      } else if (drag.axis === 'w') el.w = clamp(drag.d0 * k, 20, W * 3);
      else el.h = clamp(drag.d0 * k, 20, H * 3);
      invalidate();
    }
  }

  function onUp(e) {
    if (drag && drag.mode === 'draw' && live) {
      if (live.pts.length) CM.panel().els.push(live);
      live = null;
      invalidate();
      CM.onChange && CM.onChange();
    } else if (drag && drag.mode === 'erase') {
      eraseCursor = null;
      invalidate();
      CM.onChange && CM.onChange();
    } else if (drag) {
      invalidate();
      CM.onChange && CM.onChange();
    }
    drag = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) { }
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------------- element operations ---------------- */
  function removeSel() {
    const p = CM.panel();
    const i = p.els.findIndex(e => e.id === S.selId);
    if (i >= 0) p.els.splice(i, 1);
    S.selId = null;
    CM.onSelect && CM.onSelect(null);
    invalidate();
    CM.onChange && CM.onChange();
  }

  function duplicateSel() {
    const el = CM.selected();
    if (!el) return;
    const copy = JSON.parse(JSON.stringify(el));
    copy.id = CM.uid();
    copy.x += 34; copy.y += 34;
    CM.panel().els.push(copy);
    S.selId = copy.id;
    CM.onSelect && CM.onSelect(copy);
    invalidate();
    CM.onChange && CM.onChange();
  }

  const Editor = CM.Editor = {
    mount() {
      canvas = document.getElementById('canvas');
      wrap = document.getElementById('paperWrap');
      stage = document.getElementById('stage');
      ctx = canvas.getContext('2d');

      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      canvas.addEventListener('contextmenu', e => e.preventDefault());

      const ro = new ResizeObserver(() => fit());
      ro.observe(stage);
      window.addEventListener('orientationchange', () => setTimeout(fit, 250));
      fit();
    },
    fit, draw, invalidate,
    removeSel, duplicateSel,

    add(el, opts) {
      CM.History.push();
      CM.panel().els.push(el);
      if (!opts || opts.select !== false) {
        S.selId = el.id;
        CM.onSelect && CM.onSelect(el);
      }
      invalidate();
      CM.onChange && CM.onChange();
      return el;
    },

    /* keep a newly added element inside the panel and sensibly sized */
    place(el) {
      const { w: W, h: H } = CM.dims();
      const [hw, hh] = CM.halfSize(el);
      const maxW = W * 0.86, maxH = H * 0.72;
      if (hw * 2 > maxW || hh * 2 > maxH) {
        const k = Math.min(maxW / (hw * 2), maxH / (hh * 2));
        if (el.t === 'text' || el.t === 'sticker') el.size *= k;
        else { el.w *= k; el.h *= k; }
      }
      return el;
    },

    bringToFront() {
      const p = CM.panel(), i = p.els.findIndex(e => e.id === S.selId);
      if (i < 0 || i === p.els.length - 1) return;
      CM.History.push();
      p.els.push(p.els.splice(i, 1)[0]);
      invalidate(); CM.onChange && CM.onChange();
    },
    sendToBack() {
      const p = CM.panel(), i = p.els.findIndex(e => e.id === S.selId);
      if (i <= 0) return;
      CM.History.push();
      p.els.unshift(p.els.splice(i, 1)[0]);
      invalidate(); CM.onChange && CM.onChange();
    },
    clearPanel() {
      CM.History.push();
      const p = CM.panel();
      p.els.length = 0;
      S.selId = null;
      CM.onSelect && CM.onSelect(null);
      invalidate(); CM.onChange && CM.onChange();
    },
    clearDrawing() {
      CM.History.push();
      const p = CM.panel();
      p.els = p.els.filter(e => e.t !== 'stroke' && e.t !== 'fill');
      invalidate(); CM.onChange && CM.onChange();
    }
  };

})(window.CM);
