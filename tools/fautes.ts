import { createReadStream, readdirSync } from 'fs'; import { createInterface } from 'readline'; import { gunzipSync } from 'zlib';
const { deplierLeHaut, lireLeDessus } = require(`${process.env.RACINE}/src/geometry/hautDesMurs.ts`);
(async () => { const motif = new RegExp(process.env.FICHIERS ?? '.');
  for (const f of readdirSync(process.env.CORPUS!).filter((x) => motif.test(x)).sort()) for await (const l of createInterface({ input: createReadStream(`${process.env.CORPUS}/${f}`) })) { if (!l) continue;
    for (const o of JSON.parse(gunzipSync(Buffer.from(l, 'base64')).toString())) { if (!o.c.basse) continue;
      for (const d of o.brut.dessusDesMurs) { const i = o.brut.surfaces.filter((s: any) => s.type === 'wall').findIndex((s: any) => s.id === d.id); if (i < 4) continue;
        const P = deplierLeHaut(d.points); const lu = lireLeDessus(P, d.longueur, d.bave);
        const trou = o.c.H - o.c.basse.h; const H = lu.plafond ?? lu.monte; if (H === undefined || H < 0.1 || H > 0.95) { if (o.c.basse.vrai) console.log('F', o.nom, o.condition, o.graine, 'H?', lu.etat, lu.monte ?? '-', lu.doute ?? '-'); continue; }
        const cols = Math.round(d.longueur / 0.1); const C = new Map<number, number[]>(); const vu = new Set<number>(), der = new Set<number>();
        for (const p of P) { if (p.u <= 0.12 || p.u >= d.longueur - 0.12) continue; const c = Math.floor(p.u / 0.1); if (p.quoi === 3) { if (p.v > H - 0.06) { (p.w < -0.08 ? der : vu).add(c); } continue; }
          if (Math.abs(p.w) >= 0.12 || p.v < 0.04) continue; const e = Math.floor((H - p.v) / 0.03); if (e < 0) continue; const x = C.get(c) ?? new Array(40).fill(0); x[e]++; C.set(c, x); }
        const nb = (g: (x: number[]) => boolean) => [...C.values()].filter(g).length; const E = [0, 1, 2, 3, 4, 5].map((e) => nb((x) => x[e] > 0)); const N = [0, 1, 2, 3, 4, 5].map((e) => [...C.values()].reduce((s, x) => s + x[e], 0));
        if (!o.c.basse.vrai && E[0] + E[1] < 3) continue;
        const gap = o.c.pleins.filter((b: any) => b.y[1] < o.c.H - 0.01 && b.y[1] > o.c.basse.h + 0.03).map((b: any) => Math.round(100 * (o.c.H - b.y[1]))).join(',');
        console.log('F', o.nom, o.condition.replace('comme un vrai', 'CV'), o.dit, o.graine, 'trou', trou.toFixed(2), H.toFixed(2), 'cols', cols, 'mur', C.size, 'vu', vu.size, 'der', der.size, 'colonnes', E.join(' '), 'points', N.join(' '), 'm', lu.monte?.toFixed(2) ?? '-', lu.doute ? 'D' : '', gap); } } }
  process.exit(0); })();
