#!/usr/bin/env bash
set -euo pipefail

case "${1:-}" in
  normal|cli) mode=$1 ;;
  *) echo 'Uso: bash arch/libreoffice.sh normal|cli' >&2; exit 2 ;;
esac
apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
[[ $apps == /* && $EUID != 0 ]] || exit 1
if ! command -v libreoffice >/dev/null; then
  echo 'Instala primero: sudo pacman -S --needed libreoffice-still' >&2
  exit 1
fi

# Hidden masks the system desktop ID for launchers and MIME handlers.
mask='[Desktop Entry]
Type=Application
Name=LibreOffice
Exec=libreoffice
Hidden=true
NoDisplay=true
X-OpenCode-Dotfiles=true'
mkdir -p "$apps"
for entry in /usr/share/applications/libreoffice-*.desktop; do
  [[ -f $entry ]] || continue
  target="$apps/${entry##*/}"
  if [[ -L $target || -e $target ]]; then
    if [[ -L $target || ! -f $target ]] || ! cmp -s "$target" <(printf '%s\n' "$mask"); then
      printf 'Se conserva la entrada personalizada: %s\n' "$target" >&2
      continue
    fi
    if [[ $mode == normal ]]; then rm -- "$target"; fi
  elif [[ $mode == cli ]]; then
    (set -C; printf '%s\n' "$mask" > "$target")
  fi
done
if command -v update-desktop-database >/dev/null; then update-desktop-database "$apps"; fi
