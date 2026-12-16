#!/bin/bash
set -euo pipefail

BT=/root/android-sdk/build-tools/36.0.0
AJAR=/root/android-sdk/platforms/android-36/android.jar

rm -rf build gen classes dexout classes.dex
mkdir -p build gen classes dexout

echo "[1/7] Ressources..."
$BT/aapt2 compile --dir res -o build/compiled.flata

echo "[2/7] Links + assets..."
$BT/aapt2 link \
  -o build/unsigned.apk \
  -I "$AJAR" \
  --manifest AndroidManifest.xml \
  --java gen \
  -R build/compiled.flata \
  -A assets \
  --min-sdk-version 21 \
  --target-sdk-version 36 \
  --version-code 11 \
  --version-name 1.6.0 \
  --auto-add-overlay

echo "[3/7] Java..."
javac -source 8 -target 8 -encoding UTF-8 -bootclasspath "$AJAR" -d classes $(find gen java -name '*.java')

echo "[4/7] DEX..."
$BT/d8 --lib "$AJAR" --min-api 21 --output dexout $(find classes -name '*.class')

echo "[5/7] Zip + align..."
cp dexout/classes.dex build/classes.dex
(cd build && zip -q -u unsigned.apk classes.dex)
if $BT/zipalign -p -f 4 build/unsigned.apk build/aligned.apk 2>/dev/null; then
  echo "   zipalign OK"
else
  echo "   zipalign indisponible; APK non aligné (installable)."
  cp build/unsigned.apk build/aligned.apk
fi

echo "[6/7] Signature release..."
if [ ! -f release.jks ]; then
  keytool -genkeypair -v \
    -keystore release.jks -storepass dctfalix2026 -keypass dctfalix2026 \
    -alias dctfalix -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=DataCenter Tycoon Falix, OU=Antigem, O=Antigem, L=Paris, C=FR" >/dev/null
fi
$BT/apksigner sign \
  --ks release.jks --ks-pass pass:dctfalix2026 --key-pass pass:dctfalix2026 \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out app-release.apk build/aligned.apk

echo "[7/7] Vérification..."
$BT/apksigner verify --verbose app-release.apk
$BT/apksigner verify --print-certs app-release.apk
aapt2 dump badging app-release.apk | head -20
ls -lh app-release.apk
