# NotepadNext

A full-featured Notepad++ clone for macOS, built with Electron and Monaco Editor.

## Download

Grab the latest release from the **[Releases page](../../releases/latest)**:

| File | What it is |
|------|-----------|
| `NotepadNext-x.x.x-arm64.dmg` | macOS installer -- open, drag to Applications |
| `NotepadNext-x.x.x-arm64-mac.zip` | Portable zip -- extract and run |

> **First launch on macOS**: Since the app is not notarized, macOS Gatekeeper may
> block it. Right-click the app > **Open** > **Open** to bypass this once.

## Features

- **Tabbed multi-document interface** with drag-and-drop file opening
- **Syntax highlighting** for 50+ languages (auto-detected from file extension)
- **Find and Replace** with regex support (Cmd+F / Cmd+H)
- **Multi-cursor editing** (Opt+Click, Cmd+D)
- **Code folding**, bracket matching, and auto-indentation
- **Minimap** navigation
- **Bookmarks** with gutter indicators (Cmd+Shift+B, F2 to navigate)
- **Macro recording and playback** (Cmd+Shift+R to record, Cmd+Shift+L to play)
- **Dark and Light themes** with system preference support
- **Encoding support**: UTF-8, UTF-8 BOM, UTF-16 LE/BE, Latin-1, ASCII
- **EOL conversion**: LF, CRLF, CR
- **Session restore** -- reopens your tabs on next launch
- **Split view** for side-by-side editing
- **Zoom** (Cmd+/Cmd-), word wrap toggle, whitespace display
- **Status bar** showing line/col, encoding, EOL, language, file size
- **Go to Line** dialog (Cmd+G)
- **Native macOS menu bar** with full keyboard shortcut support

## Quick Start

```bash
# Install dependencies
npm install

# Launch the app
npm start
```

> **Note**: If launching from within Cursor or VS Code's integrated terminal, the
> `ELECTRON_RUN_AS_NODE` environment variable must be unset. The `npm start` script
> handles this automatically.

## Build for Distribution

```bash
# Build a .dmg installer
npm run dist

# Build an unpacked .app (for testing)
npm run pack
```

The built app will be in the `dist/` folder.

## Keyboard Shortcuts

| Action              | Shortcut      |
|---------------------|---------------|
| New File            | Cmd+N         |
| Open File           | Cmd+O         |
| Save                | Cmd+S         |
| Save As             | Cmd+Shift+S   |
| Close Tab           | Cmd+W         |
| Find                | Cmd+F         |
| Replace             | Cmd+H         |
| Go to Line          | Cmd+G         |
| Toggle Word Wrap    | Alt+W         |
| Zoom In/Out         | Cmd+/Cmd-     |
| Toggle Bookmark     | Cmd+Shift+B   |
| Next/Prev Bookmark  | F2/Shift+F2   |
| Record Macro        | Cmd+Shift+R   |
| Playback Macro      | Cmd+Shift+L   |
| Multi-cursor        | Opt+Click     |
| Column Select       | Opt+Shift+Drag|
| Toggle Comment      | Cmd+/         |
| Duplicate Line      | Opt+Shift+Down|

## Feedback

Found a bug or have a suggestion? I'd love to hear from you:

- **Open an issue** on this repo using the [Issues tab](../../issues)
- Or reach out to me directly

All feedback is welcome -- usability, missing features, crashes, or just a thumbs-up.

## Technology

- **Electron** v31 -- desktop application framework
- **Monaco Editor** -- the VS Code editor engine
- **iconv-lite** -- character encoding conversion
- **chokidar** -- file change watching

## License

MIT
