/** Contre-expert : autour des limites « meuble haut » et « placard sur porte », un mur à la fois, vraies cotes de meubles. */
import { writeFileSync } from 'fs';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { reglagesDe, CASES, AXES } from '../tools/epreuves/grilleDesHauts';
import { autourDeLaScene, filmerHaut, tirerHaut } from '../tools/epreuves/scenesDesRetombees';
import { deplierLeHaut, estUnMeubleHaut, lireLeDessus } from '../src/geometry/hautDesMurs';
const tr = (x: number, ps: number[]) => ps.filter((p) => x >= p).length;
it('limites', () => {
  const N = Number(process.env.N ?? 20), G = Number(process.env.G ?? 1);
  const n: Record<string, number[]> = {}, ex: string[] = [];
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const h = hasard(G * 7919 + i * 104651 + 3);
    const c = Math.floor(h.nu() * CASES);
    const { reglages, rangs } = reglagesDe(c);
    if (rangs[4] === 2 || rangs[4] === 5) { /* de loin : gardé, le lecteur doit s'en méfier */ }
    const genre = (process.env.GENRE ?? 'meuble,porte,portePasVue,etagere,rampant').split(',')[i % (process.env.GENRE ?? 'meuble,porte,portePasVue,etagere,rampant').split(',').length];
    const s = tirerHaut(genre === 'rampant' ? 'rampantDoux' : 'nu', h);
    const [L, H] = [s.mur.L, s.mur.H];
    let [a, b] = [0, 0];
    if (genre !== 'rampant') {
      delete s.mur.vitre; delete s.mur.vitreEntre;
      [a, b] = genre === 'meuble' ? [h.entre(0.28, 0.38), h.entre(0.33, 0.48)] : genre === 'etagere' ? [h.entre(0.2, 0.28), h.entre(0.25, 0.45)] : [h.entre(0.28, 0.6), h.entre(0.23, 0.45)];
      // Le panneau de porte du meuble, ses joints creux : une face pleine et un dessous plein.
      s.mur.boites.push({ u: [-1, L + 1], v: [H - b, H - h.entre(0, 0.02)], w: [-0.3, a] });
      s.arret = h.nu() < 0.5 ? H - b + h.entre(-0.02, 0.1) : h.nu() < 0.5 ? H : H - h.entre(0.1, 0.5);
    }
    const d: any = filmerHaut(s, h, reglages);
    const flou = reglages.flou!;
    const autour = { ...autourDeLaScene(s), ...(genre === 'rampant' ? {} : { baies: [] }), portes: (genre === 'porte' ? [[L * 0.4, L * 0.4 + 0.75]] : []) as [number, number][] };
    for (const [nom, bave] of [['lue', flou * 0.93], ['inconnue', undefined], ['trop faible', 1.05]] as const) {
      const lu = lireLeDessus(deplierLeHaut(d.points), d.longueur, bave);
      const pose = !!lu.coffre && !estUnMeubleHaut(lu, autour);
      const cles = [`${genre} | ${nom} | tous`, `${genre} | ${nom} | flou ${flou}`, ...(genre === 'rampant' ? [] : [`${genre} | ${nom} | haut ${['<28', '28-32', '32-36', '>36'][tr(b, [0.28, 0.32, 0.36])]}`, `${genre} | ${nom} | avance ${['<25', '25-30', '30-35', '>35'][tr(a, [0.25, 0.3, 0.35])]}`])];
      for (const k of cles) { const x = (n[k] ??= [0, 0, 0, 0]); x[0]++; if (pose) x[1]++; if (lu.etat === 'plafond') x[2]++; if (lu.etat === 'pente' || lu.etat === 'pasVu') x[3]++; }
      if (pose && nom === 'lue' && ex.length < 60) ex.push(`${genre} vrai ${a.toFixed(3)}x${b.toFixed(3)} lu ${lu.coffre!.avance.toFixed(3)}x${(lu.plafond! - lu.coffre!.bas).toFixed(3)} etale ${(lu.preuves as any).etale.toFixed(3)} L ${L.toFixed(2)} ${rangs}`);
    }
  }
  const out = [`${N} scènes en ${Date.now() - t0} ms`, 'genre | bave | tranche : scènes, posés, plafond sans boîte, pente ou pas vu', ...Object.entries(n).sort().map(([k, v]) => `${k} : ${v.join(' ')}`), ...ex].join('\n');
  if (process.env.SORTIE) writeFileSync(process.env.SORTIE, out); else process.stdout.write(out + '\n');
}, 7_200_000);
