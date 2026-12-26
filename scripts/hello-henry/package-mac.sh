#!/bin/sh
# Builds HelloHenry.app for Apple Silicon and wraps it in a DMG.
# Usage: scripts/hello-henry/package-mac.sh [arm64|x64]   Output: ../hello-henry-dist/
set -e
ARCH="${1:-arm64}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$(dirname "$ROOT")/VSCode-darwin-$ARCH"
DIST="$(dirname "$ROOT")/hello-henry-dist"
cd "$ROOT"
(cd extensions/hello-henry && node .esbuild.mts)
npm run gulp "vscode-darwin-$ARCH-min"
APP="$OUT/HelloHenry.app"
# Source maps are only useful for crash symbolication; they double the size of out/.
find "$APP/Contents/Resources/app/out" -name '*.map' -delete
# Unsigned local build: ad-hoc sign so macOS on Apple Silicon will launch it.
codesign --force --deep --sign - "$APP" 2>/dev/null || true
VERSION="$(node -p "require('./extensions/hello-henry/package.json').version")"
mkdir -p "$DIST"
DMG="$DIST/HelloHenry-$VERSION-$ARCH.dmg"
rm -f "$DMG"
STAGE="$(mktemp -d)"
cp -R "$APP" "$STAGE/"
ln -s /Applications "$STAGE/Applications"
hdiutil create -volname "HelloHenry" -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null
rm -rf "$STAGE"
du -sh "$APP" "$DMG"
