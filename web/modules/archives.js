window.ZipitModules = window.ZipitModules || {};

/**
 * Archives / ZIP module — client-side compress, inspect, extract & re-pack powered by JSZip.
 * Self-contained styles keep compatibility with both `main` and redesigned UI themes.
 */
window.ZipitModules.archives = {
  _state: {
    mode: 'compress', // 'compress' | 'extract'
    lastAutoSelectedZip: null,
    archiveName: 'zipit-bundle.zip',
    folderPrefix: '',
    compressionLevel: 6, // 0 = store, 1 = fast, 6 = balanced, 9 = max
    extraFiles: [], // files added directly inside this module
    deselectedKeys: new Set(),
    activeZipFile: null,
    zipInstance: null,
    zipEntries: [], // [{ name, dir, date, uncompressedSize, entry }]
    selectedEntries: new Set(),
    searchQuery: '',
    busy: false,
    progress: 0,
    statusText: '',
    statusTone: 'info', // 'info' | 'success' | 'error'
    errorText: '',
  },

  _injectStyles() {
    if (document.getElementById('zipit-archives-styles')) return;
    const style = document.createElement('style');
    style.id = 'zipit-archives-styles';
    style.textContent = `
      .zip-mode-tabs {
        display: flex;
        gap: 0.45rem;
        flex-wrap: wrap;
        padding: 0.3rem;
        background: var(--surface-elevated);
        border: 1px solid var(--border);
        border-radius: 10px;
        margin-bottom: 1rem;
        width: fit-content;
        max-width: 100%;
      }
      .zip-mode-btn {
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-muted);
        border-radius: 8px;
        padding: 0.45rem 0.9rem;
        font: inherit;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }
      .zip-mode-btn:hover {
        color: var(--text);
      }
      .zip-mode-btn.active {
        background: var(--surface);
        color: var(--accent);
        border-color: var(--border);
      }
      .zip-panel {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        min-width: 0;
      }
      .zip-stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
        gap: 0.65rem;
      }
      .zip-stat-card {
        background: var(--surface-elevated);
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 0.65rem 0.85rem;
        min-width: 0;
      }
      .zip-stat-card small {
        display: block;
        font-size: 0.72rem;
        color: var(--text-muted);
        font-weight: 600;
      }
      .zip-stat-card strong {
        display: block;
        margin-top: 0.12rem;
        font-size: 1rem;
        color: var(--text);
      }
      .zip-list-box {
        border: 1px solid var(--border);
        border-radius: 10px;
        overflow: hidden;
        background: var(--surface-elevated);
        min-width: 0;
      }
      .zip-list-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
        padding: 0.6rem 0.85rem;
        border-bottom: 1px solid var(--border);
        background: var(--surface);
        font-size: 0.84rem;
      }
      .zip-file-rows {
        list-style: none;
        margin: 0;
        padding: 0;
        max-height: 280px;
        overflow-y: auto;
      }
      .zip-file-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.65rem;
        padding: 0.55rem 0.85rem;
        border-bottom: 1px solid var(--border);
        font-size: 0.85rem;
        min-width: 0;
        flex-wrap: wrap;
      }
      .zip-file-row:last-child {
        border-bottom: none;
      }
      .zip-file-label {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        min-width: 0;
        flex: 1 1 180px;
        cursor: pointer;
      }
      .zip-file-name {
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
      }
      .zip-file-sub {
        color: var(--text-muted);
        font-size: 0.78rem;
        white-space: nowrap;
      }
      .zip-progress {
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: var(--surface-elevated);
        border: 1px solid var(--border);
        overflow: hidden;
      }
      .zip-progress-fill {
        height: 100%;
        background: var(--accent);
        transition: width 0.12s linear;
      }
      .zip-alert {
        padding: 0.65rem 0.85rem;
        border-radius: 9px;
        font-size: 0.84rem;
        border: 1px solid var(--border);
        background: var(--surface-elevated);
        color: var(--text);
      }
      .zip-alert.success {
        border-color: var(--success);
        color: var(--success);
      }
      .zip-alert.error {
        border-color: var(--danger);
        color: var(--danger);
      }
      .zip-entry-path {
        max-width: 340px;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zip-drop-inline {
        border: 2px dashed var(--border);
        border-radius: 10px;
        padding: 1.25rem;
        text-align: center;
        background: var(--surface-elevated);
        color: var(--text-muted);
        font-size: 0.88rem;
        cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .zip-drop-inline:hover,
      .zip-drop-inline.dragover {
        border-color: var(--accent);
        background: var(--accent-soft);
      }
      .zip-fmt {
        display: inline-block;
        padding: 0.1rem 0.42rem;
        border-radius: 5px;
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        background: var(--accent-soft);
        color: var(--accent);
      }
      .zip-config-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
        gap: 0.85rem;
      }
      .zip-path-cell {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.8rem;
      }
      @media (max-width: 560px) {
        .zip-mode-tabs {
          width: 100%;
        }
        .zip-mode-btn {
          flex: 1;
          text-align: center;
        }
        .zip-config-grid {
          grid-template-columns: minmax(0, 1fr);
        }
        .zip-file-name {
          white-space: normal;
          overflow-wrap: anywhere;
        }
      }
    `;
    document.head.appendChild(style);
  },

  _isZip(file) {
    return !!file && (/\.zip$/i.test(file.name) || file.type === 'application/zip' || file.type === 'application/x-zip-compressed');
  },

  _fileKey(file, idx, source) {
    return `${source}:${idx}:${file.name}:${file.size}:${file.lastModified}`;
  },

  _getAllCompressFiles(ctx) {
    const combined = [];
    ctx.files.forEach((file, idx) => {
      combined.push({ file, key: this._fileKey(file, idx, 'queue'), source: 'queue', idx });
    });
    this._state.extraFiles.forEach((file, idx) => {
      combined.push({ file, key: this._fileKey(file, idx, 'extra'), source: 'extra', idx });
    });
    return combined;
  },

  _getFormat(name) {
    const match = String(name).match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toUpperCase() : 'FILE';
  },

  _normalizeFolderPrefix(prefix) {
    return String(prefix || '')
      .replace(/\\/g, '/')
      .split('/')
      .map((seg) => seg.trim())
      .filter((seg) => seg && seg !== '.' && seg !== '..')
      .join('/');
  },

  _safeArchiveName(name) {
    let cleaned = String(name || '').trim().replace(/[<>:"/\\|?*\x00-\x1F]/g, '_') || 'zipit-bundle.zip';
    if (!/\.zip$/i.test(cleaned)) cleaned += '.zip';
    return cleaned;
  },

  _safeBaseName(entryPath) {
    const parts = String(entryPath || '').replace(/\\/g, '/').split('/').filter(Boolean);
    const raw = parts.length ? parts[parts.length - 1] : 'extracted-file';
    return raw.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_') || 'extracted-file';
  },

  _uniqueEntryPath(used, basePath) {
    if (!used.has(basePath.toLowerCase())) {
      used.add(basePath.toLowerCase());
      return basePath;
    }
    const dot = basePath.lastIndexOf('.');
    const slash = basePath.lastIndexOf('/');
    const hasExt = dot > slash;
    const stem = hasExt ? basePath.slice(0, dot) : basePath;
    const ext = hasExt ? basePath.slice(dot) : '';
    let counter = 2;
    let candidate = `${stem} (${counter})${ext}`;
    while (used.has(candidate.toLowerCase())) {
      counter += 1;
      candidate = `${stem} (${counter})${ext}`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  },

  async _loadZipFile(file, container, ctx) {
    const s = this._state;
    s.activeZipFile = file;
    s.zipInstance = null;
    s.zipEntries = [];
    s.selectedEntries.clear();
    s.errorText = '';
    s.statusText = `Reading ${file.name}…`;
    s.statusTone = 'info';
    s.busy = true;
    this.render(container, ctx);

    try {
      const zip = await window.JSZip.loadAsync(file);
      const entries = [];
      zip.forEach((relativePath, entry) => {
        const metaSize =
          entry._data && typeof entry._data.uncompressedSize === 'number'
            ? entry._data.uncompressedSize
            : null;
        entries.push({
          name: relativePath,
          dir: !!entry.dir,
          date: entry.date ? new Date(entry.date) : null,
          uncompressedSize: metaSize,
          entry,
        });
      });

      entries.sort((a, b) => {
        if (a.dir !== b.dir) return a.dir ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

      // Compute exact uncompressed sizes lazily when missing from metadata
      await Promise.all(
        entries.map(async (item) => {
          if (item.dir || item.uncompressedSize !== null) return;
          try {
            const bytes = await item.entry.async('uint8array');
            item.uncompressedSize = bytes.byteLength;
          } catch (e) {
            item.uncompressedSize = 0;
          }
        })
      );

      s.zipInstance = zip;
      s.zipEntries = entries;
      entries.forEach((item) => {
        if (!item.dir) s.selectedEntries.add(item.name);
      });
      const fileCount = entries.filter((e) => !e.dir).length;
      s.statusText = `Loaded ${file.name} (${fileCount} file${fileCount === 1 ? '' : 's'})`;
      s.statusTone = 'success';
    } catch (err) {
      s.errorText = `Could not open "${file.name}" as a ZIP archive. Make sure it is a valid, unencrypted .zip file.`;
      s.statusText = '';
    } finally {
      s.busy = false;
      this.render(container, ctx);
    }
  },

  async _createZip(container, ctx) {
    const s = this._state;
    const allItems = this._getAllCompressFiles(ctx);
    const chosen = allItems.filter((item) => !s.deselectedKeys.has(item.key));

    if (!chosen.length) {
      s.statusText = 'Select at least one file to create a ZIP archive.';
      s.statusTone = 'error';
      this.render(container, ctx);
      return;
    }

    s.busy = true;
    s.progress = 0;
    s.errorText = '';
    s.statusText = 'Preparing files…';
    s.statusTone = 'info';
    this.render(container, ctx);

    try {
      const zip = new window.JSZip();
      const prefix = this._normalizeFolderPrefix(s.folderPrefix);
      const usedPaths = new Set();
      let originalTotal = 0;

      chosen.forEach(({ file }) => {
        originalTotal += file.size || 0;
        const rawPath = prefix ? `${prefix}/${file.name}` : file.name;
        const safePath = this._uniqueEntryPath(usedPaths, rawPath);
        zip.file(safePath, file);
      });

      const level = Number(s.compressionLevel);
      const options = {
        type: 'blob',
        compression: level === 0 ? 'STORE' : 'DEFLATE',
        compressionOptions: level === 0 ? undefined : { level },
      };

      const blob = await zip.generateAsync(options, (meta) => {
        s.progress = Math.round(meta.percent || 0);
        const fill = container.querySelector('#zipProgressFill');
        const txt = container.querySelector('#zipProgressText');
        if (fill) fill.style.width = `${s.progress}%`;
        if (txt) txt.textContent = `Compressing… ${s.progress}%`;
      });

      const archiveName = this._safeArchiveName(s.archiveName);
      ctx.downloadBlob(blob, archiveName);

      const savedPct = originalTotal > 0 ? Math.round(((originalTotal - blob.size) / originalTotal) * 100) : 0;
      const ratioText = savedPct >= 0 ? `${savedPct}% smaller` : `${Math.abs(savedPct)}% overhead`;
      s.statusText = `Downloaded ${archiveName}: ${ctx.formatBytes(originalTotal)} → ${ctx.formatBytes(blob.size)} (${ratioText})`;
      s.statusTone = 'success';
      s.progress = 100;
    } catch (err) {
      s.statusText = `Compression failed: ${err && err.message ? err.message : 'Unexpected error'}`;
      s.statusTone = 'error';
    } finally {
      s.busy = false;
      this.render(container, ctx);
    }
  },

  async _extractSelected(container, ctx, entryNames) {
    const s = this._state;
    const targets = s.zipEntries.filter((item) => !item.dir && entryNames.includes(item.name));
    if (!targets.length) {
      s.statusText = 'Select at least one file to extract.';
      s.statusTone = 'error';
      this.render(container, ctx);
      return;
    }

    s.busy = true;
    s.progress = 0;
    s.statusTone = 'info';
    s.statusText = `Extracting ${targets.length} file${targets.length === 1 ? '' : 's'}…`;
    this.render(container, ctx);

    try {
      for (let i = 0; i < targets.length; i += 1) {
        const item = targets[i];
        const blob = await item.entry.async('blob');
        ctx.downloadBlob(blob, this._safeBaseName(item.name));
        s.progress = Math.round(((i + 1) / targets.length) * 100);
        const fill = container.querySelector('#zipProgressFill');
        if (fill) fill.style.width = `${s.progress}%`;
        if (i < targets.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 180));
        }
      }
      s.statusText = `Extracted ${targets.length} file${targets.length === 1 ? '' : 's'}. (If your browser blocked multiple downloads, use "Re-pack Selected as ZIP".)`;
      s.statusTone = 'success';
    } catch (err) {
      s.statusText = `Extraction failed: ${err && err.message ? err.message : 'Unexpected error'}`;
      s.statusTone = 'error';
    } finally {
      s.busy = false;
      this.render(container, ctx);
    }
  },

  async _repackSelected(container, ctx) {
    const s = this._state;
    const targets = s.zipEntries.filter((item) => !item.dir && s.selectedEntries.has(item.name));
    if (!targets.length) {
      s.statusText = 'Select at least one file to re-pack.';
      s.statusTone = 'error';
      this.render(container, ctx);
      return;
    }

    s.busy = true;
    s.progress = 0;
    s.statusText = 'Re-packing selected entries…';
    s.statusTone = 'info';
    this.render(container, ctx);

    try {
      const outZip = new window.JSZip();
      for (const item of targets) {
        const bytes = await item.entry.async('uint8array');
        outZip.file(item.name, bytes);
      }
      const blob = await outZip.generateAsync(
        { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
        (meta) => {
          s.progress = Math.round(meta.percent || 0);
          const fill = container.querySelector('#zipProgressFill');
          if (fill) fill.style.width = `${s.progress}%`;
        }
      );
      const base = s.activeZipFile ? s.activeZipFile.name.replace(/\.zip$/i, '') : 'archive';
      const outName = this._safeArchiveName(`${base}-selected.zip`);
      ctx.downloadBlob(blob, outName);
      s.statusText = `Downloaded ${outName} with ${targets.length} file${targets.length === 1 ? '' : 's'} (${ctx.formatBytes(blob.size)}).`;
      s.statusTone = 'success';
    } catch (err) {
      s.statusText = `Re-pack failed: ${err && err.message ? err.message : 'Unexpected error'}`;
      s.statusTone = 'error';
    } finally {
      s.busy = false;
      this.render(container, ctx);
    }
  },

  render(container, ctx) {
    this._injectStyles();
    const s = this._state;

    // Auto-switch to Inspect & Extract when a newly selected global file is a .zip
    if (this._isZip(ctx.selectedFile) && s.lastAutoSelectedZip !== ctx.selectedFile) {
      s.lastAutoSelectedZip = ctx.selectedFile;
      s.mode = 'extract';
      if (typeof window.JSZip !== 'undefined') {
        this._loadZipFile(ctx.selectedFile, container, ctx);
        return;
      }
    }

    const hasJsZip = typeof window.JSZip !== 'undefined';

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h3>Archives / ZIP Studio</h3>
          <p>Compress files into a <code>.zip</code>, inspect archive contents, and extract files locally with JSZip.</p>
        </div>
        <span class="badge ready">${hasJsZip ? `JSZip v${ctx.escapeHtml(window.JSZip.version || '3.x')}` : 'Missing JSZip'}</span>
      </div>
      <div id="zipModuleBody"></div>
    `;

    const body = container.querySelector('#zipModuleBody');
    if (!hasJsZip) {
      body.innerHTML = `
        <div class="zip-alert error">
          <strong>JSZip library not loaded.</strong> Ensure <code>web/vendor/jszip.min.js</code> is included via <code>&lt;script src="vendor/jszip.min.js"&gt;</code> in <code>web/index.html</code>.
        </div>
      `;
      return;
    }

    body.innerHTML = `
      <div class="zip-mode-tabs" role="tablist" aria-label="ZIP workspace mode">
        <button id="zipModeCompress" class="zip-mode-btn${s.mode === 'compress' ? ' active' : ''}" role="tab" aria-selected="${s.mode === 'compress'}" type="button">Compress &amp; Create ZIP</button>
        <button id="zipModeExtract" class="zip-mode-btn${s.mode === 'extract' ? ' active' : ''}" role="tab" aria-selected="${s.mode === 'extract'}" type="button">Inspect &amp; Extract ZIP</button>
      </div>
      <div id="zipModeContent" class="zip-panel"></div>
    `;

    body.querySelector('#zipModeCompress').addEventListener('click', () => {
      s.mode = 'compress';
      s.errorText = '';
      this.render(container, ctx);
    });
    body.querySelector('#zipModeExtract').addEventListener('click', () => {
      s.mode = 'extract';
      s.errorText = '';
      this.render(container, ctx);
    });

    const content = body.querySelector('#zipModeContent');
    if (s.mode === 'compress') {
      this._renderCompress(content, container, ctx);
    } else {
      this._renderExtract(content, container, ctx);
    }
  },

  _renderCompress(content, container, ctx) {
    const s = this._state;
    const allItems = this._getAllCompressFiles(ctx);
    const selectedItems = allItems.filter((item) => !s.deselectedKeys.has(item.key));
    const selectedBytes = selectedItems.reduce((sum, item) => sum + (item.file.size || 0), 0);

    const rowsHtml = allItems.length
      ? allItems
          .map((item) => {
            const checked = !s.deselectedKeys.has(item.key);
            const fmt = this._getFormat(item.file.name);
            const srcLabel = item.source === 'extra' ? ' · Added here' : '';
            return `
              <li class="zip-file-row">
                <label class="zip-file-label">
                  <input type="checkbox" class="zip-item-check" data-key="${ctx.escapeHtml(item.key)}" ${checked ? 'checked' : ''} />
                  <span class="zip-fmt">${ctx.escapeHtml(fmt)}</span>
                  <span class="zip-file-name" title="${ctx.escapeHtml(item.file.name)}">${ctx.escapeHtml(item.file.name)}</span>
                </label>
                <span class="zip-file-sub">${ctx.formatBytes(item.file.size)}${srcLabel}</span>
                ${
                  item.source === 'extra'
                    ? `<button class="btn btn-ghost btn-sm zip-remove-extra" type="button" data-idx="${item.idx}">Remove</button>`
                    : ''
                }
              </li>
            `;
          })
          .join('')
      : '<li class="empty-state" style="padding: 1.5rem 1rem;">No files selected yet. Drop files in the upload area above or click <strong>+ Add files</strong> below.</li>';

    content.innerHTML = `
      <div class="zip-stats">
        <div class="zip-stat-card">
          <small>Selected files</small>
          <strong>${selectedItems.length} / ${allItems.length}</strong>
        </div>
        <div class="zip-stat-card">
          <small>Uncompressed size</small>
          <strong>${ctx.formatBytes(selectedBytes)}</strong>
        </div>
        <div class="zip-stat-card">
          <small>Output archive</small>
          <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ctx.escapeHtml(this._safeArchiveName(s.archiveName))}</strong>
        </div>
      </div>

      <div id="zipAddDrop" class="zip-drop-inline" tabindex="0" role="button" aria-label="Add files to compress">
        <input id="zipAddInput" type="file" multiple hidden />
        <strong>+ Add files</strong> directly to this ZIP bundle (or drag &amp; drop them here)
      </div>

      <div class="zip-list-box">
        <div class="zip-list-head">
          <strong>Files to include (${allItems.length})</strong>
          <div class="toolbar">
            <button id="zipSelectAll" class="btn btn-ghost btn-sm" type="button" ${allItems.length ? '' : 'disabled'}>Select all</button>
            <button id="zipSelectNone" class="btn btn-ghost btn-sm" type="button" ${allItems.length ? '' : 'disabled'}>Select none</button>
          </div>
        </div>
        <ul class="zip-file-rows">${rowsHtml}</ul>
      </div>

      <div class="zip-config-grid">
        <div class="field" style="margin-bottom:0;">
          <label for="zipArchiveName">Archive filename</label>
          <input id="zipArchiveName" class="input" type="text" value="${ctx.escapeHtml(s.archiveName)}" placeholder="zipit-bundle.zip" />
        </div>
        <div class="field" style="margin-bottom:0;">
          <label for="zipFolderPrefix">Folder inside ZIP (optional)</label>
          <input id="zipFolderPrefix" class="input" type="text" value="${ctx.escapeHtml(s.folderPrefix)}" placeholder="e.g. docs/2026" />
        </div>
        <div class="field" style="margin-bottom:0;">
          <label for="zipCompression">Compression level</label>
          <select id="zipCompression" class="select">
            <option value="0" ${Number(s.compressionLevel) === 0 ? 'selected' : ''}>Store (fastest, no compression)</option>
            <option value="1" ${Number(s.compressionLevel) === 1 ? 'selected' : ''}>Fast (level 1)</option>
            <option value="6" ${Number(s.compressionLevel) === 6 ? 'selected' : ''}>Balanced (level 6)</option>
            <option value="9" ${Number(s.compressionLevel) === 9 ? 'selected' : ''}>Maximum (level 9)</option>
          </select>
        </div>
      </div>

      ${
        s.busy
          ? `<div>
              <div class="zip-progress"><div id="zipProgressFill" class="zip-progress-fill" style="width:${s.progress}%;"></div></div>
              <p id="zipProgressText" class="stats-row" style="margin-bottom:0;">Compressing… ${s.progress}%</p>
            </div>`
          : ''
      }

      ${
        s.statusText
          ? `<div class="zip-alert ${s.statusTone === 'success' ? 'success' : s.statusTone === 'error' ? 'error' : ''}">${ctx.escapeHtml(s.statusText)}</div>`
          : ''
      }

      <div class="toolbar">
        <button id="zipCreateBtn" class="btn btn-primary" type="button" ${!selectedItems.length || s.busy ? 'disabled' : ''}>
          Create &amp; Download ZIP
        </button>
        ${
          s.extraFiles.length
            ? `<button id="zipClearExtraBtn" class="btn btn-ghost btn-sm" type="button">Clear added files</button>`
            : ''
        }
      </div>
    `;

    // Events
    const addDrop = content.querySelector('#zipAddDrop');
    const addInput = content.querySelector('#zipAddInput');
    const addExtra = (files) => {
      const list = Array.from(files || []);
      if (!list.length) return;
      s.extraFiles.push(...list);
      s.statusText = `Added ${list.length} file${list.length === 1 ? '' : 's'} to this bundle.`;
      s.statusTone = 'info';
      this.render(container, ctx);
    };

    addDrop.addEventListener('click', () => addInput.click());
    addDrop.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        addInput.click();
      }
    });
    addInput.addEventListener('change', () => addExtra(addInput.files));
    ['dragenter', 'dragover'].forEach((evt) => {
      addDrop.addEventListener(evt, (event) => {
        event.preventDefault();
        addDrop.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      addDrop.addEventListener(evt, (event) => {
        event.preventDefault();
        addDrop.classList.remove('dragover');
      });
    });
    addDrop.addEventListener('drop', (event) => {
      event.stopPropagation();
      addExtra(event.dataTransfer.files);
    });

    content.querySelectorAll('.zip-item-check').forEach((chk) => {
      chk.addEventListener('change', () => {
        const key = chk.dataset.key;
        if (chk.checked) s.deselectedKeys.delete(key);
        else s.deselectedKeys.add(key);
        this.render(container, ctx);
      });
    });

    content.querySelectorAll('.zip-remove-extra').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        s.extraFiles.splice(idx, 1);
        this.render(container, ctx);
      });
    });

    content.querySelector('#zipSelectAll').addEventListener('click', () => {
      s.deselectedKeys.clear();
      this.render(container, ctx);
    });
    content.querySelector('#zipSelectNone').addEventListener('click', () => {
      allItems.forEach((item) => s.deselectedKeys.add(item.key));
      this.render(container, ctx);
    });

    content.querySelector('#zipArchiveName').addEventListener('input', (e) => {
      s.archiveName = e.target.value;
    });
    content.querySelector('#zipFolderPrefix').addEventListener('input', (e) => {
      s.folderPrefix = e.target.value;
    });
    content.querySelector('#zipCompression').addEventListener('change', (e) => {
      s.compressionLevel = Number(e.target.value);
    });

    const clearExtra = content.querySelector('#zipClearExtraBtn');
    if (clearExtra) {
      clearExtra.addEventListener('click', () => {
        s.extraFiles = [];
        this.render(container, ctx);
      });
    }

    content.querySelector('#zipCreateBtn').addEventListener('click', () => {
      this._createZip(container, ctx);
    });
  },

  _renderExtract(content, container, ctx) {
    const s = this._state;
    const queuedZips = ctx.files.filter((f) => this._isZip(f));
    const fileEntries = s.zipEntries.filter((e) => !e.dir);
    const folderCount = s.zipEntries.filter((e) => e.dir).length;
    const totalUncompressed = fileEntries.reduce((sum, e) => sum + (e.uncompressedSize || 0), 0);

    const q = s.searchQuery.trim().toLowerCase();
    const visibleEntries = s.zipEntries.filter((item) => !q || item.name.toLowerCase().includes(q));

    const queuePickerHtml = queuedZips.length
      ? `
        <div class="field" style="margin-bottom:0; max-width:360px;">
          <label for="zipQueueSelect">Or open a ZIP from your queue</label>
          <select id="zipQueueSelect" class="select">
            <option value="">Choose a queued .zip…</option>
            ${queuedZips
              .map(
                (f, idx) =>
                  `<option value="${idx}" ${s.activeZipFile === f ? 'selected' : ''}>${ctx.escapeHtml(f.name)} (${ctx.formatBytes(f.size)})</option>`
              )
              .join('')}
          </select>
        </div>
      `
      : '';

    const tableRows = visibleEntries.length
      ? visibleEntries
          .map((item) => {
            const isChecked = s.selectedEntries.has(item.name);
            const fmt = item.dir ? 'FOLDER' : this._getFormat(item.name);
            const dateStr = item.date && !isNaN(item.date.getTime()) ? item.date.toLocaleDateString() : '—';
            const sizeStr = item.dir ? '—' : ctx.formatBytes(item.uncompressedSize || 0);
            return `
              <tr>
                <td>
                  ${
                    item.dir
                      ? ''
                      : `<input type="checkbox" class="zip-entry-check" data-name="${ctx.escapeHtml(item.name)}" ${isChecked ? 'checked' : ''} aria-label="Select ${ctx.escapeHtml(item.name)}" />`
                  }
                </td>
                <td class="zip-path-cell zip-entry-path" title="${ctx.escapeHtml(item.name)}">${ctx.escapeHtml(item.name)}</td>
                <td><span class="zip-fmt">${ctx.escapeHtml(fmt)}</span></td>
                <td>${sizeStr}</td>
                <td>${dateStr}</td>
                <td>
                  ${
                    item.dir
                      ? '<span style="color:var(--text-muted);font-size:0.78rem;">Directory</span>'
                      : `<button class="btn btn-ghost btn-sm zip-extract-one" type="button" data-name="${ctx.escapeHtml(item.name)}">Extract</button>`
                  }
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="6" class="empty-state">No entries match your search.</td></tr>`;

    content.innerHTML = `
      <div class="toolbar" style="align-items:flex-end; justify-content:space-between;">
        <div id="zipOpenDrop" class="zip-drop-inline" style="flex:1; min-width:240px;" tabindex="0" role="button" aria-label="Open a ZIP archive to inspect and extract">
          <input id="zipOpenInput" type="file" accept=".zip,application/zip" hidden />
          <strong>Open a .zip archive</strong> (click or drop here to inspect &amp; extract)
        </div>
        ${queuePickerHtml}
      </div>

      ${s.errorText ? `<div class="zip-alert error">${ctx.escapeHtml(s.errorText)}</div>` : ''}
      ${
        s.busy
          ? `<div>
              <div class="zip-progress"><div id="zipProgressFill" class="zip-progress-fill" style="width:${s.progress}%;"></div></div>
              <p class="stats-row" style="margin-bottom:0;">${ctx.escapeHtml(s.statusText || 'Working…')}</p>
            </div>`
          : ''
      }
      ${
        !s.busy && s.statusText
          ? `<div class="zip-alert ${s.statusTone === 'success' ? 'success' : s.statusTone === 'error' ? 'error' : ''}">${ctx.escapeHtml(s.statusText)}</div>`
          : ''
      }

      ${
        s.activeZipFile && s.zipEntries.length
          ? `
            <div class="zip-stats">
              <div class="zip-stat-card">
                <small>Archive</small>
                <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${ctx.escapeHtml(s.activeZipFile.name)}">${ctx.escapeHtml(s.activeZipFile.name)}</strong>
              </div>
              <div class="zip-stat-card">
                <small>Entries</small>
                <strong>${fileEntries.length} files${folderCount ? ` · ${folderCount} folders` : ''}</strong>
              </div>
              <div class="zip-stat-card">
                <small>Archive size</small>
                <strong>${ctx.formatBytes(s.activeZipFile.size)}</strong>
              </div>
              <div class="zip-stat-card">
                <small>Uncompressed total</small>
                <strong>${ctx.formatBytes(totalUncompressed)}</strong>
              </div>
            </div>

            <div class="toolbar" style="justify-content:space-between;">
              <input id="zipEntrySearch" class="input" type="search" style="max-width:280px;" placeholder="Filter archive entries…" value="${ctx.escapeHtml(s.searchQuery)}" aria-label="Filter archive entries" />
              <div class="toolbar">
                <button id="zipEntryAll" class="btn btn-ghost btn-sm" type="button">Select all</button>
                <button id="zipEntryNone" class="btn btn-ghost btn-sm" type="button">Select none</button>
                <button id="zipExtractSelected" class="btn btn-primary btn-sm" type="button" ${!s.selectedEntries.size || s.busy ? 'disabled' : ''}>
                  Extract Selected (${s.selectedEntries.size})
                </button>
                <button id="zipRepackSelected" class="btn btn-ghost btn-sm" type="button" ${!s.selectedEntries.size || s.busy ? 'disabled' : ''}>
                  Re-pack Selected as ZIP
                </button>
              </div>
            </div>

            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style="width:36px;"></th>
                    <th>Path</th>
                    <th>Type</th>
                    <th>Size</th>
                    <th>Modified</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>${tableRows}</tbody>
              </table>
            </div>
          `
          : !s.errorText && !s.busy
            ? `<div class="empty-state"><p>Select or drop a <code>.zip</code> archive to browse its files and extract items locally.</p></div>`
            : ''
      }
    `;

    // Events
    const openDrop = content.querySelector('#zipOpenDrop');
    const openInput = content.querySelector('#zipOpenInput');
    openDrop.addEventListener('click', () => openInput.click());
    openDrop.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openInput.click();
      }
    });
    openInput.addEventListener('change', () => {
      if (openInput.files && openInput.files[0]) {
        this._loadZipFile(openInput.files[0], container, ctx);
      }
    });
    ['dragenter', 'dragover'].forEach((evt) => {
      openDrop.addEventListener(evt, (event) => {
        event.preventDefault();
        openDrop.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      openDrop.addEventListener(evt, (event) => {
        event.preventDefault();
        openDrop.classList.remove('dragover');
      });
    });
    openDrop.addEventListener('drop', (event) => {
      event.stopPropagation();
      const file = event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) this._loadZipFile(file, container, ctx);
    });

    const queueSelect = content.querySelector('#zipQueueSelect');
    if (queueSelect) {
      queueSelect.addEventListener('change', () => {
        if (queueSelect.value === '') return;
        const chosen = queuedZips[Number(queueSelect.value)];
        if (chosen) this._loadZipFile(chosen, container, ctx);
      });
    }

    const searchInput = content.querySelector('#zipEntrySearch');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const pos = searchInput.selectionStart;
        s.searchQuery = searchInput.value;
        this.render(container, ctx);
        const ref = container.querySelector('#zipEntrySearch');
        if (ref) {
          ref.focus();
          try {
            ref.setSelectionRange(pos, pos);
          } catch (e) {}
        }
      });
    }

    content.querySelectorAll('.zip-entry-check').forEach((chk) => {
      chk.addEventListener('change', () => {
        const name = chk.dataset.name;
        if (chk.checked) s.selectedEntries.add(name);
        else s.selectedEntries.delete(name);
        this.render(container, ctx);
      });
    });

    const allBtn = content.querySelector('#zipEntryAll');
    if (allBtn) {
      allBtn.addEventListener('click', () => {
        fileEntries.forEach((item) => s.selectedEntries.add(item.name));
        this.render(container, ctx);
      });
    }
    const noneBtn = content.querySelector('#zipEntryNone');
    if (noneBtn) {
      noneBtn.addEventListener('click', () => {
        s.selectedEntries.clear();
        this.render(container, ctx);
      });
    }

    content.querySelectorAll('.zip-extract-one').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._extractSelected(container, ctx, [btn.dataset.name]);
      });
    });

    const extractSelBtn = content.querySelector('#zipExtractSelected');
    if (extractSelBtn) {
      extractSelBtn.addEventListener('click', () => {
        this._extractSelected(container, ctx, Array.from(s.selectedEntries));
      });
    }

    const repackBtn = content.querySelector('#zipRepackSelected');
    if (repackBtn) {
      repackBtn.addEventListener('click', () => {
        this._repackSelected(container, ctx);
      });
    }
  },
};
