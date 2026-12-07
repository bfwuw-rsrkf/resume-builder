/* engine.js — a tiny layout engine on top of jsPDF.
 *
 * Draws real, selectable text (so PDFs stay ATS-friendly), wraps it, paginates,
 * and supports clickable links. Units are PDF points (1pt = 1/72 inch).
 */
(function (root) {
  'use strict';

  /* ---------------------------------------------------------------- text */

  // Characters the built-in PDF fonts (WinAnsi / Latin-1) can draw.
  const WIN_EXTRA = new Set([
    0x20AC, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160,
    0x2039, 0x0152, 0x017D, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014,
    0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0x017E, 0x0178
  ]);
  const supported = (c) => (c >= 0x20 && c <= 0x7E) || (c >= 0xA0 && c <= 0xFF) || WIN_EXTRA.has(c);

  const REPLACEMENTS = { '→': '->', '←': '<-', '−': '-', '‑': '-', '‐': '-', '′': "'", '″': '"' };

  let report = null; // { unsupported:Set, simplified:Set } for the render in progress
  function setReport(r) { report = r; }

  function clean(input) {
    if (input == null) return '';
    const s = String(input).normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
    let out = '';
    for (const ch of s) {
      const code = ch.codePointAt(0);
      if (ch === '\n') { out += ch; continue; }
      if (REPLACEMENTS[ch] !== undefined) { out += REPLACEMENTS[ch]; continue; }
      if (supported(code)) { out += ch; continue; }
      if (code === 0x200B || code === 0x200C || code === 0x200D || code === 0xFEFF || code === 0xFE0F) continue;
      // Try dropping accents (ğ -> g, ş -> s ...)
      const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
      if (base && base !== ch && [...base].every((c) => supported(c.codePointAt(0)))) {
        out += base;
        if (report) report.simplified.add(ch);
        continue;
      }
      out += '?';
      if (report) report.unsupported.add(ch);
    }
    return out;
  }

  /* -------------------------------------------------------------- colour */

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    const n = m ? parseInt(m[1], 16) : 0x1f4e9c;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
  function luminance(rgb) {
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }
  // Text colour that is readable on top of `bg`.
  const readableOn = (bg) => (luminance(bg) > 0.45 ? [24, 24, 27] : [255, 255, 255]);

  /* ---------------------------------------------------------------- flow */

  /**
   * A Flow writes content top-to-bottom inside a rectangle and adds pages
   * when it runs out of room. Two flows can share one document (sidebar
   * layouts): each remembers its own current page.
   *
   * Text styles are plain objects: { font, weight, size, color, lh, charSpace }
   */
  class Flow {
    constructor(pdf, o) {
      this.pdf = pdf;
      this.x = o.x;
      this.w = o.width;
      this.top = o.top;
      this.bottom = o.bottom;
      this.y = o.y != null ? o.y : o.top;
      this.page = o.page || 1;
      this.onNewPage = o.onNewPage || null;
    }

    apply(st) {
      const p = this.pdf;
      p.setFont(st.font, st.weight || 'normal');
      p.setFontSize(st.size);
      p.setTextColor(st.color[0], st.color[1], st.color[2]);
      if (p.setCharSpace) p.setCharSpace(st.charSpace || 0);
    }

    width(str, st) {
      this.apply(st);
      const w = this.pdf.getTextWidth(clean(str));
      if (this.pdf.setCharSpace) this.pdf.setCharSpace(0);
      return w;
    }

    newPage() {
      const total = this.pdf.getNumberOfPages();
      if (this.page >= total) {
        this.pdf.addPage();
        this.page = this.pdf.getNumberOfPages();
        if (this.onNewPage) this.onNewPage(this.page);
      } else {
        this.page += 1;
      }
      this.y = this.top;
    }

    ensure(h) {
      if (this.y + h > this.bottom + 0.5 && this.y > this.top + 1) this.newPage();
    }

    space(h) { this.y += h; }

    /* Break styled segments into lines.
       segs: [{ t: 'text', st: style, url?: '...', raw?: true }]
       raw: keep the text exactly as given (no space collapsing, never split) */
    layout(segs, o = {}) {
      const width = o.width != null ? o.width : this.w - (o.indent || 0);
      const hang = o.hang || 0;
      const lines = [];
      let cur = { runs: [], w: 0, size: 0, lh: 0 };
      let maxW = width;

      const trim = (ln) => {
        const last = ln.runs[ln.runs.length - 1];
        if (!last) return;
        const t = last.text.replace(/ +$/, '');
        if (t !== last.text) {
          this.apply(last.st);
          const removed = this.pdf.getTextWidth(last.text.slice(t.length));
          last.text = t;
          ln.w -= removed;
        }
      };
      const push = () => { trim(cur); lines.push(cur); cur = { runs: [], w: 0, size: 0, lh: 0 }; maxW = width - hang; };
      const place = (word, wordW, seg) => {
        const st = seg.st;
        const last = cur.runs[cur.runs.length - 1];
        if (last && last.seg === seg) last.text += word;
        else cur.runs.push({ text: word, st, url: seg.url, seg });
        cur.w += wordW;
        cur.size = Math.max(cur.size, st.size);
        cur.lh = Math.max(cur.lh, st.size * (st.lh || 1.3));
      };

      for (const seg of segs) {
        if (!seg || seg.t == null || seg.t === '') continue;
        const st = seg.st;
        this.apply(st);
        const spaceW = this.pdf.getTextWidth(' ');
        const tokens = seg.raw ? [clean(seg.t)] : clean(seg.t).split(/(\n|[ \t]+)/).filter((t) => t !== '');
        for (const tok of tokens) {
          if (!seg.raw && tok === '\n') {
            cur.lh = Math.max(cur.lh, st.size * (st.lh || 1.3));
            cur.size = Math.max(cur.size, st.size);
            push();
            continue;
          }
          if (!seg.raw && /^[ \t]+$/.test(tok)) {
            if (!cur.runs.length) continue;
            const last = cur.runs[cur.runs.length - 1];
            last.text += ' ';
            cur.w += spaceW;
            continue;
          }
          this.apply(st);
          let w = this.pdf.getTextWidth(tok);
          if (cur.runs.length && cur.w + w > maxW + 0.01) push();
          if (w > maxW) {
            // very long word (e.g. a URL): break it by characters
            let piece = '';
            for (const ch of tok) {
              const cw = this.pdf.getTextWidth(piece + ch);
              if (cw > maxW && piece) { place(piece, this.pdf.getTextWidth(piece), seg); push(); piece = ch; }
              else piece += ch;
            }
            if (piece) place(piece, this.pdf.getTextWidth(piece), seg);
            continue;
          }
          place(tok, w, seg);
        }
      }
      if (cur.runs.length || !lines.length) push();
      if (lines.length === 1 && !lines[0].runs.length) return { lines: [], hang, width };
      return { lines, hang, width };
    }

    height(L) { return L.lines.reduce((s, l) => s + l.lh, 0); }

    /* Draw a layout. o.right = { t, st } draws right-aligned text on line 1. */
    draw(L, o = {}) {
      const x0 = this.x + (o.indent || 0);
      for (let i = 0; i < L.lines.length; i++) {
        const ln = L.lines[i];
        let lh = ln.lh;
        if (i === 0 && o.right) lh = Math.max(lh, o.right.st.size * (o.right.st.lh || 1.3));
        this.ensure(lh);
        this.pdf.setPage(this.page);
        const size = ln.size || (o.right ? o.right.st.size : 10);
        const base = this.y + (lh - size) / 2 + size * 0.8;
        let x = x0 + (i > 0 ? L.hang : 0);
        if (o.align === 'center') x = x0 + (L.width - ln.w) / 2;
        else if (o.align === 'right') x = x0 + L.width - ln.w;
        for (const r of ln.runs) {
          this.apply(r.st);
          const rw = this.pdf.getTextWidth(r.text);
          if (r.url) this.pdf.textWithLink(r.text, x, base, { url: r.url });
          else this.pdf.text(r.text, x, base);
          x += rw;
        }
        if (i === 0 && o.right) {
          this.apply(o.right.st);
          this.pdf.text(clean(o.right.t), this.x + this.w, base, { align: 'right' });
        }
        if (this.pdf.setCharSpace) this.pdf.setCharSpace(0);
        this.y += lh;
      }
    }

    rich(segs, o = {}) { this.draw(this.layout(segs, o), o); }

    text(str, st, o = {}) { this.rich([{ t: str, st }], o); }

    /* Left segments + right-aligned text on the first line (title | dates). */
    row(segs, right, rightSt, o = {}) {
      const rt = clean(right);
      let rw = 0;
      if (rt) { this.apply(rightSt); rw = this.pdf.getTextWidth(rt) + 12; }
      const L = this.layout(segs, { width: this.w - (o.indent || 0) - rw, hang: o.hang });
      if (!L.lines.length && !rt) return;
      if (!L.lines.length) L.lines.push({ runs: [], w: 0, size: rightSt.size, lh: rightSt.size * (rightSt.lh || 1.3) });
      const need = L.lines[0].lh + (L.lines[1] ? L.lines[1].lh : 0);
      this.ensure(Math.max(need, o.keep || 0));
      this.draw(L, { indent: o.indent, right: rt ? { t: rt, st: rightSt } : null });
    }

    /* Bulleted list. kind: 'dot' | 'dash' | 'square' */
    bullets(items, st, o = {}) {
      const ind = o.indent != null ? o.indent : st.size * 1.25;
      const kind = o.kind || 'dot';
      const gap = o.gap != null ? o.gap : st.size * 0.22;
      const mc = o.markerColor || st.color;
      for (const it of items) {
        const L = this.layout([{ t: it, st }], { width: this.w - ind });
        if (!L.lines.length) continue;
        const first = L.lines[0];
        this.ensure(first.lh + (L.lines[1] ? L.lines[1].lh : 0));
        this.pdf.setPage(this.page);
        const base = this.y + (first.lh - first.size) / 2 + first.size * 0.8;
        const mx = this.x + ind * 0.38;
        if (kind === 'dot') {
          this.pdf.setFillColor(mc[0], mc[1], mc[2]);
          this.pdf.circle(mx, base - first.size * 0.27, first.size * 0.1, 'F');
        } else if (kind === 'square') {
          this.pdf.setFillColor(mc[0], mc[1], mc[2]);
          const s = first.size * 0.22;
          this.pdf.rect(mx - s / 2, base - first.size * 0.27 - s / 2, s, s, 'F');
        } else if (kind === 'dash') {
          this.apply(Object.assign({}, st, { color: mc }));
          this.pdf.text('-', this.x + ind * 0.1, base);
        }
        this.draw(L, { indent: ind });
        this.y += gap;
      }
    }

    hr(color, lw, o = {}) {
      this.ensure((lw || 0.6) + 1);
      this.pdf.setPage(this.page);
      this.pdf.setDrawColor(color[0], color[1], color[2]);
      this.pdf.setLineWidth(lw || 0.6);
      if (o.dash && this.pdf.setLineDashPattern) this.pdf.setLineDashPattern(o.dash, 0);
      const x1 = this.x + (o.inset || 0);
      this.pdf.line(x1, this.y, this.x + this.w, this.y);
      if (o.dash && this.pdf.setLineDashPattern) this.pdf.setLineDashPattern([], 0);
      this.y += lw || 0.6;
    }
  }

  root.ResumeEngine = { Flow, clean, setReport, hexToRgb, mix, luminance, readableOn };
})(typeof window !== 'undefined' ? window : globalThis);
