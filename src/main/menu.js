const { Menu, app } = require('electron');

function buildMenu(mainWindow) {
  const send = (action, ...args) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('menu:action', action, ...args);
    }
  };

  const isMac = process.platform === 'darwin';

  const languageList = [
    'plaintext', 'abap', 'apex', 'azcli', 'bat', 'bicep', 'c', 'cameligo',
    'clojure', 'coffeescript', 'cpp', 'csharp', 'csp', 'css', 'dart',
    'dockerfile', 'ecl', 'elixir', 'fsharp', 'go', 'graphql', 'handlebars',
    'hcl', 'html', 'ini', 'java', 'javascript', 'json', 'julia', 'kotlin',
    'less', 'lexon', 'lua', 'markdown', 'mips', 'msdax', 'mysql',
    'objective-c', 'pascal', 'perl', 'pgsql', 'php', 'postiats',
    'powerquery', 'powershell', 'protobuf', 'python', 'r', 'razor',
    'redis', 'redshift', 'restructuredtext', 'ruby', 'rust', 'sb',
    'scala', 'scheme', 'scss', 'shell', 'sol', 'sparql', 'sql', 'st',
    'swift', 'systemverilog', 'tcl', 'twig', 'typescript', 'vb', 'xml',
    'yaml',
  ];

  const languageMenuItems = languageList.map((lang) => ({
    label: lang,
    click: () => send('language:set', lang),
  }));

  const template = [
    ...(isMac
      ? [{
          label: app.name,
          submenu: [
            { role: 'about' },
            { type: 'separator' },
            {
              label: 'Preferences...',
              accelerator: 'Cmd+,',
              click: () => send('settings:preferences'),
            },
            { type: 'separator' },
            { role: 'services' },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'hideOthers' },
            { role: 'unhide' },
            { type: 'separator' },
            { role: 'quit' },
          ],
        }]
      : []),

    {
      label: 'File',
      submenu: [
        {
          label: 'New',
          accelerator: 'CmdOrCtrl+N',
          click: () => send('file:new'),
        },
        {
          label: 'Open...',
          accelerator: 'CmdOrCtrl+O',
          click: () => send('file:open'),
        },
        {
          label: 'Open Recent',
          role: 'recentDocuments',
          submenu: [
            { label: 'Clear Recent', role: 'clearRecentDocuments' },
          ],
        },
        { type: 'separator' },
        {
          label: 'Save',
          accelerator: 'CmdOrCtrl+S',
          click: () => send('file:save'),
        },
        {
          label: 'Save As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => send('file:saveAs'),
        },
        {
          label: 'Save All',
          accelerator: 'CmdOrCtrl+Alt+S',
          click: () => send('file:saveAll'),
        },
        { type: 'separator' },
        {
          label: 'Close Tab',
          accelerator: 'CmdOrCtrl+W',
          click: () => send('file:closeTab'),
        },
        {
          label: 'Close All Tabs',
          accelerator: 'CmdOrCtrl+Shift+W',
          click: () => send('file:closeAll'),
        },
        { type: 'separator' },
        {
          label: 'Print...',
          accelerator: 'CmdOrCtrl+P',
          click: () => send('file:print'),
        },
      ],
    },

    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        {
          label: 'Column Editor...',
          accelerator: 'Alt+C',
          click: () => send('edit:columnEditor'),
        },
      ],
    },

    {
      label: 'Search',
      submenu: [
        {
          label: 'Find...',
          accelerator: 'CmdOrCtrl+F',
          click: () => send('search:find'),
        },
        {
          label: 'Replace...',
          accelerator: 'CmdOrCtrl+H',
          click: () => send('search:replace'),
        },
        {
          label: 'Find in Open Files...',
          accelerator: 'CmdOrCtrl+Shift+F',
          click: () => send('search:findInFiles'),
        },
        { type: 'separator' },
        {
          label: 'Go to Line...',
          accelerator: 'CmdOrCtrl+G',
          click: () => send('search:goToLine'),
        },
        { type: 'separator' },
        {
          label: 'Toggle Bookmark',
          accelerator: 'CmdOrCtrl+Shift+B',
          click: () => send('bookmark:toggle'),
        },
        {
          label: 'Next Bookmark',
          accelerator: 'F2',
          click: () => send('bookmark:next'),
        },
        {
          label: 'Previous Bookmark',
          accelerator: 'Shift+F2',
          click: () => send('bookmark:prev'),
        },
        {
          label: 'Clear All Bookmarks',
          click: () => send('bookmark:clearAll'),
        },
      ],
    },

    {
      label: 'View',
      submenu: [
        {
          label: 'Word Wrap',
          accelerator: 'Alt+W',
          click: () => send('view:wordWrap'),
        },
        { type: 'separator' },
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+=',
          click: () => send('view:zoomIn'),
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click: () => send('view:zoomOut'),
        },
        {
          label: 'Reset Zoom',
          accelerator: 'CmdOrCtrl+0',
          click: () => send('view:zoomReset'),
        },
        { type: 'separator' },
        {
          label: 'Toggle Minimap',
          click: () => send('view:minimap'),
        },
        {
          label: 'Show Whitespace',
          click: () => send('view:whitespace'),
        },
        {
          label: 'Show Line Numbers',
          click: () => send('view:lineNumbers'),
        },
        { type: 'separator' },
        {
          label: 'Split View',
          click: () => send('view:splitView'),
        },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'toggleDevTools' },
      ],
    },

    {
      label: 'Encoding',
      submenu: [
        {
          label: 'UTF-8',
          click: () => send('encoding:set', 'utf-8'),
        },
        {
          label: 'UTF-8 with BOM',
          click: () => send('encoding:set', 'utf-8-bom'),
        },
        {
          label: 'UTF-16 LE',
          click: () => send('encoding:set', 'utf-16le'),
        },
        {
          label: 'UTF-16 BE',
          click: () => send('encoding:set', 'utf-16be'),
        },
        {
          label: 'Latin-1 (ISO 8859-1)',
          click: () => send('encoding:set', 'latin1'),
        },
        {
          label: 'ASCII',
          click: () => send('encoding:set', 'ascii'),
        },
        { type: 'separator' },
        {
          label: 'Convert to LF (Unix)',
          click: () => send('eol:set', 'LF'),
        },
        {
          label: 'Convert to CRLF (Windows)',
          click: () => send('eol:set', 'CRLF'),
        },
        {
          label: 'Convert to CR (Old Mac)',
          click: () => send('eol:set', 'CR'),
        },
      ],
    },

    {
      label: 'Language',
      submenu: [
        {
          label: 'Auto-Detect',
          click: () => send('language:auto'),
        },
        { type: 'separator' },
        ...languageMenuItems,
      ],
    },

    {
      label: 'Settings',
      submenu: [
        {
          label: 'Dark Theme',
          click: () => send('theme:set', 'dark'),
        },
        {
          label: 'Light Theme',
          click: () => send('theme:set', 'light'),
        },
        { type: 'separator' },
        {
          label: 'Increase Font Size',
          accelerator: 'CmdOrCtrl+Shift+=',
          click: () => send('settings:fontSizeUp'),
        },
        {
          label: 'Decrease Font Size',
          accelerator: 'CmdOrCtrl+Shift+-',
          click: () => send('settings:fontSizeDown'),
        },
        { type: 'separator' },
        {
          label: 'Start Recording Macro',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: () => send('macro:toggleRecord'),
        },
        {
          label: 'Playback Macro',
          accelerator: 'CmdOrCtrl+Shift+L',
          click: () => send('macro:playback'),
        },
        {
          label: 'Save Macro...',
          click: () => send('macro:save'),
        },
        {
          label: 'Run Macro Multiple Times...',
          click: () => send('macro:runMultiple'),
        },
      ],
    },

    {
      label: 'Help',
      submenu: [
        {
          label: 'About NotepadNext',
          click: () => send('help:about'),
        },
        {
          label: 'Keyboard Shortcuts',
          click: () => send('help:shortcuts'),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

module.exports = { buildMenu };
