let monaco;
const editors = {};
const tabs = [];
let activeTabId = null;
let tabIdCounter = 0;
let preferences = {};
let zoomLevel = 100;
let splitViewActive = false;
let isRecordingMacro = false;
let macroActions = [];
let savedMacros = [];
let secondaryEditorTabId = null;

const api = window.electronAPI;

async function initApp() {
  await loadMonaco();
  preferences = await api.getPreferences();
  applyTheme(preferences.theme || 'dark');

  const session = preferences.restoreSession ? await api.getSession() : null;

  if (session && session.tabs && session.tabs.length > 0) {
    await restoreSession(session);
  } else {
    createNewTab();
  }

  setupEventListeners();
  setupDragAndDrop();
  setupMenuActions();
}

function loadMonaco() {
  return new Promise((resolve) => {
    const basePath = api.getMonacoPath();
    const amdLoader = document.createElement('script');
    amdLoader.src = `file://${basePath}/vs/loader.js`;
    amdLoader.onload = () => {
      window.require.config({ paths: { vs: `file://${basePath}/vs` } });
      window.require(['vs/editor/editor.main'], (m) => {
        monaco = m;
        defineCustomThemes();
        resolve();
      });
    };
    document.head.appendChild(amdLoader);
  });
}

function defineCustomThemes() {
  monaco.editor.defineTheme('notepad-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
      { token: 'keyword', foreground: '569CD6' },
      { token: 'string', foreground: 'CE9178' },
      { token: 'number', foreground: 'B5CEA8' },
      { token: 'type', foreground: '4EC9B0' },
    ],
    colors: {
      'editor.background': '#1e1e1e',
      'editor.foreground': '#d4d4d4',
      'editorLineNumber.foreground': '#858585',
      'editorLineNumber.activeForeground': '#c6c6c6',
      'editor.selectionBackground': '#264f78',
      'editor.lineHighlightBackground': '#2a2d2e',
      'editorCursor.foreground': '#aeafad',
      'editorWhitespace.foreground': '#3b3b3b',
    },
  });

  monaco.editor.defineTheme('notepad-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '008000', fontStyle: 'italic' },
      { token: 'keyword', foreground: '0000FF' },
      { token: 'string', foreground: 'A31515' },
      { token: 'number', foreground: '098658' },
      { token: 'type', foreground: '267f99' },
    ],
    colors: {
      'editor.background': '#ffffff',
      'editor.foreground': '#000000',
      'editorLineNumber.foreground': '#237893',
      'editor.selectionBackground': '#add6ff',
      'editor.lineHighlightBackground': '#f5f5f5',
    },
  });
}

function getEditorOptions() {
  return {
    theme: preferences.theme === 'light' ? 'notepad-light' : 'notepad-dark',
    fontSize: preferences.fontSize || 14,
    tabSize: preferences.tabSize || 4,
    wordWrap: preferences.wordWrap ? 'on' : 'off',
    minimap: { enabled: preferences.minimap !== false },
    lineNumbers: preferences.lineNumbers !== false ? 'on' : 'off',
    renderWhitespace: preferences.whitespace ? 'all' : 'none',
    scrollBeyondLastLine: true,
    automaticLayout: true,
    fontFamily: "'SF Mono', Menlo, Monaco, 'Courier New', monospace",
    fontLigatures: true,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    smoothScrolling: true,
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: true },
    folding: true,
    foldingStrategy: 'indentation',
    showFoldingControls: 'mouseover',
    renderLineHighlight: 'all',
    occurrencesHighlight: 'singleFile',
    selectionHighlight: true,
    scrollbar: {
      verticalScrollbarSize: 10,
      horizontalScrollbarSize: 10,
    },
    padding: { top: 8 },
  };
}

function createEditor(containerId) {
  const container = document.getElementById(containerId);
  return monaco.editor.create(container, getEditorOptions());
}

