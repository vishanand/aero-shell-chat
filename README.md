# Aero Shell Chat

Two light-mode styles for stock specShell on KDE Plasma. The installer fetches an exact upstream revision and keeps the themes outside the application source. specShell loads the regular ChatGPT website. Sign in yourself with your existing account to access your subscription and account features that the website and this Electron shell support.

| Frutiger Aero | Windows Vista Aero |
| --- | --- |
| Frutiger Horizon wallpaper on New Chat, aqua and lime glass, and rounded bubbles. | Cool glass, blue bevels, compact corners and Segoe UI when installed. |
| ![Frutiger Aero in the Electron test fixture](screenshots/frutiger-aero.png) | ![Vista Aero in the Electron test fixture](screenshots/vista-aero.png) |

Screenshots were captured in stock specShell against a local sample conversation, with no account data. [Original appearance](screenshots/original.png) is also available. On Wayland, KWin supplies the window frame. The screenshots show the themed content inside that frame.

## Install on Linux

You need Git, Node.js and npm, KDE's `kdialog` for the graphical picker, and the usual Electron runtime libraries. For a new install, use the Node version listed in specShell's `.node-version`. On Kubuntu, the installer runs in your user account without sudo.

```sh
git clone https://github.com/vishanand/aero-shell-chat.git
cd aero-shell-chat
./install.sh
```

Open **specShell Aero** in KDE. Use ChatGPT's own sign-in flow. If the site previously saved a dark appearance, choose **Light** or **System** with a light system preference in ChatGPT Settings. The bundled Aero CSS only applies to the light appearance.

The installation uses `${XDG_DATA_HOME:-~/.local/share}/aero-shell-chat` and an isolated Electron profile inside its `profile/` directory. Its XDG config and cache also use separate `aero-shell-chat` directories. An existing stock specShell install and the browser profile are independent.

## Switch themes

Open **specShell Aero Appearance** from KDE, or use **Choose Appearance** on the launcher's context menu. Select **Frutiger Aero**, **Windows Vista Aero**, or **Original**, then press **Ctrl+Q** in specShell and open it again. Closing the window can hide it in the tray. Stock specShell reads `custom.css` at startup.

With the default XDG locations, the terminal equivalent is:

```sh
~/.local/share/aero-shell-chat/aero-shell theme vista-aero
```

Use `frutiger-aero` or `original` for the other choices. The selector manages the isolated profile's `styles/custom.css` file. The themes avoid remote assets, animation, blur, changes to keyboard handling, and custom window chrome. Nothing in the theme pack injects JavaScript into ChatGPT.

## Security review

At the revision in [UPSTREAM](UPSTREAM), specShell opens HTTPS ChatGPT and sandboxes its renderer with context isolation and Node integration disabled. The preload exposes no privileged bridge. Upstream limits in-app navigation and web permissions, allows known sign-in providers, and hands external HTTP(S) URLs off to the system browser. The tray, keyboard navigation, permissions, site scripts and sign-in behavior are upstream features.

The upstream user-script feature runs local scripts in the page context. This pack installs no scripts or cookie importers. Only put trusted files in the isolated profile's scripts directory. The wrapper clears the upstream test-URL override on normal launches and keeps the Chromium sandbox enabled.

The locked npm audit reported advisories in build and packaging tools, including `cross-spawn` and `tar`. The installed launcher invokes the locked Electron executable directly. There were no Electron entries in that npm audit. Review upstream source changes and current Electron security releases before updating. The local checkout runs with your account's OS privileges outside a Flatpak sandbox.

## Update and test

1. Quit specShell Aero with **Ctrl+Q**.
2. Pull the theme repository's updates, review the new [UPSTREAM](UPSTREAM) pin and inspect the upstream diff, particularly navigation, permissions, Electron versions and script loading.
3. Run `./install.sh` again. It checks out the new pin in a staging directory before replacing the installed app and keeps the chosen appearance and profile.
4. For a custom pin, update `UPSTREAM` after reviewing the new commit. Run the Electron test on a stock checkout of that commit with its dependencies installed:

   ```sh
   node tests/check-themes.cjs /absolute/path/to/specShell screenshots
   ```

The tests use disposable profiles and a loopback fixture. They cover both styles and Original, light-only application, typing at the composer and a narrow layout. Signed-in web features depend on the live ChatGPT site; the fixture does not exercise account or provider sign-in flows.

## Uninstall

Quit specShell Aero with **Ctrl+Q**, then run `./uninstall.sh`. This removes both KDE entries and the installed app and theme files. It keeps the isolated profile so you can reinstall without losing the session. To erase the local session and preferences, sign out and then remove the isolated `aero-shell-chat` directories from your XDG data, config, and cache locations.

## Attribution

Based on [specShell](https://github.com/specArchitect/specShell) by specArchitect / alter.daemon, with the original wrapper by Stephan Coertzen. The installer fetches the unmodified source from upstream and retains its license and notices. This repository ships its own icon and styles. Windows Vista, KDE, and ChatGPT are referenced to describe compatibility or visual inspiration. This project is independent of their respective owners.
