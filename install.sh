#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root="${XDG_DATA_HOME:-$HOME/.local/share}/aero-shell-chat"
apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
config="${XDG_CONFIG_HOME:-$HOME/.config}/aero-shell-chat"
stamp=$(cat "$here/UPSTREAM")
upstream=https://github.com/specArchitect/specShell.git
[ "$#" -le 1 ] || { printf 'Usage: %s [local-specShell-checkout]\n' "$0" >&2; exit 2; }

mkdir -p "$root" "$apps"
stage=$(mktemp -d "$root/.install.XXXXXX")
trap 'rm -rf "$stage"' EXIT HUP INT TERM
if [ "$#" = 1 ]; then
  git clone --quiet --no-hardlinks -- "$1" "$stage/app"
else
  git clone --quiet -- "$upstream" "$stage/app"
fi
git -C "$stage/app" checkout --quiet --detach "$stamp"

if [ "$#" = 1 ] && [ -x "$1/node_modules/electron/dist/electron" ] &&
   [ "$(git -C "$1" rev-parse HEAD)" = "$stamp" ] &&
   git -C "$1" diff --quiet HEAD -- package.json package-lock.json; then
  cp -a "$1/node_modules" "$stage/app/"
else
  (cd "$stage/app" && npm ci --no-audit --no-fund && node node_modules/electron/install.js)
fi
test -x "$stage/app/node_modules/electron/dist/electron"

if [ -d "$root/app" ]; then mv "$root/app" "$stage/previous"; fi
if ! mv "$stage/app" "$root/app"; then
  if [ -d "$stage/previous" ]; then mv "$stage/previous" "$root/app"; fi
  exit 1
fi
install -D -m 755 "$here/aero-shell" "$root/aero-shell"
install -D -m 644 "$here/assets/icon.png" "$root/icon.png"
for stylesheet in "$here"/themes/*.css; do
  install -D -m 644 "$stylesheet" "$root/themes/${stylesheet##*/}"
done
if [ -f "$config/appearance" ]; then
  "$root/aero-shell" theme "$(cat "$config/appearance")"
else
  "$root/aero-shell" theme frutiger-aero
fi

cat > "$stage/io.github.vishanand.AeroShellChat.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=specShell Aero
Comment=ChatGPT in specShell with Aero themes
Exec="$root/aero-shell" launch
Icon=$root/icon.png
Terminal=false
Categories=Network;
Actions=Appearance;

[Desktop Action Appearance]
Name=Choose Appearance
Exec="$root/aero-shell" choose
DESKTOP
if command -v desktop-file-validate >/dev/null 2>&1; then
  desktop-file-validate "$stage/io.github.vishanand.AeroShellChat.desktop"
fi
install -m 644 "$stage/io.github.vishanand.AeroShellChat.desktop" "$apps/"
sed -e 's/^Name=specShell Aero$/Name=specShell Aero Appearance/' \
    -e 's/ launch$/ choose/' -e '/^Actions=/,$d' \
    "$stage/io.github.vishanand.AeroShellChat.desktop" > "$stage/io.github.vishanand.AeroShellChat.Appearance.desktop"
install -m 644 "$stage/io.github.vishanand.AeroShellChat.Appearance.desktop" "$apps/"
printf 'Installed specShell Aero. Open it from the application launcher.\n'