function getLanguageFromPath(filePath) {
  if (!filePath) return 'plaintext';
  const ext = api.pathExtname(filePath).toLowerCase().slice(1);
  const basename = api.pathBasename(filePath).toLowerCase();

  if (basename === 'dockerfile') return 'dockerfile';
  if (basename === 'makefile' || basename === 'gnumakefile') return 'makefile';

  const map = {
    js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    py: 'python', pyw: 'python',
    java: 'java', kt: 'kotlin', kts: 'kotlin',
    c: 'c', h: 'c',
    cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', hxx: 'cpp',
    cs: 'csharp', go: 'go', rs: 'rust',
    rb: 'ruby', erb: 'ruby', php: 'php', swift: 'swift',
    m: 'objective-c', mm: 'objective-c',
    html: 'html', htm: 'html', css: 'css',
    scss: 'scss', less: 'less',
    json: 'json', jsonc: 'json',
    xml: 'xml', svg: 'xml', xsl: 'xml',
    yaml: 'yaml', yml: 'yaml',
    md: 'markdown', mdx: 'markdown',
    sql: 'sql',
    sh: 'shell', bash: 'shell', zsh: 'shell',
    bat: 'bat', cmd: 'bat',
    ps1: 'powershell',
    r: 'r', R: 'r', lua: 'lua',
    perl: 'perl', pl: 'perl',
    txt: 'plaintext', log: 'plaintext',
    ini: 'ini', cfg: 'ini', conf: 'ini', toml: 'ini',
    graphql: 'graphql', gql: 'graphql',
    proto: 'protobuf', dart: 'dart', scala: 'scala',
    clj: 'clojure', cljs: 'clojure',
    ex: 'elixir', exs: 'elixir',
    pas: 'pascal', vb: 'vb',
    fsx: 'fsharp', fs: 'fsharp',
  };
  return map[ext] || 'plaintext';
}

function createNewTab(fileData) {
  const id = `tab-${++tabIdCounter}`;
  const tab = {
    id,
    filePath: fileData?.filePath || null,
    title: fileData?.filePath ? api.pathBasename(fileData.filePath) : `Untitled-${tabIdCounter}`,
    content: fileData?.content || '',
    originalContent: fileData?.content || '',
    encoding: fileData?.encoding || 'utf-8',
    eol: fileData?.eol || 'LF',
    language: fileData?.filePath ? getLanguageFromPath(fileData.filePath) : 'plaintext',
    dirty: false,
    size: fileData?.size || 0,
    cursorPosition: { lineNumber: 1, column: 1 },
    scrollPosition: { scrollTop: 0, scrollLeft: 0 },
    viewState: null,
    bookmarks: [],
  };

  tabs.push(tab);
  renderTab(tab);
  activateTab(id);

  if (tab.filePath) {
    api.watchFile(tab.filePath);
  }
  return id;
}

function renderTab(tab) {
  const container = document.getElementById('tab-container');
  const el = document.createElement('div');
  el.className = 'tab';
  el.dataset.tabId = tab.id;
  el.innerHTML = `
    <span class="tab-title" title="${tab.filePath || tab.title}">${tab.title}</span>
    <span class="tab-dirty"></span>
    <span class="tab-close">&times;</span>
  `;

  el.addEventListener('click', (e) => {
    if (!e.target.classList.contains('tab-close')) {
      activateTab(tab.id);
    }
  });

  el.querySelector('.tab-close').addEventListener('click', (e) => {
    e.stopPropagation();
    closeTab(tab.id);
  });

  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showTabContextMenu(e, tab.id);
  });

  container.appendChild(el);
}

function activateTab(id) {
  if (activeTabId === id) return;

  const prevTab = tabs.find((t) => t.id === activeTabId);
  if (prevTab && editors.primary) {
    prevTab.viewState = editors.primary.saveViewState();
    prevTab.content = editors.primary.getValue();
  }

  activeTabId = id;
  const tab = tabs.find((t) => t.id === id);
  if (!tab) return;

  document.querySelectorAll('.tab').forEach((el) => el.classList.remove('active'));
  const tabEl = document.querySelector(`.tab[data-tab-id="${id}"]`);
  if (tabEl) {
    tabEl.classList.add('active');
    tabEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }

  if (!editors.primary) {
    editors.primary = createEditor('editor-container-primary');
    setupEditorListeners(editors.primary);
  }

  const model = monaco.editor.createModel(tab.content, tab.language);
  const oldModel = editors.primary.getModel();
  editors.primary.setModel(model);
  if (oldModel) oldModel.dispose();

  if (tab.viewState) {
    editors.primary.restoreViewState(tab.viewState);
  }

  updateStatusBar();
  updateWindowTitle();
  applyBookmarkDecorations();
}

