/** Contre-expert : les pièges creux à 2 px (et 1,5), flou lu bon : combien de coffres inventés ? Mur vu de près. */
import { writeFileSync } from 'fs';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { reglagesDe, CASES } from '../tools/epreuves/grilleDesHauts';
import { autourDeLaScene, filmerHaut, tirerHaut } from '../tools/epreuves/scenesDesRetombees';
import { deplierLeHaut, estUnMeubleHaut, lireLeDessus } from '../src/geometry/hautDesMurs';
it('creux', () => {
  const N = Number(process.env.N ?? 20), G = Number(process.env.G ?? 1), n: Record<string, number[]> = {}, ex: string[] = [];
  const noms = ['cantonniere', 'cantonniereRigide', 'bandeauMurAMur', 'lameMince'] as const;
  for (let i = 0; i < N; i++) {
    const h = hasard(G * 7919 + i * 104651 + 3);
    const { reglages, rangs } = reglagesDe(Math.floor(h.nu() * CASES));
    const flou = Number(process.env.FLOU ?? 2);
    if (reglages.recul![0] > 2.5) reglages.recul = [1.2, 2.3];
    const nom = noms[i % 4];
    const s = tirerHaut(nom, h);
    const d: any = filmerHaut(s, h, { ...reglages, flou });
    for (const [b, bave] of [['vrai', flou], ['lu 0,8', 0.8], ['inconnu', undefined]] as const) {
      const lu = lireLeDessus(deplierLeHaut(d.points), d.longueur, bave);
      const pose = !!lu.coffre && !estUnMeubleHaut(lu, autourDeLaScene(s));
      for (const k of [`${nom} | ${b}`, `tous | ${b}`, `glisse ${rangs[1]} | ${b}`]) { const x = (n[k] ??= [0, 0]); x[0]++; if (pose) x[1]++; }
      if (pose) ex.push(`${nom} ${b} ${JSON.stringify(lu.coffre, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v))} ${rangs}`);
    }
  }
  const out = [`flou ${process.env.FLOU ?? 2}, ${N} scènes`, ...Object.entries(n).sort().map(([k, v]) => `${k} : ${v[1]} faux sur ${v[0]}`), ...ex].join('\n');
  if (process.env.SORTIE) writeFileSync(process.env.SORTIE, out); else process.stdout.write(out);
}, 7_200_000);
