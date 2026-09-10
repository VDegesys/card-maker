/* ============================================================
   pdf.js — builds a one-page PDF around a single JPEG image.

   No library: a PDF can carry JPEG bytes verbatim as a
   /DCTDecode image XObject, so the whole file is six small
   objects plus the image stream.
   ============================================================ */
'use strict';
(function (CM) {

  const enc = new TextEncoder();

  function pad10(n) { return String(n).padStart(10, '0'); }

  function pdfDate(d) {
    const p = n => String(n).padStart(2, '0');
    return 'D:' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
      p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  /* PDF literal strings: escape what would otherwise end the string early */
  function pdfStr(s) {
    return '(' + String(s).replace(/[\\()]/g, m => '\\' + m).replace(/[\r\n]/g, ' ') + ')';
  }

  /**
   * @param {Uint8Array} jpeg  raw JPEG bytes
   * @param {number} pxW,pxH   image pixel size
   * @param {number} ptW,ptH   page size in PDF points (1/72in)
   * @param {string} title     document title
   * @returns {Blob}           application/pdf
   */
  function jpegToPdf(jpeg, pxW, pxH, ptW, ptH, title) {
    const parts = [];
    let len = 0;
    const put = data => {
      const u = typeof data === 'string' ? enc.encode(data) : data;
      parts.push(u); len += u.length;
    };

    const offsets = [];
    const obj = (n, dict, stream) => {
      offsets[n] = len;
      put(n + ' 0 obj\n' + dict + '\n');
      if (stream != null) { put('stream\n'); put(stream); put('\nendstream\n'); }
      put('endobj\n');
    };

    put('%PDF-1.4\n');
    put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));   // marks the file as binary

    /* stretch the image across the whole page */
    const content = 'q ' + ptW.toFixed(2) + ' 0 0 ' + ptH.toFixed(2) + ' 0 0 cm /Im0 Do Q';

    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + ptW.toFixed(2) + ' ' + ptH.toFixed(2) + ']' +
      ' /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    obj(4, '<< /Type /XObject /Subtype /Image /Width ' + pxW + ' /Height ' + pxH +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>', jpeg);
    obj(5, '<< /Length ' + enc.encode(content).length + ' >>', content);
    obj(6, '<< /Title ' + pdfStr(title || 'Card') + ' /Producer (Card Maker)' +
      ' /Creator (Card Maker) /CreationDate ' + pdfStr(pdfDate(new Date())) + ' >>');

    const startxref = len;
    const N = 7;                                   // objects 0..6
    let xref = 'xref\n0 ' + N + '\n0000000000 65535 f \n';
    for (let i = 1; i < N; i++) xref += pad10(offsets[i]) + ' 00000 n \n';
    put(xref);
    put('trailer\n<< /Size ' + N + ' /Root 1 0 R /Info 6 0 R >>\nstartxref\n' + startxref + '\n%%EOF\n');

    return new Blob(parts, { type: 'application/pdf' });
  }

  /** Turn a finished sheet canvas into a print-ready single-page PDF.
      `size` is a paper-size id or an object with ptW / ptH in PDF points. */
  CM.canvasToPdf = function (canvas, size, title) {
    const ps = (size && typeof size === 'object') ? size : (CM.PAPER_SIZES[size] || CM.PAPER_SIZES.letter);
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (!blob) return reject(new Error('Could not encode the card image.'));
        blob.arrayBuffer().then(buf => {
          try {
            resolve(jpegToPdf(new Uint8Array(buf), canvas.width, canvas.height, ps.ptW, ps.ptH, title));
          } catch (e) { reject(e); }
        }, reject);
      }, 'image/jpeg', 0.95);
    });
  };

  CM.jpegToPdf = jpegToPdf;

})(window.CM);