function setupEditorListeners(editor) {
  editor.onDidChangeModelContent(() => {
    const tab = tabs.find((t) => t.id === activeTabId);
    if (!tab) return;

    tab.content = editor.getValue();
    const wasDirty = tab.dirty;
    tab.dirty = tab.content !== tab.originalContent;

    if (wasDirty !== tab.dirty) {
      updateTabDirtyState(tab.id, tab.dirty);
      updateWindowTitle();
    }
  });

  editor.onDidChangeCursorPosition((e) => {
    const tab = tabs.find((t) => t.id === activeTabId);
    if (tab) tab.cursorPosition = e.position;
    updateStatusBar();
  });

  editor.onDidChangeCursorSelection(() => updateStatusBar());

  editor.onDidScrollChange((e) => {
    const tab = tabs.find((t) => t.id === activeTabId);
    if (tab) tab.scrollPosition = { scrollTop: e.scrollTop, scrollLeft: e.scrollLeft };
  });
}

function updateTabDirtyState(tabId, dirty) {
  const tabEl = document.querySelector(`.tab[data-tab-id="${tabId}"]`);
  if (tabEl) tabEl.classList.toggle('dirty', dirty);
}

async function closeTab(id) {
  const tab = tabs.find((t) => t.id === id);
  if (!tab) return;

  if (tab.dirty) {
    const result = await api.showConfirmDialog(`Do you want to save changes to ${tab.title}?`);
    if (result === 0) await saveTab(id);
    else if (result === 2) return;
  }

  if (tab.filePath) api.unwatchFile(tab.filePath);

  const idx = tabs.findIndex((t) => t.id === id);
  tabs.splice(idx, 1);

  const tabEl = document.querySelector(`.tab[data-tab-id="${id}"]`);
  if (tabEl) tabEl.remove();

  if (tabs.length === 0) {
    createNewTab();
  } else if (activeTabId === id) {
    const newIdx = Math.min(idx, tabs.length - 1);
    activateTab(tabs[newIdx].id);
  }
}

async function saveTab(id) {
  const tab = tabs.find((t) => t.id === (id || activeTabId));
  if (!tab) return;

  if (editors.primary && tab.id === activeTabId) {
    tab.content = editors.primary.getValue();
  }

  if (tab.filePath) {
    const result = await api.saveFile(tab.filePath, tab.content, tab.encoding);
    if (result.success) {
      tab.originalContent = tab.content;
      tab.dirty = false;
      updateTabDirtyState(tab.id, false);
      updateWindowTitle();
    }
  } else {
    await saveTabAs(tab.id);
  }
}

async function saveTabAs(id) {
  const tab = tabs.find((t) => t.id === (id || activeTabId));
  if (!tab) return;

  if (editors.primary && tab.id === activeTabId) {
    tab.content = editors.primary.getValue();
  }

  const result = await api.saveFileAs(tab.content, tab.encoding);
  if (result && result.success) {
    if (tab.filePath) api.unwatchFile(tab.filePath);
    tab.filePath = result.filePath;
    tab.title = api.pathBasename(result.filePath);
    tab.originalContent = tab.content;
    tab.dirty = false;
    tab.language = getLanguageFromPath(result.filePath);

    const tabEl = document.querySelector(`.tab[data-tab-id="${tab.id}"]`);
    if (tabEl) {
      tabEl.querySelector('.tab-title').textContent = tab.title;
      tabEl.querySelector('.tab-title').title = tab.filePath;
    }
    updateTabDirtyState(tab.id, false);
    updateWindowTitle();

    if (editors.primary && tab.id === activeTabId) {
      monaco.editor.setModelLanguage(editors.primary.getModel(), tab.language);
    }
    api.watchFile(tab.filePath);
  }
}

function updateWindowTitle() {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab) {
    const dirty = tab.dirty ? ' - Modified' : '';
    const filePath = tab.filePath || tab.title;
    api.setWindowTitle(`${tab.title}${dirty} - NotepadNext`);
    document.getElementById('app-title').textContent = `${filePath}${dirty}`;
  }
}

