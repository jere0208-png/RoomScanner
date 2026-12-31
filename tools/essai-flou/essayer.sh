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
A=/tmp/RoomScanner.app; APP_ID=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' $A/Info.plist)
cd "$RACINE"; git fetch -q origin '+refs/heads/*:refs/remotes/origin/*'
bundle() { # nom, version
  cd "$RACINE"; git checkout -q -f "$2" -- src App.tsx index.js __tests__/maj-plan2d.test.tsx; git log --oneline -1 "$2"; python3 tools/essai-flou/trente.py; rm -f /tmp/main.js
  npx react-native bundle --platform ios --dev false --minify false --reset-cache --entry-file index.js --bundle-output /tmp/main.js --assets-dest "$A" | tail -1
  node_modules/hermes-compiler/hermesc/osx-bin/hermesc -emit-binary -O -out /tmp/$1.jsbundle /tmp/main.js; }
poser() { cp /tmp/$1.jsbundle "$A/main.jsbundle"; xcrun simctl uninstall "$UDID" "$APP_ID"; xcrun simctl install "$UDID" "$A"; }
bundle avant 761a154; bundle final origin/tour8/noms-nets
# Le coût du lâcher, trente pièces, trois fois chacune, en alternant.
cd "$RACINE/tools/essai-flou"
for n in 1 2 3; do for v in avant final; do poser $v; essai $v-$n /tmp/sonde.dylib -only-testing:Pincer/Pincer/testTrente; done; done
python3 lire.py > /tmp/flou/lachers.txt
poser final; essai final /tmp/sonde.dylib -only-testing:Pincer/Pincer/testNom
# L'étape même des captures : Maestro ouvre le plan, le vrai pincement juge le nom. Net avec la correction, rouge avant.
curl -fsSL "https://get.maestro.mobile.dev" | bash; export PATH="$PATH:$HOME/.maestro/bin" SIM_UDID="$UDID" APP_ID
cd "$RACINE"; git checkout -q -f origin/tour8/noms-nets -- tools/pincer-simulateur .maestro .github/workflows/captures-simulateur.yml; (cd tools/pincer-simulateur && xcodegen generate)
python3 -c "import yaml" 2>/dev/null || pip3 install --break-system-packages pyyaml | tail -1; export MAESTRO_DRIVER_STARTUP_TIMEOUT=360000 MAESTRO_CLI_NO_ANALYTICS=1
python3 - <<'P'
import yaml
w = yaml.safe_load(open('.github/workflows/captures-simulateur.yml'))
r = next(s['run'] for s in w['jobs']['captures']['steps'] if s.get('id') == 'maestro').replace('${{ inputs.parcours }}', 'zoom')
open('/tmp/zoom.sh', 'w').write(r)
P
for v in final avant; do poser $v; rm -rf captures; bash -e /tmp/zoom.sh > /tmp/zoom-$v.txt 2>&1; echo "sortie $v : $?"; grep "NETTETÉ\|error:\|passed (\|failed (\|refusé" /tmp/zoom-$v.txt > /tmp/flou/zoom-$v.txt; tail -40 /tmp/zoom-$v.txt >> /tmp/flou/zoom-$v.txt; cat captures/bilan.md >> /tmp/flou/zoom-$v.txt; mkdir -p /tmp/flou/zoom-$v; cp captures/brut/*.png /tmp/flou/zoom-$v/; done
ls -la /tmp/flou; find ~/Library/Logs/DiagnosticReports -name "RoomScanner*" -mmin -60 -exec cp {} /tmp/flou/ \; ; true
