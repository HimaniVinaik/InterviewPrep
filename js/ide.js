/* PrepForge code editor (#/code, #/code/<pattern>/<slug>, #/code/scratch).
 * A lightweight C/C++ editor (a <textarea> over a syntax-highlighted <pre>) that saves your code
 * per problem in this browser, plus a Run button that compiles and runs the program with GCC on
 * Compiler Explorer (godbolt.org), a free public service. Everything else works offline.
 */
(function (global) {
  'use strict';
  const MD = global.MD;
  const C = global.PFContent;
  const S = global.PFStarter;
  const esc = MD.esc;
  const $ = (s, el) => (el || document).querySelector(s);

  /* ---------------- Storage ---------------- */
  const KEY = k => 'pf.code:' + k;
  function load(k) { try { const v = localStorage.getItem(KEY(k)); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function persist(k, v) { try { localStorage.setItem(KEY(k), JSON.stringify(v)); return true; } catch (e) { return false; } }
  function savedKeys() {
    const out = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('pf.code:')) out[k.slice(8)] = 1; } } catch (e) { /* storage blocked */ }
    return out;
  }

  /* ---------------- Compiler Explorer ---------------- */
  const CE = 'https://godbolt.org';
  const LANGS = {
    cpp: { label: 'C++20 (GCC)', ceLang: 'c++', flags: '-std=c++20 -O2 -Wall -Wextra', prefix: /^g(\d+)$/, fallback: 'g132', file: 'main.cpp' },
    c: { label: 'C11 (GCC)', ceLang: 'c', flags: '-std=c11 -O2 -Wall -Wextra', prefix: /^cg(\d+)$/, fallback: 'cg132', file: 'main.c' },
  };
  const stripAnsi = t => (t || '').replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  const lines = arr => (arr || []).map(x => stripAnsi(typeof x === 'string' ? x : x.text)).join('\n');

  // Pick the newest plain x86-64 GCC that Compiler Explorer offers (cached for a week).
  async function compilerId(lang) {
    const L = LANGS[lang];
    const cacheKey = 'pf.ce-compiler.' + lang;
    try {
      const c = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      if (c && Date.now() - c.at < 7 * 864e5) return c.id;
    } catch (e) { /* ignore */ }
    try {
      const res = await fetch(CE + '/api/compilers/' + L.ceLang + '?fields=id,name', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const list = await res.json();
        const best = list.map(x => x.id).filter(id => L.prefix.test(id))
          .sort((a, b) => +b.match(L.prefix)[1] - +a.match(L.prefix)[1])[0];
        if (best) { try { localStorage.setItem(cacheKey, JSON.stringify({ id: best, at: Date.now() })); } catch (e) { /* ignore */ } return best; }
      }
    } catch (e) { /* fall back below */ }
    return L.fallback;
  }

  async function runRemote(src, lang, stdin, signal) {
    const L = LANGS[lang];
    const id = await compilerId(lang);
    const body = {
      source: src, compiler: id, lang: L.ceLang, allowStoreCodeDebug: false,
      options: {
        userArguments: L.flags,
        executeParameters: { args: [], stdin: stdin || '' },
        compilerOptions: { executorRequest: true, skipAsm: true },
        filters: { execute: true },
        tools: [], libraries: [],
      },
    };
    const res = await fetch(CE + '/api/compiler/' + encodeURIComponent(id) + '/compile', {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('Compiler Explorer answered ' + res.status + ' ' + res.statusText);
    const r = await res.json();
    const build = r.buildResult || {};
    return {
      compiler: id,
      buildCode: build.code !== undefined ? build.code : (r.didExecute ? 0 : r.code),
      buildOut: stripAnsi([lines(build.stdout), lines(build.stderr)].filter(Boolean).join('\n')),
      didExecute: !!r.didExecute,
      exitCode: r.code,
      stdout: lines(r.stdout),
      stderr: lines(r.stderr),
      timedOut: !!r.timedOut,
      truncated: !!r.truncated,
      execTime: r.execTime,
    };
  }

  // A link that opens the code in Compiler Explorer's full IDE.
  function ceLink(src, lang, stdin) {
    const L = LANGS[lang];
    const state = {
      sessions: [{
        id: 1, language: L.ceLang, source: src,
        compilers: [],
        executors: [{ compiler: { id: L.fallback, options: L.flags, libs: [] }, stdin: stdin || '', arguments: '', argsPanelShown: false, stdinPanelShown: !!stdin }],
      }],
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    return CE + '/clientstate/' + encodeURIComponent(b64);
  }

  /* ---------------- The editor widget ---------------- */
  const PAIRS = { '(': ')', '[': ']', '{': '}' };
  const CLOSERS = new Set([')', ']', '}']);

  function createEditor(host, opts) {
    host.innerHTML = `<div class="ce">
        <div class="ce-gutter" aria-hidden="true"><div class="ce-gutter-in"></div></div>
        <div class="ce-main">
          <pre class="ce-hl" aria-hidden="true"><code></code></pre>
          <textarea class="ce-ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Code editor"></textarea>
        </div>
      </div>`;
    const ta = $('.ce-ta', host), hl = $('.ce-hl code', host), gutter = $('.ce-gutter-in', host);
    ta.value = opts.value || '';
    let lang = opts.lang || 'cpp';
    let lastLines = -1, raf = 0, tabEscapes = false;

    function paint() {
      raf = 0;
      const v = ta.value;
      hl.innerHTML = MD.highlight(v, lang === 'c' ? 'c' : 'cpp') + '\n';
      const n = v.split('\n').length;
      if (n !== lastLines) { lastLines = n; let s = ''; for (let i = 1; i <= n; i++) s += i + '\n'; gutter.textContent = s; }
      sync();
    }
    function sync() {
      hl.style.transform = `translate(${-ta.scrollLeft}px, ${-ta.scrollTop}px)`;
      gutter.style.transform = `translateY(${-ta.scrollTop}px)`;
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(paint); };

    // Insert text at the selection, keeping the browser's undo history where supported.
    function insert(text, selStart, selEnd) {
      ta.focus();
      if (selStart !== undefined) ta.setSelectionRange(selStart, selEnd);
      let ok = false;
      try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
      if (!ok) {
        const s = ta.selectionStart;
        ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
        ta.setSelectionRange(s + text.length, s + text.length);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    const lineStart = (v, i) => v.lastIndexOf('\n', i - 1) + 1;
    function lineRange() {
      const v = ta.value, s = ta.selectionStart;
      let e = ta.selectionEnd;
      if (e > s && v[e - 1] === '\n') e--;
      const a = lineStart(v, s);
      let b = v.indexOf('\n', e); if (b < 0) b = v.length;
      return [a, b];
    }
    function editLines(fn) {
      const [a, b] = lineRange();
      const v = ta.value;
      const block = v.slice(a, b);
      const out = fn(block.split('\n')).join('\n');
      if (out === block) return;
      insert(out, a, b);
      ta.setSelectionRange(a, a + out.length);
    }

    ta.addEventListener('keydown', e => {
      const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'Enter') { e.preventDefault(); opts.onRun && opts.onRun(); return; }
      if (mod && (e.key === 's' || e.key === 'S')) { e.preventDefault(); opts.onSave && opts.onSave(); return; }
      if (mod && e.key === '/') {
        e.preventDefault();
        editLines(ls => {
          const code = ls.filter(l => l.trim());
          const all = code.length && code.every(l => /^\s*\/\//.test(l));
          return ls.map(l => !l.trim() ? l : all ? l.replace(/^(\s*)\/\/ ?/, '$1') : l.replace(/^(\s*)/, '$1// '));
        });
        return;
      }
      if (e.key === 'Escape') { tabEscapes = true; return; }
      if (e.key === 'Tab' && !mod && !e.altKey) {
        if (tabEscapes) { tabEscapes = false; return; }         // Esc then Tab leaves the editor
        e.preventDefault();
        if (e.shiftKey) editLines(ls => ls.map(l => l.replace(/^( {1,4}|\t)/, '')));
        else if (v.slice(s, en).includes('\n')) editLines(ls => ls.map(l => (l ? '    ' + l : l)));
        else insert('    ');
        return;
      }
      tabEscapes = false;
      if (e.isComposing || e.altKey || mod) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        const ls = lineStart(v, s);
        const ind = v.slice(ls, s).match(/^[ \t]*/)[0];
        const before = v.slice(ls, s).trimEnd(), after = v[en];
        const opens = /[{[(]$/.test(before);
        if (opens && after && PAIRS[before.slice(-1)] === after) {
          insert('\n' + ind + '    ' + '\n' + ind);
          const p = s + 1 + ind.length + 4;
          ta.setSelectionRange(p, p);
        } else insert('\n' + ind + (opens ? '    ' : ''));
        return;
      }
      if (s === en && CLOSERS.has(e.key) && v[s] === e.key) { e.preventDefault(); ta.setSelectionRange(s + 1, s + 1); return; }
      if (e.key === '}' && s === en) {
        const ls = lineStart(v, s);
        if (/^\s+$/.test(v.slice(ls, s)) && s - ls >= 4) { e.preventDefault(); insert('}', s - 4, s); return; }
      }
      if (PAIRS[e.key] && s === en && (!v[s] || /[\s)\]};,]/.test(v[s]))) {
        e.preventDefault();
        insert(e.key + PAIRS[e.key]);
        ta.setSelectionRange(s + 1, s + 1);
        return;
      }
      if (e.key === 'Backspace' && s === en && s > 0) {
        if (PAIRS[v[s - 1]] && v[s] === PAIRS[v[s - 1]]) { e.preventDefault(); insert('', s - 1, s + 1); return; }
        const ls = lineStart(v, s);
        const lead = v.slice(ls, s);
        if (lead.length >= 4 && /^ +$/.test(lead)) { e.preventDefault(); insert('', s - ((lead.length % 4) || 4), s); return; }
      }
    });
    ta.addEventListener('input', () => { schedule(); opts.onChange && opts.onChange(ta.value); });
    ta.addEventListener('scroll', sync, { passive: true });
    paint();

    return {
      el: ta,
      get value() { return ta.value; },
      set value(v) { ta.value = v; paint(); },
      setValue(v, keepUndo) {
        if (keepUndo) { insert(v, 0, ta.value.length); ta.setSelectionRange(0, 0); ta.scrollTop = 0; ta.scrollLeft = 0; }
        else ta.value = v;
        paint();
      },
      setLang(l) { lang = l; paint(); },
      insert,
      focus() { ta.focus(); },
    };
  }

  /* ---------------- Pages ---------------- */
  function refSolution(p) {
    const tabs = C.answerTabs(p);
    const opt = tabs.find(t => t.optimal) || tabs[tabs.length - 1];
    const m = ((opt && opt.md) || '').match(/```(cpp|c\+\+|c)\n([\s\S]*?)```/);
    return m ? { lang: m[1] === 'c' ? 'c' : 'cpp', code: m[2], tab: opt } : { lang: 'cpp', code: '', tab: opt };
  }

  async function viewIndex(app, ctx) {
    const P = await C.loadProblems();
    const have = savedKeys();
    const ids = C.PATTERN_IDS;
    app.innerHTML = `<div class="page-head"><h1>Code Editor</h1>
        <p>Write C or C++ for any problem right in the browser. Your code saves automatically on this device. Press <strong>Run</strong> to compile it with GCC and see the output; the code is sent to <a href="https://godbolt.org" target="_blank" rel="noopener">Compiler Explorer</a>, a free public compiler service, so running needs an internet connection. Editing works offline.</p></div>
      <div class="grid grid-2" style="margin-bottom:22px">
        <a class="card article-card" href="#/code/scratch"><h3><span>🧪 Scratchpad</span>${have.scratch ? '<span class="tag tag-soft">saved</span>' : ''}</h3><p>A blank C++ or C file for trying things out.</p></a>
        <div class="card"><label class="ide-search-label" for="codeSearch"><strong>Find a problem</strong></label>
          <input id="codeSearch" class="ide-search" type="search" placeholder="e.g. two sum, LRU, islands…" autocomplete="off"></div>
      </div>
      <div id="codeList">${ids.map(id => {
        const ps = P[id].problems;
        return `<section class="group-block code-group"><h2>${esc(M().patterns.meta[id].title)}</h2>
          <div class="card list">${ps.map(p => `<a class="code-row" href="#/code/${p.pattern}/${p.slug}" data-q="${esc((p.title + ' ' + p.slug).toLowerCase())}">
            <span class="code-row-t">${ctx.solved[p.key] ? '✓ ' : ''}${esc(p.title)}</span>
            <span class="code-row-m">${have[p.key] ? '<span class="tag tag-soft">✎ saved</span>' : ''}<span class="diff ${p.difficulty}">${p.difficulty}</span></span></a>`).join('')}</div></section>`;
      }).join('')}</div>${ctx.footer()}`;
    $('#codeSearch').addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase();
      app.querySelectorAll('.code-row').forEach(r => { r.hidden = q && !r.dataset.q.includes(q); });
      app.querySelectorAll('.code-group').forEach(g => { g.hidden = !g.querySelector('.code-row:not([hidden])'); });
    });
  }
  const M = () => global.MANIFEST;

  let activeRun = null;

  async function viewEditor(app, ctx, pid, slug) {
    let p = null, ref = { lang: 'cpp', code: '' };
    const scratch = pid === 'scratch';
    if (!scratch) {
      const P = await C.loadProblems();
      p = P[pid] && P[pid].problems.find(x => x.slug === slug);
      if (!p) return ctx.notFound();
      ref = refSolution(p);
    }
    const key = scratch ? 'scratch' : p.key;
    const saved = load(key);
    let lang = (saved && LANGS[saved.lang] && saved.lang) || ref.lang;
    const fresh = l => (scratch ? S.blank(l) : S.starter(p, l === ref.lang ? ref.code : '', l));
    const state = { src: saved && typeof saved.src === 'string' ? saved.src : fresh(lang), stdin: (saved && saved.stdin) || '' };

    const left = scratch
      ? `<div class="ide-pane-body prose"><h2 style="margin-top:0">Scratchpad</h2><p>A free-form file for experiments. It saves automatically on this device.</p><ul><li><strong>Run:</strong> Ctrl/⌘ + Enter</li><li><strong>Indent / outdent:</strong> Tab / Shift + Tab (Esc then Tab moves focus out)</li><li><strong>Comment lines:</strong> Ctrl/⌘ + /</li><li><strong>Input:</strong> anything you type in the <em>Input</em> box is sent to your program as stdin.</li></ul></div>`
      : `<div class="seg ide-tabs" role="tablist">
            <button class="on" data-pane="prompt">Problem</button>
            ${p.hint ? '<button data-pane="hint">Hint</button>' : ''}
            <button data-pane="solution">Solution</button>
          </div>
          <div class="ide-pane-body">
            <div class="prose" data-pane-body="prompt">${MD.render(p.prompt)}
              <p class="muted" style="font-size:14px">The starter code has the function signature${p.prep ? '' : ''}. Test it from <code>main()</code>: build the example inputs, call your function and print the result.</p>
              ${p.prep ? `<button class="btn btn-sm" data-prep="${p.key}"><span class="prep-i inline" aria-hidden="true">i</span> Before you solve</button>` : ''}
            </div>
            ${p.hint ? `<div class="prose" data-pane-body="hint" hidden>${MD.render(p.hint)}</div>` : ''}
            <div data-pane-body="solution" hidden>
              <div class="reveal-box" id="ideReveal"><p>Try it yourself first. The reference solution is the optimal approach from the problem page.</p><button class="btn btn-sm" id="ideShowSol">Show reference solution</button></div>
              <div class="prose" id="ideSol" hidden></div>
            </div>
          </div>`;

    app.innerHTML = `<div class="ide-page">
      <div class="crumbs">${scratch ? '<a href="#/code">Code editor</a> / <span>Scratchpad</span>'
        : `<a href="#/code">Code editor</a> / <a href="#/problems/${p.pattern}">${esc(M().patterns.meta[p.pattern].title)}</a> / <a href="#/problems/${p.pattern}/${p.slug}">${esc(p.title)}</a>`}</div>
      <div class="ide-head">
        <h1>${scratch ? 'Scratchpad' : esc(p.title)}</h1>
        ${scratch ? '' : `<span class="diff ${p.difficulty}">${p.difficulty}</span>`}
        <span class="ide-saved faint" id="ideSaved">${saved && saved.updated ? 'Saved ' + new Date(saved.updated).toLocaleString() : 'Starter code'}</span>
      </div>
      <div class="ide-grid">
        <details class="card ide-left" open>
          <summary>${scratch ? 'About the scratchpad' : 'Problem, hint & solution'}</summary>
          ${left}
        </details>
        <div class="ide-right">
          <div class="ide-toolbar">
            <button class="btn btn-primary btn-sm" id="ideRun" title="Ctrl/⌘ + Enter">▶ Run</button>
            <select id="ideLang" class="ide-select" aria-label="Language">${Object.entries(LANGS).map(([k, L]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${L.label}</option>`).join('')}</select>
            <span class="ide-spacer"></span>
            <button class="btn btn-sm" id="ideCopy" title="Copy code">Copy</button>
            <button class="btn btn-sm" id="ideReset" title="Replace with the starter code">Reset</button>
            <a class="btn btn-sm" id="ideCE" href="#" target="_blank" rel="noopener" title="Open in Compiler Explorer">Godbolt ↗</a>
          </div>
          <div class="card ide-editor" id="ideEditor"></div>
          <div class="ce-keys" id="ideKeys" aria-label="Extra keys">${['Tab', '{', '}', '(', ')', '[', ']', ';', '<', '>', '=', '&', '*', '"', "'", ':', '#', '/', '|', '!', '%', '-', '+'].map(k => `<button type="button" data-key="${esc(k)}">${esc(k === 'Tab' ? '⇥' : k)}</button>`).join('')}</div>
          <div class="ide-io">
            <div class="card ide-box">
              <div class="ide-box-head"><span>Input (stdin)</span></div>
              <textarea id="ideStdin" class="ide-stdin" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="Optional: text your program reads with cin / scanf">${esc(state.stdin)}</textarea>
            </div>
            <div class="card ide-box">
              <div class="ide-box-head"><span>Output</span><span class="faint" id="ideMeta"></span></div>
              <pre class="ide-out" id="ideOut" aria-live="polite"><span class="faint">Press ▶ Run (Ctrl/⌘ + Enter) to compile and run with GCC.</span></pre>
            </div>
          </div>
        </div>
      </div>
      ${ctx.footer()}</div>`;

    let saveT = 0;
    const doSave = (quiet) => {
      const ok = persist(key, { src: ed.value, lang, stdin: $('#ideStdin').value, updated: Date.now() });
      const el = $('#ideSaved');
      if (el) el.textContent = ok ? 'Saved ' + new Date().toLocaleTimeString() : 'Could not save (storage is full or blocked)';
      if (!quiet && ok) ctx.toast('Saved on this device');
    };
    const queueSave = () => { clearTimeout(saveT); saveT = setTimeout(() => doSave(true), 400); };

    const ed = createEditor($('#ideEditor'), { value: state.src, lang, onChange: queueSave, onRun: () => run(), onSave: () => doSave(false) });
    $('#ideStdin').addEventListener('input', queueSave);
    const ceBtn = $('#ideCE');
    ceBtn.addEventListener('click', () => { ceBtn.href = ceLink(ed.value, lang, $('#ideStdin').value); });

    $('#ideLang').addEventListener('change', e => {
      const next = e.target.value;
      const isStarter = ed.value.trim() === fresh(lang).trim();
      lang = next;
      ed.setLang(lang);
      if (isStarter) ed.setValue(fresh(lang), true);
      queueSave();
    });
    $('#ideReset').addEventListener('click', () => {
      if (!confirm('Replace your code with the starter code? (You can undo with Ctrl/⌘ + Z.)')) return;
      ed.setValue(fresh(lang), true);
      queueSave();
    });
    $('#ideCopy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(ed.value); ctx.toast('Code copied'); }
      catch (e) { ed.el.select(); ctx.toast('Select all, then copy'); }
    });
    $('#ideKeys').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });   // keep the caret in the editor
    $('#ideKeys').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      ed.insert(b.dataset.key === 'Tab' ? '    ' : b.dataset.key);
    });

    if (!scratch) {
      app.querySelectorAll('.ide-tabs button').forEach(b => b.addEventListener('click', () => {
        app.querySelectorAll('.ide-tabs button').forEach(x => x.classList.toggle('on', x === b));
        app.querySelectorAll('[data-pane-body]').forEach(x => { x.hidden = x.dataset.paneBody !== b.dataset.pane; });
      }));
      $('#ideShowSol').addEventListener('click', () => {
        const sol = $('#ideSol');
        sol.innerHTML = MD.render(ref.tab ? ref.tab.md : '*No reference solution.*');
        sol.hidden = false;
        $('#ideReveal').hidden = true;
      });
    }
    if (global.matchMedia && matchMedia('(max-width: 900px)').matches) $('.ide-left').open = false;

    const out = $('#ideOut'), meta = $('#ideMeta'), runBtn = $('#ideRun');
    runBtn.addEventListener('click', () => run());
    async function run() {
      if (activeRun) activeRun.abort();
      const ctrl = new AbortController();
      activeRun = ctrl;
      doSave(true);
      runBtn.disabled = true;
      runBtn.textContent = '… Running';
      meta.textContent = '';
      out.innerHTML = '<span class="faint">Compiling and running on Compiler Explorer…</span>';
      const timer = setTimeout(() => ctrl.abort(), 45000);
      try {
        if (navigator.onLine === false) throw new Error('offline');
        const r = await runRemote(ed.value, lang, $('#ideStdin').value, ctrl.signal);
        if (!document.body.contains(out)) return;
        let h = '';
        if (r.buildCode !== 0 && !r.didExecute) {
          h += '<span class="ide-err">✗ Compilation failed</span>\n\n' + esc(r.buildOut || 'The compiler reported an error.');
          meta.textContent = r.compiler;
        } else {
          if (r.buildOut.trim()) h += '<span class="ide-warn">Compiler messages</span>\n' + esc(r.buildOut.trim()) + '\n\n';
          h += r.stdout ? esc(r.stdout) : '<span class="faint">(no output)</span>';
          if (r.stderr.trim()) h += '\n\n<span class="ide-warn">stderr</span>\n' + esc(r.stderr.trimEnd());
          if (r.timedOut) h += '\n\n<span class="ide-err">⏱ Timed out</span> (infinite loop, or waiting for input?)';
          if (r.truncated) h += '\n\n<span class="faint">(output truncated)</span>';
          const ok = r.exitCode === 0;
          h += `\n\n<span class="${ok ? 'ide-ok' : 'ide-err'}">${ok ? '✓' : '✗'} Exit code ${esc(String(r.exitCode))}</span>`;
          meta.textContent = r.compiler + (r.execTime ? ' · ' + r.execTime + ' ms' : '');
        }
        out.innerHTML = h;
      } catch (err) {
        if (!document.body.contains(out)) return;
        const why = err.message === 'offline' ? 'You appear to be offline.'
          : err.name === 'AbortError' ? 'The request took too long and was cancelled.'
          : 'Could not reach Compiler Explorer (' + esc(err.message) + ').';
        out.innerHTML = `<span class="ide-err">${why}</span>\n\nYour code is saved. Try again, or use <strong>Godbolt ↗</strong> to open it in Compiler Explorer's own editor.`;
      } finally {
        clearTimeout(timer);
        if (activeRun === ctrl) activeRun = null;
        runBtn.disabled = false;
        runBtn.textContent = '▶ Run';
      }
    }
  }

  async function view(app, parts, ctx) {
    if (!parts[1]) return viewIndex(app, ctx);
    if (parts[1] === 'scratch') return viewEditor(app, ctx, 'scratch');
    if (!parts[2]) return ctx.notFound();
    return viewEditor(app, ctx, parts[1], parts[2]);
  }

  global.PFIde = { view, createEditor, ceLink, LANGS };
})(window);
