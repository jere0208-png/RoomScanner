jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { appendFileSync } from 'fs';
import { avecLesRadiateursLus } from '../src/geometry/radiateurs';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { relever } from '../tools/epreuves/inventaire';
import { BRUITS, PIEGES, VRAIS, comparer, sceneDeRadiateur } from '../tools/epreuves/radiateurs';

it('tableau', () => {
  const n = Number(process.env.N ?? 6), g = Number(process.env.GRAINE ?? 100);
  for (const nom of [...Object.keys(VRAIS), ...Object.keys(PIEGES)]) {
    if (process.env.CHOSE && !process.env.CHOSE.split(',').includes(nom)) continue;
    for (const b of (process.env.BRUITS?.split(',') ?? BRUITS)) {
      let v = 0, f = 0; const rais: string[] = []; const ec: string[] = [];
      for (let i = 0; i < n; i++) {
        const h = hasard(g + 101 * i);
        const s = sceneDeRadiateur(nom, h, i);
        const r = relever(s, h, b);
        const t = avecLesRadiateursLus(r.brut);
        const objets = (t.objects ?? []).map((o) => ({ ...o, c: [o.transform[12] * Math.cos(r.cap) + o.transform[14] * Math.sin(r.cap), o.transform[13] + 1.4, o.transform[14] * Math.cos(r.cap) - o.transform[12] * Math.sin(r.cap)] as any, large: o.width, haut: o.height, profond: o.depth, cap: 0 }));
        const c = comparer({ objets } as any, s.lui);
        v += c.vrais; f += c.faux;
        rais.push(...(t.radiateurs ?? []).map((x) => x.raison ?? 'POSE'), '/');
        if (c.ecarts) ec.push(c.ecarts.map((x) => (100 * x).toFixed(0)).join(' '));
      }
      appendFileSync(process.env.SORTIE!, `${nom} | ${b} | vrais ${v} faux ${f} /${n} | ${rais.join(' ')} | ${ec.join('; ')}\n`);
    }
  }
}, 3_600_000);
