window.ZipitModules = window.ZipitModules || {};

/**
 * Images Studio — client-side resize, crop, rotate/flip, filters, compression & format converter.
 * Pure HTML5 Canvas 2D API (zero dependencies, 100% offline, privacy-first).
 * Self-contained styles keep compatibility with both `main` and redesigned UI themes.
 */
window.ZipitModules.images = {
  _objectUrl: null,
  _estimateTimer: null,
  _estimateToken: 0,
  _state: {
    activeTab: 'transform', // 'transform' | 'crop' | 'filters' | 'export'
    file: null,
    lastQueueFile: null,
    imgEl: null,
    naturalW: 0,
    naturalH: 0,
    errorText: '',
    statusText: '',
    statusTone: 'info', // 'info' | 'success' | 'error'

    // Transform
    rotation: 0, // 0 | 90 | 180 | 270
    flipH: false,
    flipV: false,

    // Crop (in oriented space; applied = whether output uses crop box)
    cropApplied: false,
    cropAspect: 'free', // 'free' | '1:1' | '16:9' | '4:3' | '3:2' | '9:16'
    crop: { x: 0, y: 0, w: 0, h: 0 },

    // Resize
    targetW: 0,
    targetH: 0,
    lockAspect: true,

    // Filters
    filters: {
      brightness: 100,
      contrast: 100,
      saturate: 100,
      grayscale: 0,
      sepia: 0,
      blur: 0,
    },
    filterPreset: 'original',

    // Export — default to lossless PNG to preserve original sharpness & exact resolution
    format: 'image/png',
    quality: 92,
    outputName: '',
    estimatedSize: null,
    estimatedBlob: null,
    estimatedKey: '',
    estimating: false,
  },

  _PRESETS: {
    original: { brightness: 100, contrast: 100, saturate: 100, grayscale: 0, sepia: 0, blur: 0 },
    bw:       { brightness: 102, contrast: 118, saturate: 0,   grayscale: 100, sepia: 0, blur: 0 },
    warm:     { brightness: 105, contrast: 106, saturate: 118, grayscale: 0, sepia: 22, blur: 0 },
    vintage:  { brightness: 98,  contrast: 92,  saturate: 80,  grayscale: 10, sepia: 45, blur: 0 },
    vivid:    { brightness: 106, contrast: 116, saturate: 145, grayscale: 0, sepia: 0, blur: 0 },
  },

  _injectStyles() {
    if (document.getElementById('zipit-images-styles')) return;
    const style = document.createElement('style');
    style.id = 'zipit-images-styles';
    style.textContent = `
      .img-studio {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        min-width: 0;
      }
      .img-top-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .img-drop-inline {
        flex: 1 1 220px;
        border: 2px dashed var(--border);
        border-radius: 10px;
        padding: 0.85rem 1rem;
        text-align: center;
        background: var(--surface-elevated);
        color: var(--text-muted);
        font-size: 0.86rem;
        cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .img-drop-inline:hover,
      .img-drop-inline.dragover {
        border-color: var(--accent);
        background: var(--accent-soft);
      }
      .img-studio-grid {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
        gap: 1rem;
        align-items: start;
        min-width: 0;
      }
      .img-preview-card,
      .img-controls-card {
        background: var(--surface-elevated);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 0.95rem;
        min-width: 0;
      }
      .img-canvas-stage {
        position: relative;
        width: 100%;
        min-height: 260px;
        max-height: 430px;
        border-radius: 9px;
        border: 1px solid var(--border);
        background-image:
          linear-gradient(45deg, rgba(148,163,184,0.16) 25%, transparent 25%),
          linear-gradient(-45deg, rgba(148,163,184,0.16) 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.16) 75%),
          linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.16) 75%);
        background-size: 16px 16px;
        background-position: 0 0, 0 8px, 8px -8px, -8px 0;
        background-color: var(--surface);
        display: grid;
        place-items: center;
        overflow: hidden;
        padding: 0.5rem;
      }
      .img-canvas-stage canvas {
        max-width: 100%;
        max-height: 400px;
        width: auto;
        height: auto;
        display: block;
        border-radius: 4px;
      }
      .img-meta-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.55rem;
        margin-top: 0.75rem;
      }
      .img-stat {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 9px;
        padding: 0.5rem 0.7rem;
        min-width: 0;
      }
      .img-stat small {
        display: block;
        font-size: 0.69rem;
        font-weight: 600;
        color: var(--text-muted);
      }
      .img-stat strong {
        display: block;
        margin-top: 0.08rem;
        font-size: 0.88rem;
        color: var(--text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .img-stat strong.saving,
      .img-stat small.saving {
        color: var(--success);
      }
      .img-mode-tabs {
        display: flex;
        gap: 0.3rem;
        flex-wrap: wrap;
        padding: 0.25rem;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 9px;
        margin-bottom: 0.9rem;
      }
      .img-mode-btn {
        flex: 1 1 auto;
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-muted);
        border-radius: 7px;
        padding: 0.42rem 0.6rem;
        font: inherit;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      }
      .img-mode-btn:hover {
        color: var(--text);
      }
      .img-mode-btn.active {
        background: var(--accent-soft);
        color: var(--accent);
        border-color: var(--border);
      }
      .img-panel {
        display: flex;
        flex-direction: column;
        gap: 0.8rem;
        min-width: 0;
      }
      .img-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.38rem;
      }
      .img-chip {
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text-muted);
        border-radius: 7px;
        padding: 0.34rem 0.62rem;
        font: inherit;
        font-size: 0.77rem;
        font-weight: 600;
        cursor: pointer;
        transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
      }
      .img-chip:hover {
        color: var(--text);
        border-color: var(--accent);
      }
      .img-chip.active {
        background: var(--accent);
        color: #fff;
        border-color: var(--accent);
      }
      .img-fields-2 {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.65rem;
      }
      .img-slider-row {
        display: flex;
        flex-direction: column;
        gap: 0.22rem;
      }
      .img-slider-row label {
        display: flex;
        justify-content: space-between;
        font-size: 0.79rem;
        font-weight: 600;
        color: var(--text-muted);
      }
      .img-slider-row input[type="range"] {
        width: 100%;
        accent-color: var(--accent);
      }
      .img-alert {
        padding: 0.6rem 0.82rem;
        border-radius: 9px;
        font-size: 0.83rem;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text);
      }
      .img-alert.success {
        border-color: var(--success);
        color: var(--success);
      }
      .img-alert.error {
        border-color: var(--danger);
        color: var(--danger);
      }
      .img-note {
        margin: 0;
        font-size: 0.76rem;
        color: var(--text-muted);
      }
      .img-section-label {
        margin: 0 0 0.35rem;
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--text-muted);
      }
      .img-filename {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      @media (max-width: 860px) {
        .img-studio-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }
      @media (max-width: 560px) {
        .img-meta-grid {
          grid-template-columns: minmax(0, 1fr);
        }
        .img-mode-btn {
          flex: 1 1 45%;
          text-align: center;
        }
        .img-fields-2 {
          grid-template-columns: minmax(0, 1fr);
        }
        .img-filename {
          white-space: normal;
          overflow-wrap: anywhere;
        }
      }
    `;
    document.head.appendChild(style);
  },

  _clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  },

  _orientedSize() {
    const s = this._state;
    const swapped = s.rotation === 90 || s.rotation === 270;
    return {
      w: swapped ? s.naturalH : s.naturalW,
      h: swapped ? s.naturalW : s.naturalH,
    };
  },

  _getFormatLabel(file) {
    const m = file.name.match(/\.([a-z0-9]+)$/i);
    if (m) return m[1].toUpperCase();
    if (file.type && file.type.includes('/')) return file.type.split('/')[1].toUpperCase();
    return 'IMG';
  },

  _safeBaseName(name) {
    return String(name || 'image')
      .replace(/\.[^.]+$/, '')
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_') || 'image';
  },

  _hasNeutralFilters() {
    const f = this._state.filters;
    return (
      f.brightness === 100 &&
      f.contrast === 100 &&
      f.saturate === 100 &&
      f.grayscale === 0 &&
      f.sepia === 0 &&
      f.blur === 0
    );
  },

  _isUnedited() {
    const s = this._state;
    return (
      s.rotation === 0 &&
      !s.flipH &&
      !s.flipV &&
      !s.cropApplied &&
      s.targetW === s.naturalW &&
      s.targetH === s.naturalH &&
      this._hasNeutralFilters()
    );
  },

  _filterString() {
    const f = this._state.filters;
    return `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) grayscale(${f.grayscale}%) sepia(${f.sepia}%) blur(${f.blur}px)`;
  },

  _resetCropToFull() {
    const { w, h } = this._orientedSize();
    this._state.crop = { x: 0, y: 0, w, h };
    this._state.cropApplied = false;
    this._state.cropAspect = 'free';
  },

  _clampCrop() {
    const { w: maxW, h: maxH } = this._orientedSize();
    if (!maxW || !maxH) return;
    const c = this._state.crop;
    c.x = this._clamp(Math.round(c.x || 0), 0, Math.max(0, maxW - 1));
    c.y = this._clamp(Math.round(c.y || 0), 0, Math.max(0, maxH - 1));
    c.w = this._clamp(Math.round(c.w || maxW), 1, maxW - c.x);
    c.h = this._clamp(Math.round(c.h || maxH), 1, maxH - c.y);
  },

  _applyCropAspect(ratioKey) {
    const { w: maxW, h: maxH } = this._orientedSize();
    this._state.cropAspect = ratioKey;
    if (!maxW || !maxH) return;
    if (ratioKey === 'free') {
      this._state.crop = { x: 0, y: 0, w: maxW, h: maxH };
      return;
    }
    const [rw, rh] = ratioKey.split(':').map(Number);
    const targetRatio = rw / rh;
    let cw = maxW;
    let ch = Math.round(cw / targetRatio);
    if (ch > maxH) {
      ch = maxH;
      cw = Math.round(ch * targetRatio);
    }
    this._state.crop = {
      x: Math.round((maxW - cw) / 2),
      y: Math.round((maxH - ch) / 2),
      w: Math.max(1, cw),
      h: Math.max(1, ch),
    };
  },

  _resetAllTransforms() {
    const s = this._state;
    s.rotation = 0;
    s.flipH = false;
    s.flipV = false;
    s.filters = { ...this._PRESETS.original };
    s.filterPreset = 'original';
    s.cropApplied = false;
    s.cropAspect = 'free';
    s.crop = { x: 0, y: 0, w: s.naturalW, h: s.naturalH };
    s.targetW = s.naturalW;
    s.targetH = s.naturalH;
    s.lockAspect = true;
    s.statusText = 'Reset all edits to original image.';
    s.statusTone = 'info';
  },

  _buildOrientedCanvas() {
    const s = this._state;
    const { w, h } = this._orientedSize();
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, w);
    canvas.height = Math.max(1, h);
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (s.rotation === 0 && !s.flipH && !s.flipV) {
      // Direct integer origin draw prevents sub-pixel blurring on odd dimensions
      g.drawImage(s.imgEl, 0, 0);
      return canvas;
    }
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate((s.rotation * Math.PI) / 180);
    g.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1);
    g.drawImage(s.imgEl, -s.naturalW / 2, -s.naturalH / 2);
    g.restore();
    return canvas;
  },

  _buildOutputCanvas(forFormat) {
    const s = this._state;
    const oriented = this._buildOrientedCanvas();
    const sx = s.cropApplied ? s.crop.x : 0;
    const sy = s.cropApplied ? s.crop.y : 0;
    const sw = s.cropApplied ? s.crop.w : oriented.width;
    const sh = s.cropApplied ? s.crop.h : oriented.height;
    const tw = this._clamp(Math.round(Number(s.targetW) || sw), 1, 8192);
    const th = this._clamp(Math.round(Number(s.targetH) || sh), 1, 8192);

    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const g = canvas.getContext('2d');

    // Fill crisp white background behind transparent images when exporting JPEG
    if (forFormat === 'image/jpeg') {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, tw, th);
    }

    const isResized = sw !== tw || sh !== th;
    g.imageSmoothingEnabled = isResized;
    if (isResized) {
      g.imageSmoothingQuality = 'high';
    }

    if ('filter' in g && !this._hasNeutralFilters()) {
      g.filter = this._filterString();
    }
    g.drawImage(oriented, sx, sy, sw, sh, 0, 0, tw, th);
    return canvas;
  },

  _paintPreview(container) {
    const s = this._state;
    const previewCanvas = container.querySelector('#imgPreviewCanvas');
    if (!previewCanvas || !s.imgEl) return;

    if (s.activeTab === 'crop') {
      const oriented = this._buildOrientedCanvas();
      previewCanvas.width = oriented.width;
      previewCanvas.height = oriented.height;
      const g = previewCanvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      if ('filter' in g && !this._hasNeutralFilters()) g.filter = this._filterString();
      g.drawImage(oriented, 0, 0);
      if ('filter' in g) g.filter = 'none';

      // Draw darkened mask + crisp crop box + rule-of-thirds guides
      const { x, y, w, h } = s.crop;
      g.save();
      g.fillStyle = 'rgba(13, 17, 29, 0.52)';
      g.beginPath();
      g.rect(0, 0, oriented.width, oriented.height);
      g.rect(x, y, w, h);
      g.fill('evenodd');

      g.strokeStyle = '#3f63f3';
      g.lineWidth = Math.max(2, Math.round(oriented.width / 180));
      g.strokeRect(x, y, w, h);

      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = Math.max(1, Math.round(oriented.width / 360));
      g.beginPath();
      g.moveTo(x + w / 3, y); g.lineTo(x + w / 3, y + h);
      g.moveTo(x + (w * 2) / 3, y); g.lineTo(x + (w * 2) / 3, y + h);
      g.moveTo(x, y + h / 3); g.lineTo(x + w, y + h / 3);
      g.moveTo(x, y + (h * 2) / 3); g.lineTo(x + w, y + (h * 2) / 3);
      g.stroke();
      g.restore();
    } else {
      const out = this._buildOutputCanvas(s.format);
      previewCanvas.width = out.width;
      previewCanvas.height = out.height;
      previewCanvas.getContext('2d').drawImage(out, 0, 0);
    }
  },

  _outputSignature() {
    const s = this._state;
    return JSON.stringify({
      f: s.file ? `${s.file.name}:${s.file.size}:${s.file.lastModified}` : '',
      r: s.rotation, fh: s.flipH, fv: s.flipV,
      ca: s.cropApplied, cx: s.crop.x, cy: s.crop.y, cw: s.crop.w, ch: s.crop.h,
      tw: s.targetW, th: s.targetH,
      flt: s.filters, fmt: s.format, q: s.quality,
    });
  },

  _canvasToBlob(canvas, format, quality) {
    const q = format === 'image/png' ? undefined : quality;
    const dataUrl = canvas.toDataURL(format, q);
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : format;
    const binStr = atob(dataUrl.slice(commaIdx + 1));
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i += 1) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  },

  _runSizeEstimate(container, ctx) {
    const s = this._state;
    if (!s.imgEl) return;
    const token = ++this._estimateToken;
    const sig = this._outputSignature();
    s.estimating = true;
    try {
      const isExactPassThrough = this._isUnedited() && s.file && s.file.type === s.format;
      const blob = isExactPassThrough
        ? s.file
        : this._canvasToBlob(this._buildOutputCanvas(s.format), s.format, s.quality / 100);
      if (token !== this._estimateToken) return;
      s.estimating = false;
      s.estimatedSize = blob ? blob.size : null;
      s.estimatedBlob = blob || null;
      s.estimatedKey = blob ? sig : '';
      const el = container.querySelector('#imgEstSize');
      const diffEl = container.querySelector('#imgEstDiff');
      if (el && blob) {
        el.textContent = ctx.formatBytes(blob.size);
        if (diffEl && s.file && s.file.size > 0) {
          const pct = Math.round(((s.file.size - blob.size) / s.file.size) * 100);
          diffEl.textContent = pct >= 0 ? `${pct}% smaller` : `${Math.abs(pct)}% larger`;
          diffEl.className = pct >= 0 ? 'saving' : '';
        }
      } else if (el) {
        el.textContent = '—';
      }
    } catch (err) {
      s.estimating = false;
      const el = container.querySelector('#imgEstSize');
      if (el) el.textContent = '—';
    }
  },

  _scheduleSizeEstimate(container, ctx, immediate) {
    const s = this._state;
    if (!s.imgEl) return;
    if (this._estimateTimer) clearTimeout(this._estimateTimer);
    if (immediate) {
      this._runSizeEstimate(container, ctx);
      return;
    }
    const estEl = container.querySelector('#imgEstSize');
    if (estEl) estEl.textContent = 'Estimating…';
    this._estimateTimer = setTimeout(() => this._runSizeEstimate(container, ctx), 100);
  },

  _loadImageFile(file, container, ctx) {
    const s = this._state;
    if (!file) return;
    if (!ctx.isImage(file)) {
      s.errorText = `"${file.name}" is not a supported image file. Please choose PNG, JPEG, WebP, GIF, or BMP.`;
      s.statusText = '';
      this.render(container, ctx);
      return;
    }

    if (this._objectUrl) {
      URL.revokeObjectURL(this._objectUrl);
      this._objectUrl = null;
    }

    s.file = file;
    s.imgEl = null;
    s.errorText = '';
    s.statusText = `Loading ${file.name}…`;
    s.statusTone = 'info';

    const url = URL.createObjectURL(file);
    this._objectUrl = url;
    const img = new Image();
    img.onload = () => {
      s.imgEl = img;
      s.naturalW = img.naturalWidth || 1;
      s.naturalH = img.naturalHeight || 1;
      s.rotation = 0;
      s.flipH = false;
      s.flipV = false;
      s.cropApplied = false;
      s.cropAspect = 'free';
      s.crop = { x: 0, y: 0, w: s.naturalW, h: s.naturalH };
      s.targetW = s.naturalW;
      s.targetH = s.naturalH;
      s.lockAspect = true;
      s.filters = { ...this._PRESETS.original };
      s.filterPreset = 'original';
      s.outputName = this._safeBaseName(file.name);
      s.estimatedSize = null;
      s.estimatedBlob = null;
      s.estimatedKey = '';
      s.statusText = '';
      this.render(container, ctx);
    };
    img.onerror = () => {
      if (this._objectUrl) {
        URL.revokeObjectURL(this._objectUrl);
        this._objectUrl = null;
      }
      s.file = null;
      s.imgEl = null;
      s.errorText = `Could not decode "${file.name}". Please ensure it is a valid, uncorrupted image file.`;
      s.statusText = '';
      this.render(container, ctx);
    };
    img.src = url;
  },

  _exportImage(container, ctx) {
    const s = this._state;
    if (!s.imgEl || !s.file) return;
    if (this._estimateTimer) {
      clearTimeout(this._estimateTimer);
      this._estimateTimer = null;
    }

    const finishExport = (blob, width, height) => {
      if (!blob) {
        s.statusText = 'Could not export image in this browser.';
        s.statusTone = 'error';
        this.render(container, ctx);
        return;
      }
      const ext = s.format.split('/')[1].replace('jpeg', 'jpg');
      const base = this._safeBaseName(s.outputName || s.file.name);
      const filename = `${base}-${width}x${height}.${ext}`;
      ctx.downloadBlob(blob, filename);
      const pct = s.file.size > 0 ? Math.round(((s.file.size - blob.size) / s.file.size) * 100) : 0;
      const delta = pct >= 0 ? `${pct}% smaller` : `${Math.abs(pct)}% larger`;
      s.estimatedSize = blob.size;
      s.estimatedBlob = blob;
      s.estimatedKey = this._outputSignature();
      s.statusText = `Exported ${filename} (${width}×${height} px · ${ctx.formatBytes(blob.size)} · ${delta}).`;
      s.statusTone = 'success';
      this.render(container, ctx);
    };

    try {
      // Lossless exact pass-through when no edits were applied and format matches original
      if (this._isUnedited() && s.file && s.file.type === s.format) {
        finishExport(s.file, s.naturalW, s.naturalH);
        return;
      }
      const sig = this._outputSignature();
      if (s.estimatedBlob && s.estimatedKey === sig) {
        finishExport(s.estimatedBlob, s.targetW, s.targetH);
        return;
      }
      const canvas = this._buildOutputCanvas(s.format);
      const blob = this._canvasToBlob(canvas, s.format, s.quality / 100);
      finishExport(blob, canvas.width, canvas.height);
    } catch (err) {
      s.statusText = `Export failed: ${err && err.message ? err.message : 'Unexpected error'}`;
      s.statusTone = 'error';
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
      el.addEventListener(evt, (e) => { e.preventDefault(); el.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      el.addEventListener(evt, (e) => { e.preventDefault(); el.classList.remove('dragover'); });
    });
    el.addEventListener('drop', (e) => {
      e.stopPropagation();
      if (e.dataTransfer.files && e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
    });
  },

  render(container, ctx) {
    this._injectStyles();
    const s = this._state;

    // Sync from Zipit's global queue when user selects a new image
    const queueFile = ctx.selectedFile && ctx.isImage(ctx.selectedFile)
      ? ctx.selectedFile
      : (!s.file ? ctx.files.find(ctx.isImage) || null : null);

    if (queueFile && queueFile !== s.lastQueueFile) {
      s.lastQueueFile = queueFile;
      this._loadImageFile(queueFile, container, ctx);
      return;
    }

    container.innerHTML = `
      <div class="module-header">
        <div>
          <h3>Image Editor &amp; Converter Studio</h3>
          <p>Resize, crop, rotate, flip, apply filters, compress, and convert PNG, JPEG &amp; WebP locally.</p>
        </div>
        <span class="badge ready">Canvas Studio</span>
      </div>
      <div id="imgStudioBody" class="img-studio"></div>
    `;

    const body = container.querySelector('#imgStudioBody');

    const queuedImages = ctx.files.filter(ctx.isImage);
    const pickerHtml = queuedImages.length > 1
      ? `
        <div class="field" style="margin-bottom:0; max-width:260px;">
          <label for="imgQueueSelect">Queued images</label>
          <select id="imgQueueSelect" class="select">
            ${queuedImages
              .map(
                (f, i) =>
                  `<option value="${i}" ${s.file === f ? 'selected' : ''}>${ctx.escapeHtml(f.name)} (${ctx.formatBytes(f.size)})</option>`
              )
              .join('')}
          </select>
        </div>
      `
      : '';

    body.innerHTML = `
      <div class="img-top-row">
        <div id="imgOpenDrop" class="img-drop-inline" tabindex="0" role="button" aria-label="Open an image file">
          <input id="imgOpenInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" hidden />
          <strong>${s.imgEl ? 'Replace image' : 'Open an image'}</strong> — click or drop PNG, JPG, WebP here
        </div>
        ${pickerHtml}
        ${s.imgEl ? '<button id="imgResetAll" class="btn btn-ghost btn-sm" type="button">Reset all</button>' : ''}
      </div>
      ${s.errorText ? `<div class="img-alert error">${ctx.escapeHtml(s.errorText)}</div>` : ''}
      ${s.statusText ? `<div class="img-alert ${s.statusTone === 'success' ? 'success' : s.statusTone === 'error' ? 'error' : ''}">${ctx.escapeHtml(s.statusText)}</div>` : ''}
      <div id="imgWorkspaceInner"></div>
    `;

    this._bindDrop(body.querySelector('#imgOpenDrop'), body.querySelector('#imgOpenInput'), (file) =>
      this._loadImageFile(file, container, ctx)
    );
    const qSel = body.querySelector('#imgQueueSelect');
    if (qSel) {
      qSel.addEventListener('change', () => {
        const chosen = queuedImages[Number(qSel.value)];
        if (chosen) this._loadImageFile(chosen, container, ctx);
      });
    }
    const resetAllBtn = body.querySelector('#imgResetAll');
    if (resetAllBtn) {
      resetAllBtn.addEventListener('click', () => {
        this._resetAllTransforms();
        this.render(container, ctx);
      });
    }

    const inner = body.querySelector('#imgWorkspaceInner');
    if (!s.imgEl || !s.file) {
      inner.innerHTML = `
        <div class="empty-state">
          <p>Upload a <code>PNG</code>, <code>JPG</code>, or <code>WebP</code> image to resize, crop, rotate, apply filters, and compress it right in your browser.</p>
        </div>
      `;
      return;
    }

    const oriented = this._orientedSize();
    const effectiveSrcW = s.cropApplied ? s.crop.w : oriented.w;
    const effectiveSrcH = s.cropApplied ? s.crop.h : oriented.h;
    const origFmt = this._getFormatLabel(s.file);
    const outFmt = s.format.split('/')[1].replace('jpeg', 'jpg').toUpperCase();
    const estText = s.estimatedSize !== null ? ctx.formatBytes(s.estimatedSize) : 'Estimating…';
    const estPct = s.estimatedSize !== null && s.file.size > 0
      ? Math.round(((s.file.size - s.estimatedSize) / s.file.size) * 100)
      : null;

    inner.innerHTML = `
      <div class="img-studio-grid">
        <div class="img-preview-card">
          <div class="img-canvas-stage">
            <canvas id="imgPreviewCanvas" aria-label="Live edited image preview"></canvas>
          </div>
          <div class="img-meta-grid">
            <div class="img-stat">
              <small>File</small>
              <strong class="img-filename" title="${ctx.escapeHtml(s.file.name)}">${ctx.escapeHtml(s.file.name)}</strong>
            </div>
            <div class="img-stat">
              <small>Original (${origFmt})</small>
              <strong>${s.naturalW}×${s.naturalH} · ${ctx.formatBytes(s.file.size)}</strong>
            </div>
            <div class="img-stat">
              <small>Output (${outFmt})</small>
              <strong>${s.targetW}×${s.targetH} px</strong>
            </div>
            <div class="img-stat">
              <small>Est. output size</small>
              <strong id="imgEstSize">${estText}</strong>
              <small id="imgEstDiff" class="${estPct !== null && estPct >= 0 ? 'saving' : ''}">${estPct !== null ? (estPct >= 0 ? `${estPct}% smaller` : `${Math.abs(estPct)}% larger`) : ''}</small>
            </div>
          </div>
        </div>

        <div class="img-controls-card">
          <div class="img-mode-tabs" role="tablist" aria-label="Image editing tools">
            <button class="img-mode-btn${s.activeTab === 'transform' ? ' active' : ''}" data-img-tab="transform" role="tab" aria-selected="${s.activeTab === 'transform'}" type="button">Resize &amp; Rotate</button>
            <button class="img-mode-btn${s.activeTab === 'crop' ? ' active' : ''}" data-img-tab="crop" role="tab" aria-selected="${s.activeTab === 'crop'}" type="button">Crop</button>
            <button class="img-mode-btn${s.activeTab === 'filters' ? ' active' : ''}" data-img-tab="filters" role="tab" aria-selected="${s.activeTab === 'filters'}" type="button">Filters</button>
            <button class="img-mode-btn${s.activeTab === 'export' ? ' active' : ''}" data-img-tab="export" role="tab" aria-selected="${s.activeTab === 'export'}" type="button">Export</button>
          </div>
          <div id="imgTabPanel" class="img-panel"></div>
          <div class="toolbar" style="margin-top:0.95rem; padding-top:0.85rem; border-top:1px solid var(--border); justify-content:space-between;">
            <span class="img-note">${outFmt} · ${s.targetW}×${s.targetH} px</span>
            <button id="imgExportBtn" class="btn btn-primary" type="button">Export &amp; Download</button>
          </div>
        </div>
      </div>
    `;

    inner.querySelectorAll('[data-img-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        s.activeTab = btn.dataset.imgTab;
        this.render(container, ctx);
      });
    });
    inner.querySelector('#imgExportBtn').addEventListener('click', () => this._exportImage(container, ctx));

    const panel = inner.querySelector('#imgTabPanel');
    if (s.activeTab === 'transform') this._renderTransformTab(panel, container, ctx, effectiveSrcW, effectiveSrcH);
    else if (s.activeTab === 'crop') this._renderCropTab(panel, container, ctx, oriented);
    else if (s.activeTab === 'filters') this._renderFiltersTab(panel, container, ctx);
    else if (s.activeTab === 'export') this._renderExportTab(panel, container, ctx);

    this._paintPreview(container);
    this._scheduleSizeEstimate(container, ctx, true);
  },

  _renderTransformTab(panel, container, ctx, baseW, baseH) {
    const s = this._state;
    const aspect = baseW / baseH || 1;

    panel.innerHTML = `
      <div>
        <p class="img-section-label">Resize Dimensions</p>
        <div class="img-fields-2">
          <div class="field" style="margin-bottom:0;">
            <label for="imgWidth">Width (px)</label>
            <input id="imgWidth" class="input" type="number" min="1" max="8192" value="${s.targetW}" />
          </div>
          <div class="field" style="margin-bottom:0;">
            <label for="imgHeight">Height (px)</label>
            <input id="imgHeight" class="input" type="number" min="1" max="8192" value="${s.targetH}" />
          </div>
        </div>
        <label style="display:inline-flex;align-items:center;gap:0.45rem;margin-top:0.55rem;font-size:0.83rem;font-weight:600;cursor:pointer;">
          <input id="imgLockAspect" type="checkbox" ${s.lockAspect ? 'checked' : ''} /> Lock aspect ratio
        </label>
      </div>

      <div>
        <p class="img-section-label">Quick Scale Presets</p>
        <div class="img-chip-row">
          <button class="img-chip img-scale" data-scale="0.25" type="button">25%</button>
          <button class="img-chip img-scale" data-scale="0.5" type="button">50%</button>
          <button class="img-chip img-scale" data-scale="0.75" type="button">75%</button>
          <button class="img-chip img-scale" data-scale="1" type="button">100%</button>
          <button class="img-chip img-width-preset" data-w="1280" type="button">1280px W</button>
          <button class="img-chip img-width-preset" data-w="1920" type="button">1920px W</button>
        </div>
      </div>

      <div>
        <p class="img-section-label">Rotate &amp; Flip (${s.rotation}°)</p>
        <div class="img-chip-row">
          <button id="imgRotCCW" class="img-chip" type="button">↺ 90°</button>
          <button id="imgRotCW" class="img-chip" type="button">↻ 90°</button>
          <button id="imgRot180" class="img-chip" type="button">180°</button>
          <button id="imgFlipH" class="img-chip${s.flipH ? ' active' : ''}" aria-pressed="${s.flipH}" type="button">Flip H</button>
          <button id="imgFlipV" class="img-chip${s.flipV ? ' active' : ''}" aria-pressed="${s.flipV}" type="button">Flip V</button>
        </div>
      </div>
    `;

    const wIn = panel.querySelector('#imgWidth');
    const hIn = panel.querySelector('#imgHeight');
    const lock = panel.querySelector('#imgLockAspect');

    const updateDims = (newW, newH) => {
      s.targetW = this._clamp(Math.round(newW), 1, 8192);
      s.targetH = this._clamp(Math.round(newH), 1, 8192);
      wIn.value = s.targetW;
      hIn.value = s.targetH;
      this._paintPreview(container);
      this._scheduleSizeEstimate(container, ctx);
    };

    wIn.addEventListener('input', () => {
      const nw = Number(wIn.value);
      if (!nw || nw < 1) return;
      const nh = lock.checked ? Math.max(1, Math.round(nw / aspect)) : s.targetH;
      updateDims(nw, nh);
    });
    hIn.addEventListener('input', () => {
      const nh = Number(hIn.value);
      if (!nh || nh < 1) return;
      const nw = lock.checked ? Math.max(1, Math.round(nh * aspect)) : s.targetW;
      updateDims(nw, nh);
    });
    lock.addEventListener('change', () => { s.lockAspect = lock.checked; });

    panel.querySelectorAll('.img-scale').forEach((btn) =>
      btn.addEventListener('click', () => {
        const f = Number(btn.dataset.scale);
        updateDims(baseW * f, baseH * f);
      })
    );
    panel.querySelectorAll('.img-width-preset').forEach((btn) =>
      btn.addEventListener('click', () => {
        const nw = Number(btn.dataset.w);
        updateDims(nw, nw / aspect);
      })
    );

    const rotateBy = (deg) => {
      const prevSwapped = s.rotation === 90 || s.rotation === 270;
      s.rotation = (s.rotation + deg + 360) % 360;
      const nowSwapped = s.rotation === 90 || s.rotation === 270;
      if (prevSwapped !== nowSwapped) {
        const tmp = s.targetW; s.targetW = s.targetH; s.targetH = tmp;
        this._resetCropToFull();
      }
      this.render(container, ctx);
    };

    panel.querySelector('#imgRotCCW').addEventListener('click', () => rotateBy(-90));
    panel.querySelector('#imgRotCW').addEventListener('click', () => rotateBy(90));
    panel.querySelector('#imgRot180').addEventListener('click', () => rotateBy(180));
    panel.querySelector('#imgFlipH').addEventListener('click', () => { s.flipH = !s.flipH; this.render(container, ctx); });
    panel.querySelector('#imgFlipV').addEventListener('click', () => { s.flipV = !s.flipV; this.render(container, ctx); });
  },

  _renderCropTab(panel, container, ctx, oriented) {
    const s = this._state;
    const ratios = ['free', '1:1', '16:9', '4:3', '3:2', '9:16'];

    panel.innerHTML = `
      <div>
        <p class="img-section-label">Aspect Ratio Presets</p>
        <div class="img-chip-row">
          ${ratios
            .map(
              (r) =>
                `<button class="img-chip img-crop-ratio${s.cropAspect === r ? ' active' : ''}" data-ratio="${r}" type="button">${r === 'free' ? 'Full' : r}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="img-fields-2">
        <div class="field" style="margin-bottom:0;">
          <label for="cropX">X (px)</label>
          <input id="cropX" class="input" type="number" min="0" max="${Math.max(0, oriented.w - 1)}" value="${s.crop.x}" />
        </div>
        <div class="field" style="margin-bottom:0;">
          <label for="cropY">Y (px)</label>
          <input id="cropY" class="input" type="number" min="0" max="${Math.max(0, oriented.h - 1)}" value="${s.crop.y}" />
        </div>
        <div class="field" style="margin-bottom:0;">
          <label for="cropW">Width (px)</label>
          <input id="cropW" class="input" type="number" min="1" max="${oriented.w}" value="${s.crop.w}" />
        </div>
        <div class="field" style="margin-bottom:0;">
          <label for="cropH">Height (px)</label>
          <input id="cropH" class="input" type="number" min="1" max="${oriented.h}" value="${s.crop.h}" />
        </div>
      </div>

      <p class="img-note">Preview shows the darkened mask outside your crop region (${oriented.w}×${oriented.h} px oriented canvas).</p>

      <div class="toolbar">
        <button id="imgApplyCrop" class="btn btn-primary btn-sm" type="button">Apply Crop</button>
        <button id="imgResetCrop" class="btn btn-ghost btn-sm" type="button">Reset Crop</button>
      </div>
    `;

    panel.querySelectorAll('.img-crop-ratio').forEach((btn) =>
      btn.addEventListener('click', () => {
        this._applyCropAspect(btn.dataset.ratio);
        this.render(container, ctx);
      })
    );

    const bindCropInput = (id, key) => {
      panel.querySelector(id).addEventListener('input', (e) => {
        s.crop[key] = Number(e.target.value);
        this._clampCrop();
        this._paintPreview(container);
      });
    };
    bindCropInput('#cropX', 'x');
    bindCropInput('#cropY', 'y');
    bindCropInput('#cropW', 'w');
    bindCropInput('#cropH', 'h');

    panel.querySelector('#imgApplyCrop').addEventListener('click', () => {
      this._clampCrop();
      s.cropApplied = true;
      s.targetW = s.crop.w;
      s.targetH = s.crop.h;
      s.activeTab = 'transform';
      s.statusText = `Crop applied: ${s.crop.w}×${s.crop.h} px.`;
      s.statusTone = 'success';
      this.render(container, ctx);
    });

    panel.querySelector('#imgResetCrop').addEventListener('click', () => {
      this._resetCropToFull();
      s.targetW = oriented.w;
      s.targetH = oriented.h;
      s.statusText = 'Crop reset to full image.';
      s.statusTone = 'info';
      this.render(container, ctx);
    });
  },

  _renderFiltersTab(panel, container, ctx) {
    const s = this._state;
    const f = s.filters;
    const sliders = [
      { key: 'brightness', label: 'Brightness', min: 50, max: 150, unit: '%' },
      { key: 'contrast',   label: 'Contrast',   min: 50, max: 150, unit: '%' },
      { key: 'saturate',   label: 'Saturation', min: 0,  max: 200, unit: '%' },
      { key: 'grayscale',  label: 'Grayscale',  min: 0,  max: 100, unit: '%' },
      { key: 'sepia',      label: 'Sepia',      min: 0,  max: 100, unit: '%' },
      { key: 'blur',       label: 'Blur',       min: 0,  max: 10,  unit: 'px' },
    ];
    const presetList = [
      { id: 'original', label: 'Original' },
      { id: 'bw',       label: 'B&W' },
      { id: 'warm',     label: 'Warm' },
      { id: 'vintage',  label: 'Vintage' },
      { id: 'vivid',    label: 'Vivid' },
    ];

    panel.innerHTML = `
      <div>
        <p class="img-section-label">One-Click Presets</p>
        <div class="img-chip-row">
          ${presetList
            .map(
              (p) =>
                `<button class="img-chip img-filter-preset${s.filterPreset === p.id ? ' active' : ''}" data-preset="${p.id}" type="button">${p.label}</button>`
            )
            .join('')}
        </div>
      </div>

      ${sliders
        .map(
          (sl) => `
            <div class="img-slider-row">
              <label for="flt-${sl.key}"><span>${sl.label}</span><span id="flt-val-${sl.key}">${f[sl.key]}${sl.unit}</span></label>
              <input id="flt-${sl.key}" type="range" min="${sl.min}" max="${sl.max}" step="1" value="${f[sl.key]}" />
            </div>
          `
        )
        .join('')}

      <div class="toolbar">
        <button id="imgResetFilters" class="btn btn-ghost btn-sm" type="button">Reset filters</button>
      </div>
    `;

    panel.querySelectorAll('.img-filter-preset').forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.dataset.preset;
        s.filterPreset = id;
        s.filters = { ...this._PRESETS[id] };
        this.render(container, ctx);
      })
    );

    sliders.forEach((sl) => {
      panel.querySelector(`#flt-${sl.key}`).addEventListener('input', (e) => {
        s.filters[sl.key] = Number(e.target.value);
        s.filterPreset = '';
        panel.querySelector(`#flt-val-${sl.key}`).textContent = `${s.filters[sl.key]}${sl.unit}`;
        this._paintPreview(container);
        this._scheduleSizeEstimate(container, ctx);
      });
    });

    panel.querySelector('#imgResetFilters').addEventListener('click', () => {
      s.filters = { ...this._PRESETS.original };
      s.filterPreset = 'original';
      this.render(container, ctx);
    });
  },

  _renderExportTab(panel, container, ctx) {
    const s = this._state;
    const isPng = s.format === 'image/png';

    panel.innerHTML = `
      <div class="field" style="margin-bottom:0;">
        <label for="imgOutName">Output filename (without extension)</label>
        <input id="imgOutName" class="input" type="text" value="${ctx.escapeHtml(s.outputName)}" placeholder="edited-image" />
      </div>

      <div class="field" style="margin-bottom:0;">
        <label for="imgFormat">Output format</label>
        <select id="imgFormat" class="select">
          <option value="image/png" ${s.format === 'image/png' ? 'selected' : ''}>PNG (lossless, maximum sharpness)</option>
          <option value="image/webp" ${s.format === 'image/webp' ? 'selected' : ''}>WebP (best web compression)</option>
          <option value="image/jpeg" ${s.format === 'image/jpeg' ? 'selected' : ''}>JPEG (small photo, white background)</option>
        </select>
      </div>

      <div class="img-slider-row">
        <label for="imgQuality"><span>Compression quality</span><span id="imgQualityVal">${isPng ? 'Lossless' : `${s.quality}%`}</span></label>
        <input id="imgQuality" type="range" min="10" max="100" value="${s.quality}" ${isPng ? 'disabled' : ''} />
      </div>

      <p class="img-note">
        ${
          isPng
            ? 'PNG is lossless — quality slider does not apply. Switch to WebP or JPEG for smaller file sizes.'
            : s.format === 'image/jpeg'
              ? 'JPEG does not support transparency; transparent areas are filled cleanly with white.'
              : 'WebP keeps high visual quality with significantly smaller sizes and transparency support.'
        }
      </p>
    `;

    panel.querySelector('#imgOutName').addEventListener('input', (e) => { s.outputName = e.target.value; });
    panel.querySelector('#imgFormat').addEventListener('change', (e) => {
      s.format = e.target.value;
      this.render(container, ctx);
    });
    panel.querySelector('#imgQuality').addEventListener('input', (e) => {
      s.quality = Number(e.target.value);
      const val = panel.querySelector('#imgQualityVal');
      if (val) val.textContent = `${s.quality}%`;
      this._scheduleSizeEstimate(container, ctx);
    });
  },
};
