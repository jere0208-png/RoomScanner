#!/bin/bash
# L'app et la mini-app sur un iPhone simulé : images et relevé des couches dans /tmp/flou.
set -x; cd "$(dirname "$0")"; RACINE="$(cd ../..; pwd)"; mkdir -p /tmp/flou; exec > >(tee /tmp/flou/journal.txt) 2>&1
UDID=$(xcrun simctl list devices available -j | jq -r '[.devices|to_entries[]|select(.key|test("iOS-26"))|.key as $k|.value[]|select(.name|test("^iPhone 1[67] Pro$"))|{u:.udid,k:$k,n:.name}]|sort_by(.k)|last|.u')
xcrun simctl list devices | grep "$UDID"; xcrun simctl list runtimes | grep iOS
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b
which xcodegen || brew install xcodegen
xcodegen generate
xcrun -sdk iphonesimulator clang -arch arm64 -mios-simulator-version-min=16.0 -dynamiclib -fobjc-arc -framework UIKit -framework QuartzCore -framework Foundation sonde.m -o /tmp/sonde.dylib && codesign -f -s - /tmp/sonde.dylib
xcodebuild build-for-testing -project Zoom.xcodeproj -scheme Pincer -destination "id=$UDID" -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=NO 2>&1 | tail -15
essai() { TEST_RUNNER_VARIANTE="$1" TEST_RUNNER_APP_ID="$APP_ID" TEST_RUNNER_SONDE="$2" xcodebuild test-without-building -project Zoom.xcodeproj -scheme Pincer -destination "id=$UDID" -derivedDataPath /tmp/dd "${@:3}" 2>&1 | grep -v "^    t = .*\(Get\|Check\|Find\|Synth\|Wait\)" | tail -60; }
A=/tmp/RoomScanner.app; APP_ID=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' $A/Info.plist)
cd "$RACINE"; git fetch -q origin '+refs/heads/*:refs/remotes/origin/*'
bundle() { # nom, version
  cd "$RACINE"; git checkout -q -f "$2" -- src App.tsx index.js __tests__/maj-plan2d.test.tsx; git log --oneline -1 "$2"; python3 tools/essai-zoom/trente.py; python3 tools/essai-zoom/ouvrir.py; rm -f /tmp/main.js
  npx react-native bundle --platform ios --dev false --minify false --reset-cache --entry-file index.js --bundle-output /tmp/main.js --assets-dest "$A" | tail -1
  node_modules/hermes-compiler/hermesc/osx-bin/hermesc -emit-binary -O -out /tmp/$1.jsbundle /tmp/main.js; }
poser() { cp /tmp/$1.jsbundle "$A/main.jsbundle"; xcrun simctl uninstall "$UDID" "$APP_ID"; xcrun simctl install "$UDID" "$A"; }
bundle avant origin/tour8/ensemble; bundle apres origin/tour8/plan-net; cd "$RACINE/tools/essai-zoom"
for v in avant apres; do poser $v; for t in testTableau testDossier; do essai $v /tmp/sonde.dylib -only-testing:Pincer/Pincer/$t; done; done
ls -la /tmp/flou; find ~/Library/Logs/DiagnosticReports -name "RoomScanner*" -mmin -60 -exec cp {} /tmp/flou/ \; ; true
