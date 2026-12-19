# Zipit Desktop App (Tauri v2)

This directory wraps the existing zero-build **`../web/`** studio directly inside **Tauri v2** — producing lightweight, offline-first installers (**~5–10 MB** on Windows by reusing Microsoft Edge WebView2).

---

## Architecture Highlights

- **Zero changes to `web/`:** `src-tauri/tauri.conf.json` points `frontendDist` straight at `../../web` (resolved relative to `src-tauri/`).
- **Native HTML5 drag-and-drop preserved:** `dragDropEnabled: false` prevents Tauri from intercepting browser file drops.
- **Privacy enforced by CSP:** `connect-src 'self' blob: data:` blocks unexpected remote network requests inside the desktop shell.
- **Windows packaging configured:** Per-user **NSIS** installer (`.exe`, no admin required) + standard **WiX** installer (`.msi`).

```text
desktop/
├── package.json                  # Tauri CLI v2 scripts (tauri:dev, tauri:build, tauri:info)
├── .gitignore                    # Ignores node_modules/ and src-tauri/target/
├── src-tauri/
│   ├── Cargo.toml                # Tauri v2 dependencies & size-optimized release profile
│   ├── build.rs                  # tauri_build::build()
│   ├── tauri.conf.json           # App ID, window settings, CSP, Windows bundle config
│   ├── capabilities/default.json # Least-privilege window permissions
│   ├── icons/                    # 32x32, 128x128, 128x128@2x PNG, icon.icns & icon.ico
│   └── src/main.rs               # Minimal Tauri v2 bootstrap (hides console on Windows)
└── README.md
```

---

## Option 1 — Build Installers in the Cloud (Recommended, Zero Local Installs)

Use GitHub Actions ([`.github/workflows/desktop-release.yml`](../.github/workflows/desktop-release.yml)):

1. Open the repository's **Actions** tab on GitHub.
2. Select **Desktop Release Build (Tauri v2)** → **Run workflow**.
   - Leave `build_all_platforms` unchecked for a fast Windows `.exe` + `.msi` build.
   - Check it to also build **macOS** (`.dmg`) and **Linux** (`.AppImage` / `.deb`).
3. Download **`zipit-windows-installers`** from the finished workflow's **Artifacts** section.
4. Pushing any `v*` Git tag (e.g. `v0.1.0`) builds and automatically attaches installers to a GitHub Release.

---

## Option 2 — Local Windows Build Prerequisites

If you want to compile or run `tauri dev` on your own Windows PC, install:

1. **Microsoft Edge WebView2 Runtime** *(pre-installed on Windows 11 & updated Windows 10 — already detected on Prince's PC: `159.0.4402.55`)*
2. **Node.js LTS** (`20+`):
   ```powershell
   winget install --id OpenJS.NodeJS.LTS -e
   ```
3. **Rust toolchain (`rustup`):**
   ```powershell
   winget install --id Rustlang.Rustup -e
   ```
4. **Visual Studio C++ Build Tools** (required by MSVC linker for Rust on Windows):
   - Install **Visual Studio Build Tools 2022** with the **Desktop development with C++** workload (MSVC v143 + Windows 10/11 SDK).

Then restart your terminal and run:

```powershell
cd desktop
npm install
npm run tauri:dev     # Launch desktop app locally
npm run tauri:build   # Output installers to src-tauri/target/release/bundle/
```

---

## Installer Outputs (Windows)

- `src-tauri/target/release/bundle/nsis/Zipit_0.1.0_x64-setup.exe` *(per-user, no admin prompt)*
- `src-tauri/target/release/bundle/msi/Zipit_0.1.0_x64_en-US.msi` *(enterprise/system install)*

> **SmartScreen note:** Until release binaries are signed with a Windows OV/EV code-signing certificate, Windows SmartScreen may show *"Windows protected your PC"* on first run. Click **More info → Run anyway** for local test builds.

---

## Troubleshooting

- **`tauri.conf.json` schema warning:** Run `npm run tauri:info` after installing prerequisites to verify your environment.
- **Need to regenerate icons:** Replace `src-tauri/icons/*` using `npm run tauri -- icon path/to/logo-1024.png`.
- **Commit `package-lock.json`:** Once you run `npm install` locally, optionally commit `desktop/package-lock.json` and switch the workflow step to `npm ci` for reproducible builds.

---

## Planned Future Enhancements (Phase 3b)

- Native Open / Save dialogs (`tauri-plugin-dialog`)
- OS file associations (open `.zip` / `.pdf` directly in Zipit)
- Signed releases & auto-updater (`tauri-plugin-updater`)
