# L'exemple de l'essai : trente pièces si l'app est lancée avec « -trente 1 » (la grille de `maj-plan2d`).
import sys, re
t = open('__tests__/maj-plan2d.test.tsx').read(); i = t.index('function grille30()'); g = t[i:t.index('\n}\n', i) + 3]
p = 'src/data/exemple.ts'; s = open(p).read()
s = s.replace('export function appartementExemple()', 'function vraiExemple()')
s += g + "\nexport function appartementExemple() {\n  return require('react-native').Settings.get('trente') ? { ...grille30(), objects: [], fixtures: [], ceiling: [] } : vraiExemple();\n}\n"
open(p, 'w').write(s)
