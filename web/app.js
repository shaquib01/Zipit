(() => {
  const TOOL_LABELS = {
    images: 'Images',
    text: 'Text / CSV',
    archives: 'Archives / ZIP',
    pdf: 'PDF & Docs',
  };

  const THEME_STORAGE_KEY = 'zipit-theme';

  const state = {
    files: [],
    selectedIndex: -1,
    activeTab: 'images',
    searchQuery: '',
    dragDepth: 0,
  };

  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const browseBtn = document.getElementById('browseBtn');
  const topbarUploadBtn = document.getElementById('topbarUploadBtn');
  const queueCount = document.getElementById('queueCount');
  const queueEmpty = document.getElementById('queueEmpty');
  const queueSearchWrap = document.getElementById('queueSearchWrap');
  const queueSearch = document.getElementById('queueSearch');
  const queueList = document.getElementById('queueList');
  const queueSummary = document.getElementById('queueSummary');
  const queueTotalSize = document.getElementById('queueTotalSize');
  const clearQueueBtn = document.getElementById('clearQueueBtn');
  const workspaceContent = document.getElementById('workspaceContent');
  const selectedFileBar = document.getElementById('selectedFileBar');
  const selectedFileBadge = document.getElementById('selectedFileBadge');
  const selectedFileName = document.getElementById('selectedFileName');
  const selectedFileMeta = document.getElementById('selectedFileMeta');
  const selectedFileRemove = document.getElementById('selectedFileRemove');
  const statFileCount = document.getElementById('statFileCount');
  const statTotalSize = document.getElementById('statTotalSize');
  const statActiveTool = document.getElementById('statActiveTool');
  const dragOverlay = document.getElementById('dragOverlay');
  const toastContainer = document.getElementById('toastContainer');
  const themeToggle = document.getElementById('themeToggle');
  const themeIconMoon = document.getElementById('themeIconMoon');
  const themeIconSun = document.getElementById('themeIconSun');
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebarClose = document.getElementById('sidebarClose');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');
  const tabButtons = Array.from(document.querySelectorAll('.tab'));
  const navCountEls = {
    images: document.querySelector('[data-count="images"]'),
    text: document.querySelector('[data-count="text"]'),
    archives: document.querySelector('[data-count="archives"]'),
    pdf: document.querySelector('[data-count="pdf"]'),
  };

  // File classification helpers (also passed into window.ZipitModules.* unchanged)
  const isImage = (file) => file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name);
  const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const isArchive = (file) => /\.(zip|rar|7z|tar|gz)$/i.test(file.name);
  const isTextLike = (file) =>
    file.type.startsWith('text/') ||
    /\.(txt|md|csv|json|xml|html?|css|js|ts|py|java|c|cpp|yml|yaml|log)$/i.test(file.name);

  const detectTab = (file) => {
    if (isImage(file)) return 'images';
    if (isPdf(file)) return 'pdf';
    if (isArchive(file)) return 'archives';
    if (isTextLike(file)) return 'text';
    return state.activeTab;
  };

  const fileCategory = (file) => {
    if (isImage(file)) return 'Image';
    if (isPdf(file)) return 'PDF';
    if (isArchive(file)) return 'Archive';
    if (isTextLike(file)) return 'Text';
    return 'File';
  };

  const fileCategoryClass = (file) => {
    if (isImage(file)) return 'cat-image';
    if (isPdf(file)) return 'cat-pdf';
    if (isArchive(file)) return 'cat-archive';
    if (isTextLike(file)) return 'cat-text';
    return '';
  };

  const getFileFormat = (file) => {
    const match = file.name.match(/\.([a-z0-9]+)$/i);
    if (match) return match[1].toUpperCase();
    if (file.type && file.type.includes('/')) {
      return file.type.split('/')[1].replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase() || 'FILE';
    }
    return 'FILE';
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  };

  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const downloadBlob = (blob, filename) => {
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const showToast = (message) => {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 2800);
  };

  // Theme management (Light by default, persisted in localStorage)
  const syncThemeUI = () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const isDark = current === 'dark';
    themeIconMoon.classList.toggle('hidden', isDark);
    themeIconSun.classList.toggle('hidden', !isDark);
    const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
  };

  const setTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (e) {}
    syncThemeUI();
  };

  // Mobile sidebar drawer
  const setSidebarOpen = (open) => {
    document.body.classList.toggle('sidebar-open', open);
    sidebarToggle.setAttribute('aria-expanded', String(open));
  };

  // Render dashboard metrics & sidebar counts
  const renderStats = () => {
    const totalBytes = state.files.reduce((sum, f) => sum + (f.size || 0), 0);
    const formattedTotal = formatBytes(totalBytes);

    statFileCount.textContent = String(state.files.length);
    statTotalSize.textContent = formattedTotal;
    statActiveTool.textContent = TOOL_LABELS[state.activeTab] || state.activeTab;

    queueCount.textContent = String(state.files.length);
    queueTotalSize.textContent = formattedTotal;

    const counts = { images: 0, text: 0, archives: 0, pdf: 0 };
    state.files.forEach((file) => {
      if (isImage(file)) counts.images += 1;
      else if (isPdf(file)) counts.pdf += 1;
      else if (isArchive(file)) counts.archives += 1;
      else if (isTextLike(file)) counts.text += 1;
    });

    Object.keys(counts).forEach((key) => {
      if (navCountEls[key]) navCountEls[key].textContent = String(counts[key]);
    });
  };

  const renderSelectedFileBar = () => {
    const file = state.files[state.selectedIndex] || null;
    selectedFileBar.classList.toggle('hidden', !file);
    if (!file) return;

    const format = getFileFormat(file);
    const category = fileCategory(file);
    selectedFileBadge.textContent = format;
    selectedFileName.textContent = file.name;
    selectedFileMeta.textContent = `${category} · ${formatBytes(file.size)} · Modified ${new Date(file.lastModified).toLocaleDateString()}`;
  };

  const removeFileAt = (index) => {
    const removed = state.files[index];
    if (!removed) return;
    const wasSelected = index === state.selectedIndex;
    state.files.splice(index, 1);
    if (state.selectedIndex >= state.files.length) {
      state.selectedIndex = state.files.length - 1;
    } else if (index < state.selectedIndex) {
      state.selectedIndex -= 1;
    }
    showToast(`Removed ${removed.name}`);
    renderStats();
    renderQueue();
    renderSelectedFileBar();
    if (wasSelected || state.activeTab === 'archives' || state.activeTab === 'pdf') {
      renderWorkspace();
    }
  };

  const renderQueue = () => {
    const hasFiles = state.files.length > 0;
    queueEmpty.classList.toggle('hidden', hasFiles);
    clearQueueBtn.classList.toggle('hidden', !hasFiles);
    queueSearchWrap.classList.toggle('hidden', !hasFiles);
    queueSummary.classList.toggle('hidden', !hasFiles);
    queueList.innerHTML = '';

    if (!hasFiles) return;

    const query = state.searchQuery.trim().toLowerCase();
    const visible = state.files
      .map((file, index) => ({ file, index }))
      .filter(({ file }) => {
        if (!query) return true;
        return (
          file.name.toLowerCase().includes(query) ||
          getFileFormat(file).toLowerCase().includes(query) ||
          fileCategory(file).toLowerCase().includes(query)
        );
      });

    if (!visible.length) {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'queue-empty';
      emptyLi.innerHTML = '<small>No files match your filter.</small>';
      queueList.appendChild(emptyLi);
      return;
    }

    visible.forEach(({ file, index }) => {
      const li = document.createElement('li');
      li.className = `queue-item${index === state.selectedIndex ? ' selected' : ''}`;
      li.setAttribute('tabindex', '0');
      li.setAttribute('role', 'button');
      li.setAttribute('aria-label', `Select ${file.name}`);

      const format = getFileFormat(file);
      const catClass = fileCategoryClass(file);

      li.innerHTML = `
        <div class="queue-item-body">
          <span class="queue-item-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
          <span class="queue-item-meta">
            <span class="format-tag ${catClass}">${escapeHtml(format)}</span>
            <span>${formatBytes(file.size)}</span>
          </span>
        </div>
        <button class="queue-remove-btn" type="button" aria-label="Remove ${escapeHtml(file.name)}" title="Remove file">&times;</button>
      `;

      const selectItem = () => {
        state.selectedIndex = index;
        setActiveTab(detectTab(file));
        setSidebarOpen(false);
      };

      li.addEventListener('click', (event) => {
        if (event.target.closest('.queue-remove-btn')) return;
        selectItem();
      });

      li.addEventListener('keydown', (event) => {
        if (event.target.closest('.queue-remove-btn')) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectItem();
        }
      });

      li.querySelector('.queue-remove-btn').addEventListener('click', () => removeFileAt(index));

      queueList.appendChild(li);
    });
  };

  const renderWorkspace = () => {
    const mod = window.ZipitModules[state.activeTab];
    if (!mod) return;
    mod.render(workspaceContent, {
      files: state.files,
      selectedFile: state.files[state.selectedIndex] || null,
      isImage,
      isPdf,
      isArchive,
      isTextLike,
      formatBytes,
      escapeHtml,
      downloadBlob,
    });
  };

  const renderAll = () => {
    renderStats();
    renderQueue();
    renderSelectedFileBar();
    renderWorkspace();
  };

  const setActiveTab = (tabName) => {
    state.activeTab = tabName;
    tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    renderAll();
  };

  const addFiles = (incoming) => {
    const list = Array.from(incoming || []);
    if (!list.length) return;
    const firstNewIndex = state.files.length;
    state.files.push(...list);
    state.selectedIndex = firstNewIndex;
    state.searchQuery = '';
    queueSearch.value = '';
    showToast(list.length === 1 ? `Added ${list[0].name}` : `Added ${list.length} files`);
    setActiveTab(detectTab(list[0]));
  };

  const openFilePicker = () => fileInput.click();

  // Upload events
  browseBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    openFilePicker();
  });

  topbarUploadBtn.addEventListener('click', openFilePicker);
  dropZone.addEventListener('click', openFilePicker);
  dropZone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openFilePicker();
    }
  });

  fileInput.addEventListener('change', () => {
    addFiles(fileInput.files);
    fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    dropZone.addEventListener(evt, (event) => {
      event.preventDefault();
      dropZone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropZone.addEventListener(evt, (event) => {
      event.preventDefault();
      dropZone.classList.remove('dragover');
    });
  });

  dropZone.addEventListener('drop', (event) => {
    addFiles(event.dataTransfer.files);
  });

  // Global window drag-and-drop overlay
  const hasFilesTransfer = (event) =>
    event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files');

  window.addEventListener('dragenter', (event) => {
    if (!hasFilesTransfer(event)) return;
    event.preventDefault();
    state.dragDepth += 1;
    dragOverlay.classList.remove('hidden');
  });

  window.addEventListener('dragover', (event) => {
    if (!hasFilesTransfer(event)) return;
    event.preventDefault();
  });

  window.addEventListener('dragleave', (event) => {
    if (!hasFilesTransfer(event)) return;
    state.dragDepth = Math.max(0, state.dragDepth - 1);
    if (state.dragDepth === 0) dragOverlay.classList.add('hidden');
  });

  window.addEventListener('drop', (event) => {
    if (!hasFilesTransfer(event)) return;
    event.preventDefault();
    state.dragDepth = 0;
    dragOverlay.classList.add('hidden');
    if (event.target.closest('#dropZone')) return;
    addFiles(event.dataTransfer.files);
  });

  // Queue & selection events
  queueSearch.addEventListener('input', () => {
    state.searchQuery = queueSearch.value;
    renderQueue();
  });

  clearQueueBtn.addEventListener('click', () => {
    state.files = [];
    state.selectedIndex = -1;
    state.searchQuery = '';
    queueSearch.value = '';
    showToast('Cleared all uploaded files');
    renderAll();
  });

  selectedFileRemove.addEventListener('click', () => {
    if (state.selectedIndex >= 0) removeFileAt(state.selectedIndex);
  });

  // Tool navigation events
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveTab(btn.dataset.tab);
      setSidebarOpen(false);
    });
  });

  // Sidebar drawer events (mobile)
  sidebarToggle.addEventListener('click', () => {
    setSidebarOpen(!document.body.classList.contains('sidebar-open'));
  });
  sidebarClose.addEventListener('click', () => setSidebarOpen(false));
  sidebarBackdrop.addEventListener('click', () => setSidebarOpen(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('sidebar-open')) {
      setSidebarOpen(false);
    }
  });

  // Theme toggle
  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    setTheme(current === 'dark' ? 'light' : 'dark');
  });

  // Initial paint
  syncThemeUI();
  renderAll();
})();
