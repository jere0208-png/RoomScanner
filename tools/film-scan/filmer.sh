#!/bin/bash
# LE FILM DU SCAN QUI S'ALLUME — sur l'iPhone simulé, avec une pièce et une
# caméra inventées (voir `EssaiDuScan`). RoomPlan n'y tourne pas : ce film montre
# le dessin et sa cadence, pas la justesse d'un vrai relevé.
#
#   SIM_UDID=… APP_ID=… APP_PATH=… tools/film-scan/filmer.sh <sortie> [scène…]
#
# Une scène : `tour` ou `boutons`, suivie au besoin de `:calme` (« Réduire les
# animations ») ou de `:sans` (habillage coupé, pour comparer la cadence).
# L'INTERRUPTEUR DE SECOURS : `:lent` (dessiner coûte trop), `:chaud` (l'iPhone
# chauffe), `:panne` (le relevé d'avant s'est arrêté net : on tue vraiment l'app
# pendant qu'il dessine, puis on la rouvre). L'habillage s'en va, le scan continue.
# `:trou` : la moitié d'un mur manque, on lui tourne le dos ; on y revient, et elle arrive à la quarantième seconde.
# `:nu` : le même, sans placard contre ce mur ; c'est lui qui doit briller.
set -uo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
SORTIE="$1"; shift
SCENES=("$@")
[ ${#SCENES[@]} -gt 0 ] || SCENES=(tour tour:sans boutons tour:calme)
mkdir -p "$SORTIE"; SORTIE="$(cd "$SORTIE" && pwd)"
T="$(mktemp -d)"

(cd "$ICI/../.." && bundle exec ruby tools/film-passage/projet.rb "$T" "$ICI/Scan.m") || exit 2
xcodebuild build-for-testing -quiet -project "$T/Doigt.xcodeproj" -scheme Doigt \
  -destination "id=$SIM_UDID" -derivedDataPath "$T/dd" || exit 2

ECHECS=0
for SCENE in "${SCENES[@]}"; do
  NOM="${SCENE%%:*}"; OPTION=""; [[ "$SCENE" == *:* ]] && OPTION="${SCENE#*:}"
  FICHE="$NOM${OPTION:+-$OPTION}"
  # Le bash des Mac (3.2) refuse un `case` dans `$( )`.
  SECOURS=""
  [[ "$OPTION" =~ ^(lent|chaud|trou)$ ]] && SECOURS="-essai-$OPTION YES"
  [ "$OPTION" = nu ] && SECOURS="-essai-trou YES -essai-nu YES"
  echo "::group::$FICHE"
  xcrun simctl spawn "$SIM_UDID" defaults write com.apple.Accessibility ReduceMotionEnabled -bool "$([ "$OPTION" = calme ] && echo YES || echo NO)"
  xcrun simctl spawn "$SIM_UDID" notifyutil -p com.apple.accessibility.reduce.motion.status || true
  xcrun simctl terminate "$SIM_UDID" "$APP_ID" 2>/dev/null
  xcrun simctl uninstall "$SIM_UDID" "$APP_ID"
  xcrun simctl install "$SIM_UDID" "$APP_PATH"
  xcrun simctl privacy "$SIM_UDID" grant all "$APP_ID" || true
  ouvrir() {
    xcrun simctl launch "$SIM_UDID" "$APP_ID" -essai-habillage YES -sans-habillage "$([ "$OPTION" = sans ] && echo YES || echo NO)" $SECOURS
  }
  OUVERTE="$(ouvrir)"; echo "$OUVERTE"
  if [ "$OPTION" = panne ]; then
    JOURNAL="$(xcrun simctl get_app_container "$SIM_UDID" "$APP_ID" data)/tmp/habillage.log"
    TEST_RUNNER_APP_ID="$APP_ID" xcodebuild test-without-building \
      -project "$T/Doigt.xcodeproj" -scheme Doigt -destination "id=$SIM_UDID" -derivedDataPath "$T/dd" \
      -only-testing:"Doigt/Scan/testTour" > "$T/tue.log" 2>&1 &
    DOIGT=$!
    for _ in $(seq 900); do grep -qs "allume" "$JOURNAL" && break; sleep 0.1; done
    sleep 0.4
    kill -9 "${OUVERTE##*: }" && echo "app tuée net, pendant qu'elle dessine"
    wait $DOIGT
    rm -f "$JOURNAL"
    ouvrir
  fi
  FILM="$T/$FICHE.mov"
  xcrun simctl io "$SIM_UDID" recordVideo --codec h264 --force "$FILM" 2> "$T/film.log" &
  PELLICULE=$!
  for _ in $(seq 100); do grep -q "Recording started" "$T/film.log" && break; sleep 0.1; done
  python3 -c "import time; print(f'{time.time():.3f} film')" > "$SORTIE/$FICHE.txt"
  TEST_RUNNER_APP_ID="$APP_ID" xcodebuild test-without-building \
    -project "$T/Doigt.xcodeproj" -scheme Doigt -destination "id=$SIM_UDID" -derivedDataPath "$T/dd" \
    -only-testing:"Doigt/Scan/test$(echo "${NOM:0:1}" | tr a-z A-Z)${NOM:1}" > "$T/doigt.log" 2>&1
  CODE=$?
  kill -INT $PELLICULE; wait $PELLICULE
  grep -a "DOIGT" "$T/doigt.log" | sed 's/^.*DOIGT //' >> "$SORTIE/$FICHE.txt"
  if [ $CODE -ne 0 ]; then
    tail -n 60 "$T/doigt.log" | tee "$SORTIE/$FICHE-doigt.log"
    ECHECS=$((ECHECS + 1))
  fi
  DONNEES="$(xcrun simctl get_app_container "$SIM_UDID" "$APP_ID" data)"
  cat "$DONNEES/tmp/habillage.log" >> "$SORTIE/$FICHE.txt"
  sort -n -o "$SORTIE/$FICHE.txt" "$SORTIE/$FICHE.txt"
  python3 "$ICI/journal.py" "$SORTIE/$FICHE.txt" || ECHECS=$((ECHECS + 1))
  ffmpeg -v error -y -i "$FILM" -vf scale=590:-2 -fps_mode passthrough -c:v libx264 -crf 24 -pix_fmt yuv420p "$SORTIE/$FICHE.mp4"
  echo "::endgroup::"
done
echo "Scènes en échec : $ECHECS"
exit $((ECHECS > 0))
