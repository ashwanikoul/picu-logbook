#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
WWW_DIR="$ROOT_DIR/android-app/app/src/main/assets/www"

rm -rf "$WWW_DIR"
mkdir -p "$WWW_DIR"
cp "$ROOT_DIR/index.html" "$ROOT_DIR/styles.css" "$ROOT_DIR/manifest.webmanifest" "$WWW_DIR/"
cp -R "$ROOT_DIR/src" "$ROOT_DIR/icons" "$WWW_DIR/"
echo "Synced web assets to $WWW_DIR"
