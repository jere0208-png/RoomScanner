// ESSAI SEULEMENT : une baignoire à la place de la douche de l'exemple, pour la voir dans une vraie pièce.
const fs = require('fs'); const path = require('path');
const f = path.join(process.argv[2], 'src/data/exemple.ts'); let s = fs.readFileSync(f, 'utf8');
const change = (de, a) => { if (!s.includes(de)) throw new Error('introuvable : ' + de); s = s.replace(de, a); };
change("meuble('douche', 8 - 0.46, 3.6 + NU + 0.46, 3)", "meuble('baignoire', 8 - 0.377, 3.6 + NU + 0.852, 3)");
change("meuble('wc', 7.45, 6 - 0.35)", "meuble('wc', 7.02, 6 - 0.35)");
change("meuble('ll', 6.3, 6 - 0.3)", "meuble('ll', 6.45, 6 - 0.3)");
fs.writeFileSync(f, s);
