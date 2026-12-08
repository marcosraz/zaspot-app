#!/bin/bash
# Bildschirm-Tests der App (jest-expo + @testing-library/react-native).
#
#   scripts/ui-tests.sh                     alle Tests
#   scripts/ui-tests.sh -t "handed over"    nur Tests, deren Name passt
#   scripts/ui-tests.sh emp-stations        nur diese Testdatei
#
# Die Tests liegen in __uitest__/ und prüfen echte Screens gegen nachgestellte
# Server-Antworten (Roaming-Start/-Stopp: __uitest__/emp-stations.test.tsx).
#
# Gelaufen wird — wie bei ota-update.sh — in einer KOPIE des Projekts, nicht
# hier. Grund: Jest & Co. in dieses node_modules zu installieren sortiert die
# Pakete dort um, und das ändert den nativen Fingerabdruck (gemessen am
# 08.12.2026: 55 Dateien aus plist/xcode/xmlbuilder … tauchen als neue Quelle
# auf). ota-update.sh würde danach jedes Update mit „neuer Build nötig"
# ablehnen. Deshalb stehen die Testpakete NICHT in package.json; sie kommen
# nur in die Kopie, package.json und Lockfile bleiben, wie sie sind.
#
# Die Kopie bekommt die Quellen dieses Ordners (ohne Schlüssel, APKs, Builds),
# einen Klon von node_modules und darauf die Testpakete. Der erste Lauf braucht
# Netz und ein paar Minuten, jeder weitere nur noch die Testlaufzeit.
# Anderer Ort für die Kopie: UITEST_DIR=/pfad scripts/ui-tests.sh
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
die() { echo "✗ $*" >&2; exit 1; }

# Passend zu Expo 54 / React 19.1: jest-expo folgt der SDK-Nummer,
# react-test-renderer muss exakt zur React-Version passen.
PACKAGES=(jest@29.7.0 jest-expo@54.0.18 @testing-library/react-native@13.3.3 react-test-renderer@19.1.0)

cd "$SRC"
[ -d node_modules ] || die "node_modules fehlt — erst npm ci"

# Eine Kopie je Stand von Lockfile + Testpaketen: ändert sich eines von beiden,
# entsteht eine neue, statt dass eine alte mit unpassendem node_modules
# weiterbenutzt wird.
KEY=$( (cat package-lock.json; echo "${PACKAGES[*]}") | shasum | cut -c1-8)
WORK="${UITEST_DIR:-/tmp/zaspot-app-uitest-$KEY}"
MARK="$WORK/.zaspot-app-uitest"

echo "=== [1/3] Projektkopie: $WORK"
# rsync --delete räumt im Ziel auf — deshalb nur in einem Ordner, der von
# diesem Skript stammt (Markierungsdatei) oder noch leer ist.
if [ -f "$MARK" ]; then
  [ "$(cat "$MARK")" = "$KEY" ] || die "$WORK gehört zu einem anderen Paketstand — Ordner entfernen oder anderen UITEST_DIR wählen"
elif [ -e "$WORK" ] && [ -n "$(ls -A "$WORK" 2>/dev/null)" ]; then
  die "$WORK existiert und ist keine Testkopie — anderen UITEST_DIR wählen"
fi
mkdir -p "$WORK"
echo "$KEY" > "$MARK"
rsync -a --delete \
  --exclude node_modules --exclude .git --exclude .claude --exclude .expo \
  --exclude /android --exclude /ios --exclude /dist --exclude /logs \
  --exclude /credentials --exclude /credentials.json --exclude '.env*' \
  --exclude '*.apk' --exclude '*.aab' --exclude '*.keystore' --exclude '*.jks' \
  --exclude '*.p8' --exclude '*.p12' --exclude .zaspot-app-uitest \
  "$SRC/" "$WORK/"

echo "=== [2/3] node_modules + Testpakete"
if [ ! -d "$WORK/node_modules" ]; then
  if [ "$(uname)" = Darwin ]; then
    cp -cR node_modules "$WORK/node_modules"    # APFS-Klon: Sekunden, kein Platzbedarf
  else
    cp -R --reflink=auto node_modules "$WORK/node_modules"
  fi
fi
if [ ! -f "$WORK/node_modules/jest-expo/package.json" ] \
  || [ ! -f "$WORK/node_modules/@testing-library/react-native/package.json" ]; then
  LOG="$WORK/node_modules/.uitest-npm.log"
  (cd "$WORK" && npm install --no-save --no-audit --no-fund "${PACKAGES[@]}" > "$LOG" 2>&1) \
    || { tail -20 "$LOG"; die "Installation der Testpakete fehlgeschlagen"; }
fi

echo "=== [3/3] Tests"
# Jest- und Babel-Konfiguration gehören nur in die Kopie: ein babel.config.js
# im Projekt selbst würde auch den App-Build (Metro) umstellen.
cp __uitest__/harness/jest.config.js "$WORK/jest.config.js"
[ -f babel.config.js ] || cp __uitest__/harness/babel.config.js "$WORK/babel.config.js"
cd "$WORK"
exec node node_modules/jest/bin/jest.js --ci "$@"
