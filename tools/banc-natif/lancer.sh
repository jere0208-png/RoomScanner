#!/bin/bash
# lancer.sh <nom> <dossier ios> <dossier scenes> <sortie> : bâtit l'app du banc avec ce Swift-là.
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"; NOM=$1; IOS=$(cd "$2" && pwd); SC=$(cd "$3" && pwd); T="$4/$NOM"; mkdir -p "$T"; T=$(cd "$T" && pwd)
SDK=$(xcrun --sdk iphonesimulator --show-sdk-path); C=arm64-apple-ios17.0-simulator; cd "$T"
xcrun swiftc -O -emit-module -emit-library -static -parse-as-library -module-name React -target $C -sdk "$SDK" "$ICI/React.swift"
xcrun clang -O2 -fobjc-arc -target $C -isysroot "$SDK" -c "$IOS/RoomScanJour.m" -o jour.o
xcrun clang -O2 -fobjc-arc -target $C -isysroot "$SDK" -c "$ICI/Compteur.m" -o compteur.o
mkdir -p Banc.app/scenes
xcrun swiftc -O -swift-version 5 -module-name Banc -target $C -sdk "$SDK" -I . -L . -lReact -import-objc-header "$ICI/Compteur.h" \
  "$ICI/Banc.swift" "$IOS/RoomScanVisite.swift" "$IOS/RoomScanJourVisite.swift" jour.o compteur.o -o Banc.app/Banc 2> compile.txt || { grep -A3 "error:" compile.txt | head -60; exit 1; }
cp "$SC"/*.json Banc.app/scenes/; cp "$ICI/vues.json" Banc.app/
cat > Banc.app/Info.plist <<P
<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>banc.natif.$NOM</string><key>CFBundleExecutable</key><string>Banc</string><key>CFBundleName</key><string>Banc</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleVersion</key><string>1</string><key>CFBundleShortVersionString</key><string>1</string><key>MinimumOSVersion</key><string>17.0</string><key>LSRequiresIPhoneOS</key><true/><key>UILaunchScreen</key><dict/><key>UIDeviceFamily</key><array><integer>1</integer></array></dict></plist>
P
codesign -s - --force Banc.app
