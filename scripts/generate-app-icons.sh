#!/usr/bin/env bash
set -euo pipefail

if ! command -v magick >/dev/null 2>&1; then
  echo "ImageMagick 'magick' command is required to generate app icons." >&2
  exit 1
fi

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
foreground="$repo_root/icon.png"
background="$repo_root/icon-bg.png"

if [[ ! -f "$foreground" ]]; then
  echo "Missing foreground icon source: $foreground" >&2
  exit 1
fi

if [[ ! -f "$background" ]]; then
  echo "Missing background icon source: $background" >&2
  exit 1
fi

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

tab_icon="$tmp_dir/tab-icon.png"
pwa_icon="$tmp_dir/pwa-icon.png"

cp "$foreground" "$tab_icon"
magick "$background" "$foreground" -compose over -composite "$pwa_icon"

magick "$tab_icon" -define icon:auto-resize=16,32,48 "$repo_root/src/app/favicon.ico"
magick "$tab_icon" -resize 512x512 "$repo_root/src/app/icon.png"
magick "$pwa_icon" -resize 180x180 "$repo_root/src/app/apple-icon.png"
magick "$pwa_icon" -resize 192x192 "$repo_root/public/icon-192x192.png"
magick "$pwa_icon" -resize 512x512 "$repo_root/public/icon-512x512.png"

echo "Generated tab icons from icon.png and install icons from icon-bg.png + icon.png"
