/* ============================================================
   fill.js — paint-bucket fill
   The panel is rendered offscreen at FILL_K pixels per card unit,
   flood-filled from the tapped point, and the result is kept as a
   cropped transparent raster (an asset) inside a 'fill' element.
   ============================================================ */
'use strict';
(function (CM) {

  const FILL_K = 2;        // raster resolution: pixels per card unit
  const TOL = 40;          // per-channel colour tolerance (0-255)

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return [0, 0, 0];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  /* scanline flood fill; returns a byte mask plus its bounding box */
  function floodMask(data, w, h, sx, sy, tol) {
    const p0 = (sy * w + sx) * 4;
    const r0 = data[p0], g0 = data[p0 + 1], b0 = data[p0 + 2], a0 = data[p0 + 3];
    const mask = new Uint8Array(w * h);
    const match = i => {
      const p = i * 4;
      return Math.abs(data[p] - r0) <= tol && Math.abs(data[p + 1] - g0) <= tol &&
             Math.abs(data[p + 2] - b0) <= tol && Math.abs(data[p + 3] - a0) <= tol;
    };
    let minx = sx, maxx = sx, miny = sy, maxy = sy;
    const stack = [sx, sy];
    while (stack.length) {
      const y = stack.pop(), x = stack.pop();
      let i = y * w + x;
      if (mask[i] || !match(i)) continue;
      let x1 = x;
      while (x1 > 0 && !mask[i - 1] && match(i - 1)) { x1--; i--; }
      let xx = x1, up = false, down = false;
      while (xx < w && !mask[i] && match(i)) {
        mask[i] = 1;
        if (y > 0) {
          const u = i - w, ok = !mask[u] && match(u);
          if (ok && !up) { stack.push(xx, y - 1); up = true; } else if (!ok) up = false;
        }
        if (y < h - 1) {
          const d = i + w, ok = !mask[d] && match(d);
          if (ok && !down) { stack.push(xx, y + 1); down = true; } else if (!ok) down = false;
        }
        xx++; i++;
      }
      if (x1 < minx) minx = x1;
      if (xx - 1 > maxx) maxx = xx - 1;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
    }
    return { mask, minx, maxx, miny, maxy };
  }

  CM.Fill = {
    K: FILL_K,

    /* build a fill element for the tapped point, or null if the tap is off the paper */
    create(panel, x, y, color) {
      const { w: W, h: H } = CM.dims();
      if (x < 0 || y < 0 || x >= W || y >= H) return null;
      const src = CM.Render.toCanvas(panel, W * FILL_K);
      const w = src.width, h = src.height;
      const data = src.getContext('2d').getImageData(0, 0, w, h).data;
      const sx = Math.min(w - 1, Math.max(0, Math.floor(x * FILL_K)));
      const sy = Math.min(h - 1, Math.max(0, Math.floor(y * FILL_K)));
      const f = floodMask(data, w, h, sx, sy, TOL);

      /* grow the mask by one pixel so anti-aliased edges leave no pale halo */
      const bx0 = Math.max(0, f.minx - 1), by0 = Math.max(0, f.miny - 1);
      const bx1 = Math.min(w - 1, f.maxx + 1), by1 = Math.min(h - 1, f.maxy + 1);
      const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
      const out = new ImageData(bw, bh), od = out.data, mk = f.mask;
      const [cr, cg, cb] = hexToRgb(color);
      for (let yy = by0; yy <= by1; yy++) {
        for (let xx = bx0; xx <= bx1; xx++) {
          const i = yy * w + xx;
          const on = mk[i] || (xx > 0 && mk[i - 1]) || (xx < w - 1 && mk[i + 1]) ||
                     (yy > 0 && mk[i - w]) || (yy < h - 1 && mk[i + w]);
          if (!on) continue;
          const o = ((yy - by0) * bw + (xx - bx0)) * 4;
          od[o] = cr; od[o + 1] = cg; od[o + 2] = cb; od[o + 3] = 255;
        }
      }
      const cv = document.createElement('canvas');
      cv.width = bw; cv.height = bh;
      cv.getContext('2d').putImageData(out, 0, 0);
      const id = CM.Assets.addCanvas(cv);
      return CM.mk.fill(id, color, x, y, bx0 / FILL_K, by0 / FILL_K, bw / FILL_K, bh / FILL_K);
    },

    /* does the eraser circle (card units) overlap this fill's box? */
    overlaps(el, x, y, r) {
      return !(x + r < el.bx || x - r > el.bx + el.bw || y + r < el.by || y - r > el.by + el.bh);
    },

    /* punch a transparent hole in the fill; `touched` remembers fills already
       copied during this eraser gesture so undo still has the original pixels */
    erase(el, x, y, r, touched) {
      if (!CM.Fill.overlaps(el, x, y, r)) return false;
      if (touched && !touched.has(el.id)) {
        const id = CM.Assets.cloneToCanvas(el.img);
        if (!id) return false;
        el.img = id;
        touched.add(el.id);
      }
      const cv = CM.Assets.img(el.img);
      if (!(cv instanceof HTMLCanvasElement)) return false;
      const c = cv.getContext('2d');
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc((x - el.bx) * FILL_K, (y - el.by) * FILL_K, r * FILL_K, 0, Math.PI * 2);
      c.fill();
      c.restore();
      CM.Assets.touch(el.img);
      return true;
    }
  };

})(window.CM);
