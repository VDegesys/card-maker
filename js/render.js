/* ============================================================
   render.js — draws a card panel onto any 2D context, any scale
   ============================================================ */
'use strict';
(function (CM) {

  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';

  /* deterministic pseudo-random so patterns/brushes never shimmer */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function heartPath(ctx, cx, cy, s) {
    // s = full width; classic bezier heart centred on cx,cy
    const w = s / 2, h = s / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy + h * 0.75);
    ctx.bezierCurveTo(cx - w * 1.35, cy - h * 0.25, cx - w * 0.5, cy - h * 1.25, cx, cy - h * 0.4);
    ctx.bezierCurveTo(cx + w * 0.5, cy - h * 1.25, cx + w * 1.35, cy - h * 0.25, cx, cy + h * 0.75);
    ctx.closePath();
  }

  function starPath(ctx, cx, cy, R, points, innerRatio) {
    points = points || 5; innerRatio = innerRatio || 0.45;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? R * innerRatio : R;
      const a = (Math.PI / points) * i - Math.PI / 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  function flowerPath(ctx, cx, cy, R) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 / 5) * i - Math.PI / 2;
      ctx.moveTo(cx, cy);
      ctx.arc(cx + Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.55, R * 0.48, 0, Math.PI * 2);
    }
    ctx.closePath();
  }

  function bubblePath(ctx, x, y, w, h) {
    const r = Math.min(w, h) * 0.22;
    rr(ctx, x, y, w, h * 0.82, r);
    ctx.moveTo(x + w * 0.22, y + h * 0.8);
    ctx.lineTo(x + w * 0.16, y + h);
    ctx.lineTo(x + w * 0.40, y + h * 0.8);
    ctx.closePath();
  }

  function bannerPath(ctx, x, y, w, h) {
    const n = h * 0.28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w - n, y + h / 2);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x + n, y + h / 2);
    ctx.closePath();
  }

  /* points evenly spaced around a rectangle perimeter, with tangent angle */
  function perimeter(x0, y0, x1, y1, spacing) {
    const w = x1 - x0, h = y1 - y0;
    const per = 2 * (w + h);
    const n = Math.max(8, Math.round(per / spacing));
    const step = per / n;
    const out = [];
    for (let i = 0; i < n; i++) {
      let d = i * step, x, y, a;
      if (d < w) { x = x0 + d; y = y0; a = 0; }
      else if (d < w + h) { d -= w; x = x1; y = y0 + d; a = Math.PI / 2; }
      else if (d < 2 * w + h) { d -= w + h; x = x1 - d; y = y1; a = Math.PI; }
      else { d -= 2 * w + h; x = x0; y = y1 - d; a = -Math.PI / 2; }
      out.push([x, y, a, i]);
    }
    return out;
  }

  /* ============================================================
     PAPER (backgrounds)
     ============================================================ */
  function drawPaper(ctx, paperRef) {
    const { w: W, h: H } = CM.dims();
    const def = CM.PAPERS.find(p => p.id === (paperRef && paperRef.id)) || CM.PAPERS[0];
    const c1 = paperRef.c1 || def.c1, c2 = paperRef.c2 || def.c2;

    if (def.kind === 'grad') {
      const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      return;
    }
    if (def.kind === 'rainbow') {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      ['#ff9aa2', '#ffd59a', '#fff5a0', '#b6f0b0', '#a4dcff', '#c4b6ff', '#f2b6ff']
        .forEach((c, i, arr) => g.addColorStop(i / (arr.length - 1), c));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      return;
    }

    ctx.fillStyle = c1; ctx.fillRect(0, 0, W, H);
    if (def.kind !== 'pat') return;

    ctx.save();
    ctx.fillStyle = c2; ctx.strokeStyle = c2;
    const R = rng(101);

    switch (def.pat) {
      case 'dots': {
        const s = 58;
        for (let y = s / 2, row = 0; y < H + s; y += s, row++)
          for (let x = (row % 2 ? s : s / 2); x < W + s; x += s) {
            ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
          }
        break;
      }
      case 'stripes': {
        ctx.lineWidth = 26; ctx.lineCap = 'butt';
        for (let d = -H; d < W + H; d += 58) {
          ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + H, H); ctx.stroke();
        }
        break;
      }
      case 'checks': {
        const s = 55;
        for (let y = 0, r = 0; y < H; y += s, r++)
          for (let x = (r % 2 ? s : 0); x < W; x += s * 2) ctx.fillRect(x, y, s, s);
        break;
      }
      case 'stars': {
        const s = 78;
        for (let y = 40, row = 0; y < H + s; y += s, row++)
          for (let x = (row % 2 ? s * 0.75 : 20); x < W + s; x += s) {
            starPath(ctx, x, y, 15 + R() * 8, 5, 0.45); ctx.fill();
          }
        break;
      }
      case 'hearts': {
        const s = 72;
        for (let y = 44, row = 0; y < H + s; y += s, row++)
          for (let x = (row % 2 ? s * 0.7 : 22); x < W + s; x += s) {
            ctx.save(); ctx.translate(x, y); ctx.rotate((R() - 0.5) * 0.5);
            heartPath(ctx, 0, 0, 30); ctx.fill(); ctx.restore();
          }
        break;
      }
      case 'confetti': {
        const cols = ['#ff5fa2', '#ffc93c', '#3aa7ff', '#4ecb71', '#8b5cf6', '#ff7a3d'];
        for (let i = 0; i < 190; i++) {
          ctx.save();
          ctx.translate(R() * W, R() * H); ctx.rotate(R() * 6.3);
          ctx.fillStyle = cols[(i * 7) % cols.length];
          rr(ctx, -9, -4, 18, 8, 4); ctx.fill();
          ctx.restore();
        }
        break;
      }
      case 'clouds': {
        for (let i = 0; i < 26; i++) {
          const x = R() * W, y = R() * H, s = 34 + R() * 40;
          ctx.beginPath();
          ctx.arc(x, y, s * 0.62, 0, 7);
          ctx.arc(x + s * 0.62, y + s * 0.1, s * 0.48, 0, 7);
          ctx.arc(x - s * 0.6, y + s * 0.12, s * 0.42, 0, 7);
          ctx.fill();
        }
        break;
      }
      case 'sprinkle': {
        const cols = ['#ff5fa2', '#ffc93c', '#3aa7ff', '#4ecb71', '#c86bff'];
        ctx.lineCap = 'round'; ctx.lineWidth = 7;
        for (let i = 0; i < 230; i++) {
          const x = R() * W, y = R() * H, a = R() * 6.3, L = 13;
          ctx.strokeStyle = cols[(i * 3) % cols.length];
          ctx.beginPath();
          ctx.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L);
          ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
          ctx.stroke();
        }
        break;
      }
    }
    ctx.restore();
  }

  /* ============================================================
     FRAMES
     ============================================================ */
  function drawFrame(ctx, frame) {
    if (!frame || frame.id === 'none') return;
    const { w: W, h: H } = CM.dims();
    const c = frame.color || '#ff5fa2';
    const m = 26;                                   // margin from the paper edge
    const x0 = m, y0 = m, x1 = W - m, y1 = H - m;
    const bw = x1 - x0, bh = y1 - y0;

    ctx.save();
    ctx.strokeStyle = c; ctx.fillStyle = c;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    switch (frame.id) {
      case 'line':
        ctx.lineWidth = 11; ctx.strokeRect(x0, y0, bw, bh); break;

      case 'double':
        ctx.lineWidth = 11; ctx.strokeRect(x0, y0, bw, bh);
        ctx.lineWidth = 4;  ctx.strokeRect(x0 + 17, y0 + 17, bw - 34, bh - 34); break;

      case 'dashed':
        ctx.lineWidth = 10; ctx.setLineDash([26, 18]);
        ctx.strokeRect(x0, y0, bw, bh); ctx.setLineDash([]); break;

      case 'rounded':
        ctx.lineWidth = 15; rr(ctx, x0, y0, bw, bh, 46); ctx.stroke(); break;

      case 'dots':
        perimeter(x0, y0, x1, y1, 36).forEach(([x, y, , i]) => {
          ctx.beginPath(); ctx.arc(x, y, i % 2 ? 6 : 10, 0, 7); ctx.fill();
        });
        break;

      case 'hearts':
        perimeter(x0, y0, x1, y1, 46).forEach(([x, y, a, i]) => {
          ctx.save(); ctx.translate(x, y); ctx.rotate(a + (i % 2 ? 0.3 : -0.3));
          heartPath(ctx, 0, 0, i % 2 ? 26 : 34); ctx.fill(); ctx.restore();
        });
        break;

      case 'stars':
        perimeter(x0, y0, x1, y1, 44).forEach(([x, y, , i]) => {
          starPath(ctx, x, y, i % 2 ? 12 : 18, 5, 0.45); ctx.fill();
        });
        break;

      case 'flowers':
        perimeter(x0, y0, x1, y1, 52).forEach(([x, y, , i]) => {
          ctx.fillStyle = c; flowerPath(ctx, x, y, 20); ctx.fill();
          ctx.fillStyle = '#fff6c9'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
          ctx.fillStyle = c;
        });
        break;

      case 'zigzag': {
        ctx.lineWidth = 9;
        const pts = perimeter(x0, y0, x1, y1, 26);
        ctx.beginPath();
        pts.forEach(([x, y, a, i]) => {
          const off = (i % 2 ? 10 : -10);
          const nx = x + Math.sin(a) * off, ny = y - Math.cos(a) * off;
          i ? ctx.lineTo(nx, ny) : ctx.moveTo(nx, ny);
        });
        ctx.closePath(); ctx.stroke(); break;
      }

      case 'scallop': {
        const r = 17;
        ctx.lineWidth = 7;
        perimeter(x0, y0, x1, y1, r * 2).forEach(([x, y, a]) => {
          ctx.beginPath();
          ctx.arc(x + Math.sin(a) * r * 0.2, y - Math.cos(a) * r * 0.2, r, a + Math.PI, a, false);
          ctx.stroke();
        });
        break;
      }

      case 'confetti': {
        const R = rng(7), cols = ['#ff5fa2', '#ffc93c', '#3aa7ff', '#4ecb71', '#8b5cf6', '#ff7a3d'];
        for (let i = 0; i < 150; i++) {
          const edge = R();
          let x, y;
          if (edge < .25) { x = R() * W; y = R() * 78; }
          else if (edge < .5) { x = R() * W; y = H - R() * 78; }
          else if (edge < .75) { x = R() * 78; y = R() * H; }
          else { x = W - R() * 78; y = R() * H; }
          ctx.save(); ctx.translate(x, y); ctx.rotate(R() * 6.3);
          ctx.fillStyle = cols[(i * 5) % cols.length];
          rr(ctx, -8, -3.5, 16, 7, 3.5); ctx.fill(); ctx.restore();
        }
        break;
      }

      case 'balloons': {
        const cols = ['#ff5fa2', '#ffc93c', '#3aa7ff', '#4ecb71'];
        const spots = [[64, 92, 1], [W - 64, 92, -1], [64, H - 92, 1], [W - 64, H - 92, -1]];
        ctx.lineWidth = 10; ctx.strokeStyle = c;
        ctx.strokeRect(x0, y0, bw, bh);
        spots.forEach((s, i) => {
          const [x, y, dir] = s;
          ctx.save(); ctx.translate(x, y); ctx.rotate(dir * 0.16);
          ctx.fillStyle = cols[i % 4];
          ctx.beginPath(); ctx.ellipse(0, 0, 30, 37, 0, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-7, 36); ctx.lineTo(7, 36); ctx.lineTo(0, 46); ctx.fill();
          ctx.strokeStyle = '#8a7fae'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, 46);
          ctx.quadraticCurveTo(16, 74, 0, 104); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.beginPath(); ctx.ellipse(-10, -13, 8, 11, -0.4, 0, 7); ctx.fill();
          ctx.restore();
        });
        break;
      }

      case 'tape': {
        const strips = [[x0, y0, -45], [x1, y0, 45], [x0, y1, 45], [x1, y1, -45]];
        ctx.globalAlpha = 0.55;
        strips.forEach(([x, y, deg]) => {
          ctx.save(); ctx.translate(x, y); ctx.rotate(deg * Math.PI / 180);
          ctx.fillStyle = c; rr(ctx, -66, -19, 132, 38, 3); ctx.fill();
          ctx.restore();
        });
        ctx.globalAlpha = 1;
        ctx.lineWidth = 6; ctx.strokeStyle = c;
        ctx.setLineDash([2, 10]); ctx.strokeRect(x0, y0, bw, bh); ctx.setLineDash([]);
        break;
      }
    }
    ctx.restore();
  }

  /* ============================================================
     ELEMENTS
     ============================================================ */
  function pathThrough(ctx, pts) {
    ctx.beginPath();
    if (pts.length === 1) { ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[0][0] + 0.01, pts[0][1]); return; }
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const L = pts[pts.length - 1];
    ctx.lineTo(L[0], L[1]);
  }

  function strokeLength(pts) {
    let d = 0;
    for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return d;
  }

  function drawStroke(ctx, el) {
    const pts = el.pts;
    if (!pts || !pts.length) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (el.brush === 'dots') {
      ctx.fillStyle = el.color;
      let acc = 0, gap = el.size * 1.9;
      ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], el.size / 2, 0, 7); ctx.fill();
      for (let i = 1; i < pts.length; i++) {
        acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (acc >= gap) { acc = 0; ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], el.size / 2, 0, 7); ctx.fill(); }
      }
      ctx.restore(); return;
    }

    if (el.brush === 'rainbow') {
      const total = Math.max(1, strokeLength(pts));
      let run = 0;
      ctx.lineWidth = el.size;
      for (let i = 1; i < pts.length; i++) {
        const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        ctx.strokeStyle = 'hsl(' + Math.round((run / total) * 330) + ' 92% 58%)';
        ctx.beginPath();
        ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
        ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
        run += seg;
      }
      if (pts.length === 1) { ctx.fillStyle = 'hsl(0 92% 58%)'; ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], el.size / 2, 0, 7); ctx.fill(); }
      ctx.restore(); return;
    }

    if (el.brush === 'crayon') {
      const R = rng(el.seed || 1);
      ctx.strokeStyle = el.color;
      /* soft waxy body */
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = el.size * 0.92;
      pathThrough(ctx, pts); ctx.stroke();
      /* grainy fibres dragged along the stroke */
      ctx.globalAlpha = 0.3;
      for (let pass = 0; pass < 7; pass++) {
        const jx = (R() - 0.5) * el.size * 0.85, jy = (R() - 0.5) * el.size * 0.85;
        ctx.lineWidth = el.size * (0.1 + R() * 0.2);
        ctx.setLineDash([el.size * (0.5 + R() * 2.5), el.size * (0.15 + R() * 0.5)]);
        ctx.lineDashOffset = R() * 40;
        ctx.save(); ctx.translate(jx, jy);
        pathThrough(ctx, pts); ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);
      ctx.restore(); return;
    }

    if (el.brush === 'glitter') {
      ctx.strokeStyle = el.color; ctx.lineWidth = el.size * 0.72;
      ctx.globalAlpha = 0.85;
      pathThrough(ctx, pts); ctx.stroke();
      ctx.globalAlpha = 1;
      const R = rng(el.seed || 2);
      const step = Math.max(1, Math.round(pts.length / Math.max(6, pts.length / 3)));
      for (let i = 0; i < pts.length; i += step) {
        const [x, y] = pts[i];
        const s = el.size * (0.34 + R() * 0.6);
        ctx.fillStyle = R() > 0.5 ? '#ffffff' : '#fff6b0';
        ctx.save(); ctx.translate(x + (R() - .5) * el.size * 1.7, y + (R() - .5) * el.size * 1.7);
        starPath(ctx, 0, 0, s, 4, 0.34); ctx.fill(); ctx.restore();
      }
      ctx.restore(); return;
    }

    /* marker */
    ctx.strokeStyle = el.color; ctx.lineWidth = el.size;
    pathThrough(ctx, pts); ctx.stroke();
    if (pts.length === 1) { ctx.fillStyle = el.color; ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], el.size / 2, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  function fontString(el) {
    const f = CM.FONTS.find(f => f.id === el.font) || CM.FONTS[0];
    return f.weight + ' ' + el.size + 'px ' + f.css;
  }

  function textLines(el) { return String(el.text || '').split('\n'); }

  function drawText(ctx, el) {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate((el.rot || 0) * Math.PI / 180);
    ctx.scale(el.sx || 1, el.sy || 1);          // free stretch from the ↔ / ↕ handles
    ctx.font = fontString(el);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const lines = textLines(el);
    const lh = el.size * 1.16;
    const top = -((lines.length - 1) * lh) / 2;
    lines.forEach((ln, i) => {
      const y = top + i * lh;
      if (el.outline && el.outline !== 'none') {
        ctx.strokeStyle = el.outline === 'black' ? '#2c2340' : '#ffffff';
        ctx.lineWidth = Math.max(4, el.size * 0.17);
        ctx.strokeText(ln, 0, y);
      }
      ctx.fillStyle = el.color;
      ctx.fillText(ln, 0, y);
    });
    ctx.restore();
  }

  function drawSticker(ctx, el) {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate((el.rot || 0) * Math.PI / 180);
    ctx.scale(el.sx || 1, el.sy || 1);          // free stretch from the ↔ / ↕ handles
    ctx.font = el.size + 'px ' + EMOJI;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.ch, 0, el.size * 0.03);
    ctx.restore();
  }

  function clipShape(ctx, shape, w, h) {
    switch (shape) {
      case 'circle': ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); ctx.clip(); break;
      case 'round': rr(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.16); ctx.clip(); break;
      case 'heart': heartPath(ctx, 0, 0, Math.min(w, h) * 1.55); ctx.clip(); break;
      case 'star': starPath(ctx, 0, 0, Math.min(w, h) / 2, 5, 0.46); ctx.clip(); break;
      default: break;
    }
  }

  function drawImage(ctx, el) {
    const im = CM.Assets.img(el.img);
    if (!im) return;
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate((el.rot || 0) * Math.PI / 180);
    ctx.save();
    clipShape(ctx, el.shape, el.w, el.h);
    ctx.drawImage(im, -el.w / 2, -el.h / 2, el.w, el.h);
    ctx.restore();
    if (el.ring) {
      ctx.strokeStyle = el.ring; ctx.lineWidth = 10; ctx.lineJoin = 'round';
      switch (el.shape) {
        case 'circle': ctx.beginPath(); ctx.ellipse(0, 0, el.w / 2, el.h / 2, 0, 0, 7); ctx.stroke(); break;
        case 'round': rr(ctx, -el.w / 2, -el.h / 2, el.w, el.h, Math.min(el.w, el.h) * 0.16); ctx.stroke(); break;
        case 'heart': heartPath(ctx, 0, 0, Math.min(el.w, el.h) * 1.55); ctx.stroke(); break;
        case 'star': starPath(ctx, 0, 0, Math.min(el.w, el.h) / 2, 5, 0.46); ctx.stroke(); break;
        default: ctx.strokeRect(-el.w / 2, -el.h / 2, el.w, el.h);
      }
    }
    ctx.restore();
  }

  function drawShape(ctx, el) {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate((el.rot || 0) * Math.PI / 180);
    ctx.fillStyle = el.color;
    const w = el.w, h = el.h;
    switch (el.kind) {
      case 'heart': heartPath(ctx, 0, 0, Math.min(w, h) * 1.5); break;
      case 'star': starPath(ctx, 0, 0, Math.min(w, h) / 2, 5, 0.45); break;
      case 'circle': ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); break;
      case 'bubble': ctx.beginPath(); bubblePath(ctx, -w / 2, -h / 2, w, h); break;
      case 'banner': bannerPath(ctx, -w / 2, -h / 2, w, h); break;
      default: rr(ctx, -w / 2, -h / 2, w, h, 16);
    }
    ctx.fill();
    ctx.restore();
  }

  /* a paint-bucket fill is a pre-computed raster placed at its bounding box */
  function drawFill(ctx, el) {
    const im = CM.Assets.img(el.img);
    if (!im) return;
    ctx.drawImage(im, el.bx, el.by, el.bw, el.bh);
  }

  function drawEl(ctx, el) {
    switch (el.t) {
      case 'stroke': return drawStroke(ctx, el);
      case 'fill': return drawFill(ctx, el);
      case 'sticker': return drawSticker(ctx, el);
      case 'text': return drawText(ctx, el);
      case 'image': return drawImage(ctx, el);
      case 'shape': return drawShape(ctx, el);
    }
  }

  /* ============================================================
     BOUNDS + HIT TESTING  (object elements only)
     ============================================================ */
  const measureCv = document.createElement('canvas');
  const measureCtx = measureCv.getContext('2d');

  /* half-width / half-height of the element in its own (unrotated) space */
  function halfSize(el) {
    const sx = el.sx || 1, sy = el.sy || 1;
    if (el.t === 'sticker') return [el.size * 0.56 * sx, el.size * 0.56 * sy];
    if (el.t === 'text') {
      measureCtx.font = fontString(el);
      const lines = textLines(el);
      let w = 0;
      lines.forEach(l => { w = Math.max(w, measureCtx.measureText(l).width); });
      const lh = el.size * 1.16;
      return [Math.max(16, w / 2 + el.size * 0.12) * sx, Math.max(12, (lines.length * lh) / 2) * sy];
    }
    return [el.w / 2, el.h / 2];
  }
  CM.halfSize = halfSize;

  function localPoint(el, x, y) {
    const a = -(el.rot || 0) * Math.PI / 180;
    const dx = x - el.x, dy = y - el.y;
    return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  }
  CM.localPoint = localPoint;

  CM.hitEl = function (el, x, y, pad) {
    if (el.t === 'stroke' || el.t === 'fill') return false;   // drawing is not selectable
    const [hw, hh] = halfSize(el);
    const [lx, ly] = localPoint(el, x, y);
    pad = pad || 0;
    return Math.abs(lx) <= hw + pad && Math.abs(ly) <= hh + pad;
  };

  /* ============================================================
     PANEL
     ============================================================ */
  CM.Render = {
    EMOJI,
    rr, heartPath, starPath, rng,

    panel(ctx, panel, scale, opts) {
      opts = opts || {};
      const { w: W, h: H } = CM.dims();
      ctx.save();
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, W, H);
      drawPaper(ctx, panel.paper || { id: 'white' });
      for (const el of panel.els) {
        if (opts.skipId && el.id === opts.skipId) continue;
        drawEl(ctx, el);
      }
      drawFrame(ctx, panel.frame);
      ctx.restore();
    },

    element: drawEl,
    paper: drawPaper,
    frame: drawFrame,

    /* offscreen render of a panel at a given pixel width */
    toCanvas(panel, pxWidth) {
      const { w: W, h: H } = CM.dims();
      const scale = pxWidth / W;
      const cv = document.createElement('canvas');
      cv.width = Math.round(W * scale);
      cv.height = Math.round(H * scale);
      const ctx = cv.getContext('2d');
      CM.Render.panel(ctx, panel, scale);
      return cv;
    },

    async ensureFonts() {
      if (!document.fonts) return;
      try {
        await Promise.all(CM.FONTS.map(f => document.fonts.load(f.weight + ' 64px ' + f.css, 'Happy Birthday')));
        await document.fonts.ready;
      } catch (e) { /* fonts are cosmetic — never block the app */ }
    }
  };

})(window.CM);