function updateStatusBar() {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (!tab || !editors.primary) return;

  const pos = editors.primary.getPosition();
  const sel = editors.primary.getSelection();

  document.getElementById('status-position').textContent = `Ln ${pos.lineNumber}, Col ${pos.column}`;

  let selText = '';
  if (sel && !sel.isEmpty()) {
    const selectedText = editors.primary.getModel().getValueInRange(sel);
    const lines = selectedText.split('\n').length;
    selText = `(${selectedText.length} chars, ${lines} lines selected)`;
  }
  document.getElementById('status-selection').textContent = selText;
  document.getElementById('status-encoding').textContent = (tab.encoding || 'utf-8').toUpperCase();
  document.getElementById('status-eol').textContent = tab.eol || 'LF';

  const langId = editors.primary.getModel()?.getLanguageId() || 'plaintext';
  document.getElementById('status-language').textContent = langId;
  document.getElementById('status-zoom').textContent = `${zoomLevel}%`;

  if (tab.size) {
    const sizeStr = tab.size > 1048576
      ? `${(tab.size / 1048576).toFixed(1)} MB`
      : tab.size > 1024
        ? `${(tab.size / 1024).toFixed(1)} KB`
        : `${tab.size} B`;
    document.getElementById('status-filesize').textContent = sizeStr;
  } else {
    const content = editors.primary.getValue();
    const bytes = new Blob([content]).size;
    document.getElementById('status-filesize').textContent =
      bytes > 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
  }
}

function showTabContextMenu(e, tabId) {
  removeContextMenu();
  const menu = document.createElement('div');
  menu.className = 'context-menu';
  menu.style.left = e.clientX + 'px';
  menu.style.top = e.clientY + 'px';

  const tab = tabs.find((t) => t.id === tabId);
  const items = [
    { label: 'Close', action: () => closeTab(tabId) },
    { label: 'Close Others', action: () => closeOtherTabs(tabId) },
    { label: 'Close All', action: () => closeAllTabs() },
    { separator: true },
    { label: 'Copy File Path', action: () => { if (tab?.filePath) navigator.clipboard.writeText(tab.filePath); }, disabled: !tab?.filePath },
    { label: 'Copy File Name', action: () => { if (tab) navigator.clipboard.writeText(tab.title); } },
  ];

  items.forEach((item) => {
    if (item.separator) {
      const sep = document.createElement('div');
      sep.className = 'context-menu-separator';
      menu.appendChild(sep);
    } else {
      const el = document.createElement('div');
      el.className = 'context-menu-item';
      el.textContent = item.label;
      if (item.disabled) {
        el.style.opacity = '0.4';
        el.style.pointerEvents = 'none';
      }
      el.addEventListener('click', () => {
        removeContextMenu();
        item.action();
      });
      menu.appendChild(el);
    }
  });

  document.body.appendChild(menu);
  setTimeout(() => document.addEventListener('click', removeContextMenu, { once: true }), 0);
}

function removeContextMenu() {
  document.querySelectorAll('.context-menu').forEach((m) => m.remove());
}

async function closeOtherTabs(keepId) {
  const toClose = tabs.filter((t) => t.id !== keepId).map((t) => t.id);
  for (const id of toClose) await closeTab(id);
}

async function closeAllTabs() {
  const allIds = tabs.map((t) => t.id);
  for (const id of allIds) await closeTab(id);
}

function applyTheme(theme) {
  preferences.theme = theme;
  document.body.classList.toggle('theme-light', theme === 'light');
  document.body.classList.toggle('theme-dark', theme !== 'light');
  if (monaco) {
    monaco.editor.setTheme(theme === 'light' ? 'notepad-light' : 'notepad-dark');
  }
}

