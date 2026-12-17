#!/usr/bin/env bash
set -euo pipefail

SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$SDK_ROOT" ]]; then
  echo "ANDROID_HOME ou ANDROID_SDK_ROOT doit pointer vers le SDK Android." >&2
  exit 1
fi

BUILD_TOOLS_VERSION="${ANDROID_BUILD_TOOLS_VERSION:-36.0.0}"
PLATFORM_VERSION="${ANDROID_PLATFORM_VERSION:-36}"
BT="$SDK_ROOT/build-tools/$BUILD_TOOLS_VERSION"
AJAR="$SDK_ROOT/platforms/android-$PLATFORM_VERSION/android.jar"
KEYSTORE="${KEYSTORE_PATH:-release.jks}"
SIGN_APK="${SIGN_APK:-true}"

# javac est fourni par le JDK (setup-java), pas par Android Build Tools.
for tool in aapt2 zip d8 zipalign apksigner; do
  [[ -x "$BT/$tool" ]] || { echo "Outil Android introuvable : $BT/$tool" >&2; exit 1; }
done
command -v javac >/dev/null 2>&1 || { echo "javac introuvable : vérifie l'installation du JDK." >&2; exit 1; }
[[ -f "$AJAR" ]] || { echo "Plateforme Android introuvable : $AJAR" >&2; exit 1; }
[[ -d res && -d assets ]] || { echo "Les dossiers res/ et assets/ doivent être préparés avant le build." >&2; exit 1; }
: "${VERSION_NAME:?VERSION_NAME manquant}"
: "${VERSION_CODE:?VERSION_CODE manquant}"
if [[ "$SIGN_APK" == "true" ]]; then
  [[ -f "$KEYSTORE" ]] || { echo "Keystore de signature absent : $KEYSTORE" >&2; exit 1; }
  : "${KEYSTORE_PASSWORD:?KEYSTORE_PASSWORD manquant}"
  : "${KEY_ALIAS:?KEY_ALIAS manquant}"
  : "${KEY_PASSWORD:?KEY_PASSWORD manquant}"
fi

rm -rf build gen classes dexout
mkdir -p build gen classes dexout

echo "[1/7] Compilation des ressources..."
"$BT/aapt2" compile --dir res -o build/compiled.flata

echo "[2/7] Génération de l'APK..."
"$BT/aapt2" link \
  -o build/unsigned.apk \
  -I "$AJAR" \
  --manifest AndroidManifest.xml \
  --java gen \
  -R build/compiled.flata \
  -A assets \
  --min-sdk-version 21 \
  --target-sdk-version 36 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME" \
  --auto-add-overlay

echo "[3/7] Compilation Java..."
javac -source 8 -target 8 -encoding UTF-8 -bootclasspath "$AJAR" -d classes $(find gen java -name '*.java')

echo "[4/7] Conversion DEX..."
"$BT/d8" --lib "$AJAR" --min-api 21 --output dexout $(find classes -name '*.class')
cp dexout/classes.dex build/classes.dex
(cd build && zip -q -u unsigned.apk classes.dex)

echo "[5/7] Alignement..."
"$BT/zipalign" -p -f 4 build/unsigned.apk build/aligned.apk

if [[ "$SIGN_APK" == "true" ]]; then
  echo "[6/7] Signature avec le keystore existant..."
  "$BT/apksigner" sign \
    --ks "$KEYSTORE" \
    --ks-pass "pass:$KEYSTORE_PASSWORD" \
    --key-pass "pass:$KEY_PASSWORD" \
    --ks-key-alias "$KEY_ALIAS" \
    --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
    --out app-release.apk build/aligned.apk
  echo "[7/7] Vérification de la signature..."
  "$BT/apksigner" verify --verbose app-release.apk
  "$BT/apksigner" verify --print-certs app-release.apk
  "$BT/aapt2" dump badging app-release.apk | head -20
  ls -lh app-release.apk
else
  echo "[6/7] Signature ignorée : aucun keystore sûr disponible."
  cp build/aligned.apk app-release-unsigned.apk
  echo "[7/7] Vérification de l'APK non signé..."
  "$BT/aapt2" dump badging app-release-unsigned.apk | head -20
  ls -lh app-release-unsigned.apk
fi
