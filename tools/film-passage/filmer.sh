#!/bin/bash
# LE FILM DU PASSAGE — filme le plan devenir maquette, et l'inverse, puis mesure
# les coupures. À lancer sur un Mac, l'app construite pour le simulateur.
#
#   SIM_UDID=… APP_ID=… APP_PATH=… tools/film-passage/filmer.sh <sortie> [scène…]
#
# Une scène : `repos`, `froid`, `zoom`, `tournee`, `contrordre`, suivie au besoin
# `mur` : poser une étagère au mur, le temps d'image sous le doigt (`geste.py`).
# de `:sombre` ou de `:calme` (« Réduire les animations »).
# Une fin de scan : `scan3d`, `scanvisite`, `scanzoom`, `scanfiche`, `scanpose`,
# `scanglisse`, `scanrouvre`, `scanquitte`,
# `scan3dlu`, `scanvisitelu`, `scanrouvrevisite`, `scanvisiteretour`, `scanvoile` (filmée), suivie de `:studio`, `:exemple` ou `:grand` (voir
# `atelier.js` ; `LAMPES=1` : le plafond déjà équipé ; l'app doit avoir été construite après `atelier.py`).
set -uo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
SORTIE="$1"; shift
SCENES=("$@")
[ ${#SCENES[@]} -gt 0 ] || SCENES=(repos froid zoom tournee contrordre repos:sombre)
mkdir -p "$SORTIE"; SORTIE="$(cd "$SORTIE" && pwd)"
T="$(mktemp -d)"

(cd "$ICI/../.." && bundle exec ruby "$ICI/projet.rb" "$T") || exit 2
xcodebuild build-for-testing -quiet -project "$T/Doigt.xcodeproj" -scheme Doigt \
  -destination "id=$SIM_UDID" -derivedDataPath "$T/dd" || exit 2

calme() { # « Réduire les animations » : 1 ou 0
  xcrun simctl spawn "$SIM_UDID" defaults write com.apple.Accessibility ReduceMotionEnabled -bool "$1"
  xcrun simctl spawn "$SIM_UDID" notifyutil -p com.apple.accessibility.reduce.motion.status || true
}

ECHECS=0
for SCENE in "${SCENES[@]}"; do
  # `avant@scan3d:grand` : la même scène avec l'autre app (`APP_PATH_AVANT`), pour comparer sur le même simulateur.
  QUI=""; [[ "$SCENE" == *@* ]] && { QUI="${SCENE%%@*}"; SCENE="${SCENE#*@}"; }
  APPLI="$APP_PATH"; [ "$QUI" = avant ] && APPLI="$APP_PATH_AVANT"
  NOM="${SCENE%%:*}"; OPTION=""; [[ "$SCENE" == *:* ]] && OPTION="${SCENE#*:}"
  BASE="${QUI:+$QUI-}$NOM${OPTION:+-$OPTION}"; FICHE="$BASE"
  # La même scène demandée plusieurs fois : une fiche par passage.
  PASSAGE=2; while [ -e "$SORTIE/$FICHE-appuis.txt" ]; do FICHE="$BASE-$PASSAGE"; PASSAGE=$((PASSAGE + 1)); done
  echo "::group::$FICHE"
  xcrun simctl ui "$SIM_UDID" appearance "$([ "$OPTION" = sombre ] && echo dark || echo light)"
  calme "$([ "$OPTION" = calme ] && echo YES || echo NO)"
  # Repartir de zéro : chaque scène s'ouvre comme un premier lancement.
  xcrun simctl terminate "$SIM_UDID" "$APP_ID" 2>/dev/null
  xcrun simctl uninstall "$SIM_UDID" "$APP_ID"
  xcrun simctl install "$SIM_UDID" "$APPLI"
  xcrun simctl privacy "$SIM_UDID" grant all "$APP_ID" || true
  DONNEES="$(xcrun simctl get_app_container "$SIM_UDID" "$APP_ID" data)"
  FILMEE=1; [[ "$NOM" == scan* && "$NOM" != scanpose && "$NOM" != scanvoile ]] && FILMEE=0

  # Deux chances : le pilote d'un simulateur à froid rate parfois son départ.
  for ESSAI in 1 2; do
    # Un second essai repart d'une fin de scan neuve, comme le premier.
    if [ "$ESSAI" = 1 ] || [[ "$NOM" == scan* ]]; then
      xcrun simctl terminate "$SIM_UDID" "$APP_ID" 2>/dev/null
      if [ "$ESSAI" = 2 ]; then
        xcrun simctl uninstall "$SIM_UDID" "$APP_ID"
        xcrun simctl install "$SIM_UDID" "$APPLI"
        DONNEES="$(xcrun simctl get_app_container "$SIM_UDID" "$APP_ID" data)"
      fi
      rm -f "$DONNEES/tmp/passage.log"
      LANCEE="$(xcrun simctl launch "$SIM_UDID" "$APP_ID" -journal-passage YES $([[ "$NOM" == scan* ]] && echo "-logement $OPTION ${LAMPES:+-lampes YES}"))"
      # Que fait le fil de l'interface pendant qu'il s'arrête ? On le regarde, `REGARDER="scan3d scanquitte"`.
      REPERE=""; [ "$NOM" = scan3d ] && REPERE="en fenetre"; [ "$NOM" = scanquitte ] && REPERE="accrochee maquette"; [ "$NOM" = scanvisite ] && REPERE="etat explorant=true"
      if [[ " ${REGARDER:-} " == *" $NOM "* ]] && [ -n "$REPERE" ]; then
        (for _ in $(seq 900); do grep -q "$REPERE" "$DONNEES/tmp/passage.log" 2>/dev/null && break; sleep 0.2; done
         sample "${LANCEE##* }" 7 2 -file "$SORTIE/$FICHE-pile.txt" > /dev/null 2>&1) &
      fi
    fi
    FILM="$T/$FICHE.mov"
    if [ $FILMEE = 1 ]; then
      xcrun simctl io "$SIM_UDID" recordVideo --codec h264 --force "$FILM" 2> "$T/film.log" &
      PELLICULE=$!
      for _ in $(seq 100); do grep -q "Recording started" "$T/film.log" && break; sleep 0.1; done
    fi
    TEST_RUNNER_APP_ID="$APP_ID" TEST_RUNNER_JOURNAL="$DONNEES/tmp/passage.log" xcodebuild test-without-building \
      -project "$T/Doigt.xcodeproj" -scheme Doigt -destination "id=$SIM_UDID" -derivedDataPath "$T/dd" \
      -only-testing:"Doigt/Passage/test$(echo "${NOM:0:1}" | tr a-z A-Z)${NOM:1}" > "$T/doigt.log" 2>&1
    CODE=$?
    if [ $FILMEE = 1 ]; then kill -INT $PELLICULE; wait $PELLICULE; fi
    [ $CODE -eq 0 ] && break
  done
  grep -a "DOIGT" "$T/doigt.log" | sed 's/^.*DOIGT/DOIGT/' > "$SORTIE/$FICHE-appuis.txt"
  cat "$SORTIE/$FICHE-appuis.txt"
  if [ $CODE -ne 0 ]; then
    tail -n 60 "$T/doigt.log" | tee "$SORTIE/$FICHE-doigt.log"
    ECHECS=$((ECHECS + 1))
  fi
  cp "$DONNEES/tmp/passage.log" "$SORTIE/$FICHE-natif.txt" 2>/dev/null || true
  if [[ "$NOM" == scan* ]]; then
    python3 "$ICI/attentes.py" "$SORTIE/$FICHE-natif.txt" "$SORTIE/$FICHE-appuis.txt" | tee -a "$SORTIE/attentes.txt"
    [ $FILMEE = 1 ] && ffmpeg -v error -y -i "$FILM" -vf scale=402:-2 -fps_mode passthrough -c:v libx264 -crf 26 -pix_fmt yuv420p "$SORTIE/$FICHE.mp4"
    echo "::endgroup::"
    continue
  fi
  if [ "$NOM" = mur ]; then
    python3 "$ICI/geste.py" "$SORTIE/$FICHE-natif.txt" "$SORTIE/$FICHE-appuis.txt" | tee -a "$SORTIE/gestes.txt"
    ffmpeg -v error -y -i "$FILM" -vf scale=402:-2 -fps_mode passthrough -c:v libx264 -crf 26 -pix_fmt yuv420p "$SORTIE/$FICHE.mp4"
    echo "::endgroup::"
    continue
  fi
  python3 "$ICI/journal.py" "$SORTIE/$FICHE-natif.txt" "$SORTIE/$FICHE-appuis.txt" || ECHECS=$((ECHECS + 1))
  python3 "$ICI/coupure.py" "$FILM" "$SORTIE/$FICHE" || ECHECS=$((ECHECS + 1))
  ffmpeg -v error -y -i "$FILM" -vf scale=402:-2 -fps_mode passthrough -c:v libx264 -crf 26 -pix_fmt yuv420p "$SORTIE/$FICHE.mp4"
  echo "::endgroup::"
done
calme NO
xcrun simctl ui "$SIM_UDID" appearance light
echo "Scènes en échec : $ECHECS"
exit $((ECHECS > 0))