function setupDragAndDrop() {
  const overlay = document.createElement('div');
  overlay.id = 'drop-overlay';
  overlay.textContent = 'Drop files to open';
  document.body.appendChild(overlay);

  let dragCounter = 0;

  document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    if (e.dataTransfer.types.includes('Files')) overlay.classList.add('visible');
  });

  document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter <= 0) { dragCounter = 0; overlay.classList.remove('visible'); }
  });

  document.addEventListener('dragover', (e) => e.preventDefault());

  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragCounter = 0;
    overlay.classList.remove('visible');

    const files = Array.from(e.dataTransfer.files);
    for (const file of files) {
      const data = await api.openFilePath(file.path);
      if (data) {
        const existing = tabs.find((t) => t.filePath === data.filePath);
        if (existing) activateTab(existing.id);
        else createNewTab(data);
      }
    }
  });
}

function setupEventListeners() {
  document.getElementById('new-tab-btn').addEventListener('click', () => createNewTab());

  document.getElementById('goto-line-ok').addEventListener('click', goToLineAction);
  document.getElementById('goto-line-cancel').addEventListener('click', () => {
    document.getElementById('goto-line-dialog').classList.add('hidden');
  });
  document.getElementById('goto-line-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') goToLineAction();
    if (e.key === 'Escape') document.getElementById('goto-line-dialog').classList.add('hidden');
  });

  document.getElementById('about-close').addEventListener('click', () => {
    document.getElementById('about-dialog').classList.add('hidden');
  });
  document.getElementById('shortcuts-close').addEventListener('click', () => {
    document.getElementById('shortcuts-dialog').classList.add('hidden');
  });

  api.onExternalChange(async (filePath) => {
    const tab = tabs.find((t) => t.filePath === filePath);
    if (!tab) return;
    const data = await api.readFile(filePath);
    if (!data) return;

    if (!tab.dirty) {
      tab.content = data.content;
      tab.originalContent = data.content;
      tab.size = data.size;
      if (tab.id === activeTabId && editors.primary) {
        const pos = editors.primary.getPosition();
        editors.primary.setValue(data.content);
        editors.primary.setPosition(pos);
      }
    }
  });

  window.addEventListener('beforeunload', () => saveCurrentSession());
}

function goToLineAction() {
  const input = document.getElementById('goto-line-input');
  const lineNum = parseInt(input.value, 10);
  if (lineNum && editors.primary) {
    editors.primary.revealLineInCenter(lineNum);
    editors.primary.setPosition({ lineNumber: lineNum, column: 1 });
    editors.primary.focus();
  }
  document.getElementById('goto-line-dialog').classList.add('hidden');
  input.value = '';
}

