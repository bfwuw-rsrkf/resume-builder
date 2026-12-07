/* app.js — the form, live preview and download button. */
(function () {
  'use strict';

  const T = window.ResumeTemplates;
  const JsPDF = window.jspdf && window.jspdf.jsPDF;
  const STORE_KEY = 'resume-builder:v1';

  /* ------------------------------------------------------------------ schema */

  // Every section the form can show. `kind: 'rows'` sections are repeatable.
  const SECTIONS = [
    {
      id: 'summary', title: 'Summary', kind: 'text',
      hint: 'Two or three sentences: who you are and what you are looking for.',
      ph: 'Second-year student who enjoys building small, useful tools. Looking for a summer internship to learn from a real team.'
    },
    {
      id: 'education', title: 'Education', kind: 'rows', item: 'School', add: 'Add school',
      hint: 'Most recent first.',
      fields: [
        { key: 'school', label: 'School / university', ph: 'University name', full: true },
        { key: 'degree', label: 'Degree / programme', ph: 'BSc Computer Science (2nd year)' },
        { key: 'dates', label: 'Dates', ph: '2025 – 2029' },
        { key: 'details', label: 'Details (one per line)', ph: 'GPA: 3.8 / 4.0\nRelevant coursework: Data Structures, Databases', area: true, full: true }
      ]
    },
    {
      id: 'skills', title: 'Skills', kind: 'rows', item: 'Group', add: 'Add skill group',
      hint: 'Group them, e.g. “Languages” or “Design tools”. Separate skills with commas.',
      fields: [
        { key: 'category', label: 'Group name', ph: 'Languages' },
        { key: 'items', label: 'Skills (comma-separated)', ph: 'Python, JavaScript, SQL', full: true }
      ]
    },
    {
      id: 'experience', title: 'Experience', kind: 'rows', item: 'Job', add: 'Add experience',
      hint: 'Internships, part-time jobs, freelance work. No experience yet? Turn this section off and lean on Projects.',
      fields: [
        { key: 'role', label: 'Role / title', ph: 'Junior Web Developer (Intern)' },
        { key: 'company', label: 'Company / organisation', ph: 'Company name' },
        { key: 'location', label: 'Location', ph: 'Remote' },
        { key: 'dates', label: 'Dates', ph: 'Jun 2026 – Aug 2026' },
        { key: 'bullets', label: 'What you did (one achievement per line)', ph: 'Built 4 landing pages in React, cutting load time by 35%\nWrote REST endpoints and unit tests', area: true, full: true }
      ]
    },
    {
      id: 'projects', title: 'Projects', kind: 'rows', item: 'Project', add: 'Add project',
      hint: 'Class projects, hackathons, side projects, portfolio pieces.',
      fields: [
        { key: 'name', label: 'Project name', ph: 'StudyBuddy' },
        { key: 'link', label: 'Link (optional)', ph: 'github.com/yourname/project' },
        { key: 'tech', label: 'Tools / tech (optional)', ph: 'Python · Flask · Docker', full: true },
        { key: 'bullets', label: 'What it does (one point per line)', ph: 'Flashcard app with spaced repetition, used by 40+ classmates', area: true, full: true }
      ]
    },
    {
      id: 'certificates', title: 'Certificates', kind: 'rows', item: 'Certificate', add: 'Add certificate',
      hint: 'Courses and certifications.',
      fields: [
        { key: 'name', label: 'Certificate', ph: 'Meta Front-End Developer', full: true },
        { key: 'issuer', label: 'Issuer', ph: 'Coursera' },
        { key: 'year', label: 'Year', ph: '2026' }
      ]
    },
    {
      id: 'languages', title: 'Languages', kind: 'rows', item: 'Language', add: 'Add language',
      hint: 'Spoken languages.',
      fields: [
        { key: 'language', label: 'Language', ph: 'English' },
        { key: 'level', label: 'Level', ph: 'Fluent' }
      ]
    },
    {
      id: 'activities', title: 'Activities & Volunteering', kind: 'rows', item: 'Activity', add: 'Add activity',
      hint: 'Clubs, volunteering, competitions, leadership.',
      fields: [
        { key: 'title', label: 'Role', ph: 'Member' },
        { key: 'org', label: 'Club / organisation', ph: 'University Coding Club' },
        { key: 'dates', label: 'Dates', ph: '2025 – Present', full: true },
        { key: 'bullets', label: 'What you did (one point per line)', ph: 'Organised 2 hackathons with 60+ participants', area: true, full: true }
      ]
    }
  ];

  const ACCENTS = ['#1F4E9C', '#0F766E', '#B4234B', '#C2410C', '#6D28D9', '#111827'];
  const PROFILE_FIELDS = [
    { key: 'fullName', label: 'Full name *', ph: 'Alex Morgan', full: true },
    { key: 'headline', label: 'Headline', ph: 'Computer Science student · Aspiring backend developer', full: true },
    { key: 'email', label: 'Email', ph: 'you@example.com' },
    { key: 'phone', label: 'Phone', ph: '+1 555 010 2030' },
    { key: 'location', label: 'Location', ph: 'City, Country', full: true }
  ];

  /* ------------------------------------------------------------------- state */

  const blankRow = (def) => Object.fromEntries(def.fields.map((f) => [f.key, '']));

  function blankState() {
    const data = { summary: '' };
    SECTIONS.forEach((s) => { if (s.kind === 'rows') data[s.id] = [blankRow(s)]; });
    return {
      template: 'classic',
      accent: ACCENTS[0],
      pageSize: 'a4',
      textSize: 'medium',
      fitOnePage: false,
      profile: Object.fromEntries(PROFILE_FIELDS.map((f) => [f.key, ''])),
      links: [{ url: '' }],
      enabled: { summary: true, education: true, skills: true, experience: true, projects: true, certificates: false, languages: true, activities: false },
      data
    };
  }

  /** Accept anything (saved file, localStorage) and return a safe, complete state. */
  function sanitize(obj) {
    const base = blankState();
    if (!obj || typeof obj !== 'object') throw new Error('Not a resume file');
    const s = (v) => (v == null ? '' : String(v)).slice(0, 4000);
    if (T.TEMPLATES.some((t) => t.id === obj.template)) base.template = obj.template;
    if (/^#[0-9a-f]{6}$/i.test(obj.accent || '')) base.accent = obj.accent;
    if (obj.pageSize === 'a4' || obj.pageSize === 'letter') base.pageSize = obj.pageSize;
    if (['small', 'medium', 'large'].includes(obj.textSize)) base.textSize = obj.textSize;
    base.fitOnePage = !!obj.fitOnePage;
    if (obj.profile && typeof obj.profile === 'object') PROFILE_FIELDS.forEach((f) => { base.profile[f.key] = s(obj.profile[f.key]); });
    if (Array.isArray(obj.links)) {
      const links = obj.links.slice(0, 8).map((l) => ({ url: s(l && l.url) }));
      if (links.length) base.links = links;
    }
    if (obj.enabled && typeof obj.enabled === 'object') Object.keys(base.enabled).forEach((id) => { if (id in obj.enabled) base.enabled[id] = !!obj.enabled[id]; });
    if (obj.data && typeof obj.data === 'object') {
      base.data.summary = s(obj.data.summary);
      SECTIONS.filter((x) => x.kind === 'rows').forEach((def) => {
        const rows = Array.isArray(obj.data[def.id]) ? obj.data[def.id].slice(0, 30) : [];
        const clean = rows.map((r) => Object.fromEntries(def.fields.map((f) => [f.key, s(r && r[f.key])])));
        if (clean.length) base.data[def.id] = clean;
      });
    }
    return base;
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return sanitize(JSON.parse(raw));
    } catch (e) { /* storage blocked or corrupt: start fresh */ }
    return blankState();
  }

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    }, 250);
  }

  function isPristine() {
    const blank = JSON.stringify([blankState().profile, blankState().links, blankState().data]);
    return JSON.stringify([state.profile, state.links, state.data]) === blank;
  }

  /* --------------------------------------------------------------------- DOM */

  const $ = (sel) => document.querySelector(sel);

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    });
    kids.flat().forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c)); });
    return el;
  }

  function field(def, value, onInput, extra) {
    const control = def.area
      ? h('textarea', { rows: 3, placeholder: def.ph || '' })
      : h('input', { type: 'text', placeholder: def.ph || '', autocomplete: 'off' });
    control.value = value || '';
    control.addEventListener('input', () => { onInput(control.value); control.classList.remove('invalid'); });
    if (extra && extra.attrs) Object.entries(extra.attrs).forEach(([k, v]) => control.setAttribute(k, v));
    return h('label', { class: 'field' + (def.full ? ' full' : '') }, h('span', { text: def.label }), control);
  }

  function toast(msg, isError) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (isError ? ' error' : '');
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  const rect = (x, y, w, hh, fill, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${rx == null ? 0.8 : rx}" fill="${fill}"/>`;
  const GREY = '#c9ccd4', DARK = '#2b2d33', ACC = 'var(--pick)';
  function lines(x, y, w, n, gap) {
    let s = '';
    for (let i = 0; i < n; i++) s += rect(x, y + i * gap, i === n - 1 ? w * 0.65 : w, 1.7, GREY);
    return s;
  }

  /** Tiny schematic of each template for the picker. */
  function thumb(id) {
    let b = '';
    if (id === 'classic') {
      b += rect(16, 6, 28, 4.5, DARK) + rect(20, 12, 20, 2, ACC) + rect(12, 16, 36, 1.5, GREY);
      [22, 40, 58].forEach((y) => { b += rect(6, y, 16, 2.2, ACC) + rect(6, y + 3.4, 48, 0.8, ACC) + lines(6, y + 6, 48, 4, 3.6); });
    } else if (id === 'terminal') {
      b += rect(6, 6, 3, 4.5, ACC) + rect(11, 6, 24, 4.5, DARK) + rect(6, 13, 30, 1.8, GREY) + rect(6, 18, 48, 0.7, GREY);
      [23, 41, 59].forEach((y) => { b += rect(6, y, 20, 2.2, ACC) + lines(6, y + 5, 46, 4, 3.6); });
    } else if (id === 'sidebar') {
      b += rect(0, 0, 20, 80, ACC, 0);
      [8, 30, 52].forEach((y) => { b += rect(4, y, 11, 1.8, '#fff') + rect(4, y + 4, 12, 1.2, 'rgba(255,255,255,.6)') + rect(4, y + 7, 10, 1.2, 'rgba(255,255,255,.6)') + rect(4, y + 10, 11, 1.2, 'rgba(255,255,255,.6)'); });
      b += rect(25, 7, 26, 4.5, DARK) + rect(25, 13.5, 18, 2, ACC);
      [21, 40, 59].forEach((y) => { b += rect(25, y, 15, 2.2, ACC) + rect(25, y + 3.4, 31, 0.8, GREY) + lines(25, y + 6, 31, 4, 3.4); });
    } else if (id === 'bold') {
      b += rect(0, 0, 60, 22, ACC, 0) + rect(6, 6, 26, 5, '#fff') + rect(6, 13, 18, 2, 'rgba(255,255,255,.75)') + rect(6, 17, 34, 1.4, 'rgba(255,255,255,.55)');
      [28, 46].forEach((y) => { b += rect(6, y, 1.6, 4, ACC, 0.2) + rect(10, y + 0.6, 16, 2.6, DARK) + lines(6, y + 7, 48, 3, 3.4); });
      b += rect(6, 64, 1.6, 4, ACC, 0.2) + rect(10, 64.6, 14, 2.6, DARK);
      [6, 19, 30, 41].forEach((x, i) => { b += `<rect x="${x}" y="71" width="${[11, 9, 9, 11][i]}" height="4.6" rx="2.3" fill="${ACC}" opacity=".18"/>`; });
    } else if (id === 'editorial') {
      b += rect(6, 6, 34, 5.5, DARK) + rect(6, 13, 24, 2, GREY) + rect(6, 18, 48, 1.4, DARK);
      [24, 42, 60].forEach((y, i) => { b += (i ? rect(6, y - 4, 48, 0.6, GREY) : '') + rect(6, y, 12, 1.8, ACC) + lines(22, y, 32, 4, 3.6); });
    }
    return `<svg viewBox="0 0 60 80" aria-hidden="true">${b}</svg>`;
  }

  /* ------------------------------------------------------------------ build */

  function buildForm() {
    const form = $('#form');
    form.textContent = '';
    form.append(templateCard(), sectionsCard(), contactCard());
    SECTIONS.forEach((def) => form.append(sectionCard(def)));
    form.append(h('p', { class: 'hint', style: 'padding:0 4px 24px' },
      'Privacy: your answers stay in this browser (they are saved locally so you can come back). ',
      'Nothing is sent to a server. Use “Save data” to keep a copy as a file, or “Clear” to wipe it.'));
    applyAccentVar();
  }

  function templateCard() {
    const grid = h('div', { class: 'tpl-grid', role: 'radiogroup', 'aria-label': 'Template' });
    T.TEMPLATES.forEach((t) => {
      const input = h('input', { type: 'radio', name: 'template', value: t.id });
      input.checked = state.template === t.id;
      input.addEventListener('change', () => { state.template = t.id; changed(); });
      const th = h('div', { class: 'tpl-thumb' });
      th.innerHTML = thumb(t.id);
      grid.append(h('label', { class: 'tpl' }, input,
        h('div', { class: 'tpl-body' }, th,
          h('div', { class: 'tpl-name' }, h('span', { text: t.name }), h('span', { class: 'tpl-tag', text: t.tag })),
          h('div', { class: 'tpl-desc', text: t.desc }))));
    });

    const sw = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Accent colour' });
    const custom = h('input', { type: 'color', 'aria-label': 'Custom colour', title: 'Custom colour' });
    custom.value = state.accent.toLowerCase();
    const refresh = () => {
      sw.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c.toLowerCase() === state.accent.toLowerCase())));
      custom.value = state.accent.toLowerCase();
    };
    ACCENTS.forEach((c) => {
      const b = h('button', { type: 'button', class: 'swatch', 'data-c': c, style: 'background:' + c, 'aria-label': 'Colour ' + c, title: c });
      b.addEventListener('click', () => { state.accent = c; refresh(); changed(); });
      sw.append(b);
    });
    custom.addEventListener('input', () => { state.accent = custom.value; refresh(); changed(); });
    sw.append(custom);
    refresh();

    const select = (label, key, options) => {
      const el = h('select', {}, options.map(([v, t]) => h('option', { value: v, text: t })));
      el.value = state[key];
      el.addEventListener('change', () => { state[key] = el.value; changed(); });
      return h('label', { class: 'opt' }, h('span', { text: label }), el);
    };
    const fit = h('input', { type: 'checkbox' });
    fit.checked = state.fitOnePage;
    fit.addEventListener('change', () => { state.fitOnePage = fit.checked; changed(); });

    return h('div', { class: 'card' },
      h('h2', { text: '1. Template & look' }),
      h('p', { class: 'hint', text: 'Pick a layout and colour. You can switch any time; your answers stay.' }),
      grid,
      h('div', { class: 'look' },
        h('div', { class: 'opt' }, h('span', { text: 'Accent colour' }), sw),
        h('div', { class: 'opts' },
          select('Page size', 'pageSize', [['a4', 'A4'], ['letter', 'US Letter']]),
          select('Text size', 'textSize', [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']])),
        h('label', { class: 'check' }, fit, 'Shrink to fit on one page')));
  }

  function sectionsCard() {
    const chips = h('div', { class: 'chips' });
    SECTIONS.forEach((def) => {
      const input = h('input', { type: 'checkbox' });
      input.checked = !!state.enabled[def.id];
      input.addEventListener('change', () => {
        state.enabled[def.id] = input.checked;
        const card = document.getElementById('sec-' + def.id);
        if (card) card.hidden = !input.checked;
        changed();
      });
      chips.append(h('label', { class: 'chip' }, input, h('span', { text: def.title })));
    });
    return h('div', { class: 'card' },
      h('h2', { text: '2. Choose your sections' }),
      h('p', { class: 'hint', text: 'Tick what belongs on your resume. Unticked sections are left out of the PDF.' }),
      chips);
  }

  function contactCard() {
    const grid = h('div', { class: 'grid' });
    PROFILE_FIELDS.forEach((f) => {
      const el = field(f, state.profile[f.key], (v) => { state.profile[f.key] = v; changed(); },
        f.key === 'email' ? { attrs: { inputmode: 'email', autocomplete: 'email' } } : f.key === 'phone' ? { attrs: { inputmode: 'tel', autocomplete: 'tel' } } : f.key === 'fullName' ? { attrs: { autocomplete: 'name', id: 'f-name' } } : null);
      grid.append(el);
    });

    const linkHost = h('div');
    const renderLinks = () => {
      linkHost.textContent = '';
      state.links.forEach((l, i) => {
        const input = h('input', { type: 'text', placeholder: i === 0 ? 'github.com/yourname' : 'linkedin.com/in/yourname', 'aria-label': 'Link ' + (i + 1), autocomplete: 'off' });
        input.value = l.url;
        input.addEventListener('input', () => { l.url = input.value; changed(); });
        const del = h('button', { type: 'button', class: 'icon-btn del', title: 'Remove link', 'aria-label': 'Remove link', text: '✕' });
        del.addEventListener('click', () => {
          state.links.splice(i, 1);
          if (!state.links.length) state.links.push({ url: '' });
          renderLinks(); changed();
        });
        linkHost.append(h('div', { class: 'link-row' }, input, del));
      });
    };
    renderLinks();
    const addLink = h('button', { type: 'button', class: 'btn small', text: '+ Add link' });
    addLink.addEventListener('click', () => {
      if (state.links.length >= 8) return;
      state.links.push({ url: '' }); renderLinks();
      const inputs = linkHost.querySelectorAll('input'); inputs[inputs.length - 1].focus();
    });

    return h('div', { class: 'card' },
      h('h2', { text: '3. About you' }),
      h('p', { class: 'hint', text: 'Contact details go in the header of your resume.' }),
      grid,
      h('div', { class: 'contact-links' }, h('h3', { text: 'Links (portfolio, GitHub, LinkedIn…)' }), linkHost, addLink));
  }

  function sectionCard(def) {
    const card = h('div', { class: 'card', id: 'sec-' + def.id });
    card.hidden = !state.enabled[def.id];
    card.append(h('div', { class: 'card-head' }, h('h2', { text: def.title })), h('p', { class: 'hint', text: def.hint }));

    if (def.kind === 'text') {
      const ta = h('textarea', { rows: 4, placeholder: def.ph, 'aria-label': def.title });
      ta.value = state.data.summary;
      ta.addEventListener('input', () => { state.data.summary = ta.value; changed(); });
      card.append(h('label', { class: 'field' }, ta));
      return card;
    }

    const host = h('div', { class: 'rows' });
    const render = (focusIndex) => {
      host.textContent = '';
      const list = state.data[def.id];
      list.forEach((row, i) => {
        const grid = h('div', { class: 'grid' });
        def.fields.forEach((f) => grid.append(field(f, row[f.key], (v) => { row[f.key] = v; changed(); })));
        const btn = (txt, title, cls, fn, disabled) => {
          const b = h('button', { type: 'button', class: 'icon-btn ' + (cls || ''), title, 'aria-label': title, text: txt, disabled });
          b.addEventListener('click', fn);
          return b;
        };
        const move = (d) => () => { const j = i + d; [list[i], list[j]] = [list[j], list[i]]; render(j); changed(); };
        const tools = h('div', { class: 'row-tools' },
          btn('↑', 'Move up', '', move(-1), i === 0),
          btn('↓', 'Move down', '', move(1), i === list.length - 1),
          btn('✕', 'Remove', 'del', () => { list.splice(i, 1); if (!list.length) list.push(blankRow(def)); render(); changed(); }));
        host.append(h('div', { class: 'row' }, h('div', { class: 'row-head' }, h('span', { class: 'row-title', text: def.item + ' ' + (i + 1) }), tools), grid));
      });
      if (focusIndex != null) {
        const target = host.children[focusIndex] && host.children[focusIndex].querySelector('input,textarea');
        if (target) target.focus();
      }
    };
    render();
    const add = h('button', { type: 'button', class: 'btn small add', text: '+ ' + def.add });
    add.addEventListener('click', () => {
      if (state.data[def.id].length >= 30) return;
      state.data[def.id].push(blankRow(def));
      render(state.data[def.id].length - 1);
      changed();
    });
    card.append(host, add);
    return card;
  }

  function applyAccentVar() { document.documentElement.style.setProperty('--pick', state.accent); }

  /* ------------------------------------------------------------ build & show */

  let blobUrl = null;
  let previewTimer = null;
  const desktop = window.matchMedia('(min-width: 981px)');

  function changed() {
    applyAccentVar();
    save();
    schedulePreview();
  }

  function schedulePreview(delay) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(refreshPreview, delay == null ? 450 : delay);
  }

  function safeBuild() {
    if (!JsPDF) { toast('The PDF library failed to load. Check your connection and reload.', true); return null; }
    try { return T.build(state, JsPDF); } catch (err) {
      console.error(err);
      toast('Sorry, something went wrong while building the PDF.', true);
      return null;
    }
  }

  function refreshPreview() {
    if (!desktop.matches) return;
    const res = safeBuild();
    if (!res) return;
    const frame = $('#preview-frame');
    const empty = $('#preview-empty');
    if (res.empty) {
      empty.hidden = false;
      frame.removeAttribute('src');
      setStatus('Start typing and the preview appears here');
      showWarnings(null);
      return;
    }
    if (navigator.pdfViewerEnabled === false) {
      // This browser cannot show PDFs inside the page; the download still works.
      empty.textContent = 'Your browser can’t show PDFs inline. Use “Open in new tab” or “Download PDF”.';
      empty.hidden = false;
      frame.removeAttribute('src');
    } else {
      empty.hidden = true;
      empty.textContent = 'Start typing and your resume appears here.';
      const url = URL.createObjectURL(res.pdf.output('blob'));
      frame.src = url + '#toolbar=0&navpanes=0&view=FitH';
      if (blobUrl) { const old = blobUrl; setTimeout(() => URL.revokeObjectURL(old), 1500); }
      blobUrl = url;
    }
    const size = state.pageSize === 'letter' ? 'US Letter' : 'A4';
    let msg = res.pages + (res.pages === 1 ? ' page' : ' pages') + ' · ' + size;
    if (res.scale < 1) msg += ' · shrunk to ' + Math.round(res.scale * 100) + '%';
    if (res.pages > 1 && !state.fitOnePage) msg += ' · tip: tick “Shrink to fit on one page”';
    setStatus(msg);
    showWarnings(res);
  }

  const setStatus = (t) => { $('#preview-status').textContent = t; };

  function showWarnings(res) {
    const box = $('#preview-warn');
    const parts = [];
    if (res) {
      if (res.tooLong) parts.push('Too long for one page even at the smallest size. Trim a few rows or turn off a section.');
      if (res.report.unsupported.size) parts.push('Characters the PDF fonts can’t draw were replaced with “?”: ' + [...res.report.unsupported].slice(0, 12).join(' ') + '. Please use Latin letters (accents like é, ñ, ü are fine).');
      else if (res.report.simplified.size) parts.push('Some accents were simplified: ' + [...res.report.simplified].slice(0, 12).join(' ') + '.');
    }
    box.hidden = !parts.length;
    box.textContent = parts.join(' ');
  }

  const fileName = () => {
    const slug = state.profile.fullName.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    return (slug ? slug + '_' : '') + 'Resume.pdf';
  };

  function download() {
    if (!state.profile.fullName.trim()) {
      const el = document.getElementById('f-name');
      if (el) { el.classList.add('invalid'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); }
      toast('Add your name first, then download.', true);
      return;
    }
    const res = safeBuild();
    if (!res) return;
    res.pdf.save(fileName());
    if (res.tooLong) toast('Downloaded, but it runs past one page. Trim a few rows to fit.', true);
    else toast('Your PDF is downloading…');
  }

  function openInTab() {
    const res = safeBuild();
    if (!res) return;
    if (res.empty) { toast('Nothing to preview yet. Fill in a few rows first.', true); return; }
    const url = URL.createObjectURL(res.pdf.output('blob'));
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* ------------------------------------------------------- top bar actions */

  function replaceState(next, message) {
    state = next;
    buildForm();
    save();
    schedulePreview(0);
    if (message) toast(message);
  }

  function confirmReplace() {
    return isPristine() || window.confirm('This replaces what you have typed so far. Continue?');
  }

  document.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => {
    $('#menu-example').open = false;
    if (!confirmReplace()) return;
    const sample = window.ResumeSamples[b.dataset.example];
    const next = sanitize(Object.assign({}, sample, { template: state.template, accent: state.accent, pageSize: state.pageSize, textSize: state.textSize, fitOnePage: state.fitOnePage }));
    replaceState(next, 'Example loaded. Overwrite any row with your own details.');
  }));
  document.addEventListener('click', (e) => { const m = $('#menu-example'); if (m.open && !m.contains(e.target)) m.open = false; });

  $('#btn-reset').addEventListener('click', () => {
    if (!isPristine() && !window.confirm('Clear everything you typed? This cannot be undone.')) return;
    const keep = { template: state.template, accent: state.accent, pageSize: state.pageSize, textSize: state.textSize, fitOnePage: state.fitOnePage };
    replaceState(Object.assign(blankState(), keep), 'Cleared.');
  });

  $('#btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(Object.assign({ app: 'resume-builder', version: 1 }, state), null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'resume-data.json' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Saved resume-data.json. Use “Open data” to load it again.');
  });

  $('#btn-import').addEventListener('click', () => $('#file-import').click());
  $('#file-import').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const next = sanitize(JSON.parse(String(reader.result)));
        if (!confirmReplace()) return;
        replaceState(next, 'Data loaded.');
      } catch (err) { toast('That file is not a Resume Builder data file.', true); }
    };
    reader.onerror = () => toast('Could not read that file.', true);
    reader.readAsText(file);
  });

  ['#btn-download', '#btn-download-2', '#btn-download-3'].forEach((s) => $(s).addEventListener('click', download));
  ['#btn-open', '#btn-open-2'].forEach((s) => $(s).addEventListener('click', openInTab));
  desktop.addEventListener('change', () => schedulePreview(0));

  /* ------------------------------------------------------------------ start */

  buildForm();
  schedulePreview(100);
})();
