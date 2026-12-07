/* templates.js — the resume templates.
 *
 * Each template is a function that receives a context { pdf, data, base, k, accent, ... }
 * and draws the whole resume with the layout engine. To add a template, write one
 * more function and register it in TEMPLATES at the bottom of this file.
 */
(function (root) {
  'use strict';

  const E = root.ResumeEngine;
  const { Flow, mix, readableOn, luminance, clean } = E;

  const INK = [24, 24, 27];
  const MUTED = [98, 102, 110];
  const HAIR = [208, 211, 217];
  const wideSep = (ch) => '   ' + ch + '   '; // used with raw:true segments so the spaces are kept
  const BLACK = [0, 0, 0];
  const WHITE = [255, 255, 255];

  const TITLES = {
    summary: 'Summary', skills: 'Skills', experience: 'Experience', projects: 'Projects',
    education: 'Education', certificates: 'Certificates', languages: 'Languages',
    activities: 'Activities & Volunteering'
  };

  /* ------------------------------------------------------- data preparation */

  const str = (v) => (v == null ? '' : String(v)).trim();
  const hasAny = (o) => Object.values(o).some((v) => str(v));
  const bulletLines = (v) =>
    str(v).split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•–—]|\d+[.)])\s+/, '').trim()).filter(Boolean);
  const normUrl = (u) => {
    u = str(u);
    if (!u) return '';
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    return 'https://' + u.replace(/^\/+/, '');
  };
  const shortUrl = (u) => str(u).replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

  /** Turn the raw form state into clean, render-ready data (blank rows dropped). */
  function prepare(state) {
    const p = state.profile || {};
    const d = state.data || {};
    const enabled = state.enabled || {};

    const contact = [];
    if (str(p.email)) contact.push({ t: str(p.email), url: 'mailto:' + str(p.email) });
    if (str(p.phone)) contact.push({ t: str(p.phone), url: 'tel:' + str(p.phone).replace(/[^\d+]/g, '') });
    if (str(p.location)) contact.push({ t: str(p.location) });
    (state.links || []).forEach((l) => {
      const url = normUrl(l && l.url);
      if (url) contact.push({ t: shortUrl(url), url });
    });

    const sections = {};
    const put = (id, value, ok) => { if (enabled[id] && ok) sections[id] = value; };
    const rows = (id, map, keep) => {
      const items = (d[id] || []).filter(hasAny).map(map).filter(keep || (() => true));
      put(id, items, items.length > 0);
    };

    put('summary', str(d.summary), !!str(d.summary));
    rows('skills',
      (r) => ({ category: str(r.category), items: str(r.items).split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean) }),
      (r) => r.items.length > 0);
    rows('experience', (r) => ({
      role: str(r.role), company: str(r.company), location: str(r.location), dates: str(r.dates), bullets: bulletLines(r.bullets)
    }));
    rows('projects', (r) => ({
      name: str(r.name), link: str(r.link), tech: str(r.tech), bullets: bulletLines(r.bullets)
    }));
    rows('education', (r) => ({
      school: str(r.school), degree: str(r.degree), dates: str(r.dates), details: bulletLines(r.details)
    }));
    rows('certificates', (r) => ({ name: str(r.name), issuer: str(r.issuer), year: str(r.year) }));
    rows('languages', (r) => ({ language: str(r.language), level: str(r.level) }));
    rows('activities', (r) => ({
      title: str(r.title), org: str(r.org), dates: str(r.dates), bullets: bulletLines(r.bullets)
    }));

    return { name: str(p.fullName), headline: str(p.headline), contact, sections };
  }

  /* ---------------------------------------------------------------- helpers */

  function makeStyles(font, base, ink, muted, accent) {
    const b = (o) => Object.assign({ font, weight: 'normal', size: base, color: ink, lh: 1.34 }, o);
    return {
      body: b(),
      bold: b({ weight: 'bold' }),
      italic: b({ weight: 'italic' }),
      muted: b({ color: muted }),
      mutedItalic: b({ color: muted, weight: 'italic' }),
      small: b({ size: base - 1, color: muted }),
      link: b({ size: base - 1, color: accent }),
      accent: b({ color: accent }),
      accentBold: b({ weight: 'bold', color: accent })
    };
  }

  /** Pack contact items into lines that fit `width`, separated by `sep`. */
  function contactLines(f, items, st, linkSt, sepSt, sep, width) {
    const lines = [];
    let cur = [];
    let w = 0;
    const sepW = f.width(sep, sepSt);
    items.forEach((it) => {
      const iw = f.width(it.t, st);
      if (cur.length && w + sepW + iw > width) { lines.push(cur); cur = []; w = 0; }
      if (cur.length) { cur.push({ t: sep, st: sepSt, raw: true }); w += sepW; }
      cur.push({ t: it.t, st: it.url ? linkSt : st, url: it.url });
      w += iw;
    });
    if (cur.length) lines.push(cur);
    return lines;
  }

  /** Section renderers shared by the single-column templates. */
  function makeRenderers(f, s, cfg) {
    const bl = (list) => {
      if (list && list.length) f.bullets(list, s.body, { kind: cfg.bullet, markerColor: cfg.marker, gap: cfg.bulletGap });
    };
    const dateSt = cfg.dateSt || s.small;
    const lineH = (st) => st.size * (st.lh || 1.3);

    const jobLike = (items, map) => {
      items.forEach((it, i) => {
        const m = map(it);
        const title = m.title || m.org;
        const sub = (m.title ? [m.org, m.loc] : [m.loc]).filter(Boolean).join(' · ');
        const keep = lineH(s.bold) + (sub ? lineH(s.body) : 0) + (m.bullets[0] ? lineH(s.body) : 0);
        f.row([{ t: title, st: s.bold }], m.dates, dateSt, { keep });
        if (sub) f.text(sub, cfg.subSt || s.mutedItalic);
        f.space(cfg.afterHead);
        bl(m.bullets);
        if (i < items.length - 1) f.space(cfg.entryGap);
      });
    };

    return {
      summary: (text) => f.text(text, s.body),
      experience: (items) => jobLike(items, (it) => ({ title: it.role, org: it.company, loc: it.location, dates: it.dates, bullets: it.bullets })),
      activities: (items) => jobLike(items, (it) => ({ title: it.title, org: it.org, loc: '', dates: it.dates, bullets: it.bullets })),
      projects: (items) => items.forEach((it, i) => {
        const segs = [{ t: it.name || 'Project', st: s.bold }];
        if (it.link) segs.push({ t: '   ', st: s.small, raw: true });
        if (it.link) segs.push({ t: shortUrl(it.link), st: s.link, url: normUrl(it.link) });
        f.row(segs, '', s.small, { keep: lineH(s.bold) + (it.tech ? lineH(s.body) : 0) + (it.bullets[0] ? lineH(s.body) : 0) });
        if (it.tech) f.text(it.tech, cfg.subSt || s.mutedItalic);
        f.space(cfg.afterHead);
        bl(it.bullets);
        if (i < items.length - 1) f.space(cfg.entryGap);
      }),
      education: (items) => items.forEach((it, i) => {
        const keep = lineH(s.bold) + (it.school && it.degree ? lineH(s.body) : 0) + (it.details[0] ? lineH(s.body) : 0);
        f.row([{ t: it.school || it.degree, st: s.bold }], it.dates, dateSt, { keep });
        if (it.school && it.degree) f.text(it.degree, s.body);
        f.space(cfg.afterHead);
        bl(it.details);
        if (i < items.length - 1) f.space(cfg.entryGap);
      }),
      skills: (groups) => groups.forEach((g) => {
        const val = g.items.join(', ');
        if (g.category) {
          const lab = g.category + ': ';
          f.rich([{ t: lab, st: s.bold }, { t: val, st: s.body }], { hang: f.width(lab, s.bold) });
        } else f.text(val, s.body);
        f.space(cfg.skillGap);
      }),
      certificates: (items) => items.forEach((it) => {
        const segs = [{ t: it.name, st: s.bold }];
        if (it.issuer) segs.push({ t: ' · ' + it.issuer, st: s.muted });
        f.row(segs, it.year, dateSt);
        f.space(cfg.skillGap);
      }),
      languages: (items) => {
        const segs = [];
        items.forEach((it, i) => {
          if (i) segs.push({ t: wideSep('|'), st: s.muted, raw: true });
          segs.push({ t: it.language, st: s.bold });
          if (it.level) segs.push({ t: ' (' + it.level + ')', st: s.body });
        });
        f.rich(segs);
      }
    };
  }

  /* ----------------------------------------------- single column templates */

  /** Shared body for Classic and Terminal. */
  function singleColumn(ctx, th) {
    const { pdf, data, base, k, pageW, pageH } = ctx;
    const sp = (n) => n * k;
    const m = th.margin;
    const s = makeStyles(th.font, th.base, INK, MUTED, ctx.accentText);
    const f = new Flow(pdf, { x: m, width: pageW - 2 * m, top: m - 4, bottom: pageH - m });
    th.header(f, s, data, ctx);

    const cfg = {
      bullet: th.bullet, marker: th.marker, bulletGap: sp(1.6), entryGap: sp(7), afterHead: sp(1.5), skillGap: sp(2),
      dateSt: th.dateSt || s.small, subSt: th.subSt
    };
    const R = makeRenderers(f, s, cfg);
    th.order.forEach((id) => {
      const items = data.sections[id];
      if (!items) return;
      f.space(sp(11));
      f.ensure(sp(52));
      th.title(f, TITLES[id], sp);
      R[id](items);
    });
  }

  function classic(ctx) {
    const { base, accentText: acc, k } = ctx;
    const sp = (n) => n * k;
    singleColumn(ctx, {
      font: 'helvetica', base, margin: 42, bullet: 'dot', marker: acc,
      order: ['summary', 'education', 'skills', 'experience', 'projects', 'certificates', 'languages', 'activities'],
      header(f, s, data) {
        f.text(data.name || 'Your Name', { font: 'helvetica', weight: 'bold', size: base * 2.7, color: INK, lh: 1.15 }, { align: 'center' });
        if (data.headline) { f.space(sp(2)); f.text(data.headline, Object.assign({}, s.body, { size: base * 1.2, color: acc }), { align: 'center' }); }
        if (data.contact.length) {
          f.space(sp(5));
          contactLines(f, data.contact, s.body, s.body, s.muted, wideSep('|'), f.w).forEach((segs) => f.rich(segs, { align: 'center' }));
        }
      },
      title(f, title) {
        f.text(title.toUpperCase(), { font: 'helvetica', weight: 'bold', size: base * 1.05, color: acc, lh: 1.2, charSpace: 0.9 });
        f.space(sp(1.5));
        f.hr(acc, 0.8);
        f.space(sp(5));
      }
    });
  }

  function terminal(ctx) {
    const { base, accentText: acc, k } = ctx;
    const sp = (n) => n * k;
    const mono = base * 0.9;
    singleColumn(ctx, {
      font: 'courier', base: mono, margin: 40, bullet: 'dash', marker: acc,
      order: ['summary', 'skills', 'projects', 'experience', 'education', 'certificates', 'languages', 'activities'],
      header(f, s, data) {
        const nameSt = { font: 'courier', weight: 'bold', size: base * 2, color: INK, lh: 1.2 };
        f.rich([{ t: '> ', st: Object.assign({}, nameSt, { color: acc }) }, { t: data.name || 'Your Name', st: nameSt }]);
        if (data.headline) f.text('// ' + data.headline, Object.assign({}, s.mutedItalic, { size: base * 1.05 }));
        if (data.contact.length) {
          f.space(sp(4));
          contactLines(f, data.contact, s.body, s.body, s.muted, ' | ', f.w).forEach((segs) => f.rich(segs));
        }
        f.space(sp(7));
        f.hr(MUTED, 0.6, { dash: [2, 2] });
      },
      title(f, title) {
        f.text('## ' + title.toUpperCase(), { font: 'courier', weight: 'bold', size: mono * 1.1, color: acc, lh: 1.3 });
        f.space(sp(3));
      }
    });
  }

  /* ---------------------------------------------------------------- sidebar */

  function sidebar(ctx) {
    const { pdf, data, base, k, accent, accentText, pageW, pageH } = ctx;
    const sp = (n) => n * k;
    const sbW = 190;
    const pad = 20;
    const sbBg = accent;
    const sbInk = readableOn(sbBg);
    const sbSoft = mix(sbInk, sbBg, 0.28);
    const sbLine = mix(sbInk, sbBg, 0.62);

    const decorate = (page) => {
      pdf.setPage(page);
      pdf.setFillColor(sbBg[0], sbBg[1], sbBg[2]);
      pdf.rect(0, 0, sbW, pageH, 'F');
    };
    decorate(1);

    /* ---- sidebar column ---- */
    const side = new Flow(pdf, { x: pad, width: sbW - pad * 2, top: 38, bottom: pageH - 30, onNewPage: decorate });
    const sInk = makeStyles('helvetica', base - 0.5, sbInk, sbSoft, sbInk);
    const sTitle = { font: 'helvetica', weight: 'bold', size: base - 0.5, color: sbInk, lh: 1.2, charSpace: 1 };
    const sideTitle = (t) => {
      side.space(sp(14));
      side.ensure(sp(40));
      side.text(t.toUpperCase(), sTitle);
      side.space(sp(2));
      side.hr(sbLine, 0.7);
      side.space(sp(6));
    };

    if (data.contact.length) {
      side.space(-sp(14));
      sideTitle('Contact');
      data.contact.forEach((c) => {
        side.rich([{ t: c.t, st: sInk.body, url: c.url }]);
        side.space(sp(3));
      });
    }
    const S = data.sections;
    if (S.skills) {
      sideTitle('Skills');
      S.skills.forEach((g) => {
        if (g.category) side.text(g.category, Object.assign({}, sInk.bold, { color: sbInk }));
        side.text(g.items.join(', '), sInk.body);
        side.space(sp(5));
      });
    }
    if (S.languages) {
      sideTitle('Languages');
      S.languages.forEach((l) => {
        side.rich([{ t: l.language, st: sInk.bold }, { t: l.level ? ' – ' + l.level : '', st: sInk.body }]);
        side.space(sp(2));
      });
    }
    if (S.certificates) {
      sideTitle('Certificates');
      S.certificates.forEach((c) => {
        side.ensure(sp(30));
        side.text(c.name, sInk.bold);
        const sub = [c.issuer, c.year].filter(Boolean).join(', ');
        if (sub) side.text(sub, sInk.body);
        side.space(sp(5));
      });
    }

    /* ---- main column ---- */
    const mx = sbW + 28;
    const f = new Flow(pdf, { x: mx, width: pageW - mx - 34, top: 38, bottom: pageH - 34, onNewPage: decorate });
    const s = makeStyles('helvetica', base, INK, MUTED, accentText);
    f.text(data.name || 'Your Name', { font: 'helvetica', weight: 'bold', size: base * 2.6, color: INK, lh: 1.12 });
    if (data.headline) { f.space(sp(3)); f.text(data.headline, Object.assign({}, s.accentBold, { size: base * 1.2 })); }
    f.space(sp(4));

    const cfg = { bullet: 'dot', marker: accentText, bulletGap: sp(1.6), entryGap: sp(7), afterHead: sp(1.5), skillGap: sp(2) };
    const R = makeRenderers(f, s, cfg);
    ['summary', 'experience', 'projects', 'education', 'activities'].forEach((id) => {
      if (!S[id]) return;
      f.space(sp(12));
      f.ensure(sp(52));
      f.text(TITLES[id].toUpperCase(), { font: 'helvetica', weight: 'bold', size: base * 1.05, color: accentText, lh: 1.2, charSpace: 0.9 });
      f.space(sp(1.5));
      f.hr(HAIR, 0.8);
      f.space(sp(5));
      R[id](S[id]);
    });
  }

  /* ------------------------------------------------------------------- bold */

  function bold(ctx) {
    const { pdf, data, base, k, accent, accentText, pageW, pageH } = ctx;
    const sp = (n) => n * k;
    const m = 40;
    const bandInk = readableOn(accent);
    const bandSoft = mix(bandInk, accent, 0.22);

    const f = new Flow(pdf, { x: m, width: pageW - 2 * m, top: m - 6, bottom: pageH - m });
    const nameSt = { font: 'helvetica', weight: 'bold', size: base * 3, color: bandInk, lh: 1.1 };
    const headSt = { font: 'helvetica', weight: 'normal', size: base * 1.25, color: bandInk, lh: 1.25 };
    const conSt = { font: 'helvetica', weight: 'normal', size: base - 0.5, color: bandInk, lh: 1.35 };
    const sepSt = { font: 'helvetica', weight: 'normal', size: base - 0.5, color: bandSoft, lh: 1.35 };

    const nameL = f.layout([{ t: data.name || 'Your Name', st: nameSt }]);
    const headL = data.headline ? f.layout([{ t: data.headline, st: headSt }]) : null;
    const conLines = data.contact.length ? contactLines(f, data.contact, conSt, conSt, sepSt, wideSep('\u00B7'), f.w) : [];
    const conL = conLines.map((segs) => f.layout(segs));

    const padTop = sp(36), padBottom = sp(22);
    let h = padTop + f.height(nameL) + padBottom;
    if (headL) h += sp(4) + f.height(headL);
    if (conL.length) h += sp(10) + conL.reduce((a, l) => a + f.height(l), 0);

    pdf.setFillColor(accent[0], accent[1], accent[2]);
    pdf.rect(0, 0, pageW, h, 'F');
    f.y = padTop;
    f.draw(nameL);
    if (headL) { f.space(sp(4)); f.draw(headL); }
    if (conL.length) { f.space(sp(10)); conL.forEach((l) => f.draw(l)); }
    f.y = h + sp(6);
    f.top = m - 6;

    const s = makeStyles('helvetica', base, INK, MUTED, accentText);
    const dateSt = { font: 'helvetica', weight: 'bold', size: base - 1, color: accentText, lh: 1.3 };
    const cfg = { bullet: 'square', marker: accentText, bulletGap: sp(1.8), entryGap: sp(8), afterHead: sp(1.5), skillGap: sp(2), dateSt };
    const R = makeRenderers(f, s, cfg);

    const chipSize = base - 0.5;
    const chipBg = mix(accent, WHITE, 0.87);
    const chipSt = { font: 'helvetica', weight: 'normal', size: chipSize, color: INK, lh: 1.2 };
    R.skills = (groups) => groups.forEach((g) => {
      const padX = chipSize * 0.75, padY = chipSize * 0.42, h2 = chipSize + padY * 2;
      const gapX = chipSize * 0.45, gapY = chipSize * 0.5;
      if (g.category) {
        f.ensure(sp(14) + h2);
        f.text(g.category, Object.assign({}, s.bold, { size: base - 0.5 }));
        f.space(sp(2.5));
      }
      let row = [], rowW = 0;
      const flush = () => {
        if (!row.length) return;
        f.ensure(h2);
        pdf.setPage(f.page);
        let cx = f.x;
        row.forEach((c) => {
          pdf.setFillColor(chipBg[0], chipBg[1], chipBg[2]);
          pdf.roundedRect(cx, f.y, c.w, h2, h2 / 2.6, h2 / 2.6, 'F');
          f.apply(chipSt);
          pdf.text(c.t, cx + padX, f.y + h2 / 2 + chipSize * 0.35);
          cx += c.w + gapX;
        });
        f.y += h2 + gapY;
        row = []; rowW = 0;
      };
      g.items.forEach((t) => {
        const w = f.width(t, chipSt) + padX * 2;
        if (row.length && rowW + gapX + w > f.w) flush();
        rowW += (row.length ? gapX : 0) + w;
        row.push({ t: clean(t), w });
      });
      flush();
      f.space(sp(2));
    });

    ['summary', 'experience', 'projects', 'skills', 'education', 'certificates', 'languages', 'activities'].forEach((id) => {
      const items = data.sections[id];
      if (!items) return;
      f.space(sp(11));
      f.ensure(sp(54));
      pdf.setPage(f.page);
      const size = base * 1.15;
      pdf.setFillColor(accentText[0], accentText[1], accentText[2]);
      pdf.rect(f.x, f.y + 1.5, 3.4, size + 1.5, 'F');
      f.text(TITLES[id].toUpperCase(), { font: 'helvetica', weight: 'bold', size, color: INK, lh: 1.25, charSpace: 0.8 }, { indent: 11 });
      f.space(sp(5));
      R[id](items);
    });
  }

  /* -------------------------------------------------------------- editorial */

  function editorial(ctx) {
    const { pdf, data, base, k, accentText, pageW, pageH } = ctx;
    const sp = (n) => n * k;
    const m = 48;
    const gutter = 112;
    const rule = [60, 60, 66];
    const f = new Flow(pdf, { x: m, width: pageW - 2 * m, top: m - 6, bottom: pageH - m });
    const serif = 'times';
    const s = makeStyles(serif, base + 0.6, INK, MUTED, accentText);
    s.small = Object.assign({}, s.small, { font: 'helvetica', size: base - 1.5 });
    s.link = Object.assign({}, s.link, { font: 'helvetica', size: base - 1.5 });

    f.text((data.name || 'Your Name').toUpperCase(), { font: serif, weight: 'bold', size: base * 3, color: INK, lh: 1.1, charSpace: 1.6 });
    if (data.headline) { f.space(sp(3)); f.text(data.headline, { font: serif, weight: 'italic', size: base * 1.35, color: MUTED, lh: 1.25 }); }
    f.space(sp(9));
    f.hr(INK, 1.6);
    f.space(sp(7));
    if (data.contact.length) {
      const cs = { font: 'helvetica', weight: 'normal', size: base - 1, color: INK, lh: 1.35 };
      contactLines(f, data.contact, cs, cs, { font: 'helvetica', weight: 'normal', size: base - 1, color: MUTED, lh: 1.35 }, wideSep('/'), f.w)
        .forEach((segs) => f.rich(segs));
    }
    f.space(sp(4));

    const cfg = { bullet: 'dot', marker: INK, bulletGap: sp(1.6), entryGap: sp(8), afterHead: sp(1.5), skillGap: sp(2), dateSt: s.small };
    const R = makeRenderers(f, s, cfg);
    const titleSt = { font: 'helvetica', weight: 'bold', size: base - 1.5, color: accentText, lh: 1.35, charSpace: 1.1 };
    const fullX = f.x, fullW = f.w;

    ['summary', 'experience', 'projects', 'education', 'skills', 'certificates', 'languages', 'activities'].forEach((id) => {
      const items = data.sections[id];
      if (!items) return;
      f.space(sp(10));
      f.ensure(sp(56));
      f.hr(rule, 0.5);
      f.space(sp(9));
      const tf = new Flow(pdf, { x: m, width: gutter - 14, top: f.y, bottom: f.bottom, page: f.page });
      tf.text(TITLES[id].replace('Activities & Volunteering', 'Activities').toUpperCase(), titleSt);
      f.x = fullX + gutter;
      f.w = fullW - gutter;
      R[id](items);
      f.x = fullX;
      f.w = fullW;
    });
  }

  /* ---------------------------------------------------------------- registry */

  const TEMPLATES = [
    { id: 'classic', name: 'Classic', tag: 'IT', desc: 'Clean single column. ATS-friendly, safe for any application.', render: classic },
    { id: 'terminal', name: 'Terminal', tag: 'IT', desc: 'Monospace, code-editor feel. Great for developer roles.', render: terminal },
    { id: 'sidebar', name: 'Sidebar', tag: 'IT / Creative', desc: 'Coloured sidebar for contact and skills, wide main column.', render: sidebar },
    { id: 'bold', name: 'Bold', tag: 'Creative', desc: 'Colour header band and skill chips. Stands out in design.', render: bold },
    { id: 'editorial', name: 'Editorial', tag: 'Creative', desc: 'Serif type, airy layout, section titles in a side gutter.', render: editorial }
  ];

  function renderOnce(state, JsPDF, k) {
    const tpl = TEMPLATES.find((t) => t.id === state.template) || TEMPLATES[0];
    const report = { unsupported: new Set(), simplified: new Set() };
    E.setReport(report);
    const pdf = new JsPDF({ unit: 'pt', format: state.pageSize === 'letter' ? 'letter' : 'a4', compress: true });
    const data = prepare(state);
    const accent = E.hexToRgb(state.accent);
    const baseSize = { small: 9, medium: 10, large: 11 }[state.textSize] || 10;
    const ctx = {
      pdf, data, k,
      base: baseSize * k,
      accent,
      accentText: luminance(accent) > 0.5 ? mix(accent, BLACK, 0.5) : accent,
      pageW: pdf.internal.pageSize.getWidth(),
      pageH: pdf.internal.pageSize.getHeight()
    };
    try {
      tpl.render(ctx);
    } finally {
      E.setReport(null);
    }
    pdf.setProperties({ title: (data.name || 'Resume') + ' - Resume', subject: 'Resume', creator: 'Resume Builder' });
    return { pdf, pages: pdf.getNumberOfPages(), scale: k, report, empty: !data.name && !Object.keys(data.sections).length };
  }

  /** Build the PDF. With fitOnePage, shrink gradually until everything fits on one page. */
  function build(state, JsPDF) {
    const scales = state.fitOnePage ? [1, 0.96, 0.92, 0.88, 0.84, 0.8, 0.76] : [1];
    let res = null;
    for (const k of scales) {
      res = renderOnce(state, JsPDF, k);
      if (res.pages <= 1) break;
    }
    res.tooLong = !!state.fitOnePage && res.pages > 1;
    return res;
  }

  root.ResumeTemplates = { TEMPLATES, TITLES, build, prepare };
})(typeof window !== 'undefined' ? window : globalThis);
