window.ZipitModules = window.ZipitModules || {};

/**
 * Text / Code / CSV Studio — inline editor, Find & Replace, text transforms,
 * RFC-4180 CSV table editor (with inline cell editing & CSV↔JSON conversion),
 * and JSON formatter/validator/minifier.
 * Pure client-side JavaScript (zero dependencies, offline-first).
 */
window.ZipitModules.text = {
  _state: {
    mode: 'editor', // 'editor' | 'csv' | 'json'
    fileName: 'untitled.txt',
    content: '',
    lastQueueFile: null,
    findQuery: '',
    replaceQuery: '',
    matchCase: false,
    wordWrap: true,
    csvFilter: '',
    jsonIndent: 2,
    statusText: '',
    statusTone: 'info', // 'info' | 'success' | 'error'
    errorText: '',
  },

  _injectStyles() {
    if (document.getElementById('zipit-text-styles')) return;
    const style = document.createElement('style');
    style.id = 'zipit-text-styles';
    style.textContent = `
      .txt-studio {
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
        min-width: 0;
      }
      .txt-top-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.7rem;
        flex-wrap: wrap;
      }
      .txt-drop-inline {
        flex: 1 1 220px;
        border: 2px dashed var(--border);
        border-radius: 10px;
        padding: 0.8rem 1rem;
        text-align: center;
        background: var(--surface-elevated);
        color: var(--text-muted);
        font-size: 0.85rem;
        cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .txt-drop-inline:hover,
      .txt-drop-inline.dragover {
        border-color: var(--accent);
        background: var(--accent-soft);
      }
      .txt-mode-tabs {
        display: flex;
        gap: 0.35rem;
        flex-wrap: wrap;
        padding: 0.28rem;
        background: var(--surface-elevated);
        border: 1px solid var(--border);
        border-radius: 10px;
        width: fit-content;
        max-width: 100%;
      }
      .txt-mode-btn {
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-muted);
        border-radius: 8px;
        padding: 0.42rem 0.82rem;
        font: inherit;
        font-size: 0.83rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }
      .txt-mode-btn:hover {
        color: var(--text);
      }
      .txt-mode-btn.active {
        background: var(--surface);
        color: var(--accent);
        border-color: var(--border);
      }
      .txt-panel {
        display: flex;
        flex-direction: column;
        gap: 0.8rem;
        min-width: 0;
      }
      .txt-stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(115px, 1fr));
        gap: 0.55rem;
      }
      .txt-stat {
        background: var(--surface-elevated);
        border: 1px solid var(--border);
        border-radius: 9px;
        padding: 0.5rem 0.72rem;
        min-width: 0;
      }
      .txt-stat small {
        display: block;
        font-size: 0.7rem;
        font-weight: 600;
        color: var(--text-muted);
      }
      .txt-stat strong {
        display: block;
        margin-top: 0.08rem;
        font-size: 0.94rem;
        color: var(--text);
      }
      .txt-find-box {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        align-items: center;
        padding: 0.7rem 0.85rem;
        border: 1px solid var(--border);
        border-radius: 10px;
        background: var(--surface-elevated);
        min-width: 0;
      }
      .txt-find-box .input {
        flex: 1 1 140px;
        min-width: 0;
      }
      .txt-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.38rem;
      }
      .txt-chip {
        border: 1px solid var(--border);
        background: var(--surface-elevated);
        color: var(--text-muted);
        border-radius: 7px;
        padding: 0.32rem 0.62rem;
        font: inherit;
        font-size: 0.76rem;
        font-weight: 600;
        cursor: pointer;
        transition: border-color 0.15s ease, color 0.15s ease;
      }
      .txt-chip:hover {
        color: var(--text);
        border-color: var(--accent);
      }
      .txt-editor-wrap {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        min-width: 0;
      }
      .txt-editor-area {
        min-height: 290px;
        line-height: 1.5;
        tab-size: 2;
      }
      .txt-editor-area.nowrap {
        white-space: pre;
        overflow-x: auto;
      }
      .txt-table-wrap {
        display: block;
        width: 100%;
        max-width: 100%;
        max-height: 360px;
        overflow-x: auto;
        overflow-y: auto;
        border: 1px solid var(--border);
        border-radius: 10px;
        background: var(--surface);
        min-width: 0;
        contain: inline-size;
      }
      @media (max-width: 560px) {
        .txt-table-wrap {
          max-width: calc(100vw - 4.5rem);
        }
      }
      .txt-csv-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.83rem;
      }
      .txt-csv-table th,
      .txt-csv-table td {
        border-bottom: 1px solid var(--border);
        border-right: 1px solid var(--border);
        padding: 0.32rem 0.45rem;
        min-width: 110px;
        vertical-align: middle;
      }
      .txt-csv-table th {
        background: var(--surface-elevated);
        position: sticky;
        top: 0;
        z-index: 2;
      }
      .txt-csv-table th:first-child,
      .txt-csv-table td:first-child {
        min-width: 44px;
        width: 44px;
        text-align: center;
        color: var(--text-muted);
        font-weight: 600;
      }
      .txt-cell-input {
        width: 100%;
        border: 1px solid transparent;
        border-radius: 5px;
        padding: 0.28rem 0.4rem;
        background: transparent;
        color: var(--text);
        font: inherit;
        font-size: 0.82rem;
      }
      .txt-cell-input:focus {
        outline: none;
        border-color: var(--accent);
        background: var(--surface-elevated);
      }
      .txt-alert {
        padding: 0.6rem 0.82rem;
        border-radius: 9px;
        font-size: 0.83rem;
        border: 1px solid var(--border);
        background: var(--surface-elevated);
        color: var(--text);
      }
      .txt-alert.success {
        border-color: var(--success);
        color: var(--success);
      }
      .txt-alert.error {
        border-color: var(--danger);
        color: var(--danger);
      }
      .txt-json-status {
        display: inline-flex;
        align-items: center;
        padding: 0.2rem 0.58rem;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 700;
      }
      .txt-json-status.valid {
        background: rgba(56, 201, 150, 0.16);
        color: var(--success);
      }
      .txt-json-status.invalid {
        background: rgba(255, 107, 122, 0.16);
        color: var(--danger);
      }
      @media (max-width: 560px) {
        .txt-mode-tabs {
          width: 100%;
        }
        .txt-mode-btn {
          flex: 1;
          text-align: center;
          padding: 0.42rem 0.45rem;
        }
        .txt-find-box .input {
          flex: 1 1 100%;
        }
      }
    `;
    document.head.appendChild(style);
  },

  _safeFileName(name) {
    return String(name || '').trim().replace(/[<>:"/\\|?*\x00-\x1F]/g, '_') || 'untitled.txt';
  },

  _mimeForName(name) {
    if (/\.csv$/i.test(name)) return 'text/csv;charset=utf-8';
    if (/\.json$/i.test(name)) return 'application/json;charset=utf-8';
    if (/\.md$/i.test(name)) return 'text/markdown;charset=utf-8';
    if (/\.html?$/i.test(name)) return 'text/html;charset=utf-8';
    if (/\.xml$/i.test(name)) return 'application/xml;charset=utf-8';
    return 'text/plain;charset=utf-8';
  },

  // RFC-4180 compliant CSV parser (handles quoted fields, embedded commas, escaped quotes, CRLF/LF)
  _parseCsv(text) {
    const src = String(text || '');
    if (!src.trim()) return [];
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < src.length; i += 1) {
      const ch = src[i];
      const next = src[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i += 1;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
    row.push(cell);
    rows.push(row);

    // Trim trailing completely empty row caused by trailing newline
    if (rows.length > 1 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') {
      rows.pop();
    }

    // Normalize column count across rows
    const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
    return rows.map((r) => {
      while (r.length < maxCols) r.push('');
      return r;
    });
  },

  _serializeCsv(rows) {
    const escapeCell = (val) => {
      const str = String(val == null ? '' : val);
      if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    return rows.map((r) => r.map(escapeCell).join(',')).join('\n');
  },

  _sortJsonKeys(value) {
    if (Array.isArray(value)) return value.map((v) => this._sortJsonKeys(v));
    if (value && typeof value === 'object') {
      const sorted = {};
      Object.keys(value)
        .sort()
        .forEach((k) => {
          sorted[k] = this._sortJsonKeys(value[k]);
        });
      return sorted;
    }
    return value;
  },

  _escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  },

  _countMatches(text, query, matchCase) {
    if (!query) return 0;
    const flags = matchCase ? 'g' : 'gi';
    const matches = String(text).match(new RegExp(this._escapeRegExp(query), flags));
    return matches ? matches.length : 0;
  },

  _computeStats(text) {
    const value = String(text || '');
    const chars = value.length;
    const words = value.trim() ? value.trim().split(/\s+/).length : 0;
    const lines = value ? value.split(/\r\n|\r|\n/).length : 0;
    let bytes = chars;
    try {
      bytes = new Blob([value]).size;
    } catch (e) {}
    return { chars, words, lines, bytes };
  },

  _loadTextFile(file, container, ctx) {
    const s = this._state;
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      s.fileName = file.name || 'untitled.txt';
      s.content = String(reader.result || '');
      s.errorText = '';
      if (/\.csv$/i.test(s.fileName)) s.mode = 'csv';
      else if (/\.json$/i.test(s.fileName)) s.mode = 'json';
      else s.mode = 'editor';
      s.statusText = `Loaded ${s.fileName} (${ctx.formatBytes(file.size)}).`;
      s.statusTone = 'success';
      this.render(container, ctx);
    };
    reader.onerror = () => {
      s.errorText = `Could not read "${file.name}". Please ensure it is a readable text file.`;
      s.statusText = '';
      this.render(container, ctx);
    };
    reader.readAsText(file);
  },

  _copyToClipboard(text, container, ctx) {
    const s = this._state;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          s.statusText = 'Copied content to clipboard.';
          s.statusTone = 'success';
          this.render(container, ctx);
        })
        .catch(() => {
          s.statusText = 'Could not access clipboard in this context — select and press Ctrl+C.';
          s.statusTone = 'info';
          this.render(container, ctx);
        });
    } else {
      s.statusText = 'Clipboard API unavailable — select text and press Ctrl+C.';
      s.statusTone = 'info';
      this.render(container, ctx);
    }
  },

  _bindDrop(el, input, onFile) {
    if (!el || !input) return;
    el.addEventListener('click', () => input.click());
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });
    input.addEventListener('change', () => {
      if (input.files && input.files[0]) onFile(input.files[0]);
      input.value = '';
    });
    ['dragenter', 'dragover'].forEach((evt) => {
      el.addEventListener(evt, (e) => {
        e.preventDefault();
        el.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      el.addEventListener(evt, (e) => {
        e.preventDefault();
        el.classList.remove('dragover');
      });
    });
    el.addEventListener('drop', (e) => {
      e.stopPropagation();
      if (e.dataTransfer.files && e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
    });
  },

  render(container, ctx) {
    this._injectStyles();
    const s = this._state;

    // Load newly selected text-like file from global queue without losing unsaved edits
    const queueFile = ctx.selectedFile && ctx.isTextLike(ctx.selectedFile)
      ? ctx.selectedFile
      : null;
    if (queueFile && queueFile !== s.lastQueueFile) {
      s.lastQueueFile = queueFile;
      this._loadTextFile(queueFile, container, ctx);
      return;
    }

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h3>Text / Code / CSV Studio</h3>
          <p>Edit text &amp; code, run Find &amp; Replace, edit CSV tables inline, and format or validate JSON locally.</p>
        </div>
        <span class="badge ready">Studio ready</span>
      </div>
      <div id="textBody" class="txt-studio"></div>
    `;

    const body = container.querySelector('#textBody');
    const st = this._computeStats(s.content);

    body.innerHTML = `
      <div class="txt-top-row">
        <div id="txtOpenDrop" class="txt-drop-inline" tabindex="0" role="button" aria-label="Open a text, code, JSON, or CSV file">
          <input id="txtOpenInput" type="file" accept=".txt,.md,.csv,.json,.xml,.html,.htm,.css,.js,.ts,.py,.yml,.yaml,.log,text/*" hidden />
          <strong>Open file</strong> — drop <code>.txt</code>, <code>.md</code>, <code>.csv</code>, <code>.json</code>, or code here
        </div>
        <input id="textFileName" class="input" style="max-width:230px;" value="${ctx.escapeHtml(s.fileName)}" aria-label="Output filename" />
        <button id="txtCopyBtn" class="btn btn-ghost btn-sm" type="button">Copy</button>
        <button id="downloadTextBtn" class="btn btn-primary btn-sm" type="button">Download</button>
      </div>

      <div class="txt-mode-tabs" role="tablist" aria-label="Text studio modes">
        <button class="txt-mode-btn${s.mode === 'editor' ? ' active' : ''}" data-txt-mode="editor" role="tab" aria-selected="${s.mode === 'editor'}" type="button">Editor &amp; Find</button>
        <button class="txt-mode-btn${s.mode === 'csv' ? ' active' : ''}" data-txt-mode="csv" role="tab" aria-selected="${s.mode === 'csv'}" type="button">CSV Table Editor</button>
        <button class="txt-mode-btn${s.mode === 'json' ? ' active' : ''}" data-txt-mode="json" role="tab" aria-selected="${s.mode === 'json'}" type="button">JSON Formatter</button>
      </div>

      <div class="txt-stats" aria-label="Document statistics">
        <div class="txt-stat"><small>Characters</small><strong id="txtStatChars">${st.chars}</strong></div>
        <div class="txt-stat"><small>Words</small><strong id="txtStatWords">${st.words}</strong></div>
        <div class="txt-stat"><small>Lines</small><strong id="txtStatLines">${st.lines}</strong></div>
        <div class="txt-stat"><small>Size (UTF-8)</small><strong id="txtStatBytes">${ctx.formatBytes(st.bytes)}</strong></div>
      </div>

      ${s.errorText ? `<div class="txt-alert error">${ctx.escapeHtml(s.errorText)}</div>` : ''}
      ${s.statusText ? `<div class="txt-alert ${s.statusTone === 'success' ? 'success' : s.statusTone === 'error' ? 'error' : ''}">${ctx.escapeHtml(s.statusText)}</div>` : ''}

      <div id="txtModePanel" class="txt-panel"></div>
    `;

    this._bindDrop(body.querySelector('#txtOpenDrop'), body.querySelector('#txtOpenInput'), (file) =>
      this._loadTextFile(file, container, ctx)
    );

    const fileNameInput = body.querySelector('#textFileName');
    fileNameInput.addEventListener('input', () => {
      s.fileName = fileNameInput.value;
    });

    body.querySelector('#txtCopyBtn').addEventListener('click', () => {
      this._copyToClipboard(s.content, container, ctx);
    });

    body.querySelector('#downloadTextBtn').addEventListener('click', () => {
      const safeName = this._safeFileName(fileNameInput.value || s.fileName);
      const blob = new Blob([s.content], { type: this._mimeForName(safeName) });
      ctx.downloadBlob(blob, safeName);
      s.statusText = `Downloaded ${safeName} (${ctx.formatBytes(blob.size)}).`;
      s.statusTone = 'success';
      this.render(container, ctx);
    });

    body.querySelectorAll('[data-txt-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.mode = btn.dataset.txtMode;
        s.errorText = '';
        this.render(container, ctx);
      });
    });

    const panel = body.querySelector('#txtModePanel');
    if (s.mode === 'editor') this._renderEditorMode(panel, container, ctx);
    else if (s.mode === 'csv') this._renderCsvMode(panel, container, ctx);
    else if (s.mode === 'json') this._renderJsonMode(panel, container, ctx);
  },

  _refreshStatsLive(container, ctx) {
    const st = this._computeStats(this._state.content);
    const c = container.querySelector('#txtStatChars');
    const w = container.querySelector('#txtStatWords');
    const l = container.querySelector('#txtStatLines');
    const b = container.querySelector('#txtStatBytes');
    if (c) c.textContent = String(st.chars);
    if (w) w.textContent = String(st.words);
    if (l) l.textContent = String(st.lines);
    if (b) b.textContent = ctx.formatBytes(st.bytes);
    const summary = container.querySelector('#textStats');
    if (summary) summary.textContent = `${st.chars} chars · ${st.words} words · ${st.lines} lines`;
  },

  _renderEditorMode(panel, container, ctx) {
    const s = this._state;
    const st = this._computeStats(s.content);
    const matchCount = this._countMatches(s.content, s.findQuery, s.matchCase);

    panel.innerHTML = `
      <div class="txt-find-box">
        <input id="txtFindInput" class="input" type="text" value="${ctx.escapeHtml(s.findQuery)}" placeholder="Find…" aria-label="Find text" />
        <input id="txtReplaceInput" class="input" type="text" value="${ctx.escapeHtml(s.replaceQuery)}" placeholder="Replace with…" aria-label="Replace text" />
        <label style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.79rem;font-weight:600;white-space:nowrap;cursor:pointer;">
          <input id="txtMatchCase" type="checkbox" ${s.matchCase ? 'checked' : ''} /> Match case
        </label>
        <span id="txtMatchCount" class="txt-sub" style="font-size:0.78rem;color:var(--text-muted);white-space:nowrap;">${s.findQuery ? `${matchCount} match${matchCount === 1 ? '' : 'es'}` : ''}</span>
        <button id="txtReplaceNext" class="btn btn-ghost btn-sm" type="button">Replace next</button>
        <button id="txtReplaceAll" class="btn btn-primary btn-sm" type="button">Replace all</button>
      </div>

      <div class="txt-chip-row" aria-label="Quick text transforms">
        <button class="txt-chip" id="txtUpper" type="button">UPPERCASE</button>
        <button class="txt-chip" id="txtLower" type="button">lowercase</button>
        <button class="txt-chip" id="txtTrim" type="button">Trim lines</button>
        <button class="txt-chip" id="txtSort" type="button">Sort lines A–Z</button>
        <button class="txt-chip" id="txtDedup" type="button">Remove duplicates</button>
        <button class="txt-chip" id="txtWrap" type="button">${s.wordWrap ? 'Disable wrap' : 'Enable wrap'}</button>
        <button class="txt-chip" id="txtClear" type="button">Clear</button>
      </div>

      <div class="txt-editor-wrap">
        <div id="textStats" class="stats-row" style="margin:0;">${st.chars} chars · ${st.words} words · ${st.lines} lines</div>
        <textarea id="textEditor" class="textarea txt-editor-area${s.wordWrap ? '' : ' nowrap'}" placeholder="Drop a .txt, .md, .json, .csv, or code file — or start typing here…"></textarea>
      </div>
    `;

    const editor = panel.querySelector('#textEditor');
    editor.value = s.content;

    const updateMatchUI = () => {
      const el = panel.querySelector('#txtMatchCount');
      if (!el) return;
      if (!s.findQuery) { el.textContent = ''; return; }
      const n = this._countMatches(s.content, s.findQuery, s.matchCase);
      el.textContent = `${n} match${n === 1 ? '' : 'es'}`;
    };

    editor.addEventListener('input', () => {
      s.content = editor.value;
      this._refreshStatsLive(container, ctx);
      updateMatchUI();
    });

    panel.querySelector('#txtFindInput').addEventListener('input', (e) => {
      s.findQuery = e.target.value;
      updateMatchUI();
    });
    panel.querySelector('#txtReplaceInput').addEventListener('input', (e) => {
      s.replaceQuery = e.target.value;
    });
    panel.querySelector('#txtMatchCase').addEventListener('change', (e) => {
      s.matchCase = e.target.checked;
      updateMatchUI();
    });

    panel.querySelector('#txtReplaceNext').addEventListener('click', () => {
      if (!s.findQuery) return;
      const flags = s.matchCase ? '' : 'i';
      const re = new RegExp(this._escapeRegExp(s.findQuery), flags);
      if (!re.test(s.content)) {
        s.statusText = `No matches found for "${s.findQuery}".`;
        s.statusTone = 'info';
        this.render(container, ctx);
        return;
      }
      s.content = s.content.replace(re, () => s.replaceQuery);
      s.statusText = `Replaced 1 occurrence of "${s.findQuery}".`;
      s.statusTone = 'success';
      this.render(container, ctx);
    });

    panel.querySelector('#txtReplaceAll').addEventListener('click', () => {
      if (!s.findQuery) return;
      const count = this._countMatches(s.content, s.findQuery, s.matchCase);
      if (!count) {
        s.statusText = `No matches found for "${s.findQuery}".`;
        s.statusTone = 'info';
        this.render(container, ctx);
        return;
      }
      const flags = s.matchCase ? 'g' : 'gi';
      s.content = s.content.replace(new RegExp(this._escapeRegExp(s.findQuery), flags), () => s.replaceQuery);
      s.statusText = `Replaced ${count} occurrence${count === 1 ? '' : 's'} of "${s.findQuery}".`;
      s.statusTone = 'success';
      this.render(container, ctx);
    });

    const applyTransform = (fn, msg) => {
      s.content = fn(s.content);
      s.statusText = msg;
      s.statusTone = 'success';
      this.render(container, ctx);
    };

    panel.querySelector('#txtUpper').addEventListener('click', () => applyTransform((v) => v.toUpperCase(), 'Converted text to UPPERCASE.'));
    panel.querySelector('#txtLower').addEventListener('click', () => applyTransform((v) => v.toLowerCase(), 'Converted text to lowercase.'));
    panel.querySelector('#txtTrim').addEventListener('click', () => applyTransform((v) => v.split(/\r?\n/).map((line) => line.replace(/\s+$/, '')).join('\n'), 'Trimmed trailing spaces from each line.'));
    panel.querySelector('#txtSort').addEventListener('click', () => applyTransform((v) => v.split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join('\n'), 'Sorted lines alphabetically (A–Z).'));
    panel.querySelector('#txtDedup').addEventListener('click', () => applyTransform((v) => Array.from(new Set(v.split(/\r?\n/))).join('\n'), 'Removed duplicate lines.'));
    panel.querySelector('#txtWrap').addEventListener('click', () => { s.wordWrap = !s.wordWrap; this.render(container, ctx); });
    panel.querySelector('#txtClear').addEventListener('click', () => applyTransform(() => '', 'Cleared editor content.'));
  },

  _renderCsvMode(panel, container, ctx) {
    const s = this._state;
    const rows = this._parseCsv(s.content);
    const hasRows = rows.length > 0;
    const headerRow = hasRows ? rows[0] : [];
    const dataRows = hasRows ? rows.slice(1) : [];

    const q = s.csvFilter.trim().toLowerCase();
    const visibleData = dataRows
      .map((r, idx) => ({ row: r, rowIndex: idx + 1 }))
      .filter(({ row }) => !q || row.some((c) => String(c).toLowerCase().includes(q)));

    panel.innerHTML = `
      <div class="toolbar" style="justify-content:space-between;">
        <div class="toolbar">
          <button id="csvAddRow" class="btn btn-ghost btn-sm" type="button">+ Add row</button>
          <button id="csvAddCol" class="btn btn-ghost btn-sm" type="button">+ Add column</button>
          <button id="csvToJson" class="btn btn-primary btn-sm" type="button" ${hasRows ? '' : 'disabled'}>Convert CSV → JSON</button>
        </div>
        <input id="csvFilterInput" class="input" type="search" style="max-width:240px;" value="${ctx.escapeHtml(s.csvFilter)}" placeholder="Filter rows…" aria-label="Filter CSV rows" />
      </div>

      ${
        hasRows
          ? `
            <p style="margin:0;font-size:0.79rem;color:var(--text-muted);">
              ${headerRow.length} column${headerRow.length === 1 ? '' : 's'} · ${dataRows.length} data row${dataRows.length === 1 ? '' : 's'} (click any cell to edit inline; RFC-4180 quoted commas supported)
            </p>
            <div class="txt-table-wrap">
              <table class="txt-csv-table">
                <thead>
                  <tr>
                    <th>#</th>
                    ${headerRow
                      .map(
                        (cell, ci) =>
                          `<th><input class="txt-cell-input csv-cell" data-r="0" data-c="${ci}" value="${ctx.escapeHtml(cell)}" style="font-weight:700;" aria-label="Header column ${ci + 1}" /></th>`
                      )
                      .join('')}
                    <th style="min-width:68px;width:68px;">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    visibleData.length
                      ? visibleData
                          .map(
                            ({ row, rowIndex }) => `
                              <tr>
                                <td>${rowIndex}</td>
                                ${row
                                  .map(
                                    (cell, ci) =>
                                      `<td><input class="txt-cell-input csv-cell" data-r="${rowIndex}" data-c="${ci}" value="${ctx.escapeHtml(cell)}" aria-label="Row ${rowIndex} column ${ci + 1}" /></td>`
                                  )
                                  .join('')}
                                <td style="min-width:68px;width:68px;text-align:center;">
                                  <button class="btn btn-ghost btn-sm csv-del-row" data-r="${rowIndex}" type="button" style="padding:0.2rem 0.5rem;">×</button>
                                </td>
                              </tr>
                            `
                          )
                          .join('')
                      : `<tr><td colspan="${headerRow.length + 2}" class="empty-state">No rows match "${ctx.escapeHtml(s.csvFilter)}".</td></tr>`
                  }
                </tbody>
              </table>
            </div>
          `
          : `
            <div class="empty-state">
              <p>Paste or open a CSV file in the editor, or click <strong>+ Add row</strong> to start a new table.</p>
            </div>
          `
      }
    `;

    panel.querySelector('#csvFilterInput').addEventListener('input', (e) => {
      const pos = e.target.selectionStart;
      s.csvFilter = e.target.value;
      this.render(container, ctx);
      const ref = container.querySelector('#csvFilterInput');
      if (ref) {
        ref.focus();
        try { ref.setSelectionRange(pos, pos); } catch (err) {}
      }
    });

    panel.querySelector('#csvAddRow').addEventListener('click', () => {
      const next = hasRows ? rows.map((r) => r.slice()) : [['Column 1', 'Column 2']];
      next.push(new Array(next[0].length).fill(''));
      s.content = this._serializeCsv(next);
      if (!/\.csv$/i.test(s.fileName)) s.fileName = s.fileName.replace(/\.[^.]+$/, '') + '.csv';
      s.statusText = 'Added a new row.';
      s.statusTone = 'info';
      this.render(container, ctx);
    });

    panel.querySelector('#csvAddCol').addEventListener('click', () => {
      const next = hasRows ? rows.map((r) => r.slice()) : [[]];
      const newColIdx = next[0].length + 1;
      next[0].push(`Column ${newColIdx}`);
      for (let i = 1; i < next.length; i += 1) next[i].push('');
      s.content = this._serializeCsv(next);
      if (!/\.csv$/i.test(s.fileName)) s.fileName = s.fileName.replace(/\.[^.]+$/, '') + '.csv';
      s.statusText = `Added Column ${newColIdx}.`;
      s.statusTone = 'info';
      this.render(container, ctx);
    });

    panel.querySelectorAll('.csv-cell').forEach((inp) => {
      inp.addEventListener('input', () => {
        const r = Number(inp.dataset.r);
        const c = Number(inp.dataset.c);
        rows[r][c] = inp.value;
        s.content = this._serializeCsv(rows);
        this._refreshStatsLive(container, ctx);
      });
    });

    panel.querySelectorAll('.csv-del-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset.r);
        rows.splice(r, 1);
        s.content = this._serializeCsv(rows);
        s.statusText = `Deleted row ${r}.`;
        s.statusTone = 'info';
        this.render(container, ctx);
      });
    });

    const toJsonBtn = panel.querySelector('#csvToJson');
    if (toJsonBtn) {
      toJsonBtn.addEventListener('click', () => {
        if (!hasRows) return;
        const headers = rows[0].map((h, i) => (h.trim() ? h.trim() : `col_${i + 1}`));
        const objects = rows.slice(1).map((row) => {
          const obj = {};
          headers.forEach((h, i) => { obj[h] = row[i] !== undefined ? row[i] : ''; });
          return obj;
        });
        s.content = JSON.stringify(objects, null, s.jsonIndent);
        s.fileName = s.fileName.replace(/\.[^.]+$/, '') + '.json';
        s.mode = 'json';
        s.statusText = `Converted ${objects.length} CSV row${objects.length === 1 ? '' : 's'} to JSON.`;
        s.statusTone = 'success';
        this.render(container, ctx);
      });
    }
  },

  _renderJsonMode(panel, container, ctx) {
    const s = this._state;
    let parsed = null;
    let valid = false;
    let parseErr = '';
    if (s.content.trim()) {
      try {
        parsed = JSON.parse(s.content);
        valid = true;
      } catch (err) {
        parseErr = err && err.message ? err.message : 'Invalid JSON syntax';
      }
    }

    const canConvertToCsv =
      valid && Array.isArray(parsed) && parsed.length > 0 && parsed.every((item) => item && typeof item === 'object' && !Array.isArray(item));

    panel.innerHTML = `
      <div class="toolbar" style="justify-content:space-between;">
        <div class="toolbar">
          <span class="txt-json-status ${valid ? 'valid' : 'invalid'}">
            ${!s.content.trim() ? 'Empty' : valid ? 'Valid JSON' : 'Invalid JSON'}
          </span>
          <select id="txtJsonIndent" class="select" style="width:auto;" aria-label="JSON indentation">
            <option value="2" ${s.jsonIndent === 2 ? 'selected' : ''}>2 spaces</option>
            <option value="4" ${s.jsonIndent === 4 ? 'selected' : ''}>4 spaces</option>
          </select>
        </div>
        <div class="toolbar">
          <button id="jsonFormatBtn" class="btn btn-primary btn-sm" type="button" ${valid ? '' : 'disabled'}>Format</button>
          <button id="jsonMinifyBtn" class="btn btn-ghost btn-sm" type="button" ${valid ? '' : 'disabled'}>Minify</button>
          <button id="jsonSortBtn" class="btn btn-ghost btn-sm" type="button" ${valid ? '' : 'disabled'}>Sort keys</button>
          <button id="jsonToCsvBtn" class="btn btn-ghost btn-sm" type="button" ${canConvertToCsv ? '' : 'disabled'}>JSON → CSV</button>
        </div>
      </div>

      ${parseErr ? `<div class="txt-alert error"><strong>Syntax error:</strong> ${ctx.escapeHtml(parseErr)}</div>` : ''}

      <textarea id="jsonEditor" class="textarea txt-editor-area" placeholder='Paste or type JSON, e.g. [{"name":"Prince","role":"Maintainer"}]'></textarea>
    `;

    const editor = panel.querySelector('#jsonEditor');
    editor.value = s.content;
    editor.addEventListener('input', () => {
      s.content = editor.value;
      this._refreshStatsLive(container, ctx);
    });
    editor.addEventListener('blur', () => this.render(container, ctx));

    panel.querySelector('#txtJsonIndent').addEventListener('change', (e) => {
      s.jsonIndent = Number(e.target.value);
    });

    panel.querySelector('#jsonFormatBtn').addEventListener('click', () => {
      if (!valid) return;
      s.content = JSON.stringify(parsed, null, s.jsonIndent);
      s.statusText = `Formatted JSON (${s.jsonIndent}-space indentation).`;
      s.statusTone = 'success';
      this.render(container, ctx);
    });
    panel.querySelector('#jsonMinifyBtn').addEventListener('click', () => {
      if (!valid) return;
      s.content = JSON.stringify(parsed);
      s.statusText = 'Minified JSON.';
      s.statusTone = 'success';
      this.render(container, ctx);
    });
    panel.querySelector('#jsonSortBtn').addEventListener('click', () => {
      if (!valid) return;
      s.content = JSON.stringify(this._sortJsonKeys(parsed), null, s.jsonIndent);
      s.statusText = 'Sorted all object keys alphabetically.';
      s.statusTone = 'success';
      this.render(container, ctx);
    });
    panel.querySelector('#jsonToCsvBtn').addEventListener('click', () => {
      if (!canConvertToCsv) return;
      const keySet = new Set();
      parsed.forEach((obj) => Object.keys(obj).forEach((k) => keySet.add(k)));
      const headers = Array.from(keySet);
      const csvRows = [headers];
      parsed.forEach((obj) => {
        csvRows.push(
          headers.map((k) => {
            const v = obj[k];
            if (v === null || v === undefined) return '';
            if (typeof v === 'object') return JSON.stringify(v);
            return String(v);
          })
        );
      });
      s.content = this._serializeCsv(csvRows);
      s.fileName = s.fileName.replace(/\.[^.]+$/, '') + '.csv';
      s.mode = 'csv';
      s.statusText = `Converted ${parsed.length} JSON record${parsed.length === 1 ? '' : 's'} to CSV.`;
      s.statusTone = 'success';
      this.render(container, ctx);
    });
  },
};
