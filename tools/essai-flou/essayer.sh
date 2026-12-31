#!/bin/bash
# L'app et la mini-app sur un iPhone simulé : images et relevé des couches dans /tmp/flou.
set -x; cd "$(dirname "$0")"; RACINE="$(cd ../..; pwd)"; mkdir -p /tmp/flou; exec > >(tee /tmp/flou/journal.txt) 2>&1
UDID=$(xcrun simctl list devices available -j | jq -r '[.devices|to_entries[]|select(.key|test("iOS-26"))|.key as $k|.value[]|select(.name|test("^iPhone 1[67] Pro$"))|{u:.udid,k:$k,n:.name}]|sort_by(.k)|last|.u')
xcrun simctl list devices | grep "$UDID"; xcrun simctl list runtimes | grep iOS
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b
which xcodegen || brew install xcodegen
xcodegen generate
xcrun -sdk iphonesimulator clang -arch arm64 -mios-simulator-version-min=16.0 -dynamiclib -fobjc-arc -framework UIKit -framework QuartzCore -framework Foundation sonde.m -o /tmp/sonde.dylib && codesign -f -s - /tmp/sonde.dylib
xcodebuild build-for-testing -project Flou.xcodeproj -scheme Flou -destination "id=$UDID" -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=NO 2>&1 | tail -15
essai() { TEST_RUNNER_VARIANTE="$1" TEST_RUNNER_APP_ID="$APP_ID" TEST_RUNNER_SONDE="$2" xcodebuild test-without-building -project Flou.xcodeproj -scheme Flou -destination "id=$UDID" -derivedDataPath /tmp/dd "${@:3}" 2>&1 | grep -v "^    t = .*\(Get\|Check\|Find\|Synth\|Wait\)" | tail -60; }
APP_ID=x essai mini "" -only-testing:Pincer/Pincer/testCouches
A=/tmp/RoomScanner.app; APP_ID=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' $A/Info.plist)
# Une variante : le code JS d'une version, posé dans la même app.
variante() {
  cd "$2"; rm -f /tmp/main.js; npx react-native bundle --platform ios --dev false --minify false --reset-cache --entry-file index.js --bundle-output /tmp/main.js --assets-dest "$A" | tail -3
  "$RACINE/node_modules/hermes-compiler/hermesc/osx-bin/hermesc" -emit-binary -O -out "$A/main.jsbundle" /tmp/main.js; cd "$RACINE/tools/essai-flou"
  xcrun simctl uninstall "$UDID" "$APP_ID"; xcrun simctl install "$UDID" "$A"
  xcrun simctl io "$UDID" recordVideo --codec=h264 --force /tmp/film.mp4 & local F=$!; sleep 2
  essai "$1" /tmp/sonde.dylib -only-testing:Pincer/Pincer/testNom; kill -INT $F; wait $F
  # Le nom, image par image, pour y chercher un clignotement.
  ffmpeg -v error -y -i /tmp/film.mp4 -vf "crop=480:330:645:810,scale=160:110,mpdecimate=hi=200:lo=100:frac=0.01,tile=16x24" -fps_mode vfr /tmp/flou/$1-film-%02d.png
  essai "$1" /tmp/sonde.dylib -only-testing:Pincer/Pincer/testTrente
}
# avant : la version du patron ; plat : la profondeur retirée des mots, rien d'autre ; net : la correction ; couche : et la couche du geste à plat.
which ffmpeg || brew install ffmpeg | tail -1
cd "$RACINE"; git fetch -q origin '+refs/heads/*:refs/remotes/origin/*'
for v in avant:761a154 plat:origin/essai/noms-plats net:origin/tour8/noms-nets couche:origin/essai/noms-couche; do
  cd "$RACINE"; git checkout -q -f "${v#*:}" -- src App.tsx index.js __tests__/maj-plan2d.test.tsx || continue
  git log --oneline -1 "${v#*:}"; python3 tools/essai-flou/trente.py; variante "${v%%:*}" "$RACINE"
done
cd "$RACINE/tools/essai-flou"; python3 lire.py | tee /tmp/flou/lachers.txt
ls -la /tmp/flou; find ~/Library/Logs/DiagnosticReports -name "RoomScanner*" -mmin -60 -exec cp {} /tmp/flou/ \; ; true
