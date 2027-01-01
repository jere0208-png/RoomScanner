import { hasard } from '../epreuves/scenesDuScan';
import { CASES, reglagesDe } from '../epreuves/grilleDesHauts';
import { filmerHautSelon, tirerHaut, SANS } from '../epreuves/scenesDesRetombees';
import { deplierLeHaut, lireLeDessus } from '../../src/geometry/hautDesMurs';
// La hauteur d'un mur, lue seule : juste, trop haute, trop basse, ou laissée aux voisins.
const [P, N, T] = [Number(process.env.P), Number(process.env.N), Number(process.env.T ?? 2400)];
const fin = Date.now() + T * 1000;
const fixes = ['cloisonBasse', 'murAMurRideaux', 'cloisonBasse', 'arreteTropHaut', 'nu', 'rampantDoux'] as const;
for (let i = P; Date.now() < fin; i += N) {
  const c = (i * 769) % CASES; const { rangs, reglages } = reglagesDe(c);
  for (const f of [...fixes, SANS[i % SANS.length]]) {
    const h = hasard(51000 + i * 31 + f.length); const s = tirerHaut(f, h); const d = filmerHautSelon(s, h, reglages);
    const l = lireLeDessus(deplierLeHaut(d.points), d.longueur, d.bave); const vrai = s.plafond ?? s.pente!.depuis;
    const e = s.arret + (l.monte ?? 0) - vrai;
    console.log('M' + JSON.stringify({ i, r: rangs, f, e: l.etat, m: l.monte, trou: +(vrai - s.arret).toFixed(3), ec: +e.toFixed(3), q: l.raison }));
  }
}
