#!/bin/bash
# batir.sh <commit> <dossier> : le code de ce commit, en JavaScript, sous tools/mesures/<dossier>.
set -e
R=$(git rev-parse --show-toplevel); W=$(mktemp -d)
git worktree add -q --detach "$W" "$1"; ln -s "$R/node_modules" "$W/node_modules"; cd "$W"
F="src/geometry/floorplan.ts src/geometry/logique.ts src/geometry/retoursPoses.ts tools/epreuves/logements.ts tools/epreuves/scenesDuScan.ts tools/epreuves/retoursDeRoomPlan.ts"
[ -n "$3" ] && [ -f src/geometry/doublages.ts ] && perl -i -pe 's/\bcontinue;/{ (globalThis as any).__p?.($.); continue; }/' src/geometry/doublages.ts && grep -n __p src/geometry/doublages.ts
for f in tools/epreuves/gainesDAngle.ts tools/epreuves/logementFilme.ts; do [ -f $f ] && F="$F $f"; done
npx tsc --outDir "$R/tools/mesures/$2" --rootDir . --target ES2022 --module commonjs --skipLibCheck $F > /dev/null || true
test -f "$R/tools/mesures/$2/src/geometry/logique.js"