function setupMenuActions() {
  api.onMenuAction(async (action, ...args) => {
    switch (action) {
      case 'app:init': break;

      case 'app:beforeQuit':
        await handleQuit();
        break;

      case 'file:new': createNewTab(); break;
      case 'file:open': await handleOpenFiles(); break;
      case 'file:save': await saveTab(); break;
      case 'file:saveAs': await saveTabAs(); break;

      case 'file:saveAll':
        for (const tab of tabs) {
          if (tab.dirty) await saveTab(tab.id);
        }
        break;

      case 'file:closeTab':
        if (activeTabId) await closeTab(activeTabId);
        break;

      case 'file:closeAll': await closeAllTabs(); break;
      case 'file:print': window.print(); break;

      case 'search:find':
        if (editors.primary) editors.primary.getAction('actions.find')?.run();
        break;
      case 'search:replace':
        if (editors.primary) editors.primary.getAction('editor.action.startFindReplaceAction')?.run();
        break;
      case 'search:findInFiles':
        if (editors.primary) editors.primary.getAction('actions.find')?.run();
        break;
      case 'search:goToLine': showGoToLineDialog(); break;

      case 'view:wordWrap':
        preferences.wordWrap = !preferences.wordWrap;
        if (editors.primary) editors.primary.updateOptions({ wordWrap: preferences.wordWrap ? 'on' : 'off' });
        api.savePreferences(preferences);
        break;

      case 'view:zoomIn':
        zoomLevel = Math.min(200, zoomLevel + 10);
        applyZoom();
        break;
      case 'view:zoomOut':
        zoomLevel = Math.max(50, zoomLevel - 10);
        applyZoom();
        break;
      case 'view:zoomReset':
        zoomLevel = 100;
        applyZoom();
        break;

      case 'view:minimap':
        preferences.minimap = !preferences.minimap;
        if (editors.primary) editors.primary.updateOptions({ minimap: { enabled: preferences.minimap } });
        api.savePreferences(preferences);
        break;

      case 'view:whitespace':
        preferences.whitespace = !preferences.whitespace;
        if (editors.primary) editors.primary.updateOptions({ renderWhitespace: preferences.whitespace ? 'all' : 'none' });
        api.savePreferences(preferences);
        break;

      case 'view:lineNumbers':
        preferences.lineNumbers = !preferences.lineNumbers;
        if (editors.primary) editors.primary.updateOptions({ lineNumbers: preferences.lineNumbers ? 'on' : 'off' });
        api.savePreferences(preferences);
        break;

      case 'view:splitView': toggleSplitView(); break;

      case 'encoding:set': setEncoding(args[0]); break;
      case 'eol:set': setEOL(args[0]); break;
      case 'language:set': setLanguage(args[0]); break;

      case 'language:auto': {
        const tab = tabs.find((t) => t.id === activeTabId);
        if (tab) setLanguage(getLanguageFromPath(tab.filePath));
        break;
      }

      case 'theme:set':
        applyTheme(args[0]);
        api.savePreferences(preferences);
        break;

      case 'settings:fontSizeUp':
        preferences.fontSize = Math.min(40, (preferences.fontSize || 14) + 1);
        if (editors.primary) editors.primary.updateOptions({ fontSize: preferences.fontSize });
        api.savePreferences(preferences);
        break;
      case 'settings:fontSizeDown':
        preferences.fontSize = Math.max(8, (preferences.fontSize || 14) - 1);
        if (editors.primary) editors.primary.updateOptions({ fontSize: preferences.fontSize });
        api.savePreferences(preferences);
        break;

      case 'settings:preferences': break;

      case 'bookmark:toggle': toggleBookmark(); break;
      case 'bookmark:next': navigateBookmark(1); break;
      case 'bookmark:prev': navigateBookmark(-1); break;
      case 'bookmark:clearAll': clearAllBookmarks(); break;

      case 'macro:toggleRecord': toggleMacroRecording(); break;
      case 'macro:playback': playbackMacro(); break;
      case 'macro:save': saveMacro(); break;
      case 'macro:runMultiple': runMacroMultiple(); break;

      case 'edit:columnEditor': break;
      case 'help:about':
        document.getElementById('about-dialog').classList.remove('hidden');
        break;
      case 'help:shortcuts': showShortcutsDialog(); break;
    }
  });

  api.onFileOpened(async (data) => {
    if (data && data.filePath) {
      const existing = tabs.find((t) => t.filePath === data.filePath);
      if (existing) activateTab(existing.id);
      else createNewTab(data);
    }
  });
}

async function handleOpenFiles() {
  const files = await api.openFile();
  if (!files) return;
  for (const fileData of files) {
    const existing = tabs.find((t) => t.filePath === fileData.filePath);
    if (existing) activateTab(existing.id);
    else createNewTab(fileData);
  }
}

async function handleQuit() {
  for (const tab of tabs) {
    if (tab.dirty) {
      activateTab(tab.id);
      const result = await api.showConfirmDialog(`Do you want to save changes to ${tab.title}?`);
      if (result === 0) await saveTab(tab.id);
      else if (result === 2) return;
    }
  }
  await saveCurrentSession();
  api.quit();
}

async function saveCurrentSession() {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab && editors.primary) {
    tab.viewState = editors.primary.saveViewState();
    tab.content = editors.primary.getValue();
  }

  const session = {
    activeTabId,
    tabs: tabs.map((t) => ({
      filePath: t.filePath,
      title: t.title,
      encoding: t.encoding,
      eol: t.eol,
      language: t.language,
      content: t.filePath ? null : t.content,
      cursorPosition: t.cursorPosition,
      scrollPosition: t.scrollPosition,
      bookmarks: t.bookmarks,
    })),
  };
  await api.saveSession(session);
}

async function restoreSession(session) {
  for (const tabData of session.tabs) {
    let fileContent = null;
    if (tabData.filePath) {
      fileContent = await api.readFile(tabData.filePath);
    }

    const id = createNewTab({
      filePath: tabData.filePath,
      content: fileContent ? fileContent.content : (tabData.content || ''),
      encoding: tabData.encoding || 'utf-8',
      eol: tabData.eol || 'LF',
      size: fileContent?.size || 0,
    });

    const tab = tabs.find((t) => t.id === id);
    if (tab) {
      tab.bookmarks = tabData.bookmarks || [];
      if (tabData.cursorPosition && editors.primary) {
        editors.primary.setPosition(tabData.cursorPosition);
      }
    }
  }
}

