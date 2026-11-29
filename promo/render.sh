#!/usr/bin/env bash
# Renders a composition with the pre-installed Chromium (cloud sessions).
# Usage: ./render.sh <CompositionId> [out.mp4]
set -euo pipefail
id="$1"; out="${2:-out/$id.mp4}"
exec npx remotion render "$id" "$out" --concurrency=4 \
  --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
