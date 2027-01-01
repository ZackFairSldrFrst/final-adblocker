#!/usr/bin/env bash
# Install the optional update helper for Final Adblocker (macOS, Google Chrome).
#
#   bash tools/install-updater.sh <extension-id>
#
# The extension ID is on chrome://extensions under Final Adblocker
# (a 32-letter code like abcdefghijklmnopabcdefghijklmnop). Run this from inside
# the FinalAdblocker folder you loaded into Chrome.
#
# What it does: copies fa-host.py next to your Chrome settings, writes a small
# manifest so Chrome knows the helper belongs to this extension, and remembers
# the folder the extension is loaded from. With the helper, the Update button
# can write straight into that folder, wherever you keep it.

set -euo pipefail

EXT_ID="${1:-}"
if [ -z "$EXT_ID" ]; then
    echo "Usage: bash tools/install-updater.sh <extension-id>"
    echo "Find the ID on chrome://extensions (turn on Developer mode to see it)."
    exit 1
fi

if ! printf '%s' "$EXT_ID" | grep -Eq '^[a-p]{32}$'; then
    echo "That does not look like an extension ID (32 letters a-p): $EXT_ID"
    exit 1
fi

TOOLS_DIR="$(cd "$(dirname "$0")" && pwd)"
EXT_DIR="$(dirname "$TOOLS_DIR")"
SUPPORT="$HOME/Library/Application Support/FinalAdblocker"
NM_DIR="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"

mkdir -p "$SUPPORT" "$NM_DIR"
cp "$TOOLS_DIR/fa-host.py" "$SUPPORT/fa-host.py"
chmod +x "$SUPPORT/fa-host.py"

python3 - "$SUPPORT/config.json" "$EXT_DIR" <<'PY'
import json, sys
with open(sys.argv[1], 'w') as f:
    json.dump({'extensionDir': sys.argv[2]}, f, indent=2)
PY

python3 - "$NM_DIR/com.finaladblocker.updater.json" "$SUPPORT/fa-host.py" "$EXT_ID" <<'PY'
import json, sys
manifest = {
    'name': 'com.finaladblocker.updater',
    'description': 'Final Adblocker update helper',
    'path': sys.argv[2],
    'type': 'stdio',
    'allowed_origins': [f'chrome-extension://{sys.argv[3]}/'],
}
with open(sys.argv[1], 'w') as f:
    json.dump(manifest, f, indent=2)
PY

echo "Update helper installed."
echo "Extension folder: $EXT_DIR"
echo "Now open the extension popup or dashboard and press Check for updates once."