function applyZoom() {
  if (editors.primary) {
    const baseFontSize = preferences.fontSize || 14;
    editors.primary.updateOptions({ fontSize: baseFontSize * (zoomLevel / 100) });
  }
  updateStatusBar();
}

function setEncoding(encoding) {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab) {
    tab.encoding = encoding;
    tab.dirty = true;
    updateTabDirtyState(tab.id, true);
    updateStatusBar();
    updateWindowTitle();
  }
}

function setEOL(eol) {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (!tab || !editors.primary) return;

  tab.eol = eol;
  let content = editors.primary.getValue();
  content = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (eol === 'CRLF') content = content.replace(/\n/g, '\r\n');
  else if (eol === 'CR') content = content.replace(/\n/g, '\r');

  const pos = editors.primary.getPosition();
  editors.primary.setValue(content);
  editors.primary.setPosition(pos);
  tab.content = content;
  tab.dirty = true;
  updateTabDirtyState(tab.id, true);
  updateStatusBar();
}

function setLanguage(lang) {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab && editors.primary) {
    tab.language = lang;
    monaco.editor.setModelLanguage(editors.primary.getModel(), lang);
    updateStatusBar();
  }
}

function toggleSplitView() {
  splitViewActive = !splitViewActive;
  const secondary = document.getElementById('editor-container-secondary');
  const splitter = document.getElementById('editor-splitter');

  if (splitViewActive) {
    secondary.classList.remove('hidden');
    splitter.classList.remove('hidden');

    if (!editors.secondary) {
      editors.secondary = createEditor('editor-container-secondary');
      setupEditorListeners(editors.secondary);
    }

    const tab = tabs.find((t) => t.id === activeTabId);
    if (tab) {
      const model = monaco.editor.createModel(tab.content, tab.language);
      const oldModel = editors.secondary.getModel();
      editors.secondary.setModel(model);
      if (oldModel) oldModel.dispose();
    }
    setupSplitterDrag();
  } else {
    secondary.classList.add('hidden');
    splitter.classList.add('hidden');
    if (editors.secondary) {
      const model = editors.secondary.getModel();
      if (model) model.dispose();
      editors.secondary.dispose();
      editors.secondary = null;
    }
  }
}

function setupSplitterDrag() {
  const splitter = document.getElementById('editor-splitter');
  let startX, startLeftWidth;

  splitter.addEventListener('mousedown', (e) => {
    startX = e.clientX;
    startLeftWidth = document.getElementById('editor-container-primary').offsetWidth;

    const onMouseMove = (ev) => {
      const delta = ev.clientX - startX;
      const totalWidth = document.getElementById('editor-area').offsetWidth - 4;
      const newLeftWidth = Math.max(200, Math.min(totalWidth - 200, startLeftWidth + delta));

      const primary = document.getElementById('editor-container-primary');
      const sec = document.getElementById('editor-container-secondary');
      primary.style.flex = 'none';
      primary.style.width = newLeftWidth + 'px';
      sec.style.flex = '1';
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  });
}

// Bookmarks
function toggleBookmark() {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (!tab || !editors.primary) return;

  const line = editors.primary.getPosition().lineNumber;
  const idx = tab.bookmarks.indexOf(line);
  if (idx >= 0) tab.bookmarks.splice(idx, 1);
  else { tab.bookmarks.push(line); tab.bookmarks.sort((a, b) => a - b); }
  applyBookmarkDecorations();
}

function navigateBookmark(direction) {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (!tab || !editors.primary || tab.bookmarks.length === 0) return;

  const currentLine = editors.primary.getPosition().lineNumber;
  let targetLine;
  if (direction > 0) {
    targetLine = tab.bookmarks.find((l) => l > currentLine) || tab.bookmarks[0];
  } else {
    const reversed = [...tab.bookmarks].reverse();
    targetLine = reversed.find((l) => l < currentLine) || reversed[0];
  }
  if (targetLine) {
    editors.primary.revealLineInCenter(targetLine);
    editors.primary.setPosition({ lineNumber: targetLine, column: 1 });
  }
}

function clearAllBookmarks() {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab) { tab.bookmarks = []; applyBookmarkDecorations(); }
}

