/* ============================================================
   ai.js — Gemini: magic pictures + message ideas
   The API key lives only in this browser's localStorage.
   ============================================================ */
'use strict';
(function (CM) {

  const LS_KEY = 'cm_gk';
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

  const IMAGE_MODELS = ['gemini-3.1-flash-image', 'gemini-2.5-flash-image', 'gemini-3-pro-image'];
  const TEXT_MODELS = ['gemini-3.6-flash', 'gemini-flash-latest', 'gemini-3.5-flash'];

  const SAFETY = [
    { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_LOW_AND_ABOVE' },
    { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_LOW_AND_ABOVE' },
    { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_LOW_AND_ABOVE' },
    { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_LOW_AND_ABOVE' }
  ];

  /* ---------------- key ---------------- */
  function b64e(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(s) {
    try {
      s = s.replace(/-/g, '+').replace(/_/g, '/');
      while (s.length % 4) s += '=';
      return decodeURIComponent(escape(atob(s)));
    } catch (e) { return ''; }
  }

  const Key = {
    get() {
      try { const v = localStorage.getItem(LS_KEY); return v ? b64d(v) : ''; } catch (e) { return ''; }
    },
    set(k) { try { localStorage.setItem(LS_KEY, b64e(k.trim())); } catch (e) { } },
    clear() { try { localStorage.removeItem(LS_KEY); } catch (e) { } },
    has() { return !!Key.get(); },
    /* consume a "#setup=<key>" bookmark link, then scrub it from the address bar */
    consumeSetupLink() {
      const h = location.hash || '';
      const m = h.match(/[#&]setup=([^&]+)/);
      if (!m) return false;
      let raw = decodeURIComponent(m[1]);
      const dec = b64d(raw);
      const val = /^[A-Za-z0-9._\-]{20,}$/.test(dec) ? dec : raw;
      if (!val || val.length < 20) return false;
      Key.set(val);
      history.replaceState(null, '', location.pathname + location.search);
      return true;
    },
    makeSetupLink(k) { return location.origin + location.pathname + '#setup=' + b64e(k); }
  };

  /* ---------------- transport ---------------- */
  async function call(model, body, timeoutMs) {
    const key = Key.get();
    if (!key) throw tagged('NOKEY', 'No API key on this device yet.');
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs || 120000);
    let res;
    try {
      res = await fetch(BASE + model + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: ctl.signal
      });
    } catch (e) {
      clearTimeout(timer);
      throw tagged(e.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK',
        e.name === 'AbortError' ? 'That took too long.' : 'Could not reach Google.');
    }
    clearTimeout(timer);

    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) { }

    if (!res.ok) {
      const msg = (json && json.error && json.error.message) || text.slice(0, 400) || ('HTTP ' + res.status);
      const status = (json && json.error && json.error.status) || '';
      let code = 'HTTP' + res.status;
      if (res.status === 429) code = 'QUOTA';
      else if (res.status === 400 && /API key not valid|API_KEY_INVALID/i.test(msg)) code = 'BADKEY';
      else if (res.status === 403) code = 'FORBIDDEN';
      else if (res.status === 404) code = 'NOMODEL';
      else if (res.status === 400) code = 'BADREQ';
      throw tagged(code, msg, status);
    }
    return json;
  }

  function tagged(code, message, status) {
    const e = new Error(message);
    e.code = code; e.status = status || '';
    return e;
  }

  function friendly(err) {
    switch (err && err.code) {
      case 'NOKEY': return 'Magic Pictures are not switched on for this device yet. A grown-up can turn them on with the ⚙️ button.';
      case 'QUOTA': return 'The magic picture machine has run out of turns for now. A grown-up needs to switch on billing for the Google project (image models have no free tier).';
      case 'BADKEY': return 'That API key is not working. A grown-up can paste a new one with the ⚙️ button.';
      case 'FORBIDDEN': return 'Google said no to that key. A grown-up should check the key\'s permissions.';
      case 'NOMODEL': return 'The picture model is not available for this key right now.';
      case 'SAFETY': return 'Let\'s try a different idea! That one did not work. 🌈';
      case 'NOIMAGE': return 'Hmm, no picture came back. Try describing it a different way!';
      case 'TIMEOUT': return 'That took too long. Let\'s try again!';
      case 'NETWORK': return 'Could not reach the internet. Check the wifi and try again.';
      default: return 'Something went wobbly. Try again in a moment!';
    }
  }

  /* ---------------- prompts ---------------- */
  const STICKER_STYLE =
    'Bright, cheerful children\'s picture-book sticker illustration. Cute, friendly and wholesome, suitable for a 9 year old\'s birthday card. ' +
    'Flat vivid colours, thick clean outlines, simple bold shapes. The subject is centred and complete. ' +
    'The background must be a plain solid pure white (#FFFFFF) with nothing on it at all. ' +
    'No text, no words, no letters, no numbers, no logos, no watermark, no frame, no border, no drop shadow.';

  const SCENE_STYLE =
    'Bright, cheerful children\'s picture-book illustration filling the whole frame edge to edge. ' +
    'Cute, friendly and wholesome, suitable for a 9 year old\'s birthday card. Vivid colours, soft simple shapes, ' +
    'gentle depth so it works as a card background. No text, no words, no letters, no numbers, no watermark, no frame, no border.';

  async function generateImage(userPrompt, kind) {
    const scene = kind === 'scene';
    const body = {
      contents: [{
        role: 'user',
        parts: [{ text: (scene ? SCENE_STYLE : STICKER_STYLE) + '\n\nDraw this: ' + userPrompt }]
      }],
      generationConfig: {
        responseModalities: ['IMAGE'],
        imageConfig: { aspectRatio: scene ? '2:3' : '1:1' }
      },
      safetySettings: SAFETY
    };

    let lastErr = null;
    for (const model of IMAGE_MODELS) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const payload = attempt === 0 ? body : stripUnsupported(body);
          const json = await call(model, payload, 150000);
          const img = pickImage(json);
          if (img) return { dataURL: img, model };
          if (blockedBySafety(json)) throw tagged('SAFETY', 'Blocked by safety filters.');
          throw tagged('NOIMAGE', 'No image part in the response.');
        } catch (e) {
          lastErr = e;
          if (e.code === 'BADREQ' && attempt === 0) continue;         // retry with a simpler request
          if (e.code === 'SAFETY' || e.code === 'NOKEY' || e.code === 'BADKEY') throw e;
          break;                                                      // try the next model
        }
      }
    }
    throw lastErr || tagged('NOIMAGE', 'No image.');
  }

  function stripUnsupported(body) {
    const b = JSON.parse(JSON.stringify(body));
    delete b.safetySettings;
    if (b.generationConfig) delete b.generationConfig.imageConfig;
    return b;
  }

  function pickImage(json) {
    const cands = (json && json.candidates) || [];
    for (const c of cands) {
      const parts = (c.content && c.content.parts) || [];
      for (const p of parts) {
        const d = p.inlineData || p.inline_data;
        if (d && d.data) return 'data:' + (d.mimeType || d.mime_type || 'image/png') + ';base64,' + d.data;
      }
    }
    return null;
  }

  function blockedBySafety(json) {
    if (json && json.promptFeedback && json.promptFeedback.blockReason) return true;
    const c = json && json.candidates && json.candidates[0];
    return !!(c && /SAFETY|PROHIBITED|BLOCK/i.test(c.finishReason || ''));
  }

  /* ---------------- message ideas (works on the free tier) ---------------- */
  async function messageIdeas(who, tone) {
    const target = (who || 'someone special').slice(0, 60);
    const prompt =
      'You are helping a 9 year old write a birthday card. Write 5 short birthday card messages for ' + target + '. ' +
      'Tone: ' + tone + '. Each message must be 4 to 14 words, warm, age appropriate, and easy for a child to copy out. ' +
      'Return ONLY a JSON array of 5 strings, nothing else.';

    let lastErr = null;
    for (const model of TEXT_MODELS) {
      try {
        const json = await call(model, {
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 1.1, responseMimeType: 'application/json' },
          safetySettings: SAFETY
        }, 45000);
        const txt = textOf(json);
        const arr = parseList(txt);
        if (arr.length) return arr;
        lastErr = tagged('NOIMAGE', 'Empty reply.');
      } catch (e) {
        lastErr = e;
        if (e.code === 'NOKEY' || e.code === 'BADKEY') throw e;
      }
    }
    throw lastErr || tagged('NOIMAGE', 'No ideas.');
  }

  function textOf(json) {
    const parts = (((json || {}).candidates || [])[0] || {}).content;
    if (!parts || !parts.parts) return '';
    return parts.parts.map(p => p.text || '').join('').trim();
  }

  function parseList(txt) {
    if (!txt) return [];
    try {
      const j = JSON.parse(txt);
      if (Array.isArray(j)) return j.filter(x => typeof x === 'string').slice(0, 6);
      if (j && Array.isArray(j.messages)) return j.messages.slice(0, 6);
    } catch (e) { }
    const m = txt.match(/\[[\s\S]*\]/);
    if (m) { try { const j = JSON.parse(m[0]); if (Array.isArray(j)) return j.slice(0, 6); } catch (e) { } }
    return txt.split('\n').map(s => s.replace(/^[\s\-\*\d\.\)"']+/, '').replace(/["',]+$/, '').trim())
      .filter(s => s.length > 4 && s.length < 140).slice(0, 5);
  }

  /* ---------------- white-background cutout ----------------
     Flood fills inwards from every edge, so white *inside* the
     drawing (eyes, highlights) is kept. */
  function cutout(dataURL, tolerance) {
    return new Promise(resolve => {
      const im = new Image();
      im.onload = () => {
        try {
          const w = im.naturalWidth, h = im.naturalHeight;
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          const c = cv.getContext('2d', { willReadFrequently: true });
          c.drawImage(im, 0, 0);
          const id = c.getImageData(0, 0, w, h);
          const d = id.data;
          const tol = tolerance == null ? 30 : tolerance;
          const seen = new Uint8Array(w * h);
          const stack = [];

          const isBg = i => {
            const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
            const mn = Math.min(r, g, b);
            return mn >= 255 - tol && (Math.max(r, g, b) - mn) <= 14;
          };
          const push = i => { if (!seen[i] && isBg(i)) { seen[i] = 1; stack.push(i); } };

          for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
          for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }

          while (stack.length) {
            const i = stack.pop();
            d[i * 4 + 3] = 0;
            const x = i % w, y = (i / w) | 0;
            if (x > 0) push(i - 1);
            if (x < w - 1) push(i + 1);
            if (y > 0) push(i - w);
            if (y < h - 1) push(i + w);
          }

          /* soften the cut edge a little so it does not look pixelated */
          const out = new Uint8ClampedArray(d);
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const i = y * w + x;
              if (d[i * 4 + 3] === 0) continue;
              let clear = 0;
              if (d[(i - 1) * 4 + 3] === 0) clear++;
              if (d[(i + 1) * 4 + 3] === 0) clear++;
              if (d[(i - w) * 4 + 3] === 0) clear++;
              if (d[(i + w) * 4 + 3] === 0) clear++;
              if (clear) out[i * 4 + 3] = 255 - clear * 46;
            }
          }
          id.data.set(out);
          c.putImageData(id, 0, 0);

          /* crop to what is left */
          resolve(cropTransparent(cv) || dataURL);
        } catch (e) { resolve(dataURL); }
      };
      im.onerror = () => resolve(dataURL);
      im.src = dataURL;
    });
  }

  function cropTransparent(cv) {
    const w = cv.width, h = cv.height;
    const c = cv.getContext('2d', { willReadFrequently: true });
    const d = c.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (d[(y * w + x) * 4 + 3] > 12) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
    if (x1 < 0) return null;
    const pad = Math.round(Math.max(w, h) * 0.015);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
    x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    if (cw < 8 || ch < 8) return null;
    const out = document.createElement('canvas');
    out.width = cw; out.height = ch;
    out.getContext('2d').drawImage(cv, x0, y0, cw, ch, 0, 0, cw, ch);
    return out.toDataURL('image/png');
  }

  CM.AI = { Key, generateImage, messageIdeas, cutout, friendly };

})(window.CM);
