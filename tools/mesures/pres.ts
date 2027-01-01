import { AXES, CASES, sceneSelon } from '../epreuves/grilleDesHauts';
// LE LECTEUR TROMPÉ (0,8 px dit, FLOU vrai), qui ne juge un dessous que vu d'assez près : K, les pixels que couvriraient vingt centimètres de dessous.
const { lireLeDessus, deplierLeHaut, estUnMeubleHaut } = require(process.cwd() + '/src/geometry/hautDesMurs');
const [P, N, T, FLOU] = [Number(process.env.P), Number(process.env.N), Number(process.env.T), Number(process.env.FLOU)];
const K = [0, 8, 10, 12, 15, 20];
const loins = K.map((k) => (o: number[], p: number[]) => {
  const d = Math.hypot(p[0] - o[0], p[2] - o[2]); const h = Math.max(0, p[1] - o[1]);
  return d > 2.4 || (193 * 0.2 * h) / (d * d + h * h) < k;
});
let n = 0;
for (let c = 0; c < CASES; c += AXES.flou.length) {
  const m = Math.floor(c / (CASES / 7));
  if (m === 2 || m === 5) continue;
  if (n++ % N !== P) continue;
  for (let k = 0; k < 10; k++) {
    const x = sceneSelon(c, k, T, FLOU, loins);
    const r = x.lus.map((d) => { const l = lireLeDessus(deplierLeHaut(d.points), d.longueur, 0.8); return l.coffre && !estUnMeubleHaut(l, x.autour) ? 1 : 0; });
    console.log('P' + JSON.stringify({ flou: FLOU, c, k, r: x.rangs, f: x.famille, p: x.piege ? 1 : 0, lu: r, vr: x.s.vrai }));
  }
}
