#!/bin/sh
set -eu
data="${XDG_DATA_HOME:-$HOME/.local/share}"
root="$data/aero-shell-chat"
rm -f "$data/applications/io.github.vishanand.AeroShellChat.desktop" \
  "$data/applications/io.github.vishanand.AeroShellChat.Appearance.desktop"
rm -rf "$root/app" "$root/themes"
rm -f "$root/aero-shell" "$root/icon.png"
printf 'Removed the application and launcher. The isolated profile was kept at %s/profile.\n' "$root"
