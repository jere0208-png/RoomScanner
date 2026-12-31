# ESSAI SEULEMENT : dessine une proposition pour la planche du patron, jamais livrée.
import sys
def sub(f, a, b):
    s = open(f).read(); assert s.count(a) == 1, (f, a, s.count(a)); open(f, 'w').write(s.replace(a, b))
v = sys.argv[1]
if v in 'AB':
    sub('src/components/FloorplanEditor.tsx', '<CloseCross size={14} color="#FFFFFF" weight={3.2} />',
        '<Svg width={16} height={16} viewBox="0 0 24 24"><Path d={SOLAIRES.supprimer} fill="#FFFFFF" fillRule="evenodd" /></Svg>')
if v == 'B':
    sub('src/screens/ResultScreen.tsx', "epaisseurDe(selectedWall) * 100)} cm`}`}\n            onFermer={fermerLaCarte}", "epaisseurDe(selectedWall) * 100)} cm`}`}")
