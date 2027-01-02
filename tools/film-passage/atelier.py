"""
GLISSE L'ATELIER DU FILM DANS UNE COPIE DE CONSTRUCTION (voir `atelier.js`) :
à lancer chez GitHub avant `pod install`, jamais dans une copie qu'on enregistre.

  python3 tools/film-passage/atelier.py

Chaque retouche exige son repère : l'app a changé, et l'essai le dit tout de
suite au lieu de mesurer autre chose.
"""
import os
import re
import shutil

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.join(ICI, '..', '..')
MODULE = 'modules/react-native-room-scan/ios'


def chemin(f):
    return os.path.join(RACINE, f)


def lire(f):
    return open(chemin(f), encoding='utf-8').read()


def ecrire(f, texte):
    open(chemin(f), 'w', encoding='utf-8').write(texte)


def retoucher(f, avant, apres):
    texte = lire(f)
    assert texte.count(avant) == 1, f'{f} : repère vu {texte.count(avant)} fois : {avant[:70]!r}'
    ecrire(f, texte.replace(avant, apres))


shutil.copy(os.path.join(ICI, 'atelier.js'), chemin('src/atelier.js'))
shutil.copy(os.path.join(ICI, 'Atelier.swift'), chemin(f'{MODULE}/AtelierDuFilm.swift'))
ecrire(f'{MODULE}/RoomScan.m', lire(f'{MODULE}/RoomScan.m') + '''
@interface RCT_EXTERN_MODULE(AtelierDuFilm, NSObject)
RCT_EXTERN_METHOD(noter:(NSString *)quoi a:(nonnull NSNumber *)t)
RCT_EXTERN_METHOD(tour:(RCTResponseSenderBlock)suite)
RCT_EXTERN_METHOD(cibles)
@end
''')

# Les relevés : ceux du banc d'essai web, et le grand logement des épreuves.
scan = lire('tools/essai-web/doublures/scan-simule.js')
for a, b in (("'../../../src/data/exemple'", "'./data/exemple'"), ('\nfunction releve(', '\nexport function releve(')):
    assert scan.count(a) == 1, a
    scan = scan.replace(a, b)
ecrire('src/atelierScan.js', scan)
epreuve = lire('__tests__/pipelineperf.test.ts')
grand = epreuve[epreuve.index('let graine = 7;'):epreuve.index('const meilleur = ')]
ecrire('src/atelierGrand.ts', "import type { ObjectData, SurfaceData } from 'react-native-room-scan';\n"
       + grand.replace('function grandLogement', 'export function grandLogement'))

retoucher('src/store/scanStore.ts', '    ouvrirExemple: () => ouvrirUnModele(NOM_EXEMPLE, appartementExemple()),\n',
          "    ouvrirExemple: () => {\n      get().reset();\n      if (require('../atelier').scanSimule()) return;\n"
          "      ouvrirUnModele(NOM_EXEMPLE, appartementExemple());\n    },\n")
retoucher('src/native/useRoomScan.ts', '\nfunction ouvrirLaPageDeFin(', '\nexport function ouvrirLaPageDeFin(')
retoucher('src/screens/ResultScreen.tsx', '  const nu = capturing || enFin || !!murOuvert;\n', '''  const nu = capturing || enFin || !!murOuvert;
  require('../atelier').useAtelier({
    vue, enFin, explorant, passage: JSON.stringify(passage), maquette: preparee === plan3d,
    choix: selectedRoomId ? 'piece' : selectedObjectId ? 'meuble' : editMode ? 'autre' : 'rien',
  });
''')
retoucher('src/screens/ResultScreen.tsx', '  const [ficheOuverte, setFicheOuverte] = useState(false);\n',
          "  const [ficheOuverte, setFicheOuverte] = useState(false);\n  require('../atelier').useAtelier({ fiche: ficheOuverte });\n")
retoucher('src/components/Exploration.tsx', "  const voileEntree = useRef(new Animated.Value(1)).current;\n",
          "  const voileEntree = useRef(new Animated.Value(1)).current;\n  require('../atelier').useAtelier({ voile: voileLeve ? 'leve' : 'pose' });\n")

retoucher('src/components/mur/PriseAuMur.tsx', "        if (s.fini) return;\n",
          "        if (s.fini) return;\n        require('../../atelier').noter(`doigt ${Math.round(performance.now() - e.nativeEvent.timestamp)}`);\n")

for f, nom in [
    ('src/geometry/scene3d.ts', 'buildScene'),
    ('src/geometry/maquette3d.ts', 'maillageDeLaMaquette'),
    ('src/geometry/visite3d.ts', 'maillageDeLaVisite'),
    ('src/geometry/modeles3d.ts', 'maillageDesMeubles'),
    ('src/geometry/flaques.ts', 'affinerSousLesLampes'),
]:
    texte = lire(f)
    texte, n = re.subn(rf'\nexport (function|const) {nom}\b', rf'\n\1 {nom}Nu', texte)
    assert n == 1, f'{f} : {nom}'
    texte = re.sub(rf'(?<![\w.]){nom}(?=\()', f'{nom}Nu', texte)
    texte += f"\nexport const {nom}: typeof {nom}Nu = require('../atelier').chrono('{nom}', {nom}Nu);\n"
    ecrire(f, texte)
print('atelier en place')
