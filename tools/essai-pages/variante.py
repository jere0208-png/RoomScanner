# ESSAI SEULEMENT : dessine une proposition pour la planche du patron, jamais livrée.
import sys
def sub(f, a, b):
    s = open(f).read(); assert s.count(a) == 1, (f, a, s.count(a)); open(f, 'w').write(s.replace(a, b))
v = sys.argv[1]
if v in ('A', 'B'):
    sub('src/components/FloorplanEditor.tsx', '<CloseCross size={14} color="#FFFFFF" weight={3.2} />',
        '<Svg width={16} height={16} viewBox="0 0 24 24"><Path d={SOLAIRES.supprimer} fill="#FFFFFF" fillRule="evenodd" /></Svg>')
if v == 'B':
    sub('src/screens/ResultScreen.tsx', "epaisseurDe(selectedWall) * 100)} cm`}`}\n            onFermer={fermerLaCarte}", "epaisseurDe(selectedWall) * 100)} cm`}`}")

# Trois dessins pour « Épaisseur » : traits de plus en plus gros, mur pincé, murs de plus en plus épais.
E = {
 'E1': 'M3.8 3.5H20.2A.8.8 0 0 1 20.2 5.1H3.8A.8.8 0 0 1 3.8 3.5ZM4.2 8.3H19.8A1.2 1.2 0 0 1 21 9.5V10.7A1.2 1.2 0 0 1 19.8 11.9H4.2A1.2 1.2 0 0 1 3 10.7V9.5A1.2 1.2 0 0 1 4.2 8.3ZM4.8 15H19.2A1.8 1.8 0 0 1 21 16.8V19.2A1.8 1.8 0 0 1 19.2 21H4.8A1.8 1.8 0 0 1 3 19.2V16.8A1.8 1.8 0 0 1 4.8 15Z',
 'E2': 'M10.8 2.5H13.2A1.6 1.6 0 0 1 14.8 4.1V19.9A1.6 1.6 0 0 1 13.2 21.5H10.8A1.6 1.6 0 0 1 9.2 19.9V4.1A1.6 1.6 0 0 1 10.8 2.5ZM8.2 12 4 8V11H.8V13H4V16ZM15.8 12 20 8V11H23.2V13H20V16Z',
 'E3': 'M4.9 3A.9.9 0 0 1 5.8 3.9V20.1A.9.9 0 0 1 4 20.1V3.9A.9.9 0 0 1 4.9 3ZM10 3H10.8A1.4 1.4 0 0 1 12.2 4.4V19.6A1.4 1.4 0 0 1 10.8 21H10A1.4 1.4 0 0 1 8.6 19.6V4.4A1.4 1.4 0 0 1 10 3ZM16.8 3H19.2A1.8 1.8 0 0 1 21 4.8V19.2A1.8 1.8 0 0 1 19.2 21H16.8A1.8 1.8 0 0 1 15 19.2V4.8A1.8 1.8 0 0 1 16.8 3Z',
}
if v in E: sub('src/screens/ResultScreen.tsx', "label: 'Épaisseur',\n                icone: SOLAIRES.largeur", "label: 'Épaisseur',\n                icone: '" + E[v] + "'")
