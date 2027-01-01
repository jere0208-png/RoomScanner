#!/bin/bash
# ESSAI SEULEMENT : l'app sur un iPhone simulé, touchée par de vrais doigts ; images et verdicts dans /tmp/gestes.
set -x; cd "$(dirname "$0")"; mkdir -p /tmp/gestes; exec > >(tee /tmp/gestes/journal.txt) 2>&1
UDID=$(xcrun simctl list devices available -j | jq -r '[.devices|to_entries[]|select(.key|test("iOS-26"))|.key as $k|.value[]|select(.name|test("^iPhone 1[67] Pro$"))|{u:.udid,k:$k,n:.name}]|sort_by(.k)|last|.u')
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b
which xcodegen || brew install xcodegen; xcodegen generate
A=/tmp/RoomScanner.app; ID=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' $A/Info.plist)
xcodebuild build-for-testing -project Gestes.xcodeproj -scheme Gestes -destination "id=$UDID" -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=NO 2>&1 | tail -15
for code in avant apres; do
  mkdir -p /tmp/gestes/$code
  # Le même binaire, le code JS d'avant puis d'après : seule la correction change.
  ( cd ../.. && { [ $code = avant ] || git checkout HEAD -- src; } && { [ $code = apres ] || git checkout 55d0646ca259bc1db7663ecea77e54d15316c82e -- src; } && npx react-native bundle --platform ios --dev false --minify false --reset-cache --entry-file index.js --bundle-output /tmp/main.js --assets-dest "$A" | tail -3
    node_modules/hermes-compiler/hermesc/osx-bin/hermesc -emit-binary -O -out "$A/main.jsbundle" /tmp/main.js )
  for essai in testFenetre testMotifs testTourne; do
    xcrun simctl uninstall "$UDID" "$ID"; xcrun simctl install "$UDID" "$A"
    if [ $essai = testTourne ]; then xcrun simctl io "$UDID" recordVideo --codec h264 --force /tmp/gestes/$code/film.mp4 & F=$!; fi
    TEST_RUNNER_CODE=$code TEST_RUNNER_APP_ID="$ID" xcodebuild test-without-building -project Gestes.xcodeproj -scheme Gestes -destination "id=$UDID" -derivedDataPath /tmp/dd "-only-testing:Doigts/Gestes/$essai" 2>&1 | grep -v "^    t = .*\(Get\|Check\|Find\|Synth\|Wait\)" | tail -120
  done
  kill -INT $F; sleep 5
done
grep "^VERDICT" /tmp/gestes/journal.txt | sort -u > /tmp/gestes/verdicts.txt; cat /tmp/gestes/verdicts.txt; true