let bookmarkDecorations = [];
function applyBookmarkDecorations() {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (!tab || !editors.primary) return;

  const decorations = tab.bookmarks.map((line) => ({
    range: new monaco.Range(line, 1, line, 1),
    options: {
      isWholeLine: true,
      linesDecorationsClassName: 'bookmark-decoration',
      overviewRuler: { color: '#007acc', position: monaco.editor.OverviewRulerLane.Full },
    },
  }));
  bookmarkDecorations = editors.primary.deltaDecorations(bookmarkDecorations, decorations);
}

// Macros
function toggleMacroRecording() {
  isRecordingMacro = !isRecordingMacro;
  const indicator = document.getElementById('status-macro');

  if (isRecordingMacro) {
    macroActions = [];
    indicator.classList.remove('hidden');
    if (editors.primary) {
      editors.primary.onDidType((text) => {
        if (isRecordingMacro) macroActions.push({ type: 'type', text });
      });
    }
  } else {
    indicator.classList.add('hidden');
  }
}

function playbackMacro() {
  if (!editors.primary || macroActions.length === 0) return;
  for (const action of macroActions) {
    if (action.type === 'type') {
      editors.primary.trigger('macro', 'type', { text: action.text });
    }
  }
}

function saveMacro() {
  if (macroActions.length === 0) return;
  const name = prompt('Macro name:');
  if (name) savedMacros.push({ name, actions: [...macroActions] });
}

function runMacroMultiple() {
  if (!editors.primary || macroActions.length === 0) return;
  const timesStr = prompt('Run macro how many times?', '1');
  const times = parseInt(timesStr, 10);
  if (isNaN(times) || times < 1) return;
  for (let i = 0; i < times; i++) playbackMacro();
}

function showGoToLineDialog() {
  const dlg = document.getElementById('goto-line-dialog');
  dlg.classList.remove('hidden');
  const input = document.getElementById('goto-line-input');
  if (editors.primary) {
    const model = editors.primary.getModel();
    if (model) input.max = model.getLineCount();
  }
  input.value = '';
  input.focus();
}

function showShortcutsDialog() {
  const shortcuts = [
    ['New File', '\u2318N'], ['Open File', '\u2318O'], ['Save', '\u2318S'],
    ['Save As', '\u2318\u21e7S'], ['Close Tab', '\u2318W'],
    ['Find', '\u2318F'], ['Replace', '\u2318H'], ['Go to Line', '\u2318G'],
    ['Toggle Word Wrap', '\u2325W'],
    ['Zoom In', '\u2318+'], ['Zoom Out', '\u2318-'], ['Reset Zoom', '\u23180'],
    ['Toggle Bookmark', '\u2318\u21e7B'],
    ['Next Bookmark', 'F2'], ['Previous Bookmark', '\u21e7F2'],
    ['Start/Stop Macro', '\u2318\u21e7R'], ['Playback Macro', '\u2318\u21e7L'],
    ['Multi-cursor', '\u2325Click'], ['Column Select', '\u2325\u21e7Drag'],
    ['Duplicate Line', '\u2325\u21e7\u2193'], ['Move Line Up', '\u2325\u2191'],
    ['Move Line Down', '\u2325\u2193'], ['Toggle Comment', '\u2318/'],
    ['Fold Region', '\u2318\u21e7['], ['Unfold Region', '\u2318\u21e7]'],
    ['Select All Occurrences', '\u2318\u21e7L'], ['Add Selection to Next', '\u2318D'],
  ];

  const grid = document.querySelector('.shortcuts-grid');
  grid.innerHTML = shortcuts.map(([label, key]) =>
    `<span class="shortcut-label">${label}</span><span class="shortcut-key">${key}</span>`
  ).join('');
  document.getElementById('shortcuts-dialog').classList.remove('hidden');
}

document.addEventListener('DOMContentLoaded', initApp);
