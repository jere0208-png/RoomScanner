// RACINE=<arbre jugé> node tools/nu2.cjs $RACINE tools/rejouer.ts ; FICHIERS=motif… ; SORTIE=json par ligne
import { createReadStream, readdirSync, writeFileSync } from 'fs';
import { createInterface } from 'readline';
import { gunzipSync } from 'zlib';
import { planRendu } from './epreuves/inventaire';
const R = process.env.RACINE!;
const q = (p: string) => require(`${R}/src/${p}`);
const { useScanStore } = q('store/scanStore.ts'); const { roomParts } = q('geometry/floorplan.ts'); const { buildScene } = q('geometry/scene3d.ts'); const { MAQUETTE } = q('ui/maquette.ts');
const { avecLesHautsLus } = q('geometry/hautDeBaie.ts'); const { avecLesRetoursLus } = q('geometry/retours.ts'); const { avecLesHautsDesMurs } = q('geometry/hautDesMurs.ts');
const st = () => useScanStore.getState();
export function juger(o: any) {
  const { L, P, H: H0, rampant, basse: epi, basse2, pleins } = o.c; const nom = o.nom;
  const lu: any = avecLesHautsDesMurs(avecLesHautsLus(o.brut));
  st().reset(); useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize(avecLesRetoursLus(lu));
  const { walls, openings, objects, rooms } = st();
  const plan = planRendu(st(), roomParts(walls, rooms), buildScene(walls, openings, objects, { palette: MAQUETTE, showSurfaces: true, rooms }), o.cap);
  const bas = Math.min(...plan.murs.map((m) => m.pied)); void L;
  const sousLeBas = nom === 'fauxPlafondLarge' ? pleins[0].y[0] : null;
  const estBasse = (m: any) => !!epi && Math.abs(m.a[1] - epi.z) < 0.2 && Math.abs(m.b[1] - epi.z) < 0.2;
  const e = plan.murs.map((m) => { const h = m.pied - bas + m.hauteur; if (basse2 && Math.abs(m.a[0] - basse2.x) < 0.2 && Math.abs(m.b[0] - basse2.x) < 0.2) return h - basse2.h; return estBasse(m) ? h - (epi.vrai ?? epi.h) : (sousLeBas !== null && Math.min(m.a[1], m.b[1]) > P - 0.3 && h < H0 - 0.06 ? h - sousLeBas : null) ?? h - (rampant && Math.abs(m.a[1]) < 0.3 && Math.abs(m.b[1]) < 0.3 ? rampant.y0 : H0); });
  return { nom, cond: o.condition, dit: o.dit, g: o.graine, e: e.map((x) => +x.toFixed(2)), vide: e.some((x) => x < -0.06), trop: e.some((x) => x > 0.06), hauts: (lu.hautsDesMurs ?? []).map((h: any) => [h.mur.slice(-2), h.etat, h.monte === undefined ? null : +h.monte.toFixed(2), h.plafond === undefined ? null : +h.plafond.toFixed(2), h.doute ?? null]) };
}
(async () => {
  const dir = process.env.CORPUS!; const motif = new RegExp(process.env.FICHIERS ?? '.'); const out: string[] = [];
  for (const f of readdirSync(dir).filter((x) => motif.test(x)).sort()) for await (const l of createInterface({ input: createReadStream(`${dir}/${f}`) })) {
    if (!l) continue;
    for (const o of JSON.parse(gunzipSync(Buffer.from(l, 'base64')).toString())) out.push(JSON.stringify(juger(o)));
  }
  writeFileSync(process.env.SORTIE!, out.join('\n') + '\n');
  process.exit(0);
})();
