#!/bin/bash
set -eu
cd "$(dirname "$0")"
base="$HOME/Library/Application Support/Adobe/CEP"
extensions="$base/extensions"
target="$extensions/settle-classroom"
pkg=Settle-Classroom.zxp
expected=bc06a1780083ce5b5aea29f6652fcc355b5c85d7c53b94b4b135cb26b5c7231c
bundle_id() {
  local file="$1/CSXS/manifest.xml"
  [ -f "$file" ] && [ ! -L "$file" ] && [ ! -L "$1/CSXS" ] || return 1
  /usr/bin/xmllint --nonet --xpath 'string(/ExtensionManifest/@ExtensionBundleId)' "$file" 2>/dev/null
}
[ -f "$pkg" ] && [ "$(/usr/bin/shasum -a 256 "$pkg" | cut -d ' ' -f1)" = "$expected" ] || {
  echo 'Missing or damaged package. Extract the full Settle 0.6.0 ZIP again.' >&2
  exit 1
}
mkdir -p "$extensions"
stage=$(mktemp -d "$base/settle-install.XXXXXX")
/usr/bin/unzip -q "$pkg" -d "$stage"
[ "$(bundle_id "$stage")" = com.critstudio.settle.classroom ]
[ -s "$stage/client/index.html" ] && [ -s "$stage/host/index.jsx" ] || exit 1
old=()
for dir in "$extensions"/*; do
  [ -d "$dir" ] && [ ! -L "$dir" ] || continue
  case "$(bundle_id "$dir" || true)" in
    com.critstudio.settle|com.critstudio.settle.classroom) old+=("$dir");;
  esac
done
if [ -e "$target" ] || [ -L "$target" ]; then
  if [ -L "$target" ] || [ "$(bundle_id "$target" || true)" != com.critstudio.settle.classroom ]; then
    echo 'Unrecognized destination. Existing extensions left untouched.' >&2
    exit 1
  fi
fi
backup=''
restore_settle() {
  local status=$?
  trap - EXIT
  if [ "$status" -ne 0 ] && [ -d "$backup" ]; then
    echo "Upgrade failed. Restoring previous versions from $backup" >&2
    for saved in "$backup"/*; do
      [ -d "$saved" ] || continue
      original="$extensions/${saved##*/}"
      if [ ! -e "$original" ] && [ ! -L "$original" ]; then
        mv "$saved" "$original" || echo "Restore manually from $saved" >&2
      else
        echo "Previous version retained at $saved" >&2
      fi
    done
  fi
  exit "$status"
}
trap restore_settle EXIT
trap 'exit 1' HUP INT TERM
if [ "${#old[@]}" -gt 0 ]; then
  backup=$(mktemp -d "$base/settle-backup.XXXXXX")
  for dir in "${old[@]}"; do
    mv "$dir" "$backup/"
  done
  echo "Previous Settle panels removed from CEP and backed up at $backup"
fi
[ ! -e "$target" ] && [ ! -L "$target" ] || exit 1
mv "$stage" "$target"
trap - EXIT HUP INT TERM
echo 'Settle Classroom 0.6.0 installed. Restart After Effects and choose Window > Extensions > Settle Classroom.'
