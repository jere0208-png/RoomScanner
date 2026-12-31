/**
 * POURQUOI CETTE TABLE N'A-T-ELLE PAS SA LAMPE ? Chaque plateau qu'aucune idée
 * n'éclaire est suivi étape par étape, et compté à l'endroit où il se perd.
 *   node tools/eclairage/lancer.mjs causes.ts [combien] [première graine]
 */
import { lire, plateau, tient, type MeubleLu } from '../../src/geometry/eclairagePiece';
import { aMoitieSurLeRepas, lesTaches } from '../../src/geometry/eclairageCouches';
import { lirePieceAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { pieceAuHasard } from './hasard';
import { planDuBanc } from './logements';
import { lesPlateaux, pendAuDessus } from './regles';

const [N = '4000', premiere = '1'] = process.argv.slice(2);
const causes = new Map<string, number[]>();
let [avec, plateaux, pieces] = [0, 0, 0];
for (let g = +premiere; g < +premiere + +N; g++) {
  const { l: logement, p } = pieceAuHasard(g);
  const piece = lirePieceAEclairer(planDuBanc(logement, p), 'piece');
  const ms = piece ? lesPlateaux(piece) : [];
  if (!piece || !ms.length) continue;
  avec += 1;
  const mots: string[] = [];
  const ps = proposerEclairage(piece, { journal: (m) => mots.push(m) });
  const sans = ms.filter((x) => !ps.some((q) => pendAuDessus(x.m, q.points, piece.hauteur)));
  if (!sans.length) continue;
  pieces += 1;
  const l = lire(piece)!;
  const taches = lesTaches(l);
  for (const { m, quoi } of sans) {
    plateaux += 1;
    const c = l.loc({ x: m.cx, z: m.cz });
    const b = l.besoins.find((x) => (x.quoi === 'manger' || x.quoi === 'ilot') && Math.hypot(x.c.x - c.x, x.c.z - c.z) < 0.05);
    const dit = (k: string) => causes.set(k, [...(causes.get(k) ?? []), g]);
    if (!b) { dit(`moteur : ne voit pas ${quoi === 'table' ? 'cette table' : 'cet îlot'}`); continue; }
    const P = plateau(b.meuble as MeubleLu);
    if (!taches.has(b)) {
      const nu = (x: Partial<typeof l>) => tient({ ...l, ...x }, P.c, 'plafonnier', 0.3);
      if (l.H - m.haut < 1.15) dit('plafond trop bas');
      else if (l.enPente && l.hauteurEn(P.c) < l.H - 0.08) dit('sous la pente');
      else if (!nu({ obstacles: [], hauts: [], humides: [] } as never)) dit('collé au mur, ou hors de la pièce');
      else if (!nu({ hauts: [] } as never)) { const o = l.obstacles.map((x) => ({ k: x.kind, d: Math.hypot(x.at.x - P.c.x, x.at.z - P.c.z) })).sort((x, y) => x.d - y.d)[0]; dit(`appareil du plafond : ${o.k} à ${o.k === 'ventilateur' ? 'moins d’1,50 m' : o.d < 0.25 ? 'moins de 25 cm' : o.d < 0.4 ? '25 à 40 cm' : 'plus de 40 cm'}`); }
      else if (!nu({})) dit('meuble haut au-dessus ou contre');
      else if (aMoitieSurLeRepas(l, P.c, 0.15, b)) dit('deux tables l’une dans l’autre');
      else dit(`moteur : aucun luminaire ne convient (${P.rond ? 'rond' : 'long'} ${P.L.toFixed(1)} × ${P.W.toFixed(1)}, H ${l.H.toFixed(1)})`);
      continue;
    }
    const n = (mots.find((x) => x.startsWith(`plateau ${b.meuble!.cx.toFixed(2)};${b.meuble!.cz.toFixed(2)}`)) ?? '').match(/\d+(?= (?:composées|claires|finales|bonnes))/g)?.map(Number) ?? [];
    dit(n[0] === 0 ? 'moteur : jamais composée' : n[1] === 0 ? 'moteur : composée, jugée trop sombre ou chargée' : n[2] === 0 ? 'moteur : pas dans les finalistes' : n[3] === 0 ? 'moteur : écartée au jugement fin' : 'moteur : bonne, mais pas montrée');
  }
}
console.log(`${avec} pièces à plateau ; ${pieces} pièces et ${plateaux} plateaux sans lampe`);
for (const [k, v] of [...causes].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(v.length).padStart(4)}  ${k} — ${v.slice(0, 6).join(' ')}`);
